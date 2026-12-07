"use client";

import React, { useState, useEffect } from "react";
import { Printer, MapPin, Phone, ShieldCheck } from "lucide-react";
import { IdentitySettings, useIdentitySettings } from "@/lib/identity-settings";

export function OfficialTextLetterhead({
  identity,
  compact = false,
}: {
  identity: IdentitySettings;
  compact?: boolean;
}) {
  return (
    <div
      className={`w-full bg-white text-slate-900 border-2 border-emerald-700 rounded-xl shadow-sm overflow-hidden ${
        compact ? "p-2.5" : "p-3.5"
      }`}
      dir="ltr"
    >
      <div className="flex items-center gap-3 sm:gap-4">
        {/* Official Crest Logo */}
        <div
          className={`shrink-0 flex items-center justify-center bg-white rounded-lg p-1 ${
            compact ? "w-16 h-16" : "w-20 h-20 sm:w-24 sm:h-24"
          }`}
        >
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={identity.logoUrl || "/images/official-logo-watermark.jpg"}
            alt={identity.organizationName}
            className="w-full h-full object-contain"
          />
        </div>

        {/* Dynamic Official Text Header */}
        <div className="flex-1 min-w-0 text-center space-y-1">
          {/* Top Legal Denomination Pill */}
          <div className="px-3 py-0.5 rounded-full border border-amber-500 bg-gradient-to-r from-amber-50 via-white to-amber-50">
            <p
              className={`font-black uppercase tracking-wide text-rose-700 leading-tight ${
                compact ? "text-[9.5px] sm:text-[10.5px]" : "text-[10.5px] sm:text-xs"
              }`}
            >
              {identity.organizationSubtitle}
            </p>
          </div>

          {/* Main Organization Name Banner */}
          <div className="bg-emerald-900 text-white rounded-md py-1 px-3 shadow-inner [print-color-adjust:exact] [-webkit-print-color-adjust:exact] print:bg-emerald-900 print:text-white">
            <div
              className={`font-black tracking-wide text-white print:text-white ${
                compact ? "text-sm sm:text-base" : "text-base sm:text-lg"
              }`}
            >
              {identity.organizationName}
            </div>
          </div>

          {/* Coordination / Siège / Village Box */}
          <div className="border-2 border-emerald-700 rounded-md py-0.5 px-2.5 bg-emerald-50/50">
            <div
              className={`font-black uppercase text-emerald-950 tracking-wide ${
                compact ? "text-[10.5px] sm:text-xs" : "text-xs sm:text-sm"
              }`}
            >
              {identity.coordinationName}
            </div>
          </div>

          {/* Address, Phones, Legal Registration */}
          <div
            className={`border border-emerald-700/60 rounded-md px-2.5 py-1 bg-white text-slate-800 space-y-0.5 ${
              compact ? "text-[8.5px] sm:text-[9.5px]" : "text-[9.5px] sm:text-[10.5px]"
            }`}
          >
            {identity.address && (
              <div className="font-bold flex items-center justify-center gap-1 flex-wrap">
                <MapPin className="w-3 h-3 text-emerald-700 shrink-0" />
                <span>SIÈGE SOCIAL : {identity.address}</span>
              </div>
            )}
            <div className="flex items-center justify-center gap-3 flex-wrap font-semibold">
              {identity.phone && (
                <span className="inline-flex items-center gap-1">
                  <Phone className="w-3 h-3 text-emerald-700 shrink-0" />
                  <span>Tél : {identity.phone}</span>
                </span>
              )}
              {identity.legalRegistration && (
                <span className="inline-flex items-center gap-1 font-bold text-emerald-900">
                  <ShieldCheck className="w-3 h-3 text-emerald-700 shrink-0" />
                  <span>{identity.legalRegistration}</span>
                </span>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

interface PrintLetterheadProps {
  title: string;
  subtitle?: string;
  village?: string;
  badge?: string;
  locale?: "ar" | "fr" | "ha";
  orientation?: "portrait" | "landscape";
  compact?: boolean;
  bannerOnly?: boolean;
}

export function PrintLetterhead({
  title,
  subtitle,
  village,
  badge,
  locale = "fr",
  orientation = "portrait",
  compact = false,
  bannerOnly = false,
}: PrintLetterheadProps) {
  const identity = useIdentitySettings();
  const isRtl = locale === "ar";
  const dateLabel =
    locale === "ar"
      ? "تاريخ الطباعة"
      : locale === "ha"
      ? "Ranar Bugawa"
      : "Imprimé le";
  const villageLabel =
    locale === "ar"
      ? "القرية / القسم"
      : locale === "ha"
      ? "Ƙauye / Sashe"
      : "Village / Section";

  const [formattedDate, setFormattedDate] = useState("");

  useEffect(() => {
    queueMicrotask(() => {
      setFormattedDate(
        new Date().toLocaleDateString(locale === "ar" ? "ar-NE" : "fr-FR", {
          year: "numeric",
          month: "2-digit",
          day: "2-digit",
        })
      );
    });
  }, [locale]);

  return (
    <div
      className={`hidden print:block w-full ${
        bannerOnly
          ? "mb-2 pb-1.5 border-b border-emerald-700/40"
          : compact
            ? "mb-2 pb-1.5 border-b-2 border-emerald-700"
            : "mb-3 pb-2.5 border-b-2 border-emerald-700"
      }`}
      dir={isRtl ? "rtl" : "ltr"}
    >
      <style type="text/css" media="print">
        {`@page { size: A4 ${orientation}; margin: 8mm; }`}
      </style>
      {/* Official Dynamic Text-Based Letterhead */}
      <div className={`w-full ${compact || bannerOnly ? "mb-1" : "mb-2"}`}>
        <OfficialTextLetterhead identity={identity} compact={compact || bannerOnly} />
      </div>

      {/* Document Title & Metadata Bar */}
      {!bannerOnly && (
      <div
        className={`flex items-end justify-between gap-4 bg-slate-50 border border-slate-300 rounded-lg ${
          compact ? "px-3 py-1.5" : "px-4 py-2.5"
        }`}
      >
        <div className="min-w-0">
          {badge && (
            <div className="text-[10px] font-bold uppercase tracking-wider text-emerald-800 mb-0.5">
              {badge}
            </div>
          )}
          <h2 className="text-base font-extrabold text-slate-900 leading-snug">
            {title}
          </h2>
          {subtitle && (
            <p className="text-xs text-slate-700 mt-0.5">{subtitle}</p>
          )}
        </div>

        <div className="text-end shrink-0 text-[11px] text-slate-700 space-y-0.5">
          {village && (
            <div>
              <span className="font-bold text-slate-900">{villageLabel}:</span>{" "}
              <span>{village}</span>
            </div>
          )}
          <div>
            <span className="font-bold text-slate-900">{dateLabel}:</span>{" "}
            <span suppressHydrationWarning>{formattedDate}</span>
          </div>
        </div>
      </div>
      )}
    </div>
  );
}

interface PrintSignatureFooterProps {
  locale?: "ar" | "fr" | "ha";
}

export function PrintSignatureFooter({
  locale = "fr",
}: PrintSignatureFooterProps) {
  const identity = useIdentitySettings();
  const isRtl = locale === "ar";
  const labels =
    locale === "ar"
      ? {
          left: "الأمين العام / المقرر",
          center: "أمين الصندوق",
          right: "رئيس التنسيقية الجهوية (مرادي)",
        }
      : locale === "ha"
      ? {
          left: "Sakatare",
          center: "Ma'ajin Kuɗi",
          right: "Shugaban Gudanarwa (Maradi)",
        }
      : {
          left: "Le Secrétaire",
          center: "Le Trésorier",
          right: "Le Président de la C/R (Maradi)",
        };

  return (
    <div
      className="hidden print:block mt-8 pt-4 border-t border-slate-300 text-xs text-slate-800 break-inside-avoid"
      dir={isRtl ? "rtl" : "ltr"}
    >
      <div className="grid grid-cols-3 gap-6">
        <div className="text-center">
          <div className="font-bold mb-10">{labels.left}</div>
          <div className="border-t border-dashed border-slate-400 pt-1 text-[10px] text-slate-500">
            Signature &amp; Cachet
          </div>
        </div>
        <div className="text-center">
          <div className="font-bold mb-10">{labels.center}</div>
          <div className="border-t border-dashed border-slate-400 pt-1 text-[10px] text-slate-500">
            Signature &amp; Cachet
          </div>
        </div>
        <div className="text-center relative">
          <div className="font-bold mb-1">{labels.right}</div>
          <div className="h-12 flex items-center justify-center">
            {identity.showStampOnPrint && identity.stampUrl ? (
              /* eslint-disable-next-line @next/next/no-img-element */
              <img
                src={identity.stampUrl}
                alt="Cachet Officiel"
                className="h-14 w-auto object-contain opacity-90"
              />
            ) : (
              <span className="text-[10px] text-slate-400 italic">
                {identity.presidentName}
              </span>
            )}
          </div>
          <div className="border-t border-dashed border-slate-400 pt-1 text-[10px] text-slate-500">
            Signature &amp; Cachet
          </div>
        </div>
      </div>

      {(identity.footerMention || identity.legalRegistration) && (
        <div className="mt-4 pt-2 border-t border-slate-200 flex items-center justify-between text-[9.5px] text-slate-500">
          <span>{identity.footerMention}</span>
          <span>
            {[identity.legalRegistration, identity.phone]
              .filter(Boolean)
              .join(" • ")}
          </span>
        </div>
      )}
    </div>
  );
}

interface PrintOrientationControlsProps {
  orientation: "portrait" | "landscape";
  onPrint: (orientation: "portrait" | "landscape") => void;
  locale?: "ar" | "fr" | "ha";
}

export function PrintOrientationControls({
  orientation,
  onPrint,
  locale = "fr",
}: PrintOrientationControlsProps) {
  const portraitLabel =
    locale === "ar"
      ? "طباعة عمودي (Portrait)"
      : locale === "ha"
      ? "Buga Tsaye (Portrait)"
      : "Portrait";
  const landscapeLabel =
    locale === "ar"
      ? "طباعة أفقي (Landscape)"
      : locale === "ha"
      ? "Buga Kwance (Landscape)"
      : "Landscape";

  return (
    <div className="inline-flex items-center rounded-xl bg-slate-950 border border-slate-700 p-1 gap-1 print:hidden">
      <button
        type="button"
        onClick={() => onPrint("portrait")}
        className={`px-3 py-1.5 rounded-lg text-xs font-bold transition flex items-center gap-1.5 cursor-pointer ${
          orientation === "portrait"
            ? "bg-emerald-600 text-white shadow"
            : "text-slate-300 hover:bg-slate-800"
        }`}
      >
        <Printer className="w-3.5 h-3.5" />
        <span>{portraitLabel}</span>
      </button>
      <button
        type="button"
        onClick={() => onPrint("landscape")}
        className={`px-3 py-1.5 rounded-lg text-xs font-bold transition flex items-center gap-1.5 cursor-pointer ${
          orientation === "landscape"
            ? "bg-emerald-600 text-white shadow"
            : "text-slate-300 hover:bg-slate-800"
        }`}
      >
        <Printer className="w-3.5 h-3.5 rotate-90" />
        <span>{landscapeLabel}</span>
      </button>
    </div>
  );
}
