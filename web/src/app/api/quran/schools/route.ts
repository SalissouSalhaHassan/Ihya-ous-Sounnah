import { randomUUID } from "crypto";
import { NextRequest, NextResponse } from "next/server";
import {
  requireAuth,
  resolveOrganizationId,
  matchesLocationScope,
} from "@/infrastructure/supabase/auth";
import { cleanString, parseJsonBody } from "@/lib/validation";

const UUID_REGEX = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

function parseNum(v: unknown, fallback = 0): number {
  const n = Number(v);
  return Number.isFinite(n) && n >= 0 ? Math.round(n) : fallback;
}

function parseCoord(v: unknown): number | null {
  if (v === null || v === undefined || v === "") return null;
  const n = Number(v);
  return Number.isFinite(n) ? n : null;
}

function parseStringList(v: unknown): string[] {
  if (Array.isArray(v)) {
    return v
      .map((item) => cleanString(item, 120))
      .filter((item): item is string => Boolean(item));
  }
  if (typeof v === "string" && v.trim()) {
    return v
      .split(/[,،\n]/)
      .map((s) => s.trim())
      .filter(Boolean);
  }
  return [];
}

function buildSchoolPayload(
  data: Record<string, unknown>,
  role: string,
  userVillage: string | null
) {
  const name = cleanString(data.name, 255);
  const city = cleanString(data.city, 120) || "Maradi";
  const village =
    role !== "ADMIN" && userVillage
      ? userVillage
      : cleanString(data.village, 120) || "";

  const boysCount = parseNum(data.boysCount, 0);
  const girlsCount = parseNum(data.girlsCount, 0);
  const rawTotal = parseNum(data.studentsCount, 0);
  const studentsCount =
    boysCount + girlsCount > 0 ? boysCount + girlsCount : rawTotal;

  const urgencyRaw = String(data.urgencyLevel || "NORMAL").toUpperCase();
  const urgencyLevel = ["NORMAL", "HIGH", "CRITICAL"].includes(urgencyRaw)
    ? urgencyRaw
    : "NORMAL";

  return {
    name,
    city,
    village,
    mosqueName: cleanString(data.mosqueName, 255) || "",
    buildingType: cleanString(data.buildingType, 50) || "DUR",
    hasAccreditation: Boolean(data.hasAccreditation),
    foundedYear: cleanString(data.foundedYear, 20) || "",
    latitude: parseCoord(data.latitude),
    longitude: parseCoord(data.longitude),
    address: cleanString(data.address, 255) || "",
    directorName: cleanString(data.directorName, 255) || "",
    directorPhone: cleanString(data.directorPhone, 60) || "",
    deputyDirectorName: cleanString(data.deputyDirectorName, 255) || "",
    classroomsCount: parseNum(data.classroomsCount, 0),
    teachersCount: parseNum(data.teachersCount, 0),
    boysCount,
    girlsCount,
    studentsCount,
    hafizCount: parseNum(data.hafizCount, 0),
    toolsAvailable: parseStringList(data.toolsAvailable),
    toolsMissing: parseStringList(data.toolsMissing),
    toolsNotes: cleanString(data.toolsNotes, 400) || "",
    hasWater: Boolean(data.hasWater),
    hasElectricity: Boolean(data.hasElectricity),
    hasToilets: Boolean(data.hasToilets),
    problems: cleanString(data.problems, 1000) || "",
    urgencyLevel,
  };
}

// جلب قائمة المدارس القرآنية كاملة مع عزل القرية لغير الآدمن
export async function GET(req: NextRequest) {
  const auth = await requireAuth(undefined, req);
  if (!auth.ok) return auth.response;

  const { supabase, organizationId, role, village } = auth.context;

  try {
    const orgId = organizationId || (await resolveOrganizationId(auth.context));
    let query = supabase
      .from("sync_outbox_queue")
      .select("id, entity_id, payload, processed_at")
      .eq("entity_type", "QURAN_SCHOOL")
      .order("processed_at", { ascending: false })
      .limit(300);

    if (orgId) {
      query = query.eq("organization_id", orgId);
    }

    const { data, error } = await query;
    if (error) {
      return NextResponse.json({ error: error.message }, { status: 500 });
    }

    const safeVillage = village?.toLowerCase().trim() || "";
    const schools: Record<string, unknown>[] = [];

    for (const row of data || []) {
      let payload: Record<string, unknown> = {};
      try {
        payload = JSON.parse(row.payload);
      } catch {
        continue;
      }

      if (role !== "ADMIN" && safeVillage) {
        const loc = `${payload.village || ""} ${payload.city || ""} ${payload.name || ""}`.toLowerCase();
        if (!loc.includes(safeVillage)) {
          continue;
        }
      }

      schools.push({
        id: row.id,
        ...payload,
        updatedAt: row.processed_at,
      });
    }

    return NextResponse.json({ schools });
  } catch (err) {
    return NextResponse.json({ error: String(err) }, { status: 500 });
  }
}

// تسجيل مدرسة قرآنية جديدة بكامل بياناتها
export async function POST(req: NextRequest) {
  const auth = await requireAuth(["ADMIN", "IMAM", "INSPECTOR", "SCHOLAR"], req);
  if (!auth.ok) return auth.response;

  const { supabase, role, village } = auth.context;

  try {
    const parsed = await parseJsonBody<Record<string, unknown>>(req);
    if (!parsed.ok) return parsed.response;

    const payloadObj = buildSchoolPayload(parsed.data, role, village);
    if (!payloadObj.name) {
      return NextResponse.json({ error: "اسم المدرسة القرآنية مطلوب" }, { status: 400 });
    }

    const orgId = await resolveOrganizationId(auth.context);
    if (!orgId) {
      return NextResponse.json(
        { error: "لا توجد منظمة مفعّلة في قاعدة البيانات" },
        { status: 400 }
      );
    }

    const schoolUuid = randomUUID();
    const { data: inserted, error } = await supabase
      .from("sync_outbox_queue")
      .insert({
        organization_id: orgId,
        device_id: "QURAN_SCHOOL_MANAGER",
        entity_type: "QURAN_SCHOOL",
        entity_id: schoolUuid,
        action: "INSERT",
        payload: JSON.stringify(payloadObj),
        idempotency_key: `QSCHOOL-${schoolUuid}`,
        status: "PROCESSED",
      })
      .select("id, processed_at")
      .single();

    if (error) {
      return NextResponse.json({ error: error.message }, { status: 500 });
    }

    return NextResponse.json(
      {
        status: "CREATED",
        school: {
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

// تعديل بيانات مدرسة قرآنية موجودة
export async function PATCH(req: NextRequest) {
  const auth = await requireAuth(["ADMIN", "IMAM", "INSPECTOR", "SCHOLAR"], req);
  if (!auth.ok) return auth.response;

  const { supabase, role, village } = auth.context;

  try {
    const parsed = await parseJsonBody<Record<string, unknown>>(req);
    if (!parsed.ok) return parsed.response;

    const id = cleanString(parsed.data.id, 100);
    if (!id || !UUID_REGEX.test(id)) {
      return NextResponse.json({ error: "معرف المدرسة غير صالح" }, { status: 400 });
    }

    const { data: existingRow } = await supabase
      .from("sync_outbox_queue")
      .select("id, payload")
      .eq("id", id)
      .eq("entity_type", "QURAN_SCHOOL")
      .maybeSingle();

    if (!existingRow) {
      return NextResponse.json({ error: "المدرسة غير موجودة" }, { status: 404 });
    }

    try {
      const prev = JSON.parse(existingRow.payload) as Record<string, unknown>;
      const loc = `${prev.village || ""} ${prev.city || ""}`;
      if (!matchesLocationScope(loc, role === "ADMIN", village)) {
        return NextResponse.json(
          { error: "غير مسموح بتعديل مدرسة خارج نطاق صلاحيتك (Forbidden)" },
          { status: 403 }
        );
      }
    } catch {
      // ignore parse errors
    }

    const payloadObj = buildSchoolPayload(parsed.data, role, village);
    if (!payloadObj.name) {
      return NextResponse.json({ error: "اسم المدرسة القرآنية مطلوب" }, { status: 400 });
    }

    const { data: updated, error } = await supabase
      .from("sync_outbox_queue")
      .update({
        payload: JSON.stringify(payloadObj),
        processed_at: new Date().toISOString(),
      })
      .eq("id", id)
      .eq("entity_type", "QURAN_SCHOOL")
      .select("id, processed_at")
      .single();

    if (error) {
      return NextResponse.json({ error: error.message }, { status: 500 });
    }

    return NextResponse.json({
      status: "UPDATED",
      school: {
        id: updated.id,
        ...payloadObj,
        updatedAt: updated.processed_at,
      },
    });
  } catch (err) {
    return NextResponse.json({ error: String(err) }, { status: 500 });
  }
}

// حذف مدرسة قرآنية
export async function DELETE(req: NextRequest) {
  const auth = await requireAuth(["ADMIN", "IMAM", "INSPECTOR"], req);
  if (!auth.ok) return auth.response;

  const { supabase, role, village } = auth.context;
  const id = req.nextUrl.searchParams.get("id") || "";

  if (!id || !UUID_REGEX.test(id)) {
    return NextResponse.json({ error: "معرف المدرسة غير صالح" }, { status: 400 });
  }

  try {
    const { data: existingRow } = await supabase
      .from("sync_outbox_queue")
      .select("id, payload")
      .eq("id", id)
      .eq("entity_type", "QURAN_SCHOOL")
      .maybeSingle();

    if (!existingRow) {
      return NextResponse.json({ error: "المدرسة غير موجودة" }, { status: 404 });
    }

    try {
      const prev = JSON.parse(existingRow.payload) as Record<string, unknown>;
      const loc = `${prev.village || ""} ${prev.city || ""}`;
      if (!matchesLocationScope(loc, role === "ADMIN", village)) {
        return NextResponse.json(
          { error: "غير مسموح بحذف مدرسة خارج نطاق صلاحيتك (Forbidden)" },
          { status: 403 }
        );
      }
    } catch {
      // ignore parse errors
    }

    const { error } = await supabase
      .from("sync_outbox_queue")
      .delete()
      .eq("id", id)
      .eq("entity_type", "QURAN_SCHOOL");

    if (error) {
      return NextResponse.json({ error: error.message }, { status: 500 });
    }
    return NextResponse.json({ status: "DELETED" });
  } catch (err) {
    return NextResponse.json({ error: String(err) }, { status: 500 });
  }
}
