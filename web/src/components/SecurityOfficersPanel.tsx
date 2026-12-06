"use client";

import React, { useState, useEffect, useCallback } from "react";
import {
  ShieldCheck,
  UserPlus,
  Search,
  MapPin,
  Phone,
  IdCard,
  Droplets,
  Calendar,
  Building2,
  Printer,
  FileBadge2,
  Pencil,
  Trash2,
  X,
  Upload,
  Lock,
  CheckCircle2,
  ShieldAlert,
  Clock,
  Camera,
  Download,
  LayoutGrid,
  Table2,
  QrCode,
  Users,
} from "lucide-react";
import { useLocale } from "@/lib/locale-context";
import type { Locale } from "@/lib/i18n";
import { compressCoverImage } from "@/lib/library-file-store";
import { PrintLetterhead } from "@/components/PrintLetterhead";
import { MARADI_LOCALITES } from "@/lib/maradi-localities";
import { useIdentitySettings } from "@/lib/identity-settings";

export interface SecurityOfficer {
  id: string;
  badgeNumber: string;
  fullName: string;
  photoData: string;
  roleTitle: string;
  nationalId: string;
  birthDate: string;
  birthPlace: string;
  bloodGroup: string;
  phone: string;
  emergencyPhone: string;
  city: string;
  village: string;
  assignedMosque: string;
  shift: "DAY" | "NIGHT" | "ROTATING";
  joinDate: string;
  status: "ACTIVE" | "ON_LEAVE" | "SUSPENDED";
  notes: string;
}

const BLOOD_GROUPS = ["A+", "A-", "B+", "B-", "AB+", "AB-", "O+", "O-"];

const DICT: Record<
  Locale,
  {
    title: string;
    subtitle: string;
    addOfficer: string;
    editOfficer: string;
    adminScope: string;
    villageScope: string;
    filterAllCities: string;
    searchPlaceholder: string;
    generateForm: string;
    printForm: string;
    dossierTitle: string;
    dossierSubtitle: string;
    personalInfo: string;
    serviceInfo: string;
    fullName: string;
    badgeNumber: string;
    roleTitle: string;
    nationalId: string;
    birthDate: string;
    birthPlace: string;
    bloodGroup: string;
    phone: string;
    emergencyPhone: string;
    city: string;
    village: string;
    assignedMosque: string;
    shift: string;
    dayShift: string;
    nightShift: string;
    rotShift: string;
    joinDate: string;
    status: string;
    active: string;
    onLeave: string;
    suspended: string;
    notes: string;
    uploadPhoto: string;
    save: string;
    cancel: string;
    noOfficers: string;
    sigOfficer: string;
    sigCommander: string;
    sigPresident: string;
  }
> = {
  ar: {
    title: "سجل رجال الأمن والحراسة (AGAJI)",
    subtitle: "إدارة شاملة لكادر الأمن بالبيانات الشخصية والصورة وتوليد الاستمارة الرسمية حسب صلاحيات المدينة والقرية",
    addOfficer: "تسجيل رجل أمن جديد",
    editOfficer: "تعديل ملف رجل الأمن",
    adminScope: "صلاحية شاملة (ADMIN) — جميع المدن والقرى",
    villageScope: "صلاحية مقيّدة بنطاق المدينة / القرية:",
    filterAllCities: "جميع المدن والقرى",
    searchPlaceholder: "ابحث بالاسم، الرقم الأمني، رقم الهوية، الهاتف، المدينة أو القرية...",
    generateForm: "توليد استمارة أمنية",
    printForm: "طباعة / حفظ PDF",
    dossierTitle: "استمارة تعريفية وتوثيقية لشخصية رجل الأمن",
    dossierSubtitle: "جمعية إحياء السنة — خلية التنظيم والأمن والحراسة (AGAJI)",
    personalInfo: "أولاً: البيانات الشخصية والمدنية",
    serviceInfo: "ثانياً: بيانات التعيين ونطاق الصلاحية",
    fullName: "الاسم الكامل",
    badgeNumber: "الرقم الأمني / الشارة",
    roleTitle: "الصفة / الرتبة الأمنية",
    nationalId: "رقم الهوية الوطنية (CNI)",
    birthDate: "تاريخ الميلاد",
    birthPlace: "مكان الميلاد",
    bloodGroup: "فصيلة الدم",
    phone: "رقم الهاتف الشخصي",
    emergencyPhone: "هاتف الطوارئ / القريب",
    city: "المدينة / الإقليم",
    village: "القرية / الشعبة",
    assignedMosque: "المسجد / الموقع المكلّف به",
    shift: "نظام الوردية",
    dayShift: "وردية نهارية",
    nightShift: "وردية ليلية",
    rotShift: "وردية متناوبة",
    joinDate: "تاريخ الالتحاق بالخدمة",
    status: "الحالة الإدارية",
    active: "نشط في الخدمة",
    onLeave: "في إجازة",
    suspended: "موقوف مؤقتاً",
    notes: "ملاحظات، خبرات وتدريبات",
    uploadPhoto: "رفع الصورة الشخصية",
    save: "حفظ واعتماد الملف",
    cancel: "إلغاء",
    noOfficers: "لا يوجد رجال أمن مسجلون ضمن نطاق صلاحيتك بعد.",
    sigOfficer: "توقيع رجل الأمن",
    sigCommander: "قائد فرقة الأمن (AGAJI)",
    sigPresident: "رئيس التنسيقية / الختم الرسمي",
  },
  fr: {
    title: "Registre des Agents de Sécurité (AGAJI)",
    subtitle: "Dossiers personnels avec photo, génération de fiche officielle et isolation stricte par ville/village",
    addOfficer: "Enregistrer un agent",
    editOfficer: "Modifier le dossier agent",
    adminScope: "Accès Global (ADMIN) — Toutes Villes & Villages",
    villageScope: "Accès isolé — Ville / Village :",
    filterAllCities: "Toutes les villes & villages",
    searchPlaceholder: "Rechercher par nom, matricule, CNI, téléphone, ville ou village...",
    generateForm: "Générer Fiche Agent",
    printForm: "Imprimer / PDF",
    dossierTitle: "FICHE SIGNALÉTIQUE OFFICIELLE — AGENT DE SÉCURITÉ",
    dossierSubtitle: "Ihya'ous Sounnah — Corps de Sécurité & Discipline (AGAJI)",
    personalInfo: "I. Identité & Données Personnelles",
    serviceInfo: "II. Affectation & Juridiction (Ville / Village)",
    fullName: "Nom et Prénom",
    badgeNumber: "Matricule / Badge",
    roleTitle: "Grade / Fonction",
    nationalId: "N° Pièce d'Identité (CNI)",
    birthDate: "Date de naissance",
    birthPlace: "Lieu de naissance",
    bloodGroup: "Groupe sanguin",
    phone: "Téléphone personnel",
    emergencyPhone: "Contact d'urgence",
    city: "Ville / Département",
    village: "Village / Section",
    assignedMosque: "Mosquée / Poste assigné",
    shift: "Régime de garde",
    dayShift: "Garde de jour",
    nightShift: "Garde de nuit",
    rotShift: "Rotation 24h",
    joinDate: "Date d'engagement",
    status: "Statut administratif",
    active: "En service actif",
    onLeave: "En congé",
    suspended: "Suspendu",
    notes: "Notes, formations & observations",
    uploadPhoto: "Importer photo portrait",
    save: "Enregistrer le dossier",
    cancel: "Annuler",
    noOfficers: "Aucun agent de sécurité enregistré dans votre juridiction.",
    sigOfficer: "Signature de l'Agent",
    sigCommander: "Commandant AGAJI",
    sigPresident: "Président / Cachet Officiel",
  },
  ha: {
    title: "Rijistar Jami'an Tsaro da Agaji (AGAJI)",
    subtitle: "Cikakkun bayanan jami'an tsaro da hoto, fitar da takardar shaida, da izinin birni/ƙauye",
    addOfficer: "Ƙara jami'in tsaro",
    editOfficer: "Gyara bayanan jami'i",
    adminScope: "Ikon Gaba Ɗaya (ADMIN) — Dukkan Birane da Ƙauyuka",
    villageScope: "Iyakar izinin birni / ƙauye:",
    filterAllCities: "Dukkan birane da ƙauyuka",
    searchPlaceholder: "Nema da suna, lambar tsaro, CNI, waya, birni ko ƙauye...",
    generateForm: "Fitar da Takardar Jami'i",
    printForm: "Buga / Ajiye PDF",
    dossierTitle: "TAKARDAR SHAIDAR JAMI'IN TSARO (AGAJI)",
    dossierSubtitle: "Ihya'ous Sounnah — Sashen Tsaro da Agaji",
    personalInfo: "I. Bayanan Mutum da Shaida",
    serviceInfo: "II. Wurin Aiki da Iyakar Birni/Ƙauye",
    fullName: "Cikakken Suna",
    badgeNumber: "Lambar Shaida (Badge)",
    roleTitle: "Muƙami / Aiki",
    nationalId: "Lambar Katin Shaida (CNI)",
    birthDate: "Ranar Haihuwa",
    birthPlace: "Wurin Haihuwa",
    bloodGroup: "Rukunin Jini",
    phone: "Lambar Waya",
    emergencyPhone: "Lambar Gaggawa",
    city: "Birni / Yanki",
    village: "Ƙauye / Sashe",
    assignedMosque: "Masallacin da aka tura shi",
    shift: "Lokacin Aiki",
    dayShift: "Aikin rana",
    nightShift: "Aikin dare",
    rotShift: "Sauyawa",
    joinDate: "Ranar Fara Aiki",
    status: "Matsayin Aiki",
    active: "Yana bakin aiki",
    onLeave: "Yana hutu",
    suspended: "An dakatar",
    notes: "Ƙarin bayani da horo",
    uploadPhoto: "Sanya hoto",
    save: "Ajiye Bayanai",
    cancel: "Soke",
    noOfficers: "Babu jami'an tsaro a yankinka tukuna.",
    sigOfficer: "Sa hannun Jami'i",
    sigCommander: "Kwamandan AGAJI",
    sigPresident: "Shugaba / Hatimin Hukuma",
  },
};

export default function SecurityOfficersPanel() {
  const { currentLocale } = useLocale();
  const d = DICT[currentLocale] || DICT.ar;
  const identity = useIdentitySettings();

  const [officers, setOfficers] = useState<SecurityOfficer[]>([]);
  const [isAdmin, setIsAdmin] = useState(false);
  const [assignedVillage, setAssignedVillage] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [cityVillageFilter, setCityVillageFilter] = useState("ALL");
  const [statusFilter, setStatusFilter] = useState<"ALL" | "ACTIVE" | "ON_LEAVE" | "SUSPENDED">("ALL");
  const [shiftFilter, setShiftFilter] = useState<"ALL" | "DAY" | "NIGHT" | "ROTATING">("ALL");
  const [viewMode, setViewMode] = useState<"cards" | "table">("cards");
  const [badgeOfficer, setBadgeOfficer] = useState<SecurityOfficer | null>(null);

  // Add/Edit Modal
  const [modalOpen, setModalOpen] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const [fullName, setFullName] = useState("");
  const [photoData, setPhotoData] = useState("");
  const [badgeNumber, setBadgeNumber] = useState("");
  const [roleTitle, setRoleTitle] = useState("رجل أمن وحراسة (AGAJI)");
  const [nationalId, setNationalId] = useState("");
  const [birthDate, setBirthDate] = useState("");
  const [birthPlace, setBirthPlace] = useState("");
  const [bloodGroup, setBloodGroup] = useState("O+");
  const [phone, setPhone] = useState("");
  const [emergencyPhone, setEmergencyPhone] = useState("");
  const [city, setCity] = useState("Maradi");
  const [village, setVillage] = useState("");
  const [assignedMosque, setAssignedMosque] = useState("");
  const [shift, setShift] = useState<"DAY" | "NIGHT" | "ROTATING">("DAY");
  const [joinDate, setJoinDate] = useState("");
  const [status, setStatus] = useState<"ACTIVE" | "ON_LEAVE" | "SUSPENDED">("ACTIVE");
  const [notes, setNotes] = useState("");

  // Official Generated Form Modal
  const [dossierOfficer, setDossierOfficer] = useState<SecurityOfficer | null>(null);

  const fetchOfficers = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch("/api/security/officers");
      if (res.ok) {
        const data = await res.json();
        setIsAdmin(Boolean(data.isAdmin));
        setAssignedVillage(data.village || null);
        setOfficers(Array.isArray(data.officers) ? data.officers : []);
      }
    } catch {
      // ignore
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void fetchOfficers();
  }, [fetchOfficers]);

  const resetForm = () => {
    setEditingId(null);
    setFullName("");
    setPhotoData("");
    setBadgeNumber("");
    setRoleTitle("رجل أمن وحراسة (AGAJI)");
    setNationalId("");
    setBirthDate("");
    setBirthPlace("");
    setBloodGroup("O+");
    setPhone("");
    setEmergencyPhone("");
    setCity("Maradi");
    setVillage(!isAdmin && assignedVillage ? assignedVillage : "");
    setAssignedMosque("");
    setShift("DAY");
    setJoinDate("");
    setStatus("ACTIVE");
    setNotes("");
  };

  const openAdd = () => {
    resetForm();
    setModalOpen(true);
  };

  const openEdit = (o: SecurityOfficer) => {
    setEditingId(o.id);
    setFullName(o.fullName || "");
    setPhotoData(o.photoData || "");
    setBadgeNumber(o.badgeNumber || "");
    setRoleTitle(o.roleTitle || "");
    setNationalId(o.nationalId || "");
    setBirthDate(o.birthDate || "");
    setBirthPlace(o.birthPlace || "");
    setBloodGroup(o.bloodGroup || "O+");
    setPhone(o.phone || "");
    setEmergencyPhone(o.emergencyPhone || "");
    setCity(o.city || "Maradi");
    setVillage(o.village || "");
    setAssignedMosque(o.assignedMosque || "");
    setShift(o.shift || "DAY");
    setJoinDate(o.joinDate || "");
    setStatus(o.status || "ACTIVE");
    setNotes(o.notes || "");
    setModalOpen(true);
  };

  const handlePhotoUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const compressed = await compressCoverImage(file);
      setPhotoData(compressed);
    } catch {
      alert("تعذر تحميل الصورة");
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!fullName.trim()) return;
    setSaving(true);
    try {
      const isEdit = Boolean(editingId);
      const res = await fetch("/api/security/officers", {
        method: isEdit ? "PATCH" : "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          ...(isEdit ? { id: editingId } : {}),
          fullName: fullName.trim(),
          photoData,
          badgeNumber: badgeNumber.trim() || undefined,
          roleTitle: roleTitle.trim(),
          nationalId: nationalId.trim(),
          birthDate,
          birthPlace: birthPlace.trim(),
          bloodGroup,
          phone: phone.trim(),
          emergencyPhone: emergencyPhone.trim(),
          city: city.trim(),
          village: !isAdmin && assignedVillage ? assignedVillage : village.trim(),
          assignedMosque: assignedMosque.trim(),
          shift,
          joinDate,
          status,
          notes: notes.trim(),
        }),
      });
      if (res.ok) {
        setModalOpen(false);
        resetForm();
        await fetchOfficers();
      } else {
        const err = await res.json().catch(() => ({}));
        alert(err.error || "Error");
      }
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (o: SecurityOfficer) => {
    if (
      typeof window !== "undefined" &&
      !window.confirm(
        currentLocale === "ar"
          ? `حذف ملف رجل الأمن "${o.fullName}"؟`
          : `Supprimer le dossier de « ${o.fullName} » ?`
      )
    ) {
      return;
    }
    const res = await fetch(`/api/security/officers?id=${encodeURIComponent(o.id)}`, {
      method: "DELETE",
    });
    if (res.ok) await fetchOfficers();
  };

  // Distinct city/village options for ADMIN filter
  const scopeOptions = Array.from(
    new Set(
      officers
        .map((o) => [o.city, o.village].filter(Boolean).join(" — "))
        .filter(Boolean)
    )
  );

  const q = search.trim().toLowerCase();
  const filtered = officers.filter((o) => {
    const locKey = [o.city, o.village].filter(Boolean).join(" — ");
    if (cityVillageFilter !== "ALL" && locKey !== cityVillageFilter) return false;
    if (statusFilter !== "ALL" && o.status !== statusFilter) return false;
    if (shiftFilter !== "ALL" && o.shift !== shiftFilter) return false;
    if (!q) return true;
    const hay = `${o.fullName} ${o.badgeNumber} ${o.nationalId} ${o.phone} ${o.city} ${o.village} ${o.assignedMosque} ${o.roleTitle}`.toLowerCase();
    return hay.includes(q);
  });

  const activeCount = officers.filter((o) => o.status === "ACTIVE").length;
  const nightOrRotCount = officers.filter((o) => o.shift === "NIGHT" || o.shift === "ROTATING").length;
  const coveredMosquesCount = new Set(officers.map((o) => o.assignedMosque).filter(Boolean)).size;

  const handleQuickStatusToggle = async (o: SecurityOfficer) => {
    const order: Array<"ACTIVE" | "ON_LEAVE" | "SUSPENDED"> = ["ACTIVE", "ON_LEAVE", "SUSPENDED"];
    const nextStatus = order[(order.indexOf(o.status) + 1) % order.length];
    const res = await fetch("/api/security/officers", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ ...o, status: nextStatus }),
    });
    if (res.ok) {
      await fetchOfficers();
    }
  };

  const handleExportCsv = () => {
    const headers = [
      "Badge",
      "FullName",
      "Role",
      "CNI",
      "BloodGroup",
      "Phone",
      "EmergencyPhone",
      "City",
      "Village",
      "Mosque",
      "Shift",
      "Status",
      "JoinDate",
    ];
    const rows = filtered.map((o) => [
      o.badgeNumber,
      o.fullName,
      o.roleTitle,
      o.nationalId,
      o.bloodGroup,
      o.phone,
      o.emergencyPhone,
      o.city,
      o.village,
      o.assignedMosque,
      o.shift,
      o.status,
      o.joinDate,
    ]);
    const csv = [headers, ...rows]
      .map((r) => r.map((v) => `"${String(v ?? "").replace(/"/g, '""')}"`).join(","))
      .join("\n");
    const blob = new Blob(["\uFEFF" + csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "agaji-security-officers.csv";
    a.click();
    URL.revokeObjectURL(url);
  };

  const shiftLabel = (s: string) =>
    s === "NIGHT" ? d.nightShift : s === "ROTATING" ? d.rotShift : d.dayShift;
  const statusLabel = (s: string) =>
    s === "ON_LEAVE" ? d.onLeave : s === "SUSPENDED" ? d.suspended : d.active;

  return (
    <div className="space-y-6">
      {/* Scope & Actions Header */}
      <div className="print:hidden bg-slate-900/80 border border-slate-800 rounded-3xl p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div>
          <h2 className="text-lg sm:text-xl font-black text-white flex items-center gap-2">
            <ShieldCheck className="w-5 h-5 text-emerald-400" />
            {d.title}
          </h2>
          <p className="text-xs text-slate-400 mt-1">{d.subtitle}</p>
          <div className="mt-2.5 inline-flex items-center gap-2 px-3 py-1 rounded-full text-[11px] font-bold bg-emerald-500/10 border border-emerald-500/30 text-emerald-300">
            {isAdmin ? <ShieldCheck className="w-3.5 h-3.5" /> : <Lock className="w-3.5 h-3.5" />}
            <span>
              {isAdmin ? d.adminScope : `${d.villageScope} ${assignedVillage || "—"}`}
            </span>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2 self-start lg:self-auto">
          <button
            type="button"
            onClick={handleExportCsv}
            className="px-3.5 py-2.5 bg-slate-800 hover:bg-slate-700 text-slate-200 font-bold text-xs rounded-xl border border-slate-700 flex items-center gap-1.5 cursor-pointer"
          >
            <Download className="w-4 h-4 text-emerald-400" />
            <span>CSV</span>
          </button>
          <button
            type="button"
            onClick={() => window.print()}
            className="px-3.5 py-2.5 bg-slate-800 hover:bg-slate-700 text-slate-200 font-bold text-xs rounded-xl border border-slate-700 flex items-center gap-1.5 cursor-pointer"
          >
            <Printer className="w-4 h-4 text-sky-400" />
            <span>{currentLocale === "ar" ? "طباعة السجل" : "Imprimer"}</span>
          </button>
          <button
            type="button"
            onClick={openAdd}
            className="px-5 py-2.5 bg-gradient-to-r from-emerald-600 to-teal-500 hover:from-emerald-500 hover:to-teal-400 text-white font-black text-xs rounded-xl shadow-lg flex items-center gap-2 cursor-pointer"
          >
            <UserPlus className="w-4 h-4" />
            <span>{d.addOfficer}</span>
          </button>
        </div>
      </div>

      {/* Live KPI Command Strip */}
      <div className="print:hidden grid grid-cols-2 lg:grid-cols-4 gap-3">
        <div className="bg-slate-900/75 border border-slate-800 rounded-2xl p-4 flex items-center justify-between">
          <div>
            <div className="text-[11px] text-slate-400 font-bold">
              {currentLocale === "ar" ? "إجمالي رجال الأمن" : "Total Agents"}
            </div>
            <div className="text-2xl font-black text-white mt-0.5">{officers.length}</div>
          </div>
          <div className="w-10 h-10 rounded-xl bg-sky-500/15 border border-sky-500/30 flex items-center justify-center text-sky-400">
            <Users className="w-5 h-5" />
          </div>
        </div>
        <div className="bg-slate-900/75 border border-slate-800 rounded-2xl p-4 flex items-center justify-between">
          <div>
            <div className="text-[11px] text-slate-400 font-bold">{d.active}</div>
            <div className="text-2xl font-black text-emerald-400 mt-0.5">{activeCount}</div>
          </div>
          <div className="w-10 h-10 rounded-xl bg-emerald-500/15 border border-emerald-500/30 flex items-center justify-center text-emerald-400">
            <CheckCircle2 className="w-5 h-5" />
          </div>
        </div>
        <div className="bg-slate-900/75 border border-slate-800 rounded-2xl p-4 flex items-center justify-between">
          <div>
            <div className="text-[11px] text-slate-400 font-bold">
              {currentLocale === "ar" ? "ليلي / 24 ساعة" : "Nuit / 24h"}
            </div>
            <div className="text-2xl font-black text-amber-400 mt-0.5">{nightOrRotCount}</div>
          </div>
          <div className="w-10 h-10 rounded-xl bg-amber-500/15 border border-amber-500/30 flex items-center justify-center text-amber-400">
            <Clock className="w-5 h-5" />
          </div>
        </div>
        <div className="bg-slate-900/75 border border-slate-800 rounded-2xl p-4 flex items-center justify-between">
          <div>
            <div className="text-[11px] text-slate-400 font-bold">
              {currentLocale === "ar" ? "المساجد والمقرات المغطاة" : "Mosquées / Zones"}
            </div>
            <div className="text-2xl font-black text-purple-400 mt-0.5">
              {coveredMosquesCount || scopeOptions.length}
            </div>
          </div>
          <div className="w-10 h-10 rounded-xl bg-purple-500/15 border border-purple-500/30 flex items-center justify-center text-purple-400">
            <Building2 className="w-5 h-5" />
          </div>
        </div>
      </div>

      {/* Advanced Search, Multi-Filter & View Switcher */}
      <div className="print:hidden flex flex-col lg:flex-row gap-2.5">
        <div className="relative flex-1">
          <Search className="w-4 h-4 text-slate-500 absolute top-3 start-3.5" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder={d.searchPlaceholder}
            className="w-full bg-slate-900 border border-slate-800 rounded-xl py-2.5 ps-10 pe-4 text-xs text-white focus:border-emerald-500 focus:outline-none"
          />
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value as typeof statusFilter)}
            className="bg-slate-900 border border-slate-800 rounded-xl px-3 py-2.5 text-xs text-white"
          >
            <option value="ALL">{currentLocale === "ar" ? "كل الحالات" : "Tous statuts"}</option>
            <option value="ACTIVE">{d.active}</option>
            <option value="ON_LEAVE">{d.onLeave}</option>
            <option value="SUSPENDED">{d.suspended}</option>
          </select>
          <select
            value={shiftFilter}
            onChange={(e) => setShiftFilter(e.target.value as typeof shiftFilter)}
            className="bg-slate-900 border border-slate-800 rounded-xl px-3 py-2.5 text-xs text-white"
          >
            <option value="ALL">{currentLocale === "ar" ? "كل الورديات" : "Tous régimes"}</option>
            <option value="DAY">{d.dayShift}</option>
            <option value="NIGHT">{d.nightShift}</option>
            <option value="ROTATING">{d.rotShift}</option>
          </select>
          {isAdmin && scopeOptions.length > 0 && (
            <select
              value={cityVillageFilter}
              onChange={(e) => setCityVillageFilter(e.target.value)}
              className="bg-slate-900 border border-slate-800 rounded-xl px-3 py-2.5 text-xs text-white"
            >
              <option value="ALL">{d.filterAllCities}</option>
              {scopeOptions.map((opt) => (
                <option key={opt} value={opt}>
                  {opt}
                </option>
              ))}
            </select>
          )}
          <div className="inline-flex rounded-xl bg-slate-900 border border-slate-800 p-1">
            <button
              type="button"
              onClick={() => setViewMode("cards")}
              className={`p-1.5 rounded-lg cursor-pointer ${
                viewMode === "cards" ? "bg-emerald-600 text-white" : "text-slate-400"
              }`}
              title="Cards"
            >
              <LayoutGrid className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={() => setViewMode("table")}
              className={`p-1.5 rounded-lg cursor-pointer ${
                viewMode === "table" ? "bg-emerald-600 text-white" : "text-slate-400"
              }`}
              title="Table"
            >
              <Table2 className="w-4 h-4" />
            </button>
          </div>
        </div>
      </div>

      {/* Officers Cards / Table View */}
      {loading ? (
        <div className="print:hidden py-10 text-center text-xs text-slate-400">...</div>
      ) : filtered.length === 0 ? (
        <div className="print:hidden bg-slate-900/70 border border-slate-800 rounded-2xl p-10 text-center space-y-2">
          <ShieldAlert className="w-10 h-10 text-slate-600 mx-auto" />
          <p className="text-xs text-slate-400">{d.noOfficers}</p>
        </div>
      ) : viewMode === "table" ? (
        <div className="print:hidden bg-slate-900/80 border border-slate-800 rounded-3xl overflow-hidden shadow-xl">
          <div className="overflow-x-auto">
            <table className="w-full text-xs">
              <thead>
                <tr className="bg-slate-950/80 text-slate-400 border-b border-slate-800">
                  <th className="py-3 px-4 text-start">{d.badgeNumber}</th>
                  <th className="py-3 px-4 text-start">{d.fullName}</th>
                  <th className="py-3 px-4 text-start">{d.city} / {d.village}</th>
                  <th className="py-3 px-4 text-start">{d.phone}</th>
                  <th className="py-3 px-4 text-start">{d.shift}</th>
                  <th className="py-3 px-4 text-start">{d.status}</th>
                  <th className="py-3 px-4 text-end">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800/70">
                {filtered.map((o) => (
                  <tr key={o.id} className="hover:bg-slate-800/30">
                    <td className="py-3 px-4 font-mono font-bold text-emerald-400">{o.badgeNumber}</td>
                    <td className="py-3 px-4">
                      <div className="font-bold text-white">{o.fullName}</div>
                      <div className="text-[10px] text-sky-400">{o.roleTitle}</div>
                    </td>
                    <td className="py-3 px-4 text-slate-300">
                      {[o.city, o.village].filter(Boolean).join(" — ")}
                    </td>
                    <td className="py-3 px-4">
                      {o.phone ? (
                        <a href={`tel:${o.phone}`} className="text-sky-300 font-bold hover:underline">
                          {o.phone}
                        </a>
                      ) : (
                        "—"
                      )}
                    </td>
                    <td className="py-3 px-4 text-amber-300 font-semibold">{shiftLabel(o.shift)}</td>
                    <td className="py-3 px-4">
                      <button
                        type="button"
                        onClick={() => void handleQuickStatusToggle(o)}
                        className={`px-2.5 py-1 rounded-full text-[10px] font-bold cursor-pointer ${
                          o.status === "ACTIVE"
                            ? "bg-emerald-500/15 text-emerald-400"
                            : o.status === "ON_LEAVE"
                              ? "bg-amber-500/15 text-amber-400"
                              : "bg-rose-500/15 text-rose-400"
                        }`}
                      >
                        {statusLabel(o.status)}
                      </button>
                    </td>
                    <td className="py-3 px-4 text-end">
                      <div className="inline-flex items-center gap-1">
                        <button
                          type="button"
                          onClick={() => setBadgeOfficer(o)}
                          className="p-1.5 rounded-lg bg-amber-500/15 text-amber-300 hover:bg-amber-500/25 cursor-pointer"
                          title="Badge ID"
                        >
                          <QrCode className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => setDossierOfficer(o)}
                          className="p-1.5 rounded-lg bg-emerald-500/15 text-emerald-300 hover:bg-emerald-500/25 cursor-pointer"
                          title={d.generateForm}
                        >
                          <FileBadge2 className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => openEdit(o)}
                          className="p-1.5 rounded-lg bg-slate-800 text-sky-400 cursor-pointer"
                        >
                          <Pencil className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => handleDelete(o)}
                          className="p-1.5 rounded-lg bg-rose-950/40 text-rose-400 cursor-pointer"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      ) : (
        <div className="print:hidden grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
          {filtered.map((o) => (
            <div
              key={o.id}
              className="bg-slate-900/85 border border-slate-800 hover:border-emerald-500/50 rounded-3xl overflow-hidden flex flex-col justify-between shadow-lg transition"
            >
              <div className="p-5 space-y-4">
                <div className="flex items-start gap-3.5">
                  <div className="w-16 h-20 rounded-2xl overflow-hidden bg-slate-950 border border-emerald-500/30 shrink-0 flex items-center justify-center">
                    {o.photoData ? (
                      <img
                        src={o.photoData}
                        alt={o.fullName}
                        className="w-full h-full object-cover"
                      />
                    ) : (
                      <ShieldCheck className="w-7 h-7 text-emerald-500/60" />
                    )}
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center justify-between gap-1">
                      <span className="px-2 py-0.5 rounded-md text-[10px] font-mono font-bold bg-emerald-500/15 text-emerald-400">
                        {o.badgeNumber}
                      </span>
                      <span
                        className={`px-2 py-0.5 rounded-full text-[9.5px] font-bold ${
                          o.status === "ACTIVE"
                            ? "bg-emerald-500/15 text-emerald-400"
                            : o.status === "ON_LEAVE"
                              ? "bg-amber-500/15 text-amber-400"
                              : "bg-rose-500/15 text-rose-400"
                        }`}
                      >
                        {statusLabel(o.status)}
                      </span>
                    </div>
                    <h3 className="font-black text-white text-sm mt-1 truncate">{o.fullName}</h3>
                    <p className="text-[11px] text-sky-400 font-semibold truncate">{o.roleTitle}</p>
                    <p className="text-[11px] text-slate-400 flex items-center gap-1 mt-1 truncate">
                      <MapPin className="w-3 h-3 text-emerald-400 shrink-0" />
                      <span>
                        {o.city}
                        {o.village ? ` — ${o.village}` : ""}
                      </span>
                    </p>
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-2 text-[11px]">
                  <div className="bg-slate-950/70 p-2 rounded-xl border border-slate-800">
                    <span className="text-slate-500 block text-[9.5px]">{d.nationalId}</span>
                    <span className="font-mono font-bold text-white truncate block">
                      {o.nationalId || "—"}
                    </span>
                  </div>
                  <div className="bg-slate-950/70 p-2 rounded-xl border border-slate-800">
                    <span className="text-slate-500 block text-[9.5px]">{d.bloodGroup}</span>
                    <span className="font-bold text-rose-400 flex items-center gap-1">
                      <Droplets className="w-3 h-3" /> {o.bloodGroup || "—"}
                    </span>
                  </div>
                  <div className="bg-slate-950/70 p-2 rounded-xl border border-slate-800">
                    <span className="text-slate-500 block text-[9.5px]">{d.phone}</span>
                    <span className="font-bold text-sky-300 truncate block">
                      {o.phone || "—"}
                    </span>
                  </div>
                  <div className="bg-slate-950/70 p-2 rounded-xl border border-slate-800">
                    <span className="text-slate-500 block text-[9.5px]">{d.shift}</span>
                    <span className="font-bold text-amber-300 truncate block">
                      {shiftLabel(o.shift)}
                    </span>
                  </div>
                </div>

                {o.assignedMosque && (
                  <div className="text-[11px] text-slate-300 flex items-center gap-1.5">
                    <Building2 className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
                    <span className="truncate">{o.assignedMosque}</span>
                  </div>
                )}
              </div>

              {/* Card Footer Actions */}
              <div className="px-4 py-3 bg-slate-950/70 border-t border-slate-800 flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => setDossierOfficer(o)}
                  className="flex-1 py-2 px-3 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-black text-[11px] inline-flex items-center justify-center gap-1.5 transition cursor-pointer"
                >
                  <FileBadge2 className="w-3.5 h-3.5" />
                  <span>{d.generateForm}</span>
                </button>
                <button
                  type="button"
                  onClick={() => setBadgeOfficer(o)}
                  title={currentLocale === "ar" ? "بطاقة مهنية (Badge)" : "Badge ID"}
                  className="p-2 rounded-xl bg-amber-500/15 hover:bg-amber-500/30 text-amber-300 cursor-pointer"
                >
                  <QrCode className="w-3.5 h-3.5" />
                </button>
                <button
                  type="button"
                  onClick={() => openEdit(o)}
                  className="p-2 rounded-xl bg-slate-800 hover:bg-sky-500/25 text-sky-400 cursor-pointer"
                >
                  <Pencil className="w-3.5 h-3.5" />
                </button>
                <button
                  type="button"
                  onClick={() => handleDelete(o)}
                  className="p-2 rounded-xl bg-rose-950/40 hover:bg-rose-500/25 text-rose-400 cursor-pointer"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* ADD / EDIT SECURITY OFFICER MODAL */}
      {modalOpen && (
        <div className="print:hidden fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/85 backdrop-blur-md">
          <div className="bg-slate-900 border border-emerald-800/50 rounded-3xl max-w-2xl w-full p-6 shadow-2xl max-h-[92vh] overflow-y-auto space-y-5">
            <div className="flex items-center justify-between border-b border-slate-800 pb-4">
              <h3 className="text-lg font-black text-white flex items-center gap-2">
                <ShieldCheck className="w-5 h-5 text-emerald-400" />
                {editingId ? d.editOfficer : d.addOfficer}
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
              {/* Portrait Photo Upload */}
              <div className="bg-slate-950/80 border border-slate-800 rounded-2xl p-4 flex flex-col sm:flex-row items-center gap-4">
                <div className="w-24 h-28 rounded-2xl bg-slate-900 border border-emerald-500/40 overflow-hidden flex items-center justify-center shrink-0">
                  {photoData ? (
                    <img src={photoData} alt="Officer" className="w-full h-full object-cover" />
                  ) : (
                    <Camera className="w-8 h-8 text-slate-600" />
                  )}
                </div>
                <div className="flex-1 w-full space-y-2">
                  <label className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white font-bold cursor-pointer">
                    <Upload className="w-4 h-4" />
                    <span>{d.uploadPhoto}</span>
                    <input
                      type="file"
                      accept="image/*"
                      onChange={handlePhotoUpload}
                      className="hidden"
                    />
                  </label>
                  <input
                    type="url"
                    value={photoData.startsWith("data:") ? "" : photoData}
                    onChange={(e) => setPhotoData(e.target.value)}
                    placeholder="https://... (أو رابط الصورة)"
                    className="w-full bg-slate-900 border border-slate-800 rounded-xl p-2 text-white text-[11px]"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="text-slate-300 font-bold block mb-1">{d.fullName} *</label>
                  <input
                    type="text"
                    required
                    value={fullName}
                    onChange={(e) => setFullName(e.target.value)}
                    className="w-full bg-slate-950 border border-slate-800 rounded-xl p-2.5 text-white"
                  />
                </div>
                <div>
                  <label className="text-slate-300 font-bold block mb-1">{d.roleTitle}</label>
                  <input
                    type="text"
                    value={roleTitle}
                    onChange={(e) => setRoleTitle(e.target.value)}
                    className="w-full bg-slate-950 border border-slate-800 rounded-xl p-2.5 text-white"
                  />
                </div>
                <div>
                  <label className="text-slate-300 font-bold block mb-1">{d.nationalId}</label>
                  <input
                    type="text"
                    value={nationalId}
                    onChange={(e) => setNationalId(e.target.value)}
                    className="w-full bg-slate-950 border border-slate-800 rounded-xl p-2.5 text-white font-mono"
                  />
                </div>
                <div>
                  <label className="text-slate-300 font-bold block mb-1">{d.badgeNumber}</label>
                  <input
                    type="text"
                    value={badgeNumber}
                    onChange={(e) => setBadgeNumber(e.target.value)}
                    placeholder="توليد تلقائي AGAJI-..."
                    className="w-full bg-slate-950 border border-slate-800 rounded-xl p-2.5 text-white font-mono"
                  />
                </div>
                <div>
                  <label className="text-slate-300 font-bold block mb-1">{d.birthDate}</label>
                  <input
                    type="date"
                    value={birthDate}
                    onChange={(e) => setBirthDate(e.target.value)}
                    className="w-full bg-slate-950 border border-slate-800 rounded-xl p-2.5 text-white"
                  />
                </div>
                <div>
                  <label className="text-slate-300 font-bold block mb-1">{d.birthPlace}</label>
                  <input
                    type="text"
                    value={birthPlace}
                    onChange={(e) => setBirthPlace(e.target.value)}
                    className="w-full bg-slate-950 border border-slate-800 rounded-xl p-2.5 text-white"
                  />
                </div>
                <div>
                  <label className="text-slate-300 font-bold block mb-1">{d.phone}</label>
                  <input
                    type="text"
                    value={phone}
                    onChange={(e) => setPhone(e.target.value)}
                    className="w-full bg-slate-950 border border-slate-800 rounded-xl p-2.5 text-white"
                  />
                </div>
                <div>
                  <label className="text-slate-300 font-bold block mb-1">{d.emergencyPhone}</label>
                  <input
                    type="text"
                    value={emergencyPhone}
                    onChange={(e) => setEmergencyPhone(e.target.value)}
                    className="w-full bg-slate-950 border border-slate-800 rounded-xl p-2.5 text-white"
                  />
                </div>
              </div>

              {/* City & Village Jurisdiction */}
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label className="text-emerald-400 font-bold block mb-1">{d.city}</label>
                  <input
                    type="text"
                    value={city}
                    onChange={(e) => setCity(e.target.value)}
                    className="w-full bg-slate-950 border border-slate-800 rounded-xl p-2.5 text-white"
                  />
                </div>
                <div>
                  <label className="text-emerald-400 font-bold block mb-1">
                    {d.village} {!isAdmin && assignedVillage ? "🔒" : ""}
                  </label>
                  <input
                    type="text"
                    readOnly={!isAdmin && Boolean(assignedVillage)}
                    list="agaji-localites-list"
                    value={!isAdmin && assignedVillage ? assignedVillage : village}
                    onChange={(e) => setVillage(e.target.value)}
                    className="w-full bg-slate-950 border border-slate-800 rounded-xl p-2.5 text-white read-only:opacity-70"
                  />
                  <datalist id="agaji-localites-list">
                    {MARADI_LOCALITES.map((loc) => (
                      <option key={loc} value={`${loc} Siège`} />
                    ))}
                  </datalist>
                </div>
                <div>
                  <label className="text-slate-300 font-bold block mb-1">{d.assignedMosque}</label>
                  <input
                    type="text"
                    value={assignedMosque}
                    onChange={(e) => setAssignedMosque(e.target.value)}
                    className="w-full bg-slate-950 border border-slate-800 rounded-xl p-2.5 text-white"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                <div>
                  <label className="text-slate-300 font-bold block mb-1">{d.bloodGroup}</label>
                  <select
                    value={bloodGroup}
                    onChange={(e) => setBloodGroup(e.target.value)}
                    className="w-full bg-slate-950 border border-slate-800 rounded-xl p-2.5 text-white"
                  >
                    {BLOOD_GROUPS.map((bg) => (
                      <option key={bg} value={bg}>
                        {bg}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="text-slate-300 font-bold block mb-1">{d.shift}</label>
                  <select
                    value={shift}
                    onChange={(e) => setShift(e.target.value as "DAY" | "NIGHT" | "ROTATING")}
                    className="w-full bg-slate-950 border border-slate-800 rounded-xl p-2.5 text-white"
                  >
                    <option value="DAY">{d.dayShift}</option>
                    <option value="NIGHT">{d.nightShift}</option>
                    <option value="ROTATING">{d.rotShift}</option>
                  </select>
                </div>
                <div>
                  <label className="text-slate-300 font-bold block mb-1">{d.status}</label>
                  <select
                    value={status}
                    onChange={(e) =>
                      setStatus(e.target.value as "ACTIVE" | "ON_LEAVE" | "SUSPENDED")
                    }
                    className="w-full bg-slate-950 border border-slate-800 rounded-xl p-2.5 text-white"
                  >
                    <option value="ACTIVE">{d.active}</option>
                    <option value="ON_LEAVE">{d.onLeave}</option>
                    <option value="SUSPENDED">{d.suspended}</option>
                  </select>
                </div>
                <div>
                  <label className="text-slate-300 font-bold block mb-1">{d.joinDate}</label>
                  <input
                    type="date"
                    value={joinDate}
                    onChange={(e) => setJoinDate(e.target.value)}
                    className="w-full bg-slate-950 border border-slate-800 rounded-xl p-2.5 text-white"
                  />
                </div>
              </div>

              <div>
                <label className="text-slate-300 font-bold block mb-1">{d.notes}</label>
                <textarea
                  rows={2}
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  className="w-full bg-slate-950 border border-slate-800 rounded-xl p-2.5 text-white"
                />
              </div>

              <div className="pt-3 border-t border-slate-800 flex justify-end gap-3">
                <button
                  type="button"
                  onClick={() => setModalOpen(false)}
                  className="px-4 py-2 bg-slate-800 text-slate-300 rounded-xl cursor-pointer"
                >
                  {d.cancel}
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="px-6 py-2 bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-black rounded-xl cursor-pointer"
                >
                  {saving ? "..." : d.save}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* OFFICIAL GENERATED SECURITY OFFICER FORM (PRINTABLE / PDF) */}
      {dossierOfficer && (
        <div className="fixed inset-0 z-50 bg-slate-950/90 print:bg-white print:static flex items-center justify-center p-4 print:p-0 overflow-y-auto">
          <div className="bg-white text-slate-900 rounded-3xl print:rounded-none max-w-3xl w-full p-6 sm:p-8 print:p-4 shadow-2xl print:shadow-none space-y-6 my-auto">
            {/* Toolbar (hidden on print) */}
            <div className="print:hidden flex items-center justify-between border-b border-slate-200 pb-4">
              <div className="flex items-center gap-2 text-emerald-700 font-black text-sm">
                <FileBadge2 className="w-5 h-5" />
                <span>{d.dossierTitle}</span>
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => window.print()}
                  className="px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white font-bold text-xs inline-flex items-center gap-1.5 cursor-pointer"
                >
                  <Printer className="w-4 h-4" />
                  <span>{d.printForm}</span>
                </button>
                <button
                  type="button"
                  onClick={() => setDossierOfficer(null)}
                  className="p-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 cursor-pointer"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>
            </div>

            {/* Official Letterhead */}
            <PrintLetterhead
              title={d.dossierTitle}
              subtitle={d.dossierSubtitle}
              village={[dossierOfficer.city, dossierOfficer.village].filter(Boolean).join(" — ")}
              badge={dossierOfficer.badgeNumber}
              locale={currentLocale}
            />

            {/* Top Identity Banner with Official Portrait Photo */}
            <div className="flex flex-col sm:flex-row items-center sm:items-start gap-6 border-2 border-emerald-700/30 rounded-2xl p-5 bg-emerald-50/40">
              <div className="w-32 h-40 rounded-xl overflow-hidden border-2 border-emerald-700 bg-white flex items-center justify-center shrink-0 shadow">
                {dossierOfficer.photoData ? (
                  <img
                    src={dossierOfficer.photoData}
                    alt={dossierOfficer.fullName}
                    className="w-full h-full object-cover"
                  />
                ) : (
                  <div className="text-center p-2 text-slate-400 text-[11px]">
                    <IdCard className="w-10 h-10 mx-auto mb-1" />
                    Photo 3.5×4.5
                  </div>
                )}
              </div>

              <div className="flex-1 space-y-2 text-center sm:text-start">
                <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-emerald-700 text-white text-xs font-mono font-bold">
                  <CheckCircle2 className="w-3.5 h-3.5" />
                  {dossierOfficer.badgeNumber} • {statusLabel(dossierOfficer.status)}
                </div>
                <h2 className="text-2xl font-black text-slate-900">
                  {dossierOfficer.fullName}
                </h2>
                <p className="text-sm font-bold text-emerald-800">{dossierOfficer.roleTitle}</p>
                <div className="flex flex-wrap justify-center sm:justify-start gap-3 pt-1 text-xs text-slate-700">
                  <span className="inline-flex items-center gap-1 font-bold">
                    <MapPin className="w-3.5 h-3.5 text-emerald-700" />
                    {dossierOfficer.city}
                    {dossierOfficer.village ? ` — ${dossierOfficer.village}` : ""}
                  </span>
                  <span className="inline-flex items-center gap-1 font-bold">
                    <Phone className="w-3.5 h-3.5 text-emerald-700" />
                    {dossierOfficer.phone || "—"}
                  </span>
                  <span className="inline-flex items-center gap-1 font-bold text-rose-700">
                    <Droplets className="w-3.5 h-3.5" />
                    {dossierOfficer.bloodGroup || "—"}
                  </span>
                </div>
              </div>
            </div>

            {/* Section 1: Personal Info Table */}
            <div className="space-y-2">
              <h4 className="text-xs font-black uppercase text-emerald-800 border-b border-emerald-200 pb-1">
                {d.personalInfo}
              </h4>
              <div className="grid grid-cols-2 gap-3 text-xs">
                <div className="border border-slate-200 rounded-xl p-2.5">
                  <span className="text-slate-500 block text-[10px]">{d.nationalId}</span>
                  <strong className="font-mono">{dossierOfficer.nationalId || "—"}</strong>
                </div>
                <div className="border border-slate-200 rounded-xl p-2.5">
                  <span className="text-slate-500 block text-[10px]">{d.birthDate} / {d.birthPlace}</span>
                  <strong>
                    {dossierOfficer.birthDate || "—"} {dossierOfficer.birthPlace ? `(${dossierOfficer.birthPlace})` : ""}
                  </strong>
                </div>
                <div className="border border-slate-200 rounded-xl p-2.5">
                  <span className="text-slate-500 block text-[10px]">{d.phone}</span>
                  <strong>{dossierOfficer.phone || "—"}</strong>
                </div>
                <div className="border border-slate-200 rounded-xl p-2.5">
                  <span className="text-slate-500 block text-[10px]">{d.emergencyPhone}</span>
                  <strong>{dossierOfficer.emergencyPhone || "—"}</strong>
                </div>
              </div>
            </div>

            {/* Section 2: Assignment & Jurisdiction */}
            <div className="space-y-2">
              <h4 className="text-xs font-black uppercase text-emerald-800 border-b border-emerald-200 pb-1">
                {d.serviceInfo}
              </h4>
              <div className="grid grid-cols-2 gap-3 text-xs">
                <div className="border border-slate-200 rounded-xl p-2.5">
                  <span className="text-slate-500 block text-[10px]">{d.city} / {d.village}</span>
                  <strong>
                    {dossierOfficer.city} {dossierOfficer.village ? `— ${dossierOfficer.village}` : ""}
                  </strong>
                </div>
                <div className="border border-slate-200 rounded-xl p-2.5">
                  <span className="text-slate-500 block text-[10px]">{d.assignedMosque}</span>
                  <strong>{dossierOfficer.assignedMosque || "—"}</strong>
                </div>
                <div className="border border-slate-200 rounded-xl p-2.5">
                  <span className="text-slate-500 block text-[10px]">{d.shift}</span>
                  <strong className="inline-flex items-center gap-1">
                    <Clock className="w-3 h-3 text-emerald-700" />
                    {shiftLabel(dossierOfficer.shift)}
                  </strong>
                </div>
                <div className="border border-slate-200 rounded-xl p-2.5">
                  <span className="text-slate-500 block text-[10px]">{d.joinDate}</span>
                  <strong className="inline-flex items-center gap-1">
                    <Calendar className="w-3 h-3 text-emerald-700" />
                    {dossierOfficer.joinDate || "—"}
                  </strong>
                </div>
              </div>
              {dossierOfficer.notes && (
                <div className="border border-slate-200 rounded-xl p-3 text-xs">
                  <span className="text-slate-500 block text-[10px] mb-1">{d.notes}</span>
                  <p>{dossierOfficer.notes}</p>
                </div>
              )}
            </div>

            {/* Official Signatures Footer */}
            <div className="grid grid-cols-3 gap-4 pt-6 border-t border-slate-200 text-center text-xs">
              <div className="space-y-10">
                <span className="font-bold text-slate-700 block">{d.sigOfficer}</span>
                <div className="border-t border-dashed border-slate-400 pt-1 text-[10px] text-slate-400">
                  {dossierOfficer.fullName}
                </div>
              </div>
              <div className="space-y-10">
                <span className="font-bold text-slate-700 block">{d.sigCommander}</span>
                <div className="border-t border-dashed border-slate-400 pt-1 text-[10px] text-slate-400">
                  AGAJI
                </div>
              </div>
              <div className="space-y-10">
                <span className="font-bold text-slate-700 block">{d.sigPresident}</span>
                <div className="border-t border-dashed border-slate-400 pt-1 text-[10px] text-slate-400">
                  Ihya&apos;ous Sounnah
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* PROFESSIONAL AGAJI ID BADGE MODAL */}
      {badgeOfficer && (
        <div className="fixed inset-0 z-50 bg-slate-950/90 print:bg-white print:static flex items-center justify-center p-4 overflow-y-auto">
          <div className="bg-white text-slate-900 rounded-3xl print:rounded-xl max-w-md w-full overflow-hidden shadow-2xl border-2 border-emerald-700 my-auto">
            <div className="print:hidden flex items-center justify-between px-4 py-2.5 bg-slate-100 border-b border-slate-200">
              <span className="text-xs font-black text-emerald-800 flex items-center gap-1.5">
                <QrCode className="w-4 h-4" />
                {currentLocale === "ar" ? "البطاقة المهنية للأمن" : "Carte Professionnelle AGAJI"}
              </span>
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => window.print()}
                  className="px-3 py-1 rounded-lg bg-emerald-600 text-white text-[11px] font-bold flex items-center gap-1 cursor-pointer"
                >
                  <Printer className="w-3.5 h-3.5" />
                  <span>{d.printForm}</span>
                </button>
                <button
                  type="button"
                  onClick={() => setBadgeOfficer(null)}
                  className="p-1 rounded-lg bg-slate-200 text-slate-700 cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            </div>

            {/* Card Header with Official Logo */}
            <div className="bg-gradient-to-r from-emerald-900 via-emerald-800 to-teal-800 text-white p-4 flex items-center gap-3">
              <div className="w-12 h-12 rounded-xl bg-white p-1 shrink-0 shadow flex items-center justify-center overflow-hidden">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={identity.logoUrl || "/images/official-logo-watermark.jpg"}
                  alt={identity.organizationName}
                  className="w-full h-full object-contain"
                />
              </div>
              <div className="flex-1 min-w-0 text-start">
                <div className="text-[10px] font-bold uppercase tracking-wider text-emerald-200 truncate">
                  {identity.organizationName} — {identity.coordinationName}
                </div>
                <div className="text-sm font-black leading-tight">
                  CELLULE DE SÉCURITÉ AGAJI
                </div>
                <div className="mt-1 flex items-center gap-1.5">
                  <span className="px-2 py-0.5 rounded-full bg-white/15 text-[10px] font-mono font-bold">
                    {badgeOfficer.badgeNumber}
                  </span>
                  <span className="px-2 py-0.5 rounded-full bg-emerald-400/20 text-emerald-100 text-[9.5px] font-bold">
                    {statusLabel(badgeOfficer.status)}
                  </span>
                </div>
              </div>
            </div>

            {/* Card Body with Centered Logo Watermark Background */}
            <div className="relative overflow-hidden p-5 space-y-3.5">
              {/* Official Logo Watermark Layer Inside Card */}
              <div
                aria-hidden="true"
                className="pointer-events-none select-none absolute inset-0 flex items-center justify-center z-0"
              >
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={identity.logoUrl || "/images/official-logo-watermark.jpg"}
                  alt=""
                  className="w-60 h-60 object-contain opacity-[0.12]"
                />
              </div>

              <div className="relative z-10 text-center space-y-3">
                <div className="w-24 h-28 mx-auto rounded-2xl overflow-hidden border-2 border-emerald-700 bg-white flex items-center justify-center shadow-md">
                  {badgeOfficer.photoData ? (
                    <img
                      src={badgeOfficer.photoData}
                      alt={badgeOfficer.fullName}
                      className="w-full h-full object-cover"
                    />
                  ) : (
                    <ShieldCheck className="w-10 h-10 text-emerald-700" />
                  )}
                </div>

                <div>
                  <h4 className="text-base font-black text-slate-900">{badgeOfficer.fullName}</h4>
                  <p className="text-xs font-bold text-emerald-700">{badgeOfficer.roleTitle}</p>
                  <p className="text-[11px] text-slate-600 font-semibold mt-0.5">
                    {[badgeOfficer.city, badgeOfficer.village].filter(Boolean).join(" — ")}
                  </p>
                </div>

                {/* Complete Accurate Personal & Service Data Grid */}
                <div className="grid grid-cols-2 gap-2 text-[11px] text-start bg-white/85 backdrop-blur-[1px] p-3 rounded-2xl border border-emerald-700/20 shadow-sm">
                  <div>
                    <span className="text-slate-400 block text-[9px] font-bold">{d.nationalId}</span>
                    <span className="font-mono font-bold text-slate-900">{badgeOfficer.nationalId || "—"}</span>
                  </div>
                  <div>
                    <span className="text-slate-400 block text-[9px] font-bold">{d.bloodGroup}</span>
                    <span className="font-black text-rose-600">{badgeOfficer.bloodGroup || "—"}</span>
                  </div>
                  <div className="col-span-2">
                    <span className="text-slate-400 block text-[9px] font-bold">
                      {d.birthDate} / {d.birthPlace}
                    </span>
                    <span className="font-bold text-slate-800">
                      {[badgeOfficer.birthDate, badgeOfficer.birthPlace].filter(Boolean).join(" — ") || "—"}
                    </span>
                  </div>
                  <div>
                    <span className="text-slate-400 block text-[9px] font-bold">{d.phone}</span>
                    <span className="font-bold text-slate-900">{badgeOfficer.phone || "—"}</span>
                  </div>
                  <div>
                    <span className="text-slate-400 block text-[9px] font-bold">{d.emergencyPhone}</span>
                    <span className="font-bold text-rose-700">{badgeOfficer.emergencyPhone || "—"}</span>
                  </div>
                  <div>
                    <span className="text-slate-400 block text-[9px] font-bold">{d.shift}</span>
                    <span className="font-bold text-slate-900">{shiftLabel(badgeOfficer.shift)}</span>
                  </div>
                  <div>
                    <span className="text-slate-400 block text-[9px] font-bold">{d.joinDate}</span>
                    <span className="font-bold text-slate-900">{badgeOfficer.joinDate || "—"}</span>
                  </div>
                  <div className="col-span-2 pt-1 border-t border-slate-200/80">
                    <span className="text-slate-400 block text-[9px] font-bold">{d.assignedMosque}</span>
                    <span className="font-black text-emerald-800">{badgeOfficer.assignedMosque || "—"}</span>
                  </div>
                </div>

                {/* Official Legal & Stamp Footer */}
                <div className="flex items-center justify-between gap-2 pt-2 border-t border-slate-200 text-[9.5px] text-slate-500">
                  <span className="font-bold truncate">{identity.legalRegistration}</span>
                  {identity.stampUrl && identity.showStampOnPrint && (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img
                      src={identity.stampUrl}
                      alt="Cachet"
                      className="h-9 w-auto object-contain opacity-85 shrink-0"
                    />
                  )}
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* PRINTABLE FULL ROSTER (only when printing full table without modal open) */}
      {!dossierOfficer && !badgeOfficer && (
        <div className="hidden print:block space-y-4">
          <PrintLetterhead
            title={d.title}
            subtitle={d.dossierSubtitle}
            village={isAdmin ? cityVillageFilter === "ALL" ? d.filterAllCities : cityVillageFilter : assignedVillage || ""}
            badge={`${filtered.length} AGAJI`}
            locale={currentLocale}
          />
          <table className="w-full text-[11px] border-collapse border border-slate-300">
            <thead>
              <tr className="bg-slate-100">
                <th className="border border-slate-300 p-1.5 text-start">{d.badgeNumber}</th>
                <th className="border border-slate-300 p-1.5 text-start">{d.fullName}</th>
                <th className="border border-slate-300 p-1.5 text-start">{d.nationalId}</th>
                <th className="border border-slate-300 p-1.5 text-start">{d.bloodGroup}</th>
                <th className="border border-slate-300 p-1.5 text-start">{d.phone}</th>
                <th className="border border-slate-300 p-1.5 text-start">{d.city} / {d.village}</th>
                <th className="border border-slate-300 p-1.5 text-start">{d.shift}</th>
                <th className="border border-slate-300 p-1.5 text-start">{d.status}</th>
              </tr>
            </thead>
            <tbody>
              {filtered.map((o) => (
                <tr key={o.id}>
                  <td className="border border-slate-300 p-1.5 font-mono">{o.badgeNumber}</td>
                  <td className="border border-slate-300 p-1.5 font-bold">{o.fullName}</td>
                  <td className="border border-slate-300 p-1.5 font-mono">{o.nationalId || "—"}</td>
                  <td className="border border-slate-300 p-1.5 font-bold">{o.bloodGroup || "—"}</td>
                  <td className="border border-slate-300 p-1.5">{o.phone || "—"}</td>
                  <td className="border border-slate-300 p-1.5">{[o.city, o.village].filter(Boolean).join(" — ")}</td>
                  <td className="border border-slate-300 p-1.5">{shiftLabel(o.shift)}</td>
                  <td className="border border-slate-300 p-1.5">{statusLabel(o.status)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
