import { randomBytes, randomUUID } from "crypto";
import { NextRequest, NextResponse } from "next/server";
import {
  requireAuth,
  resolveOrganizationId,
} from "@/infrastructure/supabase/auth";
import { cleanString, parseJsonBody } from "@/lib/validation";

const UUID_REGEX = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

function buildOfficerPayload(
  data: Record<string, unknown>,
  role: string,
  userVillage: string | null,
  existingBadge?: string
) {
  const isAdmin = role === "ADMIN";
  const city = cleanString(data.city, 120) || "Maradi";
  const village =
    !isAdmin && userVillage
      ? userVillage
      : cleanString(data.village, 120) || "";

  const rawPhoto = typeof data.photoData === "string" ? data.photoData.trim() : "";
  const photoData = rawPhoto.length <= 450_000 ? rawPhoto : "";

  const rawStatus = String(data.status || "ACTIVE").toUpperCase();
  const status = ["ACTIVE", "ON_LEAVE", "SUSPENDED"].includes(rawStatus)
    ? rawStatus
    : "ACTIVE";

  const rawShift = String(data.shift || "DAY").toUpperCase();
  const shift = ["DAY", "NIGHT", "ROTATING"].includes(rawShift) ? rawShift : "DAY";

  const badgeNumber =
    cleanString(data.badgeNumber, 60) ||
    existingBadge ||
    `AGAJI-${randomBytes(3).toString("hex").toUpperCase()}`;

  return {
    badgeNumber,
    fullName: cleanString(data.fullName, 255) || "",
    photoData,
    roleTitle: cleanString(data.roleTitle, 150) || "رجل أمن وحراسة (AGAJI)",
    nationalId: cleanString(data.nationalId, 80) || "",
    birthDate: cleanString(data.birthDate, 30) || "",
    birthPlace: cleanString(data.birthPlace, 120) || "",
    bloodGroup: cleanString(data.bloodGroup, 10) || "",
    phone: cleanString(data.phone, 60) || "",
    emergencyPhone: cleanString(data.emergencyPhone, 60) || "",
    city,
    village,
    assignedMosque: cleanString(data.assignedMosque, 200) || "",
    shift,
    joinDate: cleanString(data.joinDate, 30) || "",
    status,
    notes: cleanString(data.notes, 800) || "",
  };
}

function matchesUserScope(
  payload: Record<string, unknown>,
  isAdmin: boolean,
  userVillage: string | null
): boolean {
  if (isAdmin || !userVillage) return true;
  const scope = userVillage.toLowerCase().trim();
  const hay = `${payload.village || ""} ${payload.city || ""}`.toLowerCase();
  return hay.includes(scope);
}

// جلب قائمة رجال الأمن مع عزل الصلاحيات حسب المدينة والقرية
export async function GET(req: NextRequest) {
  const auth = await requireAuth(undefined, req);
  if (!auth.ok) return auth.response;

  const { supabase, organizationId, role, village } = auth.context;
  const isAdmin = role === "ADMIN";

  try {
    let query = supabase
      .from("sync_outbox_queue")
      .select("id, payload, processed_at")
      .eq("entity_type", "SECURITY_OFFICER")
      .order("processed_at", { ascending: false })
      .limit(400);

    if (organizationId) {
      query = query.eq("organization_id", organizationId);
    }

    const { data, error } = await query;
    if (error) {
      return NextResponse.json({ error: error.message }, { status: 500 });
    }

    const officers: Record<string, unknown>[] = [];
    for (const row of data || []) {
      let payload: Record<string, unknown> = {};
      try {
        payload = JSON.parse(row.payload);
      } catch {
        continue;
      }
      if (!matchesUserScope(payload, isAdmin, village)) {
        continue;
      }
      officers.push({
        id: row.id,
        ...payload,
        updatedAt: row.processed_at,
      });
    }

    return NextResponse.json(
      {
        isAdmin,
        role,
        village: village || null,
        officers,
      },
      { headers: { "Cache-Control": "no-store, max-age=0" } }
    );
  } catch (err) {
    return NextResponse.json({ error: String(err) }, { status: 500 });
  }
}

// تسجيل رجل أمن جديد بكامل بياناته الشخصية والصورة
export async function POST(req: NextRequest) {
  const auth = await requireAuth(["ADMIN", "INSPECTOR", "IMAM"], req);
  if (!auth.ok) return auth.response;

  const { supabase, role, village } = auth.context;

  try {
    const parsed = await parseJsonBody<Record<string, unknown>>(req);
    if (!parsed.ok) return parsed.response;

    const payloadObj = buildOfficerPayload(parsed.data, role, village);
    if (!payloadObj.fullName) {
      return NextResponse.json({ error: "الاسم الكامل لرجل الأمن مطلوب" }, { status: 400 });
    }

    const orgId = await resolveOrganizationId(auth.context);
    if (!orgId) {
      return NextResponse.json(
        { error: "لا توجد منظمة مفعّلة في قاعدة البيانات" },
        { status: 400 }
      );
    }

    const officerUuid = randomUUID();
    const { data: inserted, error } = await supabase
      .from("sync_outbox_queue")
      .insert({
        organization_id: orgId,
        device_id: "SECURITY_OFFICERS_REGISTRY",
        entity_type: "SECURITY_OFFICER",
        entity_id: officerUuid,
        action: "INSERT",
        payload: JSON.stringify(payloadObj),
        idempotency_key: `SECOFF-${officerUuid}`,
        status: "PROCESSED",
      })
      .select("id, processed_at")
      .single();

    if (error) return NextResponse.json({ error: error.message }, { status: 500 });
    return NextResponse.json(
      {
        status: "CREATED",
        officer: { id: inserted.id, ...payloadObj, updatedAt: inserted.processed_at },
      },
      { status: 201 }
    );
  } catch (err) {
    return NextResponse.json({ error: String(err) }, { status: 500 });
  }
}

// تعديل بيانات رجل أمن مع فحص صلاحية المدينة/القرية
export async function PATCH(req: NextRequest) {
  const auth = await requireAuth(["ADMIN", "INSPECTOR", "IMAM"], req);
  if (!auth.ok) return auth.response;

  const { supabase, role, village } = auth.context;
  const isAdmin = role === "ADMIN";

  try {
    const parsed = await parseJsonBody<Record<string, unknown>>(req);
    if (!parsed.ok) return parsed.response;

    const id = cleanString(parsed.data.id, 100);
    if (!id || !UUID_REGEX.test(id)) {
      return NextResponse.json({ error: "المعرف غير صالح" }, { status: 400 });
    }

    const { data: existingRow } = await supabase
      .from("sync_outbox_queue")
      .select("id, payload")
      .eq("id", id)
      .eq("entity_type", "SECURITY_OFFICER")
      .maybeSingle();

    if (!existingRow) {
      return NextResponse.json({ error: "سجل رجل الأمن غير موجود" }, { status: 404 });
    }

    const prevPayload = JSON.parse(existingRow.payload) as Record<string, unknown>;
    if (!matchesUserScope(prevPayload, isAdmin, village)) {
      return NextResponse.json(
        { error: "غير مسموح بتعديل رجل أمن خارج نطاق مدينتك/قريتك (Forbidden)" },
        { status: 403 }
      );
    }

    const payloadObj = buildOfficerPayload(
      parsed.data,
      role,
      village,
      String(prevPayload.badgeNumber || "")
    );
    if (!payloadObj.fullName) {
      return NextResponse.json({ error: "الاسم الكامل لرجل الأمن مطلوب" }, { status: 400 });
    }

    const { data: updated, error } = await supabase
      .from("sync_outbox_queue")
      .update({
        payload: JSON.stringify(payloadObj),
        processed_at: new Date().toISOString(),
      })
      .eq("id", id)
      .select("id, processed_at")
      .single();

    if (error) return NextResponse.json({ error: error.message }, { status: 500 });
    return NextResponse.json({
      status: "UPDATED",
      officer: { id: updated.id, ...payloadObj, updatedAt: updated.processed_at },
    });
  } catch (err) {
    return NextResponse.json({ error: String(err) }, { status: 500 });
  }
}

// حذف سجل رجل أمن مع فحص صلاحية المدينة/القرية
export async function DELETE(req: NextRequest) {
  const auth = await requireAuth(["ADMIN", "INSPECTOR", "IMAM"], req);
  if (!auth.ok) return auth.response;

  const { supabase, role, village } = auth.context;
  const isAdmin = role === "ADMIN";
  const id = req.nextUrl.searchParams.get("id") || "";

  if (!id || !UUID_REGEX.test(id)) {
    return NextResponse.json({ error: "المعرف غير صالح" }, { status: 400 });
  }

  try {
    const { data: existingRow } = await supabase
      .from("sync_outbox_queue")
      .select("id, payload")
      .eq("id", id)
      .eq("entity_type", "SECURITY_OFFICER")
      .maybeSingle();

    if (!existingRow) {
      return NextResponse.json({ error: "السجل غير موجود" }, { status: 404 });
    }

    const prevPayload = JSON.parse(existingRow.payload) as Record<string, unknown>;
    if (!matchesUserScope(prevPayload, isAdmin, village)) {
      return NextResponse.json(
        { error: "غير مسموح بحذف سجل خارج نطاق مدينتك/قريتك (Forbidden)" },
        { status: 403 }
      );
    }

    const { error } = await supabase
      .from("sync_outbox_queue")
      .delete()
      .eq("id", id)
      .eq("entity_type", "SECURITY_OFFICER");

    if (error) return NextResponse.json({ error: error.message }, { status: 500 });
    return NextResponse.json({ status: "DELETED" });
  } catch (err) {
    return NextResponse.json({ error: String(err) }, { status: 500 });
  }
}
