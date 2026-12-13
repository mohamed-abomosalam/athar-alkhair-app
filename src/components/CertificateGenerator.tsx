"use client";

import { useMemo, useRef, useState } from "react";
import { Capacitor } from "@capacitor/core";
import html2canvas from "html2canvas";
import { jsPDF } from "jspdf";
import { Award, FileDown, Loader2 } from "lucide-react";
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
  const certRef = useRef<HTMLDivElement>(null);
  const [generating, setGenerating] = useState(false);

  const serialCode = useMemo(() => {
    const rand = Math.floor(1000 + Math.random() * 9000);
    return `AK-2026-${rand}`;
  }, []);

  const todayFormatted = useMemo(
    () =>
      new Intl.DateTimeFormat("ar-EG", {
        year: "numeric",
        month: "long",
        day: "numeric",
      }).format(new Date()),
    []
  );

  const displayName = recipientName.trim() || (type === "blood" ? "متبرع أثر الخير" : "قارئ أثر الخير");

  const handleExportPdf = async () => {
    if (!certRef.current) return;
    setGenerating(true);

    try {
      const canvas = await html2canvas(certRef.current, {
        scale: 3,
        useCORS: true,
        backgroundColor: "#FAF8F5",
      });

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

        const dataUri = pdf.output("datauristring");
        const base64Data = dataUri.split(",")[1];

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
      setGenerating(false);
    }
  };

  return (
    <div className="space-y-3">
      {/* Off-screen high-res A4 Landscape Certificate Template (pure hex/rgb for html2canvas) */}
      <div className="overflow-hidden h-0 w-0 pointer-events-none" aria-hidden="true">
        <div
          ref={certRef}
          dir="rtl"
          style={{
            width: "1122px",
            height: "794px",
            backgroundColor: "#FAF8F5",
            color: "#1A1F1C",
            padding: "36px",
            boxSizing: "border-box",
            fontFamily: "CairoLocal, Cairo, sans-serif",
            position: "relative",
          }}
        >
          <div
            style={{
              width: "100%",
              height: "100%",
              border: "6px solid #0B3B2E",
              padding: "14px",
              boxSizing: "border-box",
              backgroundColor: "#FFFFFF",
            }}
          >
            <div
              style={{
                width: "100%",
                height: "100%",
                border: "2px solid #C5A059",
                padding: "36px 48px",
                boxSizing: "border-box",
                display: "flex",
                flexDirection: "column",
                justifyContent: "space-between",
                alignItems: "center",
                textAlign: "center",
              }}
            >
              {/* Top Emblem */}
              <div
                style={{
                  width: "100%",
                  display: "flex",
                  justifyContent: "space-between",
                  alignItems: "center",
                }}
              >
                <div style={{ textAlign: "right" }}>
                  <div style={{ fontSize: "22px", fontWeight: 800, color: "#0B3B2E" }}>
                    منصة أثر الخير
                  </div>
                  <div style={{ fontSize: "13px", color: "#57534E" }}>
                    صدقة جارية • مجانية وخالية من الإعلانات
                  </div>
                </div>

                <img
                  src="/logo.png"
                  alt="Logo"
                  width={84}
                  height={84}
                  style={{
                    borderRadius: "16px",
                    border: "2px solid #C5A059",
                    objectFit: "cover",
                  }}
                />

                <div style={{ textAlign: "left" }}>
                  <div style={{ fontSize: "13px", color: "#57534E" }}>رقم التحقق</div>
                  <div
                    dir="ltr"
                    style={{ fontSize: "15px", fontWeight: 700, color: "#0B3B2E" }}
                  >
                    {serialCode}
                  </div>
                </div>
              </div>

              {/* Main Title */}
              <div>
                <div
                  style={{
                    fontSize: "16px",
                    fontWeight: 700,
                    color: "#C5A059",
                    marginBottom: "8px",
                  }}
                >
                  {type === "blood"
                    ? "شهادة شكر وتقدير — بطل العطاء"
                    : "شهادة إتمام ختمة القرآن الكريم"}
                </div>
                <div style={{ fontSize: "20px", color: "#57534E", marginBottom: "14px" }}>
                  {type === "blood"
                    ? "تتقدم أسرة منصة أثر الخير بخالص الشكر والتقدير إلى"
                    : "تبارك منصة أثر الخير وتدعو بالقبول والمغفرة للقارئ الكريم"}
                </div>

                <div
                  style={{
                    fontSize: "42px",
                    fontWeight: 800,
                    color: "#0B3B2E",
                    padding: "10px 32px",
                    borderBottom: "2px solid #C5A059",
                    display: "inline-block",
                  }}
                >
                  {displayName}
                </div>

                {type === "blood" ? (
                  <div style={{ marginTop: "20px", fontSize: "19px", color: "#1A1F1C" }}>
                    تقديراً لمساهمته الإنسانية النبيلة بالتبرع بالدم (فصيلة{" "}
                    <span
                      dir="ltr"
                      style={{
                        backgroundColor: "#B91C1C",
                        color: "#FFFFFF",
                        padding: "2px 12px",
                        borderRadius: "8px",
                        fontWeight: 800,
                      }}
                    >
                      {bloodType}
                    </span>
                    ) إنقاذاً للأرواح لوجه الله تعالى.
                  </div>
                ) : (
                  <div style={{ marginTop: "20px", fontSize: "19px", color: "#1A1F1C" }}>
                    لمشاركته المباركة في إتمام <strong>الختمة الجماعية رقم ({khatmaNumber})</strong>{" "}
                    المهداة صدقة جارية عن روح أبي سلامة عبدالمهدي وأختي حنان سلامة.
                  </div>
                )}
              </div>

              {/* Quote / Dua */}
              <div
                style={{
                  fontFamily: "AmiriLocal, Amiri, serif",
                  fontSize: "24px",
                  color: "#0B3B2E",
                  backgroundColor: "#FAF8F5",
                  border: "1px solid #C5A059",
                  borderRadius: "14px",
                  padding: "14px 28px",
                  maxWidth: "850px",
                }}
              >
                {type === "blood"
                  ? "﴿ وَمَنْ أَحْيَاهَا فَكَأَنَّمَا أَحْيَا النَّاسَ جَمِيعًا ﴾ — سورة المائدة"
                  : "اللهم اجعل القرآن العظيم ربيع قلوبنا ونور صدورنا، وتقبل هذا العمل صدقة جارية لوجهك الكريم."}
              </div>

              {/* Footer */}
              <div
                style={{
                  width: "100%",
                  display: "flex",
                  justifyContent: "space-between",
                  alignItems: "center",
                  borderTop: "1px solid #E7E5E4",
                  paddingTop: "14px",
                  fontSize: "14px",
                  color: "#57534E",
                }}
              >
                <span>تاريخ الإصدار: {todayFormatted}</span>
                <span>إدارة منصة أثر الخير — محمد سلامة</span>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Action Button */}
      <button
        type="button"
        onClick={handleExportPdf}
        disabled={generating}
        className="w-full inline-flex items-center justify-center gap-2 rounded-xl bg-[#C5A059] hover:bg-[#b58f48] text-[#1A1F1C] text-xs sm:text-sm font-bold px-4 min-h-[44px] transition-colors cursor-pointer disabled:opacity-60"
      >
        {generating ? (
          <Loader2 className="w-4 h-4 animate-spin" strokeWidth={1.5} />
        ) : (
          <Award className="w-4 h-4" strokeWidth={1.5} />
        )}
        <span>
          {type === "blood"
            ? "إصدار شهادة متبرع PDF فاخرة"
            : "إصدار شهادة إتمام الختمة PDF"}
        </span>
        <FileDown className="w-4 h-4" strokeWidth={1.5} />
      </button>
    </div>
  );
}
