"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { motion } from "framer-motion";
import {
  Heart,
  ShieldCheck,
  ArrowLeft,
  Phone,
  Library,
  Bookmark,
  Sun,
  Moon,
  Sparkles,
} from "lucide-react";
import {
  MinaretAdhanIcon,
  RehalQuranIcon,
  RuqyahShieldIcon,
  HeartDropBloodIcon,
  CairoRadioIcon,
  RubElHizbIcon,
} from "@/components/IslamicIcons";
import { BrandLogo } from "@/components/BrandLogo";
import { HomeExtras } from "@/components/HomeExtras";
import { EmotionalCompanionCard } from "@/components/EmotionalCompanionCard";
import { DailyVerseCard } from "@/components/DailyVerseCard";
import { DECEASED_PRAYERS, SADAQAH_DEDICATION_TEXT } from "@/lib/islamic-data";
import {
  INITIAL_EMERGENCY_REQUESTS,
  getDonorEligibility,
  type DonorProfile,
  type EmergencyRequest,
} from "@/lib/egypt-data";
import { getSupabaseClient } from "@/lib/supabase";
import { normalizeArabic } from "@/lib/offlineChatEngine";
import { useAtharStore } from "@/store/useAtharStore";
import {
  MANUAL_CITY_PRESETS,
  calculateAstronomicalPrayerTimes,
  getActiveLocationContext,
  scheduleDailyPrayerNotifications,
} from "@/lib/prayer-notifications";
import { toast } from "sonner";

const MODULES = [
  {
    href: "/quran",
    title: "المصحف الشريف والتفسير أوفلاين",
    description:
      "604 صفحة بالرسم العثماني مع التفسير الميسر لكل آية، وسور صوتية مدمجة للعمل بدون إنترنت.",
    icon: RehalQuranIcon,
    accent: "text-[#0F5132] dark:text-[#10B981] bg-[#0F5132]/10 dark:bg-[#10B981]/15",
    badge: "أوفلاين 100%",
  },
  {
    href: "/library",
    title: "المكتبة الإسلامية",
    description:
      "الأحاديث الصحيحة ومعانيها، الأربعون النووية، وأسماء الله الحسنى الـ 99 بدون إنترنت.",
    icon: Library,
    accent: "text-[#C59B27] bg-[#D4AF37]/15",
    badge: "موسوعة متكاملة",
  },
  {
    href: "/blood",
    title: "بنك الدم الخيري",
    description:
      "شبكة متبرعي الدم مع فحص الأهلية الذكي (90 يوماً)، التوافق الطبي، وبطاقات الاستغاثة الفورية.",
    icon: HeartDropBloodIcon,
    accent: "text-[#B91C1C] dark:text-red-400 bg-[#B91C1C]/10",
    badge: "إنقاذ حياة",
  },
  {
    href: "/prayer",
    title: "مواقيت الصلاة والأذان",
    description:
      "مواقيت أم القرى والهيئة المصرية، بوصلة القبلة ثلاثية الأبعاد، وأذان الشيخ عادل كاتب.",
    icon: MinaretAdhanIcon,
    accent: "text-[#0F5132] dark:text-[#10B981] bg-[#0F5132]/10 dark:bg-[#10B981]/15",
    badge: "أذان أوفلاين",
  },
  {
    href: "/adhkar",
    title: "الأذكار والمسبحة الإلكترونية",
    description:
      "أذكار الصباح والمساء والنوم وبعد الصلاة والرقية الشرعية مع عداد تسبيح تفاعلي.",
    icon: RubElHizbIcon,
    accent: "text-[#C59B27] bg-[#D4AF37]/15",
    badge: "حصن المسلم",
  },
  {
    href: "/radio",
    title: "إذاعة القرآن الكريم",
    description:
      "بث مباشر 24/7 لإذاعة القرآن الكريم من القاهرة بدون إعلانات مع مؤقت النوم.",
    icon: CairoRadioIcon,
    accent: "text-[#0F5132] dark:text-[#10B981] bg-[#0F5132]/10 dark:bg-[#10B981]/15",
    badge: "بث مباشر",
  },
];

export default function HomePage() {
  const [prayerIdx, setPrayerIdx] = useState(0);
  const { lastRead: storeLastRead, adhkarProgress, tasbihLifetime } = useAtharStore();
  const [localLastRead, setLocalLastRead] = useState<{ surahName: string; page: number } | null>(null);
  const [nextPrayerName, setNextPrayerName] = useState("...");
  const [countdown, setCountdown] = useState("--:--:--");
  const [methodBadge, setMethodBadge] = useState("تقويم أم القرى — المدينة المنورة");
  const [selectedCityId, setSelectedCityId] = useState("madinah");
  const [memberProfile, setMemberProfile] = useState<DonorProfile | null>(null);
  const [matchingSos, setMatchingSos] = useState<EmergencyRequest | null>(null);

  const isMorningTime = useMemo(() => {
    const h = new Date().getHours();
    return h >= 4 && h < 15;
  }, []);

  const datesFormatted = useMemo(() => {
    try {
      const now = new Date();
      const hijri = new Intl.DateTimeFormat("ar-EG-u-ca-islamic-umalqura", {
        day: "numeric",
        month: "long",
        year: "numeric",
      }).format(now);
      const gregorian = new Intl.DateTimeFormat("ar-EG", {
        weekday: "long",
        day: "numeric",
        month: "long",
      }).format(now);
      return { hijri, gregorian };
    } catch {
      return { hijri: "", gregorian: "" };
    }
  }, []);

  useEffect(() => {
    try {
      const savedCity = localStorage.getItem("athar_selected_city");
      if (savedCity && MANUAL_CITY_PRESETS.some((c) => c.id === savedCity)) {
        setSelectedCityId(savedCity);
      }
      const raw = localStorage.getItem("athar_last_read_v1");
      if (raw) {
        const parsed = JSON.parse(raw);
        if (parsed?.surahName && parsed?.page) setLocalLastRead(parsed);
      }
    } catch {
      // ignore
    }

    const updateTimer = () => {
      const ctx = getActiveLocationContext();
      setMethodBadge(ctx.methodBadge);

      const now = new Date();
      const todayCalc = calculateAstronomicalPrayerTimes(
        now,
        ctx.lat,
        ctx.lng,
        ctx.country,
        ctx.timezone
      );
      const list = [
        { name: "الفجر", date: todayCalc.dates.Fajr },
        { name: "الظهر", date: todayCalc.dates.Dhuhr },
        { name: "العصر", date: todayCalc.dates.Asr },
        { name: "المغرب", date: todayCalc.dates.Maghrib },
        { name: "العشاء", date: todayCalc.dates.Isha },
      ];

      let upcoming = list.find((p) => p.date.getTime() > now.getTime());
      if (!upcoming) {
        const tomorrow = new Date(now);
        tomorrow.setDate(now.getDate() + 1);
        const tomorrowCalc = calculateAstronomicalPrayerTimes(
          tomorrow,
          ctx.lat,
          ctx.lng,
          ctx.country,
          ctx.timezone
        );
        upcoming = { name: "الفجر", date: tomorrowCalc.dates.Fajr };
      }

      const diff = Math.max(0, Math.floor((upcoming.date.getTime() - now.getTime()) / 1000));
      const hh = String(Math.floor(diff / 3600)).padStart(2, "0");
      const mm = String(Math.floor((diff % 3600) / 60)).padStart(2, "0");
      const ss = String(diff % 60).padStart(2, "0");
      setNextPrayerName(upcoming.name);
      setCountdown(`${hh}:${mm}:${ss}`);
    };

    updateTimer();
    const id = setInterval(updateTimer, 1000);
    window.addEventListener("athar:location-updated", updateTimer);
    return () => {
      clearInterval(id);
      window.removeEventListener("athar:location-updated", updateTimer);
    };
  }, []);

  useEffect(() => {
    const syncMember = async () => {
      try {
        const rawProfile = localStorage.getItem("athar_alkhair_profile_v1");
        if (!rawProfile) {
          setMemberProfile(null);
          setMatchingSos(null);
          return;
        }
        const parsed = JSON.parse(rawProfile) as DonorProfile;
        if (!parsed?.user_id) {
          setMemberProfile(null);
          return;
        }
        setMemberProfile(parsed);

        const cityNorm = normalizeArabic(parsed.city_village || parsed.governorate || "").replace(/\s+/g, "");
        let sosCandidates: EmergencyRequest[] = INITIAL_EMERGENCY_REQUESTS;
        const supabase = getSupabaseClient();
        if (supabase) {
          const { data } = await supabase
            .from("emergency_requests")
            .select("*")
            .eq("is_fulfilled", false)
            .eq("blood_type", parsed.blood_type)
            .limit(5);
          if (data && data.length > 0) {
            sosCandidates = data as EmergencyRequest[];
          }
        }
        const matched = sosCandidates.find((r) => {
          if (r.is_fulfilled || r.blood_type !== parsed.blood_type) return false;
          if (!cityNorm) return true;
          const rCity = normalizeArabic(`${r.city_village} ${r.governorate}`).replace(/\s+/g, "");
          return rCity.includes(cityNorm) || cityNorm.includes(rCity);
        });
        setMatchingSos(matched ?? null);
      } catch {
        setMemberProfile(null);
      }
    };

    syncMember();
    window.addEventListener("athar:profile-updated", syncMember);
    window.addEventListener("storage", syncMember);
    return () => {
      window.removeEventListener("athar:profile-updated", syncMember);
      window.removeEventListener("storage", syncMember);
    };
  }, []);

  const handleToggleMemberAvailability = async () => {
    if (!memberProfile) return;
    const nextPaused = !memberProfile.is_paused;
    const updated: DonorProfile = { ...memberProfile, is_paused: nextPaused };
    setMemberProfile(updated);
    localStorage.setItem("athar_alkhair_profile_v1", JSON.stringify(updated));
    const supabase = getSupabaseClient();
    if (supabase && memberProfile.user_id && memberProfile.user_id !== "local-user") {
      await supabase
        .from("donors")
        .update({ is_paused: nextPaused, is_available: !nextPaused })
        .eq("user_id", memberProfile.user_id);
    }
    window.dispatchEvent(new Event("athar:profile-updated"));
    toast.success(nextPaused ? "تم تحديث حالتك إلى: غير متاح مؤقتاً" : "تم تحديث حالتك إلى: متاح للتبرع");
  };

  const handleLogDonationFromHome = async () => {
    if (!memberProfile) return;
    const todayDate = new Date().toISOString().slice(0, 10);
    const updated: DonorProfile = {
      ...memberProfile,
      last_donation_date: todayDate,
      is_paused: false,
      total_donations: (memberProfile.total_donations ?? 0) + 1,
    };
    setMemberProfile(updated);
    localStorage.setItem("athar_alkhair_profile_v1", JSON.stringify(updated));
    const supabase = getSupabaseClient();
    if (supabase && memberProfile.user_id && memberProfile.user_id !== "local-user") {
      await supabase
        .from("donors")
        .update({
          last_donation_date: todayDate,
          is_paused: false,
          total_donations: updated.total_donations,
        })
        .eq("user_id", memberProfile.user_id);
    }
    window.dispatchEvent(new Event("athar:profile-updated"));
    toast.success("تقبل الله منك! تم توثيق التبرع وتفعيل عداد الـ 90 يوماً.");
  };

  const resumeInfo = storeLastRead ?? localLastRead;
  const completedAdhkarCount = useMemo(() => {
    let total = 0;
    for (const cat of Object.values(adhkarProgress)) {
      for (const cnt of Object.values(cat)) {
        if (cnt > 0) total += 1;
      }
    }
    return total;
  }, [adhkarProgress]);

  const handlePray = () => {
    const prayer = DECEASED_PRAYERS[prayerIdx];
    setPrayerIdx((prev) => (prev + 1) % DECEASED_PRAYERS.length);
    toast.success("تقبل الله دعاءكم", { description: prayer });
  };

  return (
    <div className="space-y-10">
      {memberProfile && (
        <motion.section
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          className="rounded-3xl bg-[#0B3B24] text-white border-2 border-[#D4AF37]/60 p-5 space-y-4 shadow-md islamic-pattern-bg"
        >
          <div className="flex flex-wrap items-start justify-between gap-2">
            <div>
              <span className="text-[11px] font-bold text-[#FDE68A]">
                مركز العضو والمتبرع — أثر الخير
              </span>
              <h2 className="text-lg font-extrabold mt-0.5">
                أهلاً بك يا {memberProfile.full_name}
              </h2>
              <p className="text-xs text-emerald-100 mt-0.5">
                {memberProfile.city_village || memberProfile.governorate} •{" "}
                {getDonorEligibility(memberProfile).label}
              </p>
            </div>
            <span
              dir="ltr"
              className="rounded-xl bg-[#B91C1C] text-white text-sm font-extrabold px-3 py-1 border border-[#FDE68A]/50"
            >
              {memberProfile.blood_type}
            </span>
          </div>

          {matchingSos && (
            <Link
              href="/blood"
              className="block rounded-2xl bg-[#D4AF37]/20 border border-[#D4AF37] p-3 text-xs font-extrabold text-[#FDE68A]"
            >
              🚨 توجد حالة عاجلة بحاجة لفصيلة ({matchingSos.blood_type}) في مدينتك — اضغط للمساعدة
            </Link>
          )}

          <div className="grid grid-cols-2 gap-2">
            <button
              type="button"
              onClick={handleToggleMemberAvailability}
              className="rounded-xl bg-white/15 hover:bg-white/20 text-white text-xs font-bold min-h-[42px] px-3 cursor-pointer"
            >
              {memberProfile.is_paused ? "الحالة: غير متاح (تفعيل)" : "متاح للتبرع ✓"}
            </button>
            <Link
              href="/blood?tab=portal&cert=1"
              onClick={handleLogDonationFromHome}
              className="inline-flex items-center justify-center rounded-xl bg-[#D4AF37] text-[#0F172A] text-xs font-extrabold min-h-[42px] px-3"
            >
              توثيق تبرع جديد
            </Link>
          </div>

          <div className="grid grid-cols-2 gap-2 pt-1 border-t border-white/15 text-xs">
            <Link
              href={resumeInfo ? `/quran?page=${resumeInfo.page}` : "/quran"}
              className="rounded-xl bg-white/10 p-2.5 space-y-0.5"
            >
              <p className="text-[10px] text-[#FDE68A] font-bold">متابعة القراءة</p>
              <p className="font-bold truncate">
                {resumeInfo ? `${resumeInfo.surahName} • ص ${resumeInfo.page}` : "ابدأ المصحف"}
              </p>
            </Link>
            <Link href="/adhkar" className="rounded-xl bg-white/10 p-2.5 space-y-0.5">
              <p className="text-[10px] text-[#FDE68A] font-bold">الذكر والتسبيح</p>
              <p className="font-bold truncate">
                أذكار: {completedAdhkarCount} • تسبيح: {tasbihLifetime}
              </p>
            </Link>
          </div>
        </motion.section>
      )}

      <motion.section
        initial={{ opacity: 0, y: 12 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.35 }}
        className="rounded-3xl bg-[#FAF6EE] dark:bg-slate-900 border border-[#D4AF37]/30 islamic-pattern-bg p-5 shadow-sm space-y-5"
      >
        <div className="space-y-3 text-center">
          <div className="inline-flex items-center gap-1.5 rounded-full bg-[#0B4F3B]/10 dark:bg-[#1A2E27] text-[#0B4F3B] dark:text-[#6EE7B7] px-3 py-1 text-[11px] font-bold">
            <ShieldCheck className="w-3.5 h-3.5" strokeWidth={1.5} />
            <span>أثر الخير — صدقة جارية • مجاني 100%</span>
          </div>

          <h1 className="text-2xl font-extrabold text-[#0B4F3B] dark:text-[#10B981] leading-snug">
            أثر الخير — رفيقك الإيماني والعمل الخيري
          </h1>

          <p className="text-xs sm:text-sm text-stone-600 dark:text-stone-300 leading-relaxed">
            المصحف الشريف بالتفسير الميسر أوفلاين، المكتبة الإسلامية، مواقيت الصلاة والقبلة، وبنك الدم الخيري.
          </p>

          <div className="rounded-2xl bg-[#0B3B24] text-white p-4 space-y-2 text-right border border-[#D4AF37]/40 shadow-sm">
            <div className="flex items-center justify-between gap-2">
              <div className="space-y-0.5">
                <p className="text-[11px] text-[#FDE68A] font-bold">
                  {datesFormatted.hijri}
                </p>
                <p className="text-[11px] text-stone-200">{datesFormatted.gregorian}</p>
              </div>
              <Link
                href="/prayer"
                className="text-left rounded-xl bg-white/10 hover:bg-white/15 px-3 py-1.5 transition-colors"
              >
                <p className="text-[10px] text-stone-200">الصلاة القادمة: {nextPrayerName}</p>
                <p className="text-base font-extrabold font-mono text-[#FDE68A]" dir="ltr">
                  {countdown}
                </p>
              </Link>
            </div>
            <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-white/15">
              <p className="text-[10px] text-emerald-100/90 font-semibold">
                {methodBadge}
              </p>
              <select
                aria-label="اختيار الموقع يدوياً"
                value={selectedCityId}
                onChange={async (e) => {
                  const city = MANUAL_CITY_PRESETS.find((c) => c.id === e.target.value);
                  if (!city) return;
                  setSelectedCityId(city.id);
                  localStorage.setItem("athar_selected_city", city.id);
                  localStorage.setItem(
                    "athar_last_gps",
                    JSON.stringify({ lat: city.lat, lng: city.lng })
                  );
                  await scheduleDailyPrayerNotifications();
                  window.dispatchEvent(new CustomEvent("athar:location-updated"));
                  toast.success(`تم تحديث المواقيت والقبلة لـ ${city.label}`);
                }}
                className="rounded-lg bg-white/15 text-white text-[11px] font-bold px-2 py-1 border border-white/20 cursor-pointer"
              >
                {MANUAL_CITY_PRESETS.map((c) => (
                  <option key={c.id} value={c.id} className="text-[#111827]">
                    {c.label}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-2.5 pt-1 text-right">
            <Link
              href={resumeInfo ? `/quran?page=${resumeInfo.page}` : "/quran"}
              className="rounded-2xl bg-[#F8F7F4] dark:bg-[#090F0D] border border-stone-200 dark:border-[#233830] p-3 flex items-center gap-2.5 hover:border-[#0B4F3B]/40"
            >
              <Bookmark className="w-5 h-5 text-[#0B4F3B] dark:text-[#10B981] shrink-0" strokeWidth={1.5} />
              <div className="min-w-0">
                <p className="text-xs font-extrabold truncate">استكمال القراءة</p>
                <p className="text-[10px] text-stone-500 dark:text-stone-400 truncate">
                  {resumeInfo ? `${resumeInfo.surahName} • ص ${resumeInfo.page}` : "المصحف الشريف"}
                </p>
              </div>
            </Link>

            <Link
              href="/quran?page=293"
              className="rounded-2xl bg-[#F8F7F4] dark:bg-[#090F0D] border border-[#C8A951]/40 p-3 flex items-center gap-2.5"
            >
              <Sparkles className="w-5 h-5 text-[#B8860B] dark:text-[#FDE68A] shrink-0" strokeWidth={1.5} />
              <div className="min-w-0">
                <p className="text-xs font-extrabold truncate">سورة الكهف</p>
                <p className="text-[10px] text-stone-500 dark:text-stone-400 truncate">صفحة 293</p>
              </div>
            </Link>

            <Link
              href="/adhkar?category=after_prayer"
              className="rounded-2xl bg-[#F8F7F4] dark:bg-[#090F0D] border border-stone-200 dark:border-[#233830] p-3 flex items-center gap-2.5"
            >
              <ShieldCheck className="w-5 h-5 text-[#0B4F3B] dark:text-[#10B981] shrink-0" strokeWidth={1.5} />
              <div className="min-w-0">
                <p className="text-xs font-extrabold truncate">أذكار بعد الصلاة</p>
                <p className="text-[10px] text-stone-500 dark:text-stone-400 truncate">تسبيح 33 وآية الكرسي</p>
              </div>
            </Link>

            <Link
              href={isMorningTime ? "/adhkar?category=morning" : "/adhkar?category=evening"}
              className="rounded-2xl bg-[#F8F7F4] dark:bg-[#090F0D] border border-stone-200 dark:border-[#233830] p-3 flex items-center gap-2.5"
            >
              {isMorningTime ? (
                <Sun className="w-5 h-5 text-[#B8860B] shrink-0" strokeWidth={1.5} />
              ) : (
                <Moon className="w-5 h-5 text-[#B8860B] dark:text-[#FDE68A] shrink-0" strokeWidth={1.5} />
              )}
              <div className="min-w-0">
                <p className="text-xs font-extrabold truncate">
                  {isMorningTime ? "أذكار الصباح" : "أذكار المساء"}
                </p>
                <p className="text-[10px] text-stone-500 dark:text-stone-400 truncate">حصن المسلم</p>
              </div>
            </Link>

            <Link
              href="/ruqyah"
              className="col-span-2 rounded-2xl bg-[#0F5132]/10 dark:bg-slate-900 border border-[#D4AF37]/40 p-3 flex items-center justify-between gap-2.5 shadow-sm"
            >
              <div className="flex items-center gap-2.5 min-w-0">
                <RuqyahShieldIcon className="w-5 h-5 text-[#0F5132] dark:text-[#10B981] shrink-0" />
                <div className="min-w-0">
                  <p className="text-xs font-extrabold text-[#0F5132] dark:text-[#6EE7B7] truncate">
                    الرقية الشرعية الكاملة (صوت ونص أوفلاين)
                  </p>
                  <p className="text-[10px] text-stone-600 dark:text-stone-300 truncate">
                    تعمل بدون إنترنت — القرآن الكريم والسنة الصحيحة
                  </p>
                </div>
              </div>
              <ArrowLeft className="w-4 h-4 text-[#0F5132] dark:text-[#10B981] shrink-0" />
            </Link>
          </div>

          <div className="flex flex-wrap items-center justify-center gap-2 pt-1">
            <Link
              href="/quran"
              className="flex-1 inline-flex items-center justify-center gap-1.5 rounded-xl bg-[#0F5132] dark:bg-[#10B981] text-white dark:text-[#090F0D] font-bold px-4 min-h-[44px] text-xs sm:text-sm border border-[#D4AF37]/40"
            >
              <RehalQuranIcon className="w-4 h-4" />
              <span>المصحف</span>
            </Link>
            <Link
              href="/blood"
              className="flex-1 inline-flex items-center justify-center gap-1.5 rounded-xl bg-[#B91C1C] text-white font-bold px-4 min-h-[44px] text-xs sm:text-sm"
            >
              <HeartDropBloodIcon className="w-4 h-4" />
              <span>بنك الدم (أثر الخير)</span>
            </Link>
          </div>
        </div>

        <div className="flex flex-col items-center gap-2.5 bg-[#F8F7F4] dark:bg-[#090F0D] border border-[#B8860B]/40 rounded-2xl p-4 text-center">
          <BrandLogo size={56} className="shadow-sm border-[#B8860B]/50" />
          <p className="font-amiri text-base text-[#0B4F3B] dark:text-[#FDE68A] leading-relaxed">
            {SADAQAH_DEDICATION_TEXT}
          </p>
          <button
            type="button"
            onClick={handlePray}
            className="w-full inline-flex items-center justify-center gap-2 rounded-xl bg-[#0B4F3B] dark:bg-[#10B981] text-white dark:text-[#090F0D] text-xs font-bold px-4 min-h-[42px] cursor-pointer"
          >
            <Heart className="w-4 h-4 text-[#FDE68A] dark:text-[#090F0D]" strokeWidth={1.5} />
            <span>ادعُ لهما الآن</span>
          </button>
        </div>
      </motion.section>

      <DailyVerseCard />

      <EmotionalCompanionCard />

      <section className="space-y-3">
        <div className="flex items-center justify-between">
          <h2 className="text-lg font-bold">أقسام المنصة</h2>
          <span className="text-[11px] text-stone-500 dark:text-stone-400">
            يعمل أوفلاين بدون إعلانات
          </span>
        </div>

        <div className="grid grid-cols-2 gap-3">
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
                  className="group block h-full rounded-2xl bg-[#FAF6EE] dark:bg-slate-900 border border-[#D4AF37]/30 hover:border-[#0F5132]/50 dark:hover:border-[#D4AF37]/60 p-4 sm:p-5 transition-all shadow-sm hover:shadow-md"
                >
                  <div className="flex items-start justify-between gap-3">
                    <div className={`p-2.5 rounded-xl ${mod.accent}`}>
                      <Icon className="w-5 h-5" strokeWidth={1.5} />
                    </div>
                    <span className="text-[11px] font-bold px-2.5 py-1 rounded-full bg-[#FAF8F5] dark:bg-[#071310] border border-stone-200 dark:border-[#1E3A32] text-stone-600 dark:text-stone-300">
                      {mod.badge}
                    </span>
                  </div>

                  <h3 className="mt-4 text-lg font-bold group-hover:text-[#0B3B2E] dark:group-hover:text-[#10B981] transition-colors">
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

      <HomeExtras />

      <section className="rounded-2xl bg-[#0B4F3B] text-white p-6 flex flex-col sm:flex-row items-center justify-between gap-4">
        <div className="space-y-1 text-center sm:text-right">
          <p className="text-sm sm:text-base font-bold">
            تطبيق مجاني 100% وخالٍ من الإعلانات للأبد — لوجه الله تعالى
          </p>
          <p className="text-xs text-stone-200">
            تطوير: محمد سلامة (Mohamed Salama) • صدقة جارية
          </p>
        </div>
        <a
          href="https://wa.me/201063864546"
          target="_blank"
          rel="noopener noreferrer"
          className="inline-flex items-center gap-2 rounded-xl bg-[#C5A059] hover:bg-[#b58f48] text-[#1A1F1C] font-bold px-4 min-h-[44px] text-sm shrink-0 transition-colors"
        >
          <Phone className="w-4 h-4" strokeWidth={1.5} />
          <span dir="ltr">01063864546</span>
        </a>
      </section>
    </div>
  );
}
