"use client";

import { useEffect, useState } from "react";
import { motion } from "framer-motion";
import { RotateCcw, Sparkles, CheckCircle2, Vibrate } from "lucide-react";
import { Capacitor } from "@capacitor/core";
import { toast } from "sonner";

interface DhikrItem {
  id: string;
  text: string;
  target: number;
  virtue?: string;
}

type AdhkarCategory =
  | "morning"
  | "evening"
  | "after_prayer"
  | "sleep"
  | "ruqyah"
  | "deceased";

const CATEGORIES: { id: AdhkarCategory; label: string }[] = [
  { id: "morning", label: "أذكار الصباح" },
  { id: "evening", label: "أذكار المساء" },
  { id: "after_prayer", label: "أذكار بعد الصلاة" },
  { id: "sleep", label: "أذكار النوم" },
  { id: "ruqyah", label: "الرقية الشرعية" },
  { id: "deceased", label: "أدعية للمتوفى" },
];

const TASBIH_PRESETS = [
  "سبحان الله",
  "الحمد لله",
  "الله أكبر",
  "لا إله إلا الله",
  "أستغفر الله العظيم",
  "اللهم صلِّ على محمد",
];

async function triggerLightHaptic() {
  if (!Capacitor.isNativePlatform()) return;
  try {
    const { Haptics, ImpactStyle } = await import("@capacitor/haptics");
    await Haptics.impact({ style: ImpactStyle.Light });
  } catch {
    // ignore
  }
}

export default function AdhkarPage() {
  const [adhkarMap, setAdhkarMap] = useState<Record<AdhkarCategory, DhikrItem[]> | null>(null);
  const [category, setCategory] = useState<AdhkarCategory>("morning");
  const [counts, setCounts] = useState<Record<string, number>>({});
  const [hapticEnabled, setHapticEnabled] = useState(true);

  // Tasbih state
  const [tasbihPhrase, setTasbihPhrase] = useState(TASBIH_PRESETS[0]);
  const [tasbihTarget, setTasbihTarget] = useState<number>(33);
  const [tasbihCount, setTasbihCount] = useState<number>(0);
  const [lifetimeTotal, setLifetimeTotal] = useState<number>(0);

  useEffect(() => {
    const savedLifetime = localStorage.getItem("athar_tasbih_lifetime");
    if (savedLifetime) {
      setLifetimeTotal(Number(savedLifetime) || 0);
    }

    fetch("/data/adhkar.json")
      .then((res) => res.json())
      .then((data: Record<AdhkarCategory, DhikrItem[]>) => setAdhkarMap(data))
      .catch(() => toast.error("تعذر تحميل الأذكار المحلية."));
  }, []);

  const items = adhkarMap?.[category] ?? [];

  const handleTapDhikr = (id: string, target: number) => {
    const current = counts[id] ?? 0;
    if (current >= target) return;
    if (hapticEnabled) triggerLightHaptic();
    const next = current + 1;
    setCounts((prev) => ({ ...prev, [id]: next }));
    if (next === target) {
      toast.success("أتممت هذا الذكر — تقبل الله منك");
    }
  };

  const handleTapTasbih = () => {
    if (hapticEnabled) triggerLightHaptic();
    const nextCount = tasbihCount + 1;
    const nextLifetime = lifetimeTotal + 1;
    setTasbihCount(nextCount);
    setLifetimeTotal(nextLifetime);
    localStorage.setItem("athar_tasbih_lifetime", String(nextLifetime));

    if (tasbihTarget > 0 && nextCount === tasbihTarget) {
      toast.success(`أتممت ${tasbihTarget} من "${tasbihPhrase}"`);
    }
  };

  const resetCategory = () => {
    const updated = { ...counts };
    for (const item of items) {
      delete updated[item.id];
    }
    setCounts(updated);
  };

  return (
    <div className="space-y-8">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl sm:text-3xl font-extrabold text-[#0B3B2E] dark:text-[#10B981]">
            الأذكار والمسبحة الإلكترونية
          </h1>
          <p className="text-sm text-stone-600 dark:text-stone-300 mt-1">
            حصن المسلم الكامل يعمل أوفلاين 100% مع عداد تسبيح تفاعلي
          </p>
        </div>

        <button
          type="button"
          onClick={() => setHapticEnabled((v) => !v)}
          className={`inline-flex items-center gap-1.5 rounded-xl border px-3.5 min-h-[44px] text-xs font-bold cursor-pointer ${
            hapticEnabled
              ? "bg-[#0B3B2E]/10 dark:bg-[#10B981]/15 border-[#0B3B2E]/30 text-[#0B3B2E] dark:text-[#10B981]"
              : "bg-white dark:bg-[#0F211C] border-stone-200 dark:border-[#1E3A32] text-stone-500"
          }`}
        >
          <Vibrate className="w-4 h-4" strokeWidth={1.5} />
          <span>{hapticEnabled ? "الاهتزاز مفعّل" : "الاهتزاز متوقف"}</span>
        </button>
      </div>

      {/* Category Tabs */}
      <div className="flex flex-wrap gap-2">
        {CATEGORIES.map((cat) => (
          <button
            key={cat.id}
            type="button"
            onClick={() => setCategory(cat.id)}
            className={`px-4 min-h-[44px] rounded-xl text-xs sm:text-sm font-bold transition-colors cursor-pointer ${
              category === cat.id
                ? "bg-[#0B3B2E] dark:bg-[#10B981] text-white dark:text-[#071310]"
                : "bg-white dark:bg-[#0F211C] border border-stone-200 dark:border-[#1E3A32] text-stone-700 dark:text-stone-200"
            }`}
          >
            {cat.label}
          </button>
        ))}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Adhkar Cards */}
        <div className="lg:col-span-2 space-y-4">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-stone-500 dark:text-stone-400">
              اضغط على بطاقة الذكر لاحتساب التكرار
            </span>
            <button
              type="button"
              onClick={resetCategory}
              className="inline-flex items-center gap-1 text-xs font-semibold text-stone-600 dark:text-stone-300 hover:text-[#0B3B2E] cursor-pointer"
            >
              <RotateCcw className="w-3.5 h-3.5" strokeWidth={1.5} />
              <span>إعادة تعيين</span>
            </button>
          </div>

          {items.map((item) => {
            const current = counts[item.id] ?? 0;
            const done = current >= item.target;
            const pct = Math.min(100, Math.round((current / Math.max(1, item.target)) * 100));

            return (
              <motion.button
                key={item.id}
                type="button"
                whileTap={{ scale: 0.99 }}
                onClick={() => handleTapDhikr(item.id, item.target)}
                className={`w-full text-right rounded-2xl border p-5 transition-colors cursor-pointer ${
                  done
                    ? "bg-[#0B3B2E]/10 dark:bg-[#10B981]/15 border-[#0B3B2E]/40 dark:border-[#10B981]/40"
                    : "bg-white dark:bg-[#0F211C] border-stone-200 dark:border-[#1E3A32]"
                }`}
              >
                <p className="font-amiri text-xl sm:text-2xl leading-loose">
                  {item.text}
                </p>
                {item.virtue && (
                  <p className="text-xs text-[#0B3B2E] dark:text-[#E2C275] mt-2">{item.virtue}</p>
                )}

                <div className="mt-4 space-y-2">
                  <div className="w-full h-1.5 rounded-full bg-stone-200 dark:bg-[#071310] overflow-hidden">
                    <div
                      className="h-full bg-[#0B3B2E] dark:bg-[#10B981] transition-all"
                      style={{ width: `${pct}%` }}
                    />
                  </div>
                  <div className="flex items-center justify-between">
                    <span className="text-xs opacity-70">التكرار المطلوب: {item.target}</span>
                    <span
                      className={`inline-flex items-center gap-1.5 text-xs font-bold px-3 py-1 rounded-full ${
                        done
                          ? "bg-[#0B3B2E] dark:bg-[#10B981] text-white dark:text-[#071310]"
                          : "bg-[#FAF8F5] dark:bg-[#071310] border border-stone-200 dark:border-[#1E3A32]"
                      }`}
                    >
                      {done && <CheckCircle2 className="w-3.5 h-3.5" strokeWidth={1.5} />}
                      <span>
                        {current} / {item.target}
                      </span>
                    </span>
                  </div>
                </div>
              </motion.button>
            );
          })}
        </div>

        {/* Interactive Electronic Tasbih */}
        <div className="rounded-2xl bg-white dark:bg-[#0F211C] border border-stone-200 dark:border-[#1E3A32] p-6 h-fit sticky top-20 flex flex-col items-center text-center gap-4">
          <div className="flex items-center gap-2 text-[#0B3B2E] dark:text-[#10B981] font-bold">
            <Sparkles className="w-5 h-5 text-[#C5A059] dark:text-[#E2C275]" strokeWidth={1.5} />
            <h2>المسبحة الإلكترونية</h2>
          </div>

          <select
            value={tasbihPhrase}
            onChange={(e) => {
              setTasbihPhrase(e.target.value);
              setTasbihCount(0);
            }}
            className="w-full rounded-xl border border-stone-200 dark:border-[#1E3A32] bg-[#FAF8F5] dark:bg-[#071310] px-3 py-2 text-xs font-bold text-center"
          >
            {TASBIH_PRESETS.map((p) => (
              <option key={p} value={p}>
                {p}
              </option>
            ))}
          </select>

          <div className="flex items-center gap-1.5">
            {[
              { val: 33, label: "33" },
              { val: 100, label: "100" },
              { val: 0, label: "∞" },
            ].map((t) => (
              <button
                key={t.label}
                type="button"
                onClick={() => setTasbihTarget(t.val)}
                className={`px-3 py-1 rounded-lg text-xs font-bold border cursor-pointer ${
                  tasbihTarget === t.val
                    ? "bg-[#0B3B2E] dark:bg-[#10B981] text-white dark:text-[#071310] border-transparent"
                    : "border-stone-200 dark:border-[#1E3A32]"
                }`}
              >
                {t.label}
              </button>
            ))}
          </div>

          <motion.button
            type="button"
            whileTap={{ scale: 0.93 }}
            onClick={handleTapTasbih}
            className="w-44 h-44 rounded-full bg-[#0B3B2E] dark:bg-[#10B981] text-white dark:text-[#071310] shadow-lg border-4 border-[#C5A059]/70 flex flex-col items-center justify-center gap-1 cursor-pointer select-none"
          >
            <span className="text-4xl font-extrabold font-mono">{tasbihCount}</span>
            <span className="text-xs opacity-90 px-2 truncate max-w-[140px]">
              {tasbihPhrase}
            </span>
          </motion.button>

          <p className="text-xs text-stone-500 dark:text-stone-400">
            إجمالي تسبيحاتك المحفوظة: <strong>{lifetimeTotal}</strong>
          </p>

          <button
            type="button"
            onClick={() => setTasbihCount(0)}
            className="inline-flex items-center gap-1.5 text-xs font-semibold text-stone-600 dark:text-stone-300 hover:text-[#B91C1C] cursor-pointer"
          >
            <RotateCcw className="w-3.5 h-3.5" strokeWidth={1.5} />
            <span>تصفير الدورة الحالية</span>
          </button>
        </div>
      </div>
    </div>
  );
}
