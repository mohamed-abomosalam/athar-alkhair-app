import { Capacitor, registerPlugin } from "@capacitor/core";
import { Coordinates, CalculationMethod, PrayerTimes, Madhab } from "adhan";

interface NativeAdhanPluginInterface {
  scheduleTestAdhan: (opts: {
    isFajr: boolean;
    title: string;
    body: string;
  }) => Promise<{ scheduled: boolean }>;
  scheduleWeeklyPrayers: (opts: { prayersJson: string }) => Promise<{ scheduled: number }>;
  stopAdhan: () => Promise<void>;
  playPreview: (opts: { isFajr: boolean }) => Promise<void>;
  stopPreview: (opts: { notify: boolean }) => Promise<void>;
}

export const NativeAdhan = registerPlugin<NativeAdhanPluginInterface>("NativeAdhan");

export interface CityPreset {
  id: string;
  label: string;
  country: "SA" | "EG";
  timezone: "Asia/Riyadh" | "Africa/Cairo";
  lat: number;
  lng: number;
}

export const MANUAL_CITY_PRESETS: CityPreset[] = [
  { id: "madinah", label: "المدينة المنورة", country: "SA", timezone: "Asia/Riyadh", lat: 24.4672, lng: 39.6112 },
  { id: "makkah", label: "مكة المكرمة", country: "SA", timezone: "Asia/Riyadh", lat: 21.4225, lng: 39.8262 },
  { id: "riyadh", label: "الرياض", country: "SA", timezone: "Asia/Riyadh", lat: 24.7136, lng: 46.6753 },
  { id: "jeddah", label: "جدة", country: "SA", timezone: "Asia/Riyadh", lat: 21.4858, lng: 39.1925 },
  { id: "dammam", label: "الدمام", country: "SA", timezone: "Asia/Riyadh", lat: 26.4207, lng: 50.0888 },
  { id: "taif", label: "الطائف", country: "SA", timezone: "Asia/Riyadh", lat: 21.2703, lng: 40.4158 },
  { id: "yanbu", label: "ينبع", country: "SA", timezone: "Asia/Riyadh", lat: 24.0895, lng: 38.0618 },
  { id: "tabuk", label: "تبوك", country: "SA", timezone: "Asia/Riyadh", lat: 28.3835, lng: 36.5662 },
  { id: "qassim", label: "القصيم", country: "SA", timezone: "Asia/Riyadh", lat: 26.326, lng: 43.975 },
  { id: "abha", label: "أبها", country: "SA", timezone: "Asia/Riyadh", lat: 18.2164, lng: 42.5053 },
  { id: "cairo", label: "القاهرة", country: "EG", timezone: "Africa/Cairo", lat: 30.0444, lng: 31.2357 },
  { id: "alexandria", label: "الإسكندرية", country: "EG", timezone: "Africa/Cairo", lat: 31.2001, lng: 29.9187 },
  { id: "dakahlia", label: "الدقهلية", country: "EG", timezone: "Africa/Cairo", lat: 31.0409, lng: 31.3785 },
  { id: "giza", label: "الجيزة", country: "EG", timezone: "Africa/Cairo", lat: 30.0131, lng: 31.2089 },
  { id: "sharqia", label: "الشرقية", country: "EG", timezone: "Africa/Cairo", lat: 30.5877, lng: 31.502 },
  { id: "gharbia", label: "الغربية", country: "EG", timezone: "Africa/Cairo", lat: 30.7865, lng: 31.0004 },
  { id: "aswan", label: "أسوان", country: "EG", timezone: "Africa/Cairo", lat: 24.0889, lng: 32.8998 },
];

export function isSaudiCoordinates(lat: number, lng: number): boolean {
  return lat >= 16.0 && lat <= 32.5 && lng >= 34.4 && lng <= 56.0;
}

export function getActiveLocationContext(): {
  cityLabel: string;
  country: "SA" | "EG";
  timezone: "Asia/Riyadh" | "Africa/Cairo";
  lat: number;
  lng: number;
  methodBadge: string;
} {
  if (typeof window === "undefined") {
    const def = MANUAL_CITY_PRESETS[0];
    return {
      cityLabel: def.label,
      country: def.country,
      timezone: def.timezone,
      lat: def.lat,
      lng: def.lng,
      methodBadge: `تقويم أم القرى — ${def.label}`,
    };
  }

  const savedCityId = localStorage.getItem("athar_selected_city");
  const matchedPreset = MANUAL_CITY_PRESETS.find((c) => c.id === savedCityId);

  let lat = matchedPreset?.lat ?? 24.4672;
  let lng = matchedPreset?.lng ?? 39.6112;
  let cityLabel = matchedPreset?.label ?? "المدينة المنورة";

  try {
    const rawGps = localStorage.getItem("athar_last_gps");
    if (rawGps) {
      const parsed = JSON.parse(rawGps) as { lat?: number; lng?: number };
      if (typeof parsed.lat === "number" && typeof parsed.lng === "number") {
        lat = parsed.lat;
        lng = parsed.lng;
        if (!matchedPreset) cityLabel = "موقعك الحالي (GPS)";
      }
    }
  } catch {
    // ignore
  }

  const isSA = matchedPreset ? matchedPreset.country === "SA" : isSaudiCoordinates(lat, lng);
  const country: "SA" | "EG" = isSA ? "SA" : "EG";
  const timezone: "Asia/Riyadh" | "Africa/Cairo" = isSA ? "Asia/Riyadh" : "Africa/Cairo";
  const methodBadge = isSA
    ? `تقويم أم القرى — ${cityLabel}`
    : `الهيئة المصرية العامة للمساحة — ${cityLabel}`;

  return { cityLabel, country, timezone, lat, lng, methodBadge };
}

function formatTimeInZone(date: Date, timeZone: string): string {
  try {
    return new Intl.DateTimeFormat("en-GB", {
      timeZone,
      hour: "2-digit",
      minute: "2-digit",
      hour12: false,
    }).format(date);
  } catch {
    const hh = String(date.getHours()).padStart(2, "0");
    const mm = String(date.getMinutes()).padStart(2, "0");
    return `${hh}:${mm}`;
  }
}

export function getPrayerOffsetMinutes(): number {
  if (typeof window === "undefined") return 0;
  const raw = Number(localStorage.getItem("athar_prayer_offset_minutes") ?? "0");
  return Number.isFinite(raw) ? Math.max(-5, Math.min(5, raw)) : 0;
}

export function calculateAstronomicalPrayerTimes(
  date: Date,
  lat: number,
  lng: number,
  country: "SA" | "EG",
  timezone: "Asia/Riyadh" | "Africa/Cairo"
) {
  const params =
    country === "SA" ? CalculationMethod.UmmAlQura() : CalculationMethod.Egyptian();
  params.madhab = Madhab.Shafi;

  const pt = new PrayerTimes(new Coordinates(lat, lng), date, params);
  const offsetMs = getPrayerOffsetMinutes() * 60 * 1000;

  const fajr = new Date(pt.fajr.getTime() + offsetMs);
  const sunrise = new Date(pt.sunrise.getTime() + offsetMs);
  const dhuhr = new Date(pt.dhuhr.getTime() + offsetMs);
  const asr = new Date(pt.asr.getTime() + offsetMs);
  const maghrib = new Date(pt.maghrib.getTime() + offsetMs);
  const isha = new Date(pt.isha.getTime() + offsetMs);

  return {
    timings: {
      Fajr: formatTimeInZone(fajr, timezone),
      Sunrise: formatTimeInZone(sunrise, timezone),
      Dhuhr: formatTimeInZone(dhuhr, timezone),
      Asr: formatTimeInZone(asr, timezone),
      Maghrib: formatTimeInZone(maghrib, timezone),
      Isha: formatTimeInZone(isha, timezone),
    },
    dates: {
      Fajr: fajr,
      Dhuhr: dhuhr,
      Asr: asr,
      Maghrib: maghrib,
      Isha: isha,
    },
  };
}

export async function scheduleDailyPrayerNotifications(): Promise<number> {
  if (typeof window === "undefined" || !Capacitor.isNativePlatform()) return 0;

  try {
    const { LocalNotifications } = await import("@capacitor/local-notifications");
    let perm = await LocalNotifications.checkPermissions();
    if (perm.display !== "granted") {
      perm = await LocalNotifications.requestPermissions();
    }
    if (perm.display !== "granted") return 0;

    const ctx = getActiveLocationContext();
    const now = new Date();
    const payload: Array<{
      id: number;
      triggerAt: number;
      isFajr: boolean;
      title: string;
      body: string;
    }> = [];

    const PRAYER_LABELS: Array<{ key: "Fajr" | "Dhuhr" | "Asr" | "Maghrib" | "Isha"; title: string }> = [
      { key: "Fajr", title: "أذان الفجر" },
      { key: "Dhuhr", title: "أذان الظهر" },
      { key: "Asr", title: "أذان العصر" },
      { key: "Maghrib", title: "أذان المغرب" },
      { key: "Isha", title: "أذان العشاء" },
    ];

    let notifId = 3000;
    for (let dayOffset = 0; dayOffset < 7; dayOffset++) {
      const targetDate = new Date(now);
      targetDate.setDate(now.getDate() + dayOffset);
      const calc = calculateAstronomicalPrayerTimes(
        targetDate,
        ctx.lat,
        ctx.lng,
        ctx.country,
        ctx.timezone
      );

      for (const p of PRAYER_LABELS) {
        const prayerDate = calc.dates[p.key];
        notifId += 1;
        if (prayerDate.getTime() <= now.getTime()) continue;

        const isFajr = p.key === "Fajr";
        payload.push({
          id: notifId,
          triggerAt: prayerDate.getTime(),
          isFajr,
          title: `${p.title} — ${ctx.cityLabel}`,
          body: isFajr
            ? "الصلاة خير من النوم — حان الآن موعد صلاة الفجر"
            : "حان الآن موعد الصلاة بصوت الشيخ عادل كاتب — حيّ على الصلاة",
        });
      }
    }

    const res = await NativeAdhan.scheduleWeeklyPrayers({
      prayersJson: JSON.stringify(payload),
    });

    // Optional Sunnah Fasting pre-Maghrib reminders (Monday, Thursday, & Ayyam Al-Beed 13/14/15 Hijri)
    if (localStorage.getItem("athar_sunnah_fasting_enabled") === "1") {
      const fastingNotifs: Array<{
        id: number;
        title: string;
        body: string;
        schedule: { at: Date; allowWhileIdle: boolean };
      }> = [];

      for (let dayOffset = 0; dayOffset < 7; dayOffset++) {
        const evening = new Date(now);
        evening.setDate(now.getDate() + dayOffset);
        const tomorrow = new Date(evening);
        tomorrow.setDate(evening.getDate() + 1);

        const dayOfWeek = tomorrow.getDay(); // 1 = Monday, 4 = Thursday
        let hijriDay = 0;
        try {
          const hd = new Intl.DateTimeFormat("en-u-ca-islamic-umalqura", {
            day: "numeric",
            timeZone: ctx.timezone,
          }).format(tomorrow);
          hijriDay = Number(hd) || 0;
        } catch {
          hijriDay = 0;
        }

        const reasons: string[] = [];
        if (dayOfWeek === 1) reasons.push("صيام الإثنين");
        if (dayOfWeek === 4) reasons.push("صيام الخميس");
        if (hijriDay === 13 || hijriDay === 14 || hijriDay === 15) {
          reasons.push(`الأيام البيض (${hijriDay} هـ)`);
        }

        if (reasons.length > 0) {
          const calc = calculateAstronomicalPrayerTimes(
            evening,
            ctx.lat,
            ctx.lng,
            ctx.country,
            ctx.timezone
          );
          const preMaghrib = new Date(calc.dates.Maghrib.getTime() - 20 * 60 * 1000);
          if (preMaghrib.getTime() > now.getTime()) {
            fastingNotifs.push({
              id: 4100 + dayOffset,
              title: `تذكير صيام السنة غداً: ${reasons.join(" • ")}`,
              body: "جدّد نية الصيام الليلة تقرّباً إلى الله تعالى.",
              schedule: { at: preMaghrib, allowWhileIdle: true },
            });
          }
        }
      }

      if (fastingNotifs.length > 0) {
        await LocalNotifications.schedule({ notifications: fastingNotifs });
      }
    }

    localStorage.setItem("athar_prayer_notifications_enabled", "1");
    return res.scheduled ?? payload.length;
  } catch {
    return 0;
  }
}

export async function scheduleTestAdhanNotification(isFajr = false): Promise<boolean> {
  if (typeof window === "undefined" || !Capacitor.isNativePlatform()) return false;
  const { LocalNotifications } = await import("@capacitor/local-notifications");
  let perm = await LocalNotifications.checkPermissions();
  if (perm.display !== "granted") {
    perm = await LocalNotifications.requestPermissions();
  }
  if (perm.display !== "granted") {
    throw new Error("NOTIFICATION_PERMISSION_DENIED");
  }

  const res = await NativeAdhan.scheduleTestAdhan({
    isFajr,
    title: isFajr
      ? "تجربة أذان الفجر — الشيخ عادل كاتب"
      : "تجربة صوت الأذان — الشيخ عادل كاتب",
    body: isFajr
      ? "الصلاة خير من النوم — إشعار تجريبي"
      : "الله أكبر الله أكبر — إشعار تجريبي لصوت الأذان",
  });
  return Boolean(res.scheduled);
}
