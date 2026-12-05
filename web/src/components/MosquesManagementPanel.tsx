"use client";

import React, { useState, useEffect, useCallback } from "react";
import {
  Building2,
  MapPin,
  Plus,
  Droplet,
  Sun,
  Shield,
  BookOpen,
  UserCheck,
  UserX,
  Clock,
  Phone,
  Trash2,
  Pencil,
  ExternalLink,
  Calendar,
  Search,
  CheckCircle2,
  Users,
  GraduationCap,
} from "lucide-react";
import { useLocale } from "@/lib/locale-context";
import type { Locale } from "@/lib/i18n";

export interface EnhancedMosqueItem {
  id: string;
  name: string;
  type: string;
  city?: string;
  rawCity?: string;
  village?: string;
  capacity?: number;
  has_water_well?: boolean;
  has_solar_power?: boolean;
  latitude?: number | null;
  longitude?: number | null;
  imam?: string;
  deputyImam?: string;
  muezzin?: string;
  deputyMuezzin?: string;
}

interface GuardItem {
  id: string;
  mosque_id: string;
  full_name: string;
  phone?: string | null;
  status?: string | null;
  mosques?: { name: string; city?: string } | null;
}

interface AttendanceRecord {
  id: string;
  guardId: string;
  guardName: string;
  mosqueId: string;
  mosqueName: string;
  date: string;
  status: "PRESENT" | "ABSENT" | "EXCUSED";
  shift?: string;
  notes?: string;
}

interface LessonItem {
  id: string;
  mosqueId: string;
  mosqueName: string;
  title: string;
  teacherName: string;
  subjectBook: string;
  schedule?: string;
  targetGroup?: string;
  notes?: string;
}

const PANEL_DICT: Record<
  Locale,
  {
    tabDirectory: string;
    tabGuards: string;
    tabLessons: string;
    imam: string;
    deputyImam: string;
    muezzin: string;
    deputyMuezzin: string;
    gpsLabel: string;
    openMap: string;
    noGps: string;
    addGuardTitle: string;
    guardName: string;
    guardPhone: string;
    guardShift: string;
    dayShift: string;
    nightShift: string;
    selectMosque: string;
    addGuardBtn: string;
    attendanceTitle: string;
    present: string;
    absent: string;
    excused: string;
    totalGuards: string;
    noGuards: string;
    addLessonTitle: string;
    lessonTitle: string;
    teacherName: string;
    subjectBook: string;
    schedule: string;
    notes: string;
    addLessonBtn: string;
    lessonsListTitle: string;
    noLessons: string;
    searchPlaceholder: string;
    attendanceLog: string;
  }
> = {
  ar: {
    tabDirectory: "دليل المساجد والكادر والموقع",
    tabGuards: "رجال الأمن والحراس + الحضور والغياب",
    tabLessons: "مجالس العلم وما يُدرّس",
    imam: "الإمام",
    deputyImam: "نائب الإمام",
    muezzin: "المؤذن",
    deputyMuezzin: "نائب المؤذن",
    gpsLabel: "الموقع الجغرافي",
    openMap: "فتح الخريطة (GPS)",
    noGps: "غير محدد",
    addGuardTitle: "تسجيل حارس أمن جديد بالمسجد",
    guardName: "اسم الحارس الكامل",
    guardPhone: "رقم الهاتف",
    guardShift: "فترة الحراسة (الوردية)",
    dayShift: "حراسة نهارية",
    nightShift: "حراسة ليلية",
    selectMosque: "المسجد",
    addGuardBtn: "إضافة الحارس",
    attendanceTitle: "كشف الحضور والغياب اليومي للحراس",
    present: "حاضر",
    absent: "غائب",
    excused: "معذور / إجازة",
    totalGuards: "إجمالي الحراس",
    noGuards: "لا يوجد حراس مسجلون بعد. أضف أول حارس من النموذج أعلاه.",
    addLessonTitle: "إضافة مجلس علمي أو درس بالمسجد",
    lessonTitle: "عنوان المجلس / الحلقة العلمية",
    teacherName: "الشيخ / المدرّس",
    subjectBook: "المادة أو الكتاب الذي يُدرّس",
    schedule: "الأيام والوقت (مثال: يومياً بعد المغرب)",
    notes: "ملاحظات / الفئة المستهدفة",
    addLessonBtn: "حفظ مجلس العلم",
    lessonsListTitle: "سجل مجالس العلم والدروس الشرعية",
    noLessons: "لا توجد مجالس علم مسجلة بعد.",
    searchPlaceholder: "بحث بالمسجد أو الاسم أو الكتاب...",
    attendanceLog: "سجل رصد الحضور والغياب الأخير",
  },
  fr: {
    tabDirectory: "Mosquées, Cadres & GPS",
    tabGuards: "Gardiens & Présence/Absence",
    tabLessons: "Cercles de Savoir (Majalis)",
    imam: "Imam",
    deputyImam: "Imam Adjoint",
    muezzin: "Muezzin",
    deputyMuezzin: "Muezzin Adjoint",
    gpsLabel: "Localisation GPS",
    openMap: "Ouvrir sur Maps",
    noGps: "Non défini",
    addGuardTitle: "Enregistrer un agent de sécurité / gardien",
    guardName: "Nom complet du gardien",
    guardPhone: "Téléphone",
    guardShift: "Poste / Garde",
    dayShift: "Garde de jour",
    nightShift: "Garde de nuit",
    selectMosque: "Mosquée",
    addGuardBtn: "Ajouter le gardien",
    attendanceTitle: "Registre journalier de présence & absence",
    present: "Présent",
    absent: "Absent",
    excused: "Excusé",
    totalGuards: "Total Gardiens",
    noGuards: "Aucun gardien enregistré. Ajoutez un gardien ci-dessus.",
    addLessonTitle: "Ajouter un cercle de savoir (Majlis al-Ilm)",
    lessonTitle: "Intitulé du cercle / cours",
    teacherName: "Cheikh / Enseignant",
    subjectBook: "Livre ou matière enseignée",
    schedule: "Jours & horaires (ex: après Maghrib)",
    notes: "Notes / Public cible",
    addLessonBtn: "Enregistrer le cours",
    lessonsListTitle: "Registre des Cercles de Savoir & Enseignements",
    noLessons: "Aucun cercle de savoir enregistré.",
    searchPlaceholder: "Rechercher par mosquée, nom ou livre...",
    attendanceLog: "Historique récent des présences",
  },
  ha: {
    tabDirectory: "Masallatai, Limamai & GPS",
    tabGuards: "Masu Gadi & Halarta/Rashin zuwa",
    tabLessons: "Majalisin Ilimi & Karatu",
    imam: "Liman",
    deputyImam: "Na'ibin Liman",
    muezzin: "Ladan",
    deputyMuezzin: "Na'ibin Ladan",
    gpsLabel: "Wurin GPS",
    openMap: "Buɗe Taswira (Maps)",
    noGps: "Ba a saita ba",
    addGuardTitle: "Ƙara sabon mai gadi a masallaci",
    guardName: "Cikakken sunan mai gadi",
    guardPhone: "Lambar waya",
    guardShift: "Lokacin aiki",
    dayShift: "Gadin rana",
    nightShift: "Gadin dare",
    selectMosque: "Masallaci",
    addGuardBtn: "Ƙara Mai Gadi",
    attendanceTitle: "Rijistar halarta da rashin zuwa ta yau",
    present: "Ya halarta",
    absent: "Bai zo ba",
    excused: "Da uzuri",
    totalGuards: "Jimillar Masu Gadi",
    noGuards: "Babu masu gadi tukuna.",
    addLessonTitle: "Ƙara majalisin ilimi da abin da ake karantarwa",
    lessonTitle: "Taken majalisi / karatu",
    teacherName: "Malam / Mai karantarwa",
    subjectBook: "Littafi ko fannin da ake karantarwa",
    schedule: "Ranaku da lokaci",
    notes: "Ƙarin bayani",
    addLessonBtn: "Ajiye Majalisi",
    lessonsListTitle: "Rijistar Majalisin Ilimi na Masallatai",
    noLessons: "Babu majalisin ilimi tukuna.",
    searchPlaceholder: "Nema da masallaci, suna ko littafi...",
    attendanceLog: "Tarihin halartar masu gadi",
  },
};

export default function MosquesManagementPanel({
  mosques,
  onOpenAddModal,
  onEditMosque,
  onDeleteMosque,
}: {
  mosques: EnhancedMosqueItem[];
  onOpenAddModal: () => void;
  onEditMosque: (mosque: EnhancedMosqueItem) => void;
  onDeleteMosque: (mosque: EnhancedMosqueItem) => void;
}) {
  const { currentLocale, t } = useLocale();
  const d = PANEL_DICT[currentLocale] || PANEL_DICT.ar;

  const [subTab, setSubTab] = useState<"directory" | "guards" | "lessons">("directory");
  const [search, setSearch] = useState("");

  // Extras live state
  const [guards, setGuards] = useState<GuardItem[]>([]);
  const [attendance, setAttendance] = useState<AttendanceRecord[]>([]);
  const [lessons, setLessons] = useState<LessonItem[]>([]);
  const [selectedDate, setSelectedDate] = useState<string>("");

  useEffect(() => {
    queueMicrotask(() => {
      setSelectedDate((prev) => prev || new Date().toISOString().split("T")[0]);
    });
  }, []);

  // Add/Edit Guard Form
  const [editingGuardId, setEditingGuardId] = useState<string | null>(null);
  const [guardMosqueId, setGuardMosqueId] = useState("");
  const [guardName, setGuardName] = useState("");
  const [guardPhone, setGuardPhone] = useState("");
  const [guardShift, setGuardShift] = useState<"DAY_SHIFT" | "NIGHT_SHIFT">("DAY_SHIFT");
  const [savingGuard, setSavingGuard] = useState(false);

  // Add/Edit Lesson Form
  const [editingLessonId, setEditingLessonId] = useState<string | null>(null);
  const [lessonMosqueId, setLessonMosqueId] = useState("");
  const [lessonTitle, setLessonTitle] = useState("");
  const [lessonTeacher, setLessonTeacher] = useState("");
  const [lessonBook, setLessonBook] = useState("");
  const [lessonSchedule, setLessonSchedule] = useState("");
  const [lessonNotes, setLessonNotes] = useState("");
  const [savingLesson, setSavingLesson] = useState(false);

  const fetchExtras = useCallback(async () => {
    try {
      const res = await fetch("/api/mosques/extras");
      if (res.ok) {
        const data = await res.json();
        setGuards(Array.isArray(data.guards) ? data.guards : []);
        setAttendance(Array.isArray(data.attendance) ? data.attendance : []);
        setLessons(Array.isArray(data.lessons) ? data.lessons : []);
      }
    } catch {
      // ignore offline
    }
  }, []);

  useEffect(() => {
    void fetchExtras();
  }, [fetchExtras]);

  useEffect(() => {
    if (mosques.length > 0) {
      if (!guardMosqueId) setGuardMosqueId(mosques[0].id);
      if (!lessonMosqueId) setLessonMosqueId(mosques[0].id);
    }
  }, [mosques, guardMosqueId, lessonMosqueId]);

  const handleAddGuard = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!guardName.trim()) return;
    setSavingGuard(true);
    try {
      const isEdit = Boolean(editingGuardId);
      const res = await fetch("/api/mosques/extras", {
        method: isEdit ? "PATCH" : "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          ...(isEdit ? { id: editingGuardId } : {}),
          kind: "GUARD",
          mosqueId: guardMosqueId || mosques[0]?.id,
          fullName: guardName.trim(),
          phone: guardPhone.trim() || undefined,
          shift: guardShift,
        }),
      });
      if (res.ok) {
        setEditingGuardId(null);
        setGuardName("");
        setGuardPhone("");
        await fetchExtras();
      }
    } finally {
      setSavingGuard(false);
    }
  };

  const handleEditGuard = (g: GuardItem) => {
    setEditingGuardId(g.id);
    setGuardMosqueId(g.mosque_id || mosques[0]?.id || "");
    setGuardName(g.full_name || "");
    setGuardPhone(g.phone || "");
    setGuardShift(g.status === "NIGHT_SHIFT" ? "NIGHT_SHIFT" : "DAY_SHIFT");
  };

  const handleMarkAttendance = async (
    guard: GuardItem,
    status: "PRESENT" | "ABSENT" | "EXCUSED"
  ) => {
    try {
      const res = await fetch("/api/mosques/extras", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          kind: "ATTENDANCE",
          guardId: guard.id,
          guardName: guard.full_name,
          mosqueId: guard.mosque_id,
          mosqueName: guard.mosques?.name || "",
          date: selectedDate,
          status,
          shift: guard.status || "DAY_SHIFT",
        }),
      });
      if (res.ok) {
        await fetchExtras();
      }
    } catch {
      // ignore
    }
  };

  const handleDeleteExtra = async (kind: "GUARD" | "LESSON", id: string) => {
    if (
      typeof window !== "undefined" &&
      !window.confirm(
        currentLocale === "ar"
          ? "هل أنت متأكد من الحذف النهائي؟"
          : currentLocale === "fr"
            ? "Confirmer la suppression définitive ?"
            : "Tabbatar da gogewa?"
      )
    ) {
      return;
    }
    try {
      const res = await fetch(
        `/api/mosques/extras?kind=${kind}&id=${encodeURIComponent(id)}`,
        { method: "DELETE" }
      );
      if (res.ok) {
        if (kind === "GUARD" && editingGuardId === id) setEditingGuardId(null);
        if (kind === "LESSON" && editingLessonId === id) setEditingLessonId(null);
        await fetchExtras();
      }
    } catch {
      // ignore
    }
  };

  const handleAddLesson = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!lessonTitle.trim() || !lessonBook.trim()) return;
    setSavingLesson(true);
    try {
      const isEdit = Boolean(editingLessonId);
      const res = await fetch("/api/mosques/extras", {
        method: isEdit ? "PATCH" : "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          ...(isEdit ? { id: editingLessonId } : {}),
          kind: "LESSON",
          mosqueId: lessonMosqueId || mosques[0]?.id,
          title: lessonTitle.trim(),
          teacherName: lessonTeacher.trim(),
          subjectBook: lessonBook.trim(),
          schedule: lessonSchedule.trim(),
          notes: lessonNotes.trim(),
        }),
      });
      if (res.ok) {
        setEditingLessonId(null);
        setLessonTitle("");
        setLessonTeacher("");
        setLessonBook("");
        setLessonSchedule("");
        setLessonNotes("");
        await fetchExtras();
      }
    } finally {
      setSavingLesson(false);
    }
  };

  const handleEditLesson = (l: LessonItem) => {
    setEditingLessonId(l.id);
    setLessonMosqueId(l.mosqueId || mosques[0]?.id || "");
    setLessonTitle(l.title || "");
    setLessonTeacher(l.teacherName || "");
    setLessonBook(l.subjectBook || "");
    setLessonSchedule(l.schedule || "");
    setLessonNotes(l.notes || "");
  };

  const getGuardStatusForDate = (guardId: string) => {
    return attendance.find((a) => a.guardId === guardId && a.date === selectedDate)?.status;
  };

  const todayPresent = guards.filter((g) => getGuardStatusForDate(g.id) === "PRESENT").length;
  const todayAbsent = guards.filter((g) => getGuardStatusForDate(g.id) === "ABSENT").length;
  const todayExcused = guards.filter((g) => getGuardStatusForDate(g.id) === "EXCUSED").length;

  const q = search.trim().toLowerCase();
  const filteredMosques = q
    ? mosques.filter(
        (m) =>
          m.name.toLowerCase().includes(q) ||
          (m.city || "").toLowerCase().includes(q) ||
          (m.imam || "").toLowerCase().includes(q) ||
          (m.muezzin || "").toLowerCase().includes(q)
      )
    : mosques;

  const filteredLessons = q
    ? lessons.filter(
        (l) =>
          l.title.toLowerCase().includes(q) ||
          l.subjectBook.toLowerCase().includes(q) ||
          l.teacherName.toLowerCase().includes(q) ||
          l.mosqueName.toLowerCase().includes(q)
      )
    : lessons;

  return (
    <div className="space-y-6">
      {/* Header Banner */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 bg-gradient-to-r from-emerald-950/50 via-slate-900 to-slate-900 p-6 rounded-3xl border border-emerald-900/35">
        <div>
          <h2 className="text-2xl font-black text-white flex items-center gap-2.5">
            <Building2 className="w-6 h-6 text-emerald-400" />
            {t.mosqueModule.title}
          </h2>
          <p className="text-sm text-slate-400 mt-1">{t.mosqueModule.desc}</p>
        </div>

        <button
          onClick={onOpenAddModal}
          className="px-5 py-2.5 bg-gradient-to-r from-emerald-600 to-teal-500 hover:from-emerald-500 hover:to-teal-400 text-white font-bold text-sm rounded-xl transition shadow-lg shadow-emerald-900/40 flex items-center gap-2 active:scale-95 cursor-pointer ring-2 ring-emerald-400/30 self-start lg:self-auto"
        >
          <Plus className="w-4 h-4 stroke-[3]" />
          {t.mosqueModule.addMosque}
        </button>
      </div>

      {/* 3 Sub-Tabs Bar */}
      <div className="flex flex-wrap items-center gap-2 bg-slate-900/80 p-2 rounded-2xl border border-slate-800">
        <button
          type="button"
          onClick={() => setSubTab("directory")}
          className={`flex-1 min-w-[170px] px-4 py-2.5 rounded-xl text-xs font-bold flex items-center justify-center gap-2 transition cursor-pointer ${
            subTab === "directory"
              ? "bg-emerald-500 text-slate-950 shadow-lg shadow-emerald-900/40"
              : "text-slate-300 hover:bg-slate-800"
          }`}
        >
          <Building2 className="w-4 h-4" />
          <span>{d.tabDirectory}</span>
          <span className="px-1.5 py-0.5 rounded-md text-[10px] bg-black/20">
            {mosques.length}
          </span>
        </button>

        <button
          type="button"
          onClick={() => setSubTab("guards")}
          className={`flex-1 min-w-[170px] px-4 py-2.5 rounded-xl text-xs font-bold flex items-center justify-center gap-2 transition cursor-pointer ${
            subTab === "guards"
              ? "bg-sky-500 text-slate-950 shadow-lg shadow-sky-900/40"
              : "text-slate-300 hover:bg-slate-800"
          }`}
        >
          <Shield className="w-4 h-4" />
          <span>{d.tabGuards}</span>
          <span className="px-1.5 py-0.5 rounded-md text-[10px] bg-black/20">
            {guards.length}
          </span>
        </button>

        <button
          type="button"
          onClick={() => setSubTab("lessons")}
          className={`flex-1 min-w-[170px] px-4 py-2.5 rounded-xl text-xs font-bold flex items-center justify-center gap-2 transition cursor-pointer ${
            subTab === "lessons"
              ? "bg-amber-400 text-slate-950 shadow-lg shadow-amber-900/40"
              : "text-slate-300 hover:bg-slate-800"
          }`}
        >
          <GraduationCap className="w-4 h-4" />
          <span>{d.tabLessons}</span>
          <span className="px-1.5 py-0.5 rounded-md text-[10px] bg-black/20">
            {lessons.length}
          </span>
        </button>
      </div>

      {/* SUB-TAB 1: MOSQUES DIRECTORY WITH LEADERSHIP + GPS */}
      {subTab === "directory" && (
        <div className="space-y-4">
          <div className="relative">
            <Search className="w-4 h-4 text-slate-500 absolute top-3.5 start-3.5" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder={d.searchPlaceholder}
              className="w-full bg-slate-900/80 border border-slate-800 rounded-xl py-2.5 ps-10 pe-4 text-xs text-white focus:border-emerald-500 focus:outline-none"
            />
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {filteredMosques.map((mosque) => {
              const hasCoords =
                typeof mosque.latitude === "number" &&
                typeof mosque.longitude === "number";
              return (
                <div
                  key={mosque.id}
                  className="bg-slate-900/80 border border-slate-800 rounded-2xl p-5 hover:border-emerald-600/50 transition-all flex flex-col justify-between shadow-sm"
                >
                  <div>
                    <div className="flex items-start justify-between gap-2 mb-2.5">
                      <h3 className="font-bold text-white text-base">{mosque.name}</h3>
                      <span className="px-2 py-0.5 text-[11px] font-bold rounded-lg bg-emerald-500/10 text-emerald-400 border border-emerald-500/20 shrink-0">
                        {mosque.type === "JUMA"
                          ? t.mosqueModule.jumaLabel
                          : t.mosqueModule.musallaLabel}
                      </span>
                    </div>

                    <p className="text-xs text-slate-400 flex items-center gap-1.5 mb-3">
                      <MapPin className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
                      <span>{mosque.city}</span>
                    </p>

                    {/* 4 Leadership Cards: Imam, Deputy Imam, Muezzin, Deputy Muezzin */}
                    <div className="grid grid-cols-2 gap-2 text-xs mb-3">
                      <div className="bg-slate-950/70 p-2.5 rounded-xl border border-slate-800">
                        <span className="text-emerald-400 block text-[10px] font-bold">
                          {d.imam}
                        </span>
                        <span className="font-bold text-white text-xs truncate block mt-0.5">
                          {mosque.imam || "—"}
                        </span>
                      </div>
                      <div className="bg-slate-950/70 p-2.5 rounded-xl border border-slate-800">
                        <span className="text-teal-400 block text-[10px] font-bold">
                          {d.deputyImam}
                        </span>
                        <span className="font-bold text-white text-xs truncate block mt-0.5">
                          {mosque.deputyImam || "—"}
                        </span>
                      </div>
                      <div className="bg-slate-950/70 p-2.5 rounded-xl border border-slate-800">
                        <span className="text-sky-400 block text-[10px] font-bold">
                          {d.muezzin}
                        </span>
                        <span className="font-bold text-white text-xs truncate block mt-0.5">
                          {mosque.muezzin || "—"}
                        </span>
                      </div>
                      <div className="bg-slate-950/70 p-2.5 rounded-xl border border-slate-800">
                        <span className="text-purple-400 block text-[10px] font-bold">
                          {d.deputyMuezzin}
                        </span>
                        <span className="font-bold text-white text-xs truncate block mt-0.5">
                          {mosque.deputyMuezzin || "—"}
                        </span>
                      </div>
                    </div>

                    {/* Capacity & GPS Row */}
                    <div className="flex flex-wrap items-center gap-2 mb-3 text-[11px]">
                      <span className="inline-flex items-center gap-1 px-2 py-1 rounded-lg bg-slate-800 text-slate-200 font-bold">
                        <Users className="w-3 h-3 text-emerald-400" />
                        {mosque.capacity || 100}
                      </span>
                      {mosque.has_water_well && (
                        <span className="inline-flex items-center gap-1 font-semibold text-cyan-300 bg-cyan-950/60 px-2 py-1 rounded-lg border border-cyan-800/50">
                          <Droplet className="w-3 h-3" /> {t.mosqueModule.wellAvailable}
                        </span>
                      )}
                      {mosque.has_solar_power && (
                        <span className="inline-flex items-center gap-1 font-semibold text-amber-300 bg-amber-950/60 px-2 py-1 rounded-lg border border-amber-800/50">
                          <Sun className="w-3 h-3" /> {t.mosqueModule.solarAvailable}
                        </span>
                      )}
                    </div>

                    {/* Geographic Coordinates Box */}
                    <div className="bg-slate-950/80 border border-slate-800 rounded-xl p-2.5 flex items-center justify-between gap-2 text-[11px]">
                      <div className="min-w-0">
                        <span className="text-slate-500 block text-[10px]">{d.gpsLabel}</span>
                        <span className="font-mono text-slate-300 truncate block">
                          {hasCoords
                            ? `${mosque.latitude!.toFixed(5)}, ${mosque.longitude!.toFixed(5)}`
                            : d.noGps}
                        </span>
                      </div>
                      {hasCoords && (
                        <a
                          href={`https://maps.google.com/?q=${mosque.latitude},${mosque.longitude}`}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="px-2.5 py-1.5 rounded-lg bg-emerald-500/15 hover:bg-emerald-500/25 text-emerald-400 font-bold inline-flex items-center gap-1 shrink-0 transition"
                        >
                          <ExternalLink className="w-3 h-3" />
                          <span>{d.openMap}</span>
                        </a>
                      )}
                    </div>

                    {/* Edit & Delete Actions */}
                    <div className="pt-3 mt-3 border-t border-slate-800/80 flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => onEditMosque(mosque)}
                        className="flex-1 py-2 px-3 rounded-xl bg-slate-800 hover:bg-emerald-500/20 text-emerald-400 border border-emerald-500/25 text-xs font-bold flex items-center justify-center gap-1.5 transition cursor-pointer"
                      >
                        <Pencil className="w-3.5 h-3.5" />
                        <span>
                          {currentLocale === "ar"
                            ? "تعديل"
                            : currentLocale === "fr"
                              ? "Modifier"
                              : "Gyara"}
                        </span>
                      </button>
                      <button
                        type="button"
                        onClick={() => onDeleteMosque(mosque)}
                        className="py-2 px-3 rounded-xl bg-rose-950/40 hover:bg-rose-500/25 text-rose-400 border border-rose-500/25 text-xs font-bold flex items-center justify-center gap-1.5 transition cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                        <span>
                          {currentLocale === "ar"
                            ? "حذف"
                            : currentLocale === "fr"
                              ? "Supprimer"
                              : "Goge"}
                        </span>
                      </button>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* SUB-TAB 2: SECURITY GUARDS & ATTENDANCE / ABSENCE */}
      {subTab === "guards" && (
        <div className="space-y-6">
          {/* KPI Row */}
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
            <div className="bg-slate-900/80 border border-slate-800 rounded-2xl p-4">
              <span className="text-xs text-slate-400">{d.totalGuards}</span>
              <div className="text-2xl font-black text-white mt-1">{guards.length}</div>
            </div>
            <div className="bg-emerald-950/30 border border-emerald-800/40 rounded-2xl p-4">
              <span className="text-xs text-emerald-400 font-bold">{d.present}</span>
              <div className="text-2xl font-black text-emerald-400 mt-1">{todayPresent}</div>
            </div>
            <div className="bg-rose-950/30 border border-rose-800/40 rounded-2xl p-4">
              <span className="text-xs text-rose-400 font-bold">{d.absent}</span>
              <div className="text-2xl font-black text-rose-400 mt-1">{todayAbsent}</div>
            </div>
            <div className="bg-amber-950/30 border border-amber-800/40 rounded-2xl p-4">
              <span className="text-xs text-amber-400 font-bold">{d.excused}</span>
              <div className="text-2xl font-black text-amber-400 mt-1">{todayExcused}</div>
            </div>
          </div>

          {/* Add Guard Form */}
          <form
            onSubmit={handleAddGuard}
            className="bg-slate-900/80 border border-sky-900/40 rounded-3xl p-5 space-y-4"
          >
            <h3 className="text-sm font-black text-sky-400 flex items-center gap-2">
              <Shield className="w-4 h-4" />
              {d.addGuardTitle}
            </h3>
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-3 text-xs">
              <select
                value={guardMosqueId}
                onChange={(e) => setGuardMosqueId(e.target.value)}
                className="bg-slate-950 border border-slate-800 rounded-xl p-2.5 text-white"
              >
                {mosques.map((m) => (
                  <option key={m.id} value={m.id}>
                    {m.name}
                  </option>
                ))}
              </select>
              <input
                type="text"
                required
                value={guardName}
                onChange={(e) => setGuardName(e.target.value)}
                placeholder={d.guardName}
                className="bg-slate-950 border border-slate-800 rounded-xl p-2.5 text-white"
              />
              <input
                type="text"
                value={guardPhone}
                onChange={(e) => setGuardPhone(e.target.value)}
                placeholder={d.guardPhone}
                className="bg-slate-950 border border-slate-800 rounded-xl p-2.5 text-white"
              />
              <select
                value={guardShift}
                onChange={(e) =>
                  setGuardShift(e.target.value as "DAY_SHIFT" | "NIGHT_SHIFT")
                }
                className="bg-slate-950 border border-slate-800 rounded-xl p-2.5 text-white"
              >
                <option value="DAY_SHIFT">{d.dayShift}</option>
                <option value="NIGHT_SHIFT">{d.nightShift}</option>
              </select>
            </div>
            <div className="flex justify-end gap-2">
              {editingGuardId && (
                <button
                  type="button"
                  onClick={() => {
                    setEditingGuardId(null);
                    setGuardName("");
                    setGuardPhone("");
                  }}
                  className="px-4 py-2.5 bg-slate-800 hover:bg-slate-700 text-slate-300 font-bold text-xs rounded-xl transition cursor-pointer"
                >
                  {currentLocale === "ar" ? "إلغاء التعديل" : "Annuler"}
                </button>
              )}
              <button
                type="submit"
                disabled={savingGuard}
                className="px-5 py-2.5 bg-sky-500 hover:bg-sky-400 text-slate-950 font-black text-xs rounded-xl transition cursor-pointer flex items-center gap-2"
              >
                {editingGuardId ? <Pencil className="w-4 h-4" /> : <Plus className="w-4 h-4" />}
                {editingGuardId
                  ? currentLocale === "ar"
                    ? "حفظ التعديل"
                    : "Mettre à jour"
                  : d.addGuardBtn}
              </button>
            </div>
          </form>

          {/* Daily Attendance Roster */}
          <div className="bg-slate-900/80 border border-slate-800 rounded-3xl p-5 space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <h3 className="text-sm font-black text-white flex items-center gap-2">
                <CheckCircle2 className="w-4 h-4 text-emerald-400" />
                {d.attendanceTitle}
              </h3>
              <div className="flex items-center gap-2 bg-slate-950 border border-slate-800 rounded-xl px-3 py-1.5">
                <Calendar className="w-4 h-4 text-sky-400" />
                <input
                  type="date"
                  value={selectedDate}
                  onChange={(e) => setSelectedDate(e.target.value)}
                  className="bg-transparent text-xs text-white focus:outline-none"
                />
              </div>
            </div>

            {guards.length === 0 ? (
              <p className="text-xs text-slate-400 py-8 text-center">{d.noGuards}</p>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {guards.map((g) => {
                  const st = getGuardStatusForDate(g.id);
                  return (
                    <div
                      key={g.id}
                      className="bg-slate-950/80 border border-slate-800 rounded-2xl p-4 space-y-3"
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div>
                          <div className="font-bold text-white text-sm">{g.full_name}</div>
                          <div className="text-[11px] text-slate-400 flex flex-wrap items-center gap-2 mt-1">
                            <span className="text-emerald-400 font-semibold">
                              {g.mosques?.name || "—"}
                            </span>
                            <span>•</span>
                            <span>
                              {g.status === "NIGHT_SHIFT" ? d.nightShift : d.dayShift}
                            </span>
                            {g.phone && (
                              <span className="inline-flex items-center gap-1 text-sky-400">
                                <Phone className="w-3 h-3" /> {g.phone}
                              </span>
                            )}
                          </div>
                        </div>
                        <div className="flex items-center gap-1">
                          <button
                            type="button"
                            onClick={() => handleEditGuard(g)}
                            className="p-1.5 text-slate-400 hover:text-sky-400 transition cursor-pointer"
                          >
                            <Pencil className="w-4 h-4" />
                          </button>
                          <button
                            type="button"
                            onClick={() => handleDeleteExtra("GUARD", g.id)}
                            className="p-1.5 text-slate-500 hover:text-rose-400 transition cursor-pointer"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </div>
                      </div>

                      <div className="grid grid-cols-3 gap-2">
                        <button
                          type="button"
                          onClick={() => handleMarkAttendance(g, "PRESENT")}
                          className={`py-2 rounded-xl text-xs font-bold flex items-center justify-center gap-1 transition cursor-pointer border ${
                            st === "PRESENT"
                              ? "bg-emerald-500 text-slate-950 border-emerald-400"
                              : "bg-slate-900 text-slate-300 border-slate-800 hover:border-emerald-500/40"
                          }`}
                        >
                          <UserCheck className="w-3.5 h-3.5" />
                          {d.present}
                        </button>
                        <button
                          type="button"
                          onClick={() => handleMarkAttendance(g, "ABSENT")}
                          className={`py-2 rounded-xl text-xs font-bold flex items-center justify-center gap-1 transition cursor-pointer border ${
                            st === "ABSENT"
                              ? "bg-rose-500 text-white border-rose-400"
                              : "bg-slate-900 text-slate-300 border-slate-800 hover:border-rose-500/40"
                          }`}
                        >
                          <UserX className="w-3.5 h-3.5" />
                          {d.absent}
                        </button>
                        <button
                          type="button"
                          onClick={() => handleMarkAttendance(g, "EXCUSED")}
                          className={`py-2 rounded-xl text-xs font-bold flex items-center justify-center gap-1 transition cursor-pointer border ${
                            st === "EXCUSED"
                              ? "bg-amber-400 text-slate-950 border-amber-300"
                              : "bg-slate-900 text-slate-300 border-slate-800 hover:border-amber-500/40"
                          }`}
                        >
                          <Clock className="w-3.5 h-3.5" />
                          {d.excused}
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}

            {/* Recent Attendance History */}
            {attendance.length > 0 && (
              <div className="pt-4 border-t border-slate-800 space-y-2">
                <h4 className="text-xs font-bold text-slate-400">{d.attendanceLog}</h4>
                <div className="overflow-x-auto">
                  <table className="w-full text-xs">
                    <thead>
                      <tr className="text-slate-400 border-b border-slate-800">
                        <th className="py-2 px-3 text-start">{d.guardName}</th>
                        <th className="py-2 px-3 text-start">{d.selectMosque}</th>
                        <th className="py-2 px-3 text-center">Date</th>
                        <th className="py-2 px-3 text-center">Statut</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-800/60">
                      {attendance.slice(0, 15).map((a) => (
                        <tr key={a.id}>
                          <td className="py-2 px-3 font-bold text-white">{a.guardName}</td>
                          <td className="py-2 px-3 text-slate-300">{a.mosqueName}</td>
                          <td className="py-2 px-3 text-center font-mono text-slate-400">
                            {a.date}
                          </td>
                          <td className="py-2 px-3 text-center">
                            <span
                              className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                                a.status === "PRESENT"
                                  ? "bg-emerald-500/15 text-emerald-400"
                                  : a.status === "ABSENT"
                                    ? "bg-rose-500/15 text-rose-400"
                                    : "bg-amber-500/15 text-amber-400"
                              }`}
                            >
                              {a.status === "PRESENT"
                                ? d.present
                                : a.status === "ABSENT"
                                  ? d.absent
                                  : d.excused}
                            </span>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            )}
          </div>
        </div>
      )}

      {/* SUB-TAB 3: MAJALIS AL-ILM (KNOWLEDGE CIRCLES & CURRICULUM) */}
      {subTab === "lessons" && (
        <div className="space-y-6">
          <form
            onSubmit={handleAddLesson}
            className="bg-slate-900/80 border border-amber-900/40 rounded-3xl p-5 space-y-4"
          >
            <h3 className="text-sm font-black text-amber-400 flex items-center gap-2">
              <GraduationCap className="w-4 h-4" />
              {d.addLessonTitle}
            </h3>
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3 text-xs">
              <select
                value={lessonMosqueId}
                onChange={(e) => setLessonMosqueId(e.target.value)}
                className="bg-slate-950 border border-slate-800 rounded-xl p-2.5 text-white"
              >
                {mosques.map((m) => (
                  <option key={m.id} value={m.id}>
                    {m.name}
                  </option>
                ))}
              </select>
              <input
                type="text"
                required
                value={lessonTitle}
                onChange={(e) => setLessonTitle(e.target.value)}
                placeholder={d.lessonTitle}
                className="bg-slate-950 border border-slate-800 rounded-xl p-2.5 text-white"
              />
              <input
                type="text"
                value={lessonTeacher}
                onChange={(e) => setLessonTeacher(e.target.value)}
                placeholder={d.teacherName}
                className="bg-slate-950 border border-slate-800 rounded-xl p-2.5 text-white"
              />
              <input
                type="text"
                required
                value={lessonBook}
                onChange={(e) => setLessonBook(e.target.value)}
                placeholder={d.subjectBook}
                className="bg-slate-950 border border-slate-800 rounded-xl p-2.5 text-white"
              />
              <input
                type="text"
                value={lessonSchedule}
                onChange={(e) => setLessonSchedule(e.target.value)}
                placeholder={d.schedule}
                className="bg-slate-950 border border-slate-800 rounded-xl p-2.5 text-white"
              />
              <input
                type="text"
                value={lessonNotes}
                onChange={(e) => setLessonNotes(e.target.value)}
                placeholder={d.notes}
                className="bg-slate-950 border border-slate-800 rounded-xl p-2.5 text-white"
              />
            </div>
            <div className="flex justify-end gap-2">
              {editingLessonId && (
                <button
                  type="button"
                  onClick={() => {
                    setEditingLessonId(null);
                    setLessonTitle("");
                    setLessonTeacher("");
                    setLessonBook("");
                    setLessonSchedule("");
                    setLessonNotes("");
                  }}
                  className="px-4 py-2.5 bg-slate-800 hover:bg-slate-700 text-slate-300 font-bold text-xs rounded-xl transition cursor-pointer"
                >
                  {currentLocale === "ar" ? "إلغاء التعديل" : "Annuler"}
                </button>
              )}
              <button
                type="submit"
                disabled={savingLesson}
                className="px-5 py-2.5 bg-amber-400 hover:bg-amber-300 text-slate-950 font-black text-xs rounded-xl transition cursor-pointer flex items-center gap-2"
              >
                {editingLessonId ? <Pencil className="w-4 h-4" /> : <Plus className="w-4 h-4" />}
                {editingLessonId
                  ? currentLocale === "ar"
                    ? "حفظ التعديل"
                    : "Mettre à jour"
                  : d.addLessonBtn}
              </button>
            </div>
          </form>

          <div className="space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <h3 className="text-base font-black text-white flex items-center gap-2">
                <BookOpen className="w-4 h-4 text-amber-400" />
                {d.lessonsListTitle} ({filteredLessons.length})
              </h3>
              <div className="relative sm:w-72">
                <Search className="w-4 h-4 text-slate-500 absolute top-3 start-3" />
                <input
                  type="text"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder={d.searchPlaceholder}
                  className="w-full bg-slate-900 border border-slate-800 rounded-xl py-2 ps-9 pe-3 text-xs text-white"
                />
              </div>
            </div>

            {filteredLessons.length === 0 ? (
              <div className="bg-slate-900/70 border border-slate-800 rounded-2xl p-8 text-center text-xs text-slate-400">
                {d.noLessons}
              </div>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
                {filteredLessons.map((lesson) => (
                  <div
                    key={lesson.id}
                    className="bg-slate-900/80 border border-amber-900/35 rounded-2xl p-5 space-y-3 hover:border-amber-500/50 transition"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <span className="px-2.5 py-0.5 rounded-lg text-[10px] font-bold bg-emerald-500/15 text-emerald-400 border border-emerald-500/25">
                        {lesson.mosqueName || "—"}
                      </span>
                      <div className="flex items-center gap-1">
                        <button
                          type="button"
                          onClick={() => handleEditLesson(lesson)}
                          className="p-1 text-slate-400 hover:text-amber-400 transition cursor-pointer"
                        >
                          <Pencil className="w-4 h-4" />
                        </button>
                        <button
                          type="button"
                          onClick={() => handleDeleteExtra("LESSON", lesson.id)}
                          className="p-1 text-slate-500 hover:text-rose-400 transition cursor-pointer"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    </div>
                    <h4 className="font-black text-white text-base">{lesson.title}</h4>
                    <div className="bg-amber-950/35 border border-amber-800/40 rounded-xl p-3">
                      <span className="text-[10px] text-amber-400 font-bold block">
                        {d.subjectBook}
                      </span>
                      <span className="text-sm font-bold text-white mt-0.5 block">
                        {lesson.subjectBook}
                      </span>
                    </div>
                    <div className="space-y-1.5 text-xs text-slate-300">
                      <div className="flex items-center gap-2">
                        <GraduationCap className="w-3.5 h-3.5 text-amber-400" />
                        <span>
                          {d.teacherName}:{" "}
                          <strong className="text-white">{lesson.teacherName}</strong>
                        </span>
                      </div>
                      {lesson.schedule && (
                        <div className="flex items-center gap-2">
                          <Clock className="w-3.5 h-3.5 text-sky-400" />
                          <span>{lesson.schedule}</span>
                        </div>
                      )}
                      {lesson.notes && (
                        <p className="text-[11px] text-slate-400 pt-1">{lesson.notes}</p>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
