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
    <footer className="mt-16 border-t border-stone-200 bg-white pb-24 md:pb-10">
      <div className="max-w-6xl mx-auto px-4 py-10 space-y-8">
        {/* Sadaqah Jariyah Dedication Card */}
        <div className="rounded-2xl bg-[#FAF8F5] border border-[#C5A059]/40 p-6 sm:p-8 text-center">
          <div className="flex justify-center mb-3">
            <BrandLogo size={52} />
          </div>
          <p className="font-amiri text-xl sm:text-2xl text-[#0F4C3A] leading-relaxed">
            {SADAQAH_DEDICATION_TEXT}
          </p>
          <p className="font-amiri text-sm sm:text-base text-stone-600 mt-2 max-w-2xl mx-auto leading-relaxed">
            {DECEASED_PRAYERS[prayerIdx]}
          </p>
          <div className="mt-4 flex flex-wrap items-center justify-center gap-3">
            <button
              onClick={handlePrayClick}
              className="inline-flex items-center gap-2 rounded-xl bg-[#0F4C3A] hover:bg-[#0B3A2C] text-white text-sm font-semibold px-5 py-2.5 transition-colors cursor-pointer"
            >
              <Heart className="w-4 h-4 text-[#C5A059]" strokeWidth={1.5} />
              <span>ادعُ لهما الآن</span>
            </button>
            <Link
              href="/quran"
              className="inline-flex items-center gap-2 rounded-xl border border-stone-300 bg-white hover:bg-stone-100 text-stone-800 text-sm font-semibold px-4 py-2.5 transition-colors"
            >
              <span>المشاركة في الختمة الجماعية</span>
            </Link>
          </div>
        </div>

        {/* Developer & Pledge Card */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4 items-center rounded-2xl border border-stone-200 bg-[#FAF8F5] p-5">
          <div className="space-y-1.5">
            <div className="inline-flex items-center gap-1.5 text-xs font-bold text-[#0F4C3A] bg-[#0F4C3A]/10 px-2.5 py-1 rounded-lg">
              <ShieldCheck className="w-3.5 h-3.5" strokeWidth={1.5} />
              <span>تطبيق مجاني 100% وخالٍ من الإعلانات للأبد — لوجه الله تعالى</span>
            </div>
            <p className="text-sm font-bold text-stone-900 pt-1">
              تطوير وبرمجة: محمد سلامة (Mohamed Salama)
            </p>
            <p className="text-xs text-stone-600">
              مخصص لجمهورية مصر العربية (جميع المحافظات الـ 27 والمراكز والقرى)
            </p>
          </div>

          <div className="flex flex-wrap md:justify-end gap-2.5">
            <a
              href="tel:+201063864546"
              className="inline-flex items-center gap-2 rounded-xl border border-stone-300 bg-white hover:bg-stone-100 text-stone-800 text-xs sm:text-sm font-semibold px-4 py-2.5 transition-colors"
            >
              <Phone className="w-4 h-4 text-[#0F4C3A]" strokeWidth={1.5} />
              <span dir="ltr">01063864546</span>
            </a>
            <a
              href="https://wa.me/201063864546"
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-2 rounded-xl bg-[#0F4C3A] hover:bg-[#0B3A2C] text-white text-xs sm:text-sm font-semibold px-4 py-2.5 transition-colors"
            >
              <MessageCircle className="w-4 h-4 text-[#C5A059]" strokeWidth={1.5} />
              <span>واتساب المطور</span>
            </a>
          </div>
        </div>

        <div className="text-center text-xs text-stone-500">
          © {new Date().getFullYear()} منصة أثر الخير — صدقة جارية. جميع الحقوق مفتوحة لعمل الخير.
        </div>
      </div>
    </footer>
  );
}
