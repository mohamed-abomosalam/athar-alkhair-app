"use client";

import { useEffect, useMemo, useState } from "react";
import { Capacitor, registerPlugin } from "@capacitor/core";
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
  Shield,
} from "lucide-react";

interface KhushuShieldPluginInterface {
  checkDndPermission: () => Promise<{ granted: boolean }>;
  openDndSettings: () => Promise<void>;
  scheduleShield: (opts: {
    windows: Array<{ startAt: number; endAt: number }>;
  }) => Promise<{ scheduled: number }>;
}

const KhushuShield = registerPlugin<KhushuShieldPluginInterface>("KhushuShield");
import { toast } from "sonner";
import { MUEZZIN_OPTIONS } from "@/lib/islamic-data";
import {
  MANUAL_CITY_PRESETS,
  calculateAstronomicalPrayerTimes,
  getActiveLocationContext,
  isSaudiCoordinates,
  scheduleDailyPrayerNotifications,
  scheduleTestAdhanNotification,
} from "@/lib/prayer-notifications";
import { useAdhanPreview } from "@/lib/adhan-audio-player";
import { QiblaCompass } from "@/components/QiblaCompass";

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
  const [selectedGovId, setSelectedGovId] = useState("madinah");
  const [coords, setCoords] = useState<{ lat: number; lng: number }>({
    lat: MANUAL_CITY_PRESETS[0].lat,
    lng: MANUAL_CITY_PRESETS[0].lng,
  });
  const [timings, setTimings] = useState<PrayerTimings | null>(null);
  const [hijriDate, setHijriDate] = useState<string>("");
  const [gregorianDate, setGregorianDate] = useState<string>("");
  const [isOfflineCached, setIsOfflineCached] = useState(false);
  const [countdown, setCountdown] = useState<string>("--:--:--");
  const [nextPrayerLabel, setNextPrayerLabel] = useState<string>("...");
  const [heading, setHeading] = useState<number | null>(null);

  // Adhan Engine (persisted offline)
  const [muezzinId, setMuezzinId] = useState(MUEZZIN_OPTIONS[0].id);

  // Auto-Khushu Prayer Shield & Fine-Tuning & Sunnah Fasting state
  const [khushuEnabled, setKhushuEnabled] = useState(false);
  const [khushuDuration, setKhushuDuration] = useState<15 | 20 | 30>(20);
  const [dndGranted, setDndGranted] = useState(false);
  const [prayerOffsetMin, setPrayerOffsetMin] = useState<number>(0);
  const [sunnahFastingEnabled, setSunnahFastingEnabled] = useState<boolean>(false);

  useEffect(() => {
    setPrayerOffsetMin(Number(localStorage.getItem("athar_prayer_offset_minutes") || "0") || 0);
    setSunnahFastingEnabled(localStorage.getItem("athar_sunnah_fasting_enabled") === "1");
    const savedCity = localStorage.getItem("athar_selected_city");
    if (savedCity && MANUAL_CITY_PRESETS.some((c) => c.id === savedCity)) {
      setSelectedGovId(savedCity);
    }
    const savedVoice = localStorage.getItem("athar_adhan_voice");
    if (savedVoice && MUEZZIN_OPTIONS.some((m) => m.id === savedVoice)) {
      setMuezzinId(savedVoice);
    }
    const savedKhushu = localStorage.getItem("athar_khushu_enabled") === "1";
    setKhushuEnabled(savedKhushu);
    const savedDur = Number(localStorage.getItem("athar_khushu_duration") || "20");
    if (savedDur === 15 || savedDur === 20 || savedDur === 30) {
      setKhushuDuration(savedDur);
    }
    if (Capacitor.isNativePlatform()) {
      KhushuShield.checkDndPermission()
        .then((res) => setDndGranted(res.granted))
        .catch(() => undefined);
    }
  }, []);

  const handleToggleKhushu = async () => {
    const next = !khushuEnabled;
    if (next && Capacitor.isNativePlatform()) {
      try {
        const perm = await KhushuShield.checkDndPermission();
        setDndGranted(perm.granted);
        if (!perm.granted) {
          await KhushuShield.openDndSettings();
          toast.info("يرجى منح إذن «عدم الإزعاج» ثم تفعيل درع الخشوع.");
          return;
        }
        if (timings) {
          const windows = PRAYER_NAMES.filter((p) => p.isAdhan).map((p) => {
            const [hh, mm] = timings[p.key].split(" ")[0].split(":").map(Number);
            const at = new Date();
            at.setHours(hh, mm, 0, 0);
            if (at.getTime() <= Date.now()) at.setDate(at.getDate() + 1);
            return {
              startAt: at.getTime() - 5 * 60 * 1000,
              endAt: at.getTime() + khushuDuration * 60 * 1000,
            };
          });
          await KhushuShield.scheduleShield({ windows });
        }
      } catch {
        // ignore
      }
    }
    setKhushuEnabled(next);
    localStorage.setItem("athar_khushu_enabled", next ? "1" : "0");
    toast.success(next ? "تم تفعيل درع الخشوع التلقائي!" : "تم إيقاف درع الخشوع.");
  };

  const selectMuezzin = (id: string) => {
    setMuezzinId(id);
    localStorage.setItem("athar_adhan_voice", id);
  };
  const [adhanEnabled, setAdhanEnabled] = useState<Record<string, boolean>>({
    Fajr: true,
    Dhuhr: true,
    Asr: true,
    Maghrib: true,
    Isha: true,
  });
  const { playingTrackId, playAdhanPreview, stopAdhanPreview } = useAdhanPreview();
  const previewPlaying = playingTrackId === "prayer_page_preview";

  useEffect(() => {
    return () => {
      stopAdhanPreview(false);
    };
  }, [stopAdhanPreview]);

  const selectedGov = useMemo(
    () => MANUAL_CITY_PRESETS.find((g) => g.id === selectedGovId) ?? MANUAL_CITY_PRESETS[0],
    [selectedGovId]
  );

  useEffect(() => {
    setCoords({ lat: selectedGov.lat, lng: selectedGov.lng });
  }, [selectedGov]);

  // Device compass listener
  useEffect(() => {
    const handleOrientation = (e: DeviceOrientationEvent) => {
      const webkitHeading = (e as DeviceOrientationEvent & { webkitCompassHeading?: number })
        .webkitCompassHeading;
      if (typeof webkitHeading === "number") {
        setHeading(Math.round(webkitHeading));
      } else if (typeof e.alpha === "number") {
        setHeading(Math.round(360 - e.alpha));
      }
    };
    window.addEventListener("deviceorientation", handleOrientation);
    return () => window.removeEventListener("deviceorientation", handleOrientation);
  }, []);

  useEffect(() => {
    const computeToday = () => {
      const now = new Date();
      const isSA = selectedGov.country === "SA" || isSaudiCoordinates(coords.lat, coords.lng);
      const country: "SA" | "EG" = isSA ? "SA" : "EG";
      const tz: "Asia/Riyadh" | "Africa/Cairo" = isSA ? "Asia/Riyadh" : "Africa/Cairo";
      const calc = calculateAstronomicalPrayerTimes(now, coords.lat, coords.lng, country, tz);

      setTimings(calc.timings);
      try {
        setHijriDate(
          new Intl.DateTimeFormat("ar-SA-u-ca-islamic-umalqura", {
            day: "numeric",
            month: "long",
            year: "numeric",
            timeZone: tz,
          }).format(now) + " هـ"
        );
        setGregorianDate(
          new Intl.DateTimeFormat("ar-EG", {
            weekday: "long",
            day: "numeric",
            month: "long",
            year: "numeric",
            timeZone: tz,
          }).format(now)
        );
      } catch {
        setHijriDate("");
        setGregorianDate("");
      }
      setIsOfflineCached(true);
    };

    computeToday();
  }, [coords, selectedGov]);

  useEffect(() => {
    if (!timings) return;

    const updateTimer = () => {
      const ctx = getActiveLocationContext();
      const isSA = selectedGov.country === "SA" || isSaudiCoordinates(coords.lat, coords.lng);
      const tz = isSA ? "Asia/Riyadh" : "Africa/Cairo";
      const now = new Date();
      const todayCalc = calculateAstronomicalPrayerTimes(
        now,
        coords.lat,
        coords.lng,
        isSA ? "SA" : "EG",
        tz
      );
      const list = [
        { label: "الفجر", date: todayCalc.dates.Fajr },
        { label: "الظهر", date: todayCalc.dates.Dhuhr },
        { label: "العصر", date: todayCalc.dates.Asr },
        { label: "المغرب", date: todayCalc.dates.Maghrib },
        { label: "العشاء", date: todayCalc.dates.Isha },
      ];

      let upcoming = list.find((p) => p.date.getTime() > now.getTime());
      if (!upcoming) {
        const tomorrow = new Date(now);
        tomorrow.setDate(now.getDate() + 1);
        const tomorrowCalc = calculateAstronomicalPrayerTimes(
          tomorrow,
          coords.lat,
          coords.lng,
          isSA ? "SA" : "EG",
          tz
        );
        upcoming = { label: "الفجر", date: tomorrowCalc.dates.Fajr };
      }

      const diffSec = Math.max(0, Math.floor((upcoming.date.getTime() - now.getTime()) / 1000));
      const hrs = String(Math.floor(diffSec / 3600)).padStart(2, "0");
      const mins = String(Math.floor((diffSec % 3600) / 60)).padStart(2, "0");
      const secs = String(diffSec % 60).padStart(2, "0");

      setNextPrayerLabel(upcoming.label);
      setCountdown(`${hrs}:${mins}:${secs}`);
      void ctx;
    };

    updateTimer();
    const timer = setInterval(updateTimer, 1000);
    return () => clearInterval(timer);
  }, [timings]);

  const handleDetectGps = async () => {
    if (Capacitor.isNativePlatform()) {
      try {
        const { Geolocation } = await import("@capacitor/geolocation");
        await Geolocation.requestPermissions();
        const pos = await Geolocation.getCurrentPosition({ enableHighAccuracy: true, timeout: 12000 });
        const next = { lat: pos.coords.latitude, lng: pos.coords.longitude };
        setCoords(next);
        localStorage.setItem("athar_last_gps", JSON.stringify(next));
        await scheduleDailyPrayerNotifications();
        window.dispatchEvent(new CustomEvent("athar:location-updated"));
        toast.success("تم تحديد موقعك بدقة وإعادة جدولة المواقيت.");
        return;
      } catch {
        toast.error("تعذر الوصول للموقع. يمكنك اختيار محافظتك من القائمة.");
        return;
      }
    }

    if (!navigator.geolocation) {
      toast.error("متصفحك لا يدعم تحديد الموقع.");
      return;
    }
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        const next = { lat: pos.coords.latitude, lng: pos.coords.longitude };
        setCoords(next);
        localStorage.setItem("athar_last_gps", JSON.stringify(next));
        window.dispatchEvent(new CustomEvent("athar:location-updated"));
        toast.success("تم تحديد موقعك بدقة لحساب المواقيت والقبلة.");
      },
      () => {
        toast.error("تعذر الوصول للموقع. يمكنك اختيار محافظتك من القائمة.");
      }
    );
  };

  const togglePreviewAdhan = async () => {
    if (previewPlaying) {
      stopAdhanPreview(true);
      return;
    }

    const selectedMuezzin =
      MUEZZIN_OPTIONS.find((m) => m.id === muezzinId) ?? MUEZZIN_OPTIONS[0];
    const audioUrl =
      nextPrayerLabel === "الفجر" || selectedMuezzin.id === "fajr"
        ? selectedMuezzin.fajrSound
        : selectedMuezzin.standardSound;

    const ok = await playAdhanPreview(audioUrl, "prayer_page_preview");
    if (ok) {
      toast.success(`تشغيل: ${selectedMuezzin.name}`);
    } else {
      toast.info("تعذر تشغيل الصوت تلقائياً.");
    }
  };

  const ensureAdhanChannel = async () => {
    if (!Capacitor.isNativePlatform()) return;
    try {
      const { LocalNotifications } = await import("@capacitor/local-notifications");
      await LocalNotifications.createChannel({
        id: "adhan_channel_v1",
        name: "تنبيهات الأذان ومواقيت الصلاة",
        description: "صوت الأذان الحقيقي وتنبيهات الصلوات الخمس",
        importance: 5,
        sound: "adhan.mp3",
        vibration: true,
        visibility: 1,
      });
    } catch {
      // ignore
    }
  };

  useEffect(() => {
    ensureAdhanChannel();
  }, []);

  const scheduleAdhanNotifications = async () => {
    if (typeof window !== "undefined" && "Notification" in window) {
      await Notification.requestPermission().catch(() => undefined);
    }

    try {
      const { LocalNotifications } = await import("@capacitor/local-notifications");
      await LocalNotifications.requestPermissions();
      const count = await scheduleDailyPrayerNotifications();
      toast.success(
        count > 0
          ? `تمت جدولة ${count} تنبيه أذان للأيام السبعة القادمة بصوت الشيخ عادل كاتب!`
          : "تم حفظ تفضيلات تنبيهات الأذان."
      );
    } catch {
      toast.success("تم حفظ تفضيلات تنبيهات الأذان.");
    }
  };

  const handleTestAdhanIn5Seconds = async () => {
    if (Capacitor.isNativePlatform()) {
      try {
        const isFajr = nextPrayerLabel === "الفجر" || muezzinId === "fajr";
        await scheduleTestAdhanNotification(isFajr);
        toast.success("سيصلك إشعار الأذان التجريبي خلال 5 ثوانٍ بصوت الشيخ عادل كاتب!");
        return;
      } catch (err) {
        const msg = err instanceof Error ? err.message : "";
        if (msg === "NOTIFICATION_PERMISSION_DENIED") {
          toast.error("يرجى السماح بإذن الإشعارات أولاً من إعدادات التطبيق.");
        } else {
          toast.error("تعذر جدولة الإشعار التجريبي على هذا الجهاز.");
        }
        return;
      }
    }

    toast.info("سيتم تشغيل صوت الأذان التجريبي خلال 5 ثوانٍ...");
    setTimeout(() => {
      togglePreviewAdhan();
    }, 5000);
  };

  const qiblaBearing = computeQiblaBearing(coords.lat, coords.lng);
  const relativeQibla =
    heading !== null ? (qiblaBearing - heading + 360) % 360 : qiblaBearing;

  return (
    <div className="space-y-8">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl sm:text-3xl font-extrabold text-[#0B4F3B] dark:text-[#10B981]">
            مواقيت الصلاة والأذان
          </h1>
          <p className="text-sm text-stone-600 dark:text-stone-300 mt-1">
            مواقيت دقيقة محفوظة شهرياً للعمل أوفلاين بدون إنترنت
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <select
            value={selectedGovId}
            onChange={async (e) => {
              const id = e.target.value;
              const preset = MANUAL_CITY_PRESETS.find((c) => c.id === id);
              setSelectedGovId(id);
              if (preset) {
                localStorage.setItem("athar_selected_city", preset.id);
                localStorage.setItem(
                  "athar_last_gps",
                  JSON.stringify({ lat: preset.lat, lng: preset.lng })
                );
                await scheduleDailyPrayerNotifications();
                window.dispatchEvent(new CustomEvent("athar:location-updated"));
                toast.success(`تم تحديث المواقيت لـ ${preset.label}`);
              }
            }}
            className="rounded-xl border border-stone-200 dark:border-[#1E3A32] bg-white dark:bg-[#0F211C] px-3.5 py-2.5 text-sm font-semibold"
          >
            {MANUAL_CITY_PRESETS.map((g) => (
              <option key={g.id} value={g.id}>
                {g.label}
              </option>
            ))}
          </select>
          <button
            type="button"
            onClick={handleDetectGps}
            className="inline-flex items-center gap-1.5 rounded-xl border border-stone-300 dark:border-[#1E3A32] bg-white dark:bg-[#0F211C] text-xs sm:text-sm font-semibold px-3.5 min-h-[44px] cursor-pointer"
          >
            <LocateFixed className="w-4 h-4 text-[#0B3B2E] dark:text-[#10B981]" strokeWidth={1.5} />
            <span>تحديد GPS</span>
          </button>
        </div>
      </div>

      {/* Countdown & Qibla Banner */}
      <div className="rounded-3xl bg-[#0B3B2E] text-white p-6 sm:p-8 flex flex-col md:flex-row items-center justify-between gap-6">
        <div className="space-y-1.5 text-center md:text-right">
          <div className="inline-flex items-center gap-1.5 text-xs text-[#E2C275] font-bold">
            <MapPin className="w-4 h-4" strokeWidth={1.5} />
            <span>{selectedGov.label}</span>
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
          <p dir="ltr" className="text-3xl sm:text-4xl font-extrabold text-[#E2C275] mt-1 font-mono">
            {countdown}
          </p>
        </div>

        <div className="flex items-center gap-3 bg-white/10 border border-white/15 rounded-2xl px-5 py-3.5">
          <div
            className="p-2 rounded-full bg-white/10 transition-transform duration-300"
            style={{ transform: `rotate(${relativeQibla}deg)` }}
          >
            <Compass className="w-7 h-7 text-[#E2C275]" strokeWidth={1.5} />
          </div>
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
              className="rounded-2xl bg-white dark:bg-[#0F211C] border border-stone-200 dark:border-[#1E3A32] p-4 flex flex-col items-center text-center gap-2"
            >
              <Clock className="w-5 h-5 text-[#0B3B2E] dark:text-[#10B981]" strokeWidth={1.5} />
              <p className="text-sm font-bold">{p.label}</p>
              <p dir="ltr" className="text-xl font-extrabold text-[#0B3B2E] dark:text-[#10B981]">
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
                      ? "bg-[#0B3B2E]/10 dark:bg-[#10B981]/15 text-[#0B3B2E] dark:text-[#10B981]"
                      : "bg-stone-100 dark:bg-[#071310] text-stone-500"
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
                <span className="text-[11px] opacity-60">توقيت الشروق</span>
              )}
            </div>
          );
        })}
      </div>

      {/* Satellite Qibla Compass */}
      <QiblaCompass
        fallbackCoords={coords}
        locationLabel={selectedGov.label}
      />

      {/* Adhan Engine Settings */}
      <div className="rounded-2xl bg-white dark:bg-[#0F211C] border border-stone-200 dark:border-[#1E3A32] p-6 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h2 className="text-lg font-bold text-[#0B3B2E] dark:text-[#10B981]">
              إعدادات صوت الأذان والتنبيهات (أوفلاين)
            </h2>
            <p className="text-xs text-stone-500 dark:text-stone-400">
              ملف الأذان مدمج داخل التطبيق للعمل بدون إنترنت
            </p>
          </div>
          <button
            type="button"
            onClick={scheduleAdhanNotifications}
            className="inline-flex items-center gap-2 rounded-xl bg-[#0B3B2E] dark:bg-[#10B981] text-white dark:text-[#071310] text-xs sm:text-sm font-bold px-4 min-h-[44px] cursor-pointer"
          >
            <Bell className="w-4 h-4" strokeWidth={1.5} />
            <span>تفعيل وجدولة التنبيهات</span>
          </button>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
          {MUEZZIN_OPTIONS.map((m) => (
            <button
              key={m.id}
              type="button"
              onClick={() => selectMuezzin(m.id)}
              className={`text-right rounded-xl border p-3.5 transition-colors cursor-pointer ${
                muezzinId === m.id
                  ? "border-[#0B3B2E] dark:border-[#10B981] bg-[#0B3B2E]/5 dark:bg-[#10B981]/10"
                  : "border-stone-200 dark:border-[#1E3A32] bg-[#FAF8F5] dark:bg-[#071310]"
              }`}
            >
              <p className="font-bold text-sm">{m.name}</p>
              <p className="text-xs opacity-70 mt-0.5">{m.location}</p>
            </button>
          ))}
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            onClick={togglePreviewAdhan}
            className="inline-flex items-center gap-2 rounded-xl border border-stone-300 dark:border-[#1E3A32] bg-[#FAF8F5] dark:bg-[#071310] text-xs sm:text-sm font-semibold px-4 min-h-[44px] cursor-pointer"
          >
            {previewPlaying ? (
              <>
                <Square className="w-4 h-4 text-[#B91C1C]" strokeWidth={1.5} />
                <span>إيقاف المعاينة</span>
              </>
            ) : (
              <>
                <Play className="w-4 h-4 text-[#0B3B2E] dark:text-[#10B981]" strokeWidth={1.5} />
                <span>معاينة صوت الأذان المدمج</span>
              </>
            )}
          </button>

          <button
            type="button"
            onClick={handleTestAdhanIn5Seconds}
            className="inline-flex items-center gap-2 rounded-xl bg-[#C5A059] hover:bg-[#b58f48] text-[#1A1F1C] text-xs sm:text-sm font-bold px-4 min-h-[44px] cursor-pointer"
          >
            <Bell className="w-4 h-4" strokeWidth={1.5} />
            <span>تجربة صوت الأذان الآن (بعد 5 ثوانٍ)</span>
          </button>
        </div>

        <div className="rounded-xl bg-[#F8F7F4] dark:bg-[#090F0D] border border-stone-200 dark:border-[#233830] p-3.5 text-xs text-stone-600 dark:text-stone-300 leading-relaxed">
          <strong>تنبيه تحسين البطارية (Battery Optimization):</strong> لضمان عمل صوت الأذان في موعده بدقة حتى عند إغلاق الشاشة، يُنصح باستثناء تطبيق «أثر الخير» من قيود توفير الطاقة في إعدادات البطارية بهاتفك.
        </div>

        {/* Fine-Tuning (±5 min) & Sunnah Fasting Reminders */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-2 border-t border-stone-200 dark:border-[#233830]">
          <div className="rounded-xl bg-[#FAF8F5] dark:bg-[#071310] border border-stone-200 dark:border-[#1E3A32] p-3.5 space-y-2">
            <p className="text-xs font-extrabold">ضبط الدقائق الدقيق (±5 دقائق):</p>
            <div className="flex items-center justify-between gap-2">
              <button
                type="button"
                onClick={async () => {
                  const next = Math.max(-5, prayerOffsetMin - 1);
                  setPrayerOffsetMin(next);
                  localStorage.setItem("athar_prayer_offset_minutes", String(next));
                  await scheduleDailyPrayerNotifications();
                  window.dispatchEvent(new CustomEvent("athar:location-updated"));
                }}
                className="px-3 py-1.5 rounded-lg border border-stone-300 dark:border-[#233830] text-xs font-bold cursor-pointer"
              >
                -1 د
              </button>
              <span className="text-xs font-extrabold font-mono" dir="ltr">
                {prayerOffsetMin > 0 ? `+${prayerOffsetMin}` : prayerOffsetMin} min
              </span>
              <button
                type="button"
                onClick={async () => {
                  const next = Math.min(5, prayerOffsetMin + 1);
                  setPrayerOffsetMin(next);
                  localStorage.setItem("athar_prayer_offset_minutes", String(next));
                  await scheduleDailyPrayerNotifications();
                  window.dispatchEvent(new CustomEvent("athar:location-updated"));
                }}
                className="px-3 py-1.5 rounded-lg border border-stone-300 dark:border-[#233830] text-xs font-bold cursor-pointer"
              >
                +1 د
              </button>
            </div>
          </div>

          <div className="rounded-xl bg-[#FAF8F5] dark:bg-[#071310] border border-stone-200 dark:border-[#1E3A32] p-3.5 flex items-center justify-between gap-2">
            <div>
              <p className="text-xs font-extrabold">تذكير صيام السنة</p>
              <p className="text-[10px] text-stone-500 dark:text-stone-400">
                قبل المغرب ليلة الإثنين والخميس والأيام البيض (13-15 هـ)
              </p>
            </div>
            <button
              type="button"
              onClick={async () => {
                const next = !sunnahFastingEnabled;
                setSunnahFastingEnabled(next);
                localStorage.setItem("athar_sunnah_fasting_enabled", next ? "1" : "0");
                await scheduleDailyPrayerNotifications();
                toast.success(next ? "تم تفعيل تذكير صيام السنة" : "تم إيقاف تذكير صيام السنة");
              }}
              className={`shrink-0 px-3 py-1.5 rounded-lg text-xs font-bold cursor-pointer ${
                sunnahFastingEnabled
                  ? "bg-[#0B4F3B] text-white"
                  : "border border-stone-300 dark:border-[#233830]"
              }`}
            >
              {sunnahFastingEnabled ? "مفعّل ✓" : "تفعيل"}
            </button>
          </div>
        </div>
      </div>

      {/* Auto-Khushu Prayer Shield Card */}
      <div className="rounded-2xl bg-white dark:bg-[#121E1A] border border-stone-200 dark:border-[#233830] p-5 space-y-4">
        <div className="flex items-start justify-between gap-3">
          <div className="space-y-1">
            <h2 className="text-base font-bold text-[#0B4F3B] dark:text-[#10B981] flex items-center gap-2">
              <Shield className="w-5 h-5 text-[#B8860B]" strokeWidth={1.5} />
              <span>درع الخشوع التلقائي</span>
            </h2>
            <p className="text-xs text-stone-600 dark:text-stone-300">
              يصمّت الهاتف تلقائياً قبل الصلاة بـ 5 دقائق ويعيد الصوت بعد انتهاء الصلاة
            </p>
          </div>

          <button
            type="button"
            onClick={handleToggleKhushu}
            className={`px-3.5 py-2 rounded-xl text-xs font-bold shrink-0 cursor-pointer ${
              khushuEnabled
                ? "bg-[#0B4F3B] text-white"
                : "bg-[#F8F7F4] dark:bg-[#090F0D] border border-stone-300 dark:border-[#233830]"
            }`}
          >
            {khushuEnabled ? "مفعّل ✓" : "تفعيل"}
          </button>
        </div>

        <div className="flex items-center justify-between gap-2 text-xs">
          <span className="font-bold">مدة الصمت بعد الأذان:</span>
          <div className="flex gap-1.5">
            {([15, 20, 30] as const).map((d) => (
              <button
                key={d}
                type="button"
                onClick={() => {
                  setKhushuDuration(d);
                  localStorage.setItem("athar_khushu_duration", String(d));
                }}
                className={`px-3 py-1.5 rounded-lg font-bold cursor-pointer ${
                  khushuDuration === d
                    ? "bg-[#0B4F3B] text-white"
                    : "bg-[#F8F7F4] dark:bg-[#090F0D] border border-stone-200 dark:border-[#233830]"
                }`}
              >
                {d} دقيقة
              </button>
            ))}
          </div>
        </div>

        {!Capacitor.isNativePlatform() ? (
          <p className="text-[11px] text-stone-500 dark:text-stone-400">
            ملاحظة: يعمل تلقائياً على تطبيق أندرويد.
          </p>
        ) : !dndGranted ? (
          <button
            type="button"
            onClick={() => KhushuShield.openDndSettings()}
            className="w-full rounded-xl border border-[#B8860B] text-xs font-bold py-2 cursor-pointer"
          >
            منح إذن «عدم الإزعاج» في إعدادات أندرويد
          </button>
        ) : null}
      </div>
    </div>
  );
}
