"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import QRCode from "qrcode";
import {
  Sparkles,
  Heart,
  QrCode,
  Calculator,
  Award,
  BookOpen,
  Droplet,
  Sun,
  Moon,
} from "lucide-react";
import { toast } from "sonner";
import { SADAQAH_DEDICATION_TEXT } from "@/lib/islamic-data";
import { getDonorEligibility } from "@/lib/egypt-data";

export function HomeExtras() {
  const [amenCount, setAmenCount] = useState(0);
  const [tasbihTotal, setTasbihTotal] = useState(0);
  const [wirdPages, setWirdPages] = useState(0);
  const [donorDaysLeft, setDonorDaysLeft] = useState<string>("متاح الآن");

  // Emergency Medical QR Card
  const [qrName, setQrName] = useState("فاعل خير");
  const [qrBlood, setQrBlood] = useState("O+");
  const [qrPhone, setQrPhone] = useState("01063864546");
  const [qrDataUrl, setQrDataUrl] = useState<string>("");

  // Offline Zakat Calculator
  const [zakatWealth, setZakatWealth] = useState<string>("");

  // Time-based widget
  const now = new Date();
  const isFriday = now.getDay() === 5;
  const hour = now.getHours();
  const timeSlot =
    hour >= 5 && hour < 12
      ? { title: "أذكار الصباح", desc: "ابدأ يومك بحفظ الله وبركته", href: "/adhkar" }
      : hour >= 12 && hour < 20
      ? { title: "أذكار المساء", desc: "حصن المسلم في المساء والسكينة", href: "/adhkar" }
      : { title: "أذكار النوم", desc: "اختم يومك بذكر الله وطمأنينة القلب", href: "/adhkar" };

  useEffect(() => {
    setAmenCount(Number(localStorage.getItem("athar_amen_count") || "128"));
    setTasbihTotal(Number(localStorage.getItem("athar_tasbih_lifetime") || "0"));

    const savedWird = localStorage.getItem("athar_daily_wird");
    if (savedWird) {
      try {
        const w = JSON.parse(savedWird) as { readToday?: number };
        setWirdPages(w.readToday ?? 0);
      } catch {
        // ignore
      }
    }

    const savedDonor = localStorage.getItem("athar_my_donor_profile");
    if (savedDonor) {
      try {
        const d = JSON.parse(savedDonor) as {
          full_name?: string;
          blood_type?: string;
          phone?: string;
          last_donation_date?: string | null;
          is_paused?: boolean;
        };
        if (d.full_name) setQrName(d.full_name);
        if (d.blood_type) setQrBlood(d.blood_type);
        if (d.phone) setQrPhone(d.phone);
        const elig = getDonorEligibility(d);
        setDonorDaysLeft(elig.eligible ? "متاح للتبرع" : `متبقي ${elig.daysRemaining} يوم`);
      } catch {
        // ignore
      }
    }
  }, []);

  useEffect(() => {
    const payload = `ATHAR-MED|NAME:${qrName}|BLOOD:${qrBlood}|SOS:${qrPhone}`;
    QRCode.toDataURL(payload, { width: 140, margin: 1 })
      .then((url) => setQrDataUrl(url))
      .catch(() => undefined);
  }, [qrName, qrBlood, qrPhone]);

  const handleAmenClick = () => {
    const next = amenCount + 1;
    setAmenCount(next);
    localStorage.setItem("athar_amen_count", String(next));
    toast.success("آمين — تقبل الله دعاءكم بظهر الغيب");
  };

  const wealthNum = Number(zakatWealth) || 0;
  const zakatDue = wealthNum > 0 ? (wealthNum * 0.025).toLocaleString("ar-EG", { maximumFractionDigits: 2 }) : "0";

  return (
    <section className="space-y-6">
      {/* Row 1: Smart Time/Friday Widget + Athar Impact Dashboard */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <div className="rounded-2xl bg-white dark:bg-[#121E1A] border border-stone-200 dark:border-[#233830] p-5 flex flex-col justify-between gap-4">
          <div className="flex items-start justify-between gap-3">
            <div>
              <span className="inline-flex items-center gap-1.5 text-[11px] font-bold px-2.5 py-1 rounded-full bg-[#B8860B]/15 text-[#B8860B] dark:text-[#FDE68A]">
                {isFriday ? <Sparkles className="w-3.5 h-3.5" /> : hour >= 5 && hour < 18 ? <Sun className="w-3.5 h-3.5" /> : <Moon className="w-3.5 h-3.5" />}
                <span>{isFriday ? "سنن يوم الجمعة" : "رفيقك الآن"}</span>
              </span>
              <h3 className="text-lg font-extrabold mt-2 text-[#0B4F3B] dark:text-[#10B981]">
                {isFriday ? "بطاقة يوم الجمعة — سورة الكهف" : timeSlot.title}
              </h3>
              <p className="text-xs sm:text-sm text-stone-600 dark:text-stone-300 mt-1">
                {isFriday
                  ? "لا تنسَ قراءة سورة الكهف اليوم، والإكثار من الصلاة على النبي ﷺ، وتحرّي ساعة الاستجابة."
                  : timeSlot.desc}
              </p>
            </div>
          </div>

          <Link
            href={isFriday ? "/quran" : timeSlot.href}
            className="inline-flex items-center justify-center gap-2 rounded-xl bg-[#0B4F3B] dark:bg-[#10B981] text-white dark:text-[#090F0D] text-xs sm:text-sm font-bold min-h-[44px] px-4"
          >
            <BookOpen className="w-4 h-4" strokeWidth={1.5} />
            <span>{isFriday ? "قراءة أو سماع سورة الكهف" : `فتح ${timeSlot.title}`}</span>
          </Link>
        </div>

        {/* لوحة أثرك في الخير */}
        <div className="rounded-2xl bg-white dark:bg-[#121E1A] border border-stone-200 dark:border-[#233830] p-5 space-y-4">
          <div className="flex items-center justify-between">
            <h3 className="text-lg font-extrabold text-[#0B4F3B] dark:text-[#10B981] flex items-center gap-2">
              <Award className="w-5 h-5 text-[#B8860B]" strokeWidth={1.5} />
              <span>لوحة «أثرك في الخير»</span>
            </h3>
            <Link
              href="/blood"
              className="text-xs font-bold text-[#0B4F3B] dark:text-[#6EE7B7] hover:underline"
            >
              شهادة PDF ←
            </Link>
          </div>

          <div className="grid grid-cols-3 gap-2.5 text-center">
            <div className="rounded-xl bg-[#F8F7F4] dark:bg-[#090F0D] border border-stone-200 dark:border-[#233830] p-3">
              <p className="text-lg font-extrabold text-[#0B4F3B] dark:text-[#10B981]">
                {wirdPages}
              </p>
              <p className="text-[11px] opacity-75">صفحات اليوم</p>
            </div>
            <div className="rounded-xl bg-[#F8F7F4] dark:bg-[#090F0D] border border-stone-200 dark:border-[#233830] p-3">
              <p className="text-lg font-extrabold text-[#B8860B] dark:text-[#FDE68A]">
                {tasbihTotal}
              </p>
              <p className="text-[11px] opacity-75">إجمالي التسبيح</p>
            </div>
            <div className="rounded-xl bg-[#F8F7F4] dark:bg-[#090F0D] border border-stone-200 dark:border-[#233830] p-3">
              <p className="text-xs font-extrabold text-[#B91C1C] dark:text-red-400 flex items-center justify-center gap-1 pt-1">
                <Droplet className="w-3.5 h-3.5" />
                <span>{donorDaysLeft}</span>
              </p>
              <p className="text-[11px] opacity-75 mt-1">أهلية التبرع</p>
            </div>
          </div>
        </div>
      </div>

      {/* Row 2: Dua in Absentia + Medical QR Card + Offline Zakat Calculator */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        {/* ركن دعاء بظهر الغيب */}
        <div className="rounded-2xl bg-white dark:bg-[#121E1A] border border-[#B8860B]/40 p-5 flex flex-col justify-between gap-4">
          <div className="space-y-2">
            <span className="text-xs font-bold text-[#B8860B] dark:text-[#FDE68A]">
              ركن «دعاء بظهر الغيب»
            </span>
            <p className="font-amiri text-lg leading-relaxed text-[#0B4F3B] dark:text-[#6EE7B7]">
              {SADAQAH_DEDICATION_TEXT}
            </p>
          </div>
          <button
            type="button"
            onClick={handleAmenClick}
            className="w-full inline-flex items-center justify-center gap-2 rounded-xl bg-[#0B4F3B] dark:bg-[#10B981] text-white dark:text-[#090F0D] text-xs sm:text-sm font-bold min-h-[44px] cursor-pointer"
          >
            <Heart className="w-4 h-4 text-[#FDE68A] dark:text-[#090F0D]" strokeWidth={1.5} />
            <span>آمين — دعوت لهما ({amenCount})</span>
          </button>
        </div>

        {/* بطاقة الطوارئ الطبية QR */}
        <div className="rounded-2xl bg-white dark:bg-[#121E1A] border border-stone-200 dark:border-[#233830] p-5 space-y-3">
          <div className="flex items-center gap-2 text-[#B91C1C] dark:text-red-400 font-bold text-sm">
            <QrCode className="w-4 h-4" strokeWidth={1.5} />
            <span>بطاقة الطوارئ الطبية (QR)</span>
          </div>
          <div className="flex items-center gap-3">
            {qrDataUrl && (
              <img
                src={qrDataUrl}
                alt="Medical Emergency QR"
                width={84}
                height={84}
                className="rounded-xl border border-stone-200 bg-white p-1 shrink-0"
              />
            )}
            <div className="space-y-1.5 flex-1 min-w-0">
              <input
                type="text"
                value={qrName}
                onChange={(e) => setQrName(e.target.value)}
                placeholder="الاسم"
                className="w-full rounded-lg border border-stone-200 dark:border-[#233830] bg-[#F8F7F4] dark:bg-[#090F0D] px-2.5 py-1 text-xs"
              />
              <div className="flex gap-1.5">
                <input
                  type="text"
                  dir="ltr"
                  value={qrBlood}
                  onChange={(e) => setQrBlood(e.target.value)}
                  className="w-16 rounded-lg border border-stone-200 dark:border-[#233830] bg-[#F8F7F4] dark:bg-[#090F0D] px-2 py-1 text-xs font-bold text-center"
                />
                <input
                  type="tel"
                  dir="ltr"
                  value={qrPhone}
                  onChange={(e) => setQrPhone(e.target.value)}
                  className="flex-1 min-w-0 rounded-lg border border-stone-200 dark:border-[#233830] bg-[#F8F7F4] dark:bg-[#090F0D] px-2 py-1 text-xs"
                />
              </div>
            </div>
          </div>
        </div>

        {/* حاسبة الزكاة أوفلاين */}
        <div className="rounded-2xl bg-white dark:bg-[#121E1A] border border-stone-200 dark:border-[#233830] p-5 space-y-3">
          <div className="flex items-center gap-2 text-[#0B4F3B] dark:text-[#10B981] font-bold text-sm">
            <Calculator className="w-4 h-4 text-[#B8860B]" strokeWidth={1.5} />
            <span>حاسبة زكاة المال (أوفلاين)</span>
          </div>
          <input
            type="number"
            min={0}
            value={zakatWealth}
            onChange={(e) => setZakatWealth(e.target.value)}
            placeholder="أدخل إجمالي المال المدخر (حال عليه الحول)"
            className="w-full rounded-xl border border-stone-200 dark:border-[#233830] bg-[#F8F7F4] dark:bg-[#090F0D] px-3 py-2 text-xs sm:text-sm"
          />
          <div className="rounded-xl bg-[#F8F7F4] dark:bg-[#090F0D] border border-stone-200 dark:border-[#233830] p-3 flex items-center justify-between text-xs sm:text-sm">
            <span>الزكاة الواجبة (2.5%):</span>
            <strong className="text-[#0B4F3B] dark:text-[#10B981] text-base">
              {zakatDue}
            </strong>
          </div>
        </div>
      </div>
    </section>
  );
}
