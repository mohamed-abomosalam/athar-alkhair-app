"use client";

import { useState } from "react";
import Link from "next/link";
import { motion } from "framer-motion";
import {
  Droplet,
  Clock,
  BookOpen,
  Sparkles,
  Radio,
  Heart,
  ShieldCheck,
  ArrowLeft,
  Phone,
  Users,
} from "lucide-react";
import { BrandLogo } from "@/components/BrandLogo";
import { DECEASED_PRAYERS, SADAQAH_DEDICATION_TEXT } from "@/lib/islamic-data";
import { toast } from "sonner";

const MODULES = [
  {
    href: "/blood",
    title: "بنك الدم الخيري (مصر)",
    description:
      "شبكة متبرعي الدم في جميع محافظات مصر الـ 27 ومراكزها، مع فحص الأهلية الذكي (90 يوماً) وبطاقات الاستغاثة الفورية.",
    icon: Droplet,
    accent: "text-[#B91C1C] bg-[#B91C1C]/10",
    badge: "إنقاذ حياة",
  },
  {
    href: "/prayer",
    title: "مواقيت الصلاة والأذان",
    description:
      "توقيت الهيئة المصرية العامة للمساحة لجميع المحافظات، عداد تنازلي، اتجاه القبلة، وتنبيهات الأذان بأصوات كبار المؤذنين.",
    icon: Clock,
    accent: "text-[#0F4C3A] bg-[#0F4C3A]/10",
    badge: "27 محافظة",
  },
  {
    href: "/quran",
    title: "القرآن الكريم والختمة الجماعية",
    description:
      "تلاوة مريحة بخط أميري واضح، التفسير الميسر لكل آية، مشغل صوتي، وختمة جماعية من 30 جزءاً تُهدى للمتوفين.",
    icon: BookOpen,
    accent: "text-[#0F4C3A] bg-[#0F4C3A]/10",
    badge: "30 جزءاً",
  },
  {
    href: "/adhkar",
    title: "الأذكار والمسبحة التفاعلية",
    description:
      "أذكار الصباح والمساء والنوم وبعد الصلاة وأدعية للمتوفى مع عداد تسبيح تفاعلي هادئ.",
    icon: Sparkles,
    accent: "text-[#C5A059] bg-[#C5A059]/15",
    badge: "تفاعلي",
  },
  {
    href: "/radio",
    title: "إذاعة القرآن الكريم",
    description:
      "بث مباشر متواصل لإذاعة القرآن الكريم من القاهرة وإذاعة دولة التلاوة المصرية مع مكتبة تضم 15 قارئاً.",
    icon: Radio,
    accent: "text-[#0F4C3A] bg-[#0F4C3A]/10",
    badge: "بث مباشر",
  },
  {
    href: "/about",
    title: "عن التطبيق والصدقة الجارية",
    description:
      "ميثاق التطبيق المجاني للأبد، إهداء الصدقة الجارية، وبيانات التواصل المباشر مع المطور محمد سلامة.",
    icon: Users,
    accent: "text-stone-700 bg-stone-200/70",
    badge: "لوجه الله",
  },
];

export default function HomePage() {
  const [prayerIdx, setPrayerIdx] = useState(0);

  const handlePray = () => {
    const prayer = DECEASED_PRAYERS[prayerIdx];
    setPrayerIdx((prev) => (prev + 1) % DECEASED_PRAYERS.length);
    toast.success("تقبل الله دعاءكم", { description: prayer });
  };

  return (
    <div className="space-y-10">
      {/* Hero Section */}
      <motion.section
        initial={{ opacity: 0, y: 12 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.35 }}
        className="rounded-3xl bg-white dark:bg-[#0F211C] border border-stone-200 dark:border-[#1E3A32] islamic-pattern-bg p-6 sm:p-10 shadow-sm"
      >
        <div className="flex flex-col lg:flex-row items-center justify-between gap-8">
          <div className="space-y-4 max-w-2xl text-center lg:text-right">
            <div className="inline-flex items-center gap-2 rounded-full bg-[#0F4C3A]/10 text-[#0F4C3A] px-3.5 py-1.5 text-xs font-bold">
              <ShieldCheck className="w-4 h-4" strokeWidth={1.5} />
              <span>مخصص لجمهورية مصر العربية • مجاني 100% وخالٍ من الإعلانات</span>
            </div>

            <h1 className="text-3xl sm:text-4xl lg:text-5xl font-extrabold text-[#0B3B2E] dark:text-[#10B981] leading-tight">
              أثر الخير — شريان حياة وصدقة جارية
            </h1>

            <p className="text-sm sm:text-base text-stone-600 dark:text-stone-300 leading-relaxed">
              منصة مصرية خيرية تجمع بين شبكة التبرع بالدم في الـ 27 محافظة ومراكزها وقراها،
              ومواقيت الصلاة والأذان، والمصحف الشريف، والختمة الجماعية، والأذكار اليومية.
            </p>

            <div className="flex flex-wrap items-center justify-center lg:justify-start gap-3 pt-2">
              <Link
                href="/blood"
                className="inline-flex items-center gap-2 rounded-xl bg-[#B91C1C] hover:bg-[#991B1B] text-white font-bold px-5 py-3 text-sm transition-colors"
              >
                <Droplet className="w-4 h-4" strokeWidth={1.5} />
                <span>ابحث عن متبرع دم أو سجّل الآن</span>
              </Link>
              <Link
                href="/quran"
                className="inline-flex items-center gap-2 rounded-xl bg-[#0F4C3A] hover:bg-[#0B3A2C] text-white font-bold px-5 py-3 text-sm transition-colors"
              >
                <BookOpen className="w-4 h-4 text-[#C5A059]" strokeWidth={1.5} />
                <span>شارك في الختمة الجماعية</span>
              </Link>
            </div>
          </div>

          <div className="flex flex-col items-center gap-3 shrink-0 bg-[#FAF8F5] dark:bg-[#071310] border border-[#C5A059]/40 dark:border-[#1E3A32] rounded-2xl p-5 sm:p-6 max-w-sm w-full text-center">
            <BrandLogo size={72} className="shadow-sm border-[#C5A059]/50" />
            <p className="font-amiri text-lg text-[#0B3B2E] dark:text-[#E2C275] leading-relaxed">
              {SADAQAH_DEDICATION_TEXT}
            </p>
            <button
              onClick={handlePray}
              className="w-full inline-flex items-center justify-center gap-2 rounded-xl bg-[#0F4C3A] hover:bg-[#0B3A2C] text-white text-sm font-semibold px-4 py-2.5 transition-colors cursor-pointer"
            >
              <Heart className="w-4 h-4 text-[#C5A059]" strokeWidth={1.5} />
              <span>ادعُ لهما الآن</span>
            </button>
          </div>
        </div>
      </motion.section>

      {/* Core Modules Grid */}
      <section className="space-y-4">
        <div className="flex items-center justify-between">
          <h2 className="text-xl sm:text-2xl font-bold text-stone-900 dark:text-[#F1F5F3]">أقسام المنصة</h2>
          <span className="text-xs text-stone-500 dark:text-stone-400">خدمة خيرية متكاملة لمصر</span>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {MODULES.map((mod, idx) => {
            const Icon = mod.icon;
            return (
              <motion.div
                key={mod.href}
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: idx * 0.04, duration: 0.25 }}
              >
                <Link
                  href={mod.href}
                  className="group block h-full rounded-2xl bg-white dark:bg-[#0F211C] border border-stone-200 dark:border-[#1E3A32] hover:border-[#0B3B2E]/40 dark:hover:border-[#10B981]/50 p-5 transition-all hover:shadow-md"
                >
                  <div className="flex items-start justify-between gap-3">
                    <div className={`p-2.5 rounded-xl ${mod.accent}`}>
                      <Icon className="w-5 h-5" strokeWidth={1.5} />
                    </div>
                    <span className="text-[11px] font-bold px-2.5 py-1 rounded-full bg-[#FAF8F5] dark:bg-[#071310] border border-stone-200 dark:border-[#1E3A32] text-stone-600 dark:text-stone-300">
                      {mod.badge}
                    </span>
                  </div>

                  <h3 className="mt-4 text-lg font-bold text-stone-900 dark:text-[#F1F5F3] group-hover:text-[#0B3B2E] dark:group-hover:text-[#10B981] transition-colors">
                    {mod.title}
                  </h3>
                  <p className="mt-1.5 text-xs sm:text-sm text-stone-600 dark:text-stone-300 leading-relaxed">
                    {mod.description}
                  </p>

                  <div className="mt-4 inline-flex items-center gap-1 text-xs font-bold text-[#0B3B2E] dark:text-[#10B981]">
                    <span>فتح القسم</span>
                    <ArrowLeft className="w-3.5 h-3.5 transition-transform group-hover:-translate-x-1" strokeWidth={1.5} />
                  </div>
                </Link>
              </motion.div>
            );
          })}
        </div>
      </section>

      {/* Quick Developer & Pledge Strip */}
      <section className="rounded-2xl bg-[#0F4C3A] text-white p-6 flex flex-col sm:flex-row items-center justify-between gap-4">
        <div className="space-y-1 text-center sm:text-right">
          <p className="text-sm sm:text-base font-bold">
            تطبيق مجاني 100% وخالٍ من الإعلانات للأبد — لوجه الله تعالى
          </p>
          <p className="text-xs text-stone-200">
            تطوير: محمد سلامة (Mohamed Salama) • لأي اقتراحات أو دعم فني في مصر
          </p>
        </div>
        <a
          href="https://wa.me/201063864546"
          target="_blank"
          rel="noopener noreferrer"
          className="inline-flex items-center gap-2 rounded-xl bg-[#C5A059] hover:bg-[#b58f48] text-[#1C1917] font-bold px-4 py-2.5 text-sm shrink-0 transition-colors"
        >
          <Phone className="w-4 h-4" strokeWidth={1.5} />
          <span dir="ltr">01063864546</span>
        </a>
      </section>
    </div>
  );
}
