import { NextRequest, NextResponse } from "next/server";
import { headers } from "next/headers";
import { createClient, type User } from "@supabase/supabase-js";
import { createSupabaseServerClient } from "./server";

export type ManaraRole =
  | "ADMIN"
  | "IMAM"
  | "SCHOLAR"
  | "ACCOUNTANT"
  | "INSPECTOR"
  | "VIEWER";

export interface AuthContext {
  supabase: Awaited<ReturnType<typeof createSupabaseServerClient>>;
  user: User;
  role: ManaraRole;
  organizationId: string | null;
  village: string | null;
}

const VALID_ROLES: ManaraRole[] = [
  "ADMIN",
  "IMAM",
  "SCHOLAR",
  "ACCOUNTANT",
  "INSPECTOR",
  "VIEWER",
];

function extractRole(user: User): ManaraRole {
  // الاعتماد على app_metadata المحمي من طرف الخادم فقط، مع افتراضي VIEWER للأمان
  const raw = (user.app_metadata?.role as string | undefined) || "VIEWER";
  const upper = raw.toUpperCase() as ManaraRole;
  return VALID_ROLES.includes(upper) ? upper : "VIEWER";
}

function createBearerClient(token: string) {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL || "https://your-project.supabase.co";
  const anonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY || "your-anon-key";
  return createClient(url, anonKey, {
    auth: { autoRefreshToken: false, persistSession: false },
    global: { headers: { Authorization: `Bearer ${token}` } },
  });
}

export async function getAuthContext(req?: NextRequest | Request): Promise<AuthContext | null> {
  let authHeader = req?.headers.get("authorization") ?? null;
  if (!authHeader) {
    try {
      const reqHeaders = await headers();
      authHeader = reqHeaders.get("authorization");
    } catch {
      authHeader = null;
    }
  }
  const bearerToken = authHeader?.startsWith("Bearer ")
    ? authHeader.slice(7).trim()
    : null;

  if (bearerToken) {
    const bearerClient = createBearerClient(bearerToken);
    const {
      data: { user },
      error,
    } = await bearerClient.auth.getUser(bearerToken);

    if (error || !user) {
      return null;
    }

    const organizationId =
      (user.app_metadata?.organization_id as string | undefined) || null;
    const village =
      (user.app_metadata?.village as string | undefined)?.trim() || null;

    return {
      supabase: bearerClient as unknown as AuthContext["supabase"],
      user,
      role: extractRole(user),
      organizationId,
      village,
    };
  }

  const supabase = await createSupabaseServerClient();
  const {
    data: { user },
    error,
  } = await supabase.auth.getUser();

  if (error || !user) {
    return null;
  }

  const organizationId =
    (user.app_metadata?.organization_id as string | undefined) || null;
  const village =
    (user.app_metadata?.village as string | undefined)?.trim() || null;

  return {
    supabase,
    user,
    role: extractRole(user),
    organizationId,
    village,
  };
}

/**
 * يستخرج الاسم الكامل والاسم الأساسي للمقر/المدينة/القرية (مثلاً: "madarounfa Siège" -> ["madarounfa Siège", "madarounfa"])
 */
export function extractScopeTokens(village: string): string[] {
  const full = village.replace(/[,%*()]/g, "").trim();
  if (!full) return [];
  const base = full
    .replace(/\b(siège|siege|ville|village|section)\b/gi, "")
    .replace(/(مقر|مدينة|قرية|شعبة)/g, "")
    .replace(/[()[\]—–-]+/g, " ")
    .replace(/\s+/g, " ")
    .trim();
  const tokens = [full];
  if (base && base.length >= 2 && base.toLowerCase() !== full.toLowerCase()) {
    tokens.push(base);
  }
  return tokens;
}

export function matchesLocationScope(
  targetText: string,
  isAdmin: boolean,
  userVillage: string | null
): boolean {
  if (isAdmin || !userVillage) return true;
  const hay = targetText.toLowerCase().trim();
  const tokens = extractScopeTokens(userVillage);
  return tokens.some((t) => {
    const needle = t.toLowerCase();
    return hay.includes(needle) || needle.includes(hay);
  });
}

/**
 * يرجع معرفات المساجد التابعة لقرية/مدينة/مقر المستخدم فقط؛
 * أما ADMIN (أو المستخدم بدون قرية مقيدة) فيرجع null لرؤية جميع البيانات.
 */
export async function resolveVillageMosqueIds(
  context: AuthContext
): Promise<string[] | null> {
  if (context.role === "ADMIN" || !context.village) {
    return null;
  }
  const tokens = extractScopeTokens(context.village);
  if (tokens.length === 0) return null;

  const orClauses = tokens
    .map((t) => `village.ilike.%${t}%,city.ilike.%${t}%`)
    .join(",");

  let query = context.supabase
    .from("mosques")
    .select("id")
    .or(orClauses);

  if (context.organizationId) {
    query = query.eq("organization_id", context.organizationId);
  }

  const { data } = await query;
  return (data || []).map((m) => m.id as string);
}

export async function resolveOrganizationId(
  context: AuthContext
): Promise<string | null> {
  if (context.organizationId) {
    return context.organizationId;
  }
  const { data: org } = await context.supabase
    .from("organizations")
    .select("id")
    .order("created_at", { ascending: true })
    .limit(1)
    .maybeSingle();
  return org?.id ?? null;
}

export async function requireAuth(
  allowedRoles?: ManaraRole[],
  req?: NextRequest | Request
): Promise<
  | { ok: true; context: AuthContext }
  | { ok: false; response: NextResponse }
> {
  const context = await getAuthContext(req);

  if (!context) {
    return {
      ok: false,
      response: NextResponse.json(
        { error: "يجب تسجيل الدخول للقيام بهذه العملية (Unauthorized)" },
        { status: 401 }
      ),
    };
  }

  if (
    allowedRoles &&
    allowedRoles.length > 0 &&
    context.role !== "ADMIN" &&
    !allowedRoles.includes(context.role)
  ) {
    return {
      ok: false,
      response: NextResponse.json(
        { error: "ليس لديك الصلاحية الكافية لتنفيذ هذا الإجراء (Forbidden)" },
        { status: 403 }
      ),
    };
  }

  return { ok: true, context };
}
