import { randomUUID } from "crypto";
import { NextRequest, NextResponse } from "next/server";
import {
  requireAuth,
  resolveOrganizationId,
} from "@/infrastructure/supabase/auth";
import { cleanString, parseJsonBody } from "@/lib/validation";

const UUID_REGEX = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

function parseNum(v: unknown, fallback = 0): number {
  const n = Number(v);
  return Number.isFinite(n) && n >= 0 ? Math.round(n) : fallback;
}

// جلب جميع كتب المكتبة الرقمية، ومخزون المصاحف، وسجل الإعارات من Supabase
export async function GET(req: NextRequest) {
  const auth = await requireAuth(undefined, req);
  if (!auth.ok) return auth.response;

  const { supabase, organizationId } = auth.context;

  try {
    const orgId = organizationId || (await resolveOrganizationId(auth.context));
    let query = supabase
      .from("sync_outbox_queue")
      .select("id, entity_type, payload, processed_at")
      .in("entity_type", ["LIBRARY_BOOK", "LIBRARY_LOAN", "LIBRARY_MUSHAF"])
      .order("processed_at", { ascending: false })
      .limit(500);

    if (orgId) {
      query = query.eq("organization_id", orgId);
    }

    const { data, error } = await query;
    if (error) {
      return NextResponse.json({ error: error.message }, { status: 500 });
    }

    const books: Record<string, unknown>[] = [];
    const loans: Record<string, unknown>[] = [];
    const mushafs: Record<string, unknown>[] = [];

    for (const row of data || []) {
      let payload: Record<string, unknown> = {};
      try {
        payload = JSON.parse(row.payload);
      } catch {
        continue;
      }
      const item = { id: row.id, ...payload, updatedAt: row.processed_at };
      if (row.entity_type === "LIBRARY_BOOK") books.push(item);
      else if (row.entity_type === "LIBRARY_LOAN") loans.push(item);
      else if (row.entity_type === "LIBRARY_MUSHAF") mushafs.push(item);
    }

    return NextResponse.json({ books, loans, mushafs });
  } catch (err) {
    return NextResponse.json({ error: String(err) }, { status: 500 });
  }
}

function buildBookPayload(data: Record<string, unknown>) {
  const totalCopies = Math.max(1, parseNum(data.totalCopies, 1));
  const availableCopies = Math.min(
    totalCopies,
    parseNum(data.availableCopies, totalCopies)
  );
  const rawCover = typeof data.coverImage === "string" ? data.coverImage.trim() : "";
  // السماح بروابط الصور أو Data URL مضغوط بحد أقصى 400KB
  const coverImage = rawCover.length <= 450_000 ? rawCover : "";

  const rawDoc = typeof data.documentUrl === "string" ? data.documentUrl.trim() : "";
  // السماح بروابط خارجية أو Data URL بحد أقصى 3.5MB للـ PDF/DOCX
  const documentUrl = rawDoc.length <= 3_800_000 ? rawDoc : "";

  const tags = Array.isArray(data.tags)
    ? data.tags.map((t) => cleanString(t, 60)).filter(Boolean)
    : typeof data.tags === "string"
      ? data.tags
          .split(/[,،]/)
          .map((t) => t.trim())
          .filter(Boolean)
      : [];

  return {
    title: cleanString(data.title, 300) || "",
    author: cleanString(data.author, 255) || "",
    category: cleanString(data.category, 120) || "الحديث الشريف وعلومه",
    deweyCode: cleanString(data.deweyCode, 40) || "210",
    language: cleanString(data.language, 20) || "AR",
    publisher: cleanString(data.publisher, 200) || "",
    publishYear: cleanString(data.publishYear, 20) || "",
    pages: parseNum(data.pages, 0),
    volumes: Math.max(1, parseNum(data.volumes, 1)),
    shelf: cleanString(data.shelf, 150) || "الخزانة أ - الرف 1",
    barcode: cleanString(data.barcode, 80) || "",
    totalCopies,
    availableCopies,
    description: cleanString(data.description, 1500) || "",
    coverImage,
    documentUrl,
    documentFileName: cleanString(data.documentFileName, 255) || "",
    documentType: cleanString(data.documentType, 30) || "",
    documentSizeLabel: cleanString(data.documentSizeLabel, 40) || "",
    localFileKey: cleanString(data.localFileKey, 120) || "",
    tags,
    viewsCount: parseNum(data.viewsCount, 0),
    downloadsCount: parseNum(data.downloadsCount, 0),
  };
}

// إضافة كتاب رقمي أو إعارة أو دفعة مصاحف
export async function POST(req: NextRequest) {
  const auth = await requireAuth(["ADMIN", "IMAM", "SCHOLAR", "INSPECTOR"], req);
  if (!auth.ok) return auth.response;

  const { supabase } = auth.context;

  try {
    const parsed = await parseJsonBody<Record<string, unknown>>(req);
    if (!parsed.ok) return parsed.response;

    const kind = String(parsed.data.kind || "BOOK").toUpperCase();
    const orgId = await resolveOrganizationId(auth.context);
    if (!orgId) {
      return NextResponse.json(
        { error: "لا توجد منظمة مفعّلة في قاعدة البيانات" },
        { status: 400 }
      );
    }

    const itemUuid = randomUUID();

    if (kind === "BOOK") {
      const bookPayload = buildBookPayload(parsed.data);
      if (!bookPayload.title || !bookPayload.author) {
        return NextResponse.json(
          { error: "عنوان الكتاب واسم المؤلف مطلوبان" },
          { status: 400 }
        );
      }

      const { data: inserted, error } = await supabase
        .from("sync_outbox_queue")
        .insert({
          organization_id: orgId,
          device_id: "DIGITAL_LIBRARY_OPAC",
          entity_type: "LIBRARY_BOOK",
          entity_id: itemUuid,
          action: "INSERT",
          payload: JSON.stringify(bookPayload),
          idempotency_key: `LIBBOOK-${itemUuid}`,
          status: "PROCESSED",
        })
        .select("id, processed_at")
        .single();

      if (error) return NextResponse.json({ error: error.message }, { status: 500 });
      return NextResponse.json(
        {
          status: "CREATED",
          book: { id: inserted.id, ...bookPayload, updatedAt: inserted.processed_at },
        },
        { status: 201 }
      );
    }

    if (kind === "LOAN") {
      const loanPayload = {
        bookId: cleanString(parsed.data.bookId, 100) || "",
        bookTitle: cleanString(parsed.data.bookTitle, 300) || "",
        borrower: cleanString(parsed.data.borrower, 255) || "",
        phone: cleanString(parsed.data.phone, 60) || "",
        nationalId: cleanString(parsed.data.nationalId, 80) || "",
        loanDate: cleanString(parsed.data.loanDate, 60) || "",
        dueDate: cleanString(parsed.data.dueDate, 60) || "",
        status: "ACTIVE",
        notes: cleanString(parsed.data.notes, 300) || "",
      };

      const { data: inserted, error } = await supabase
        .from("sync_outbox_queue")
        .insert({
          organization_id: orgId,
          device_id: "DIGITAL_LIBRARY_OPAC",
          entity_type: "LIBRARY_LOAN",
          entity_id: itemUuid,
          action: "INSERT",
          payload: JSON.stringify(loanPayload),
          idempotency_key: `LIBLOAN-${itemUuid}`,
          status: "PROCESSED",
        })
        .select("id, processed_at")
        .single();

      if (error) return NextResponse.json({ error: error.message }, { status: 500 });
      return NextResponse.json(
        { status: "CREATED", loan: { id: inserted.id, ...loanPayload } },
        { status: 201 }
      );
    }

    return NextResponse.json({ error: "نوع العملية غير مدعوم" }, { status: 400 });
  } catch (err) {
    return NextResponse.json({ error: String(err) }, { status: 500 });
  }
}

// تعديل بيانات كتاب أو تحديث عداد قراءة/تحميل أو إرجاع إعارة
export async function PATCH(req: NextRequest) {
  const auth = await requireAuth(["ADMIN", "IMAM", "SCHOLAR", "INSPECTOR"], req);
  if (!auth.ok) return auth.response;

  const { supabase } = auth.context;

  try {
    const parsed = await parseJsonBody<Record<string, unknown>>(req);
    if (!parsed.ok) return parsed.response;

    const kind = String(parsed.data.kind || "BOOK").toUpperCase();
    const id = cleanString(parsed.data.id, 100);
    if (!id || !UUID_REGEX.test(id)) {
      return NextResponse.json({ error: "المعرف غير صالح" }, { status: 400 });
    }

    if (kind === "BOOK") {
      const bookPayload = buildBookPayload(parsed.data);
      if (!bookPayload.title || !bookPayload.author) {
        return NextResponse.json(
          { error: "عنوان الكتاب واسم المؤلف مطلوبان" },
          { status: 400 }
        );
      }
      const { error } = await supabase
        .from("sync_outbox_queue")
        .update({
          payload: JSON.stringify(bookPayload),
          processed_at: new Date().toISOString(),
        })
        .eq("id", id)
        .eq("entity_type", "LIBRARY_BOOK");
      if (error) return NextResponse.json({ error: error.message }, { status: 500 });
      return NextResponse.json({ status: "UPDATED", book: { id, ...bookPayload } });
    }

    if (kind === "LOAN") {
      const { data: row } = await supabase
        .from("sync_outbox_queue")
        .select("payload")
        .eq("id", id)
        .maybeSingle();
      if (!row) return NextResponse.json({ error: "السجل غير موجود" }, { status: 404 });
      const prev = JSON.parse(row.payload) as Record<string, unknown>;
      const updated = {
        ...prev,
        status: String(parsed.data.status || "RETURNED").toUpperCase(),
      };
      const { error } = await supabase
        .from("sync_outbox_queue")
        .update({
          payload: JSON.stringify(updated),
          processed_at: new Date().toISOString(),
        })
        .eq("id", id);
      if (error) return NextResponse.json({ error: error.message }, { status: 500 });
      return NextResponse.json({ status: "UPDATED", loan: { id, ...updated } });
    }

    return NextResponse.json({ error: "نوع التعديل غير مدعوم" }, { status: 400 });
  } catch (err) {
    return NextResponse.json({ error: String(err) }, { status: 500 });
  }
}

// حذف كتاب أو سجل إعارة
export async function DELETE(req: NextRequest) {
  const auth = await requireAuth(["ADMIN", "IMAM", "SCHOLAR", "INSPECTOR"], req);
  if (!auth.ok) return auth.response;

  const { supabase } = auth.context;
  const id = req.nextUrl.searchParams.get("id") || "";
  if (!id || !UUID_REGEX.test(id)) {
    return NextResponse.json({ error: "المعرف غير صالح" }, { status: 400 });
  }

  try {
    const { error } = await supabase
      .from("sync_outbox_queue")
      .delete()
      .eq("id", id)
      .in("entity_type", ["LIBRARY_BOOK", "LIBRARY_LOAN", "LIBRARY_MUSHAF"]);
    if (error) return NextResponse.json({ error: error.message }, { status: 500 });
    return NextResponse.json({ status: "DELETED" });
  } catch (err) {
    return NextResponse.json({ error: String(err) }, { status: 500 });
  }
}
