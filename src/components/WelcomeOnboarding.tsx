"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { AnimatePresence, motion } from "framer-motion";
import { Heart, UserPlus, Compass, X, ShieldCheck } from "lucide-react";
import { toast } from "sonner";
import { BrandLogo } from "./BrandLogo";
import { DECEASED_PRAYERS, SADAQAH_DEDICATION_TEXT } from "@/lib/islamic-data";

export function WelcomeOnboarding() {
  const router = useRouter();
  const [visible, setVisible] = useState(false);
  const [prayerIndex, setPrayerIndex] = useState(0);

  useEffect(() => {
    if (typeof window === "undefined") return;
    const done = localStorage.getItem("athar_onboarding_done");
    if (!done) {
      setVisible(true);
    }

    const handleOpen = () => setVisible(true);
    window.addEventListener("athar:open-onboarding", handleOpen);
    return () => window.removeEventListener("athar:open-onboarding", handleOpen);
  }, []);

  const dismissAsGuest = () => {
    localStorage.setItem("athar_onboarding_done", "guest");
    setVisible(false);
  };

  const goToDonorAccount = () => {
    localStorage.setItem("athar_onboarding_done", "account");
    setVisible(false);
    router.push("/blood#donor-auth");
  };

  const handlePrayNow = () => {
    const prayer = DECEASED_PRAYERS[prayerIndex];
    setPrayerIndex((prev) => (prev + 1) % DECEASED_PRAYERS.length);
    toast.success("تقبل الله دعاءكم — جزاكم الله خيراً", {
      description: prayer,
    });
  };

  return (
    <AnimatePresence>
      {visible && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          className="fixed inset-0 z-[95] flex items-center justify-center bg-black/55 backdrop-blur-sm p-4"
        >
          <motion.div
            initial={{ opacity: 0, scale: 0.96, y: 12 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.96, y: 12 }}
            transition={{ duration: 0.25 }}
            className="relative w-full max-w-xl rounded-3xl bg-white dark:bg-[#0F211C] border border-[#C5A059]/50 dark:border-[#1E3A32] shadow-2xl p-6 sm:p-8 text-center max-h-[92vh] overflow-y-auto"
          >
            <button
              type="button"
              onClick={dismissAsGuest}
              aria-label="إغلاق"
              className="absolute top-4 left-4 p-1.5 rounded-lg text-stone-500 hover:bg-stone-100 cursor-pointer"
            >
              <X className="w-5 h-5" strokeWidth={1.5} />
            </button>

            <div className="flex flex-col items-center gap-4">
              <BrandLogo size={74} className="shadow-sm border-[#C5A059]/50" />

              <div className="space-y-1">
                <span className="inline-flex items-center gap-1.5 text-[11px] font-bold text-[#0B4F3B] bg-[#0B4F3B]/10 dark:text-[#6EE7B7] dark:bg-[#1A2E27] px-3 py-1 rounded-full">
                  <ShieldCheck className="w-3.5 h-3.5" strokeWidth={1.5} />
                  <span>أثر الخير — صدقة جارية • مجاني 100% وخالٍ من الإعلانات</span>
                </span>
                <h2 className="text-2xl sm:text-3xl font-extrabold text-[#0B3B2E] dark:text-[#10B981] pt-1">
                  مرحباً بك في أثر الخير
                </h2>
              </div>

              <div className="w-full rounded-2xl bg-[#FAF8F5] dark:bg-[#071310] border border-stone-200 dark:border-[#1E3A32] p-4 sm:p-5 space-y-3">
                <p className="font-amiri text-lg sm:text-xl leading-relaxed text-[#0B3B2E] dark:text-[#E2C275]">
                  {SADAQAH_DEDICATION_TEXT}
                </p>
                <p className="text-xs sm:text-sm text-stone-600 dark:text-stone-300 leading-relaxed">
                  أُنشئ هذا التطبيق ليكون رفيق المسلم اليومي (القرآن الكريم والتفسير الميسر أوفلاين،
                  مواقيت الصلاة والأذان، إذاعة القرآن الكريم، الأذكار)، وشريان حياة
                  لربط المتبرعين بالدم بالمحتاجين في كل مكان.
                </p>
                <button
                  type="button"
                  onClick={handlePrayNow}
                  className="inline-flex items-center justify-center gap-2 rounded-xl bg-white border border-[#C5A059]/50 hover:bg-stone-100 text-[#0F4C3A] font-bold px-4 py-2 text-xs sm:text-sm transition-colors cursor-pointer"
                >
                  <Heart className="w-4 h-4 text-[#B91C1C]" strokeWidth={1.5} />
                  <span>ادعُ لهما الآن</span>
                </button>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 w-full pt-1">
                <button
                  type="button"
                  onClick={goToDonorAccount}
                  className="inline-flex items-center justify-center gap-2 rounded-xl bg-[#0F4C3A] hover:bg-[#0B3A2C] text-white font-bold px-4 py-3 text-sm transition-colors cursor-pointer"
                >
                  <UserPlus className="w-4 h-4 text-[#C5A059]" strokeWidth={1.5} />
                  <span>تسجيل الدخول / حساب متبرع</span>
                </button>
                <button
                  type="button"
                  onClick={dismissAsGuest}
                  className="inline-flex items-center justify-center gap-2 rounded-xl border border-stone-300 bg-white hover:bg-stone-100 text-stone-800 font-bold px-4 py-3 text-sm transition-colors cursor-pointer"
                >
                  <Compass className="w-4 h-4 text-[#0F4C3A]" strokeWidth={1.5} />
                  <span>الدخول كضيف (تصفح كامل)</span>
                </button>
              </div>
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
