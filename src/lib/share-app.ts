import { Capacitor } from "@capacitor/core";
import { toast } from "sonner";

const SHARE_MESSAGE =
  "تطبيق «أثر الخير» — صدقة جارية مجانية 100% وخالية من الإعلانات:\n" +
  "• المصحف الشريف والتفسير الميسر أوفلاين\n" +
  "• الرقية الشرعية الكاملة وأذكار المسلم\n" +
  "• مواقيت الصلاة وبوصلة القبلة وبنك الدم الخيري\n\n" +
  "انشره بنية الصدقة الجارية:\nhttps://athar-alkhair-app.vercel.app";

export async function shareAtharApp() {
  try {
    if (Capacitor.isNativePlatform()) {
      const { Share } = await import("@capacitor/share");
      await Share.share({
        title: "تطبيق أثر الخير — صدقة جارية",
        text: SHARE_MESSAGE,
        url: "https://athar-alkhair-app.vercel.app",
        dialogTitle: "مشاركة التطبيق كصدقة جارية",
      });
      return;
    }

    if (typeof navigator !== "undefined" && navigator.share) {
      await navigator.share({
        title: "تطبيق أثر الخير — صدقة جارية",
        text: SHARE_MESSAGE,
        url: "https://athar-alkhair-app.vercel.app",
      });
      return;
    }

    if (typeof navigator !== "undefined" && navigator.clipboard) {
      await navigator.clipboard.writeText(SHARE_MESSAGE);
      toast.success("تم نسخ رسالة مشاركة التطبيق كصدقة جارية!");
    }
  } catch {
    // user cancelled share sheet
  }
}
