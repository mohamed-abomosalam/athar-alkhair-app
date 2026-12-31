"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { Capacitor } from "@capacitor/core";
import html2canvas from "html2canvas";
import { jsPDF } from "jspdf";
import { FileDown, ImageDown, Loader2, Share2 } from "lucide-react";
import { toast } from "sonner";

interface CertificateGeneratorProps {
  type: "blood" | "khatmah";
  recipientName: string;
  bloodType?: string;
  khatmaNumber?: number;
}

export function CertificateGenerator({
  type,
  recipientName,
  bloodType = "O+",
  khatmaNumber = 1,
}: CertificateGeneratorProps) {
  const previewWrapRef = useRef<HTMLDivElement>(null);
  const exportRef = useRef<HTMLDivElement>(null);
  const [previewScale, setPreviewScale] = useState(0.45);
  const [editableName, setEditableName] = useState(recipientName);
  const [busyAction, setBusyAction] = useState<"png" | "pdf" | "share" | null>(null);

  useEffect(() => {
    if (recipientName.trim()) {
      setEditableName(recipientName);
    }
  }, [recipientName]);

  useEffect(() => {
    const el = previewWrapRef.current;
    if (!el) return;
    const updateScale = () => {
      const w = el.clientWidth;
      if (w > 0) setPreviewScale(w / 842);
    };
    updateScale();
    const ro = new ResizeObserver(updateScale);
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  const serialCode = useMemo(() => {
    const rand = Math.floor(1000 + Math.random() * 9000);
    return `AK-2026-${rand}`;
  }, []);

  const dates = useMemo(() => {
    const now = new Date();
    const gregorian = new Intl.DateTimeFormat("ar-EG", {
      year: "numeric",
      month: "long",
      day: "numeric",
    }).format(now);
    let hijri = "";
    try {
      hijri = new Intl.DateTimeFormat("ar-SA-u-ca-islamic-umalqura", {
        year: "numeric",
        month: "long",
        day: "numeric",
      }).format(now);
    } catch {
      hijri = "";
    }
    return { gregorian, hijri };
  }, []);

  const displayName =
    editableName.trim() ||
    (type === "blood" ? "بطل العطاء الإنساني" : "قارئ القرآن الكريم");

  const captureCertificateCanvas = async () => {
    if (!exportRef.current) return null;
    return html2canvas(exportRef.current, {
      scale: 3,
      useCORS: true,
      backgroundColor: "#FDFBF7",
    });
  };

  const handleExportPng = async () => {
    setBusyAction("png");
    try {
      const canvas = await captureCertificateCanvas();
      if (!canvas) return;
      const dataUrl = canvas.toDataURL("image/png");
      const fileName =
        type === "blood"
          ? `athar-blood-certificate-${serialCode}.png`
          : `athar-khatma-certificate-${serialCode}.png`;

      if (Capacitor.isNativePlatform()) {
        const { Filesystem, Directory } = await import("@capacitor/filesystem");
        const { Share } = await import("@capacitor/share");
        const saved = await Filesystem.writeFile({
          path: fileName,
          data: dataUrl.split(",")[1],
          directory: Directory.Cache,
        });
        await Share.share({
          title: "وسام بطل العطاء الإنساني — أثر الخير",
          text: `شهادة شكر وتقدير باسم ${displayName} (${serialCode})`,
          url: saved.uri,
          dialogTitle: "حفظ الشهادة كصورة",
        });
      } else {
        const link = document.createElement("a");
        link.download = fileName;
        link.href = dataUrl;
        link.click();
      }
      toast.success("تم حفظ الشهادة كصورة عالية الدقة (PNG)!");
    } catch {
      toast.error("تعذر تصدير الصورة حالياً.");
    } finally {
      setBusyAction(null);
    }
  };

  const handleExportPdf = async () => {
    setBusyAction("pdf");
    try {
      const canvas = await captureCertificateCanvas();
      if (!canvas) return;
      const imgData = canvas.toDataURL("image/png");
      const pdf = new jsPDF({
        orientation: "landscape",
        unit: "mm",
        format: "a4",
      });
      const pageWidth = pdf.internal.pageSize.getWidth();
      const pageHeight = pdf.internal.pageSize.getHeight();
      pdf.addImage(imgData, "PNG", 0, 0, pageWidth, pageHeight);

      const fileName =
        type === "blood"
          ? `athar-blood-certificate-${serialCode}.pdf`
          : `athar-khatma-certificate-${serialCode}.pdf`;

      if (Capacitor.isNativePlatform()) {
        const { Filesystem, Directory } = await import("@capacitor/filesystem");
        const { Share } = await import("@capacitor/share");
        const base64Data = pdf.output("datauristring").split(",")[1];
        const saved = await Filesystem.writeFile({
          path: fileName,
          data: base64Data,
          directory: Directory.Cache,
        });
        await Share.share({
          title: type === "blood" ? "شهادة متبرع بالدم — أثر الخير" : "شهادة إتمام ختمة — أثر الخير",
          text: `شهادة تقدير من منصة أثر الخير (${serialCode})`,
          url: saved.uri,
          dialogTitle: "حفظ أو مشاركة الشهادة PDF",
        });
        toast.success("تم إنشاء الشهادة PDF وفتح نافذة المشاركة!");
      } else {
        pdf.save(fileName);
        toast.success("تم تحميل الشهادة بصيغة PDF بنجاح!");
      }
    } catch {
      toast.error("تعذر إنشاء ملف PDF حالياً.");
    } finally {
      setBusyAction(null);
    }
  };

  const handleShareBadge = async () => {
    setBusyAction("share");
    try {
      const canvas = await captureCertificateCanvas();
      if (!canvas) return;
      const dataUrl = canvas.toDataURL("image/png");
      const caption =
        type === "blood"
          ? `تشرفت بالحصول على وسام «بطل العطاء الإنساني» من منصة أثر الخير — فصيلة الدم (${bloodType}). تبرعك قد ينقذ حياة ثلاثة أشخاص بإذن الله.`
          : `تشرفت بالمشاركة في إتمام الختمة الجماعية رقم (${khatmaNumber}) عبر منصة أثر الخير.`;

      if (Capacitor.isNativePlatform()) {
        const { Filesystem, Directory } = await import("@capacitor/filesystem");
        const { Share } = await import("@capacitor/share");
        const saved = await Filesystem.writeFile({
          path: `athar-share-${serialCode}.png`,
          data: dataUrl.split(",")[1],
          directory: Directory.Cache,
        });
        await Share.share({
          title: "وسام العطاء الإنساني — أثر الخير",
          text: caption,
          url: saved.uri,
          dialogTitle: "مشاركة وسام العطاء",
        });
        return;
      }

      if (typeof navigator !== "undefined" && navigator.share) {
        const blob = await (await fetch(dataUrl)).blob();
        const file = new File([blob], `athar-certificate-${serialCode}.png`, { type: "image/png" });
        if (navigator.canShare && navigator.canShare({ files: [file] })) {
          await navigator.share({ title: "وسام العطاء الإنساني", text: caption, files: [file] });
          return;
        }
        await navigator.share({ title: "وسام العطاء الإنساني", text: caption });
        return;
      }

      await navigator.clipboard?.writeText(caption);
      toast.success("تم نسخ نص وسام العطاء للمشاركة!");
    } catch {
      // user cancelled
    } finally {
      setBusyAction(null);
    }
  };

  const renderCertificateMarkup = () => (
    <div
      dir="rtl"
      style={{
        width: "842px",
        height: "595px",
        background: "linear-gradient(135deg, #FDFBF7 0%, #F4ECE0 100%)",
        color: "#0F172A",
        padding: "20px",
        boxSizing: "border-box",
        fontFamily: "CairoLocal, Cairo, sans-serif",
        position: "relative",
        overflow: "hidden",
      }}
    >
      {/* Subtle Centered Islamic Geometric Star Watermark (0.04 opacity) */}
      <svg
        viewBox="0 0 200 200"
        style={{
          position: "absolute",
          top: "50%",
          left: "50%",
          transform: "translate(-50%, -50%)",
          width: "360px",
          height: "360px",
          opacity: 0.04,
          pointerEvents: "none",
        }}
      >
        <g fill="none" stroke="#0B3B24" strokeWidth="2.5">
          <rect x="40" y="40" width="120" height="120" />
          <rect x="40" y="40" width="120" height="120" transform="rotate(45 100 100)" />
          <circle cx="100" cy="100" r="46" />
        </g>
      </svg>

      {/* Outer Emerald Frame */}
      <div
        style={{
          width: "100%",
          height: "100%",
          border: "5px solid #0B3B24",
          padding: "8px",
          boxSizing: "border-box",
          position: "relative",
        }}
      >
        {/* Inner Brushed Gold Frame */}
        <div
          style={{
            width: "100%",
            height: "100%",
            border: "2px solid #C59B27",
            padding: "20px 30px",
            boxSizing: "border-box",
            display: "flex",
            flexDirection: "column",
            justifyContent: "space-between",
            alignItems: "center",
            textAlign: "center",
            position: "relative",
          }}
        >
          {/* 4 Ornate Arabesque Corner Flourishes */}
          {[
            { top: "6px", right: "6px", transform: "none" },
            { top: "6px", left: "6px", transform: "scaleX(-1)" },
            { bottom: "6px", right: "6px", transform: "scaleY(-1)" },
            { bottom: "6px", left: "6px", transform: "scale(-1, -1)" },
          ].map((pos, idx) => (
            <svg
              key={idx}
              viewBox="0 0 36 36"
              style={{ position: "absolute", width: "28px", height: "28px", ...pos }}
            >
              <path
                d="M2 2 H26 M2 2 V26 M8 8 Q18 8 22 18 Q12 18 8 8 Z"
                fill="none"
                stroke="#C59B27"
                strokeWidth="2"
              />
            </svg>
          ))}

          {/* Header Crest + Serial + Dates */}
          <div
            style={{
              width: "100%",
              display: "flex",
              justifyContent: "space-between",
              alignItems: "center",
              borderBottom: "1px solid rgba(197, 155, 39, 0.35)",
              paddingBottom: "10px",
            }}
          >
            <div style={{ display: "flex", alignItems: "center", gap: "10px", textAlign: "right" }}>
              <img
                src="/logo.png"
                alt="أثر الخير"
                width={52}
                height={52}
                style={{
                  borderRadius: "12px",
                  border: "2px solid #C59B27",
                  objectFit: "cover",
                }}
              />
              <div>
                <div style={{ fontSize: "19px", fontWeight: 800, color: "#0B3B24" }}>
                  منصة أثر الخير
                </div>
                <div style={{ fontSize: "11px", fontWeight: 700, color: "#6B5B45" }}>
                  صدقة جارية • شبكة بنك الدم الإنسانية
                </div>
              </div>
            </div>

            <div style={{ textAlign: "left", lineHeight: 1.5 }}>
              <div style={{ fontSize: "11px", fontWeight: 700, color: "#0B3B24" }}>
                رقم التوثيق:{" "}
                <span dir="ltr" style={{ color: "#9A7414" }}>
                  {serialCode}
                </span>
              </div>
              <div style={{ fontSize: "10px", color: "#475569" }}>
                {dates.hijri ? `${dates.hijri} • ` : ""}
                {dates.gregorian}
              </div>
            </div>
          </div>

          {/* Gold Ribbon Title */}
          <div
            style={{
              background: "linear-gradient(90deg, #B5891C 0%, #DFBD5E 50%, #B5891C 100%)",
              color: "#0B3B24",
              fontSize: "16px",
              fontWeight: 800,
              padding: "6px 28px",
              borderRadius: "999px",
              boxShadow: "0 2px 8px rgba(197, 155, 39, 0.3)",
            }}
          >
            {type === "blood"
              ? "«شهادة شكر وتقدير — وسام بطل العطاء الإنساني»"
              : "«شهادة إتمام ختمة القرآن الكريم — أثر الخير»"}
          </div>

          {/* Opening Tribute + Prominent Donor Name + Blood Emblem */}
          <div style={{ width: "100%", maxWidth: "700px" }}>
            <p
              style={{
                fontSize: "13px",
                fontWeight: 600,
                color: "#334155",
                lineHeight: 1.65,
                margin: "0 0 8px 0",
              }}
            >
              {type === "blood"
                ? "لأن قطرةً من دمك قد تُعيد النبض لقلبٍ ينتظر الحياة، وتمنح أسرةً كاملةً أملاً جديداً؛ تتقدم أسرة منصة «أثر الخير» بخالص الشكر وعظيم الامتنان إلى:"
                : `تبارك منصة «أثر الخير» وتدعو بالقبول والمغفرة لمشاركته المباركة في الختمة الجماعية رقم (${khatmaNumber}):`}
            </p>

            <div
              style={{
                display: "inline-flex",
                alignItems: "center",
                justifyContent: "center",
                gap: "14px",
                padding: "4px 26px 8px",
                borderBottom: "2.5px solid #C59B27",
              }}
            >
              <span
                style={{
                  fontFamily: "AmiriLocal, CairoLocal, serif",
                  fontSize: "34px",
                  fontWeight: 800,
                  color: "#0B3B24",
                  lineHeight: 1.25,
                }}
              >
                {displayName}
              </span>

              {type === "blood" && (
                <span
                  dir="ltr"
                  style={{
                    backgroundColor: "#B91C1C",
                    color: "#FFFFFF",
                    fontSize: "14px",
                    fontWeight: 800,
                    padding: "4px 12px",
                    borderRadius: "10px",
                    border: "1.5px solid #FDE68A",
                  }}
                >
                  {bloodType}
                </span>
              )}
            </div>
          </div>

          {/* Quranic Verse Cartouche */}
          <div
            style={{
              fontFamily: "AmiriLocal, Amiri, serif",
              fontSize: "19px",
              color: "#0B3B24",
              backgroundColor: "rgba(255, 255, 255, 0.78)",
              border: "1.5px solid #C59B27",
              borderRadius: "12px",
              padding: "8px 22px",
              maxWidth: "700px",
              lineHeight: 1.7,
            }}
          >
            {type === "blood"
              ? "﴿وَمَنْ أَحْيَاهَا فَكَأَنَّمَا أَحْيَا النَّاسَ جَمِيعًا﴾ — سورة المائدة"
              : "اللهم اجعل القرآن العظيم ربيع قلوبنا ونور صدورنا، وتقبل هذا العمل صدقة جارية."}
          </div>

          {/* Motivational Footer Quote */}
          <p
            style={{
              fontSize: "11.5px",
              fontWeight: 600,
              color: "#334155",
              maxWidth: "690px",
              lineHeight: 1.65,
              margin: 0,
            }}
          >
            {type === "blood"
              ? "تبرعك الواحد يسهم بإذن الله في إنقاذ حياة ثلاثة أشخاص.. جزاك الله خير الجزاء، وبارك في صحتك وعمرك، وجعل عطاءك في ميزان حسناتك وصدقةً جاريةً لا ينقطع أثرها."
              : "نسأل الله أن يكتب لك بكل حرفٍ حسنة، وأن يجعل هذا الختم نوراً وبركةً وصدقةً جاريةً عن روح أبي سلامة عبدالمهدي وأختي حنان سلامة."}
          </p>

          {/* Official Rosette Seal & Signature Block */}
          <div
            style={{
              width: "100%",
              display: "flex",
              justifyContent: "space-between",
              alignItems: "center",
              paddingTop: "4px",
            }}
          >
            <div style={{ textAlign: "right" }}>
              <div style={{ fontSize: "12px", fontWeight: 800, color: "#0B3B24" }}>
                إدارة منصة أثر الخير
              </div>
              <div style={{ fontSize: "10px", color: "#64748B" }}>
                تطبيق خيري مجاني 100% لوجه الله تعالى
              </div>
            </div>

            {/* Metallic Gold Circular Rosette Seal */}
            <div
              style={{
                display: "flex",
                alignItems: "center",
                gap: "8px",
                background: "linear-gradient(135deg, #0B3B24 0%, #0F5132 100%)",
                color: "#FDE68A",
                border: "2px solid #C59B27",
                borderRadius: "999px",
                padding: "6px 16px",
                fontSize: "11px",
                fontWeight: 800,
              }}
            >
              <span>✦</span>
              <span>وسام العطاء الإنساني • أثر الخير</span>
              <span>✦</span>
            </div>
          </div>
        </div>
      </div>
    </div>
  );

  return (
    <div className="space-y-4">
      {/* Editable Donor Name Field */}
      <div className="space-y-1.5">
        <label className="block text-xs font-extrabold text-[#0B3B24] dark:text-[#6EE7B7]">
          {type === "blood" ? "اسم المتبرع في الشهادة" : "اسم القارئ في الشهادة"}
        </label>
        <input
          type="text"
          value={editableName}
          onChange={(e) => setEditableName(e.target.value)}
          placeholder={type === "blood" ? "اكتب اسمك الكامل كما سيظهر في الشهادة" : "اسم القارئ"}
          className="w-full rounded-xl border border-[#D4AF37]/50 bg-[#FAF6EE] dark:bg-slate-900 px-3.5 py-2.5 text-sm font-bold text-[#0F172A] dark:text-white"
        />
      </div>

      {/* Live Responsive Scaled Preview (842:595 Landscape Aspect) */}
      <div
        ref={previewWrapRef}
        dir="ltr"
        className="w-full aspect-[842/595] overflow-hidden rounded-2xl border border-[#D4AF37]/50 shadow-md bg-[#FDFBF7]"
      >
        <div
          style={{
            width: "842px",
            height: "595px",
            transform: `scale(${previewScale})`,
            transformOrigin: "top left",
          }}
        >
          {renderCertificateMarkup()}
        </div>
      </div>

      {/* Unscaled Off-screen Clone for Crisp scale:3 Export */}
      <div className="overflow-hidden h-0 w-0 pointer-events-none" aria-hidden="true">
        <div ref={exportRef}>{renderCertificateMarkup()}</div>
      </div>

      {/* 3 Action Buttons */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
        <button
          type="button"
          onClick={handleExportPng}
          disabled={busyAction !== null}
          className="inline-flex items-center justify-center gap-1.5 rounded-xl bg-[#0F5132] text-white text-xs font-bold min-h-[44px] px-3 cursor-pointer disabled:opacity-60"
        >
          {busyAction === "png" ? (
            <Loader2 className="w-4 h-4 animate-spin" />
          ) : (
            <ImageDown className="w-4 h-4 text-[#D4AF37]" />
          )}
          <span>حفظ الشهادة كصورة عالية الدقة (PNG)</span>
        </button>

        <button
          type="button"
          onClick={handleExportPdf}
          disabled={busyAction !== null}
          className="inline-flex items-center justify-center gap-1.5 rounded-xl bg-[#C59B27] text-[#0F172A] text-xs font-extrabold min-h-[44px] px-3 cursor-pointer disabled:opacity-60"
        >
          {busyAction === "pdf" ? (
            <Loader2 className="w-4 h-4 animate-spin" />
          ) : (
            <FileDown className="w-4 h-4" />
          )}
          <span>تحميل الشهادة بصيغة (PDF)</span>
        </button>

        <button
          type="button"
          onClick={handleShareBadge}
          disabled={busyAction !== null}
          className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-[#D4AF37] bg-[#FAF6EE] dark:bg-slate-900 text-[#0B3B24] dark:text-[#FDE68A] text-xs font-extrabold min-h-[44px] px-3 cursor-pointer disabled:opacity-60"
        >
          {busyAction === "share" ? (
            <Loader2 className="w-4 h-4 animate-spin" />
          ) : (
            <Share2 className="w-4 h-4 text-[#C59B27]" />
          )}
          <span>مشاركة وسام العطاء</span>
        </button>
      </div>
    </div>
  );
}
