"use client";

import { useEffect, useRef, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { Bell, MapPin, ShieldCheck, X, CheckCircle2, Volume2, Square } from "lucide-react";
import { Capacitor } from "@capacitor/core";
import { toast } from "sonner";
import { MANUAL_CITY_PRESETS, scheduleDailyPrayerNotifications } from "@/lib/prayer-notifications";

export function PermissionsModal() {
  const [open, setOpen] = useState(false);
  const [notifGranted, setNotifGranted] = useState(false);
  const [locGranted, setLocGranted] = useState(false);
  const [selectedCityId, setSelectedCityId] = useState("madinah");
  const [previewPlaying, setPreviewPlaying] = useState(false);
  const previewAudioRef = useRef<HTMLAudioElement | null>(null);

  useEffect(() => {
    const savedCity = localStorage.getItem("athar_selected_city");
    if (savedCity) setSelectedCityId(savedCity);
    return () => {
      if (previewAudioRef.current) {
        previewAudioRef.current.pause();
      }
    };
  }, []);

  const toggleAdhanPreview = async () => {
    if (previewPlaying && previewAudioRef.current) {
      previewAudioRef.current.pause();
      previewAudioRef.current.currentTime = 0;
      setPreviewPlaying(false);
      window.dispatchEvent(new CustomEvent("athar:adhan-stopped"));
      return;
    }
    try {
      const audio = new Audio("/audio/adhan-adel-katib.mp3");
      previewAudioRef.current = audio;
      audio.onended = () => {
        setPreviewPlaying(false);
        window.dispatchEvent(new CustomEvent("athar:adhan-stopped"));
      };
      await audio.play();
      setPreviewPlaying(true);
    } catch {
      setPreviewPlaying(false);
      toast.error("تعذر تشغيل معاينة الأذان.");
    }
  };

  const checkStatuses = async () => {
    if (Capacitor.isNativePlatform()) {
      try {
        const { LocalNotifications } = await import("@capacitor/local-notifications");
        const nStatus = await LocalNotifications.checkPermissions();
        setNotifGranted(nStatus.display === "granted");
      } catch {
        // ignore
      }
      try {
        const { Geolocation } = await import("@capacitor/geolocation");
        const gStatus = await Geolocation.checkPermissions();
        setLocGranted(gStatus.location === "granted" || gStatus.coarseLocation === "granted");
      } catch {
        // ignore
      }
    } else if (typeof window !== "undefined") {
      if ("Notification" in window) {
        setNotifGranted(Notification.permission === "granted");
      }
    }
  };

  useEffect(() => {
    checkStatuses();

    const prompted = localStorage.getItem("athar_permissions_prompted");
    if (!prompted && Capacitor.isNativePlatform()) {
      const timer = setTimeout(() => {
        setOpen(true);
      }, 2200);
      return () => clearTimeout(timer);
    }

    const handleOpen = () => {
      checkStatuses();
      setOpen(true);
    };
    window.addEventListener("athar:open-permissions", handleOpen);
    return () => window.removeEventListener("athar:open-permissions", handleOpen);
  }, []);

  useEffect(() => {
    const handleOpen = () => {
      checkStatuses();
      setOpen(true);
    };
    window.addEventListener("athar:open-permissions", handleOpen);
    return () => window.removeEventListener("athar:open-permissions", handleOpen);
  }, []);

  const closeModal = () => {
    localStorage.setItem("athar_permissions_prompted", "1");
    setOpen(false);
  };

  const requestNotifications = async () => {
    if (Capacitor.isNativePlatform()) {
      try {
        const { LocalNotifications } = await import("@capacitor/local-notifications");
        const res = await LocalNotifications.requestPermissions();
        const granted = res.display === "granted";
        setNotifGranted(granted);
        if (granted) {
          await scheduleDailyPrayerNotifications();
          toast.success("تم تفعيل وجدولة إشعارات الأذان بنجاح!");
        } else {
          toast.error("لم يتم منح إذن الإشعارات.");
        }
      } catch {
        toast.error("تعذر طلب إذن الإشعارات.");
      }
    } else if ("Notification" in window) {
      const perm = await Notification.requestPermission();
      setNotifGranted(perm === "granted");
      if (perm === "granted") toast.success("تم تفعيل إشعارات المتصفح.");
    }
  };

  const requestLocation = async () => {
    if (Capacitor.isNativePlatform()) {
      try {
        const { Geolocation } = await import("@capacitor/geolocation");
        const res = await Geolocation.requestPermissions();
        const granted =
          res.location === "granted" || res.coarseLocation === "granted";
        setLocGranted(granted);
        if (granted) {
          try {
            const pos = await Geolocation.getCurrentPosition({
              enableHighAccuracy: false,
              timeout: 10000,
              maximumAge: 300000,
            });
            localStorage.setItem(
              "athar_last_gps",
              JSON.stringify({ lat: pos.coords.latitude, lng: pos.coords.longitude })
            );
            await scheduleDailyPrayerNotifications();
            window.dispatchEvent(new CustomEvent("athar:location-updated"));
            Geolocation.getCurrentPosition({ enableHighAccuracy: true, timeout: 15000 })
              .then((refined) => {
                localStorage.setItem(
                  "athar_last_gps",
                  JSON.stringify({ lat: refined.coords.latitude, lng: refined.coords.longitude })
                );
                window.dispatchEvent(new CustomEvent("athar:location-updated"));
              })
              .catch(() => undefined);
          } catch {
            // permission granted even if GPS lock takes longer indoors
          }
          toast.success("تم تفعيل إذن الموقع لحساب المواقيت والقبلة.");
        } else {
          toast.error("لم يتم منح إذن الموقع. يمكنك اختيار مدينتك يدوياً بالأسفل.");
        }
      } catch {
        toast.error("تعذر طلب إذن الموقع. يمكنك اختيار مدينتك يدوياً بالأسفل.");
      }
    } else if (navigator.geolocation) {
      navigator.geolocation.getCurrentPosition(
        (pos) => {
          localStorage.setItem(
            "athar_last_gps",
            JSON.stringify({ lat: pos.coords.latitude, lng: pos.coords.longitude })
          );
          setLocGranted(true);
          window.dispatchEvent(new CustomEvent("athar:location-updated"));
          toast.success("تم تحديد الموقع بنجاح.");
        },
        () => toast.error("لم يتم منح إذن الموقع. يمكنك اختيار مدينتك يدوياً بالأسفل.")
      );
    }
  };

  const requestAllPermissions = async () => {
    await requestNotifications();
    await requestLocation();
  };

  return (
    <AnimatePresence>
      {open && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          className="fixed inset-0 z-[105] bg-black/55 backdrop-blur-sm flex items-center justify-center p-4"
        >
          <motion.div
            initial={{ opacity: 0, scale: 0.96, y: 12 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.96, y: 12 }}
            className="relative w-full max-w-md rounded-3xl bg-white dark:bg-[#0F211C] border border-[#C5A059]/40 dark:border-[#1E3A32] shadow-2xl p-6 space-y-5"
          >
            <button
              type="button"
              onClick={closeModal}
              aria-label="إغلاق"
              className="absolute top-4 left-4 p-1.5 rounded-lg hover:bg-stone-100 dark:hover:bg-[#163029] cursor-pointer"
            >
              <X className="w-5 h-5" strokeWidth={1.5} />
            </button>

            <div className="flex items-center gap-2.5 text-[#0B3B2E] dark:text-[#10B981]">
              <ShieldCheck className="w-6 h-6 text-[#C5A059]" strokeWidth={1.5} />
              <div>
                <h2 className="text-lg font-extrabold">أذونات التطبيق الأساسية</h2>
                <p className="text-xs text-stone-500 dark:text-stone-400">
                  لتشغيل الأذان في الخلفية وحساب القبلة بدقة
                </p>
              </div>
            </div>

            <div className="space-y-3">
              {/* Notifications Card */}
              <div className="rounded-2xl bg-[#FAF8F5] dark:bg-[#071310] border border-stone-200 dark:border-[#1E3A32] p-4 space-y-2.5">
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2 font-bold text-sm">
                    <Bell className="w-4 h-4 text-[#0B3B2E] dark:text-[#10B981]" />
                    <span>تنبيهات الأذان والصلاة</span>
                  </div>
                  <span
                    className={`text-[11px] font-bold px-2.5 py-0.5 rounded-full ${
                      notifGranted
                        ? "bg-[#0B3B2E]/10 dark:bg-[#10B981]/20 text-[#0B3B2E] dark:text-[#10B981]"
                        : "bg-amber-100 dark:bg-amber-950/50 text-amber-700 dark:text-amber-300"
                    }`}
                  >
                    {notifGranted ? "مفعّل ✓" : "غير مفعّل"}
                  </span>
                </div>
                <p className="text-xs text-stone-600 dark:text-stone-300">
                  يسمح بتشغيل صوت الأذان وإظهار إشعارات الصلوات الخمس في موعدها حتى عند إغلاق الهاتف.
                </p>
                {!notifGranted && (
                  <button
                    type="button"
                    onClick={requestNotifications}
                    className="w-full rounded-xl bg-[#0B3B2E] dark:bg-[#10B981] text-white dark:text-[#071310] text-xs font-bold min-h-[40px] cursor-pointer"
                  >
                    تفعيل الآن
                  </button>
                )}

                <button
                  type="button"
                  onClick={toggleAdhanPreview}
                  className="w-full inline-flex items-center justify-center gap-1.5 rounded-xl border border-[#C5A059]/60 bg-white dark:bg-[#0F211C] text-xs font-bold min-h-[38px] cursor-pointer"
                >
                  {previewPlaying ? (
                    <>
                      <Square className="w-3.5 h-3.5 text-[#B91C1C]" />
                      <span>إيقاف معاينة الأذان</span>
                    </>
                  ) : (
                    <>
                      <Volume2 className="w-4 h-4 text-[#0B3B2E] dark:text-[#10B981]" />
                      <span>معاينة صوت الأذان (الشيخ عادل كاتب)</span>
                    </>
                  )}
                </button>
              </div>

              {/* Location Card */}
              <div className="rounded-2xl bg-[#FAF8F5] dark:bg-[#071310] border border-stone-200 dark:border-[#1E3A32] p-4 space-y-2.5">
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2 font-bold text-sm">
                    <MapPin className="w-4 h-4 text-[#C5A059]" />
                    <span>تحديد الموقع والقبلة</span>
                  </div>
                  <span
                    className={`text-[11px] font-bold px-2.5 py-0.5 rounded-full ${
                      locGranted
                        ? "bg-[#0B3B2E]/10 dark:bg-[#10B981]/20 text-[#0B3B2E] dark:text-[#10B981]"
                        : "bg-amber-100 dark:bg-amber-950/50 text-amber-700 dark:text-amber-300"
                    }`}
                  >
                    {locGranted ? "مفعّل ✓" : "غير مفعّل"}
                  </span>
                </div>
                <p className="text-xs text-stone-600 dark:text-stone-300">
                  يُستخدم تلقائياً لتحديد مواقيت الصلاة بدقة واتجاه القبلة الصحيح لموقعك.
                </p>
                {!locGranted && (
                  <button
                    type="button"
                    onClick={requestLocation}
                    className="w-full rounded-xl bg-[#0B3B2E] dark:bg-[#10B981] text-white dark:text-[#071310] text-xs font-bold min-h-[40px] cursor-pointer"
                  >
                    تفعيل الآن
                  </button>
                )}

                <div className="pt-1 space-y-1">
                  <label className="block text-[11px] font-bold text-stone-600 dark:text-stone-300">
                    أو اختر مدينتك يدوياً (يعمل دائماً بدون GPS):
                  </label>
                  <select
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
                      toast.success(`تم حفظ المدينة وإعادة جدولة المواقيت: ${city.label}`);
                    }}
                    className="w-full rounded-xl border border-stone-200 dark:border-[#1E3A32] bg-white dark:bg-[#0F211C] px-3 py-2 text-xs font-bold"
                  >
                    {MANUAL_CITY_PRESETS.map((city) => (
                      <option key={city.id} value={city.id}>
                        {city.label}
                      </option>
                    ))}
                  </select>
                </div>
              </div>
            </div>

            <div className="space-y-2">
              {(!notifGranted || !locGranted) && (
                <button
                  type="button"
                  onClick={requestAllPermissions}
                  className="w-full rounded-xl bg-[#0B4F3B] dark:bg-[#10B981] text-white dark:text-[#090F0D] text-sm font-bold min-h-[44px] cursor-pointer"
                >
                  تفعيل جميع الأذونات
                </button>
              )}
              <button
                type="button"
                onClick={closeModal}
                className="w-full inline-flex items-center justify-center gap-1.5 rounded-xl border border-stone-300 dark:border-[#1E3A32] text-sm font-bold min-h-[44px] cursor-pointer"
              >
                <CheckCircle2 className="w-4 h-4 text-[#0B3B2E] dark:text-[#10B981]" />
                <span>تم — متابعة للتطبيق</span>
              </button>
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
