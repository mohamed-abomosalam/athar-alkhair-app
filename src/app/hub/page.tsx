"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import {
  GitFork,
  Users,
  ShieldCheck,
  HeartHandshake,
  Library,
  Info,
  Bell,
  Sun,
  Moon,
  ChevronLeft,
  Volume2,
  Square,
  Share2,
} from "lucide-react";
import {
  RuqyahShieldIcon,
  RubElHizbIcon,
  CairoRadioIcon,
} from "@/components/IslamicIcons";
import { useTheme } from "@/components/ThemeProvider";
import { useAdhanPreview } from "@/lib/adhan-audio-player";
import { shareAtharApp } from "@/lib/share-app";

const HUB_FEATURES = [
  {
    href: "/ruqyah",
    title: "الرقية الشرعية الكاملة",
    desc: "استماع صوتي مدمج أوفلاين مع آيات القرآن وأدعية السنة الصحيحة",
    icon: RuqyahShieldIcon,
    badge: "أوفلاين",
  },
  {
    href: "/waqf",
    title: "الوقف الرقمي وشجرة الصدقة",
    desc: "أنشئ صفحة صدقة جارية وشاركها لتتضاعف الحسنات في شجرة الأثر الحي",
    icon: GitFork,
    badge: "جديد V9",
  },
  {
    href: "/khatma",
    title: "الختمة العائلية المشتركة",
    desc: "غرفة ختمة حية من 30 جزءاً مع الأهل والأصدقاء لحظة بلحظة",
    icon: Users,
    badge: "مباشر",
  },
  {
    href: "/emergency-vault",
    title: "خلفية الطوارئ وخزنة الوصية",
    desc: "توليد خلفية قفل الشاشة الطبية + خزنة وصيتي وديوني مشفرة محلياً",
    icon: ShieldCheck,
    badge: "مشفر AES",
  },
  {
    href: "/surplus",
    title: "بوابة الخير الصامت (الفائض)",
    desc: "التبرع بالأجهزة الطبية والكتب والأدوية المختومة لوجه الله",
    icon: HeartHandshake,
    badge: "تكافل",
  },
  {
    href: "/library",
    title: "المكتبة الإسلامية",
    desc: "الأربعون النووية، أسماء الله الحسنى، وجوامع الدعاء أوفلاين",
    icon: Library,
    badge: "أوفلاين",
  },
  {
    href: "/adhkar",
    title: "الأذكار والمسبحة الإلكترونية",
    desc: "أذكار حصن المسلم والرقية الشرعية مع عداد تسبيح دائم",
    icon: RubElHizbIcon,
    badge: "أوفلاين",
  },
  {
    href: "/radio",
    title: "إذاعة القرآن الكريم",
    desc: "بث مباشر متواصل من القاهرة بدون إعلانات مع مؤقت النوم",
    icon: CairoRadioIcon,
    badge: "بث حي",
  },
  {
    href: "/about",
    title: "عن التطبيق والصدقة الجارية",
    desc: "رسالة التطبيق وميثاقه المجاني والتواصل مع المطور",
    icon: Info,
    badge: "V9.0",
  },
];

export default function HubPage() {
  const { theme, toggleTheme } = useTheme();
  const [vTaps, setVTaps] = useState(0);
  const { playingTrackId, playAdhanPreview, stopAdhanPreview } = useAdhanPreview();
  const previewPlaying = playingTrackId === "hub_adel_katib";

  useEffect(() => {
    return () => {
      stopAdhanPreview(false);
    };
  }, [stopAdhanPreview]);

  const toggleAdhanPreview = async () => {
    if (previewPlaying) {
      stopAdhanPreview(true);
      return;
    }
    await playAdhanPreview("/audio/adhan-adel-katib.mp3", "hub_adel_katib");
  };

  const handleVersionTap = () => {
    const next = vTaps + 1;
    if (next >= 7) {
      setVTaps(0);
      window.dispatchEvent(new CustomEvent("athar:open-owner-panel"));
    } else {
      setVTaps(next);
    }
  };

  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-2xl font-extrabold text-[#0B4F3B] dark:text-[#10B981]">
          بوابة الخير
        </h1>
        <p className="text-xs text-stone-600 dark:text-stone-300 mt-0.5">
          جميع أدوات الخير والعبادة والتكافل في مكان واحد منظم
        </p>
      </div>

      {/* Native Grid Cards */}
      <div className="grid grid-cols-1 gap-3">
        {HUB_FEATURES.map((item) => {
          const Icon = item.icon;
          return (
            <Link
              key={item.href}
              href={item.href}
              className="rounded-2xl bg-[#FAF6EE] dark:bg-slate-900 border border-[#D4AF37]/30 p-4 flex items-center justify-between gap-3 hover:border-[#0F5132]/50 transition-colors shadow-sm"
            >
              <div className="flex items-center gap-3 min-w-0">
                <div className="p-2.5 rounded-xl bg-[#0B4F3B]/10 dark:bg-[#1A2E27] text-[#0B4F3B] dark:text-[#6EE7B7] shrink-0">
                  <Icon className="w-5 h-5" strokeWidth={1.5} />
                </div>
                <div className="min-w-0">
                  <div className="flex items-center gap-2">
                    <h2 className="font-bold text-sm truncate">{item.title}</h2>
                    <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-[#B8860B]/15 text-[#B8860B] dark:text-[#FDE68A] shrink-0">
                      {item.badge}
                    </span>
                  </div>
                  <p className="text-xs text-stone-600 dark:text-stone-300 mt-0.5 line-clamp-2">
                    {item.desc}
                  </p>
                </div>
              </div>
              <ChevronLeft className="w-4 h-4 text-stone-400 shrink-0" />
            </Link>
          );
        })}
      </div>

      {/* Quick Settings Card */}
      <div className="rounded-2xl bg-white dark:bg-[#121E1A] border border-stone-200 dark:border-[#233830] p-4 space-y-2.5">
        <p className="text-xs font-bold text-stone-500 dark:text-stone-400">إعدادات سريعة</p>

        <button
          type="button"
          onClick={shareAtharApp}
          className="w-full flex items-center justify-between rounded-xl bg-[#0B4F3B] text-white px-4 min-h-[44px] text-xs font-bold cursor-pointer"
        >
          <span className="flex items-center gap-2">
            <Share2 className="w-4 h-4 text-[#FDE68A]" />
            <span>مشاركة التطبيق كصدقة جارية</span>
          </span>
          <span className="text-[#FDE68A]">مشاركة</span>
        </button>

        <button
          type="button"
          onClick={toggleTheme}
          className="w-full flex items-center justify-between rounded-xl bg-[#F8F7F4] dark:bg-[#090F0D] border border-stone-200 dark:border-[#233830] px-4 min-h-[44px] text-xs font-bold cursor-pointer"
        >
          <span className="flex items-center gap-2">
            {theme === "dark" ? <Sun className="w-4 h-4 text-[#FDE68A]" /> : <Moon className="w-4 h-4 text-[#0B4F3B]" />}
            <span>المظهر الحالي: {theme === "dark" ? "داكن" : "فاتح"}</span>
          </span>
          <span className="text-[#0B4F3B] dark:text-[#10B981]">تبديل</span>
        </button>

        <button
          type="button"
          onClick={toggleAdhanPreview}
          className="w-full flex items-center justify-between rounded-xl bg-[#F8F7F4] dark:bg-[#090F0D] border border-[#C5A059]/40 px-4 min-h-[44px] text-xs font-bold cursor-pointer"
        >
          <span className="flex items-center gap-2">
            {previewPlaying ? (
              <Square className="w-4 h-4 text-[#B91C1C]" />
            ) : (
              <Volume2 className="w-4 h-4 text-[#0B4F3B] dark:text-[#10B981]" />
            )}
            <span>{previewPlaying ? "إيقاف معاينة الأذان" : "معاينة صوت الأذان (الشيخ عادل كاتب)"}</span>
          </span>
          <span className="text-[#B8860B] dark:text-[#FDE68A]">{previewPlaying ? "إيقاف" : "تشغيل"}</span>
        </button>

        <button
          type="button"
          onClick={() => window.dispatchEvent(new CustomEvent("athar:open-permissions"))}
          className="w-full flex items-center justify-between rounded-xl bg-[#F8F7F4] dark:bg-[#090F0D] border border-stone-200 dark:border-[#233830] px-4 min-h-[44px] text-xs font-bold cursor-pointer"
        >
          <span className="flex items-center gap-2">
            <Bell className="w-4 h-4 text-[#0B4F3B] dark:text-[#10B981]" />
            <span>إدارة أذونات الأذان والموقع</span>
          </span>
          <span className="text-[#0B4F3B] dark:text-[#10B981]">فتح</span>
        </button>

        <div className="text-center pt-1">
          <button
            type="button"
            onClick={handleVersionTap}
            className="text-[11px] font-bold text-stone-400 cursor-default select-none"
          >
            أثر الخير — V9.0
          </button>
        </div>
      </div>
    </div>
  );
}
