"use client";

import { useEffect, useState } from "react";
import { Capacitor, CapacitorHttp } from "@capacitor/core";
import { AnimatePresence, motion } from "framer-motion";
import { ShieldAlert, X, Trash2 } from "lucide-react";
import { toast } from "sonner";

const NATIVE_ADMIN_URL = "https://athar-alkhair-app.vercel.app/api/admin/reset";

export function OwnerAdminModal() {
  const [open, setOpen] = useState(false);
  const [pin, setPin] = useState("");
  const [target, setTarget] = useState<"donors" | "emergency_requests" | "all">("all");
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    const handleOpen = () => setOpen(true);
    window.addEventListener("athar:open-owner-panel", handleOpen);
    return () => window.removeEventListener("athar:open-owner-panel", handleOpen);
  }, []);

  const handleReset = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!pin.trim()) return;
    setLoading(true);
    try {
      let ok = false;
      if (Capacitor.isNativePlatform()) {
        const res = await CapacitorHttp.post({
          url: NATIVE_ADMIN_URL,
          headers: { "Content-Type": "application/json" },
          data: { pin: pin.trim(), target },
        });
        ok = res.status >= 200 && res.status < 300;
      } else {
        const res = await fetch("/api/admin/reset", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ pin: pin.trim(), target }),
        });
        ok = res.ok;
      }

      if (ok) {
        localStorage.removeItem("athar_my_donor_profile");
        toast.success("تمت إعادة التعيين بنجاح.");
        setPin("");
        setOpen(false);
      } else {
        toast.error("رمز المالك غير صحيح.");
      }
    } catch {
      toast.error("تعذر الاتصال بالخادم.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <AnimatePresence>
      {open && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          className="fixed inset-0 z-[110] bg-black/60 backdrop-blur-sm flex items-center justify-center p-4"
        >
          <motion.div
            initial={{ scale: 0.95, opacity: 0 }}
            animate={{ scale: 1, opacity: 1 }}
            exit={{ scale: 0.95, opacity: 0 }}
            className="relative w-full max-w-sm rounded-3xl bg-white dark:bg-[#121E1A] border border-stone-200 dark:border-[#233830] p-6 space-y-4 shadow-2xl"
          >
            <button
              type="button"
              onClick={() => setOpen(false)}
              className="absolute top-4 left-4 p-1 rounded-lg cursor-pointer"
            >
              <X className="w-5 h-5" />
            </button>

            <div className="flex items-center gap-2 text-[#B91C1C] font-bold">
              <ShieldAlert className="w-5 h-5" />
              <h2>لوحة المالك السرية</h2>
            </div>

            <form onSubmit={handleReset} className="space-y-3">
              <div>
                <label className="block text-xs font-bold mb-1">نطاق التصفير:</label>
                <select
                  value={target}
                  onChange={(e) => setTarget(e.target.value as typeof target)}
                  className="w-full rounded-xl border border-stone-200 dark:border-[#233830] bg-[#F8F7F4] dark:bg-[#090F0D] px-3 py-2 text-sm"
                >
                  <option value="all">تصفير كامل للبيانات التجريبية</option>
                  <option value="donors">تصفير المتبرعين فقط</option>
                  <option value="emergency_requests">تصفير نداءات الاستغاثة فقط</option>
                </select>
              </div>

              <div>
                <label className="block text-xs font-bold mb-1">رمز التحقق (PIN):</label>
                <input
                  type="password"
                  required
                  value={pin}
                  onChange={(e) => setPin(e.target.value)}
                  placeholder="••••••"
                  className="w-full rounded-xl border border-stone-200 dark:border-[#233830] bg-[#F8F7F4] dark:bg-[#090F0D] px-3 py-2 text-sm"
                />
              </div>

              <button
                type="submit"
                disabled={loading}
                className="w-full inline-flex items-center justify-center gap-2 rounded-xl bg-[#B91C1C] text-white text-sm font-bold min-h-[44px] cursor-pointer disabled:opacity-60"
              >
                <Trash2 className="w-4 h-4" />
                <span>{loading ? "جاري التنفيذ..." : "تنفيذ التصفير"}</span>
              </button>
            </form>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
