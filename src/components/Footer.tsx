"use client";

import { useState } from "react";
import Link from "next/link";
import { Heart, Phone, MessageCircle, ShieldCheck } from "lucide-react";
import { BrandLogo } from "./BrandLogo";
import { DECEASED_PRAYERS, SADAQAH_DEDICATION_TEXT } from "@/lib/islamic-data";
import { toast } from "sonner";

export function Footer() {
  const [prayerIdx, setPrayerIdx] = useState(0);

  const handlePrayClick = () => {
    const current = DECEASED_PRAYERS[prayerIdx];
    setPrayerIdx((prev) => (prev + 1) % DECEASED_PRAYERS.length);
    toast.success("آمين — تقبل الله دعاءكم", {
      description: current,
    });
  };

  return (
    <footer className="mt-16 border-t border-stone-200 dark:border-[#1E3A32] bg-white dark:bg-[#0F211C] pb-24 lg:pb-10 transition-colors">
      <div className="max-w-6xl mx-auto px-4 py-10 space-y-8">
        <div className="rounded-2xl bg-[#FAF8F5] dark:bg-[#071310] border border-[#C5A059]/40 dark:border-[#1E3A32] p-6 sm:p-8 text-center">
          <div className="flex justify-center mb-3">
            <BrandLogo size={52} />
          </div>
          <p className="font-amiri text-xl sm:text-2xl text-[#0B3B2E] dark:text-[#E2C275] leading-relaxed">
            {SADAQAH_DEDICATION_TEXT}
          </p>
          <p className="font-amiri text-sm sm:text-base text-stone-600 dark:text-stone-300 mt-2 max-w-2xl mx-auto leading-relaxed">
            {DECEASED_PRAYERS[prayerIdx]}
          </p>
          <div className="mt-4 flex flex-wrap items-center justify-center gap-3">
            <button
              type="button"
              onClick={handlePrayClick}
              className="inline-flex items-center gap-2 rounded-xl bg-[#0B3B2E] dark:bg-[#10B981] hover:opacity-90 text-white dark:text-[#071310] text-sm font-semibold px-5 min-h-[44px] transition-opacity cursor-pointer"
            >
              <Heart className="w-4 h-4 text-[#C5A059] dark:text-[#071310]" strokeWidth={1.5} />
              <span>ادعُ لهما الآن</span>
            </button>
            <Link
              href="/quran"
              className="inline-flex items-center gap-2 rounded-xl border border-stone-300 dark:border-[#1E3A32] bg-white dark:bg-[#0F211C] hover:bg-stone-100 dark:hover:bg-[#163029] text-stone-800 dark:text-stone-100 text-sm font-semibold px-4 min-h-[44px] transition-colors"
            >
              <span>المشاركة في الختمة الجماعية</span>
            </Link>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4 items-center rounded-2xl border border-stone-200 dark:border-[#1E3A32] bg-[#FAF8F5] dark:bg-[#071310] p-5">
          <div className="space-y-1.5">
            <div className="inline-flex items-center gap-1.5 text-xs font-bold text-[#0B3B2E] dark:text-[#10B981] bg-[#0B3B2E]/10 dark:bg-[#10B981]/15 px-2.5 py-1 rounded-lg">
              <ShieldCheck className="w-3.5 h-3.5" strokeWidth={1.5} />
              <span>تطبيق مجاني 100% وخالٍ من الإعلانات للأبد — لوجه الله تعالى</span>
            </div>
            <p className="text-sm font-bold text-stone-900 dark:text-[#F1F5F3] pt-1">
              تطوير وبرمجة: محمد سلامة (Mohamed Salama)
            </p>
            <p className="text-xs text-stone-600 dark:text-stone-400">
              مخصص لجمهورية مصر العربية (جميع المحافظات الـ 27 والمراكز والقرى)
            </p>
          </div>

          <div className="flex flex-wrap md:justify-end gap-2.5">
            <a
              href="tel:+201063864546"
              className="inline-flex items-center gap-2 rounded-xl border border-stone-300 dark:border-[#1E3A32] bg-white dark:bg-[#0F211C] hover:bg-stone-100 dark:hover:bg-[#163029] text-stone-800 dark:text-stone-100 text-xs sm:text-sm font-semibold px-4 min-h-[44px] transition-colors"
            >
              <Phone className="w-4 h-4 text-[#0B3B2E] dark:text-[#10B981]" strokeWidth={1.5} />
              <span dir="ltr">01063864546</span>
            </a>
            <a
              href="https://wa.me/201063864546"
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-2 rounded-xl bg-[#0B3B2E] dark:bg-[#10B981] text-white dark:text-[#071310] text-xs sm:text-sm font-semibold px-4 min-h-[44px] transition-opacity hover:opacity-90"
            >
              <MessageCircle className="w-4 h-4 text-[#C5A059] dark:text-[#071310]" strokeWidth={1.5} />
              <span>واتساب المطور</span>
            </a>
          </div>
        </div>

        <div className="text-center text-xs text-stone-500 dark:text-stone-400">
          © {new Date().getFullYear()} منصة أثر الخير (V3.0) — صدقة جارية.
        </div>
      </div>
    </footer>
  );
}
