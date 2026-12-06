import { NextRequest, NextResponse } from "next/server";
import {
  requireAuth,
  resolveOrganizationId,
  extractScopeTokens,
  matchesLocationScope,
} from "@/infrastructure/supabase/auth";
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
      const tokens = extractScopeTokens(village);
      if (tokens.length > 0) {
        query = query.or(
          tokens.map((t) => `village.ilike.%${t}%,city.ilike.%${t}%`).join(",")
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

const UUID_REGEX = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

// تعديل بيانات مسجد موجود مع تحديث كادره (إمام، نائب إمام، مؤذن، نائب مؤذن) وموقعه الجغرافي
export async function PATCH(req: NextRequest) {
  const auth = await requireAuth(["ADMIN", "INSPECTOR", "IMAM"], req);
  if (!auth.ok) return auth.response;

  const { supabase, role, village: userVillage } = auth.context;

  try {
    const parsed = await parseJsonBody<Record<string, unknown>>(req);
    if (!parsed.ok) return parsed.response;

    const id = cleanString(parsed.data.id, 100);
    if (!id || !UUID_REGEX.test(id)) {
      return NextResponse.json({ error: "معرف المسجد غير صالح" }, { status: 400 });
    }

    const { data: existing } = await supabase
      .from("mosques")
      .select("id, organization_id, village, city")
      .eq("id", id)
      .maybeSingle();

    if (!existing) {
      return NextResponse.json({ error: "المسجد غير موجود" }, { status: 404 });
    }

    if (role !== "ADMIN" && userVillage) {
      const target = `${existing.village || ""} ${existing.city || ""}`;
      if (!matchesLocationScope(target, false, userVillage)) {
        return NextResponse.json(
          { error: "غير مسموح بتعديل مسجد خارج نطاق قريتك (Forbidden)" },
          { status: 403 }
        );
      }
    }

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

    const { data: updated, error } = await supabase
      .from("mosques")
      .update({
        name: cleanName,
        type: cleanString(type, 50) || "JUMA",
        city: cleanString(city, 100) || "Maradi",
        village:
          role !== "ADMIN" && userVillage
            ? userVillage
            : cleanString(village, 100),
        latitude: parseCoord(latitude),
        longitude: parseCoord(longitude),
        capacity: Math.round(parsePositiveNumber(capacity) ?? 100),
        has_water_well: Boolean(hasWaterWell),
        has_solar_power: Boolean(hasSolarPower),
        updated_at: new Date().toISOString(),
      })
      .eq("id", id)
      .select()
      .single();

    if (error) {
      return NextResponse.json({ error: error.message }, { status: 500 });
    }

    const rolesToSync: [unknown, string][] = [
      [imamName, "IMAM"],
      [deputyImamName, "DEPUTY_IMAM"],
      [muezzinName, "MUEZZIN"],
      [deputyMuezzinName, "DEPUTY_MUEZZIN"],
    ];

    for (const [rawVal, roleCode] of rolesToSync) {
      if (rawVal === undefined) continue;
      const cleaned = cleanString(rawVal, 255);
      const { data: staffRow } = await supabase
        .from("mosque_staff")
        .select("id")
        .eq("mosque_id", id)
        .eq("role", roleCode)
        .limit(1)
        .maybeSingle();

      if (cleaned) {
        if (staffRow?.id) {
          await supabase
            .from("mosque_staff")
            .update({ full_name: cleaned, updated_at: new Date().toISOString() })
            .eq("id", staffRow.id);
        } else {
          await supabase.from("mosque_staff").insert({
            organization_id: existing.organization_id,
            mosque_id: id,
            full_name: cleaned,
            role: roleCode,
            status: "ACTIVE",
          });
        }
      } else if (staffRow?.id) {
        await supabase.from("mosque_staff").delete().eq("id", staffRow.id);
      }
    }

    return NextResponse.json({ status: "UPDATED", mosque: updated });
  } catch (err) {
    return NextResponse.json({ error: String(err) }, { status: 500 });
  }
}

// حذف مسجد من قاعدة البيانات (مع التحقق من الصلاحيات والعلاقات المرتبطة)
export async function DELETE(req: NextRequest) {
  const auth = await requireAuth(["ADMIN", "INSPECTOR", "IMAM"], req);
  if (!auth.ok) return auth.response;

  const { supabase, role, village: userVillage } = auth.context;
  const id = req.nextUrl.searchParams.get("id") || "";

  if (!id || !UUID_REGEX.test(id)) {
    return NextResponse.json({ error: "معرف المسجد غير صالح" }, { status: 400 });
  }

  try {
    const { data: existing } = await supabase
      .from("mosques")
      .select("id, village, city")
      .eq("id", id)
      .maybeSingle();

    if (!existing) {
      return NextResponse.json({ error: "المسجد غير موجود" }, { status: 404 });
    }

    if (role !== "ADMIN" && userVillage) {
      const target = `${existing.village || ""} ${existing.city || ""}`;
      if (!matchesLocationScope(target, false, userVillage)) {
        return NextResponse.json(
          { error: "غير مسموح بحذف مسجد خارج نطاق قريتك (Forbidden)" },
          { status: 403 }
        );
      }
    }

    // محاولة حذف الكادر والبيانات الإضافية التابعة للمسجد أولاً
    await supabase.from("mosque_staff").delete().eq("mosque_id", id);

    const { error } = await supabase.from("mosques").delete().eq("id", id);
    if (error) {
      return NextResponse.json(
        {
          error:
            error.code === "23503"
              ? "تعذر حذف المسجد لوجود عقود زواج أو حلقات قرآن مرتبطة به"
              : error.message,
        },
        { status: error.code === "23503" ? 409 : 500 }
      );
    }

    return NextResponse.json({ status: "DELETED" });
  } catch (err) {
    return NextResponse.json({ error: String(err) }, { status: 500 });
  }
}
