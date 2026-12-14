"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useRef,
  useState,
  type ReactNode,
} from "react";
import { Play, Pause, X, Radio, Volume2, BookOpen } from "lucide-react";
import { toast } from "sonner";

export interface AudioTrack {
  id: string;
  title: string;
  subtitle: string;
  src: string;
  fallbackSrcs?: string[];
  kind: "radio" | "quran";
  isObjectUrl?: boolean;
}

interface GlobalAudioContextValue {
  track: AudioTrack | null;
  isPlaying: boolean;
  isLoading: boolean;
  volume: number;
  sleepMinutesLeft: number | null;
  playTrack: (nextTrack: AudioTrack) => Promise<void>;
  togglePlay: () => Promise<void>;
  stopTrack: () => void;
  setVolume: (v: number) => void;
  setSleepTimer: (minutes: number | null) => void;
}

const GlobalAudioContext = createContext<GlobalAudioContextValue | null>(null);

export function useGlobalAudio() {
  const ctx = useContext(GlobalAudioContext);
  if (!ctx) {
    throw new Error("useGlobalAudio must be used inside GlobalAudioProvider");
  }
  return ctx;
}

export function GlobalAudioProvider({ children }: { children: ReactNode }) {
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const objectUrlRef = useRef<string | null>(null);

  const [track, setTrack] = useState<AudioTrack | null>(null);
  const [isPlaying, setIsPlaying] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [volume, setVolumeState] = useState(0.9);
  const [sleepMinutesLeft, setSleepMinutesLeft] = useState<number | null>(null);
  const sleepIntervalRef = useRef<ReturnType<typeof setInterval> | null>(null);

  const cleanupObjectUrl = () => {
    if (objectUrlRef.current) {
      URL.revokeObjectURL(objectUrlRef.current);
      objectUrlRef.current = null;
    }
  };

  useEffect(() => {
    const audio = new Audio();
    audio.preload = "none";
    audio.volume = 0.9;
    audioRef.current = audio;

    const onPlay = () => {
      setIsPlaying(true);
      setIsLoading(false);
    };
    const onPause = () => setIsPlaying(false);
    const onEnded = () => setIsPlaying(false);
    const onWaiting = () => setIsLoading(true);
    const onCanPlay = () => setIsLoading(false);

    audio.addEventListener("play", onPlay);
    audio.addEventListener("pause", onPause);
    audio.addEventListener("ended", onEnded);
    audio.addEventListener("waiting", onWaiting);
    audio.addEventListener("canplay", onCanPlay);

    return () => {
      audio.pause();
      audio.removeEventListener("play", onPlay);
      audio.removeEventListener("pause", onPause);
      audio.removeEventListener("ended", onEnded);
      audio.removeEventListener("waiting", onWaiting);
      audio.removeEventListener("canplay", onCanPlay);
      cleanupObjectUrl();
    };
  }, []);

  const setVolume = useCallback((v: number) => {
    const clamped = Math.max(0, Math.min(1, v));
    setVolumeState(clamped);
    if (audioRef.current) {
      audioRef.current.volume = clamped;
    }
  }, []);

  const stopTrack = useCallback(() => {
    if (audioRef.current) {
      audioRef.current.pause();
      audioRef.current.removeAttribute("src");
      audioRef.current.load();
    }
    if (sleepIntervalRef.current) {
      clearInterval(sleepIntervalRef.current);
      sleepIntervalRef.current = null;
    }
    setSleepMinutesLeft(null);
    cleanupObjectUrl();
    setTrack(null);
    setIsPlaying(false);
    setIsLoading(false);
  }, []);

  const setSleepTimer = useCallback(
    (minutes: number | null) => {
      if (sleepIntervalRef.current) {
        clearInterval(sleepIntervalRef.current);
        sleepIntervalRef.current = null;
      }
      if (!minutes) {
        setSleepMinutesLeft(null);
        return;
      }
      setSleepMinutesLeft(minutes);
      toast.success(`تم ضبط مؤقت النوم على ${minutes} دقيقة`);
      let remaining = minutes;
      sleepIntervalRef.current = setInterval(() => {
        remaining -= 1;
        if (remaining <= 0) {
          stopTrack();
          toast.info("انتهى مؤقت النوم — تم إيقاف الصوت");
        } else {
          setSleepMinutesLeft(remaining);
        }
      }, 60000);
    },
    [stopTrack]
  );

  const playTrack = useCallback(async (nextTrack: AudioTrack) => {
    const audio = audioRef.current;
    if (!audio) return;

    cleanupObjectUrl();
    if (nextTrack.isObjectUrl) {
      objectUrlRef.current = nextTrack.src;
    }

    setTrack(nextTrack);
    setIsLoading(true);

    const candidates = [nextTrack.src, ...(nextTrack.fallbackSrcs ?? [])];
    for (let i = 0; i < candidates.length; i++) {
      try {
        audio.src = candidates[i];
        audio.load();
        await audio.play();
        setIsPlaying(true);
        setIsLoading(false);
        return;
      } catch {
        // Try next fallback stream
      }
    }

    setIsPlaying(false);
    setIsLoading(false);
    toast.error("تعذر تشغيل البث الصوتي حالياً. يرجى المحاولة بعد قليل.");
  }, []);

  const togglePlay = useCallback(async () => {
    const audio = audioRef.current;
    if (!audio || !track) return;
    if (audio.paused) {
      try {
        await audio.play();
      } catch {
        toast.error("تعذر استئناف التشغيل.");
      }
    } else {
      audio.pause();
    }
  }, [track]);

  return (
    <GlobalAudioContext.Provider
      value={{
        track,
        isPlaying,
        isLoading,
        volume,
        sleepMinutesLeft,
        playTrack,
        togglePlay,
        stopTrack,
        setVolume,
        setSleepTimer,
      }}
    >
      {children}

      {track && (
        <div className="fixed bottom-16 md:bottom-4 right-4 z-40 w-[calc(100vw-2rem)] max-w-sm rounded-2xl bg-[#0F4C3A] text-white border border-[#C5A059]/50 shadow-2xl px-4 py-3 flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="p-2 rounded-xl bg-white/10 shrink-0">
              {track.kind === "radio" ? (
                <Radio className="w-4 h-4 text-[#C5A059]" strokeWidth={1.5} />
              ) : (
                <BookOpen className="w-4 h-4 text-[#C5A059]" strokeWidth={1.5} />
              )}
            </div>
            <div className="min-w-0">
              <p className="text-xs font-bold truncate">{track.title}</p>
              <p className="text-[11px] text-stone-200 truncate">
                {isLoading ? "جاري الاتصال..." : track.subtitle}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-1.5 shrink-0">
            <div className="hidden sm:flex items-center gap-1">
              <Volume2 className="w-3.5 h-3.5 text-stone-300" strokeWidth={1.5} />
              <input
                type="range"
                min={0}
                max={1}
                step={0.05}
                value={volume}
                onChange={(e) => setVolume(Number(e.target.value))}
                aria-label="مستوى الصوت"
                className="w-14 accent-[#C5A059] cursor-pointer"
              />
            </div>

            <button
              type="button"
              onClick={togglePlay}
              aria-label={isPlaying ? "إيقاف مؤقت" : "تشغيل"}
              className="p-2 rounded-xl bg-[#C5A059] text-[#1C1917] hover:bg-[#b58f48] cursor-pointer"
            >
              {isPlaying ? (
                <Pause className="w-4 h-4" strokeWidth={1.5} />
              ) : (
                <Play className="w-4 h-4" strokeWidth={1.5} />
              )}
            </button>

            <button
              type="button"
              onClick={stopTrack}
              aria-label="إغلاق المشغل"
              className="p-1.5 rounded-xl hover:bg-white/10 text-stone-200 cursor-pointer"
            >
              <X className="w-4 h-4" strokeWidth={1.5} />
            </button>
          </div>
        </div>
      )}
    </GlobalAudioContext.Provider>
  );
}
