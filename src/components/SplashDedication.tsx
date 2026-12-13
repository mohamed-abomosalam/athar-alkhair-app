"use client";

import { useEffect, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { Heart, Sparkles, X } from "lucide-react";
import { BrandLogo } from "./BrandLogo";
import { DECEASED_PRAYERS, SADAQAH_DEDICATION_TEXT } from "@/lib/islamic-data";
import { toast } from "sonner";

export function SplashDedication() {
  const [visible, setVisible] = useState(false);
  const [prayerIndex, setPrayerIndex] = useState(0);

  useEffect(() => {
    if (typeof window === "undefined") return;
    const seen = sessionStorage.getItem("athar_splash_seen");
    if (!seen) {
      setVisible(true);
    }
  }, []);

  const closeSplash = () => {
    sessionStorage.setItem("athar_splash_seen", "1");
    setVisible(false);
  };

  const handlePrayNow = () => {
    const nextIdx = (prayerIndex + 1) % DECEASED_PRAYERS.length;
    setPrayerIndex(nextIdx);
    toast.success("تقبل الله دعاءكم — جزاكم الله خيراً", {
      description: DECEASED_PRAYERS[prayerIndex],
    });
  };

  return (
    <AnimatePresence>
      {visible && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          className="fixed inset-0 z-50 flex items-center justify-center bg-stone-950/60 backdrop-blur-sm p-4"
        >
          <motion.div
            initial={{ opacity: 0, scale: 0.96, y: 10 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.96, y: 10 }}
            transition={{ duration: 0.25 }}
            className="relative w-full max-w-lg rounded-2xl bg-[#FAF8F5] border border-[#C5A059]/40 shadow-2xl p-6 sm:p-8 text-center"
          >
            <button
              onClick={closeSplash}
              aria-label="دخول للمنصة"
              className="absolute top-4 left-4 p-1.5 rounded-lg text-stone-500 hover:bg-stone-200/70 transition-colors cursor-pointer"
            >
              <X className="w-5 h-5" strokeWidth={1.5} />
            </button>

            <div className="flex flex-col items-center gap-4">
              <BrandLogo size={76} className="shadow-md border-[#C5A059]/50" />

              <div>
                <h2 className="text-2xl font-bold text-[#0F4C3A]">أثر الخير</h2>
                <p className="text-xs text-stone-500 mt-0.5">
                  منصة خيرية مصرية مجانية 100% وخالية من الإعلانات
                </p>
              </div>

              <div className="w-full rounded-xl bg-white border border-stone-200 p-4 sm:p-5">
                <p className="font-amiri text-lg sm:text-xl leading-relaxed text-[#0F4C3A]">
                  {SADAQAH_DEDICATION_TEXT}
                </p>
                <p className="font-amiri text-sm sm:text-base text-stone-600 mt-3 pt-3 border-t border-stone-100 leading-relaxed">
                  &ldquo;{DECEASED_PRAYERS[prayerIndex]}&rdquo;
                </p>
              </div>

              <div className="flex flex-col sm:flex-row items-center justify-center gap-3 w-full mt-1">
                <button
                  onClick={handlePrayNow}
                  className="w-full sm:w-auto inline-flex items-center justify-center gap-2 rounded-xl bg-[#0F4C3A] hover:bg-[#0B3A2C] text-white font-semibold px-5 py-2.5 text-sm transition-colors cursor-pointer"
                >
                  <Heart className="w-4 h-4 text-[#C5A059]" strokeWidth={1.5} />
                  <span>ادعُ لهما الآن</span>
                </button>
                <button
                  onClick={closeSplash}
                  className="w-full sm:w-auto inline-flex items-center justify-center gap-2 rounded-xl border border-stone-300 bg-white hover:bg-stone-100 text-stone-800 font-semibold px-5 py-2.5 text-sm transition-colors cursor-pointer"
                >
                  <Sparkles className="w-4 h-4 text-[#0F4C3A]" strokeWidth={1.5} />
                  <span>الدخول إلى المنصة</span>
                </button>
              </div>
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
