"use client";

import { useEffect, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { Bell, CalendarHeart, Droplet, MapPin, Sparkles } from "lucide-react";
import { toast } from "sonner";
import { scheduleDailyPrayerNotifications } from "@/lib/prayer-notifications";

interface WelcomePayload {
  fullName: string;
  bloodType: string;
  city: string;
}

export function PostSignupWelcomeModal() {
  const [open, setOpen] = useState(false);
  const [payload, setPayload] = useState<WelcomePayload | null>(null);
  const [adhanAlerts, setAdhanAlerts] = useState(true);
  const [fastingAlerts, setFastingAlerts] = useState(false);
  const [bloodAlerts, setBloodAlerts] = useState(true);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    const handleTrigger = (e: Event) => {
      if (localStorage.getItem("athar_post_signup_welcome_seen") === "1") return;
      const custom = e as CustomEvent<WelcomePayload>;
      if (custom.detail?.fullName) {
        setPayload(custom.detail);
        setOpen(true);
      }
    };

    window.addEventListener("athar:post-signup-welcome", handleTrigger);
    return () => window.removeEventListener("athar:post-signup-welcome", handleTrigger);
  }, []);

  const handleComplete = async () => {
    setSaving(true);
    try {
      localStorage.setItem("athar_prayer_notifications_enabled", adhanAlerts ? "1" : "0");
      localStorage.setItem("athar_sunnah_fasting_enabled", fastingAlerts ? "1" : "0");
      localStorage.setItem("athar_urgent_blood_alerts", bloodAlerts ? "1" : "0");
      localStorage.setItem("athar_post_signup_welcome_seen", "1");

      if (adhanAlerts || fastingAlerts) {
        await scheduleDailyPrayerNotifications();
      }
      toast.success("تم حفظ تفضيلاتك بنجاح!");
    } catch {
      // ignore
    } finally {
      setSaving(false);
      setOpen(false);
    }
  };

  return (
    <AnimatePresence>
      {open && payload && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          className="fixed inset-0 z-[120] bg-black/60 backdrop-blur-sm flex items-center justify-center p-4"
        >
          <motion.div
            initial={{ opacity: 0, scale: 0.94, y: 14 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.94, y: 14 }}
            className="w-full max-w-md rounded-3xl bg-[#FAF6EE] dark:bg-slate-900 border-2 border-[#D4AF37]/60 p-6 space-y-5 shadow-2xl"
          >
            <div className="text-center space-y-2.5">
              <div className="inline-flex items-center justify-center w-12 h-12 rounded-2xl bg-[#0F5132] text-[#D4AF37] shadow">
                <Sparkles className="w-6 h-6" />
              </div>

              <h2 className="text-xl font-extrabold text-[#0B3B24] dark:text-[#10B981] leading-snug">
                أهلاً بك يا {payload.fullName} في عائلة أثر الخير 🌿
              </h2>

              <div className="flex flex-wrap items-center justify-center gap-2 pt-1">
                <span
                  dir="ltr"
                  className="inline-flex items-center gap-1 rounded-full bg-[#B91C1C] text-white text-xs font-extrabold px-3 py-1"
                >
                  <Droplet className="w-3.5 h-3.5" />
                  <span>{payload.bloodType}</span>
                </span>
                {payload.city && (
                  <span className="inline-flex items-center gap-1 rounded-full bg-[#0F5132]/10 dark:bg-[#10B981]/15 text-[#0F5132] dark:text-[#6EE7B7] text-xs font-bold px-3 py-1">
                    <MapPin className="w-3.5 h-3.5" />
                    <span>{payload.city}</span>
                  </span>
                )}
              </div>
            </div>

            <div className="space-y-2.5">
              <p className="text-xs font-bold text-slate-600 dark:text-slate-300">
                اختر تفضيلاتك السريعة:
              </p>

              {[
                {
                  label: "تفعيل تنبيهات الأذان",
                  icon: Bell,
                  checked: adhanAlerts,
                  onToggle: () => setAdhanAlerts((v) => !v),
                },
                {
                  label: "تذكير صيام الإثنين والخميس والأيام البيض",
                  icon: CalendarHeart,
                  checked: fastingAlerts,
                  onToggle: () => setFastingAlerts((v) => !v),
                },
                {
                  label: "استقبال تنبيهات التبرع العاجلة المطابقة لفصيلتي",
                  icon: Droplet,
                  checked: bloodAlerts,
                  onToggle: () => setBloodAlerts((v) => !v),
                },
              ].map((item) => {
                const Icon = item.icon;
                return (
                  <button
                    key={item.label}
                    type="button"
                    onClick={item.onToggle}
                    className={`w-full flex items-center justify-between gap-3 rounded-2xl border p-3.5 text-right transition-colors cursor-pointer ${
                      item.checked
                        ? "bg-[#0F5132]/10 dark:bg-[#10B981]/15 border-[#0F5132]/40"
                        : "bg-white dark:bg-slate-800 border-stone-200 dark:border-slate-700"
                    }`}
                  >
                    <span className="flex items-center gap-2.5 text-xs sm:text-sm font-bold">
                      <Icon className="w-4 h-4 text-[#C59B27] shrink-0" />
                      <span>{item.label}</span>
                    </span>
                    <span
                      className={`w-10 h-6 rounded-full p-0.5 transition-colors flex items-center shrink-0 ${
                        item.checked ? "bg-[#0F5132] justify-start" : "bg-stone-300 justify-end"
                      }`}
                    >
                      <span className="w-5 h-5 rounded-full bg-white shadow" />
                    </span>
                  </button>
                );
              })}
            </div>

            <button
              type="button"
              disabled={saving}
              onClick={handleComplete}
              className="w-full rounded-xl bg-[#0F5132] hover:opacity-95 text-white font-extrabold min-h-[48px] text-sm border border-[#D4AF37]/50 cursor-pointer disabled:opacity-60"
            >
              {saving ? "جاري الحفظ..." : "ابدأ رحلتك في أثر الخير"}
            </button>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
