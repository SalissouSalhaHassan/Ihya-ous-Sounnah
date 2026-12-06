"use client";

import { useState, useEffect } from "react";
import { OFFICIAL_SIEGE_LOCALITIES } from "./maradi-localities";

export type IdentityScopeType = "SIEGE" | "CITY" | "VILLAGE";

export interface IdentitySettings {
  scopeType?: IdentityScopeType;
  city?: string;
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
}

export interface IdentityDirectoryItem {
  villageKey: string;
  villageName: string;
  scopeType: IdentityScopeType;
  city: string;
}

export const HQ_IDENTITY_KEY = "__hq__";
export const HQ_IDENTITY_LABEL = "Coordination Régionale de Maradi (Siège)";

export const DEFAULT_IDENTITY_SETTINGS: IdentitySettings = {
  scopeType: "SIEGE",
  city: "Maradi",
  organizationName: "Ihya'ous Sounnah",
  organizationSubtitle:
    "Association pour la Prédication, l'Éducation et l'Enseignement de l'Islam au Niger",
  coordinationName: "Coordination Régionale de Maradi",
  presidentName: "Elh Rabiou Moussa Tela",
  letterheadUrl: "/images/official-letterhead.jpg",
  logoUrl: "/images/official-logo-watermark.jpg",
  stampUrl: "",
  address: "Maradi (Quartier Ali Dan Sôfo) BP : .... Maradi (NIGER)",
  phone: "96 88 09 22 – 93 96 97 01 – 90 12 78 81",
  email: "contact@ihyaoussounnah.ne",
  website: "https://ihyaoussounnah.ne",
  legalRegistration: "ARRETE N°0507/MISD/DAJ/DLR/2002",
  footerMention:
    "Document officiel — Coordination Régionale de Maradi (Ihya'ous Sounnah)",
  showWatermarkOnPrint: true,
  showStampOnPrint: true,
};

const LEGACY_STORAGE_KEY = "ihyaous_sounnah_identity_settings_v1";
const VILLAGES_STORAGE_KEY = "ihyaous_sounnah_identity_villages_v1";
const ACTIVE_VILLAGE_KEY = "ihyaous_sounnah_active_village_v1";
const UPDATE_EVENT = "ihyaous:identity-updated";

function normalizeVillageKey(villageKey?: string | null): string {
  const clean = (villageKey || "").trim();
  return clean && clean !== HQ_IDENTITY_LABEL ? clean : HQ_IDENTITY_KEY;
}

function readAllVillageProfiles(): Record<string, Partial<IdentitySettings>> {
  if (typeof window === "undefined") return {};
  try {
    const raw = localStorage.getItem(VILLAGES_STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (parsed && typeof parsed === "object") return parsed;
    }
    const legacy = localStorage.getItem(LEGACY_STORAGE_KEY);
    if (legacy) {
      return { [HQ_IDENTITY_KEY]: JSON.parse(legacy) };
    }
  } catch {
    // ignore
  }
  return {};
}

function writeAllVillageProfiles(
  profiles: Record<string, Partial<IdentitySettings>>
): void {
  if (typeof window === "undefined") return;
  localStorage.setItem(VILLAGES_STORAGE_KEY, JSON.stringify(profiles));
  window.dispatchEvent(new Event(UPDATE_EVENT));
}

export function getActiveIdentityVillage(): string {
  if (typeof window === "undefined") return HQ_IDENTITY_KEY;
  return localStorage.getItem(ACTIVE_VILLAGE_KEY) || HQ_IDENTITY_KEY;
}

export function setActiveIdentityVillage(villageKey?: string | null): void {
  if (typeof window === "undefined") return;
  const key = normalizeVillageKey(villageKey);
  localStorage.setItem(ACTIVE_VILLAGE_KEY, key);
  window.dispatchEvent(new Event(UPDATE_EVENT));
}

export function listIdentityVillages(): string[] {
  const profiles = readAllVillageProfiles();
  const seenLower = new Set<string>([HQ_IDENTITY_KEY]);
  const ordered: string[] = [HQ_IDENTITY_KEY];

  for (const loc of OFFICIAL_SIEGE_LOCALITIES) {
    const low = loc.villageKey.toLowerCase();
    if (!seenLower.has(low)) {
      seenLower.add(low);
      // Preserve any existing casing from profiles if saved
      const savedKey = Object.keys(profiles).find((k) => k.toLowerCase() === low);
      ordered.push(savedKey || loc.villageKey);
    }
  }

  for (const k of Object.keys(profiles)) {
    const low = k.toLowerCase();
    if (!seenLower.has(low)) {
      seenLower.add(low);
      ordered.push(k);
    }
  }
  return ordered;
}

export function listIdentityDirectoryItems(): IdentityDirectoryItem[] {
  const profiles = readAllVillageProfiles();
  const seenLower = new Set<string>([HQ_IDENTITY_KEY]);
  const items: IdentityDirectoryItem[] = [
    {
      villageKey: HQ_IDENTITY_KEY,
      villageName: HQ_IDENTITY_LABEL,
      scopeType: "SIEGE",
      city: profiles[HQ_IDENTITY_KEY]?.city || "Maradi",
    },
  ];

  for (const loc of OFFICIAL_SIEGE_LOCALITIES) {
    const low = loc.villageKey.toLowerCase();
    if (!seenLower.has(low)) {
      seenLower.add(low);
      const savedKey = Object.keys(profiles).find((k) => k.toLowerCase() === low);
      const saved = savedKey ? profiles[savedKey] : undefined;
      items.push({
        villageKey: savedKey || loc.villageKey,
        villageName: savedKey || loc.villageName,
        scopeType: saved?.scopeType || "SIEGE",
        city: saved?.city || loc.city,
      });
    }
  }

  for (const [k, v] of Object.entries(profiles)) {
    const low = k.toLowerCase();
    if (seenLower.has(low)) continue;
    seenLower.add(low);
    const inferredScope: IdentityScopeType =
      v?.scopeType ||
      (k.toLowerCase().includes("siège") || k.toLowerCase().includes("siege")
        ? "SIEGE"
        : "VILLAGE");
    items.push({
      villageKey: k,
      villageName: k,
      scopeType: inferredScope,
      city: v?.city || "Maradi",
    });
  }
  return items;
}

export function buildVillageDefaultSettings(
  villageKey?: string | null,
  scopeType?: IdentityScopeType,
  city?: string
): IdentitySettings {
  const key = normalizeVillageKey(villageKey);
  if (key === HQ_IDENTITY_KEY) {
    return DEFAULT_IDENTITY_SETTINGS;
  }
  const resolvedScope: IdentityScopeType =
    scopeType ||
    (key.toLowerCase().includes("siège") || key.toLowerCase().includes("siege")
      ? "SIEGE"
      : "VILLAGE");
  return {
    ...DEFAULT_IDENTITY_SETTINGS,
    scopeType: resolvedScope,
    city: city || "Maradi",
    coordinationName: key,
    footerMention: `Document officiel — ${key} (Ihya'ous Sounnah)`,
  };
}

export function loadIdentitySettings(
  villageKey?: string | null
): IdentitySettings {
  if (typeof window === "undefined") return DEFAULT_IDENTITY_SETTINGS;
  const key = normalizeVillageKey(villageKey ?? getActiveIdentityVillage());
  const profiles = readAllVillageProfiles();
  const base = buildVillageDefaultSettings(key);
  const saved = profiles[key];
  if (!saved) return base;
  return { ...base, ...saved };
}

export function saveIdentitySettings(
  settings: IdentitySettings,
  villageKey?: string | null
): void {
  if (typeof window === "undefined") return;
  const key = normalizeVillageKey(villageKey ?? getActiveIdentityVillage());
  const profiles = readAllVillageProfiles();
  profiles[key] = settings;
  writeAllVillageProfiles(profiles);
  if (key === HQ_IDENTITY_KEY) {
    localStorage.setItem(LEGACY_STORAGE_KEY, JSON.stringify(settings));
  }
}

export function resetIdentitySettings(
  villageKey?: string | null
): IdentitySettings {
  const key = normalizeVillageKey(villageKey ?? getActiveIdentityVillage());
  if (typeof window !== "undefined") {
    const profiles = readAllVillageProfiles();
    delete profiles[key];
    writeAllVillageProfiles(profiles);
    if (key === HQ_IDENTITY_KEY) {
      localStorage.removeItem(LEGACY_STORAGE_KEY);
    }
  }
  return buildVillageDefaultSettings(key);
}

export function deleteIdentityVillage(villageKey: string): void {
  const key = normalizeVillageKey(villageKey);
  if (key === HQ_IDENTITY_KEY || typeof window === "undefined") return;
  const profiles = readAllVillageProfiles();
  delete profiles[key];
  writeAllVillageProfiles(profiles);
  if (getActiveIdentityVillage() === key) {
    setActiveIdentityVillage(HQ_IDENTITY_KEY);
  }
}

export async function syncIdentitiesFromServer(): Promise<{
  isAdmin: boolean;
  userVillage: string | null;
  villages: string[];
}> {
  if (typeof window === "undefined") {
    return { isAdmin: false, userVillage: null, villages: [HQ_IDENTITY_KEY] };
  }
  try {
    const res = await fetch("/api/identity", { cache: "no-store" });
    if (res.ok) {
      const data = await res.json();
      const profilesMap = readAllVillageProfiles();
      const serverProfiles = Array.isArray(data.profiles) ? data.profiles : [];
      for (const p of serverProfiles) {
        if (!p || !p.villageKey) continue;
        const k = normalizeVillageKey(p.villageKey);
        profilesMap[k] = {
          scopeType: p.scopeType,
          city: p.city,
          organizationName: p.organizationName,
          organizationSubtitle: p.organizationSubtitle,
          coordinationName: p.coordinationName,
          presidentName: p.presidentName,
          letterheadUrl: p.letterheadUrl,
          logoUrl: p.logoUrl,
          stampUrl: p.stampUrl,
          address: p.address,
          phone: p.phone,
          email: p.email,
          website: p.website,
          legalRegistration: p.legalRegistration,
          footerMention: p.footerMention,
          showWatermarkOnPrint: p.showWatermarkOnPrint,
          showStampOnPrint: p.showStampOnPrint,
        };
      }
      writeAllVillageProfiles(profilesMap);
      const isAdmin = Boolean(data.isAdmin);
      const userVillage = !isAdmin && data.userVillage ? String(data.userVillage).trim() : null;
      if (userVillage) {
        localStorage.setItem(ACTIVE_VILLAGE_KEY, userVillage);
      }
      return {
        isAdmin,
        userVillage,
        villages: listIdentityVillages(),
      };
    }
  } catch {
    // offline fallback
  }
  return {
    isAdmin: false,
    userVillage: null,
    villages: listIdentityVillages(),
  };
}

export async function saveIdentityToServer(
  settings: IdentitySettings,
  villageKey?: string | null,
  previousVillageKey?: string | null
): Promise<boolean> {
  const key = normalizeVillageKey(villageKey ?? getActiveIdentityVillage());
  const prevKey = previousVillageKey ? normalizeVillageKey(previousVillageKey) : null;
  if (prevKey && prevKey !== key && typeof window !== "undefined") {
    const profiles = readAllVillageProfiles();
    delete profiles[prevKey];
    profiles[key] = settings;
    writeAllVillageProfiles(profiles);
    if (getActiveIdentityVillage() === prevKey) {
      setActiveIdentityVillage(key);
    }
  } else {
    saveIdentitySettings(settings, key);
  }
  try {
    const res = await fetch("/api/identity", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        ...(prevKey && prevKey !== key ? { previousVillageKey: prevKey } : {}),
        villageKey: key,
        villageName: key === HQ_IDENTITY_KEY ? HQ_IDENTITY_LABEL : key,
        ...settings,
      }),
    });
    return res.ok;
  } catch {
    return false;
  }
}

export async function deleteIdentityFromServer(villageKey: string): Promise<boolean> {
  const key = normalizeVillageKey(villageKey);
  deleteIdentityVillage(key);
  if (key === HQ_IDENTITY_KEY) return false;
  try {
    const res = await fetch(`/api/identity?villageKey=${encodeURIComponent(key)}`, {
      method: "DELETE",
    });
    return res.ok;
  } catch {
    return false;
  }
}

let cloudSyncedOnce = false;

export function useIdentitySettings(
  villageKey?: string | null
): IdentitySettings {
  const [settings, setSettings] = useState<IdentitySettings>(
    DEFAULT_IDENTITY_SETTINGS
  );

  useEffect(() => {
    const sync = () => {
      setSettings(loadIdentitySettings(villageKey));
    };
    queueMicrotask(sync);
    if (!cloudSyncedOnce) {
      cloudSyncedOnce = true;
      void syncIdentitiesFromServer();
    }
    window.addEventListener(UPDATE_EVENT, sync);
    window.addEventListener("storage", sync);
    return () => {
      window.removeEventListener(UPDATE_EVENT, sync);
      window.removeEventListener("storage", sync);
    };
  }, [villageKey]);

  return settings;
}
