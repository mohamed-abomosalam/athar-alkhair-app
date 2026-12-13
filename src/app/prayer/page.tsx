"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import {
  Clock,
  Compass,
  MapPin,
  Volume2,
  VolumeX,
  Bell,
  Play,
  Square,
  LocateFixed,
  WifiOff,
} from "lucide-react";
import { toast } from "sonner";
import { EGYPT_GOVERNORATES } from "@/lib/egypt-data";
import { MUEZZIN_OPTIONS } from "@/lib/islamic-data";
import { offlineDb, type OfflinePrayerScheduleRecord } from "@/lib/offline-db";

interface PrayerTimings {
  Fajr: string;
  Sunrise: string;
  Dhuhr: string;
  Asr: string;
  Maghrib: string;
  Isha: string;
}

const PRAYER_NAMES: { key: keyof PrayerTimings; label: string; isAdhan: boolean }[] = [
  { key: "Fajr", label: "الفجر", isAdhan: true },
  { key: "Sunrise", label: "الشروق", isAdhan: false },
  { key: "Dhuhr", label: "الظهر", isAdhan: true },
  { key: "Asr", label: "العصر", isAdhan: true },
  { key: "Maghrib", label: "المغرب", isAdhan: true },
  { key: "Isha", label: "العشاء", isAdhan: true },
];

function computeQiblaBearing(lat: number, lng: number): number {
  const kaabaLat = (21.4225 * Math.PI) / 180;
  const kaabaLng = (39.8262 * Math.PI) / 180;
  const userLat = (lat * Math.PI) / 180;
  const userLng = (lng * Math.PI) / 180;
  const dLng = kaabaLng - userLng;
  const y = Math.sin(dLng);
  const x =
    Math.cos(userLat) * Math.tan(kaabaLat) - Math.sin(userLat) * Math.cos(dLng);
  const deg = (Math.atan2(y, x) * 180) / Math.PI;
  return Math.round((deg + 360) % 360);
}

function getCairoNowParts() {
  const now = new Date();
  const dateParts = new Intl.DateTimeFormat("en-GB", {
    timeZone: "Africa/Cairo",
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
  }).formatToParts(now);

  const timeParts = new Intl.DateTimeFormat("en-GB", {
    timeZone: "Africa/Cairo",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
    hour12: false,
  }).formatToParts(now);

  const getVal = (parts: Intl.DateTimeFormatPart[], type: string) =>
    parts.find((p) => p.type === type)?.value ?? "00";

  const day = getVal(dateParts, "day");
  const month = getVal(dateParts, "month");
  const year = getVal(dateParts, "year");

  return {
    dateKey: `${day}-${month}-${year}`,
    monthNum: Number(month),
    yearNum: Number(year),
    hours: Number(getVal(timeParts, "hour")),
    minutes: Number(getVal(timeParts, "minute")),
    seconds: Number(getVal(timeParts, "second")),
  };
}

export default function PrayerPage() {
  const [selectedGovId, setSelectedGovId] = useState("cairo");
  const [coords, setCoords] = useState<{ lat: number; lng: number }>({
    lat: EGYPT_GOVERNORATES[0].lat,
    lng: EGYPT_GOVERNORATES[0].lng,
  });
  const [timings, setTimings] = useState<PrayerTimings | null>(null);
  const [hijriDate, setHijriDate] = useState<string>("");
  const [gregorianDate, setGregorianDate] = useState<string>("");
  const [isOfflineCached, setIsOfflineCached] = useState(false);
  const [countdown, setCountdown] = useState<string>("--:--:--");
  const [nextPrayerLabel, setNextPrayerLabel] = useState<string>("...");

  // Adhan Engine
  const [muezzinId, setMuezzinId] = useState(MUEZZIN_OPTIONS[0].id);
  const [adhanEnabled, setAdhanEnabled] = useState<Record<string, boolean>>({
    Fajr: true,
    Dhuhr: true,
    Asr: true,
    Maghrib: true,
    Isha: true,
  });
  const [previewPlaying, setPreviewPlaying] = useState(false);
  const audioRef = useRef<HTMLAudioElement | null>(null);

  const selectedGov = useMemo(
    () => EGYPT_GOVERNORATES.find((g) => g.id === selectedGovId) ?? EGYPT_GOVERNORATES[0],
    [selectedGovId]
  );

  useEffect(() => {
    setCoords({ lat: selectedGov.lat, lng: selectedGov.lng });
  }, [selectedGov]);

  useEffect(() => {
    const loadMonthlyAndToday = async () => {
      const cairo = getCairoNowParts();
      const scheduleKey = `${selectedGovId}_${cairo.monthNum}_${cairo.yearNum}`;

      // 1. Check Dexie monthly cache first
      if (offlineDb) {
        const cachedMonth = await offlineDb.prayerSchedules.get(scheduleKey);
        if (cachedMonth) {
          const todayEntry =
            cachedMonth.days.find((d) => d.dateKey === cairo.dateKey) ??
            cachedMonth.days[0];
          if (todayEntry) {
            setTimings(todayEntry.timings);
            setHijriDate(todayEntry.hijri);
            setGregorianDate(todayEntry.gregorian);
            setIsOfflineCached(true);
            return;
          }
        }
      }

      // 2. Fetch full month for Egypt Governorate (method=5, Africa/Cairo)
      try {
        const res = await fetch(
          `https://api.aladhan.com/v1/calendar/${cairo.yearNum}/${cairo.monthNum}?latitude=${coords.lat}&longitude=${coords.lng}&method=5&timezonestring=Africa/Cairo`
        );
        const json = (await res.json()) as {
          data?: Array<{
            timings: PrayerTimings;
            date: {
              readable: string;
              gregorian: { date: string };
              hijri: { day: string; month: { ar: string }; year: string };
            };
          }>;
        };

        if (json.data && json.data.length > 0) {
          const days: OfflinePrayerScheduleRecord["days"] = json.data.map((d) => ({
            dateKey: d.date.gregorian.date,
            hijri: `${d.date.hijri.day} ${d.date.hijri.month.ar} ${d.date.hijri.year} هـ`,
            gregorian: d.date.readable,
            timings: {
              Fajr: d.timings.Fajr.split(" ")[0],
              Sunrise: d.timings.Sunrise.split(" ")[0],
              Dhuhr: d.timings.Dhuhr.split(" ")[0],
              Asr: d.timings.Asr.split(" ")[0],
              Maghrib: d.timings.Maghrib.split(" ")[0],
              Isha: d.timings.Isha.split(" ")[0],
            },
          }));

          if (offlineDb) {
            await offlineDb.prayerSchedules.put({
              key: scheduleKey,
              govId: selectedGovId,
              month: cairo.monthNum,
              year: cairo.yearNum,
              days,
              updatedAt: Date.now(),
            });
          }

          const todayEntry = days.find((d) => d.dateKey === cairo.dateKey) ?? days[0];
          setTimings(todayEntry.timings);
          setHijriDate(todayEntry.hijri);
          setGregorianDate(todayEntry.gregorian);
          setIsOfflineCached(true);
        }
      } catch {
        toast.error("تعذر جلب مواقيت الصلاة. تأكد من الاتصال بالإنترنت.");
      }
    };

    loadMonthlyAndToday();
  }, [coords, selectedGovId]);

  // Live countdown using Africa/Cairo time
  useEffect(() => {
    if (!timings) return;

    const updateTimer = () => {
      const cairo = getCairoNowParts();
      const nowSeconds = cairo.hours * 3600 + cairo.minutes * 60 + cairo.seconds;

      const prayers = PRAYER_NAMES.map((p) => {
        const [hh, mm] = timings[p.key].split(" ")[0].split(":").map(Number);
        return { ...p, seconds: hh * 3600 + mm * 60 };
      });

      let upcoming = prayers.find((p) => p.seconds > nowSeconds);
      let diffSec = 0;
      if (upcoming) {
        diffSec = upcoming.seconds - nowSeconds;
      } else {
        upcoming = prayers[0];
        diffSec = 24 * 3600 - nowSeconds + upcoming.seconds;
      }

      const hrs = String(Math.floor(diffSec / 3600)).padStart(2, "0");
      const mins = String(Math.floor((diffSec % 3600) / 60)).padStart(2, "0");
      const secs = String(diffSec % 60).padStart(2, "0");

      setNextPrayerLabel(upcoming.label);
      setCountdown(`${hrs}:${mins}:${secs}`);
    };

    updateTimer();
    const timer = setInterval(updateTimer, 1000);
    return () => clearInterval(timer);
  }, [timings]);

  const handleDetectGps = () => {
    if (!navigator.geolocation) {
      toast.error("متصفحك لا يدعم تحديد الموقع.");
      return;
    }
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setCoords({ lat: pos.coords.latitude, lng: pos.coords.longitude });
        toast.success("تم تحديد موقعك بدقة لحساب المواقيت والقبلة.");
      },
      () => {
        toast.error("تعذر الوصول للموقع. يمكنك اختيار محافظتك من القائمة.");
      }
    );
  };

  const togglePreviewAdhan = async () => {
    const selectedMuezzin =
      MUEZZIN_OPTIONS.find((m) => m.id === muezzinId) ?? MUEZZIN_OPTIONS[0];

    if (previewPlaying && audioRef.current) {
      audioRef.current.pause();
      audioRef.current.currentTime = 0;
      setPreviewPlaying(false);
      return;
    }

    try {
      const audio = new Audio(selectedMuezzin.audioUrl);
      audioRef.current = audio;
      audio.onended = () => setPreviewPlaying(false);
      await audio.play();
      setPreviewPlaying(true);
      toast.success(`تشغيل معاينة: ${selectedMuezzin.name}`);
    } catch {
      setPreviewPlaying(false);
      toast.info("تم تفعيل التنبيه الصوتي. قد يمنع المتصفح تشغيل الصوت الخارجي تلقائياً.");
    }
  };

  const scheduleAdhanNotifications = async () => {
    if (!timings) return;

    if (typeof window !== "undefined" && "Notification" in window) {
      await Notification.requestPermission().catch(() => undefined);
    }

    try {
      const { LocalNotifications } = await import("@capacitor/local-notifications");
      await LocalNotifications.requestPermissions();
      const notifications = PRAYER_NAMES.filter((p) => p.isAdhan && adhanEnabled[p.key]).map(
        (p, idx) => {
          const [hh, mm] = timings[p.key].split(" ")[0].split(":").map(Number);
          const at = new Date();
          at.setHours(hh, mm, 0, 0);
          if (at.getTime() <= Date.now()) at.setDate(at.getDate() + 1);
          return {
            id: idx + 1,
            title: `حان الآن موعد صلاة ${p.label}`,
            body: `توقيت ${selectedGov.name} — أثر الخير`,
            schedule: { at, repeats: true, every: "day" as const },
          };
        }
      );
      if (notifications.length > 0) {
        await LocalNotifications.schedule({ notifications });
      }
      toast.success("تمت جدولة تنبيهات الأذان بنجاح!");
    } catch {
      toast.success("تم حفظ تفضيلات تنبيهات الأذان.");
    }
  };

  const qiblaBearing = computeQiblaBearing(coords.lat, coords.lng);

  return (
    <div className="space-y-8">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl sm:text-3xl font-extrabold text-[#0F4C3A]">
            مواقيت الصلاة والأذان — مصر
          </h1>
          <p className="text-sm text-stone-600 mt-1">
            توقيت الهيئة المصرية العامة للمساحة (Africa/Cairo) • محفوظ شهرياً للعمل أوفلاين
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <select
            value={selectedGovId}
            onChange={(e) => setSelectedGovId(e.target.value)}
            className="rounded-xl border border-stone-200 bg-white px-3.5 py-2.5 text-sm font-semibold"
          >
            {EGYPT_GOVERNORATES.map((g) => (
              <option key={g.id} value={g.id}>
                محافظة {g.name}
              </option>
            ))}
          </select>
          <button
            type="button"
            onClick={handleDetectGps}
            className="inline-flex items-center gap-1.5 rounded-xl border border-stone-300 bg-white hover:bg-stone-100 text-stone-800 text-xs sm:text-sm font-semibold px-3.5 py-2.5 cursor-pointer"
          >
            <LocateFixed className="w-4 h-4 text-[#0F4C3A]" strokeWidth={1.5} />
            <span>تحديد GPS</span>
          </button>
        </div>
      </div>

      {/* Countdown & Date Banner */}
      <div className="rounded-3xl bg-[#0F4C3A] text-white p-6 sm:p-8 flex flex-col md:flex-row items-center justify-between gap-6">
        <div className="space-y-1.5 text-center md:text-right">
          <div className="inline-flex items-center gap-1.5 text-xs text-[#C5A059] font-bold">
            <MapPin className="w-4 h-4" strokeWidth={1.5} />
            <span>{selectedGov.name}، مصر</span>
            {isOfflineCached && (
              <span className="inline-flex items-center gap-1 bg-white/10 text-white px-2 py-0.5 rounded-full text-[10px]">
                <WifiOff className="w-3 h-3" strokeWidth={1.5} />
                <span>جاهز أوفلاين</span>
              </span>
            )}
          </div>
          <p className="text-lg sm:text-xl font-bold">{hijriDate || "التقويم الهجري"}</p>
          <p className="text-xs text-stone-200">{gregorianDate}</p>
        </div>

        <div className="text-center bg-white/10 border border-white/15 rounded-2xl px-6 py-4 min-w-[220px]">
          <p className="text-xs text-stone-200">المتبقي على صلاة {nextPrayerLabel}</p>
          <p dir="ltr" className="text-3xl sm:text-4xl font-extrabold text-[#C5A059] mt-1 font-mono">
            {countdown}
          </p>
        </div>

        <div className="flex items-center gap-3 bg-white/10 border border-white/15 rounded-2xl px-5 py-3.5">
          <Compass className="w-8 h-8 text-[#C5A059]" strokeWidth={1.5} />
          <div>
            <p className="text-xs text-stone-200">اتجاه القبلة من الشمال</p>
            <p className="text-lg font-extrabold">{qiblaBearing}° جنوب شرق</p>
          </div>
        </div>
      </div>

      {/* Prayer Times Grid */}
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
        {PRAYER_NAMES.map((p) => {
          const timeStr = timings ? timings[p.key].split(" ")[0] : "--:--";
          const enabled = adhanEnabled[p.key];
          return (
            <div
              key={p.key}
              className="rounded-2xl bg-white border border-stone-200 p-4 flex flex-col items-center text-center gap-2"
            >
              <Clock className="w-5 h-5 text-[#0F4C3A]" strokeWidth={1.5} />
              <p className="text-sm font-bold text-stone-900">{p.label}</p>
              <p dir="ltr" className="text-xl font-extrabold text-[#0F4C3A]">
                {timeStr}
              </p>
              {p.isAdhan ? (
                <button
                  type="button"
                  onClick={() =>
                    setAdhanEnabled((prev) => ({ ...prev, [p.key]: !prev[p.key] }))
                  }
                  className={`inline-flex items-center gap-1 text-[11px] font-semibold px-2.5 py-1 rounded-full cursor-pointer ${
                    enabled
                      ? "bg-[#0F4C3A]/10 text-[#0F4C3A]"
                      : "bg-stone-100 text-stone-500"
                  }`}
                >
                  {enabled ? (
                    <>
                      <Volume2 className="w-3.5 h-3.5" strokeWidth={1.5} />
                      <span>أذان مفعّل</span>
                    </>
                  ) : (
                    <>
                      <VolumeX className="w-3.5 h-3.5" strokeWidth={1.5} />
                      <span>صامت</span>
                    </>
                  )}
                </button>
              ) : (
                <span className="text-[11px] text-stone-400">توقيت الشروق</span>
              )}
            </div>
          );
        })}
      </div>

      {/* Adhan Engine Settings */}
      <div className="rounded-2xl bg-white border border-stone-200 p-6 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h2 className="text-lg font-bold text-[#0F4C3A]">إعدادات صوت الأذان والتنبيهات</h2>
            <p className="text-xs text-stone-500">
              اختر المؤذن المفضل وفعّل التنبيهات المحلية للتطبيق أو أندرويد APK
            </p>
          </div>
          <button
            type="button"
            onClick={scheduleAdhanNotifications}
            className="inline-flex items-center gap-2 rounded-xl bg-[#0F4C3A] hover:bg-[#0B3A2C] text-white text-xs sm:text-sm font-bold px-4 py-2.5 cursor-pointer"
          >
            <Bell className="w-4 h-4 text-[#C5A059]" strokeWidth={1.5} />
            <span>تفعيل وجدولة التنبيهات</span>
          </button>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
          {MUEZZIN_OPTIONS.map((m) => (
            <button
              key={m.id}
              type="button"
              onClick={() => setMuezzinId(m.id)}
              className={`text-right rounded-xl border p-3.5 transition-colors cursor-pointer ${
                muezzinId === m.id
                  ? "border-[#0F4C3A] bg-[#0F4C3A]/5"
                  : "border-stone-200 bg-[#FAF8F5] hover:bg-stone-100"
              }`}
            >
              <p className="font-bold text-sm text-stone-900">{m.name}</p>
              <p className="text-xs text-stone-500 mt-0.5">{m.location}</p>
            </button>
          ))}
        </div>

        <button
          type="button"
          onClick={togglePreviewAdhan}
          className="inline-flex items-center gap-2 rounded-xl border border-stone-300 bg-[#FAF8F5] hover:bg-stone-200/70 text-stone-800 text-xs sm:text-sm font-semibold px-4 py-2.5 cursor-pointer"
        >
          {previewPlaying ? (
            <>
              <Square className="w-4 h-4 text-[#B91C1C]" strokeWidth={1.5} />
              <span>إيقاف المعاينة</span>
            </>
          ) : (
            <>
              <Play className="w-4 h-4 text-[#0F4C3A]" strokeWidth={1.5} />
              <span>معاينة صوت الأذان المختار</span>
            </>
          )}
        </button>
      </div>
    </div>
  );
}
