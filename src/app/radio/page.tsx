"use client";

import { useState } from "react";
import { motion } from "framer-motion";
import { Radio, Play, Pause, Volume2, Mic2, Timer } from "lucide-react";
import {
  EGYPT_RADIO_STATIONS,
  QURAN_RECITERS,
  formatSurahMp3Url,
  type RadioStation,
  type QuranReciter,
} from "@/lib/islamic-data";
import { useGlobalAudio } from "@/components/GlobalAudioProvider";

const FEATURED_SURAHS = [
  { number: 1, name: "الفاتحة" },
  { number: 2, name: "البقرة" },
  { number: 18, name: "الكهف" },
  { number: 36, name: "يس" },
  { number: 55, name: "الرحمن" },
  { number: 67, name: "الملك" },
];

export default function RadioPage() {
  const {
    track,
    isPlaying,
    volume,
    sleepMinutesLeft,
    playTrack,
    togglePlay,
    setVolume,
    setSleepTimer,
  } = useGlobalAudio();
  const [selectedSurah, setSelectedSurah] = useState(18);

  const handleRadioClick = (station: RadioStation) => {
    if (track?.id === station.id) {
      togglePlay();
      return;
    }
    playTrack({
      id: station.id,
      title: station.name,
      subtitle: station.subtitle,
      src: station.streamUrl,
      fallbackSrcs: station.fallbackUrls,
      kind: "radio",
    });
  };

  const handleReciterPlay = (reciter: QuranReciter) => {
    const trackId = `reciter-${reciter.id}-${selectedSurah}`;
    if (track?.id === trackId) {
      togglePlay();
      return;
    }
    const surahName =
      FEATURED_SURAHS.find((s) => s.number === selectedSurah)?.name ?? `سورة ${selectedSurah}`;
    playTrack({
      id: trackId,
      title: `سورة ${surahName} — ${reciter.name}`,
      subtitle: reciter.origin,
      src: formatSurahMp3Url(reciter.mp3Server, selectedSurah),
      kind: "quran",
    });
  };

  return (
    <div className="space-y-8">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl sm:text-3xl font-extrabold text-[#0B4F3B] dark:text-[#10B981]">
            إذاعة القرآن الكريم
          </h1>
          <p className="text-sm text-stone-600 dark:text-stone-300 mt-1">
            بث مباشر مستمر حتى أثناء تنقلك بين صفحات التطبيق — خالٍ تماماً من الإعلانات
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="flex items-center gap-1.5 bg-white dark:bg-[#121E1A] border border-stone-200 dark:border-[#233830] rounded-xl px-3 py-2">
            <Timer className="w-4 h-4 text-[#B8860B] dark:text-[#FDE68A]" strokeWidth={1.5} />
            <span className="text-xs font-bold">مؤقت النوم:</span>
            {[15, 30, 60].map((mins) => (
              <button
                key={mins}
                type="button"
                onClick={() => setSleepTimer(sleepMinutesLeft === mins ? null : mins)}
                className={`px-2 py-0.5 rounded-lg text-xs font-bold cursor-pointer ${
                  sleepMinutesLeft === mins
                    ? "bg-[#0B4F3B] text-white"
                    : "bg-[#F8F7F4] dark:bg-[#090F0D]"
                }`}
              >
                {mins}د
              </button>
            ))}
          </div>

          <div className="flex items-center gap-2 bg-white dark:bg-[#121E1A] border border-stone-200 dark:border-[#233830] rounded-xl px-3.5 py-2">
            <Volume2 className="w-4 h-4 text-[#0B4F3B] dark:text-[#10B981]" strokeWidth={1.5} />
            <input
              type="range"
              min={0}
              max={1}
              step={0.05}
              value={volume}
              onChange={(e) => setVolume(Number(e.target.value))}
              aria-label="مستوى الصوت"
              className="w-20 accent-[#0B4F3B] cursor-pointer"
            />
          </div>
        </div>
      </div>

      {/* Live Radio Stations */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
        {EGYPT_RADIO_STATIONS.map((station) => {
          const active = track?.id === station.id;
          const playingThis = active && isPlaying;

          return (
            <div
              key={station.id}
              className={`rounded-2xl border p-6 flex flex-col justify-between gap-5 transition-colors ${
                playingThis
                  ? "bg-[#0B4F3B] text-white border-[#0B4F3B]"
                  : "bg-white dark:bg-[#121E1A] text-stone-900 dark:text-[#F9FAFB] border-stone-200 dark:border-[#233830]"
              }`}
            >
              <div className="space-y-2.5">
                <div className="flex items-center justify-between">
                  <div
                    className={`p-2.5 rounded-xl ${
                      playingThis ? "bg-white/15" : "bg-[#0B4F3B]/10 dark:bg-[#1A2E27] text-[#0B4F3B] dark:text-[#6EE7B7]"
                    }`}
                  >
                    <Radio className="w-6 h-6" strokeWidth={1.5} />
                  </div>

                  {playingThis ? (
                    <div className="flex items-center gap-1.5 bg-[#B8860B] text-white px-3 py-1 rounded-full text-xs font-bold">
                      <span className="flex items-end gap-0.5 h-3">
                        {[0, 1, 2].map((bar) => (
                          <motion.span
                            key={bar}
                            animate={{ height: ["30%", "100%", "40%"] }}
                            transition={{
                              repeat: Infinity,
                              duration: 0.7,
                              delay: bar * 0.15,
                            }}
                            className="w-0.5 bg-white rounded-full"
                          />
                        ))}
                      </span>
                      <span>يبث الآن</span>
                    </div>
                  ) : (
                    <span className="text-xs font-bold px-3 py-1 rounded-full bg-[#F8F7F4] dark:bg-[#1A2E27] border border-stone-200 dark:border-[#233830] text-stone-600 dark:text-[#6EE7B7]">
                      {station.subtitle}
                    </span>
                  )}
                </div>

                <h2 className="text-xl font-bold pt-1">{station.name}</h2>
                <p
                  className={`text-xs sm:text-sm leading-relaxed ${
                    playingThis ? "text-stone-200" : "text-stone-600 dark:text-stone-300"
                  }`}
                >
                  {station.description}
                </p>
              </div>

              <button
                type="button"
                onClick={() => handleRadioClick(station)}
                className={`w-full inline-flex items-center justify-center gap-2 rounded-xl font-bold min-h-[44px] text-sm transition-colors cursor-pointer ${
                  playingThis
                    ? "bg-white text-[#0B4F3B] hover:bg-stone-100"
                    : "bg-[#0B4F3B] text-white hover:opacity-90"
                }`}
              >
                {playingThis ? (
                  <>
                    <Pause className="w-4 h-4" strokeWidth={1.5} />
                    <span>إيقاف مؤقت</span>
                  </>
                ) : (
                  <>
                    <Play className="w-4 h-4" strokeWidth={1.5} />
                    <span>تشغيل البث المباشر</span>
                  </>
                )}
              </button>
            </div>
          );
        })}
      </div>

      {/* 15+ Renowned Reciters Library */}
      <section className="rounded-2xl bg-white dark:bg-[#121E1A] border border-stone-200 dark:border-[#233830] p-5 sm:p-6 space-y-5">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h2 className="text-lg sm:text-xl font-bold text-[#0B4F3B] dark:text-[#10B981] flex items-center gap-2">
              <Mic2 className="w-5 h-5 text-[#B8860B] dark:text-[#FDE68A]" strokeWidth={1.5} />
              <span>مكتبة كبار القراء ({QURAN_RECITERS.length} قارئاً)</span>
            </h2>
            <p className="text-xs text-stone-500 dark:text-stone-400 mt-0.5">
              اختر السورة واضغط على أي قارئ للاستماع المباشر المستمر
            </p>
          </div>

          <select
            value={selectedSurah}
            onChange={(e) => setSelectedSurah(Number(e.target.value))}
            className="rounded-xl border border-stone-200 dark:border-[#233830] bg-[#F8F7F4] dark:bg-[#090F0D] px-3 py-2 text-xs sm:text-sm font-semibold"
          >
            {FEATURED_SURAHS.map((s) => (
              <option key={s.number} value={s.number}>
                سورة {s.name}
              </option>
            ))}
          </select>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
          {QURAN_RECITERS.map((reciter) => {
            const trackId = `reciter-${reciter.id}-${selectedSurah}`;
            const playingThis = track?.id === trackId && isPlaying;

            return (
              <button
                key={reciter.id}
                type="button"
                onClick={() => handleReciterPlay(reciter)}
                className={`text-right rounded-xl border p-4 flex items-center justify-between gap-3 transition-colors cursor-pointer ${
                  playingThis
                    ? "bg-[#0B4F3B] text-white border-[#0B4F3B]"
                    : "bg-[#F8F7F4] dark:bg-[#090F0D] border-stone-200 dark:border-[#233830] hover:border-[#0B4F3B]/40"
                }`}
              >
                <div className="min-w-0">
                  <p className="font-bold text-sm truncate">{reciter.name}</p>
                  <p
                    className={`text-[11px] mt-0.5 ${
                      playingThis ? "text-stone-200" : "text-stone-500 dark:text-stone-400"
                    }`}
                  >
                    {reciter.origin}
                  </p>
                </div>

                <div
                  className={`p-2 rounded-xl shrink-0 ${
                    playingThis
                      ? "bg-[#B8860B] text-white"
                      : "bg-white dark:bg-[#121E1A] border border-stone-200 dark:border-[#233830] text-[#0B4F3B] dark:text-[#10B981]"
                  }`}
                >
                  {playingThis ? (
                    <Pause className="w-4 h-4" strokeWidth={1.5} />
                  ) : (
                    <Play className="w-4 h-4" strokeWidth={1.5} />
                  )}
                </div>
              </button>
            );
          })}
        </div>
      </section>
    </div>
  );
}
