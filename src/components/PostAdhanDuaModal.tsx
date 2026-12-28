"use client";

import { useEffect, useState } from "react";
import { usePathname } from "next/navigation";
import { AnimatePresence, motion } from "framer-motion";
import { VolumeX, Sparkles, X } from "lucide-react";
import { stopAdhanPreview } from "@/lib/adhan-audio-player";

export function PostAdhanDuaModal() {
  const [open, setOpen] = useState(false);
  const pathname = usePathname();

  useEffect(() => {
    stopAdhanPreview(false);
  }, [pathname]);

  useEffect(() => {
    const handleStopped = () => setOpen(true);
    window.addEventListener("athar:adhan-stopped", handleStopped);
    return () => window.removeEventListener("athar:adhan-stopped", handleStopped);
  }, []);

  return (
    <AnimatePresence>
      {open && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          onClick={() => setOpen(false)}
          className="fixed inset-0 z-[115] bg-black/55 backdrop-blur-sm flex items-center justify-center p-4"
        >
          <motion.div
            initial={{ opacity: 0, scale: 0.95, y: 12 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.95, y: 12 }}
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-md rounded-3xl bg-white dark:bg-[#0F211C] border border-[#C5A059]/50 p-6 space-y-4 shadow-2xl text-center"
          >
            <div className="flex items-center justify-between">
              <div className="inline-flex items-center gap-1.5 text-xs font-extrabold text-[#0B4F3B] dark:text-[#10B981]">
                <VolumeX className="w-4 h-4 text-[#C5A059]" />
                <span>تم إيقاف صوت الأذان</span>
              </div>
              <button
                type="button"
                onClick={() => setOpen(false)}
                aria-label="إغلاق"
                className="p-1.5 rounded-lg hover:bg-stone-100 dark:hover:bg-[#1E3A32] cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="rounded-2xl bg-[#FAF8F5] dark:bg-[#071310] border border-[#C5A059]/40 p-4 space-y-2">
              <div className="inline-flex items-center gap-1.5 text-xs font-bold text-[#B8860B] dark:text-[#FDE68A]">
                <Sparkles className="w-4 h-4" />
                <span>دعاء ما بعد الأذان</span>
              </div>
              <p className="font-amiri text-lg sm:text-xl leading-loose text-[#111827] dark:text-[#F9FAFB]">
                اللَّهُمَّ رَبَّ هَذِهِ الدَّعْوَةِ التَّامَّةِ، وَالصَّلَاةِ الْقَائِمَةِ، آتِ مُحَمَّدًا الْوَسِيلَةَ وَالْفَضِيلَةَ، وَابْعَثْهُ مَقَامًا مَحْمُودًا الَّذِي وَعَدْتَهُ.
              </p>
            </div>

            <button
              type="button"
              onClick={() => setOpen(false)}
              className="w-full rounded-xl bg-[#0B4F3B] dark:bg-[#10B981] text-white dark:text-[#090F0D] text-sm font-bold min-h-[44px] cursor-pointer"
            >
              آمين — تقبل الله منا ومنكم
            </button>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
