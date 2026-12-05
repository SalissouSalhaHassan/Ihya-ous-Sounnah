import { randomUUID } from "crypto";
import { NextRequest, NextResponse } from "next/server";
import {
  requireAuth,
  resolveOrganizationId,
} from "@/infrastructure/supabase/auth";
import { cleanString, parseJsonBody } from "@/lib/validation";

const COMMISSION_IDS = [
  "restauration",
  "waqf",
  "communication",
  "ressources",
  "hebergement",
  "oulemas",
  "agaji",
] as const;

export interface StoredCommissionMember {
  id: string;
  num: string;
  fonction: string;
  name: string;
  contact: string;
  address: string;
  email: string;
  nationalId: string;
  notes: string;
}

export interface StoredVillageDirectory {
  id: string;
  villageKey: string;
  villageName: string;
  commissions: Record<string, StoredCommissionMember[]>;
  updatedAt?: string;
}

function slugifyVillage(name: string): string {
  const lower = name.toLowerCase().trim();
  if (lower.includes("coordination régionale de maradi") || lower === "maradi-cr") {
    return "maradi-cr";
  }
  const ascii = lower
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-z0-9\u0600-\u06FF]+/g, "-")
    .replace(/^-+|-+$/g, "");
  return ascii || "village";
}

function normalizeCommissionsMap(
  raw: unknown
): Record<string, StoredCommissionMember[]> {
  const result: Record<string, StoredCommissionMember[]> = {};
  for (const cid of COMMISSION_IDS) {
    result[cid] = [];
  }

  const normalizeMemberList = (list: unknown, cid: string): StoredCommissionMember[] => {
    if (!Array.isArray(list)) return [];
    const out: StoredCommissionMember[] = [];
    for (let i = 0; i < list.length; i++) {
      const item = list[i];
      if (!item || typeof item !== "object") continue;
      const m = item as Record<string, unknown>;
      const name = cleanString(m.name, 200) || "";
      if (!name) continue;
      const fonction =
        cleanString(m.fonction ?? m.role, 160) || "Membre";
      const contact =
        cleanString(m.contact ?? m.phone, 80) || "";
      const id =
        cleanString(m.id, 80) || `${cid}_${String(out.length + 1).padStart(2, "0")}`;
      out.push({
        id,
        num: String(out.length + 1).padStart(2, "0"),
        fonction,
        name,
        contact,
        address: cleanString(m.address, 200) || "",
        email: cleanString(m.email, 160) || "",
        nationalId: cleanString(m.nationalId, 80) || "",
        notes: cleanString(m.notes, 400) || "",
      });
    }
    return out;
  };

  // Accept either array format [{ id, members }] (Web) or map format { restauration: [...] } (Mobile)
  if (Array.isArray(raw)) {
    for (const entry of raw) {
      if (!entry || typeof entry !== "object") continue;
      const c = entry as Record<string, unknown>;
      const cid = String(c.id || "").trim();
      if (cid) {
        result[cid] = normalizeMemberList(c.members, cid);
      }
    }
  } else if (raw && typeof raw === "object") {
    for (const [cid, list] of Object.entries(raw as Record<string, unknown>)) {
      if (cid.trim()) {
        result[cid.trim()] = normalizeMemberList(list, cid.trim());
      }
    }
  }

  return result;
}

function matchesVillageScope(
  villageName: string,
  isAdmin: boolean,
  userVillage: string | null
): boolean {
  if (isAdmin || !userVillage) return true;
  const scope = userVillage.toLowerCase().trim();
  const target = villageName.toLowerCase().trim();
  return target.includes(scope) || scope.includes(target);
}

// جلب جميع القرى واللجان الجهوية وأعضائها مع عزل الصلاحيات حسب القرية
export async function GET(req: NextRequest) {
  const auth = await requireAuth(undefined, req);
  if (!auth.ok) return auth.response;

  const { supabase, organizationId, role, village } = auth.context;
  const isAdmin = role === "ADMIN";

  try {
    let query = supabase
      .from("sync_outbox_queue")
      .select("id, payload, processed_at")
      .eq("entity_type", "COMMISSION_VILLAGE")
      .order("processed_at", { ascending: false })
      .limit(500);

    if (organizationId) {
      query = query.eq("organization_id", organizationId);
    }

    const { data, error } = await query;
    if (error) {
      return NextResponse.json({ error: error.message }, { status: 500 });
    }

    const byKey = new Map<string, StoredVillageDirectory>();
    for (const row of data || []) {
      let payload: Record<string, unknown> = {};
      try {
        payload = JSON.parse(row.payload);
      } catch {
        continue;
      }
      const villageName = cleanString(payload.villageName, 200) || "";
      if (!villageName) continue;
      if (!matchesVillageScope(villageName, isAdmin, village)) {
        continue;
      }
      const villageKey = slugifyVillage(villageName);
      if (!byKey.has(villageKey)) {
        byKey.set(villageKey, {
          id: row.id,
          villageKey,
          villageName,
          commissions: normalizeCommissionsMap(payload.commissions),
          updatedAt: row.processed_at,
        });
      }
    }

    // Put Maradi HQ first if present
    const directories = Array.from(byKey.values()).sort((a, b) => {
      if (a.villageKey === "maradi-cr") return -1;
      if (b.villageKey === "maradi-cr") return 1;
      return a.villageName.localeCompare(b.villageName);
    });

    return NextResponse.json(
      {
        isAdmin,
        role,
        village: village || null,
        directories,
      },
      { headers: { "Cache-Control": "no-store, max-age=0" } }
    );
  } catch (err) {
    return NextResponse.json({ error: String(err) }, { status: 500 });
  }
}

// حفظ أو تحديث قرية كاملة بلجانها الـ 7 وأعضائها (يدعم الويب والجوال معاً)
export async function POST(req: NextRequest) {
  const auth = await requireAuth(undefined, req);
  if (!auth.ok) return auth.response;

  const { supabase, organizationId, role, village } = auth.context;
  const isAdmin = role === "ADMIN";

  try {
    const parsed = await parseJsonBody<Record<string, unknown>>(req);
    if (!parsed.ok) return parsed.response;

    const rawName = cleanString(parsed.data.villageName, 200) || "";
    const effectiveVillageName =
      !isAdmin && village ? village : rawName;

    if (!effectiveVillageName) {
      return NextResponse.json(
        { error: "اسم القرية أو الشعبة مطلوب" },
        { status: 400 }
      );
    }

    if (!matchesVillageScope(effectiveVillageName, isAdmin, village)) {
      return NextResponse.json(
        { error: "غير مسموح بتعديل لجان قرية خارج نطاق صلاحيتك (Forbidden)" },
        { status: 403 }
      );
    }

    const villageKey = slugifyVillage(effectiveVillageName);
    const commissions = normalizeCommissionsMap(parsed.data.commissions);

    const orgId = organizationId || (await resolveOrganizationId(auth.context));
    if (!orgId) {
      return NextResponse.json(
        { error: "لا توجد منظمة مفعّلة في قاعدة البيانات" },
        { status: 400 }
      );
    }

    const payloadObj = {
      villageKey,
      villageName: effectiveVillageName,
      commissions,
    };

    // البحث عن سجل موجود لنفس القرية لتحديثه بدلاً من تكراره
    let findQuery = supabase
      .from("sync_outbox_queue")
      .select("id, payload")
      .eq("entity_type", "COMMISSION_VILLAGE")
      .order("processed_at", { ascending: false })
      .limit(200);
    if (organizationId) {
      findQuery = findQuery.eq("organization_id", organizationId);
    }
    const { data: existingRows } = await findQuery;

    let matchingRowId: string | null = null;
    for (const row of existingRows || []) {
      try {
        const p = JSON.parse(row.payload) as Record<string, unknown>;
        const pName = String(p.villageName || "");
        const pKey = slugifyVillage(pName);
        if (
          pKey === villageKey ||
          pName.toLowerCase().trim() === effectiveVillageName.toLowerCase().trim()
        ) {
          matchingRowId = row.id;
          break;
        }
      } catch {
        continue;
      }
    }

    if (matchingRowId) {
      const { data: updated, error: updateErr } = await supabase
        .from("sync_outbox_queue")
        .update({
          payload: JSON.stringify(payloadObj),
          processed_at: new Date().toISOString(),
        })
        .eq("id", matchingRowId)
        .select("id, processed_at")
        .maybeSingle();

      if (!updateErr && updated) {
        return NextResponse.json({
          status: "UPDATED",
          directory: {
            id: updated.id,
            ...payloadObj,
            updatedAt: updated.processed_at,
          },
        });
      }
      // Fallback: if RLS blocks UPDATE on sync_outbox_queue, insert a newer versioned row
    }

    const entityUuid = randomUUID();
    const { data: inserted, error } = await supabase
      .from("sync_outbox_queue")
      .insert({
        organization_id: orgId,
        device_id: "COMMISSIONS_REGISTRY",
        entity_type: "COMMISSION_VILLAGE",
        entity_id: entityUuid,
        action: "INSERT",
        payload: JSON.stringify(payloadObj),
        idempotency_key: `COMM-${villageKey.slice(0, 80)}-${entityUuid.slice(0, 8)}`,
        status: "PROCESSED",
        processed_at: new Date().toISOString(),
      })
      .select("id, processed_at")
      .single();

    if (error) return NextResponse.json({ error: error.message }, { status: 500 });
    return NextResponse.json(
      {
        status: "CREATED",
        directory: {
          id: inserted.id,
          ...payloadObj,
          updatedAt: inserted.processed_at,
        },
      },
      { status: 201 }
    );
  } catch (err) {
    return NextResponse.json({ error: String(err) }, { status: 500 });
  }
}

// حذف قرية مخصصة (للمدير العام ADMIN فقط، مع حماية المقر الجهوي maradi-cr)
export async function DELETE(req: NextRequest) {
  const auth = await requireAuth(["ADMIN"], req);
  if (!auth.ok) return auth.response;

  const { supabase, organizationId } = auth.context;
  const villageKey = (req.nextUrl.searchParams.get("villageKey") || "").trim();
  const villageName = (req.nextUrl.searchParams.get("villageName") || "").trim();

  if (!villageKey && !villageName) {
    return NextResponse.json({ error: "معرف القرية مطلوب" }, { status: 400 });
  }
  if (villageKey === "maradi-cr" || slugifyVillage(villageName) === "maradi-cr") {
    return NextResponse.json(
      { error: "لا يمكن حذف المقر الجهوي الرئيسي بمرادي" },
      { status: 400 }
    );
  }

  try {
    let findQuery = supabase
      .from("sync_outbox_queue")
      .select("id, payload")
      .eq("entity_type", "COMMISSION_VILLAGE");
    if (organizationId) {
      findQuery = findQuery.eq("organization_id", organizationId);
    }
    const { data: existingRows } = await findQuery;

    const idsToDelete: string[] = [];
    for (const row of existingRows || []) {
      try {
        const p = JSON.parse(row.payload) as Record<string, unknown>;
        const pKey = String(p.villageKey || slugifyVillage(String(p.villageName || "")));
        const pName = String(p.villageName || "").toLowerCase().trim();
        if (
          (villageKey && pKey === villageKey) ||
          (villageName && pName === villageName.toLowerCase())
        ) {
          idsToDelete.push(row.id);
        }
      } catch {
        continue;
      }
    }

    if (idsToDelete.length > 0) {
      const { error } = await supabase
        .from("sync_outbox_queue")
        .delete()
        .in("id", idsToDelete);
      if (error) return NextResponse.json({ error: error.message }, { status: 500 });
    }

    return NextResponse.json({ status: "DELETED", deletedCount: idsToDelete.length });
  } catch (err) {
    return NextResponse.json({ error: String(err) }, { status: 500 });
  }
}
