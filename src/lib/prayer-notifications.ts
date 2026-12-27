import { Capacitor } from "@capacitor/core";

export interface CityPreset {
  id: string;
  label: string;
  lat: number;
  lng: number;
}

export const MANUAL_CITY_PRESETS: CityPreset[] = [
  { id: "makkah", label: "مكة المكرمة", lat: 21.4225, lng: 39.8262 },
  { id: "madinah", label: "المدينة المنورة", lat: 24.4672, lng: 39.6111 },
  { id: "riyadh", label: "الرياض", lat: 24.7136, lng: 46.6753 },
  { id: "jeddah", label: "جدة", lat: 21.4858, lng: 39.1925 },
  { id: "dammam", label: "الدمام", lat: 26.4207, lng: 50.0888 },
  { id: "cairo", label: "القاهرة", lat: 30.0444, lng: 31.2357 },
  { id: "alexandria", label: "الإسكندرية", lat: 31.2001, lng: 29.9187 },
  { id: "dakahlia", label: "الدقهلية", lat: 31.0409, lng: 31.3785 },
  { id: "giza", label: "الجيزة", lat: 30.0131, lng: 31.2089 },
  { id: "sharqia", label: "الشرقية", lat: 30.5877, lng: 31.502 },
  { id: "gharbia", label: "الغربية", lat: 30.7865, lng: 31.0004 },
  { id: "aswan", label: "أسوان", lat: 24.0889, lng: 32.8998 },
];

const DEFAULT_PRAYER_TIMES = [
  { id: 101, key: "Fajr", title: "أذان الفجر", h: 4, m: 55 },
  { id: 102, key: "Dhuhr", title: "أذان الظهر", h: 12, m: 5 },
  { id: 103, key: "Asr", title: "أذان العصر", h: 15, m: 15 },
  { id: 104, key: "Maghrib", title: "أذان المغرب", h: 17, m: 35 },
  { id: 105, key: "Isha", title: "أذان العشاء", h: 18, m: 55 },
];

export async function scheduleDailyPrayerNotifications(): Promise<number> {
  if (typeof window === "undefined" || !Capacitor.isNativePlatform()) return 0;

  try {
    const { LocalNotifications } = await import("@capacitor/local-notifications");
    const perm = await LocalNotifications.checkPermissions();
    if (perm.display !== "granted") return 0;

    try {
      await LocalNotifications.createChannel({
        id: "adhan_channel_v1",
        name: "تنبيهات الأذان ومواقيت الصلاة",
        description: "تنبيهات أوقات الصلوات الخمس بصوت الأذان",
        importance: 5,
        visibility: 1,
        sound: "adhan.mp3",
        vibration: true,
      });
    } catch {
      // ignore if channel already exists
    }

    const now = new Date();
    const notifications = DEFAULT_PRAYER_TIMES.map((p) => {
      const at = new Date(now);
      at.setHours(p.h, p.m, 0, 0);
      if (at <= now) at.setDate(at.getDate() + 1);
      return {
        id: p.id,
        title: p.title,
        body: "حان الآن موعد الصلاة — حيّ على الصلاة",
        channelId: "adhan_channel_v1",
        sound: "adhan.mp3",
        schedule: { at, allowWhileIdle: true },
      };
    });

    await LocalNotifications.cancel({
      notifications: DEFAULT_PRAYER_TIMES.map((p) => ({ id: p.id })),
    });
    await LocalNotifications.schedule({ notifications });
    localStorage.setItem("athar_prayer_notifications_enabled", "1");
    return notifications.length;
  } catch {
    return 0;
  }
}
