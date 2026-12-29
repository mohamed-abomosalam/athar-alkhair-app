"use client";

import { useEffect, useRef, useState } from "react";
import { motion } from "framer-motion";
import {
  Play,
  Pause,
  RotateCcw,
  Repeat,
  Timer,
  ShieldCheck,
  BookOpen,
  Sparkles,
  CheckCircle2,
  Rewind,
  FastForward,
} from "lucide-react";
import { Capacitor } from "@capacitor/core";
import { toast } from "sonner";
import {
  RUQYAH_QURAN_VERSES,
  RUQYAH_SUNNAH_DUAS,
  RUQYAH_GUIDELINES,
  type RuqyahItem,
} from "@/data/ruqyah-data";

async function triggerTapHaptic(completed: boolean) {
  if (!Capacitor.isNativePlatform()) return;
  try {
    const { Haptics, ImpactStyle, NotificationType } = await import("@capacitor/haptics");
    if (completed) {
      await Haptics.notification({ type: NotificationType.Success });
    } else {
      await Haptics.impact({ style: ImpactStyle.Light });
    }
  } catch {
    // ignore
  }
}

export default function RuqyahPage() {
  const [tab, setTab] = useState<"quran" | "sunnah" | "guide">("quran");
  const [counts, setCounts] = useState<Record<string, number>>({});

  // Offline audio player state
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const [playing, setPlaying] = useState(false);
  const [currentTime, setCurrentTime] = useState(0);
  const [duration, setDuration] = useState(0);
  const [looping, setLooping] = useState(false);
  const [sleepMins, setSleepMins] = useState<number | null>(null);

  useEffect(() => {
    const audio = new Audio("/audio/ruqyah/ruqyah-shariah-offline.mp3");
    audioRef.current = audio;

    audio.ontimeupdate = () => setCurrentTime(audio.currentTime || 0);
    audio.onloadedmetadata = () => setDuration(audio.duration || 0);
    audio.onended = () => {
      if (!audio.loop) setPlaying(false);
    };

    if ("mediaSession" in navigator) {
      navigator.mediaSession.metadata = new MediaMetadata({
        title: "الرقية الشرعية الكاملة (أوفلاين)",
        artist: "تطبيق أثر الخير",
      });
      navigator.mediaSession.setActionHandler("play", () => {
        audio.play().then(() => setPlaying(true)).catch(() => undefined);
      });
      navigator.mediaSession.setActionHandler("pause", () => {
        audio.pause();
        setPlaying(false);
      });
    }

    return () => {
      audio.pause();
    };
  }, []);

  useEffect(() => {
    if (audioRef.current) {
      audioRef.current.loop = looping;
    }
  }, [looping]);

  useEffect(() => {
    if (!sleepMins) return;
    const id = setTimeout(() => {
      if (audioRef.current) {
        audioRef.current.pause();
        setPlaying(false);
      }
      setSleepMins(null);
      toast.info("تم إيقاف صوت الرقية تلقائياً حسب مؤقت النوم.");
    }, sleepMins * 60 * 1000);
    return () => clearTimeout(id);
  }, [sleepMins]);

  const toggleAudio = async () => {
    const audio = audioRef.current;
    if (!audio) return;
    if (playing) {
      audio.pause();
      setPlaying(false);
      return;
    }
    try {
      await audio.play();
      setPlaying(true);
    } catch {
      toast.error("تعذر تشغيل ملف الرقية المحلي.");
    }
  };

  const seekBy = (deltaSec: number) => {
    const audio = audioRef.current;
    if (!audio) return;
    audio.currentTime = Math.max(0, Math.min(duration || 9999, audio.currentTime + deltaSec));
  };

  const formatTime = (sec: number) => {
    const m = Math.floor(sec / 60);
    const s = Math.floor(sec % 60);
    return `${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")}`;
  };

  const handleTapItem = (item: RuqyahItem) => {
    const curr = counts[item.id] ?? 0;
    if (curr >= item.target) return;
    const next = curr + 1;
    setCounts((prev) => ({ ...prev, [item.id]: next }));
    triggerTapHaptic(next >= item.target);
    if (next === item.target) {
      toast.success(`أتممت قراءة: ${item.title}`);
    }
  };

  const activeItems = tab === "quran" ? RUQYAH_QURAN_VERSES : RUQYAH_SUNNAH_DUAS;

  return (
    <div className="space-y-6 pb-4">
      <div>
        <h1 className="text-2xl font-extrabold text-[#0B4F3B] dark:text-[#10B981]">
          الرقية الشرعية الكاملة (أوفلاين 100%)
        </h1>
        <p className="text-xs sm:text-sm text-stone-600 dark:text-stone-300 mt-0.5">
          استماع بدون إنترنت مع آيات القرآن الكريم والأدعية النبوية الصحيحة
        </p>
      </div>

      {/* Offline Audio Ruqyah Player */}
      <section className="rounded-3xl bg-[#0B4F3B] text-white p-5 space-y-4 shadow-sm border border-[#C8A951]/40">
        <div className="flex items-center justify-between gap-2">
          <div>
            <p className="text-xs font-bold text-[#FDE68A]">الصوت المدمج (يعمل بدون إنترنت)</p>
            <h2 className="text-base font-extrabold">الرقية الشرعية الكاملة</h2>
          </div>
          <button
            type="button"
            onClick={() => setLooping((v) => !v)}
            className={`inline-flex items-center gap-1 rounded-xl px-3 py-1.5 text-xs font-bold cursor-pointer ${
              looping ? "bg-[#C8A951] text-[#111827]" : "bg-white/15 text-white"
            }`}
          >
            <Repeat className="w-3.5 h-3.5" />
            <span>تكرار مستمر</span>
          </button>
        </div>

        <div className="flex items-center justify-center gap-4">
          <button
            type="button"
            onClick={() => seekBy(-15)}
            className="inline-flex items-center gap-1 rounded-xl bg-white/15 px-3 min-h-[42px] text-xs font-bold cursor-pointer"
          >
            <Rewind className="w-4 h-4" />
            <span>15ث-</span>
          </button>

          <button
            type="button"
            onClick={toggleAudio}
            className="w-14 h-14 rounded-full bg-[#C8A951] text-[#111827] flex items-center justify-center shadow-lg cursor-pointer"
            aria-label={playing ? "إيقاف" : "تشغيل"}
          >
            {playing ? <Pause className="w-6 h-6" /> : <Play className="w-6 h-6" />}
          </button>

          <button
            type="button"
            onClick={() => seekBy(15)}
            className="inline-flex items-center gap-1 rounded-xl bg-white/15 px-3 min-h-[42px] text-xs font-bold cursor-pointer"
          >
            <span>15ث+</span>
            <FastForward className="w-4 h-4" />
          </button>
        </div>

        <div className="space-y-1">
          <input
            type="range"
            min={0}
            max={duration || 100}
            value={currentTime}
            onChange={(e) => {
              if (audioRef.current) audioRef.current.currentTime = Number(e.target.value);
            }}
            className="w-full accent-[#C8A951] cursor-pointer"
          />
          <div className="flex justify-between text-[11px] font-mono text-emerald-100">
            <span>{formatTime(currentTime)}</span>
            <span>{formatTime(duration)}</span>
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2 pt-1 border-t border-white/15 text-xs">
          <span className="inline-flex items-center gap-1 text-emerald-100">
            <Timer className="w-3.5 h-3.5 text-[#FDE68A]" />
            <span>مؤقت النوم:</span>
          </span>
          <div className="flex gap-1.5">
            {[15, 30, 60].map((m) => (
              <button
                key={m}
                type="button"
                onClick={() => setSleepMins(sleepMins === m ? null : m)}
                className={`px-2.5 py-1 rounded-lg font-bold cursor-pointer ${
                  sleepMins === m ? "bg-[#C8A951] text-[#111827]" : "bg-white/15"
                }`}
              >
                {m} د
              </button>
            ))}
          </div>
        </div>
      </section>

      {/* Tabs */}
      <div className="grid grid-cols-3 gap-1.5 rounded-2xl bg-white dark:bg-[#121E1A] p-1.5 border border-stone-200 dark:border-[#233830]">
        {[
          { id: "quran", label: "آيات القرآن", icon: BookOpen },
          { id: "sunnah", label: "السنة الصحيحة", icon: Sparkles },
          { id: "guide", label: "ضوابط وآداب", icon: ShieldCheck },
        ].map((t) => {
          const Icon = t.icon;
          return (
            <button
              key={t.id}
              type="button"
              onClick={() => setTab(t.id as typeof tab)}
              className={`inline-flex items-center justify-center gap-1.5 rounded-xl min-h-[42px] text-xs font-bold cursor-pointer ${
                tab === t.id
                  ? "bg-[#0B4F3B] dark:bg-[#10B981] text-white dark:text-[#090F0D]"
                  : "text-stone-600 dark:text-stone-300"
              }`}
            >
              <Icon className="w-3.5 h-3.5" />
              <span>{t.label}</span>
            </button>
          );
        })}
      </div>

      {tab === "guide" ? (
        <div className="space-y-3">
          {RUQYAH_GUIDELINES.map((g) => (
            <div
              key={g.title}
              className="rounded-2xl bg-white dark:bg-[#121E1A] border border-stone-200 dark:border-[#233830] p-4 space-y-1.5"
            >
              <h3 className="text-sm font-extrabold text-[#0B4F3B] dark:text-[#10B981]">{g.title}</h3>
              <p className="text-xs sm:text-sm text-stone-600 dark:text-stone-300 leading-relaxed">
                {g.body}
              </p>
            </div>
          ))}
        </div>
      ) : (
        <div className="space-y-3">
          <div className="flex justify-end">
            <button
              type="button"
              onClick={() => setCounts({})}
              className="inline-flex items-center gap-1 text-xs font-bold text-stone-500 hover:text-[#0B4F3B] cursor-pointer"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              <span>تصفير العدادات</span>
            </button>
          </div>

          {activeItems.map((item) => {
            const curr = counts[item.id] ?? 0;
            const rem = Math.max(0, item.target - curr);
            const done = rem === 0;
            const pct = Math.min(100, Math.round((curr / item.target) * 100));

            return (
              <motion.div
                key={item.id}
                whileTap={!done ? { scale: 0.985 } : undefined}
                onClick={() => handleTapItem(item)}
                className={`rounded-2xl border p-4 sm:p-5 space-y-3 select-none transition-all ${
                  done
                    ? "bg-[#0B4F3B]/8 dark:bg-[#10B981]/10 border-[#0B4F3B]/35 opacity-80"
                    : "bg-white dark:bg-[#121E1A] border-stone-200 dark:border-[#233830] shadow-sm cursor-pointer"
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <h3 className="text-sm font-extrabold text-[#0B4F3B] dark:text-[#10B981]">
                    {item.title}
                  </h3>
                  <span
                    className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-xs font-bold ${
                      done
                        ? "bg-[#0B4F3B] text-white"
                        : "bg-[#0B4F3B]/10 dark:bg-[#1A2E27] text-[#0B4F3B] dark:text-[#6EE7B7]"
                    }`}
                  >
                    {done ? (
                      <>
                        <CheckCircle2 className="w-3.5 h-3.5" />
                        <span>تم</span>
                      </>
                    ) : (
                      <span>{rem}×</span>
                    )}
                  </span>
                </div>

                <p className="font-amiri text-xl sm:text-2xl leading-[2.1] text-[#111827] dark:text-[#F9FAFB]">
                  {item.text}
                </p>

                <div className="text-[11px] font-semibold text-[#B8860B] dark:text-[#FDE68A]">
                  {item.source}
                  {item.benefit ? ` — ${item.benefit}` : ""}
                </div>

                <div className="h-1.5 w-full rounded-full bg-stone-100 dark:bg-[#090F0D] overflow-hidden">
                  <div
                    className="h-full bg-[#0B4F3B] dark:bg-[#10B981] transition-all duration-200"
                    style={{ width: `${pct}%` }}
                  />
                </div>
              </motion.div>
            );
          })}
        </div>
      )}
    </div>
  );
}
