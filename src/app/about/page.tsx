"use client";

import { useState } from "react";
import Link from "next/link";
import { Heart, Phone, MessageCircle, ShieldCheck, Code2 } from "lucide-react";
import { toast } from "sonner";
import { BrandLogo } from "@/components/BrandLogo";
import { DECEASED_PRAYERS, SADAQAH_DEDICATION_TEXT } from "@/lib/islamic-data";

export default function AboutPage() {
  const [prayerIdx, setPrayerIdx] = useState(0);
  const [vTaps, setVTaps] = useState(0);

  const handleVersionTap = () => {
    const next = vTaps + 1;
    if (next >= 7) {
      setVTaps(0);
      window.dispatchEvent(new CustomEvent("athar:open-owner-panel"));
    } else {
      setVTaps(next);
    }
  };

  const handlePray = () => {
    const current = DECEASED_PRAYERS[prayerIdx];
    setPrayerIdx((prev) => (prev + 1) % DECEASED_PRAYERS.length);
    toast.success("آمين — جزاكم الله خيراً", { description: current });
  };

  return (
    <div className="space-y-8 max-w-4xl mx-auto">
      <div className="rounded-3xl bg-white dark:bg-[#0F211C] border border-stone-200 dark:border-[#1E3A32] p-6 sm:p-10 text-center space-y-5">
        <div className="flex justify-center">
          <BrandLogo size={84} className="border-[#C5A059]/50 shadow-sm" />
        </div>

        <div>
          <h1 className="text-3xl font-extrabold text-[#0B3B2E] dark:text-[#10B981]">عن منصة أثر الخير</h1>
          <p className="text-sm text-stone-600 dark:text-stone-300 mt-1">
            أثر الخير — صدقة جارية لوجه الله تعالى
          </p>
        </div>

        <div className="rounded-2xl bg-[#FAF8F5] dark:bg-[#071310] border border-[#C5A059]/40 dark:border-[#1E3A32] p-6 space-y-3">
          <p className="font-amiri text-2xl text-[#0B3B2E] dark:text-[#E2C275] leading-relaxed">
            {SADAQAH_DEDICATION_TEXT}
          </p>
          <p className="font-amiri text-base text-stone-700 dark:text-stone-300 leading-relaxed">
            {DECEASED_PRAYERS[prayerIdx]}
          </p>
          <button
            onClick={handlePray}
            className="inline-flex items-center gap-2 rounded-xl bg-[#0F4C3A] hover:bg-[#0B3A2C] text-white text-sm font-bold px-5 py-2.5 cursor-pointer"
          >
            <Heart className="w-4 h-4 text-[#C5A059]" strokeWidth={1.5} />
            <span>ادعُ لهما الآن</span>
          </button>
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
        <div className="rounded-2xl bg-white dark:bg-[#0F211C] border border-stone-200 dark:border-[#1E3A32] p-6 space-y-3">
          <div className="inline-flex items-center gap-2 text-[#0B3B2E] dark:text-[#10B981] font-bold">
            <ShieldCheck className="w-5 h-5" strokeWidth={1.5} />
            <h2>ميثاق المنصة</h2>
          </div>
          <p className="text-base font-bold text-stone-900 dark:text-[#F1F5F3]">
            تطبيق مجاني 100% وخالٍ من الإعلانات للأبد — لوجه الله تعالى
          </p>
          <p className="text-sm text-stone-600 dark:text-stone-300 leading-relaxed">
            صُممت المنصة لتكون رفيقاً إيمانياً وإنسانياً متكاملاً يعمل بدون إنترنت، دون أي استغلال تجاري أو
            إعلانات مزعجة.
          </p>
          <Link
            href="/privacy"
            className="inline-flex items-center gap-1.5 text-xs font-bold text-[#0B3B2E] dark:text-[#10B981] underline underline-offset-4"
          >
            <span>سياسة الخصوصية وحماية بيانات المتبرعين</span>
          </Link>
        </div>

        <div className="rounded-2xl bg-white dark:bg-[#0F211C] border border-stone-200 dark:border-[#1E3A32] p-6 space-y-4">
          <div className="inline-flex items-center gap-2 text-[#0B3B2E] dark:text-[#10B981] font-bold">
            <Code2 className="w-5 h-5" strokeWidth={1.5} />
            <h2>المطور والتواصل المباشر</h2>
          </div>
          <div>
            <p className="text-base font-bold text-stone-900 dark:text-[#F1F5F3]">
              محمد سلامة (Mohamed Salama)
            </p>
            <p className="text-xs text-stone-500 dark:text-stone-400 mt-0.5">
              للاقتراحات، التبليغ عن أعطال، أو المساهمة في نشر الخير
            </p>
          </div>
          <div className="flex flex-wrap gap-2.5">
            <a
              href="tel:+201063864546"
              className="inline-flex items-center gap-2 rounded-xl border border-stone-300 dark:border-[#1E3A32] bg-[#FAF8F5] dark:bg-[#071310] hover:bg-stone-200/70 text-stone-900 dark:text-stone-100 text-sm font-bold px-4 py-2.5"
            >
              <Phone className="w-4 h-4 text-[#0F4C3A]" strokeWidth={1.5} />
              <span dir="ltr">01063864546</span>
            </a>
            <a
              href="https://wa.me/201063864546"
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-2 rounded-xl bg-[#0F4C3A] hover:bg-[#0B3A2C] text-white text-sm font-bold px-4 py-2.5"
            >
              <MessageCircle className="w-4 h-4 text-[#C5A059]" strokeWidth={1.5} />
              <span>تواصل واتساب</span>
            </a>
          </div>
          <button
            type="button"
            onClick={handleVersionTap}
            className="text-xs text-stone-400 cursor-default select-none pt-1"
          >
            الإصدار V9.0
          </button>
        </div>
      </div>
    </div>
  );
}
