import { randomUUID } from "crypto";
import { NextRequest, NextResponse } from "next/server";
import {
  requireAuth,
  resolveOrganizationId,
} from "@/infrastructure/supabase/auth";
import { cleanString, parseJsonBody } from "@/lib/validation";
import { OFFICIAL_SIEGE_LOCALITIES } from "@/lib/maradi-localities";

const HQ_IDENTITY_KEY = "__hq__";
const HQ_IDENTITY_LABEL = "Coordination Régionale de Maradi (Siège)";

export type ScopeType = "SIEGE" | "CITY" | "VILLAGE";

export interface StoredIdentityProfile {
  id?: string;
  villageKey: string;
  villageName: string;
  scopeType: ScopeType;
  city: string;
  organizationName: string;
  organizationSubtitle: string;
  coordinationName: string;
  presidentName: string;
  letterheadUrl: string;
  logoUrl: string;
  stampUrl: string;
  address: string;
  phone: string;
  email: string;
  website: string;
  legalRegistration: string;
  footerMention: string;
  showWatermarkOnPrint: boolean;
  showStampOnPrint: boolean;
  updatedAt?: string;
}

function normalizeVillageKey(raw?: string | null): string {
  const clean = (raw || "").trim();
  if (!clean || clean === HQ_IDENTITY_LABEL || clean === HQ_IDENTITY_KEY) {
    return HQ_IDENTITY_KEY;
  }
  return clean;
}

function normalizeScopeType(raw: unknown, villageKey: string): ScopeType {
  const upper = String(raw || "").toUpperCase().trim();
  if (upper === "SIEGE" || upper === "CITY" || upper === "VILLAGE") {
    return upper;
  }
  if (villageKey === HQ_IDENTITY_KEY || villageKey.toLowerCase().includes("siège") || villageKey.toLowerCase().includes("siege")) {
    return "SIEGE";
  }
  return "VILLAGE";
}

function sanitizeImageField(raw: unknown, fallback: string): string {
  if (typeof raw !== "string") return fallback;
  const trimmed = raw.trim();
  if (!trimmed) return "";
  // Keep URLs or reasonable base64 data URLs (< 600KB)
  if (trimmed.length <= 600_000) return trimmed;
  return fallback;
}

function buildIdentityPayload(
  data: Record<string, unknown>,
  villageKey: string
): StoredIdentityProfile {
  const isHq = villageKey === HQ_IDENTITY_KEY;
  const villageName = isHq
    ? HQ_IDENTITY_LABEL
    : cleanString(data.villageName, 160) || villageKey;

  return {
    villageKey,
    villageName,
    scopeType: normalizeScopeType(data.scopeType, villageKey),
    city: cleanString(data.city, 120) || "Maradi",
    organizationName: cleanString(data.organizationName, 160) || "Ihya'ous Sounnah",
    organizationSubtitle:
      cleanString(data.organizationSubtitle, 300) ||
      "Association pour la Prédication, l'Éducation et l'Enseignement de l'Islam au Niger",
    coordinationName:
      cleanString(data.coordinationName, 200) ||
      (isHq ? "Coordination Régionale de Maradi" : villageName),
    presidentName: cleanString(data.presidentName, 160) || "Elh Rabiou Moussa Tela",
    letterheadUrl: sanitizeImageField(
      data.letterheadUrl,
      "/images/official-letterhead.jpg"
    ),
    logoUrl: sanitizeImageField(data.logoUrl, "/images/official-logo-watermark.jpg"),
    stampUrl: sanitizeImageField(data.stampUrl, ""),
    address:
      cleanString(data.address, 250) ||
      "Maradi (Quartier Ali Dan Sôfo) BP : .... Maradi (NIGER)",
    phone:
      cleanString(data.phone, 150) ||
      "96 88 09 22 – 93 96 97 01 – 90 12 78 81",
    email: cleanString(data.email, 160) || "contact@ihyaoussounnah.ne",
    website: cleanString(data.website, 200) || "https://ihyaoussounnah.ne",
    legalRegistration:
      cleanString(data.legalRegistration, 160) || "ARRETE N°0507/MISD/DAJ/DLR/2002",
    footerMention:
      cleanString(data.footerMention, 250) ||
      `Document officiel — ${isHq ? "Coordination Régionale de Maradi" : villageName} (Ihya'ous Sounnah)`,
    showWatermarkOnPrint: data.showWatermarkOnPrint !== false,
    showStampOnPrint: data.showStampOnPrint !== false,
  };
}

// جلب الهويات الرسمية المعتمدة لكل مقر ومدينة وقرية
export async function GET(req: NextRequest) {
  const auth = await requireAuth(undefined, req);
  if (!auth.ok) return auth.response;

  const { supabase, organizationId, role, village } = auth.context;
  const isAdmin = role === "ADMIN";

  try {
    let query = supabase
      .from("sync_outbox_queue")
      .select("id, payload, processed_at")
      .eq("entity_type", "IDENTITY_PROFILE")
      .order("processed_at", { ascending: false })
      .limit(300);

    if (organizationId) {
      query = query.eq("organization_id", organizationId);
    }

    const { data, error } = await query;
    if (error) {
      return NextResponse.json({ error: error.message }, { status: 500 });
    }

    const byKey = new Map<string, StoredIdentityProfile>();
    for (const row of data || []) {
      let payload: Record<string, unknown> = {};
      try {
        payload = JSON.parse(row.payload);
      } catch {
        continue;
      }
      const villageKey = normalizeVillageKey(
        String(payload.villageKey || payload.villageName || "")
      );
      if (!byKey.has(villageKey)) {
        const built = buildIdentityPayload(payload, villageKey);
        byKey.set(villageKey, {
          id: row.id,
          ...built,
          updatedAt: row.processed_at,
        });
      }
    }

    // Ensure HQ always exists in list
    if (!byKey.has(HQ_IDENTITY_KEY)) {
      byKey.set(HQ_IDENTITY_KEY, buildIdentityPayload({}, HQ_IDENTITY_KEY));
    }

    // Ensure all 34 official Maradi LOCALITE Sièges are always available
    for (const loc of OFFICIAL_SIEGE_LOCALITIES) {
      const existingMatch = Array.from(byKey.keys()).some(
        (k) => k.toLowerCase() === loc.villageKey.toLowerCase()
      );
      if (!existingMatch) {
        byKey.set(
          loc.villageKey,
          buildIdentityPayload(
            {
              villageName: loc.villageName,
              scopeType: loc.scopeType,
              city: loc.city,
              coordinationName: loc.villageName,
              address: `${loc.city} (NIGER)`,
            },
            loc.villageKey
          )
        );
      }
    }

    const profiles = Array.from(byKey.values()).sort((a, b) => {
      if (a.villageKey === HQ_IDENTITY_KEY) return -1;
      if (b.villageKey === HQ_IDENTITY_KEY) return 1;
      return a.villageName.localeCompare(b.villageName);
    });

    return NextResponse.json(
      {
        isAdmin,
        role,
        userVillage: village || null,
        profiles,
      },
      { headers: { "Cache-Control": "no-store, max-age=0" } }
    );
  } catch (err) {
    return NextResponse.json({ error: String(err) }, { status: 500 });
  }
}

// حفظ أو إنشاء هوية جديدة لمقر / مدينة / قرية
export async function POST(req: NextRequest) {
  const auth = await requireAuth(undefined, req);
  if (!auth.ok) return auth.response;

  const { supabase, organizationId, role, village } = auth.context;
  const isAdmin = role === "ADMIN";

  try {
    const parsed = await parseJsonBody<Record<string, unknown>>(req);
    if (!parsed.ok) return parsed.response;

    const requestedKey = normalizeVillageKey(
      String(parsed.data.villageKey || parsed.data.villageName || "")
    );
    const previousKey = parsed.data.previousVillageKey
      ? normalizeVillageKey(String(parsed.data.previousVillageKey))
      : null;

    if (!isAdmin) {
      const assigned = (village || "").trim().toLowerCase();
      if (!assigned || requestedKey.toLowerCase() !== assigned) {
        return NextResponse.json(
          { error: "غير مسموح بتعديل هوية مقر أو قرية خارج صلاحيتك (Forbidden)" },
          { status: 403 }
        );
      }
    }

    const orgId = organizationId || (await resolveOrganizationId(auth.context));
    if (!orgId) {
      return NextResponse.json(
        { error: "لا توجد منظمة مفعّلة في قاعدة البيانات" },
        { status: 400 }
      );
    }

    const payloadObj = buildIdentityPayload(parsed.data, requestedKey);

    let findQuery = supabase
      .from("sync_outbox_queue")
      .select("id, payload")
      .eq("entity_type", "IDENTITY_PROFILE")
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
        const pKey = normalizeVillageKey(String(p.villageKey || p.villageName || ""));
        if (
          pKey.toLowerCase() === requestedKey.toLowerCase() ||
          (previousKey && pKey.toLowerCase() === previousKey.toLowerCase())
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
          profile: { id: updated.id, ...payloadObj, updatedAt: updated.processed_at },
        });
      }
    }

    const entityUuid = randomUUID();
    const { data: inserted, error } = await supabase
      .from("sync_outbox_queue")
      .insert({
        organization_id: orgId,
        device_id: "IDENTITY_REGISTRY",
        entity_type: "IDENTITY_PROFILE",
        entity_id: entityUuid,
        action: "INSERT",
        payload: JSON.stringify(payloadObj),
        idempotency_key: `IDENT-${entityUuid}`,
        status: "PROCESSED",
        processed_at: new Date().toISOString(),
      })
      .select("id, processed_at")
      .single();

    if (error) return NextResponse.json({ error: error.message }, { status: 500 });
    return NextResponse.json(
      {
        status: "CREATED",
        profile: { id: inserted.id, ...payloadObj, updatedAt: inserted.processed_at },
      },
      { status: 201 }
    );
  } catch (err) {
    return NextResponse.json({ error: String(err) }, { status: 500 });
  }
}

// حذف هوية مخصصة (ADMIN فقط، مع حماية المقر الرئيسي)
export async function DELETE(req: NextRequest) {
  const auth = await requireAuth(["ADMIN"], req);
  if (!auth.ok) return auth.response;

  const { supabase, organizationId } = auth.context;
  const villageKey = normalizeVillageKey(req.nextUrl.searchParams.get("villageKey"));

  if (villageKey === HQ_IDENTITY_KEY) {
    return NextResponse.json(
      { error: "لا يمكن حذف هوية المقر الرئيسي" },
      { status: 400 }
    );
  }

  try {
    let findQuery = supabase
      .from("sync_outbox_queue")
      .select("id, payload")
      .eq("entity_type", "IDENTITY_PROFILE");
    if (organizationId) {
      findQuery = findQuery.eq("organization_id", organizationId);
    }
    const { data: existingRows } = await findQuery;

    const idsToDelete: string[] = [];
    for (const row of existingRows || []) {
      try {
        const p = JSON.parse(row.payload) as Record<string, unknown>;
        const pKey = normalizeVillageKey(String(p.villageKey || p.villageName || ""));
        if (pKey.toLowerCase() === villageKey.toLowerCase()) {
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
