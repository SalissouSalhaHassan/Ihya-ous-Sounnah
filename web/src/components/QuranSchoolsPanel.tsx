"use client";

import React, { useState, useEffect, useCallback } from "react";
import {
  GraduationCap,
  MapPin,
  Plus,
  Users,
  BookOpen,
  AlertTriangle,
  Wrench,
  CheckCircle2,
  Pencil,
  Trash2,
  ExternalLink,
  Search,
  Phone,
  X,
  Droplet,
  Zap,
  Building2,
  Award,
} from "lucide-react";
import { useLocale } from "@/lib/locale-context";
import type { Locale } from "@/lib/i18n";

export interface QuranSchoolItem {
  id: string;
  name: string;
  city: string;
  village: string;
  mosqueName: string;
  buildingType: string;
  hasAccreditation: boolean;
  foundedYear: string;
  latitude: number | null;
  longitude: number | null;
  address: string;
  directorName: string;
  directorPhone: string;
  deputyDirectorName: string;
  classroomsCount: number;
  teachersCount: number;
  boysCount: number;
  girlsCount: number;
  studentsCount: number;
  hafizCount: number;
  toolsAvailable: string[];
  toolsMissing: string[];
  toolsNotes: string;
  hasWater: boolean;
  hasElectricity: boolean;
  hasToilets: boolean;
  problems: string;
  urgencyLevel: "NORMAL" | "HIGH" | "CRITICAL";
}

const TOOL_PRESETS = [
  "مصاحف / Corans",
  "ألواح خشبية / Tablettes",
  "سبورات / Tableaux",
  "حُصر وسجاد / Nattes",
  "طاولات ومقاعد / Bancs",
  "مكبر صوت / Sono",
  "أقلام وطباشير / Craies",
  "خزانة كتب / Armoire",
];

const MISSING_PRESETS = [
  "مصاحف برواية ورش",
  "ألواح خشبية",
  "حُصر وسجاد",
  "سبورات وطباشير",
  "طاولات ومقاعد",
  "سقف / مظلة",
  "خزان مياه",
  "طاقة شمسية",
];

const SCHOOL_DICT: Record<
  Locale,
  {
    title: string;
    subtitle: string;
    addBtn: string;
    editTitle: string;
    totalSchools: string;
    totalStudents: string;
    totalClasses: string;
    urgentSchools: string;
    searchPlaceholder: string;
    filterAll: string;
    filterUrgent: string;
    filterNeeds: string;
    director: string;
    deputyDirector: string;
    classes: string;
    students: string;
    teachers: string;
    hafiz: string;
    availableTools: string;
    missingTools: string;
    problemsLabel: string;
    overcrowded: string;
    openMap: string;
    noSchools: string;
    accredited: string;
    urgencyNormal: string;
    urgencyHigh: string;
    urgencyCritical: string;
    saveBtn: string;
    cancelBtn: string;
    gpsNow: string;
  }
> = {
  ar: {
    title: "المدارس القرآنية والمكرنتا (الإدارة الذكية الشاملة)",
    subtitle: "سجل متكامل للمدارس القرآنية: الإدارة، الموقع الجغرافي، الفصول والطلاب، الأدوات، والمشاكل والاحتياجات",
    addBtn: "تسجيل مدرسة قرآنية",
    editTitle: "تعديل بيانات المدرسة القرآنية",
    totalSchools: "إجمالي المدارس",
    totalStudents: "إجمالي الطلاب",
    totalClasses: "إجمالي الفصول",
    urgentSchools: "تحتاج تدخلاً عاجلاً",
    searchPlaceholder: "ابحث باسم المدرسة، المدير، القرية، الأدوات أو المشاكل...",
    filterAll: "الكل",
    filterUrgent: "مشاكل حرجة / مرتفعة",
    filterNeeds: "نقص في الأدوات",
    director: "مدير المدرسة",
    deputyDirector: "نائب المدير",
    classes: "الفصول",
    students: "الطلاب",
    teachers: "المعلمون",
    hafiz: "الخاتمون",
    availableTools: "الأدوات والتجهيزات المتوفرة",
    missingTools: "الأدوات الناقصة والاحتياجات",
    problemsLabel: "المشاكل والتحديات التي تواجهها المدرسة",
    overcrowded: "اكتظاظ فصول",
    openMap: "خريطة GPS",
    noSchools: "لا توجد مدارس قرآنية مسجلة بعد. اضغط «تسجيل مدرسة قرآنية» للبدء.",
    accredited: "مرخصة رسمياً",
    urgencyNormal: "حالة مستقرة",
    urgencyHigh: "أولوية مرتفعة",
    urgencyCritical: "تدخل عاجل وحرج",
    saveBtn: "حفظ واعتماد المدرسة",
    cancelBtn: "إلغاء",
    gpsNow: "تحديد موقعي الآن",
  },
  fr: {
    title: "Écoles Coraniques & Makaranta (Gestion Complète)",
    subtitle: "Suivi intégral : direction, localisation GPS, classes, élèves, équipements, manques et difficultés",
    addBtn: "Ajouter une école",
    editTitle: "Modifier l'école coranique",
    totalSchools: "Écoles",
    totalStudents: "Élèves",
    totalClasses: "Classes",
    urgentSchools: "Cas urgents",
    searchPlaceholder: "Rechercher par école, directeur, village, outils ou problèmes...",
    filterAll: "Toutes",
    filterUrgent: "Urgences / Problèmes",
    filterNeeds: "Manque d'outils",
    director: "Directeur",
    deputyDirector: "Directeur Adjoint",
    classes: "Classes",
    students: "Élèves",
    teachers: "Enseignants",
    hafiz: "Hafiz / Sabka",
    availableTools: "Outils & Équipements disponibles",
    missingTools: "Outils manquants / Besoins",
    problemsLabel: "Problèmes & difficultés rencontrés",
    overcrowded: "Surcharge classes",
    openMap: "Voir GPS",
    noSchools: "Aucune école coranique enregistrée. Cliquez sur « Ajouter une école ».",
    accredited: "Agréée",
    urgencyNormal: "Stable",
    urgencyHigh: "Priorité élevée",
    urgencyCritical: "Intervention urgente",
    saveBtn: "Enregistrer l'école",
    cancelBtn: "Annuler",
    gpsNow: "Ma position GPS",
  },
  ha: {
    title: "Makarantun Alkur'ani da Tsangaya (Cikakken Tsari)",
    subtitle: "Bayanai masu zurfi: shugabanni, wurin GPS, azuzuwa, ɗalibai, kayan karatu da matsaloli",
    addBtn: "Ƙara makaranta",
    editTitle: "Gyara bayanan makaranta",
    totalSchools: "Makarantu",
    totalStudents: "Ɗalibai",
    totalClasses: "Azuzuwa",
    urgentSchools: "Bukatar gaggawa",
    searchPlaceholder: "Nema da sunan makaranta, shugaba, ƙauye ko matsala...",
    filterAll: "Duka",
    filterUrgent: "Matsaloli masu zafi",
    filterNeeds: "Ƙarancin kayan aiki",
    director: "Shugaban Makaranta",
    deputyDirector: "Mataimakin Shugaba",
    classes: "Azuzuwa",
    students: "Ɗalibai",
    teachers: "Malamai",
    hafiz: "Mahaddata",
    availableTools: "Kayan makaranta da ake da su",
    missingTools: "Kayan da ake buƙata",
    problemsLabel: "Matsalolin da makarantar ke fuskanta",
    overcrowded: "Cunkoson ɗalibai",
    openMap: "Taswirar GPS",
    noSchools: "Babu makarantar Alkur'ani tukuna.",
    accredited: "Tana da lasisi",
    urgencyNormal: "Lafiya",
    urgencyHigh: "Abin kulawa",
    urgencyCritical: "Gaggawa",
    saveBtn: "Ajiye Makaranta",
    cancelBtn: "Soke",
    gpsNow: "Ɗauki GPS yanzu",
  },
};

export default function QuranSchoolsPanel({
  mosqueNames = [],
}: {
  mosqueNames?: string[];
}) {
  const { currentLocale } = useLocale();
  const d = SCHOOL_DICT[currentLocale] || SCHOOL_DICT.ar;

  const [schools, setSchools] = useState<QuranSchoolItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [filterMode, setFilterMode] = useState<"ALL" | "URGENT" | "NEEDS">("ALL");

  // Modal state
  const [modalOpen, setModalOpen] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  // Form fields
  const [name, setName] = useState("");
  const [city, setCity] = useState("Maradi");
  const [village, setVillage] = useState("");
  const [mosqueName, setMosqueName] = useState("");
  const [buildingType, setBuildingType] = useState("DUR");
  const [hasAccreditation, setHasAccreditation] = useState(true);
  const [foundedYear, setFoundedYear] = useState("");
  const [latitude, setLatitude] = useState("");
  const [longitude, setLongitude] = useState("");
  const [address, setAddress] = useState("");
  const [directorName, setDirectorName] = useState("");
  const [directorPhone, setDirectorPhone] = useState("");
  const [deputyDirectorName, setDeputyDirectorName] = useState("");
  const [classroomsCount, setClassroomsCount] = useState(3);
  const [teachersCount, setTeachersCount] = useState(4);
  const [boysCount, setBoysCount] = useState(40);
  const [girlsCount, setGirlsCount] = useState(35);
  const [hafizCount, setHafizCount] = useState(0);
  const [toolsAvailable, setToolsAvailable] = useState<string[]>([]);
  const [toolsMissing, setToolsMissing] = useState<string[]>([]);
  const [toolsNotes, setToolsNotes] = useState("");
  const [hasWater, setHasWater] = useState(true);
  const [hasElectricity, setHasElectricity] = useState(false);
  const [hasToilets, setHasToilets] = useState(true);
  const [problems, setProblems] = useState("");
  const [urgencyLevel, setUrgencyLevel] = useState<"NORMAL" | "HIGH" | "CRITICAL">("NORMAL");

  const fetchSchools = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch("/api/quran/schools");
      if (res.ok) {
        const data = await res.json();
        setSchools(Array.isArray(data.schools) ? data.schools : []);
      }
    } catch {
      // ignore offline
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void fetchSchools();
  }, [fetchSchools]);

  const resetForm = () => {
    setEditingId(null);
    setName("");
    setCity("Maradi");
    setVillage("");
    setMosqueName(mosqueNames[0] || "");
    setBuildingType("DUR");
    setHasAccreditation(true);
    setFoundedYear("");
    setLatitude("");
    setLongitude("");
    setAddress("");
    setDirectorName("");
    setDirectorPhone("");
    setDeputyDirectorName("");
    setClassroomsCount(3);
    setTeachersCount(4);
    setBoysCount(0);
    setGirlsCount(0);
    setHafizCount(0);
    setToolsAvailable([]);
    setToolsMissing([]);
    setToolsNotes("");
    setHasWater(true);
    setHasElectricity(false);
    setHasToilets(true);
    setProblems("");
    setUrgencyLevel("NORMAL");
  };

  const openAdd = () => {
    resetForm();
    setModalOpen(true);
  };

  const openEdit = (s: QuranSchoolItem) => {
    setEditingId(s.id);
    setName(s.name || "");
    setCity(s.city || "Maradi");
    setVillage(s.village || "");
    setMosqueName(s.mosqueName || "");
    setBuildingType(s.buildingType || "DUR");
    setHasAccreditation(Boolean(s.hasAccreditation));
    setFoundedYear(s.foundedYear || "");
    setLatitude(s.latitude !== null && s.latitude !== undefined ? String(s.latitude) : "");
    setLongitude(s.longitude !== null && s.longitude !== undefined ? String(s.longitude) : "");
    setAddress(s.address || "");
    setDirectorName(s.directorName || "");
    setDirectorPhone(s.directorPhone || "");
    setDeputyDirectorName(s.deputyDirectorName || "");
    setClassroomsCount(s.classroomsCount || 0);
    setTeachersCount(s.teachersCount || 0);
    setBoysCount(s.boysCount || 0);
    setGirlsCount(s.girlsCount || 0);
    setHafizCount(s.hafizCount || 0);
    setToolsAvailable(Array.isArray(s.toolsAvailable) ? s.toolsAvailable : []);
    setToolsMissing(Array.isArray(s.toolsMissing) ? s.toolsMissing : []);
    setToolsNotes(s.toolsNotes || "");
    setHasWater(Boolean(s.hasWater));
    setHasElectricity(Boolean(s.hasElectricity));
    setHasToilets(Boolean(s.hasToilets));
    setProblems(s.problems || "");
    setUrgencyLevel(s.urgencyLevel || "NORMAL");
    setModalOpen(true);
  };

  const toggleChip = (list: string[], setter: (v: string[]) => void, item: string) => {
    if (list.includes(item)) {
      setter(list.filter((x) => x !== item));
    } else {
      setter([...list, item]);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) return;
    setSaving(true);
    try {
      const isEdit = Boolean(editingId);
      const res = await fetch("/api/quran/schools", {
        method: isEdit ? "PATCH" : "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          ...(isEdit ? { id: editingId } : {}),
          name: name.trim(),
          city: city.trim(),
          village: village.trim(),
          mosqueName: mosqueName.trim(),
          buildingType,
          hasAccreditation,
          foundedYear: foundedYear.trim(),
          latitude: latitude.trim() ? Number(latitude) : null,
          longitude: longitude.trim() ? Number(longitude) : null,
          address: address.trim(),
          directorName: directorName.trim(),
          directorPhone: directorPhone.trim(),
          deputyDirectorName: deputyDirectorName.trim(),
          classroomsCount,
          teachersCount,
          boysCount,
          girlsCount,
          studentsCount: boysCount + girlsCount,
          hafizCount,
          toolsAvailable,
          toolsMissing,
          toolsNotes: toolsNotes.trim(),
          hasWater,
          hasElectricity,
          hasToilets,
          problems: problems.trim(),
          urgencyLevel,
        }),
      });
      if (res.ok) {
        setModalOpen(false);
        resetForm();
        await fetchSchools();
      } else {
        const err = await res.json().catch(() => ({}));
        alert(err.error || "تعذر حفظ بيانات المدرسة");
      }
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (s: QuranSchoolItem) => {
    if (
      typeof window !== "undefined" &&
      !window.confirm(
        currentLocale === "ar"
          ? `هل أنت متأكد من حذف مدرسة "${s.name}"؟`
          : `Supprimer définitivement l'école « ${s.name} » ?`
      )
    ) {
      return;
    }
    const res = await fetch(`/api/quran/schools?id=${encodeURIComponent(s.id)}`, {
      method: "DELETE",
    });
    if (res.ok) await fetchSchools();
  };

  // Live KPI aggregates
  const totalStudents = schools.reduce((a, s) => a + (s.studentsCount || 0), 0);
  const totalBoys = schools.reduce((a, s) => a + (s.boysCount || 0), 0);
  const totalGirls = schools.reduce((a, s) => a + (s.girlsCount || 0), 0);
  const totalClasses = schools.reduce((a, s) => a + (s.classroomsCount || 0), 0);
  const urgentCount = schools.filter(
    (s) => s.urgencyLevel === "CRITICAL" || s.urgencyLevel === "HIGH"
  ).length;

  const q = search.trim().toLowerCase();
  const filtered = schools.filter((s) => {
    if (filterMode === "URGENT" && s.urgencyLevel === "NORMAL") return false;
    if (filterMode === "NEEDS" && (!s.toolsMissing || s.toolsMissing.length === 0)) return false;
    if (!q) return true;
    const hay = `${s.name} ${s.city} ${s.village} ${s.directorName} ${s.deputyDirectorName} ${s.problems} ${(s.toolsAvailable || []).join(" ")} ${(s.toolsMissing || []).join(" ")}`.toLowerCase();
    return hay.includes(q);
  });

  return (
    <div className="space-y-6">
      {/* Header Banner */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 bg-gradient-to-r from-teal-950/60 via-slate-900 to-slate-900 p-6 rounded-3xl border border-teal-800/40">
        <div className="flex items-start gap-4">
          <div className="w-14 h-14 rounded-2xl bg-gradient-to-tr from-teal-500 to-emerald-400 flex items-center justify-center text-slate-950 shrink-0 shadow-lg shadow-teal-900/40">
            <GraduationCap className="w-7 h-7 stroke-[2.5]" />
          </div>
          <div>
            <h2 className="text-xl sm:text-2xl font-black text-white">{d.title}</h2>
            <p className="text-xs sm:text-sm text-slate-400 mt-1">{d.subtitle}</p>
          </div>
        </div>
        <button
          type="button"
          onClick={openAdd}
          className="px-5 py-2.5 bg-gradient-to-r from-teal-500 to-emerald-500 hover:from-teal-400 hover:to-emerald-400 text-slate-950 font-black text-xs sm:text-sm rounded-xl shadow-lg flex items-center gap-2 transition cursor-pointer self-start lg:self-auto"
        >
          <Plus className="w-4 h-4 stroke-[3]" />
          {d.addBtn}
        </button>
      </div>

      {/* Smart KPI Row */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-slate-900/80 border border-teal-900/40 rounded-2xl p-4">
          <span className="text-xs text-slate-400">{d.totalSchools}</span>
          <div className="text-2xl font-black text-teal-400 mt-1">{schools.length}</div>
        </div>
        <div className="bg-slate-900/80 border border-sky-900/40 rounded-2xl p-4">
          <span className="text-xs text-slate-400">{d.totalStudents}</span>
          <div className="text-2xl font-black text-sky-400 mt-1">{totalStudents}</div>
          <span className="text-[10px] text-slate-500">
            ♂ {totalBoys} • ♀ {totalGirls}
          </span>
        </div>
        <div className="bg-slate-900/80 border border-emerald-900/40 rounded-2xl p-4">
          <span className="text-xs text-slate-400">{d.totalClasses}</span>
          <div className="text-2xl font-black text-emerald-400 mt-1">{totalClasses}</div>
        </div>
        <div className="bg-rose-950/25 border border-rose-900/40 rounded-2xl p-4">
          <span className="text-xs text-rose-400 font-bold">{d.urgentSchools}</span>
          <div className="text-2xl font-black text-rose-400 mt-1">{urgentCount}</div>
        </div>
      </div>

      {/* Search & Filter Row */}
      <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3">
        <div className="relative flex-1">
          <Search className="w-4 h-4 text-slate-500 absolute top-3 start-3.5" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder={d.searchPlaceholder}
            className="w-full bg-slate-900 border border-slate-800 rounded-xl py-2.5 ps-10 pe-4 text-xs text-white focus:border-teal-500 focus:outline-none"
          />
        </div>
        <div className="flex items-center gap-2">
          {(["ALL", "URGENT", "NEEDS"] as const).map((m) => (
            <button
              key={m}
              type="button"
              onClick={() => setFilterMode(m)}
              className={`px-3 py-2 rounded-xl text-xs font-bold border transition cursor-pointer ${
                filterMode === m
                  ? "bg-teal-500 text-slate-950 border-teal-400"
                  : "bg-slate-900 text-slate-300 border-slate-800 hover:border-teal-500/40"
              }`}
            >
              {m === "ALL" ? d.filterAll : m === "URGENT" ? d.filterUrgent : d.filterNeeds}
            </button>
          ))}
        </div>
      </div>

      {/* Schools Cards Grid */}
      {loading ? (
        <div className="py-12 text-center text-slate-400 text-xs">...</div>
      ) : filtered.length === 0 ? (
        <div className="bg-slate-900/70 border border-slate-800 rounded-2xl p-10 text-center space-y-3">
          <GraduationCap className="w-10 h-10 text-slate-600 mx-auto" />
          <p className="text-xs text-slate-400">{d.noSchools}</p>
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          {filtered.map((s) => {
            const ratio =
              s.classroomsCount > 0 ? Math.round((s.studentsCount || 0) / s.classroomsCount) : 0;
            const isOvercrowded = ratio > 40;
            const hasCoords =
              typeof s.latitude === "number" && typeof s.longitude === "number";

            return (
              <div
                key={s.id}
                className={`bg-slate-900/85 rounded-3xl p-5 space-y-4 border transition ${
                  s.urgencyLevel === "CRITICAL"
                    ? "border-rose-500/50"
                    : s.urgencyLevel === "HIGH"
                      ? "border-amber-500/40"
                      : "border-slate-800 hover:border-teal-600/50"
                }`}
              >
                {/* Top Header */}
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <div className="flex flex-wrap items-center gap-2 mb-1">
                      <h3 className="font-black text-white text-base">{s.name}</h3>
                      {s.hasAccreditation && (
                        <span className="px-2 py-0.5 rounded-md text-[10px] font-bold bg-emerald-500/15 text-emerald-400 border border-emerald-500/25 inline-flex items-center gap-1">
                          <CheckCircle2 className="w-3 h-3" /> {d.accredited}
                        </span>
                      )}
                      {isOvercrowded && (
                        <span className="px-2 py-0.5 rounded-md text-[10px] font-bold bg-rose-500/15 text-rose-400 border border-rose-500/30">
                          ⚠ {d.overcrowded} ({ratio}/فصل)
                        </span>
                      )}
                    </div>
                    <p className="text-xs text-slate-400 flex flex-wrap items-center gap-2">
                      <span className="inline-flex items-center gap-1">
                        <MapPin className="w-3.5 h-3.5 text-teal-400" />
                        {s.city}
                        {s.village ? ` — ${s.village}` : ""}
                      </span>
                      {s.mosqueName && (
                        <span className="inline-flex items-center gap-1 text-emerald-400">
                          <Building2 className="w-3 h-3" /> {s.mosqueName}
                        </span>
                      )}
                    </p>
                  </div>
                  <span
                    className={`px-2.5 py-1 rounded-full text-[10px] font-black shrink-0 ${
                      s.urgencyLevel === "CRITICAL"
                        ? "bg-rose-500/20 text-rose-400 border border-rose-500/40"
                        : s.urgencyLevel === "HIGH"
                          ? "bg-amber-500/20 text-amber-400 border border-amber-500/40"
                          : "bg-teal-500/15 text-teal-400 border border-teal-500/30"
                    }`}
                  >
                    {s.urgencyLevel === "CRITICAL"
                      ? d.urgencyCritical
                      : s.urgencyLevel === "HIGH"
                        ? d.urgencyHigh
                        : d.urgencyNormal}
                  </span>
                </div>

                {/* Director & Deputy Director */}
                <div className="grid grid-cols-2 gap-2.5 text-xs">
                  <div className="bg-slate-950/75 p-2.5 rounded-xl border border-slate-800">
                    <span className="text-[10px] text-teal-400 font-bold block">{d.director}</span>
                    <span className="font-bold text-white block truncate mt-0.5">
                      {s.directorName || "—"}
                    </span>
                    {s.directorPhone && (
                      <span className="text-[10px] text-sky-400 inline-flex items-center gap-1 mt-0.5">
                        <Phone className="w-2.5 h-2.5" /> {s.directorPhone}
                      </span>
                    )}
                  </div>
                  <div className="bg-slate-950/75 p-2.5 rounded-xl border border-slate-800">
                    <span className="text-[10px] text-emerald-400 font-bold block">
                      {d.deputyDirector}
                    </span>
                    <span className="font-bold text-white block truncate mt-0.5">
                      {s.deputyDirectorName || "—"}
                    </span>
                  </div>
                </div>

                {/* 4 Stats Boxes */}
                <div className="grid grid-cols-4 gap-2 text-center">
                  <div className="bg-slate-950/70 p-2 rounded-xl border border-slate-800">
                    <span className="text-[10px] text-slate-400 block">{d.classes}</span>
                    <span className="text-sm font-black text-teal-400">{s.classroomsCount}</span>
                  </div>
                  <div className="bg-slate-950/70 p-2 rounded-xl border border-slate-800">
                    <span className="text-[10px] text-slate-400 block">{d.students}</span>
                    <span className="text-sm font-black text-sky-400">{s.studentsCount}</span>
                  </div>
                  <div className="bg-slate-950/70 p-2 rounded-xl border border-slate-800">
                    <span className="text-[10px] text-slate-400 block">{d.teachers}</span>
                    <span className="text-sm font-black text-emerald-400">{s.teachersCount}</span>
                  </div>
                  <div className="bg-slate-950/70 p-2 rounded-xl border border-slate-800">
                    <span className="text-[10px] text-slate-400 block">{d.hafiz}</span>
                    <span className="text-sm font-black text-amber-400">{s.hafizCount}</span>
                  </div>
                </div>

                {/* Infrastructure Badges */}
                <div className="flex flex-wrap gap-1.5 text-[10.5px]">
                  <span className="px-2 py-0.5 rounded-lg bg-slate-800 text-slate-300 font-bold">
                    <Users className="w-3 h-3 inline me-1 text-sky-400" />
                    ♂ {s.boysCount} / ♀ {s.girlsCount}
                  </span>
                  {s.hasWater && (
                    <span className="px-2 py-0.5 rounded-lg bg-cyan-950/60 text-cyan-300 border border-cyan-800/40 font-bold inline-flex items-center gap-1">
                      <Droplet className="w-3 h-3" /> مياه
                    </span>
                  )}
                  {s.hasElectricity && (
                    <span className="px-2 py-0.5 rounded-lg bg-amber-950/60 text-amber-300 border border-amber-800/40 font-bold inline-flex items-center gap-1">
                      <Zap className="w-3 h-3" /> كهرباء / شمسية
                    </span>
                  )}
                  {s.buildingType && (
                    <span className="px-2 py-0.5 rounded-lg bg-slate-800 text-slate-300 font-bold">
                      {s.buildingType}
                    </span>
                  )}
                </div>

                {/* Tools Available & Missing */}
                {(s.toolsAvailable?.length > 0 || s.toolsMissing?.length > 0 || s.toolsNotes) && (
                  <div className="bg-slate-950/70 border border-slate-800 rounded-2xl p-3 space-y-2 text-xs">
                    {s.toolsAvailable?.length > 0 && (
                      <div>
                        <span className="text-[10px] font-bold text-emerald-400 flex items-center gap-1 mb-1">
                          <Wrench className="w-3 h-3" /> {d.availableTools}
                        </span>
                        <div className="flex flex-wrap gap-1">
                          {s.toolsAvailable.map((tool, i) => (
                            <span
                              key={i}
                              className="px-2 py-0.5 rounded-md text-[10px] bg-emerald-500/15 text-emerald-300 font-semibold"
                            >
                              {tool}
                            </span>
                          ))}
                        </div>
                      </div>
                    )}
                    {s.toolsMissing?.length > 0 && (
                      <div>
                        <span className="text-[10px] font-bold text-amber-400 flex items-center gap-1 mb-1">
                          <Award className="w-3 h-3" /> {d.missingTools}
                        </span>
                        <div className="flex flex-wrap gap-1">
                          {s.toolsMissing.map((tool, i) => (
                            <span
                              key={i}
                              className="px-2 py-0.5 rounded-md text-[10px] bg-amber-500/15 text-amber-300 font-semibold"
                            >
                              {tool}
                            </span>
                          ))}
                        </div>
                      </div>
                    )}
                    {s.toolsNotes && (
                      <p className="text-[11px] text-slate-400">{s.toolsNotes}</p>
                    )}
                  </div>
                )}

                {/* Problems Box */}
                {s.problems && (
                  <div className="bg-rose-950/30 border border-rose-800/40 rounded-2xl p-3 text-xs">
                    <span className="text-[10px] font-bold text-rose-400 flex items-center gap-1 mb-1">
                      <AlertTriangle className="w-3.5 h-3.5" /> {d.problemsLabel}
                    </span>
                    <p className="text-slate-200 leading-relaxed">{s.problems}</p>
                  </div>
                )}

                {/* GPS + Edit/Delete Footer */}
                <div className="pt-3 border-t border-slate-800 flex flex-wrap items-center justify-between gap-2">
                  {hasCoords ? (
                    <a
                      href={`https://maps.google.com/?q=${s.latitude},${s.longitude}`}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="px-3 py-1.5 rounded-xl bg-teal-500/15 hover:bg-teal-500/25 text-teal-300 text-[11px] font-bold inline-flex items-center gap-1.5 transition"
                    >
                      <ExternalLink className="w-3.5 h-3.5" />
                      <span>
                        {d.openMap} ({s.latitude!.toFixed(4)}, {s.longitude!.toFixed(4)})
                      </span>
                    </a>
                  ) : (
                    <span className="text-[11px] text-slate-500">
                      <BookOpen className="w-3.5 h-3.5 inline me-1" />
                      {s.address || "GPS —"}
                    </span>
                  )}

                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => openEdit(s)}
                      className="px-3 py-1.5 rounded-xl bg-slate-800 hover:bg-teal-500/20 text-teal-400 border border-teal-500/25 text-xs font-bold inline-flex items-center gap-1 cursor-pointer"
                    >
                      <Pencil className="w-3.5 h-3.5" />
                      <span>{currentLocale === "ar" ? "تعديل" : "Modifier"}</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => handleDelete(s)}
                      className="px-3 py-1.5 rounded-xl bg-rose-950/40 hover:bg-rose-500/25 text-rose-400 border border-rose-500/25 text-xs font-bold inline-flex items-center gap-1 cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                      <span>{currentLocale === "ar" ? "حذف" : "Supprimer"}</span>
                    </button>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Add / Edit School Modal */}
      {modalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/85 backdrop-blur-md">
          <div className="bg-slate-900 border border-teal-800/50 rounded-3xl max-w-2xl w-full p-6 shadow-2xl max-h-[92vh] overflow-y-auto space-y-5">
            <div className="flex items-center justify-between border-b border-slate-800 pb-4">
              <h3 className="text-lg font-black text-white flex items-center gap-2">
                <GraduationCap className="w-5 h-5 text-teal-400" />
                {editingId ? d.editTitle : d.addBtn}
              </h3>
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                className="p-1.5 text-slate-400 hover:text-white cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSubmit} className="space-y-4 text-xs">
              {/* Name & Location */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="sm:col-span-2">
                  <label className="text-slate-300 font-bold block mb-1">اسم المدرسة القرآنية *</label>
                  <input
                    type="text"
                    required
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    placeholder="مثال: مدرسة الفرقان لتحفيظ القرآن الكريم"
                    className="w-full bg-slate-950 border border-slate-800 rounded-xl p-2.5 text-white"
                  />
                </div>
                <div>
                  <label className="text-slate-300 font-bold block mb-1">المدينة / المنطقة</label>
                  <input
                    type="text"
                    value={city}
                    onChange={(e) => setCity(e.target.value)}
                    className="w-full bg-slate-950 border border-slate-800 rounded-xl p-2.5 text-white"
                  />
                </div>
                <div>
                  <label className="text-slate-300 font-bold block mb-1">القرية / الحي</label>
                  <input
                    type="text"
                    value={village}
                    onChange={(e) => setVillage(e.target.value)}
                    className="w-full bg-slate-950 border border-slate-800 rounded-xl p-2.5 text-white"
                  />
                </div>
                <div>
                  <label className="text-slate-300 font-bold block mb-1">المسجد التابع له</label>
                  <input
                    type="text"
                    value={mosqueName}
                    onChange={(e) => setMosqueName(e.target.value)}
                    placeholder="اسم المسجد (اختياري)"
                    className="w-full bg-slate-950 border border-slate-800 rounded-xl p-2.5 text-white"
                  />
                </div>
                <div>
                  <label className="text-slate-300 font-bold block mb-1">نوع البناء</label>
                  <select
                    value={buildingType}
                    onChange={(e) => setBuildingType(e.target.value)}
                    className="w-full bg-slate-950 border border-slate-800 rounded-xl p-2.5 text-white"
                  >
                    <option value="DUR">بناء صلب (Dur)</option>
                    <option value="SEMI_DUR">نصف صلب (Semi-Dur)</option>
                    <option value="BANCO">طين (Banco)</option>
                    <option value="HANGAR">عريش / سقف صاج (Hangar)</option>
                  </select>
                </div>
              </div>

              {/* Director & Deputy */}
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label className="text-teal-400 font-bold block mb-1">{d.director}</label>
                  <input
                    type="text"
                    value={directorName}
                    onChange={(e) => setDirectorName(e.target.value)}
                    placeholder="اسم المدير الكامل"
                    className="w-full bg-slate-950 border border-slate-800 rounded-xl p-2.5 text-white"
                  />
                </div>
                <div>
                  <label className="text-emerald-400 font-bold block mb-1">{d.deputyDirector}</label>
                  <input
                    type="text"
                    value={deputyDirectorName}
                    onChange={(e) => setDeputyDirectorName(e.target.value)}
                    placeholder="اسم نائب المدير"
                    className="w-full bg-slate-950 border border-slate-800 rounded-xl p-2.5 text-white"
                  />
                </div>
                <div>
                  <label className="text-slate-300 font-bold block mb-1">هاتف الإدارة</label>
                  <input
                    type="text"
                    value={directorPhone}
                    onChange={(e) => setDirectorPhone(e.target.value)}
                    placeholder="+227 ..."
                    className="w-full bg-slate-950 border border-slate-800 rounded-xl p-2.5 text-white"
                  />
                </div>
              </div>

              {/* Classes, Teachers & Students */}
              <div className="grid grid-cols-2 sm:grid-cols-5 gap-3">
                <div>
                  <label className="text-slate-300 font-bold block mb-1">{d.classes}</label>
                  <input
                    type="number"
                    min={0}
                    value={classroomsCount}
                    onChange={(e) => setClassroomsCount(Number(e.target.value))}
                    className="w-full bg-slate-950 border border-slate-800 rounded-xl p-2.5 text-white"
                  />
                </div>
                <div>
                  <label className="text-slate-300 font-bold block mb-1">{d.teachers}</label>
                  <input
                    type="number"
                    min={0}
                    value={teachersCount}
                    onChange={(e) => setTeachersCount(Number(e.target.value))}
                    className="w-full bg-slate-950 border border-slate-800 rounded-xl p-2.5 text-white"
                  />
                </div>
                <div>
                  <label className="text-slate-300 font-bold block mb-1">طلاب (ذكور)</label>
                  <input
                    type="number"
                    min={0}
                    value={boysCount}
                    onChange={(e) => setBoysCount(Number(e.target.value))}
                    className="w-full bg-slate-950 border border-slate-800 rounded-xl p-2.5 text-white"
                  />
                </div>
                <div>
                  <label className="text-slate-300 font-bold block mb-1">طالبات (إناث)</label>
                  <input
                    type="number"
                    min={0}
                    value={girlsCount}
                    onChange={(e) => setGirlsCount(Number(e.target.value))}
                    className="w-full bg-slate-950 border border-slate-800 rounded-xl p-2.5 text-white"
                  />
                </div>
                <div>
                  <label className="text-slate-300 font-bold block mb-1">{d.hafiz}</label>
                  <input
                    type="number"
                    min={0}
                    value={hafizCount}
                    onChange={(e) => setHafizCount(Number(e.target.value))}
                    className="w-full bg-slate-950 border border-slate-800 rounded-xl p-2.5 text-white"
                  />
                </div>
              </div>

              {/* GPS Block */}
              <div className="bg-slate-950/70 border border-teal-900/40 rounded-2xl p-3 space-y-2">
                <div className="flex items-center justify-between">
                  <span className="text-teal-400 font-bold flex items-center gap-1.5">
                    <MapPin className="w-3.5 h-3.5" /> الموقع الجغرافي (GPS)
                  </span>
                  <button
                    type="button"
                    onClick={() => {
                      if (typeof navigator !== "undefined" && navigator.geolocation) {
                        navigator.geolocation.getCurrentPosition((pos) => {
                          setLatitude(pos.coords.latitude.toFixed(6));
                          setLongitude(pos.coords.longitude.toFixed(6));
                        });
                      }
                    }}
                    className="px-2.5 py-1 rounded-lg bg-teal-500/15 hover:bg-teal-500/25 text-teal-400 font-bold text-[11px] cursor-pointer"
                  >
                    {d.gpsNow}
                  </button>
                </div>
                <div className="grid grid-cols-2 gap-3">
                  <input
                    type="number"
                    step="any"
                    value={latitude}
                    onChange={(e) => setLatitude(e.target.value)}
                    placeholder="Latitude"
                    className="bg-slate-900 border border-slate-800 rounded-xl p-2 text-white"
                  />
                  <input
                    type="number"
                    step="any"
                    value={longitude}
                    onChange={(e) => setLongitude(e.target.value)}
                    placeholder="Longitude"
                    className="bg-slate-900 border border-slate-800 rounded-xl p-2 text-white"
                  />
                </div>
              </div>

              {/* Tools Checklists */}
              <div className="space-y-3 bg-slate-950/60 border border-slate-800 rounded-2xl p-3.5">
                <div>
                  <span className="text-emerald-400 font-bold block mb-2">{d.availableTools}</span>
                  <div className="flex flex-wrap gap-1.5">
                    {TOOL_PRESETS.map((tool) => {
                      const active = toolsAvailable.includes(tool);
                      return (
                        <button
                          key={tool}
                          type="button"
                          onClick={() => toggleChip(toolsAvailable, setToolsAvailable, tool)}
                          className={`px-2.5 py-1 rounded-lg text-[11px] font-bold border transition cursor-pointer ${
                            active
                              ? "bg-emerald-500 text-slate-950 border-emerald-400"
                              : "bg-slate-900 text-slate-300 border-slate-700"
                          }`}
                        >
                          {tool}
                        </button>
                      );
                    })}
                  </div>
                </div>
                <div>
                  <span className="text-amber-400 font-bold block mb-2">{d.missingTools}</span>
                  <div className="flex flex-wrap gap-1.5">
                    {MISSING_PRESETS.map((tool) => {
                      const active = toolsMissing.includes(tool);
                      return (
                        <button
                          key={tool}
                          type="button"
                          onClick={() => toggleChip(toolsMissing, setToolsMissing, tool)}
                          className={`px-2.5 py-1 rounded-lg text-[11px] font-bold border transition cursor-pointer ${
                            active
                              ? "bg-amber-400 text-slate-950 border-amber-300"
                              : "bg-slate-900 text-slate-300 border-slate-700"
                          }`}
                        >
                          {tool}
                        </button>
                      );
                    })}
                  </div>
                </div>
                <input
                  type="text"
                  value={toolsNotes}
                  onChange={(e) => setToolsNotes(e.target.value)}
                  placeholder="أدوات إضافية أو ملاحظات حول التجهيزات..."
                  className="w-full bg-slate-900 border border-slate-800 rounded-xl p-2 text-white"
                />
                <div className="flex flex-wrap gap-4 pt-1">
                  <label className="inline-flex items-center gap-1.5 text-slate-300 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={hasAccreditation}
                      onChange={(e) => setHasAccreditation(e.target.checked)}
                    />
                    {d.accredited}
                  </label>
                  <label className="inline-flex items-center gap-1.5 text-slate-300 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={hasWater}
                      onChange={(e) => setHasWater(e.target.checked)}
                    />
                    مياه شرب
                  </label>
                  <label className="inline-flex items-center gap-1.5 text-slate-300 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={hasElectricity}
                      onChange={(e) => setHasElectricity(e.target.checked)}
                    />
                    كهرباء / شمسية
                  </label>
                  <label className="inline-flex items-center gap-1.5 text-slate-300 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={hasToilets}
                      onChange={(e) => setHasToilets(e.target.checked)}
                    />
                    دورات مياه
                  </label>
                </div>
              </div>

              {/* Problems & Urgency */}
              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <label className="text-rose-400 font-bold">{d.problemsLabel}</label>
                  <select
                    value={urgencyLevel}
                    onChange={(e) =>
                      setUrgencyLevel(e.target.value as "NORMAL" | "HIGH" | "CRITICAL")
                    }
                    className="bg-slate-950 border border-slate-800 rounded-lg px-2.5 py-1 text-white text-[11px]"
                  >
                    <option value="NORMAL">{d.urgencyNormal}</option>
                    <option value="HIGH">{d.urgencyHigh}</option>
                    <option value="CRITICAL">{d.urgencyCritical}</option>
                  </select>
                </div>
                <textarea
                  rows={3}
                  value={problems}
                  onChange={(e) => setProblems(e.target.value)}
                  placeholder="اذكر المشاكل التي تواجهها المدرسة (ضيق الفصول، نقص المصاحف، رواتب المعلمين، الترميم...)"
                  className="w-full bg-slate-950 border border-slate-800 rounded-xl p-2.5 text-white"
                />
              </div>

              <div className="pt-3 border-t border-slate-800 flex justify-end gap-3">
                <button
                  type="button"
                  onClick={() => setModalOpen(false)}
                  className="px-4 py-2 bg-slate-800 text-slate-300 rounded-xl cursor-pointer"
                >
                  {d.cancelBtn}
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="px-6 py-2 bg-teal-500 hover:bg-teal-400 text-slate-950 font-black rounded-xl cursor-pointer"
                >
                  {saving ? "..." : d.saveBtn}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
