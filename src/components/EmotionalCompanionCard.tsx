"use client";

import { useState } from "react";
import { Capacitor, CapacitorHttp } from "@capacitor/core";
import { Sparkles, Volume2, Loader2, Send } from "lucide-react";
import {
  MOOD_SESSIONS,
  getOfflineCompanionSession,
  type CompanionSession,
} from "@/lib/emotional-quran-offline";
import { useGlobalAudio } from "./GlobalAudioProvider";

const MOOD_CHIPS = Object.keys(MOOD_SESSIONS);
const NATIVE_COMPANION_URL = "https://athar-alkhair-app.vercel.app/api/companion";

export function EmotionalCompanionCard() {
  const { playTrack } = useGlobalAudio();
  const [customMood, setCustomMood] = useState("");
  const [loading, setLoading] = useState(false);
  const [session, setSession] = useState<CompanionSession | null>(null);

  const handleSelectMood = async (moodText: string) => {
    if (!moodText.trim()) return;
    setLoading(true);
    try {
      if (Capacitor.isNativePlatform()) {
        const res = await CapacitorHttp.post({
          url: NATIVE_COMPANION_URL,
          headers: { "Content-Type": "application/json" },
          data: { mood: moodText },
          connectTimeout: 8000,
          readTimeout: 10000,
        });
        if (res.status >= 200 && res.status < 300) {
          const data = res.data as { session?: CompanionSession };
          if (data?.session) {
            setSession(data.session);
            setLoading(false);
            return;
          }
        }
      } else {
        const res = await fetch("/api/companion", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ mood: moodText }),
        });
        if (res.ok) {
          const data = (await res.json()) as { session?: CompanionSession };
          if (data?.session) {
            setSession(data.session);
            setLoading(false);
            return;
          }
        }
      }
    } catch {
      // offline fallback
    }

    setSession(getOfflineCompanionSession(moodText));
    setLoading(false);
  };

  const handlePlayCalmRecitation = () => {
    const first = session?.verses?.[0];
    const audioUrl = first?.globalAyah
      ? `https://cdn.islamic.network/quran/audio/128/ar.minshawi/${first.globalAyah}.mp3`
      : "/offline/audio/surah-001-fatiha.mp3";

    playTrack({
      id: `companion-${Date.now()}`,
      title: session?.moodLabel || "تلاوة سكينة",
      subtitle: first?.surah || "المُؤنس القرآني",
      src: audioUrl,
      fallbackSrcs: ["/offline/audio/surah-001-fatiha.mp3"],
      kind: "quran",
    });
  };

  return (
    <section className="rounded-2xl bg-white dark:bg-[#121E1A] border border-stone-200 dark:border-[#233830] p-4 space-y-3.5">
      <div className="flex items-center gap-2 text-[#0B4F3B] dark:text-[#10B981]">
        <Sparkles className="w-5 h-5 text-[#B8860B]" strokeWidth={1.5} />
        <div>
          <h2 className="text-base font-extrabold">المُؤنس القرآني — بماذا تشعر الآن؟</h2>
          <p className="text-[11px] text-stone-500 dark:text-stone-400">
            اختر حالتك لتصلك جلسة سكينة قرآنية مخصصة
          </p>
        </div>
      </div>

      <div className="flex flex-wrap gap-1.5">
        {MOOD_CHIPS.map((mood) => (
          <button
            key={mood}
            type="button"
            onClick={() => handleSelectMood(mood)}
            className="px-3 py-1.5 rounded-full text-xs font-bold bg-[#F8F7F4] dark:bg-[#1A2E27] border border-stone-200 dark:border-[#233830] text-[#0B4F3B] dark:text-[#6EE7B7] hover:border-[#0B4F3B] cursor-pointer"
          >
            {mood}
          </button>
        ))}
      </div>

      <form
        onSubmit={(e) => {
          e.preventDefault();
          handleSelectMood(customMood);
        }}
        className="flex gap-2"
      >
        <input
          type="text"
          value={customMood}
          onChange={(e) => setCustomMood(e.target.value)}
          placeholder="أو اكتب شعورك بكلماتك..."
          className="flex-1 rounded-xl border border-stone-200 dark:border-[#233830] bg-[#F8F7F4] dark:bg-[#090F0D] px-3 py-2 text-xs"
        />
        <button
          type="submit"
          disabled={loading || !customMood.trim()}
          className="p-2.5 rounded-xl bg-[#0B4F3B] text-white disabled:opacity-50 cursor-pointer"
          aria-label="بدء الجلسة"
        >
          {loading ? <Loader2 className="w-4 h-4 animate-spin" /> : <Send className="w-4 h-4" />}
        </button>
      </form>

      {session && (
        <div className="rounded-2xl bg-[#F8F7F4] dark:bg-[#090F0D] border border-[#B8860B]/40 p-4 space-y-3">
          <div className="flex items-center justify-between gap-2">
            <h3 className="text-sm font-extrabold text-[#0B4F3B] dark:text-[#10B981]">
              {session.moodLabel}
            </h3>
            <button
              type="button"
              onClick={handlePlayCalmRecitation}
              className="inline-flex items-center gap-1 rounded-lg bg-[#0B4F3B] text-white text-[11px] font-bold px-2.5 py-1.5 cursor-pointer"
            >
              <Volume2 className="w-3.5 h-3.5" />
              <span>تلاوة هادئة</span>
            </button>
          </div>

          <div className="space-y-2.5">
            {session.verses.map((v, idx) => (
              <div
                key={idx}
                className="rounded-xl bg-white dark:bg-[#121E1A] border border-stone-200 dark:border-[#233830] p-3 space-y-1"
              >
                <p className="text-[11px] font-bold text-[#B8860B] dark:text-[#FDE68A]">
                  {v.surah} — آية {v.ayahNumber}
                </p>
                <p className="font-amiri text-lg leading-loose">{v.text}</p>
                <p className="text-xs opacity-75">{v.tafseer}</p>
              </div>
            ))}
          </div>

          <div className="rounded-xl bg-[#0B4F3B]/10 dark:bg-[#1A2E27] p-3 text-xs font-semibold text-[#0B4F3B] dark:text-[#6EE7B7]">
            <strong>دعاء مأثور:</strong> {session.dua}
          </div>
        </div>
      )}
    </section>
  );
}
