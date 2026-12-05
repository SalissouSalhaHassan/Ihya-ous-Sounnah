import { NextRequest, NextResponse } from "next/server";
import { requireAuth, resolveOrganizationId } from "@/infrastructure/supabase/auth";
import { cleanString, parseJsonBody, parsePositiveNumber } from "@/lib/validation";

function parseCoord(val: unknown): number | null {
  if (val === null || val === undefined || val === "") return null;
  const num = Number(val);
  return Number.isFinite(num) ? num : null;
}

// جلب قائمة المساجد من Supabase مع الكادر الكامل (إمام، نائب إمام، مؤذن، نائب مؤذن، حراس) والإحداثيات
export async function GET(req: NextRequest) {
  const auth = await requireAuth(undefined, req);
  if (!auth.ok) return auth.response;

  const { supabase, organizationId, role, village } = auth.context;

  try {
    let query = supabase
      .from("mosques")
      .select("*, organizations(name, country), mosque_staff(id, full_name, role, phone, status)")
      .order("created_at", { ascending: false });

    if (organizationId) {
      query = query.eq("organization_id", organizationId);
    }

    if (role !== "ADMIN" && village) {
      const safeVillage = village.replace(/[,%*()]/g, "").trim();
      if (safeVillage) {
        query = query.or(
          `village.ilike.%${safeVillage}%,city.ilike.%${safeVillage}%`
        );
      }
    }

    const { data: mosques, error } = await query;

    if (error) {
      return NextResponse.json({ error: error.message }, { status: 500 });
    }

    return NextResponse.json({ mosques });
  } catch (err) {
    return NextResponse.json({ error: String(err) }, { status: 500 });
  }
}

// تسجيل مسجد جديد مباشرة في Supabase مع بيانات الإمام ونائبه والمؤذن ونائبه والموقع الجغرافي
export async function POST(req: NextRequest) {
  const auth = await requireAuth(["ADMIN", "INSPECTOR", "IMAM"], req);
  if (!auth.ok) return auth.response;

  const { supabase } = auth.context;

  try {
    const parsed = await parseJsonBody<Record<string, unknown>>(req);
    if (!parsed.ok) return parsed.response;

    const {
      name,
      type,
      city,
      village,
      capacity,
      hasWaterWell,
      hasSolarPower,
      latitude,
      longitude,
      imamName,
      deputyImamName,
      muezzinName,
      deputyMuezzinName,
    } = parsed.data;

    const cleanName = cleanString(name, 255);
    if (!cleanName) {
      return NextResponse.json({ error: "اسم المسجد مطلوب" }, { status: 400 });
    }

    const orgId = await resolveOrganizationId(auth.context);
    if (!orgId) {
      return NextResponse.json(
        { error: "لا توجد منظمة مفعّلة في قاعدة البيانات" },
        { status: 400 }
      );
    }

    const { data: mosque, error } = await supabase
      .from("mosques")
      .insert({
        organization_id: orgId,
        name: cleanName,
        type: cleanString(type, 50) || "JUMA",
        city: cleanString(city, 100) || "Maradi",
        village:
          auth.context.role !== "ADMIN" && auth.context.village
            ? auth.context.village
            : cleanString(village, 100),
        latitude: parseCoord(latitude),
        longitude: parseCoord(longitude),
        capacity: Math.round(parsePositiveNumber(capacity) ?? 100),
        has_water_well: Boolean(hasWaterWell),
        has_solar_power: Boolean(hasSolarPower),
      })
      .select()
      .single();

    if (error) {
      return NextResponse.json({ error: error.message }, { status: 500 });
    }

    // إدراج كادر المسجد: الإمام، نائب الإمام، المؤذن، نائب المؤذن
    if (mosque) {
      const staffRows: {
        organization_id: string;
        mosque_id: string;
        full_name: string;
        role: string;
        status: string;
      }[] = [];

      const rolesToInsert: [unknown, string][] = [
        [imamName, "IMAM"],
        [deputyImamName, "DEPUTY_IMAM"],
        [muezzinName, "MUEZZIN"],
        [deputyMuezzinName, "DEPUTY_MUEZZIN"],
      ];

      for (const [rawName, roleCode] of rolesToInsert) {
        const cleaned = cleanString(rawName, 255);
        if (cleaned) {
          staffRows.push({
            organization_id: orgId,
            mosque_id: mosque.id,
            full_name: cleaned,
            role: roleCode,
            status: "ACTIVE",
          });
        }
      }

      if (staffRows.length > 0) {
        await supabase.from("mosque_staff").insert(staffRows);
      }
    }

    return NextResponse.json({ status: "SUCCESS", mosque }, { status: 201 });
  } catch (err) {
    return NextResponse.json({ error: String(err) }, { status: 500 });
  }
}
