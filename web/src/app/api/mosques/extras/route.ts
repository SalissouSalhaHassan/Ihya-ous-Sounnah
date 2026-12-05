import { randomUUID } from "crypto";
import { NextRequest, NextResponse } from "next/server";
import {
  requireAuth,
  resolveOrganizationId,
  resolveVillageMosqueIds,
} from "@/infrastructure/supabase/auth";
import { cleanString, parseJsonBody } from "@/lib/validation";

const UUID_REGEX = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

// جلب حراس المساجد، سجل الحضور والغياب، ومجالس العلم وما يُدرّس
export async function GET(req: NextRequest) {
  const auth = await requireAuth(undefined, req);
  if (!auth.ok) return auth.response;

  const { supabase, organizationId } = auth.context;

  try {
    const villageMosqueIds = await resolveVillageMosqueIds(auth.context);
    const orgId = organizationId || (await resolveOrganizationId(auth.context));

    // 1. حراس المساجد (mosque_staff WHERE role = 'GUARD')
    let guardsQuery = supabase
      .from("mosque_staff")
      .select("id, mosque_id, full_name, role, phone, status, created_at, mosques(name, city)")
      .eq("role", "GUARD")
      .order("created_at", { ascending: false });

    if (orgId) guardsQuery = guardsQuery.eq("organization_id", orgId);
    if (villageMosqueIds !== null) {
      if (villageMosqueIds.length === 0) {
        return NextResponse.json({ guards: [], attendance: [], lessons: [] });
      }
      guardsQuery = guardsQuery.in("mosque_id", villageMosqueIds);
    }

    // 2. سجل الحضور والغياب ومجالس العلم من sync_outbox_queue
    let extrasQuery = supabase
      .from("sync_outbox_queue")
      .select("id, entity_type, entity_id, payload, processed_at")
      .in("entity_type", ["GUARD_ATTENDANCE", "MAJALIS_ILM"])
      .order("processed_at", { ascending: false })
      .limit(300);

    if (orgId) extrasQuery = extrasQuery.eq("organization_id", orgId);

    const [{ data: guardsData, error: gErr }, { data: extrasData, error: eErr }] =
      await Promise.all([guardsQuery, extrasQuery]);

    if (gErr) return NextResponse.json({ error: gErr.message }, { status: 500 });
    if (eErr) return NextResponse.json({ error: eErr.message }, { status: 500 });

    const allowedMosqueSet =
      villageMosqueIds !== null ? new Set(villageMosqueIds) : null;

    const attendance: Record<string, unknown>[] = [];
    const lessons: Record<string, unknown>[] = [];

    for (const row of extrasData || []) {
      let payload: Record<string, unknown> = {};
      try {
        payload = JSON.parse(row.payload);
      } catch {
        continue;
      }
      const mId = String(payload.mosqueId || row.entity_id || "");
      if (allowedMosqueSet && mId && !allowedMosqueSet.has(mId)) {
        continue;
      }

      if (row.entity_type === "GUARD_ATTENDANCE") {
        attendance.push({
          id: row.id,
          ...payload,
          recordedAt: row.processed_at,
        });
      } else if (row.entity_type === "MAJALIS_ILM") {
        lessons.push({
          id: row.id,
          ...payload,
          createdAt: row.processed_at,
        });
      }
    }

    return NextResponse.json({
      guards: guardsData || [],
      attendance,
      lessons,
    });
  } catch (err) {
    return NextResponse.json({ error: String(err) }, { status: 500 });
  }
}

// تسجيل حارس أمن، أو رصد حضور/غياب، أو إضافة مجلس علم وما يُدرّس
export async function POST(req: NextRequest) {
  const auth = await requireAuth(["ADMIN", "INSPECTOR", "IMAM", "SCHOLAR"], req);
  if (!auth.ok) return auth.response;

  const { supabase } = auth.context;

  try {
    const parsed = await parseJsonBody<Record<string, unknown>>(req);
    if (!parsed.ok) return parsed.response;

    const kind = String(parsed.data.kind || "").toUpperCase();
    const orgId = await resolveOrganizationId(auth.context);
    if (!orgId) {
      return NextResponse.json(
        { error: "لا توجد منظمة مفعّلة في قاعدة البيانات" },
        { status: 400 }
      );
    }

    const resolveMosque = async (rawMosqueId: unknown) => {
      const mId = typeof rawMosqueId === "string" && UUID_REGEX.test(rawMosqueId)
        ? rawMosqueId
        : null;
      if (mId) {
        const { data } = await supabase
          .from("mosques")
          .select("id, name")
          .eq("id", mId)
          .maybeSingle();
        if (data) return data;
      }
      const { data: first } = await supabase
        .from("mosques")
        .select("id, name")
        .eq("organization_id", orgId)
        .limit(1)
        .maybeSingle();
      return first || null;
    };

    if (kind === "GUARD") {
      const fullName = cleanString(parsed.data.fullName, 255);
      if (!fullName) {
        return NextResponse.json({ error: "اسم الحارس مطلوب" }, { status: 400 });
      }
      const mosque = await resolveMosque(parsed.data.mosqueId);
      if (!mosque) {
        return NextResponse.json({ error: "يرجى تسجيل مسجد أولاً" }, { status: 400 });
      }
      const phone = cleanString(parsed.data.phone, 50);
      const shift = cleanString(parsed.data.shift, 50) || "DAY_SHIFT";

      const { data: guard, error } = await supabase
        .from("mosque_staff")
        .insert({
          organization_id: orgId,
          mosque_id: mosque.id,
          full_name: fullName,
          role: "GUARD",
          phone,
          status: shift,
        })
        .select("id, mosque_id, full_name, role, phone, status, mosques(name, city)")
        .single();

      if (error) return NextResponse.json({ error: error.message }, { status: 500 });
      return NextResponse.json({ status: "SUCCESS", guard }, { status: 201 });
    }

    if (kind === "ATTENDANCE") {
      const guardId = cleanString(parsed.data.guardId, 100);
      const guardName = cleanString(parsed.data.guardName, 255);
      const date =
        cleanString(parsed.data.date, 20) || new Date().toISOString().split("T")[0];
      const status = String(parsed.data.status || "PRESENT").toUpperCase();
      const notes = cleanString(parsed.data.notes, 300) || "";
      const shift = cleanString(parsed.data.shift, 50) || "DAY_SHIFT";
      const mosque = await resolveMosque(parsed.data.mosqueId);

      if (!guardId || !guardName) {
        return NextResponse.json({ error: "بيانات الحارس مطلوبة" }, { status: 400 });
      }

      const idempotencyKey = `ATT-${guardId}-${date}`;
      const payloadObj = {
        guardId,
        guardName,
        mosqueId: mosque?.id || String(parsed.data.mosqueId || ""),
        mosqueName: mosque?.name || cleanString(parsed.data.mosqueName, 255) || "",
        date,
        status: ["PRESENT", "ABSENT", "EXCUSED"].includes(status) ? status : "PRESENT",
        shift,
        notes,
      };

      const { data: existing } = await supabase
        .from("sync_outbox_queue")
        .select("id")
        .eq("idempotency_key", idempotencyKey)
        .maybeSingle();

      if (existing) {
        const { error } = await supabase
          .from("sync_outbox_queue")
          .update({
            payload: JSON.stringify(payloadObj),
            processed_at: new Date().toISOString(),
          })
          .eq("id", existing.id);
        if (error) return NextResponse.json({ error: error.message }, { status: 500 });
        return NextResponse.json({
          status: "UPDATED",
          record: { id: existing.id, ...payloadObj },
        });
      }

      const entityUuid = UUID_REGEX.test(guardId) ? guardId : orgId;
      const { data: inserted, error } = await supabase
        .from("sync_outbox_queue")
        .insert({
          organization_id: orgId,
          device_id: "MOSQUE_GUARD_ATTENDANCE",
          entity_type: "GUARD_ATTENDANCE",
          entity_id: entityUuid,
          action: "RECORD",
          payload: JSON.stringify(payloadObj),
          idempotency_key: idempotencyKey,
          status: "PROCESSED",
        })
        .select("id")
        .single();

      if (error) return NextResponse.json({ error: error.message }, { status: 500 });
      return NextResponse.json(
        { status: "CREATED", record: { id: inserted.id, ...payloadObj } },
        { status: 201 }
      );
    }

    if (kind === "LESSON") {
      const title = cleanString(parsed.data.title, 255);
      const teacherName = cleanString(parsed.data.teacherName, 255);
      const subjectBook = cleanString(parsed.data.subjectBook, 255);
      const schedule = cleanString(parsed.data.schedule, 150) || "";
      const targetGroup = cleanString(parsed.data.targetGroup, 100) || "";
      const notes = cleanString(parsed.data.notes, 400) || "";

      if (!title || !subjectBook) {
        return NextResponse.json(
          { error: "عنوان المجلس والكتاب أو المادة العلمية مطلوبان" },
          { status: 400 }
        );
      }

      const mosque = await resolveMosque(parsed.data.mosqueId);
      const lessonId = randomUUID();
      const payloadObj = {
        mosqueId: mosque?.id || String(parsed.data.mosqueId || ""),
        mosqueName: mosque?.name || cleanString(parsed.data.mosqueName, 255) || "",
        title,
        teacherName: teacherName || "الشيخ المدرّس",
        subjectBook,
        schedule,
        targetGroup,
        notes,
      };

      const { data: inserted, error } = await supabase
        .from("sync_outbox_queue")
        .insert({
          organization_id: orgId,
          device_id: "MOSQUE_MAJALIS_ILM",
          entity_type: "MAJALIS_ILM",
          entity_id: mosque?.id || orgId,
          action: "INSERT",
          payload: JSON.stringify(payloadObj),
          idempotency_key: `MAJLIS-${lessonId}`,
          status: "PROCESSED",
        })
        .select("id")
        .single();

      if (error) return NextResponse.json({ error: error.message }, { status: 500 });
      return NextResponse.json(
        { status: "CREATED", lesson: { id: inserted.id, ...payloadObj } },
        { status: 201 }
      );
    }

    return NextResponse.json({ error: "نوع العملية غير مدعوم" }, { status: 400 });
  } catch (err) {
    return NextResponse.json({ error: String(err) }, { status: 500 });
  }
}

// تعديل بيانات حارس أمن أو مجلس علم
export async function PATCH(req: NextRequest) {
  const auth = await requireAuth(["ADMIN", "INSPECTOR", "IMAM", "SCHOLAR"], req);
  if (!auth.ok) return auth.response;

  const { supabase } = auth.context;

  try {
    const parsed = await parseJsonBody<Record<string, unknown>>(req);
    if (!parsed.ok) return parsed.response;

    const kind = String(parsed.data.kind || "").toUpperCase();
    const id = cleanString(parsed.data.id, 100);
    if (!id || !UUID_REGEX.test(id)) {
      return NextResponse.json({ error: "المعرف غير صالح" }, { status: 400 });
    }

    if (kind === "GUARD") {
      const fullName = cleanString(parsed.data.fullName, 255);
      if (!fullName) {
        return NextResponse.json({ error: "اسم الحارس مطلوب" }, { status: 400 });
      }
      const updateObj: Record<string, unknown> = {
        full_name: fullName,
        phone: cleanString(parsed.data.phone, 50),
        status: cleanString(parsed.data.shift, 50) || "DAY_SHIFT",
        updated_at: new Date().toISOString(),
      };
      const mId = cleanString(parsed.data.mosqueId, 100);
      if (mId && UUID_REGEX.test(mId)) {
        updateObj.mosque_id = mId;
      }

      const { data: guard, error } = await supabase
        .from("mosque_staff")
        .update(updateObj)
        .eq("id", id)
        .select("id, mosque_id, full_name, role, phone, status, mosques(name, city)")
        .single();

      if (error) return NextResponse.json({ error: error.message }, { status: 500 });
      return NextResponse.json({ status: "UPDATED", guard });
    }

    if (kind === "LESSON") {
      const title = cleanString(parsed.data.title, 255);
      const subjectBook = cleanString(parsed.data.subjectBook, 255);
      if (!title || !subjectBook) {
        return NextResponse.json(
          { error: "عنوان المجلس والكتاب أو المادة العلمية مطلوبان" },
          { status: 400 }
        );
      }

      let mosqueName = cleanString(parsed.data.mosqueName, 255) || "";
      const mId = cleanString(parsed.data.mosqueId, 100);
      if (mId && UUID_REGEX.test(mId)) {
        const { data: mRow } = await supabase
          .from("mosques")
          .select("id, name")
          .eq("id", mId)
          .maybeSingle();
        if (mRow?.name) mosqueName = mRow.name;
      }

      const payloadObj = {
        mosqueId: mId || "",
        mosqueName,
        title,
        teacherName: cleanString(parsed.data.teacherName, 255) || "الشيخ المدرّس",
        subjectBook,
        schedule: cleanString(parsed.data.schedule, 150) || "",
        targetGroup: cleanString(parsed.data.targetGroup, 100) || "",
        notes: cleanString(parsed.data.notes, 400) || "",
      };

      const { error } = await supabase
        .from("sync_outbox_queue")
        .update({
          ...(mId && UUID_REGEX.test(mId) ? { entity_id: mId } : {}),
          payload: JSON.stringify(payloadObj),
          processed_at: new Date().toISOString(),
        })
        .eq("id", id);

      if (error) return NextResponse.json({ error: error.message }, { status: 500 });
      return NextResponse.json({ status: "UPDATED", lesson: { id, ...payloadObj } });
    }

    return NextResponse.json({ error: "نوع التعديل غير مدعوم" }, { status: 400 });
  } catch (err) {
    return NextResponse.json({ error: String(err) }, { status: 500 });
  }
}

export async function DELETE(req: NextRequest) {
  const auth = await requireAuth(["ADMIN", "INSPECTOR", "IMAM"], req);
  if (!auth.ok) return auth.response;

  const { supabase } = auth.context;
  const kind = (req.nextUrl.searchParams.get("kind") || "").toUpperCase();
  const id = req.nextUrl.searchParams.get("id") || "";

  if (!id || !UUID_REGEX.test(id)) {
    return NextResponse.json({ error: "المعرف غير صالح" }, { status: 400 });
  }

  try {
    if (kind === "GUARD") {
      const { error } = await supabase.from("mosque_staff").delete().eq("id", id);
      if (error) return NextResponse.json({ error: error.message }, { status: 500 });
      return NextResponse.json({ status: "DELETED" });
    }

    const { error } = await supabase.from("sync_outbox_queue").delete().eq("id", id);
    if (error) return NextResponse.json({ error: error.message }, { status: 500 });
    return NextResponse.json({ status: "DELETED" });
  } catch (err) {
    return NextResponse.json({ error: String(err) }, { status: 500 });
  }
}
