"use client";

import React, { useState, useEffect, useCallback } from "react";
import Link from "next/link";
import {
  HeartHandshake,
  ShieldCheck,
  QrCode,
  User,
  Coins,
  Calendar,
  Sparkles,
  Building2,
  Phone,
  RefreshCw,
  Plus,
  FileCheck2,
  Download,
} from "lucide-react";
import { useLocale } from "@/lib/locale-context";
import { MARRIAGE_DICT } from "@/lib/module-i18n";
import { useIdentitySettings } from "@/lib/identity-settings";
import {
  PrintLetterhead,
  PrintOrientationControls,
} from "@/components/PrintLetterhead";

interface MarriageContractRecord {
  id: string;
  contract_number: string;
  verification_token: string;
  groom_full_name: string;
  groom_national_id?: string | null;
  groom_birth_date?: string | null;
  groom_phone?: string | null;
  bride_full_name: string;
  bride_national_id?: string | null;
  bride_birth_date?: string | null;
  guardian_name: string;
  guardian_relation?: string | null;
  witness1_name: string;
  witness2_name: string;
  dowry_amount: number | string;
  dowry_status?: string | null;
  dowry_notes?: string | null;
  contract_date: string;
  status?: string | null;
  mosques?: { name: string; city?: string | null } | null;
  mosque_staff?: { full_name: string; role?: string | null } | null;
}

export default function MarriageModule() {
  const { currentLocale, t, isRtl } = useLocale();
  const dict = MARRIAGE_DICT[currentLocale];
  const identity = useIdentitySettings();

  const [contracts, setContracts] = useState<MarriageContractRecord[]>([]);
  const [selectedId, setSelectedId] = useState<string>("");
  const [loading, setLoading] = useState(true);
  const [printOrientation, setPrintOrientation] = useState<
    "portrait" | "landscape"
  >("portrait");

  const fetchContracts = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch("/api/marriage");
      if (res.ok) {
        const data = await res.json();
        const list: MarriageContractRecord[] = Array.isArray(data?.contracts)
          ? data.contracts
          : [];
        setContracts(list);
        if (list.length > 0) {
          const params = new URLSearchParams(window.location.search);
          const requestedId = params.get("id");
          const match = requestedId
            ? list.find((c) => c.id === requestedId)
            : null;
          setSelectedId((prev) =>
            match
              ? match.id
              : prev && list.some((c) => c.id === prev)
                ? prev
                : list[0].id
          );
        }
      }
    } catch {
      // ignore network error
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    const id = setTimeout(() => {
      void fetchContracts();
    }, 0);
    return () => clearTimeout(id);
  }, [fetchContracts]);

  const handlePrintWithOrientation = (mode: "portrait" | "landscape") => {
    setPrintOrientation(mode);
    setTimeout(() => window.print(), 50);
  };

  const activeContract =
    contracts.find((c) => c.id === selectedId) || contracts[0] || null;

  const verifyPath = activeContract
    ? `/verify/nikah/${activeContract.verification_token}`
    : "/verify/nikah/demo";
  const verifyFullUrl =
    typeof window !== "undefined"
      ? `${window.location.origin}${verifyPath}`
      : verifyPath;

  const dowryStatusText = (status?: string | null) => {
    if (status === "DEFERRED") return t.marriageModule.deferredLabel;
    if (status === "PARTIAL") return "PARTIAL";
    return t.marriageModule.paidLabel;
  };

  return (
    <div
      className={`min-h-screen bg-slate-950 text-slate-100 print:bg-transparent print:text-slate-900 p-4 sm:p-8 print:p-0 selection:bg-emerald-500 selection:text-white ${isRtl ? "rtl font-sans" : "ltr"
        }`}
      dir={isRtl ? "rtl" : "ltr"}
    >
      <div className="max-w-5xl print:max-w-none print:w-full mx-auto space-y-6 print:space-y-1">
        <PrintLetterhead
          title={dict.title}
          subtitle={
            activeContract
              ? `${activeContract.contract_number} — ${activeContract.groom_full_name} & ${activeContract.bride_full_name}`
              : dict.subtitle
          }
          village={
            activeContract?.mosques
              ? `${activeContract.mosques.name}${activeContract.mosques.city
                ? ` (${activeContract.mosques.city})`
                : ""
              }`
              : identity.coordinationName
          }
          badge={dict.badge}
          locale={currentLocale}
          orientation={printOrientation}
          compact
          bannerOnly
        />

        {/* Screen-Only Header Bar */}
        <div className="print:hidden flex flex-col lg:flex-row lg:items-center justify-between gap-4 bg-slate-900/80 backdrop-blur border border-slate-800 p-6 rounded-3xl shadow-xl">
          <div className="flex items-center gap-4">
            <div className="w-14 h-14 rounded-2xl bg-gradient-to-tr from-rose-600 to-pink-500 flex items-center justify-center shadow-lg shadow-rose-900/30 shrink-0">
              <HeartHandshake className="w-7 h-7 text-white" />
            </div>
            <div>
              <h1 className="text-xl sm:text-2xl font-black text-white flex flex-wrap items-center gap-2">
                {dict.title}
                <span className="px-2.5 py-0.5 text-xs font-bold rounded-full bg-rose-500/10 text-rose-400 border border-rose-500/20">
                  {dict.badge}
                </span>
              </h1>
              <p className="text-xs text-slate-400 mt-1">{dict.subtitle}</p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <Link
              href="/?tab=marriage"
              className="px-3.5 py-2 bg-rose-600 hover:bg-rose-500 text-white text-xs font-bold rounded-xl transition flex items-center gap-1.5"
            >
              <Plus className="w-4 h-4" />
              <span>{t.marriageModule.registerMosqueNikah}</span>
            </Link>
            <button
              type="button"
              onClick={() => void fetchContracts()}
              className="px-3 py-2 bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-bold rounded-xl border border-slate-700 transition flex items-center gap-1.5 cursor-pointer"
              title="Refresh"
            >
              <RefreshCw
                className={`w-3.5 h-3.5 ${loading ? "animate-spin" : ""}`}
              />
            </button>
            {activeContract && (
              <button
                type="button"
                onClick={() => window.print()}
                className="px-4 py-2 bg-gradient-to-r from-emerald-600 to-teal-500 hover:from-emerald-500 hover:to-teal-400 text-white text-xs font-black rounded-xl shadow-lg transition flex items-center gap-1.5 cursor-pointer"
              >
                <Download className="w-4 h-4" />
                <span>
                  {currentLocale === "ar"
                    ? "تنزيل PDF / طباعة الوثيقة"
                    : currentLocale === "ha"
                      ? "Sauke PDF / Buga"
                      : "Télécharger PDF"}
                </span>
              </button>
            )}
            <PrintOrientationControls
              orientation={printOrientation}
              onPrint={handlePrintWithOrientation}
              locale={currentLocale}
            />
          </div>
        </div>

        {/* Contract Selector Bar (Screen Only) */}
        {contracts.length > 0 && (
          <div className="print:hidden bg-slate-900/70 border border-slate-800 rounded-2xl p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="flex items-center gap-2 text-xs font-bold text-slate-300">
              <FileCheck2 className="w-4 h-4 text-emerald-400 shrink-0" />
              <span>
                {currentLocale === "ar"
                  ? "اختر عقد الزواج المسجل لعرض وطباعة شهادته الرسمية:"
                  : currentLocale === "ha"
                    ? "Zaɓi rajistar aure don buga takardar shaida:"
                    : "Sélectionner un contrat enregistré pour générer le certificat :"}
              </span>
            </div>
            <select
              value={activeContract?.id || ""}
              onChange={(e) => setSelectedId(e.target.value)}
              className="bg-slate-950 border border-slate-700 rounded-xl px-3 py-2 text-xs text-white font-semibold sm:min-w-[320px]"
            >
              {contracts.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.contract_number} — {c.groom_full_name} &amp;{" "}
                  {c.bride_full_name} ({c.contract_date})
                </option>
              ))}
            </select>
          </div>
        )}

        {/* Empty / Loading State */}
        {!loading && !activeContract ? (
          <div className="bg-slate-900/70 border border-slate-800 rounded-3xl p-12 text-center space-y-4">
            <HeartHandshake className="w-12 h-12 text-slate-600 mx-auto" />
            <p className="text-sm text-slate-400">
              {t.marriageModule.emptyText}
            </p>
            <Link
              href="/?tab=marriage"
              className="inline-flex items-center gap-2 px-5 py-2.5 bg-rose-600 hover:bg-rose-500 text-white font-bold text-xs rounded-xl transition"
            >
              <Plus className="w-4 h-4" />
              <span>{t.marriageModule.registerFirstBtn}</span>
            </Link>
          </div>
        ) : (
          activeContract && (
            /* Certificate Card Preview (Single A4 Page Fit) */
            <div
              dir="rtl"
              className="print-clean-card relative overflow-hidden bg-gradient-to-b from-slate-900 via-slate-900/95 to-slate-950 print:bg-none print:bg-white border-2 border-emerald-500/40 print:border-2 print:border-emerald-800 rounded-3xl print:rounded-xl p-8 sm:p-10 print:p-2.5 shadow-2xl shadow-emerald-950/50 print:shadow-none"
            >
              {/* Decorative Corner Ornaments (screen only) */}
              <div className="print:hidden absolute top-0 right-0 w-32 h-32 bg-emerald-500/5 rounded-bl-full pointer-events-none" />
              <div className="print:hidden absolute bottom-0 left-0 w-32 h-32 bg-rose-500/5 rounded-tr-full pointer-events-none" />

              {/* Certificate Header */}
              <div className="text-center space-y-2.5 print:space-y-0.5 border-b-2 border-slate-800 print:border-emerald-800/40 pb-6 print:pb-1.5">
                <div className="inline-flex items-center justify-center gap-2 px-5 py-1.5 print:py-0.5 rounded-full bg-emerald-500/10 print:bg-emerald-50 border border-emerald-500/20 print:border-emerald-700/40 text-emerald-400 print:text-emerald-900 text-xs sm:text-sm print:text-[10.5px] font-bold">
                  <Sparkles className="w-3.5 h-3.5 shrink-0" />
                  <span>
                    بِسْمِ اللَّهِ الرَّحْمَٰنِ الرَّحِيمِ — وَمِنْ آيَاتِهِ أَنْ خَلَقَ لَكُم مِّنْ أَنفُسِكُمْ أَزْوَاجًا
                  </span>
                </div>

                <h2 className="text-2xl sm:text-3xl print:text-xl font-black text-white print:text-slate-950 tracking-wide">
                  وثيقة عقد زواج شرعي إسلامي معتمد
                </h2>
                <p className="text-sm print:text-[11px] text-slate-400 print:text-slate-700 font-bold">
                  Certificat Officiel de Mariage Islamique (Nikah) — Takardar Shaidar Daurin Aure
                </p>

                <div className="flex flex-wrap justify-center items-center gap-5 print:gap-5 text-xs print:text-[11px] text-slate-300 print:text-slate-800 pt-2 print:pt-1">
                  <span className="flex items-center gap-1.5 font-mono text-emerald-400 print:text-emerald-900 font-black">
                    <ShieldCheck className="w-4 h-4 shrink-0" />
                    <span dir="ltr">{activeContract.contract_number}</span>
                  </span>
                  <span className="flex items-center gap-1.5 font-bold">
                    <Calendar className="w-4 h-4 text-slate-500 print:text-emerald-700 shrink-0" />
                    <span dir="ltr">{activeContract.contract_date}</span>
                  </span>
                  <span className="flex items-center gap-1.5 font-bold">
                    <Building2 className="w-4 h-4 text-slate-500 print:text-emerald-700 shrink-0" />
                    <span>
                      {activeContract.mosques?.name || "جامع النور الكبير"}
                      {activeContract.mosques?.city
                        ? ` (${activeContract.mosques.city})`
                        : ""}
                    </span>
                  </span>
                </div>
              </div>

              {/* Parties Grid */}
              <div className="grid grid-cols-1 md:grid-cols-2 print:grid-cols-2 gap-6 print:gap-2.5 py-6 print:py-1.5 border-b border-slate-800 print:border-slate-300">
                {/* الزوج */}
                <div className="bg-slate-950/60 print:bg-slate-50/70 p-5 print:p-2 rounded-2xl print:rounded-xl border border-slate-800/80 print:border-emerald-700/30 space-y-2 print:space-y-0.5">
                  <div className="flex items-center justify-between gap-2 border-b border-slate-800/60 print:border-slate-200 pb-1.5">
                    <span className="text-xs font-black text-emerald-400 print:text-emerald-900 flex items-center gap-1.5">
                      <User className="w-4 h-4 shrink-0" />
                      <span>بيانات الزوج</span>
                      <span className="text-[10px] opacity-80 font-semibold">(Époux / Miji)</span>
                    </span>
                    {activeContract.groom_national_id && (
                      <span dir="ltr" className="text-[10px] bg-slate-800 print:bg-white px-2 py-0.5 rounded text-slate-300 print:text-slate-900 font-mono border print:border-slate-300 font-bold">
                        NNI: {activeContract.groom_national_id}
                      </span>
                    )}
                  </div>
                  <div className="text-lg print:text-base font-black text-white print:text-slate-950 pt-0.5">
                    {activeContract.groom_full_name}
                  </div>
                  <div className="text-xs text-slate-400 print:text-slate-700 space-y-1">
                    {activeContract.groom_birth_date && (
                      <div>
                        تاريخ الميلاد:{" "}
                        <strong dir="ltr" className="text-slate-200 print:text-slate-900">
                          {activeContract.groom_birth_date}
                        </strong>
                      </div>
                    )}
                    {activeContract.groom_phone && (
                      <div className="flex items-center gap-1.5">
                        <Phone className="w-3.5 h-3.5 text-emerald-400 print:text-emerald-700 shrink-0" />
                        <span dir="ltr" className="font-mono font-bold text-slate-200 print:text-slate-900">
                          {activeContract.groom_phone}
                        </span>
                      </div>
                    )}
                    <p className="font-semibold text-slate-300 print:text-slate-800">
                      الحالة الشرعية: راشد، كامل الأهلية، قبل الزواج برضاه التام.
                    </p>
                  </div>
                </div>

                {/* الزوجة */}
                <div className="bg-slate-950/60 print:bg-slate-50/70 p-5 print:p-2 rounded-2xl print:rounded-xl border border-slate-800/80 print:border-rose-700/30 space-y-2 print:space-y-0.5">
                  <div className="flex items-center justify-between gap-2 border-b border-slate-800/60 print:border-slate-200 pb-1.5">
                    <span className="text-xs font-black text-rose-400 print:text-rose-900 flex items-center gap-1.5">
                      <User className="w-4 h-4 shrink-0" />
                      <span>بيانات الزوجة</span>
                      <span className="text-[10px] opacity-80 font-semibold">(Épouse / Mata)</span>
                    </span>
                    {activeContract.bride_national_id && (
                      <span dir="ltr" className="text-[10px] bg-slate-800 print:bg-white px-2 py-0.5 rounded text-slate-300 print:text-slate-900 font-mono border print:border-slate-300 font-bold">
                        NNI: {activeContract.bride_national_id}
                      </span>
                    )}
                  </div>
                  <div className="text-lg print:text-base font-black text-white print:text-slate-950 pt-0.5">
                    {activeContract.bride_full_name}
                  </div>
                  <div className="text-xs text-slate-400 print:text-slate-700 space-y-1">
                    {activeContract.bride_birth_date && (
                      <div>
                        تاريخ الميلاد:{" "}
                        <strong dir="ltr" className="text-slate-200 print:text-slate-900">
                          {activeContract.bride_birth_date}
                        </strong>
                      </div>
                    )}
                    <p className="font-semibold text-slate-300 print:text-slate-800">
                      الولي الشرعي:{" "}
                      <strong className="text-white print:text-slate-950">
                        {activeContract.guardian_name}
                      </strong>
                      {activeContract.guardian_relation
                        ? ` (${activeContract.guardian_relation})`
                        : ""}
                    </p>
                  </div>
                </div>
              </div>

              {/* Formal Sharia Attestation Paragraph */}
              <div className="my-4 print:my-1.5 p-4 print:p-2 rounded-2xl bg-emerald-500/5 print:bg-emerald-50/70 border border-emerald-500/20 print:border-emerald-700/30 text-xs sm:text-sm print:text-[10.5px] leading-relaxed print:leading-snug text-slate-200 print:text-slate-800 space-y-1 print:space-y-0.5">
                <p className="font-semibold">
                  الحمد لله الذي أحلّ النكاح وندب إليه، والصلاة والسلام على رسول الله ﷺ. نشهد بأنّ عقد الزواج الشرعي قد انعقد صحيحاً مستوفياً لأركانه وشروطه الشرعية من الإيجاب والقبول بحضور الولي الشرعي{" "}
                  <strong className="text-emerald-300 print:text-emerald-950">{activeContract.guardian_name}</strong>{" "}
                  والشاهدين العدلين على كتاب الله وسنّة رسوله ﷺ، بتاريخ{" "}
                  <strong dir="ltr" className="text-emerald-300 print:text-emerald-950">{activeContract.contract_date}</strong>{" "}
                  في{" "}
                  <strong className="text-emerald-300 print:text-emerald-950">
                    {activeContract.mosques?.name || "المسجد المعتمد"}
                  </strong>.
                </p>
                <p dir="ltr" className="text-[11px] print:text-[10.5px] text-slate-400 print:text-slate-700 italic">
                  Nous attestons que le présent mariage religieux a été célébré conformément aux prescriptions islamiques, en présence du Wali et des deux témoins cités ci-dessous.
                </p>
              </div>

              {/* Dowry & Witnesses Details */}
              <div className="grid grid-cols-1 md:grid-cols-3 print:grid-cols-3 gap-4 print:gap-2 py-4 print:py-1.5 border-b border-slate-800 print:border-slate-300">
                {/* المهر والصداق */}
                <div className="bg-slate-950/40 print:bg-slate-50/70 p-4 print:p-2 rounded-xl border border-slate-800 print:border-slate-300 space-y-1 print:space-y-0.5">
                  <span className="text-xs text-slate-400 print:text-slate-700 font-bold flex items-center gap-1.5">
                    <Coins className="w-3.5 h-3.5 text-amber-400 print:text-amber-700 shrink-0" />
                    <span>الصداق والمهر الشرعي (Mahr)</span>
                  </span>
                  <div dir="ltr" className="text-xl print:text-base font-black text-amber-400 print:text-slate-950">
                    {Number(
                      activeContract.dowry_amount || 150000
                    ).toLocaleString()}{" "}
                    FCFA
                  </div>
                  <span className="text-[11px] text-emerald-400 print:text-emerald-800 font-bold block">
                    {dowryStatusText(activeContract.dowry_status)}
                  </span>
                  {activeContract.dowry_notes && (
                    <span className="text-[10.5px] text-slate-300 print:text-slate-700 block pt-0.5 leading-snug">
                      {activeContract.dowry_notes}
                    </span>
                  )}
                </div>

                {/* الشاهد الأول */}
                <div className="bg-slate-950/40 print:bg-slate-50/70 p-4 print:p-2 rounded-xl border border-slate-800 print:border-slate-300 space-y-1 print:space-y-0.5">
                  <span className="text-xs text-slate-400 print:text-slate-700 font-bold block">
                    الشاهد الأول العدل (Témoin 1)
                  </span>
                  <div className="text-base print:text-sm font-black text-white print:text-slate-950">
                    {activeContract.witness1_name}
                  </div>
                  <span className="text-[11px] text-slate-400 print:text-slate-600 block">
                    حاضر وشهد على الإيجاب والقبول
                  </span>
                </div>

                {/* الشاهد الثاني */}
                <div className="bg-slate-950/40 print:bg-slate-50/70 p-4 print:p-2 rounded-xl border border-slate-800 print:border-slate-300 space-y-1 print:space-y-0.5">
                  <span className="text-xs text-slate-400 print:text-slate-700 font-bold block">
                    الشاهد الثاني العدل (Témoin 2)
                  </span>
                  <div className="text-base print:text-sm font-black text-white print:text-slate-950">
                    {activeContract.witness2_name}
                  </div>
                  <span className="text-[11px] text-slate-400 print:text-slate-600 block">
                    حاضر وشهد على الإيجاب والقبول
                  </span>
                </div>
              </div>

              {/* 4-Party Official Signatures Strip */}
              <div className="grid grid-cols-2 sm:grid-cols-4 print:grid-cols-4 gap-3 print:gap-2 py-5 print:py-1.5 border-b border-slate-800 print:border-slate-300 text-center text-xs print:text-[11px]">
                <div className="p-2.5 print:p-1.5 rounded-xl border border-dashed border-slate-700 print:border-slate-400 space-y-8 print:space-y-3">
                  <span className="font-bold text-slate-300 print:text-slate-800 block">
                    توقيع الزوج (Époux)
                  </span>
                  <span className="text-[10px] text-slate-400 print:text-slate-600 block border-t border-slate-700/60 print:border-slate-300 pt-1">
                    {activeContract.groom_full_name}
                  </span>
                </div>
                <div className="p-2.5 print:p-1.5 rounded-xl border border-dashed border-slate-700 print:border-slate-400 space-y-8 print:space-y-3">
                  <span className="font-bold text-slate-300 print:text-slate-800 block">
                    توقيع الولي (Wali)
                  </span>
                  <span className="text-[10px] text-slate-400 print:text-slate-600 block border-t border-slate-700/60 print:border-slate-300 pt-1">
                    {activeContract.guardian_name}
                  </span>
                </div>
                <div className="p-2.5 print:p-1.5 rounded-xl border border-dashed border-slate-700 print:border-slate-400 space-y-8 print:space-y-3">
                  <span className="font-bold text-slate-300 print:text-slate-800 block">
                    توقيع الشاهدين (Témoins)
                  </span>
                  <span className="text-[10px] text-slate-400 print:text-slate-600 block border-t border-slate-700/60 print:border-slate-300 pt-1">
                    {activeContract.witness1_name} • {activeContract.witness2_name}
                  </span>
                </div>
                <div className="p-2.5 print:p-1.5 rounded-xl border border-dashed border-emerald-600/50 print:border-emerald-800 space-y-8 print:space-y-3">
                  <span className="font-bold text-emerald-400 print:text-emerald-900 block">
                    الإمام المأذون (Imam)
                  </span>
                  <span className="text-[10px] text-slate-300 print:text-slate-700 block border-t border-slate-700/60 print:border-slate-300 pt-1 font-bold">
                    {activeContract.mosque_staff?.full_name || "الإمام المأذون بالمسجد"}
                  </span>
                </div>
              </div>

              {/* Certificate Footer & QR Verification */}
              <div className="pt-5 print:pt-2 flex flex-col md:flex-row print:flex-row items-center justify-between gap-6 print:gap-3">
                <div className="flex items-center gap-4 print:gap-3">
                  <a
                    href={verifyPath}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="w-24 h-24 print:w-16 print:h-16 bg-white p-1.5 print:p-1 rounded-2xl print:rounded-xl shadow-xl border border-slate-300 flex items-center justify-center hover:scale-105 transition cursor-pointer shrink-0"
                    title="اضغط للتحقق الفوري من الوثيقة"
                  >
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src={`https://api.qrserver.com/v1/create-qr-code/?size=110x110&data=${encodeURIComponent(
                        verifyFullUrl
                      )}`}
                      alt={activeContract.verification_token}
                      className="w-full h-full object-contain"
                    />
                  </a>
                  <div className="space-y-1 text-xs">
                    <span className="font-bold text-white print:text-slate-900 flex items-center gap-1.5">
                      <QrCode className="w-4 h-4 text-emerald-400 print:text-emerald-700 shrink-0" />
                      <span>رمز التحقق الرقمي لمنع التزوير</span>
                    </span>
                    <p className="text-slate-400 print:text-slate-700 text-[11px] max-w-xs leading-snug">
                      امسح هذا الرمز بأي هاتف لفتح صفحة التحقق الرسمية للمنظومة الوقفية وتأكيد صحة الوثيقة.
                    </p>
                    <a
                      href={verifyPath}
                      target="_blank"
                      rel="noopener noreferrer"
                      dir="ltr"
                      className="text-[10.5px] font-mono font-bold text-emerald-400 print:text-emerald-800 hover:underline block"
                    >
                      Token: {activeContract.verification_token}
                    </a>
                  </div>
                </div>

                {/* Official Stamp & Imam Attestation */}
                <div className="flex items-center gap-5 text-center text-xs shrink-0">
                  <div className="space-y-1">
                    <span className="text-slate-400 print:text-slate-700 text-[11px] block">
                      الإمام المأذون المنعقد على يديه
                    </span>
                    <span className="font-black text-white print:text-slate-950 block text-sm print:text-xs">
                      {activeContract.mosque_staff?.full_name ||
                        "الإمام المأذون بالمسجد"}
                    </span>
                    <span className="text-[11px] font-serif italic text-emerald-400 print:text-emerald-800 block">
                      &ldquo;تم العقد والإشهاد شرعاً&rdquo;
                    </span>
                  </div>

                  {identity.showStampOnPrint && identity.stampUrl ? (
                    <div className="w-24 h-24 print:w-20 print:h-20 flex items-center justify-center">
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img
                        src={identity.stampUrl}
                        alt="Cachet Officiel"
                        className="max-w-full max-h-full object-contain"
                      />
                    </div>
                  ) : (
                    <div className="w-20 h-20 rounded-full border-2 border-dashed border-rose-500/40 print:border-emerald-800 flex items-center justify-center text-[10px] text-rose-400 print:text-emerald-900 font-bold rotate-12">
                      ختم المسجد
                      <br />
                      المعتمد
                    </div>
                  )}
                </div>
              </div>
            </div>
          )
        )}

        {(identity.footerMention || identity.legalRegistration) && (
          <div className="hidden print:flex items-center justify-between text-[9.5px] text-slate-500 pt-1.5 border-t border-slate-300">
            <span>{identity.footerMention}</span>
            <span>
              {[identity.legalRegistration, identity.phone]
                .filter(Boolean)
                .join(" • ")}
            </span>
          </div>
        )}
      </div>
    </div>
  );
}
