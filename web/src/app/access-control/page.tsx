"use client";

import React, { useState, useEffect, useCallback } from "react";
import Link from "next/link";
import {
  KeyRound,
  ShieldCheck,
  UserPlus,
  Search,
  Trash2,
  Save,
  Lock,
  CheckCircle2,
  X,
  RefreshCw,
  MapPin,
  Plus,
  Settings,
} from "lucide-react";
import { useLocale } from "@/lib/locale-context";
import { Locale } from "@/lib/i18n";
import {
  IdentityDirectoryItem,
  IdentityScopeType,
  HQ_IDENTITY_KEY,
  buildVillageDefaultSettings,
  listIdentityDirectoryItems,
  syncIdentitiesFromServer,
  saveIdentityToServer,
} from "@/lib/identity-settings";
import { MARADI_LOCALITES } from "@/lib/maradi-localities";

interface AccessUser {
  id: string;
  email: string;
  fullName: string;
  role: string;
  village: string;
  createdAt: string;
  lastSignInAt: string | null;
}

const ROLES = [
  { value: "ADMIN", color: "bg-rose-500/15 text-rose-400 border-rose-500/30" },
  { value: "IMAM", color: "bg-emerald-500/15 text-emerald-400 border-emerald-500/30" },
  { value: "SCHOLAR", color: "bg-amber-500/15 text-amber-400 border-amber-500/30" },
  { value: "ACCOUNTANT", color: "bg-cyan-500/15 text-cyan-400 border-cyan-500/30" },
  { value: "INSPECTOR", color: "bg-blue-500/15 text-blue-400 border-blue-500/30" },
  { value: "VIEWER", color: "bg-slate-800 text-slate-300 border-slate-700" },
];

const ACCESS_DICT: Record<
  Locale,
  {
    title: string;
    subtitle: string;
    badge: string;
    addUserBtn: string;
    refreshBtn: string;
    searchPlaceholder: string;
    colUser: string;
    colRole: string;
    colVillage: string;
    colActions: string;
    saveBtn: string;
    savedMsg: string;
    restrictedTitle: string;
    restrictedDesc: string;
    loginBtn: string;
    matrixTitle: string;
    modalTitle: string;
    emailLabel: string;
    passwordLabel: string;
    nameLabel: string;
    roleLabel: string;
    villageLabel: string;
    createBtn: string;
    cancelBtn: string;
  }
> = {
  ar: {
    title: "مركز التحكم بالصلاحيات والوصول (RBAC)",
    subtitle: "إدارة حسابات الأئمة، المفتين، أمناء الصندوق، وممثلي القرى وصلاحياتهم في المنصة",
    badge: "حوكمة وأمن الوصول",
    addUserBtn: "إضافة مستخدم جديد",
    refreshBtn: "تحديث القائمة",
    searchPlaceholder: "ابحث بالبريد، الاسم، أو القرية...",
    colUser: "المستخدم",
    colRole: "الدور / الصلاحية",
    colVillage: "القرية / الشعبة المسندة",
    colActions: "إجراءات",
    saveBtn: "حفظ",
    savedMsg: "تم تحديث صلاحيات المستخدم بنجاح",
    restrictedTitle: "صلاحية المشرف العام (ADMIN) مطلوبة",
    restrictedDesc: "هذا المركز مخصص حصرياً للمشرفين لإدارة أدوار الحسابات وعزل بيانات القرى.",
    loginBtn: "تسجيل الدخول بحساب ADMIN",
    matrixTitle: "مصفوفة الصلاحيات حسب الدور الوظيفي",
    modalTitle: "إنشاء حساب مستخدم بصلاحية محددة",
    emailLabel: "البريد الإلكتروني",
    passwordLabel: "كلمة المرور",
    nameLabel: "الاسم الكامل",
    roleLabel: "الدور الوظيفي",
    villageLabel: "القرية / الشعبة",
    createBtn: "إنشاء وتفعيل الحساب",
    cancelBtn: "إلغاء",
  },
  fr: {
    title: "Centre de Contrôle des Accès & Privilèges (RBAC)",
    subtitle: "Gestion des comptes imams, oulémas, trésoriers, représentants de villages et permissions",
    badge: "Gouvernance & Sécurité",
    addUserBtn: "Nouvel utilisateur",
    refreshBtn: "Actualiser",
    searchPlaceholder: "Rechercher par e-mail, nom ou village...",
    colUser: "Utilisateur",
    colRole: "Rôle / Privilège",
    colVillage: "Village / Section assignée",
    colActions: "Actions",
    saveBtn: "Enregistrer",
    savedMsg: "Privilèges mis à jour avec succès",
    restrictedTitle: "Accès réservé à l'Administrateur (ADMIN)",
    restrictedDesc: "Ce centre est réservé aux administrateurs pour gérer les rôles et l'isolation des villages.",
    loginBtn: "Se connecter en ADMIN",
    matrixTitle: "Matrice des permissions par rôle",
    modalTitle: "Créer un compte avec rôle attribué",
    emailLabel: "Adresse e-mail",
    passwordLabel: "Mot de passe",
    nameLabel: "Nom complet",
    roleLabel: "Rôle fonctionnel",
    villageLabel: "Village / Section",
    createBtn: "Créer et activer",
    cancelBtn: "Annuler",
  },
  ha: {
    title: "Cibiyar Kula da Izini da Masu Amfani (RBAC)",
    subtitle: "Gudanar da asusun limamai, malamai, ma'ajin kudi, da wakilan kauyuka",
    badge: "Tsaro da Izini",
    addUserBtn: "Kara sabon mai amfani",
    refreshBtn: "Sabunta",
    searchPlaceholder: "Nemo da imel, suna ko kauye...",
    colUser: "Mai amfani",
    colRole: "Matsayi / Izini",
    colVillage: "Kauye / Sashe",
    colActions: "Ayyuka",
    saveBtn: "Ajiye",
    savedMsg: "An sabunta izinin mai amfani cikin nasara",
    restrictedTitle: "Ana bukatar izinin ADMIN",
    restrictedDesc: "Wannan sashe na musamman ne ga masu kula (ADMIN) don saita izinin kauyuka.",
    loginBtn: "Shiga da asusun ADMIN",
    matrixTitle: "Jadawalin Izini bisa Matsayi",
    modalTitle: "Bude sabon asusu tare da izini",
    emailLabel: "Adireshin Imel",
    passwordLabel: "Kalmar Sirri",
    nameLabel: "Cikakken Suna",
    roleLabel: "Matsayi",
    villageLabel: "Kauye / Sashe",
    createBtn: "Bude Asusu",
    cancelBtn: "Fasa",
  },
};

export default function AccessControlPage() {
  const { currentLocale, isRtl } = useLocale();
  const dict = ACCESS_DICT[currentLocale];

  const [users, setUsers] = useState<AccessUser[]>([]);
  const [loading, setLoading] = useState(true);
  const [accessDenied, setAccessDenied] = useState(false);
  const [denyStatus, setDenyStatus] = useState<401 | 403 | null>(null);
  const [apiError, setApiError] = useState<string | null>(null);
  const [searchQuery, setSearchQuery] = useState("");
  const [toast, setToast] = useState<string | null>(null);

  const [isModalOpen, setIsModalOpen] = useState(false);
  const [newEmail, setNewEmail] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [newName, setNewName] = useState("");
  const [newRole, setNewRole] = useState("IMAM");
  const [newVillage, setNewVillage] = useState("");

  // Identité par Village / Section directory (Siège, Ville, Village)
  const [identities, setIdentities] = useState<IdentityDirectoryItem[]>([]);
  const [identityFilterScope, setIdentityFilterScope] = useState<"ALL" | IdentityScopeType>("ALL");
  const [identitySearch, setIdentitySearch] = useState("");
  const [isIdentityModalOpen, setIsIdentityModalOpen] = useState(false);
  const [identName, setIdentName] = useState("");
  const [identScope, setIdentScope] = useState<IdentityScopeType>("SIEGE");
  const [identCity, setIdentCity] = useState("Maradi");
  const [savingIdentity, setSavingIdentity] = useState(false);

  const loadUsers = useCallback(async () => {
    setLoading(true);
    setApiError(null);
    try {
      const [usersRes] = await Promise.all([
        fetch("/api/admin/users"),
        syncIdentitiesFromServer(),
      ]);
      setIdentities(listIdentityDirectoryItems());
      if (usersRes.status === 401 || usersRes.status === 403) {
        setAccessDenied(true);
        setDenyStatus(usersRes.status);
        setUsers([]);
        return;
      }
      if (usersRes.ok) {
        const data = await usersRes.json();
        setAccessDenied(false);
        setDenyStatus(null);
        setUsers(data.users || []);
      } else {
        const errData = await usersRes.json().catch(() => null);
        setApiError(errData?.error || `HTTP ${usersRes.status}`);
      }
    } finally {
      setLoading(false);
    }
  }, []);

  const handleScopeChange = (nextScope: IdentityScopeType) => {
    setIdentScope(nextScope);
    const trimmed = identName.trim();
    if (!trimmed) return;
    const stripped = trimmed.replace(/\s+si[èe]ge$/i, "").trim();
    if (nextScope === "SIEGE") {
      setIdentName(`${stripped} Siège`);
    } else if (trimmed.toLowerCase().endsWith("siège") || trimmed.toLowerCase().endsWith("siege")) {
      setIdentName(stripped);
    }
  };

  const handleSmartPickLocality = (loc: string) => {
    setIdentCity(loc);
    if (identScope === "SIEGE") {
      setIdentName(`${loc} Siège`);
    } else if (identScope === "CITY") {
      setIdentName(loc);
    } else {
      setIdentName((prev) => (prev.trim() ? prev : loc));
    }
  };

  const handleSmartNameInput = (val: string) => {
    setIdentName(val);
    const low = val.toLowerCase().trim();
    const matchedLoc = MARADI_LOCALITES.find(
      (l) => low === l.toLowerCase() || low.startsWith(`${l.toLowerCase()} `)
    );
    if (matchedLoc) {
      setIdentCity(matchedLoc);
    }
    if (low.endsWith("siège") || low.endsWith("siege")) {
      setIdentScope("SIEGE");
    }
  };

  const normalizedIdentPreviewName = (() => {
    const clean = identName.trim();
    if (!clean) return "";
    if (identScope === "SIEGE" && !/si[èe]ge/i.test(clean)) {
      return `${clean} Siège`;
    }
    return clean;
  })();

  const isDuplicateIdentity =
    normalizedIdentPreviewName.length > 0 &&
    identities.some(
      (i) =>
        i.villageName.toLowerCase() === normalizedIdentPreviewName.toLowerCase() ||
        i.villageKey.toLowerCase() === normalizedIdentPreviewName.toLowerCase()
    );

  const handleCreateIdentity = async (e: React.FormEvent) => {
    e.preventDefault();
    const clean = normalizedIdentPreviewName;
    if (!clean) return;
    setSavingIdentity(true);
    const settings = buildVillageDefaultSettings(
      clean,
      identScope,
      identCity.trim() || "Maradi"
    );
    await saveIdentityToServer(settings, clean);
    setIdentities(listIdentityDirectoryItems());
    setSavingIdentity(false);
    setIdentName("");
    setIdentScope("SIEGE");
    setIdentCity("Maradi");
    setIsIdentityModalOpen(false);
    setToast(
      currentLocale === "ar"
        ? `تم إنشاء هوية "${clean}" وربطها بقائمة الصلاحيات بنجاح`
        : `Identité « ${clean} » créée et disponible dans les permissions`
    );
    setTimeout(() => setToast(null), 3000);
  };

  useEffect(() => {
    queueMicrotask(() => {
      void loadUsers();
    });
  }, [loadUsers]);

  const handleUpdateUser = async (user: AccessUser) => {
    const res = await fetch("/api/admin/users", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        userId: user.id,
        role: user.role,
        village: user.village,
        fullName: user.fullName,
      }),
    });
    if (res.ok) {
      setToast(dict.savedMsg);
      setTimeout(() => setToast(null), 2500);
    }
  };

  const handleCreateUser = async (e: React.FormEvent) => {
    e.preventDefault();
    const res = await fetch("/api/admin/users", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        email: newEmail,
        password: newPassword,
        fullName: newName,
        role: newRole,
        village: newVillage,
      }),
    });
    if (res.ok) {
      setIsModalOpen(false);
      setNewEmail("");
      setNewPassword("");
      setNewName("");
      setNewVillage("");
      await loadUsers();
      setToast(dict.savedMsg);
      setTimeout(() => setToast(null), 2500);
    }
  };

  const handleDeleteUser = async (id: string) => {
    const res = await fetch(`/api/admin/users?id=${encodeURIComponent(id)}`, {
      method: "DELETE",
    });
    if (res.ok) {
      await loadUsers();
    }
  };

  const filteredUsers = users.filter((u) => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return true;
    return (
      u.email.toLowerCase().includes(q) ||
      u.fullName.toLowerCase().includes(q) ||
      u.village.toLowerCase().includes(q) ||
      u.role.toLowerCase().includes(q)
    );
  });

  return (
    <div
      className={`min-h-screen bg-slate-950 text-slate-100 p-4 sm:p-8 ${
        isRtl ? "rtl font-sans" : "ltr"
      }`}
      dir={isRtl ? "rtl" : "ltr"}
    >
      <div className="max-w-7xl mx-auto space-y-6">
        {/* Header */}
        <div className="bg-slate-900/80 border border-slate-800 rounded-3xl p-6 shadow-xl flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div className="flex items-start gap-4">
            <div className="w-14 h-14 rounded-2xl bg-gradient-to-tr from-rose-500 to-amber-500 flex items-center justify-center shrink-0 shadow-lg">
              <KeyRound className="w-7 h-7 text-slate-950 stroke-[2.4]" />
            </div>
            <div>
              <div className="inline-flex items-center gap-2 px-2.5 py-0.5 rounded-full bg-rose-500/10 border border-rose-500/30 text-rose-400 text-[11px] font-bold mb-1">
                <ShieldCheck className="w-3.5 h-3.5" /> {dict.badge}
              </div>
              <h1 className="text-xl sm:text-2xl font-black text-white">{dict.title}</h1>
              <p className="text-xs text-slate-400 mt-0.5">{dict.subtitle}</p>
            </div>
          </div>

          {!accessDenied && (
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => setIsModalOpen(true)}
                className="px-4 py-2.5 bg-emerald-600 hover:bg-emerald-500 text-white font-bold text-xs rounded-xl transition flex items-center gap-1.5 cursor-pointer"
              >
                <UserPlus className="w-4 h-4" />
                <span>{dict.addUserBtn}</span>
              </button>
              <button
                type="button"
                onClick={() => void loadUsers()}
                className="px-4 py-2.5 bg-slate-800 hover:bg-slate-700 text-slate-200 font-bold text-xs rounded-xl border border-slate-700 transition flex items-center gap-1.5 cursor-pointer"
              >
                <RefreshCw className={`w-4 h-4 ${loading ? "animate-spin" : ""}`} />
                <span>{dict.refreshBtn}</span>
              </button>
            </div>
          )}
        </div>

        {toast && (
          <div className="p-3.5 bg-emerald-500/10 border border-emerald-500/30 rounded-2xl text-emerald-400 text-xs font-bold flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4" />
            <span>{toast}</span>
          </div>
        )}

        {apiError && (
          <div className="p-3.5 bg-rose-500/10 border border-rose-500/30 rounded-2xl text-rose-300 text-xs font-bold">
            {apiError}
          </div>
        )}

        {/* Access Denied / Login Prompt */}
        {accessDenied ? (
          <div className="bg-slate-900/70 border border-rose-500/30 rounded-3xl p-8 text-center space-y-4">
            <div className="w-14 h-14 mx-auto rounded-2xl bg-rose-500/10 border border-rose-500/30 flex items-center justify-center text-rose-400">
              <Lock className="w-7 h-7" />
            </div>
            <h2 className="text-lg font-black text-white">{dict.restrictedTitle}</h2>
            <p className="text-xs text-slate-400 max-w-md mx-auto">
              {denyStatus === 403
                ? currentLocale === "ar"
                  ? "أنت مسجّل الدخول حالياً، لكن حسابك لا يملك دور ADMIN في app_metadata داخل Supabase."
                  : currentLocale === "ha"
                    ? "Ka shiga ciki, amma asusunka ba shi da matsayin ADMIN a Supabase (app_metadata)."
                    : "Vous êtes connecté, mais votre compte n'a pas le rôle ADMIN dans app_metadata (Supabase)."
                : dict.restrictedDesc}
            </p>
            <Link
              href="/login"
              className="inline-block px-5 py-2.5 bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold rounded-xl"
            >
              {dict.loginBtn}
            </Link>
          </div>
        ) : (
          <>
            {/* Role Permissions Matrix */}
            <div className="bg-slate-900/60 border border-slate-800 rounded-2xl p-5 space-y-3">
              <h2 className="text-xs font-black text-slate-300 uppercase tracking-wider">
                {dict.matrixTitle}
              </h2>
              <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-2.5 text-[11px]">
                {ROLES.map((r) => (
                  <div
                    key={r.value}
                    className={`p-3 rounded-xl border font-bold space-y-1 ${r.color}`}
                  >
                    <div>{r.value}</div>
                    <div className="text-[10px] opacity-80 font-normal">
                      {r.value === "ADMIN"
                        ? "Full Access + All Villages"
                        : r.value === "IMAM"
                        ? "Mosques, Nikah, Quran, Own Village"
                        : r.value === "SCHOLAR"
                        ? "Fatwa, Quran, Magazine"
                        : r.value === "ACCOUNTANT"
                        ? "Zakat & Donations"
                        : r.value === "INSPECTOR"
                        ? "Field Mosques & Own Village"
                        : "Read-Only"}
                    </div>
                  </div>
                ))}
              </div>
            </div>

            {/* Identité par Village / Section Directory Card */}
            <div className="bg-slate-900/70 border border-emerald-500/25 rounded-2xl p-5 space-y-3">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                <div>
                  <h2 className="text-xs font-black text-emerald-300 uppercase tracking-wider flex items-center gap-1.5">
                    <MapPin className="w-4 h-4" />
                    <span>
                      {currentLocale === "ar"
                        ? "القائمة المعتمدة: Identité par Village / Section (المقر / المدينة / القرية)"
                        : currentLocale === "ha"
                          ? "Jerin Shaidar Hedikwata / Gari / Ƙauye (Identité par Village)"
                          : "Répertoire officiel : Identité par Village / Section (Siège / Ville / Village)"}
                    </span>
                  </h2>
                  <p className="text-[11px] text-slate-400 mt-0.5">
                    {currentLocale === "ar"
                      ? "تُعتمد هذه القائمة في صلاحيات المستخدمين لربط كل حساب بمقره أو مدينته أو قريته وهويته الرسمية."
                      : "Cette liste est utilisée pour attribuer à chaque utilisateur son Siège, sa Ville ou son Village et son identité officielle."}
                  </p>
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  <button
                    type="button"
                    onClick={() => setIsIdentityModalOpen(true)}
                    className="px-3.5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold flex items-center gap-1.5 cursor-pointer"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    <span>
                      {currentLocale === "ar"
                        ? "إنشاء هوية مقر / مدينة / قرية"
                        : currentLocale === "ha"
                          ? "Ƙirƙiri Shaidar Wuri"
                          : "Créer Siège / Ville / Village"}
                    </span>
                  </button>
                  <Link
                    href="/settings"
                    className="px-3 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 border border-slate-700 text-xs font-bold flex items-center gap-1.5"
                  >
                    <Settings className="w-3.5 h-3.5" />
                    <span>
                      {currentLocale === "ar" ? "تخصيص الشعارات" : "Paramètres"}
                    </span>
                  </Link>
                </div>
              </div>

              <div className="flex flex-col sm:flex-row sm:items-center gap-2 pt-1">
                <div className="flex flex-wrap gap-1.5">
                  {(
                    [
                      { id: "ALL", label: currentLocale === "ar" ? `الكل (${identities.length})` : `Tous (${identities.length})` },
                      { id: "SIEGE", label: `Siège (${identities.filter((i) => i.scopeType === "SIEGE").length})` },
                      { id: "CITY", label: `Ville (${identities.filter((i) => i.scopeType === "CITY").length})` },
                      { id: "VILLAGE", label: `Village (${identities.filter((i) => i.scopeType === "VILLAGE").length})` },
                    ] as const
                  ).map((tab) => (
                    <button
                      key={tab.id}
                      type="button"
                      onClick={() => setIdentityFilterScope(tab.id)}
                      className={`px-2.5 py-1 rounded-lg text-[11px] font-bold transition cursor-pointer ${
                        identityFilterScope === tab.id
                          ? "bg-emerald-600 text-white"
                          : "bg-slate-950 text-slate-400 border border-slate-800 hover:text-white"
                      }`}
                    >
                      {tab.label}
                    </button>
                  ))}
                </div>
                <input
                  type="text"
                  value={identitySearch}
                  onChange={(e) => setIdentitySearch(e.target.value)}
                  placeholder={currentLocale === "ar" ? "تصفية المقرات والقرى..." : "Filtrer..."}
                  className="sm:ms-auto w-full sm:w-52 bg-slate-950 border border-slate-800 rounded-lg px-2.5 py-1 text-[11px] text-white focus:outline-none focus:border-emerald-500"
                />
              </div>

              <div className="flex flex-wrap gap-2 max-h-44 overflow-y-auto pr-1">
                {identities
                  .filter((item) => {
                    if (identityFilterScope !== "ALL" && item.scopeType !== identityFilterScope) {
                      return false;
                    }
                    const iq = identitySearch.trim().toLowerCase();
                    if (!iq) return true;
                    return (
                      item.villageName.toLowerCase().includes(iq) ||
                      item.city.toLowerCase().includes(iq)
                    );
                  })
                  .map((item) => {
                  const val =
                    item.villageKey === HQ_IDENTITY_KEY
                      ? item.villageName
                      : item.villageKey;
                  const count = users.filter(
                    (u) =>
                      u.village.trim().toLowerCase() === val.toLowerCase() ||
                      (item.villageKey === HQ_IDENTITY_KEY &&
                        u.village.trim().toLowerCase().includes("maradi"))
                  ).length;
                  const scopeLabel =
                    item.scopeType === "SIEGE"
                      ? "Siège"
                      : item.scopeType === "CITY"
                        ? "Ville"
                        : "Village";
                  return (
                    <div
                      key={item.villageKey}
                      className="inline-flex items-center gap-2 px-3 py-1.5 rounded-xl bg-slate-950 border border-slate-800 text-xs"
                    >
                      <span className="px-1.5 py-0.5 rounded-md bg-emerald-500/15 text-emerald-300 text-[10px] font-extrabold">
                        {scopeLabel}
                      </span>
                      <span className="font-bold text-white">{item.villageName}</span>
                      <span className="text-[10px] text-slate-400">({count})</span>
                    </div>
                  );
                })}
              </div>
            </div>

            {/* Users Table */}
            <div className="bg-slate-900/70 border border-slate-800 rounded-3xl overflow-hidden shadow-xl">
              <div className="p-5 border-b border-slate-800 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <span className="text-sm font-black text-white">
                  {users.length} Users
                </span>
                <div className="relative w-full sm:w-80">
                  <Search className="w-4 h-4 text-slate-500 absolute start-3.5 top-2.5" />
                  <input
                    type="text"
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    placeholder={dict.searchPlaceholder}
                    className="w-full bg-slate-950 border border-slate-800 rounded-xl ps-10 pe-4 py-2 text-xs text-white focus:outline-none focus:border-emerald-500"
                  />
                </div>
              </div>

              <div className="overflow-x-auto">
                <table className="w-full text-xs">
                  <thead>
                    <tr className="bg-slate-950/70 text-slate-400 border-b border-slate-800">
                      <th className="py-3 px-4 text-start">{dict.colUser}</th>
                      <th className="py-3 px-4 text-start">{dict.colRole}</th>
                      <th className="py-3 px-4 text-start">{dict.colVillage}</th>
                      <th className="py-3 px-4 text-end">{dict.colActions}</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-800/70">
                    {filteredUsers.map((u) => (
                      <tr key={u.id} className="hover:bg-slate-800/30">
                        <td className="py-3 px-4">
                          <div className="font-bold text-white">{u.fullName || "—"}</div>
                          <div className="text-[11px] text-slate-400 font-mono">{u.email}</div>
                        </td>
                        <td className="py-3 px-4">
                          <select
                            value={u.role}
                            onChange={(e) =>
                              setUsers(
                                users.map((x) =>
                                  x.id === u.id ? { ...x, role: e.target.value } : x
                                )
                              )
                            }
                            className="bg-slate-950 border border-slate-800 rounded-lg px-2.5 py-1.5 text-white font-bold"
                          >
                            {ROLES.map((r) => (
                              <option key={r.value} value={r.value}>
                                {r.value}
                              </option>
                            ))}
                          </select>
                        </td>
                        <td className="py-3 px-4">
                          <select
                            value={u.village}
                            onChange={(e) =>
                              setUsers(
                                users.map((x) =>
                                  x.id === u.id ? { ...x, village: e.target.value } : x
                                )
                              )
                            }
                            className="w-full max-w-xs bg-slate-950 border border-slate-800 rounded-lg px-2.5 py-1.5 text-white font-semibold"
                          >
                            <option value="">
                              {currentLocale === "ar"
                                ? "— جميع المناطق (ADMIN / عام) —"
                                : "— Toutes zones (Global / ADMIN) —"}
                            </option>
                            {identities.map((item) => {
                              const val =
                                item.villageKey === HQ_IDENTITY_KEY
                                  ? item.villageName
                                  : item.villageKey;
                              const tag =
                                item.scopeType === "SIEGE"
                                  ? "[Siège]"
                                  : item.scopeType === "CITY"
                                    ? "[Ville]"
                                    : "[Village]";
                              return (
                                <option key={item.villageKey} value={val}>
                                  {tag} {item.villageName}
                                </option>
                              );
                            })}
                            {u.village.trim() &&
                              !identities.some((item) => {
                                const val =
                                  item.villageKey === HQ_IDENTITY_KEY
                                    ? item.villageName
                                    : item.villageKey;
                                return val.toLowerCase() === u.village.trim().toLowerCase();
                              }) && (
                                <option value={u.village}>{u.village}</option>
                              )}
                          </select>
                        </td>
                        <td className="py-3 px-4 text-end">
                          <div className="inline-flex items-center gap-1.5">
                            <button
                              type="button"
                              onClick={() => void handleUpdateUser(u)}
                              className="px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white font-bold flex items-center gap-1 cursor-pointer"
                            >
                              <Save className="w-3.5 h-3.5" />
                              <span>{dict.saveBtn}</span>
                            </button>
                            <button
                              type="button"
                              onClick={() => void handleDeleteUser(u.id)}
                              className="p-1.5 rounded-lg bg-slate-800 hover:bg-rose-950/60 text-rose-400 cursor-pointer"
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
          </>
        )}
      </div>

      {/* Create User Modal */}
      {isModalOpen && (
        <div className="fixed inset-0 z-50 bg-slate-950/80 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-slate-900 border border-slate-800 rounded-3xl max-w-md w-full p-6 space-y-4 shadow-2xl">
            <div className="flex items-center justify-between border-b border-slate-800 pb-3">
              <h3 className="font-black text-base text-white">{dict.modalTitle}</h3>
              <button
                type="button"
                onClick={() => setIsModalOpen(false)}
                className="p-1.5 text-slate-400 hover:text-white cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <form onSubmit={handleCreateUser} className="space-y-3 text-xs">
              <div>
                <label className="block text-slate-400 font-bold mb-1">{dict.nameLabel}</label>
                <input
                  type="text"
                  required
                  value={newName}
                  onChange={(e) => setNewName(e.target.value)}
                  className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-white"
                />
              </div>
              <div>
                <label className="block text-slate-400 font-bold mb-1">{dict.emailLabel}</label>
                <input
                  type="email"
                  required
                  value={newEmail}
                  onChange={(e) => setNewEmail(e.target.value)}
                  className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-white"
                />
              </div>
              <div>
                <label className="block text-slate-400 font-bold mb-1">{dict.passwordLabel}</label>
                <input
                  type="password"
                  required
                  minLength={6}
                  value={newPassword}
                  onChange={(e) => setNewPassword(e.target.value)}
                  className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-white"
                />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-slate-400 font-bold mb-1">{dict.roleLabel}</label>
                  <select
                    value={newRole}
                    onChange={(e) => setNewRole(e.target.value)}
                    className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-white"
                  >
                    {ROLES.map((r) => (
                      <option key={r.value} value={r.value}>
                        {r.value}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-slate-400 font-bold mb-1">{dict.villageLabel}</label>
                  <select
                    value={newVillage}
                    onChange={(e) => setNewVillage(e.target.value)}
                    className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-white"
                  >
                    <option value="">
                      {currentLocale === "ar" ? "— جميع المناطق —" : "— Global —"}
                    </option>
                    {identities.map((item) => {
                      const val =
                        item.villageKey === HQ_IDENTITY_KEY
                          ? item.villageName
                          : item.villageKey;
                      const tag =
                        item.scopeType === "SIEGE"
                          ? "[Siège]"
                          : item.scopeType === "CITY"
                            ? "[Ville]"
                            : "[Village]";
                      return (
                        <option key={item.villageKey} value={val}>
                          {tag} {item.villageName}
                        </option>
                      );
                    })}
                  </select>
                </div>
              </div>
              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setIsModalOpen(false)}
                  className="px-4 py-2 rounded-xl bg-slate-800 text-slate-300 font-bold cursor-pointer"
                >
                  {dict.cancelBtn}
                </button>
                <button
                  type="submit"
                  className="px-5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white font-bold cursor-pointer"
                >
                  {dict.createBtn}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Create Identité par Village / Section Modal */}
      {isIdentityModalOpen && (
        <div className="fixed inset-0 z-50 bg-slate-950/80 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-slate-900 border border-emerald-500/30 rounded-3xl max-w-md w-full p-6 space-y-4 shadow-2xl">
            <div className="flex items-center justify-between border-b border-slate-800 pb-3">
              <h3 className="font-black text-base text-white flex items-center gap-2">
                <MapPin className="w-4 h-4 text-emerald-400" />
                <span>
                  {currentLocale === "ar"
                    ? "إنشاء هوية مقر / مدينة / قرية جديدة"
                    : currentLocale === "ha"
                      ? "Ƙirƙiri Shaidar Hedikwata / Gari / Ƙauye"
                      : "Nouvelle Identité (Siège / Ville / Village)"}
                </span>
              </h3>
              <button
                type="button"
                onClick={() => setIsIdentityModalOpen(false)}
                className="p-1.5 text-slate-400 hover:text-white cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <form onSubmit={handleCreateIdentity} className="space-y-3.5 text-xs">
              {/* Smart Scope Type Segmented Switcher */}
              <div>
                <label className="block text-slate-400 font-bold mb-1.5">
                  {currentLocale === "ar"
                    ? "نوع النطاق"
                    : currentLocale === "ha"
                      ? "Nau'in Wuri"
                      : "Type d'entité"}
                </label>
                <div className="grid grid-cols-3 gap-2">
                  {(
                    [
                      {
                        id: "SIEGE",
                        label: currentLocale === "ar" ? "مقر (Siège)" : "Siège",
                      },
                      {
                        id: "CITY",
                        label: currentLocale === "ar" ? "مدينة (Ville)" : "Ville",
                      },
                      {
                        id: "VILLAGE",
                        label: currentLocale === "ar" ? "قرية (Village)" : "Village",
                      },
                    ] as const
                  ).map((opt) => {
                    const active = identScope === opt.id;
                    return (
                      <button
                        key={opt.id}
                        type="button"
                        onClick={() => handleScopeChange(opt.id)}
                        className={`py-2 px-2.5 rounded-xl border font-bold text-center transition cursor-pointer ${
                          active
                            ? "bg-emerald-600 text-white border-emerald-400 shadow"
                            : "bg-slate-950 text-slate-300 border-slate-800 hover:border-slate-600"
                        }`}
                      >
                        {opt.label}
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Quick Locality Autocomplete Chips */}
              <div>
                <label className="block text-slate-400 font-bold mb-1.5">
                  {currentLocale === "ar"
                    ? "اختيار سريع من مقاطعات مرادي (LOCALITE):"
                    : "Sélection rapide (Localités Maradi) :"}
                </label>
                <div className="flex flex-wrap gap-1.5 max-h-24 overflow-y-auto p-2 rounded-xl bg-slate-950/70 border border-slate-800">
                  {MARADI_LOCALITES.filter((loc) => {
                    const q = identName.replace(/\s+si[èe]ge$/i, "").trim().toLowerCase();
                    return !q || loc.toLowerCase().includes(q);
                  }).map((loc) => (
                    <button
                      key={loc}
                      type="button"
                      onClick={() => handleSmartPickLocality(loc)}
                      className="px-2 py-0.5 rounded-lg bg-slate-900 hover:bg-emerald-600/25 border border-slate-700 hover:border-emerald-500/50 text-[11px] text-slate-200 font-semibold cursor-pointer transition"
                    >
                      {loc}
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <label className="block text-slate-400 font-bold mb-1">
                  {currentLocale === "ar"
                    ? "الاسم الرسمي (Siège / Ville / Village) *"
                    : "Nom officiel *"}
                </label>
                <input
                  type="text"
                  required
                  value={identName}
                  onChange={(e) => handleSmartNameInput(e.target.value)}
                  placeholder={
                    identScope === "SIEGE"
                      ? "Ex: Tessaoua Siège..."
                      : identScope === "CITY"
                        ? "Ex: Tessaoua..."
                        : "Ex: Village Dan Issa..."
                  }
                  className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-white focus:outline-none focus:border-emerald-500"
                />
              </div>

              <div>
                <label className="block text-slate-400 font-bold mb-1">
                  {currentLocale === "ar" ? "المدينة / المقاطعة التابعة لها" : "Ville / Département"}
                </label>
                <input
                  type="text"
                  list="maradi-localites-datalist"
                  value={identCity}
                  onChange={(e) => setIdentCity(e.target.value)}
                  placeholder="Maradi"
                  className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-white focus:outline-none focus:border-emerald-500"
                />
                <datalist id="maradi-localites-datalist">
                  {MARADI_LOCALITES.map((loc) => (
                    <option key={loc} value={loc} />
                  ))}
                </datalist>
              </div>

              {/* Live Smart Preview & Duplicate Check */}
              {normalizedIdentPreviewName && (
                <div
                  className={`p-2.5 rounded-xl border text-[11px] flex items-center justify-between gap-2 ${
                    isDuplicateIdentity
                      ? "bg-amber-500/10 border-amber-500/35 text-amber-300"
                      : "bg-emerald-500/10 border-emerald-500/30 text-emerald-300"
                  }`}
                >
                  <div className="flex items-center gap-2 min-w-0">
                    <span className="px-1.5 py-0.5 rounded bg-black/30 font-extrabold shrink-0">
                      {identScope === "SIEGE" ? "Siège" : identScope === "CITY" ? "Ville" : "Village"}
                    </span>
                    <span className="font-bold truncate">{normalizedIdentPreviewName}</span>
                    <span className="opacity-75 shrink-0">• {identCity || "Maradi"}</span>
                  </div>
                  {isDuplicateIdentity && (
                    <span className="text-[10px] font-extrabold shrink-0">
                      {currentLocale === "ar" ? "موجود مسبقاً (سيُحدّث)" : "Déjà existant"}
                    </span>
                  )}
                </div>
              )}

              <div className="flex justify-end gap-2 pt-1">
                <button
                  type="button"
                  onClick={() => setIsIdentityModalOpen(false)}
                  className="px-4 py-2 rounded-xl bg-slate-800 text-slate-300 font-bold cursor-pointer"
                >
                  {dict.cancelBtn}
                </button>
                <button
                  type="submit"
                  disabled={savingIdentity}
                  className="px-5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white font-bold cursor-pointer disabled:opacity-50"
                >
                  {savingIdentity ? "..." : currentLocale === "ar" ? "حفظ واعتماد" : "Enregistrer"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
