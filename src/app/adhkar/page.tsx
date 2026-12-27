"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import {
  RotateCcw,
  Sparkles,
  CheckCircle2,
  Vibrate,
  ArrowRight,
  Sun,
  Moon,
  BookHeart,
  Landmark,
  BedDouble,
  ShieldCheck,
} from "lucide-react";
import { Capacitor } from "@capacitor/core";
import { toast } from "sonner";
import { offlineDb } from "@/lib/offline-db";
import { useAtharStore } from "@/store/useAtharStore";

interface DhikrItem {
  id: string;
  text: string;
  target: number;
  virtue?: string;
}

type AdhkarCategory =
  | "after_prayer"
  | "morning"
  | "evening"
  | "sleep_wakeup"
  | "mosque_wudu_adhan"
  | "duas_ruqyah";

const CATEGORIES: {
  id: AdhkarCategory;
  label: string;
  subtitle: string;
  icon: typeof Sun;
}[] = [
  {
    id: "after_prayer",
    label: "أذكار بعد الصلاة المفروضة",
    subtitle: "الاستغفار، التسبيح 33، التحميد، التكبير، آية الكرسي والمعوذات",
    icon: ShieldCheck,
  },
  {
    id: "morning",
    label: "أذكار الصباح",
    subtitle: "سيد الاستغفار والتحصين الصباحي الكامل",
    icon: Sun,
  },
  {
    id: "evening",
    label: "أذكار المساء",
    subtitle: "أذكار المساء والوقاية والسكينة",
    icon: Moon,
  },
  {
    id: "sleep_wakeup",
    label: "أذكار النوم والاستيقاظ",
    subtitle: "ما يُقال قبل النوم وعند الاستيقاظ",
    icon: BedDouble,
  },
  {
    id: "mosque_wudu_adhan",
    label: "أذكار المسجد والوضوء والأذان",
    subtitle: "أذكار الوضوء وسماع الأذان ودخول المسجد",
    icon: Landmark,
  },
  {
    id: "duas_ruqyah",
    label: "أدعية قرآنية ونبوية والرقية الشرعية",
    subtitle: "جوامع الدعاء والرقية الشرعية والدعاء للمتوفى",
    icon: BookHeart,
  },
];

const TASBIH_PRESETS = [
  { phrase: "سبحان الله", target: 33 },
  { phrase: "الحمد لله", target: 33 },
  { phrase: "الله أكبر", target: 33 },
  { phrase: "أستغفر الله", target: 100 },
  { phrase: "الصلاة على النبي", target: 100 },
];

async function triggerHapticTap() {
  if (!Capacitor.isNativePlatform()) return;
  try {
    const { Haptics, ImpactStyle } = await import("@capacitor/haptics");
    await Haptics.impact({ style: ImpactStyle.Light });
  } catch {
    // ignore
  }
}

async function triggerHapticSuccess() {
  if (!Capacitor.isNativePlatform()) return;
  try {
    const { Haptics, NotificationType } = await import("@capacitor/haptics");
    await Haptics.notification({ type: NotificationType.Success });
  } catch {
    // ignore
  }
}

export default function AdhkarPage() {
  const [adhkarMap, setAdhkarMap] = useState<Record<AdhkarCategory, DhikrItem[]> | null>(null);
  const [activeCategory, setActiveCategory] = useState<AdhkarCategory | null>(null);
  const [hapticEnabled, setHapticEnabled] = useState(true);
  const [autoAdvance, setAutoAdvance] = useState(true);

  const [tasbihPhrase, setTasbihPhrase] = useState(TASBIH_PRESETS[0].phrase);
  const [tasbihTarget, setTasbihTarget] = useState<number>(TASBIH_PRESETS[0].target);

  const {
    adhkarProgress,
    incrementAdhkar,
    resetAdhkarCategory,
    tasbihCount,
    tasbihLifetime,
    incrementTasbih,
    resetTasbih,
  } = useAtharStore();

  const cardRefs = useRef<Record<string, HTMLDivElement | null>>({});

  useEffect(() => {
    const loadAdhkar = async () => {
      try {
        if (offlineDb) {
          const cached = await offlineDb.jsonCache.get("adhkar_v2");
          if (cached?.payload) {
            setAdhkarMap(cached.payload as Record<AdhkarCategory, DhikrItem[]>);
            return;
          }
        }
      } catch {
        // fallback to fetch
      }

      try {
        const res = await fetch("/data/adhkar.json");
        const data = (await res.json()) as Record<AdhkarCategory, DhikrItem[]>;
        setAdhkarMap(data);
        if (offlineDb) {
          await offlineDb.jsonCache.put({
            key: "adhkar_v2",
            payload: data,
            updatedAt: Date.now(),
          });
        }
      } catch {
        toast.error("تعذر تحميل الأذكار المحلية.");
      }
    };

    loadAdhkar();

    if (typeof window !== "undefined") {
      const params = new URLSearchParams(window.location.search);
      const catParam = params.get("category") as AdhkarCategory | null;
      if (catParam && CATEGORIES.some((c) => c.id === catParam)) {
        setActiveCategory(catParam);
      }
    }
  }, []);

  const activeItems = useMemo(
    () => (activeCategory ? adhkarMap?.[activeCategory] ?? [] : []),
    [activeCategory, adhkarMap]
  );

  const activeCounts = useMemo(
    () => (activeCategory ? adhkarProgress[activeCategory] ?? {} : {}),
    [activeCategory, adhkarProgress]
  );

  const handleTapDhikr = (item: DhikrItem, idx: number) => {
    if (!activeCategory) return;
    const current = activeCounts[item.id] ?? 0;
    if (current >= item.target) return;

    const next = incrementAdhkar(activeCategory, item.id, item.target);
    if (next >= item.target) {
      if (hapticEnabled) triggerHapticSuccess();
      toast.success("أتممت هذا الذكر — تقبل الله منك");
      if (autoAdvance) {
        const nextItem = activeItems.slice(idx + 1).find((it) => (activeCounts[it.id] ?? 0) < it.target);
        if (nextItem) {
          setTimeout(() => {
            cardRefs.current[nextItem.id]?.scrollIntoView({ behavior: "smooth", block: "center" });
          }, 260);
        }
      }
    } else if (hapticEnabled) {
      triggerHapticTap();
    }
  };

  const handleTapTasbih = () => {
    incrementTasbih();
    if (tasbihTarget > 0 && tasbihCount + 1 === tasbihTarget) {
      if (hapticEnabled) triggerHapticSuccess();
      toast.success(`أتممت ${tasbihTarget} من "${tasbihPhrase}"`);
    } else if (hapticEnabled) {
      triggerHapticTap();
    }
  };

  const activeMeta = CATEGORIES.find((c) => c.id === activeCategory) ?? null;

  return (
    <div className="space-y-6 pb-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h1 className="text-2xl font-extrabold text-[#0B4F3B] dark:text-[#10B981]">
            الأذكار والمسبحة الإلكترونية
          </h1>
          <p className="text-xs sm:text-sm text-stone-600 dark:text-stone-300 mt-0.5">
            حصن المسلم مقسّم لأقسام مستقلة مع عداد لمسي وتجاوب اهتزازي
          </p>
        </div>

        <button
          type="button"
          onClick={() => setHapticEnabled((v) => !v)}
          className={`inline-flex items-center gap-1.5 rounded-xl px-3 min-h-[40px] text-xs font-bold border cursor-pointer ${
            hapticEnabled
              ? "bg-[#0B4F3B]/10 dark:bg-[#1A2E27] border-[#0B4F3B]/30 text-[#0B4F3B] dark:text-[#6EE7B7]"
              : "border-stone-200 dark:border-[#233830] text-stone-500"
          }`}
        >
          <Vibrate className="w-4 h-4" strokeWidth={1.5} />
          <span>{hapticEnabled ? "اهتزاز مفعّل" : "اهتزاز معطّل"}</span>
        </button>
      </div>

      {/* Category Selection Grid */}
      {!activeCategory && (
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          {CATEGORIES.map((cat) => {
            const Icon = cat.icon;
            const catItems = adhkarMap?.[cat.id] ?? [];
            const catProg = adhkarProgress[cat.id] ?? {};
            const doneCount = catItems.filter((i) => (catProg[i.id] ?? 0) >= i.target).length;

            return (
              <motion.button
                key={cat.id}
                type="button"
                whileTap={{ scale: 0.98 }}
                onClick={() => setActiveCategory(cat.id)}
                className="text-right rounded-2xl bg-white dark:bg-[#121E1A] border border-stone-200 dark:border-[#233830] p-4 space-y-2.5 shadow-sm hover:border-[#0B4F3B]/50 dark:hover:border-[#10B981]/50 transition-colors cursor-pointer"
              >
                <div className="flex items-center justify-between gap-2">
                  <div className="w-10 h-10 rounded-xl bg-[#0B4F3B]/10 dark:bg-[#1A2E27] text-[#0B4F3B] dark:text-[#6EE7B7] flex items-center justify-center">
                    <Icon className="w-5 h-5" strokeWidth={1.5} />
                  </div>
                  {catItems.length > 0 && (
                    <span className="text-[11px] font-bold px-2.5 py-0.5 rounded-full bg-stone-100 dark:bg-[#090F0D] text-stone-700 dark:text-stone-300">
                      {doneCount} / {catItems.length}
                    </span>
                  )}
                </div>
                <div>
                  <h2 className="text-sm sm:text-base font-extrabold text-[#111827] dark:text-[#F9FAFB]">
                    {cat.label}
                  </h2>
                  <p className="text-xs text-stone-500 dark:text-stone-400 mt-0.5 line-clamp-2">
                    {cat.subtitle}
                  </p>
                </div>
              </motion.button>
            );
          })}
        </div>
      )}

      {/* Active Category Interactive Reader */}
      {activeCategory && activeMeta && (
        <div className="space-y-4">
          <div className="rounded-2xl bg-white dark:bg-[#121E1A] border border-stone-200 dark:border-[#233830] p-3.5 flex flex-wrap items-center justify-between gap-2">
            <button
              type="button"
              onClick={() => setActiveCategory(null)}
              className="inline-flex items-center gap-1.5 rounded-xl bg-[#F8F7F4] dark:bg-[#090F0D] border border-stone-200 dark:border-[#233830] px-3 min-h-[40px] text-xs font-bold cursor-pointer"
            >
              <ArrowRight className="w-4 h-4" />
              <span>كل الأقسام</span>
            </button>

            <h2 className="text-sm font-extrabold text-[#0B4F3B] dark:text-[#10B981]">
              {activeMeta.label}
            </h2>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setAutoAdvance((v) => !v)}
                className={`px-2.5 min-h-[36px] rounded-xl text-[11px] font-bold border cursor-pointer ${
                  autoAdvance
                    ? "bg-[#0B4F3B]/10 dark:bg-[#1A2E27] border-[#0B4F3B]/30 text-[#0B4F3B] dark:text-[#6EE7B7]"
                    : "border-stone-200 dark:border-[#233830] text-stone-500"
                }`}
              >
                انتقال تلقائي
              </button>
              <button
                type="button"
                onClick={() => {
                  resetAdhkarCategory(activeCategory);
                  toast.info("تمت إعادة ضبط عداد القسم");
                }}
                className="inline-flex items-center gap-1 rounded-xl border border-stone-200 dark:border-[#233830] px-2.5 min-h-[36px] text-[11px] font-bold text-stone-600 dark:text-stone-300 cursor-pointer"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                <span>إعادة</span>
              </button>
            </div>
          </div>

          <div className="space-y-3">
            <AnimatePresence>
              {activeItems.map((item, idx) => {
                const current = activeCounts[item.id] ?? 0;
                const remaining = Math.max(0, item.target - current);
                const done = remaining === 0;
                const progressPct = Math.min(100, Math.round((current / item.target) * 100));

                return (
                  <motion.div
                    key={item.id}
                    ref={(el) => {
                      cardRefs.current[item.id] = el;
                    }}
                    layout
                    whileTap={!done ? { scale: 0.985 } : undefined}
                    onClick={() => handleTapDhikr(item, idx)}
                    className={`rounded-2xl border p-4 sm:p-5 transition-all select-none ${
                      done
                        ? "bg-[#0B4F3B]/8 dark:bg-[#10B981]/10 border-[#0B4F3B]/30 dark:border-[#10B981]/40 opacity-75 cursor-default"
                        : "bg-white dark:bg-[#121E1A] border-stone-200 dark:border-[#233830] shadow-sm cursor-pointer active:bg-stone-50 dark:active:bg-[#162620]"
                    }`}
                  >
                    <p
                      className={`font-amiri text-xl sm:text-2xl leading-[2.1] text-[#111827] dark:text-[#F9FAFB] ${
                        done ? "line-through decoration-[#0B4F3B]/40" : ""
                      }`}
                    >
                      {item.text}
                    </p>

                    {item.virtue && (
                      <p className="text-xs text-[#B8860B] dark:text-[#FDE68A] font-semibold mt-2">
                        {item.virtue}
                      </p>
                    )}

                    <div className="mt-4 space-y-2">
                      <div className="h-1.5 w-full rounded-full bg-stone-100 dark:bg-[#090F0D] overflow-hidden">
                        <motion.div
                          className="h-full bg-[#0B4F3B] dark:bg-[#10B981]"
                          initial={false}
                          animate={{ width: `${progressPct}%` }}
                          transition={{ duration: 0.2 }}
                        />
                      </div>

                      <div className="flex items-center justify-between text-xs font-bold">
                        <span className="text-stone-500 dark:text-stone-400">
                          {done ? "اكتمل الذكر ✓" : "اضغط في أي مكان على البطاقة للعد"}
                        </span>
                        <span
                          className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full ${
                            done
                              ? "bg-[#0B4F3B] text-white"
                              : "bg-[#0B4F3B]/10 dark:bg-[#1A2E27] text-[#0B4F3B] dark:text-[#6EE7B7]"
                          }`}
                        >
                          {done ? (
                            <>
                              <CheckCircle2 className="w-3.5 h-3.5" />
                              <span>{item.target}/{item.target}</span>
                            </>
                          ) : (
                            <span>المتبقي: {remaining}</span>
                          )}
                        </span>
                      </div>
                    </div>
                  </motion.div>
                );
              })}
            </AnimatePresence>
          </div>
        </div>
      )}

      {/* Electronic Tasbih */}
      <section className="rounded-3xl bg-white dark:bg-[#121E1A] border border-stone-200 dark:border-[#233830] p-5 space-y-4 shadow-sm">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <Sparkles className="w-5 h-5 text-[#B8860B] dark:text-[#FDE68A]" strokeWidth={1.5} />
            <h2 className="text-base font-extrabold text-[#0B4F3B] dark:text-[#10B981]">
              المسبحة الإلكترونية
            </h2>
          </div>
          <span className="text-xs font-bold text-stone-500 dark:text-stone-400">
            الإجمالي التراكمي: {lifetimeTotalSafe(tasbihLifetime)}
          </span>
        </div>

        <div className="flex flex-wrap gap-1.5">
          {TASBIH_PRESETS.map((preset) => (
            <button
              key={preset.phrase}
              type="button"
              onClick={() => {
                setTasbihPhrase(preset.phrase);
                setTasbihTarget(preset.target);
                resetTasbih();
              }}
              className={`px-3 py-1.5 rounded-xl text-xs font-bold cursor-pointer ${
                tasbihPhrase === preset.phrase
                  ? "bg-[#0B4F3B] dark:bg-[#10B981] text-white dark:text-[#090F0D]"
                  : "bg-[#F8F7F4] dark:bg-[#090F0D] border border-stone-200 dark:border-[#233830]"
              }`}
            >
              {preset.phrase} ({preset.target})
            </button>
          ))}
        </div>

        <div className="flex flex-col items-center gap-3 py-2">
          <div className="relative w-44 h-44 flex items-center justify-center">
            <svg className="absolute inset-0 w-full h-full -rotate-90" viewBox="0 0 180 180">
              <circle
                cx="90"
                cy="90"
                r="82"
                fill="none"
                stroke="currentColor"
                strokeWidth="7"
                className="text-stone-200 dark:text-[#233830]"
              />
              <circle
                cx="90"
                cy="90"
                r="82"
                fill="none"
                stroke="#C8A951"
                strokeWidth="7"
                strokeLinecap="round"
                strokeDasharray={2 * Math.PI * 82}
                strokeDashoffset={
                  2 *
                  Math.PI *
                  82 *
                  (1 -
                    Math.min(
                      1,
                      tasbihTarget > 0 ? tasbihCount / tasbihTarget : (tasbihCount % 100) / 100
                    ))
                }
                className="transition-all duration-200"
              />
            </svg>

            <motion.button
              type="button"
              whileTap={{ scale: 0.93 }}
              onClick={handleTapTasbih}
              className="w-36 h-36 rounded-full bg-[#0B4F3B] dark:bg-[#10B981] text-white dark:text-[#090F0D] shadow-lg flex flex-col items-center justify-center gap-1 select-none cursor-pointer"
            >
              <span className="text-4xl font-extrabold font-mono">{tasbihCount}</span>
              <span className="text-xs font-bold opacity-90">{tasbihPhrase}</span>
              {tasbihTarget > 0 && (
                <span className="text-[11px] opacity-80">الهدف: {tasbihTarget}</span>
              )}
            </motion.button>
          </div>

          <div className="flex items-center gap-2">
            {[33, 100, 0].map((targetVal) => (
              <button
                key={targetVal}
                type="button"
                onClick={() => setTasbihTarget(targetVal)}
                className={`px-3 py-1 rounded-lg text-xs font-bold border cursor-pointer ${
                  tasbihTarget === targetVal
                    ? "border-[#B8860B] bg-[#B8860B]/15 text-[#B8860B] dark:text-[#FDE68A]"
                    : "border-stone-200 dark:border-[#233830]"
                }`}
              >
                {targetVal === 0 ? "مفتوح ∞" : `${targetVal}`}
              </button>
            ))}
            <button
              type="button"
              onClick={resetTasbih}
              className="inline-flex items-center gap-1 px-3 py-1 rounded-lg text-xs font-bold border border-stone-200 dark:border-[#233830] cursor-pointer"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              <span>تصفير</span>
            </button>
          </div>
        </div>
      </section>
    </div>
  );
}

function lifetimeTotalSafe(val: number): string {
  return Number.isFinite(val) ? val.toLocaleString("ar-EG") : "0";
}
