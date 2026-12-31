"use client";

import { Suspense, useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { useSearchParams } from "next/navigation";
import { AnimatePresence, motion } from "framer-motion";
import useEmblaCarousel from "embla-carousel-react";
import {
  BookOpen,
  Bookmark,
  Play,
  Pause,
  CheckCircle2,
  HeartHandshake,
  Download,
  HardDrive,
  Flame,
  Search,
  ChevronRight,
  ChevronLeft,
  Trash2,
  Loader2,
  SlidersHorizontal,
  Copy,
  Share2,
  X,
  Volume2,
  Mic,
  Square,
  Eye,
  Compass,
  Sparkles,
  Maximize2,
} from "lucide-react";
import { toast } from "sonner";
import html2canvas from "html2canvas";
import { Capacitor, CapacitorHttp } from "@capacitor/core";
import { QURAN_RECITERS, formatSurahMp3Url } from "@/lib/islamic-data";
import { getSupabaseClient } from "@/lib/supabase";
import { offlineDb, type OfflineAudioRecord } from "@/lib/offline-db";
import { useAtharStore } from "@/store/useAtharStore";
import { getApiUrl } from "@/lib/api-url";
import {
  downloadFullYasserMushaf,
  resolveYasserSurahAudioUrl,
} from "@/lib/offline-mushaf-audio";
import { useGlobalAudio } from "@/components/GlobalAudioProvider";
import { CertificateGenerator } from "@/components/CertificateGenerator";

interface CompactAyah {
  n: number;
  ns: number;
  t: string;
  p: number;
  j: number;
}

interface CompactSurah {
  number: number;
  name: string;
  revelationType: string;
  ayahs: CompactAyah[];
}

interface FlatAyah extends CompactAyah {
  surahNumber: number;
  surahName: string;
}

interface KhatmahPart {
  juz_number: number;
  reserved_by: string;
  status: "available" | "reserved" | "completed";
}

interface WirdState {
  targetPages: number;
  readToday: number;
  streak: number;
  lastCompletedDate: string;
}

const DEFAULT_KHATMAH: KhatmahPart[] = Array.from({ length: 30 }, (_, i) => ({
  juz_number: i + 1,
  reserved_by: "",
  status: "available",
}));

const OFFLINE_BUNDLED_AUDIO = [
  { id: "offline-fatiha", title: "سورة الفاتحة", src: "/offline/audio/surah-001-fatiha.mp3" },
  { id: "offline-kursi", title: "آية الكرسي", src: "/offline/audio/ayat-al-kursi.mp3" },
  { id: "offline-kahf", title: "سورة الكهف", src: "/offline/audio/surah-018-kahf.mp3" },
  { id: "offline-yasin", title: "سورة يس", src: "/offline/audio/surah-036-yasin.mp3" },
  { id: "offline-mulk", title: "سورة الملك", src: "/offline/audio/surah-067-mulk.mp3" },
];

type ReaderTheme = "paper" | "sepia" | "oled";

const READER_THEME_STYLES: Record<ReaderTheme, string> = {
  paper: "bg-[#FDFBF7] text-[#1A1F1C] border-[#C5A059]/40",
  sepia: "bg-[#F4ECD8] text-[#3B2F2F] border-[#C5A059]/50",
  oled: "bg-[#0F172A] text-[#F1F5F3] border-[#1E3A32]",
};

function QuranContent() {
  const searchParams = useSearchParams();
  const paramPage = searchParams.get("page");
  const khatmaRoomParam = searchParams.get("khatmaRoom");
  const khatmaJuzParam = searchParams.get("juz");

  const { track, isPlaying, playTrack, togglePlay } = useGlobalAudio();
  const [tab, setTab] = useState<"mushaf" | "wird" | "khatmah" | "offline">("mushaf");

  // Offline Quran & Tafsir bundle state
  const [surahs, setSurahs] = useState<CompactSurah[]>([]);
  const [tafsirMap, setTafsirMap] = useState<Record<string, string>>({});
  const [loadingQuran, setLoadingQuran] = useState(true);

  // Reader mode & navigation
  const [readingMode, setReadingMode] = useState<"page" | "scroll">("page");
  const [currentPage, setCurrentPage] = useState<number>(1);
  const [selectedSurahNum, setSelectedSurahNum] = useState<number>(1);
  const [readerTheme, setReaderTheme] = useState<ReaderTheme>("paper");
  const [fontSize, setFontSize] = useState<number>(26);
  const [largePrintMode, setLargePrintMode] = useState<boolean>(false);
  const [expandedMode, setExpandedMode] = useState<boolean>(false);
  const expandedBoxRef = useRef<HTMLDivElement | null>(null);
  const expandedTextRef = useRef<HTMLDivElement | null>(null);
  const [boxDims, setBoxDims] = useState<{ width: number; height: number }>({ width: 0, height: 0 });
  const [autoFitFont, setAutoFitFont] = useState<{ fontSize: number; lineHeight: number }>({
    fontSize: 22,
    lineHeight: 1.75,
  });
  const [mosqueSilentMode, setMosqueSilentMode] = useState<boolean>(false);
  const [yasserDownloading, setYasserDownloading] = useState<boolean>(false);
  const [yasserProgress, setYasserProgress] = useState<{ pct: number; label: string } | null>(null);
  const [yasserFullDone, setYasserFullDone] = useState<boolean>(false);
  const wakeLockRef = useRef<{ release: () => Promise<void> } | null>(null);
  const [immersiveMode, setImmersiveMode] = useState<boolean>(false);
  const [searchQuery, setSearchQuery] = useState<string>("");
  const [showControls, setShowControls] = useState<boolean>(false);
  const [bookmarkPage, setBookmarkPage] = useState<number | null>(null);
  const [lastRead, setLastRead] = useState<{
    surahNumber: number;
    surahName: string;
    ayahNumber: number;
    page: number;
  } | null>(null);
  const hasUserNavigated = useRef(false);
  const [quickJumpOpen, setQuickJumpOpen] = useState(false);
  const [quickJumpTab, setQuickJumpTab] = useState<"surah" | "juz" | "page">("surah");
  const { setLastRead: syncStoreLastRead, setMushafFontSize: syncStoreFontSize } = useAtharStore();
  const isThuOrFri = useMemo(() => {
    const day = new Date().getDay();
    return day === 4 || day === 5;
  }, []);
  const [emblaRef, emblaApi] = useEmblaCarousel({
    direction: "rtl",
    loop: false,
    dragFree: false,
    startIndex: 1,
  });
  const [khatmaDaysPlan, setKhatmaDaysPlan] = useState<7 | 15 | 30>(30);
  const ayahCardRef = useRef<HTMLDivElement>(null);

  // Smart Hifz & Recitation Coach state
  const [hifzMode, setHifzMode] = useState(false);
  const [revealedCount, setRevealedCount] = useState(0);
  const [hifzWordsResult, setHifzWordsResult] = useState<
    Array<{ word: string; status: "correct" | "missed" | "mistake" }>
  >([]);
  const [hifzFeedback, setHifzFeedback] = useState("");
  const [isRecordingHifz, setIsRecordingHifz] = useState(false);
  const [checkingHifz, setCheckingHifz] = useState(false);
  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const audioChunksRef = useRef<Blob[]>([]);

  // Active tapped Ayah for Tafsir Bottom Sheet
  const [activeAyah, setActiveAyah] = useState<FlatAyah | null>(null);

  // Offline Audio Bar state (with seek bar)
  const [selectedOfflineTrack, setSelectedOfflineTrack] = useState(OFFLINE_BUNDLED_AUDIO[0]);
  const [offlinePlaying, setOfflinePlaying] = useState(false);
  const [audioProgress, setAudioProgress] = useState(0);
  const [audioDuration, setAudioDuration] = useState(0);
  const offlineAudioRef = useRef<HTMLAudioElement | null>(null);

  // Reciter & online/Dexie audio
  const [reciterId, setReciterId] = useState<string>(QURAN_RECITERS[0].id);
  const [downloadingOffline, setDownloadingOffline] = useState(false);
  const [offlineItems, setOfflineItems] = useState<OfflineAudioRecord[]>([]);

  const touchStartX = useRef<number | null>(null);

  // Daily Wird state
  const [wird, setWird] = useState<WirdState>({
    targetPages: 4,
    readToday: 0,
    streak: 0,
    lastCompletedDate: "",
  });

  // Khatmah state
  const [khatmahParts, setKhatmahParts] = useState<KhatmahPart[]>(DEFAULT_KHATMAH);
  const [readerName, setReaderName] = useState<string>("");

  const activeReciter = useMemo(
    () => QURAN_RECITERS.find((r) => r.id === reciterId) ?? QURAN_RECITERS[0],
    [reciterId]
  );

  const refreshOfflineList = async () => {
    if (!offlineDb) return;
    const all = await offlineDb.quranAudio.orderBy("downloadedAt").reverse().toArray();
    setOfflineItems(all);
  };

  useEffect(() => {
    if (paramPage) {
      const pNum = Number(paramPage);
      if (pNum >= 1 && pNum <= 604) {
        setCurrentPage(pNum);
      }
    } else {
      const savedPage = localStorage.getItem("athar_mushaf_bookmark");
      if (savedPage) {
        const p = Number(savedPage);
        if (p >= 1 && p <= 604) {
          setBookmarkPage(p);
          setCurrentPage(p);
        }
      }
    }

    if (localStorage.getItem("athar_yasser_full_offline") === "1") {
      setYasserFullDone(true);
    }

    const savedFontSize = localStorage.getItem("athar_quran_font_size");
    if (savedFontSize) {
      const f = Number(savedFontSize);
      if (f >= 16 && f <= 36) setFontSize(f);
    }

    const savedLastRead = localStorage.getItem("athar_last_read_v1");
    if (savedLastRead) {
      try {
        const parsed = JSON.parse(savedLastRead);
        if (parsed && typeof parsed.page === "number" && parsed.surahName) {
          setLastRead(parsed);
        }
      } catch {
        // ignore
      }
    }

    const savedWird = localStorage.getItem("athar_daily_wird");
    if (savedWird) {
      try {
        setWird(JSON.parse(savedWird) as WirdState);
      } catch {
        // ignore
      }
    }

    refreshOfflineList();

    const loadQuranAssets = async () => {
      try {
        if (offlineDb) {
          const [cachedQ, cachedT] = await Promise.all([
            offlineDb.jsonCache.get("quran_uthmani_v1"),
            offlineDb.jsonCache.get("quran_tafsir_v1"),
          ]);
          if (cachedQ?.payload && cachedT?.payload) {
            setSurahs(cachedQ.payload as CompactSurah[]);
            setTafsirMap(cachedT.payload as Record<string, string>);
            setLoadingQuran(false);
            return;
          }
        }
      } catch {
        // fallback to fetch
      }

      try {
        const [quranData, tafsirData] = await Promise.all([
          fetch("/offline/quran/uthmani.json").then((r) => r.json()),
          fetch("/offline/quran/tafseer-muyassar.json").then((r) => r.json()),
        ]);
        setSurahs(quranData as CompactSurah[]);
        setTafsirMap(tafsirData as Record<string, string>);
        setLoadingQuran(false);
        if (offlineDb) {
          await Promise.all([
            offlineDb.jsonCache.put({ key: "quran_uthmani_v1", payload: quranData, updatedAt: Date.now() }),
            offlineDb.jsonCache.put({ key: "quran_tafsir_v1", payload: tafsirData, updatedAt: Date.now() }),
          ]);
        }
      } catch {
        setLoadingQuran(false);
        toast.error("تعذر تحميل المصحف أو التفسير المحلي.");
      }
    };

    loadQuranAssets();

    return () => {
      if (offlineAudioRef.current) {
        offlineAudioRef.current.pause();
      }
    };
  }, []);

  useEffect(() => {
    const loadKhatmah = async () => {
      const supabase = getSupabaseClient();
      if (!supabase) {
        const local = localStorage.getItem("athar_khatmah_parts");
        if (local) {
          try {
            setKhatmahParts(JSON.parse(local) as KhatmahPart[]);
          } catch {
            // ignore
          }
        }
        return;
      }
      const { data } = await supabase
        .from("khatmah_parts")
        .select("juz_number, reserved_by, status")
        .eq("khatmah_number", 1)
        .order("juz_number", { ascending: true });
      if (data && data.length > 0) {
        setKhatmahParts(data as KhatmahPart[]);
      }
    };
    loadKhatmah();
  }, []);

  const allAyahs = useMemo<FlatAyah[]>(() => {
    const list: FlatAyah[] = [];
    for (const s of surahs) {
      for (const a of s.ayahs) {
        list.push({ ...a, surahNumber: s.number, surahName: s.name });
      }
    }
    return list;
  }, [surahs]);

  const pagesByNumber = useMemo(() => {
    const map: Record<number, FlatAyah[]> = {};
    for (const a of allAyahs) {
      if (!map[a.p]) map[a.p] = [];
      map[a.p].push(a);
    }
    return map;
  }, [allAyahs]);

  const pageAyahs = useMemo(
    () => pagesByNumber[currentPage] ?? [],
    [pagesByNumber, currentPage]
  );

  useEffect(() => {
    if (!expandedMode) return;
    const el = expandedBoxRef.current;
    if (!el) return;

    const updateDims = () => {
      setBoxDims({
        width: el.clientWidth,
        height: el.clientHeight,
      });
    };
    updateDims();
    const ro = new ResizeObserver(updateDims);
    ro.observe(el);
    return () => ro.disconnect();
  }, [expandedMode]);

  useLayoutEffect(() => {
    if (!expandedMode) return;
    const container = expandedBoxRef.current;
    const textEl = expandedTextRef.current;
    if (!container || !textEl || boxDims.height <= 40) return;

    const availableHeight = container.clientHeight - 4;
    let low = 15;
    let high = 44;
    let bestSize = 15;

    // 14-step binary search (0.5px precision) measured with lineHeight = 2.20 to prevent diacritic collision
    for (let step = 0; step < 14; step++) {
      const mid = Math.round(((low + high) / 2) * 2) / 2;
      textEl.style.fontSize = `${mid}px`;
      textEl.style.lineHeight = "2.20";
      if (textEl.scrollHeight <= availableHeight) {
        bestSize = mid;
        low = mid;
      } else {
        high = mid;
      }
      if (high - low < 0.5) break;
    }

    // Distribute remaining vertical space strictly within 2.20 .. 2.45
    textEl.style.fontSize = `${bestSize}px`;
    let bestLh = 2.2;
    for (let lh = 2.24; lh <= 2.45; lh = Math.round((lh + 0.03) * 100) / 100) {
      textEl.style.lineHeight = String(lh);
      if (textEl.scrollHeight <= availableHeight) {
        bestLh = lh;
      } else {
        break;
      }
    }

    textEl.style.lineHeight = String(bestLh);
    setAutoFitFont({ fontSize: bestSize, lineHeight: bestLh });
  }, [expandedMode, boxDims, pageAyahs]);

  const windowPages = useMemo(() => {
    const list: number[] = [];
    if (currentPage > 1) list.push(currentPage - 1);
    list.push(currentPage);
    if (currentPage < 604) list.push(currentPage + 1);
    return list;
  }, [currentPage]);

  useEffect(() => {
    if (!emblaApi || readingMode !== "page") return;
    const activeIdx = windowPages.indexOf(currentPage);
    if (activeIdx >= 0) {
      emblaApi.reInit();
      emblaApi.scrollTo(activeIdx, true);
    }
  }, [emblaApi, currentPage, windowPages, readingMode]);

  useEffect(() => {
    if (!emblaApi || readingMode !== "page") return;
    const onSelect = () => {
      const idx = emblaApi.selectedScrollSnap();
      const targetPage = windowPages[idx];
      if (targetPage && targetPage !== currentPage) {
        hasUserNavigated.current = true;
        setCurrentPage(targetPage);
      }
    };
    emblaApi.on("select", onSelect);
    return () => {
      emblaApi.off("select", onSelect);
    };
  }, [emblaApi, windowPages, currentPage, readingMode]);

  const scrollSurah = useMemo(
    () => surahs.find((s) => s.number === selectedSurahNum) ?? surahs[0] ?? null,
    [surahs, selectedSurahNum]
  );

  const searchResults = useMemo(() => {
    const q = searchQuery.trim();
    if (q.length < 2) return [];
    return allAyahs.filter((a) => a.t.includes(q)).slice(0, 20);
  }, [allAyahs, searchQuery]);

  const currentPageSurahName = pageAyahs[0]?.surahName ?? "";
  const currentPageJuz = pageAyahs[0]?.j ?? 1;

  const updateFontSize = (nextSize: number) => {
    const clamped = Math.max(16, Math.min(36, nextSize));
    setLargePrintMode(false);
    setFontSize(clamped);
    syncStoreFontSize(clamped);
    localStorage.setItem("athar_quran_font_size", String(clamped));
  };

  useEffect(() => {
    if (!hasUserNavigated.current) return;
    const firstAyah = pageAyahs[0];
    if (!firstAyah) return;
    const payload = {
      surahNumber: firstAyah.surahNumber,
      surahName: firstAyah.surahName,
      ayahNumber: firstAyah.ns,
      page: currentPage,
    };
    setLastRead(payload);
    syncStoreLastRead({ ...payload, juz: firstAyah.j });
    localStorage.setItem("athar_last_read_v1", JSON.stringify(payload));
  }, [currentPage, pageAyahs, syncStoreLastRead]);

  const jumpToSurah = (surahNum: number) => {
    hasUserNavigated.current = true;
    setSelectedSurahNum(surahNum);
    const target = surahs.find((s) => s.number === surahNum);
    if (target && target.ayahs[0]) {
      setCurrentPage(target.ayahs[0].p);
    }
  };

  const jumpToJuz = (juzNum: number) => {
    hasUserNavigated.current = true;
    const match = allAyahs.find((a) => a.j === juzNum);
    if (match) {
      setCurrentPage(match.p);
      setSelectedSurahNum(match.surahNumber);
    }
  };

  const goNextPage = () => {
    hasUserNavigated.current = true;
    setCurrentPage((p) => Math.min(604, p + 1));
  };
  const goPrevPage = () => {
    hasUserNavigated.current = true;
    setCurrentPage((p) => Math.max(1, p - 1));
  };

  const handleTouchStart = (e: React.TouchEvent) => {
    touchStartX.current = e.touches[0].clientX;
  };

  const handleTouchEnd = (e: React.TouchEvent) => {
    if (touchStartX.current === null || readingMode !== "page") return;
    const dx = e.changedTouches[0].clientX - touchStartX.current;
    touchStartX.current = null;
    if (dx > 50) goNextPage();
    else if (dx < -50) goPrevPage();
  };

  const saveBookmark = (pageToSave = currentPage) => {
    setBookmarkPage(pageToSave);
    localStorage.setItem("athar_mushaf_bookmark", String(pageToSave));
    toast.success(`تم حفظ علامة التوقف عند صفحة ${pageToSave}`);
  };

  const handleCopyAyah = async (ayah: FlatAyah) => {
    const text = `${ayah.t} ﴿${ayah.ns}﴾ — [${ayah.surahName}]`;
    try {
      await navigator.clipboard.writeText(text);
      toast.success("تم نسخ الآية الكريمة.");
    } catch {
      toast.error("تعذر النسخ.");
    }
  };

  const handleShareAyah = async (ayah: FlatAyah) => {
    const text = `${ayah.t} ﴿${ayah.ns}﴾ — [${ayah.surahName}]\nعبر تطبيق أثر الخير`;
    if (navigator.share) {
      await navigator.share({ text }).catch(() => undefined);
    } else {
      await handleCopyAyah(ayah);
    }
  };

  const handleShareAyahAsCard = async (ayah: FlatAyah) => {
    if (!ayahCardRef.current) return;
    try {
      const canvas = await html2canvas(ayahCardRef.current, {
        scale: 2,
        useCORS: true,
        backgroundColor: "#F8F7F4",
      });
      const dataUrl = canvas.toDataURL("image/png");
      if (Capacitor.isNativePlatform()) {
        const { Filesystem, Directory } = await import("@capacitor/filesystem");
        const { Share } = await import("@capacitor/share");
        const fileName = `athar-ayah-${ayah.surahNumber}-${ayah.ns}.png`;
        const saved = await Filesystem.writeFile({
          path: fileName,
          data: dataUrl.split(",")[1],
          directory: Directory.Cache,
        });
        await Share.share({
          title: `${ayah.surahName} — آية ${ayah.ns}`,
          url: saved.uri,
        });
      } else {
        const link = document.createElement("a");
        link.download = `athar-ayah-${ayah.surahNumber}-${ayah.ns}.png`;
        link.href = dataUrl;
        link.click();
      }
      toast.success("تم تجهيز بطاقة الآية الفخمة للمشاركة!");
    } catch {
      toast.error("تعذر تصدير بطاقة الآية.");
    }
  };

  const toggleBundledOfflineAudio = async (item = selectedOfflineTrack) => {
    if (!offlineAudioRef.current) {
      const audio = new Audio(item.src);
      audio.ontimeupdate = () => {
        setAudioProgress(audio.currentTime);
        setAudioDuration(audio.duration || 0);
      };
      audio.onended = () => setOfflinePlaying(false);
      offlineAudioRef.current = audio;
    }

    const audio = offlineAudioRef.current;
    if (selectedOfflineTrack.id !== item.id) {
      setSelectedOfflineTrack(item);
      audio.src = item.src;
      audio.load();
      await audio.play();
      setOfflinePlaying(true);
      return;
    }

    if (offlinePlaying) {
      audio.pause();
      setOfflinePlaying(false);
    } else {
      if (!audio.src.endsWith(item.src)) {
        audio.src = item.src;
      }
      await audio.play();
      setOfflinePlaying(true);
    }
  };

  const handleSeekOfflineAudio = (val: number) => {
    if (offlineAudioRef.current) {
      offlineAudioRef.current.currentTime = val;
      setAudioProgress(val);
    }
  };

  const toggleMosqueSilentMode = async () => {
    const next = !mosqueSilentMode;
    setMosqueSilentMode(next);
    if (next) {
      setReaderTheme("sepia");
      try {
        const nav = navigator as Navigator & {
          wakeLock?: { request: (type: "screen") => Promise<{ release: () => Promise<void> }> };
        };
        if (nav.wakeLock) {
          wakeLockRef.current = await nav.wakeLock.request("screen");
        }
      } catch {
        // ignore if unsupported
      }
      toast.success("تم تفعيل وضع التلاوة الصامتة في المسجد (الشاشة مضاءة وإضاءة مريحة للعين).");
    } else {
      if (wakeLockRef.current) {
        wakeLockRef.current.release().catch(() => undefined);
        wakeLockRef.current = null;
      }
      toast.info("تم إيقاف وضع التلاوة الصامتة.");
    }
  };

  const handleDownloadFullYasser = async () => {
    if (yasserDownloading) return;
    setYasserDownloading(true);
    try {
      const res = await downloadFullYasserMushaf((pct, label) => {
        setYasserProgress({ pct, label });
      });
      setYasserFullDone(true);
      toast.success(`تم تجهيز ${res.totalSaved} سورة بصوت الشيخ ياسر الدوسري أوفلاين!`);
    } catch {
      toast.error("تعذر إكمال التحميل حالياً، يرجى المحاولة عند توفر الإنترنت.");
    } finally {
      setYasserDownloading(false);
    }
  };

  const handlePlaySurahAudio = async () => {
    const targetSurah =
      readingMode === "page"
        ? pageAyahs[0]?.surahNumber ?? selectedSurahNum
        : selectedSurahNum;
    const targetName =
      surahs.find((s) => s.number === targetSurah)?.name ?? `سورة ${targetSurah}`;
    const audioId = `${activeReciter.id}_${targetSurah}`;

    if (track?.id === audioId) {
      togglePlay();
      return;
    }

    if (activeReciter.id === "yasser") {
      const resolvedSrc = await resolveYasserSurahAudioUrl(targetSurah);
      await playTrack({
        id: audioId,
        title: `${targetName} — ${activeReciter.name}`,
        subtitle: "الشيخ ياسر الدوسري (أوفلاين)",
        src: resolvedSrc,
        kind: "quran",
        isObjectUrl: resolvedSrc.startsWith("blob:"),
      });
      return;
    }

    if (offlineDb) {
      const cachedAudio = await offlineDb.quranAudio.get(audioId);
      if (cachedAudio) {
        const blobUrl = URL.createObjectURL(cachedAudio.blob);
        await playTrack({
          id: audioId,
          title: `${cachedAudio.surahName} — ${cachedAudio.reciterName}`,
          subtitle: "تشغيل أوفلاين (بدون إنترنت)",
          src: blobUrl,
          kind: "quran",
          isObjectUrl: true,
        });
        return;
      }
    }

    await playTrack({
      id: audioId,
      title: `${targetName} — ${activeReciter.name}`,
      subtitle: "تلاوة كاملة مستمرة",
      src: formatSurahMp3Url(activeReciter.mp3Server, targetSurah),
      kind: "quran",
    });
  };

  const handleDownloadOffline = async () => {
    if (!offlineDb) return;
    const targetSurah =
      readingMode === "page"
        ? pageAyahs[0]?.surahNumber ?? selectedSurahNum
        : selectedSurahNum;
    const targetName =
      surahs.find((s) => s.number === targetSurah)?.name ?? `سورة ${targetSurah}`;

    setDownloadingOffline(true);
    try {
      const mp3Url = formatSurahMp3Url(activeReciter.mp3Server, targetSurah);
      const res = await fetch(mp3Url);
      if (!res.ok) throw new Error("Audio fetch failed");
      const blob = await res.blob();

      const id = `${activeReciter.id}_${targetSurah}`;
      await offlineDb.quranAudio.put({
        id,
        reciterId: activeReciter.id,
        reciterName: activeReciter.name,
        surahNumber: targetSurah,
        surahName: targetName,
        blob,
        downloadedAt: Date.now(),
      });

      await refreshOfflineList();
      toast.success(`تم حفظ ${targetName} (${activeReciter.name}) للاستماع بدون إنترنت!`);
    } catch {
      toast.error("تعذر تحميل الملف الصوتي حالياً.");
    } finally {
      setDownloadingOffline(false);
    }
  };

  const handlePlayOfflineItem = async (item: OfflineAudioRecord) => {
    if (track?.id === item.id) {
      togglePlay();
      return;
    }
    const blobUrl = URL.createObjectURL(item.blob);
    await playTrack({
      id: item.id,
      title: `${item.surahName} — ${item.reciterName}`,
      subtitle: "محفوظة أوفلاين",
      src: blobUrl,
      kind: "quran",
      isObjectUrl: true,
    });
  };

  const handleDeleteOffline = async (id: string) => {
    if (!offlineDb) return;
    await offlineDb.quranAudio.delete(id);
    await refreshOfflineList();
    toast.success("تم حذف السورة من المحفوظات.");
  };

  const updateWird = (next: WirdState) => {
    setWird(next);
    localStorage.setItem("athar_daily_wird", JSON.stringify(next));
  };

  const handleCompleteWirdToday = () => {
    const today = new Date().toISOString().slice(0, 10);
    const alreadyDoneToday = wird.lastCompletedDate === today;
    updateWird({
      ...wird,
      readToday: wird.targetPages,
      streak: alreadyDoneToday ? wird.streak : wird.streak + 1,
      lastCompletedDate: today,
    });
    toast.success("ما شاء الله! تم تسجيل إتمام ورد اليوم.");
  };

  const updateKhatmahPart = async (
    juzNumber: number,
    nextStatus: "reserved" | "completed"
  ) => {
    const name = readerName.trim() || "فاعل خير";
    const updated = khatmahParts.map((part) =>
      part.juz_number === juzNumber
        ? { ...part, status: nextStatus, reserved_by: name }
        : part
    );
    setKhatmahParts(updated);

    const supabase = getSupabaseClient();
    if (supabase) {
      await supabase
        .from("khatmah_parts")
        .update({
          status: nextStatus,
          reserved_by: name,
          updated_at: new Date().toISOString(),
        })
        .eq("khatmah_number", 1)
        .eq("juz_number", juzNumber);
    } else {
      localStorage.setItem("athar_khatmah_parts", JSON.stringify(updated));
    }

    toast.success(
      nextStatus === "completed"
        ? `تقبل الله منك! تم إتمام الجزء ${juzNumber}`
        : `تم حجز الجزء ${juzNumber} باسم ${name}`
    );
  };

  const completeKhatmaRoomJuz = async () => {
    if (!khatmaRoomParam || !khatmaJuzParam) return;
    const juzNum = Number(khatmaJuzParam);
    const supabase = getSupabaseClient();
    if (supabase) {
      const { data: roomData } = await supabase
        .from("khatma_rooms")
        .select("id")
        .eq("room_code", khatmaRoomParam)
        .maybeSingle();
      if (roomData) {
        await supabase
          .from("khatma_juz")
          .update({ status: "completed", updated_at: new Date().toISOString() })
          .eq("room_id", roomData.id)
          .eq("juz_number", juzNum);
      }
    }
    toast.success(`تقبل الله منك! تم إتمام الجزء ${juzNum} في غرفة الختمة`);
  };

  const pageWords = useMemo(
    () => pageAyahs.flatMap((a) => a.t.split(/\s+/).filter(Boolean)),
    [pageAyahs]
  );

  const startOrStopHifzRecitation = async () => {
    if (isRecordingHifz && mediaRecorderRef.current) {
      mediaRecorderRef.current.stop();
      setIsRecordingHifz(false);
      return;
    }

    if (!navigator.mediaDevices?.getUserMedia) {
      toast.info("الميكروفون غير متاح — يمكنك استخدام زر «تلميح الكلمة التالية» للمراجعة الذاتية.");
      return;
    }

    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const recorder = new MediaRecorder(stream);
      audioChunksRef.current = [];
      recorder.ondataavailable = (ev) => {
        if (ev.data.size > 0) audioChunksRef.current.push(ev.data);
      };
      recorder.onstop = async () => {
        stream.getTracks().forEach((t) => t.stop());
        const blob = new Blob(audioChunksRef.current, { type: "audio/webm" });
        setCheckingHifz(true);
        try {
          const base64 = await new Promise<string>((resolve) => {
            const reader = new FileReader();
            reader.onloadend = () => resolve(String(reader.result).split(",")[1] || "");
            reader.readAsDataURL(blob);
          });
          const expectedText = pageWords.slice(0, 60).join(" ");
          interface RecitationCheckResponse {
            accuracy?: number;
            words?: Array<{ word: string; status: "correct" | "missed" | "mistake" }>;
            feedback?: string;
          }
          let resultData: RecitationCheckResponse | null = null;

          if (Capacitor.isNativePlatform()) {
            const res = await CapacitorHttp.post({
              url: getApiUrl("/api/recitation-check"),
              headers: { "Content-Type": "application/json" },
              data: { expectedText, audioBase64: base64, mimeType: "audio/webm" },
            });
            if (res.status >= 200 && res.status < 300) {
              resultData = res.data as RecitationCheckResponse;
            }
          } else {
            const res = await fetch("/api/recitation-check", {
              method: "POST",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify({ expectedText, audioBase64: base64, mimeType: "audio/webm" }),
            });
            if (res.ok) resultData = (await res.json()) as RecitationCheckResponse;
          }

          if (resultData?.words) {
            setHifzWordsResult(resultData.words);
            setHifzFeedback(
              `${resultData.feedback ?? ""} (الدقة: ${resultData.accuracy ?? 100}%)`
            );
          }
        } catch {
          toast.info("تم التسميع في الوضع المحلي — اضغط «تلميح الكلمة التالية» للتحقق.");
        } finally {
          setCheckingHifz(false);
        }
      };

      mediaRecorderRef.current = recorder;
      recorder.start();
      setIsRecordingHifz(true);
      toast.success("بدأ التسجيل — اتلُ الآيات الآن ثم اضغط إيقاف");
    } catch {
      toast.error("يرجى السماح بالوصول للميكروفون للتسميع الصوتي.");
    }
  };

  const completedKhatmah = khatmahParts.filter((p) => p.status === "completed").length;

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3">
        <div className="flex flex-wrap items-start justify-between gap-2">
          <div>
            <h1 className="text-2xl sm:text-3xl font-extrabold text-[#0B3B2E] dark:text-[#10B981]">
              المصحف الشريف والتفسير الميسر (أوفلاين 100%)
            </h1>
            <p className="text-sm text-stone-600 dark:text-stone-300 mt-1">
              اضغط على أي آية لقراءة التفسير الميسر فوراً بدون إنترنت، أو استمع للسور المدمجة
            </p>
          </div>
          {tab === "mushaf" && (
            <button
              type="button"
              onClick={() => {
                setReadingMode("page");
                setExpandedMode(true);
              }}
              className="inline-flex items-center gap-1.5 rounded-xl bg-[#0B3B2E] dark:bg-[#10B981] text-white dark:text-[#071310] text-xs font-bold px-3.5 min-h-[40px] cursor-pointer shrink-0"
            >
              <Maximize2 className="w-4 h-4" strokeWidth={1.5} />
              <span>ملء الشاشة</span>
            </button>
          )}
        </div>

        <div className="flex flex-wrap gap-2">
          {[
            { id: "mushaf", label: "المصحف الشريف" },
            { id: "wird", label: "الورد اليومي" },
            { id: "khatmah", label: `الختمة الجماعية (${completedKhatmah}/30)` },
            { id: "offline", label: `المحفوظات الصوتية (${offlineItems.length})` },
          ].map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => setTab(item.id as typeof tab)}
              className={`px-3.5 min-h-[44px] rounded-xl text-xs sm:text-sm font-bold transition-colors cursor-pointer ${
                tab === item.id
                  ? "bg-[#0B3B2E] dark:bg-[#10B981] text-white dark:text-[#071310]"
                  : "bg-white dark:bg-[#0F211C] border border-stone-200 dark:border-[#1E3A32] text-stone-700 dark:text-stone-200"
              }`}
            >
              {item.label}
            </button>
          ))}
        </div>
      </div>

      {/* TAB 1: 604-PAGE OFFLINE MUSHAF READER */}
      {tab === "mushaf" && (
        <div className="space-y-4">
          {/* Friday Al-Kahf Quick Access Banner */}
          <div
            className={`rounded-2xl p-3.5 flex items-center justify-between gap-3 border ${
              isThuOrFri
                ? "bg-[#C5A059]/15 border-[#C5A059]/60"
                : "bg-white dark:bg-[#0F211C] border-stone-200 dark:border-[#1E3A32]"
            }`}
          >
            <div className="flex items-center gap-2.5 min-w-0">
              <Sparkles className="w-5 h-5 text-[#B8860B] dark:text-[#FDE68A] shrink-0" strokeWidth={1.5} />
              <div className="min-w-0">
                <p className="text-xs font-extrabold text-[#0B3B2E] dark:text-[#10B981]">
                  ورد الجمعة — سورة الكهف
                </p>
                <p className="text-[11px] text-stone-600 dark:text-stone-300 truncate">
                  {isThuOrFri ? "نورٌ ما بين الجمعتين • انتقل مباشرة للصفحة 293" : "انتقال سريع إلى سورة الكهف (صفحة 293)"}
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => {
                hasUserNavigated.current = true;
                setCurrentPage(293);
                setSelectedSurahNum(18);
                setReadingMode("page");
              }}
              className="shrink-0 px-3.5 min-h-[38px] rounded-xl bg-[#C5A059] text-[#1A1F1C] text-xs font-extrabold cursor-pointer"
            >
              قراءة الكهف
            </button>
          </div>

          {lastRead && (
            <div className="rounded-2xl bg-[#0F5132]/10 dark:bg-[#10B981]/10 border border-[#0F5132]/25 dark:border-[#10B981]/30 p-3.5 flex items-center justify-between gap-3">
              <div className="min-w-0">
                <p className="text-xs font-extrabold text-[#0F5132] dark:text-[#6EE7B7]">
                  متابعة القراءة من حيث توقفت
                </p>
                <p className="text-xs text-stone-700 dark:text-stone-200 truncate mt-0.5">
                  {lastRead.surahName} — آية {lastRead.ayahNumber} (صفحة {lastRead.page})
                </p>
              </div>
              <button
                type="button"
                onClick={() => {
                  hasUserNavigated.current = true;
                  setCurrentPage(lastRead.page);
                  setSelectedSurahNum(lastRead.surahNumber);
                  setReadingMode("page");
                }}
                className="shrink-0 px-3.5 min-h-[40px] rounded-xl bg-[#0F5132] dark:bg-[#10B981] text-white dark:text-[#071310] text-xs font-bold cursor-pointer"
              >
                متابعة
              </button>
            </div>
          )}

          {/* Bundled Offline Audio Bar */}
          <div className="rounded-2xl bg-[#0B3B2E] text-white p-4 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2 text-xs sm:text-sm font-bold text-[#E2C275]">
                <Volume2 className="w-4 h-4" strokeWidth={1.5} />
                <span>مشغل السور المدمجة (يعمل بدون إنترنت)</span>
              </div>
              <div className="flex flex-wrap gap-1.5">
                {OFFLINE_BUNDLED_AUDIO.map((item) => (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => toggleBundledOfflineAudio(item)}
                    className={`px-2.5 py-1 rounded-lg text-xs font-bold cursor-pointer transition-colors ${
                      selectedOfflineTrack.id === item.id
                        ? "bg-[#C5A059] text-[#1A1F1C]"
                        : "bg-white/10 hover:bg-white/20 text-white"
                    }`}
                  >
                    {item.title}
                  </button>
                ))}
              </div>
            </div>

            <div className="flex items-center gap-3">
              <button
                type="button"
                onClick={() => toggleBundledOfflineAudio(selectedOfflineTrack)}
                className="p-2 rounded-xl bg-[#C5A059] text-[#1A1F1C] shrink-0 cursor-pointer"
                aria-label={offlinePlaying ? "إيقاف" : "تشغيل"}
              >
                {offlinePlaying ? <Pause className="w-4 h-4" /> : <Play className="w-4 h-4" />}
              </button>
              <input
                type="range"
                min={0}
                max={audioDuration || 100}
                value={audioProgress}
                onChange={(e) => handleSeekOfflineAudio(Number(e.target.value))}
                className="flex-1 accent-[#C5A059] cursor-pointer"
              />
              <span className="text-[11px] font-mono shrink-0">
                {selectedOfflineTrack.title}
              </span>
            </div>
          </div>

          {/* Navigation & Quick Jump Bar (hidden in immersive mode) */}
          {!immersiveMode && (
          <div className="rounded-2xl bg-white dark:bg-[#0F211C] border border-stone-200 dark:border-[#1E3A32] p-4 space-y-3">
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5">
              <select
                value={selectedSurahNum}
                onChange={(e) => jumpToSurah(Number(e.target.value))}
                className="rounded-xl border border-stone-200 dark:border-[#1E3A32] bg-[#FAF8F5] dark:bg-[#071310] px-3 py-2.5 text-sm font-semibold"
              >
                {surahs.map((s) => (
                  <option key={s.number} value={s.number}>
                    {s.number}. {s.name}
                  </option>
                ))}
              </select>

              <select
                value={currentPageJuz}
                onChange={(e) => jumpToJuz(Number(e.target.value))}
                className="rounded-xl border border-stone-200 dark:border-[#1E3A32] bg-[#FAF8F5] dark:bg-[#071310] px-3 py-2.5 text-sm font-semibold"
              >
                {Array.from({ length: 30 }, (_, i) => i + 1).map((j) => (
                  <option key={j} value={j}>
                    الجزء {j}
                  </option>
                ))}
              </select>

              <div className="flex items-center gap-2">
                <span className="text-xs font-bold shrink-0">صفحة:</span>
                <input
                  type="number"
                  min={1}
                  max={604}
                  value={currentPage}
                  onChange={(e) => {
                    hasUserNavigated.current = true;
                    const v = Math.max(1, Math.min(604, Number(e.target.value) || 1));
                    setCurrentPage(v);
                  }}
                  className="w-full rounded-xl border border-stone-200 dark:border-[#1E3A32] bg-[#FAF8F5] dark:bg-[#071310] px-3 py-2 text-sm font-bold text-center"
                />
              </div>

              <div className="relative">
                <Search className="w-4 h-4 text-stone-400 absolute right-3 top-3" strokeWidth={1.5} />
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="بحث فوري في الآيات..."
                  className="w-full rounded-xl border border-stone-200 dark:border-[#1E3A32] bg-[#FAF8F5] dark:bg-[#071310] pr-9 pl-3 py-2 text-sm"
                />
              </div>
            </div>

            {searchResults.length > 0 && (
              <div className="max-h-48 overflow-y-auto rounded-xl border border-stone-200 dark:border-[#1E3A32] bg-[#FAF8F5] dark:bg-[#071310] p-2 space-y-1.5">
                {searchResults.map((res) => (
                  <button
                    key={res.n}
                    type="button"
                    onClick={() => {
                      setCurrentPage(res.p);
                      setSelectedSurahNum(res.surahNumber);
                      setSearchQuery("");
                    }}
                    className="w-full text-right rounded-lg p-2 hover:bg-white dark:hover:bg-[#0F211C] text-xs sm:text-sm transition-colors cursor-pointer"
                  >
                    <span className="font-bold text-[#0B3B2E] dark:text-[#10B981]">
                      {res.surahName} (آية {res.ns} — صفحة {res.p}):{" "}
                    </span>
                    <span className="font-amiri">{res.t}</span>
                  </button>
                ))}
              </div>
            )}

            <div className="flex flex-wrap items-center gap-2 pt-1">
              <div className="inline-flex rounded-xl bg-[#FAF8F5] dark:bg-[#071310] border border-stone-200 dark:border-[#1E3A32] p-1">
                <button
                  type="button"
                  onClick={() => setReadingMode("page")}
                  className={`px-3 py-1.5 rounded-lg text-xs font-bold cursor-pointer ${
                    readingMode === "page"
                      ? "bg-[#0B3B2E] dark:bg-[#10B981] text-white dark:text-[#071310]"
                      : "text-stone-600 dark:text-stone-300"
                  }`}
                >
                  صفحة بصفحة
                </button>
                <button
                  type="button"
                  onClick={() => setReadingMode("scroll")}
                  className={`px-3 py-1.5 rounded-lg text-xs font-bold cursor-pointer ${
                    readingMode === "scroll"
                      ? "bg-[#0B3B2E] dark:bg-[#10B981] text-white dark:text-[#071310]"
                      : "text-stone-600 dark:text-stone-300"
                  }`}
                >
                  تمرير مستمر
                </button>
              </div>

              <button
                type="button"
                onClick={() => saveBookmark(currentPage)}
                className="inline-flex items-center gap-1.5 rounded-xl bg-[#C5A059] text-[#1A1F1C] text-xs font-bold px-3.5 min-h-[40px] cursor-pointer"
              >
                <Bookmark className="w-4 h-4" strokeWidth={1.5} />
                <span>حفظ العلامة</span>
              </button>

              {bookmarkPage && (
                <button
                  type="button"
                  onClick={() => {
                    setCurrentPage(bookmarkPage);
                    setReadingMode("page");
                  }}
                  className="inline-flex items-center gap-1.5 rounded-xl border border-[#C5A059]/60 bg-[#FAF8F5] dark:bg-[#071310] text-xs font-bold px-3 min-h-[40px] cursor-pointer"
                >
                  <span>متابعة (ص {bookmarkPage})</span>
                </button>
              )}

              <div className="inline-flex items-center rounded-xl border border-stone-200 dark:border-[#1E3A32] bg-[#FAF8F5] dark:bg-[#071310] p-1 gap-1">
                <button
                  type="button"
                  onClick={() => updateFontSize(fontSize - 2)}
                  aria-label="تصغير الخط"
                  className="px-2.5 py-1.5 rounded-lg text-xs font-extrabold hover:bg-white dark:hover:bg-[#0F211C] cursor-pointer"
                >
                  A-
                </button>
                <span className="text-[11px] font-bold px-1 text-stone-600 dark:text-stone-300">
                  {fontSize}
                </span>
                <button
                  type="button"
                  onClick={() => updateFontSize(fontSize + 2)}
                  aria-label="تكبير الخط"
                  className="px-2.5 py-1.5 rounded-lg text-xs font-extrabold hover:bg-white dark:hover:bg-[#0F211C] cursor-pointer"
                >
                  A+
                </button>
              </div>

              <button
                type="button"
                onClick={() => setQuickJumpOpen(true)}
                className="inline-flex items-center gap-1.5 rounded-xl border border-stone-200 dark:border-[#1E3A32] bg-[#FAF8F5] dark:bg-[#071310] text-xs font-bold px-3 min-h-[40px] cursor-pointer"
              >
                <Compass className="w-4 h-4" strokeWidth={1.5} />
                <span>انتقال سريع</span>
              </button>

              <button
                type="button"
                onClick={toggleMosqueSilentMode}
                className={`inline-flex items-center gap-1.5 rounded-xl border text-xs font-bold px-3 min-h-[40px] cursor-pointer ${
                  mosqueSilentMode
                    ? "bg-[#C5A059] text-[#1A1F1C] border-[#C5A059]"
                    : "border-stone-200 dark:border-[#1E3A32] bg-[#FAF8F5] dark:bg-[#071310]"
                }`}
              >
                <Eye className="w-4 h-4" strokeWidth={1.5} />
                <span>وضع المسجد الصامت</span>
              </button>

              <button
                type="button"
                onClick={() => setShowControls((v) => !v)}
                className="inline-flex items-center gap-1.5 rounded-xl border border-stone-200 dark:border-[#1E3A32] bg-[#FAF8F5] dark:bg-[#071310] text-xs font-bold px-3 min-h-[40px] mr-auto cursor-pointer"
              >
                <SlidersHorizontal className="w-4 h-4" strokeWidth={1.5} />
                <span>المظهر والخط</span>
              </button>
            </div>

            {showControls && (
              <div className="pt-3 border-t border-stone-200 dark:border-[#1E3A32] flex flex-wrap items-center justify-between gap-4">
                <div className="flex items-center gap-2">
                  <span className="text-xs font-bold">خلفية القراءة:</span>
                  {[
                    { id: "paper", label: "ورقي فاتح" },
                    { id: "sepia", label: "سيبيا دافئ" },
                    { id: "oled", label: "ليلي OLED" },
                  ].map((t) => (
                    <button
                      key={t.id}
                      type="button"
                      onClick={() => setReaderTheme(t.id as ReaderTheme)}
                      className={`px-3 py-1.5 rounded-lg text-xs font-bold border cursor-pointer ${
                        readerTheme === t.id
                          ? "border-[#0B3B2E] bg-[#0B3B2E] text-white"
                          : "border-stone-300 dark:border-[#1E3A32]"
                      }`}
                    >
                      {t.label}
                    </button>
                  ))}
                </div>

                <div className="flex items-center gap-2">
                  <span className="text-xs font-bold">حجم الخط ({fontSize}px):</span>
                  <input
                    type="range"
                    min={16}
                    max={36}
                    value={fontSize}
                    onChange={(e) => updateFontSize(Number(e.target.value))}
                    className="w-28 accent-[#0B3B2E] cursor-pointer"
                  />
                </div>

                <button
                  type="button"
                  onClick={() => {
                    const next = !largePrintMode;
                    setLargePrintMode(next);
                    setFontSize(next ? 34 : 24);
                  }}
                  className={`px-3 py-1.5 rounded-lg text-xs font-bold border cursor-pointer ${
                    largePrintMode
                      ? "bg-[#0B4F3B] text-white border-[#0B4F3B]"
                      : "border-stone-300 dark:border-[#233830]"
                  }`}
                >
                  وضع القراءة المكبّرة
                </button>

                <button
                  type="button"
                  onClick={() => {
                    setHifzMode((v) => !v);
                    setRevealedCount(0);
                    setHifzWordsResult([]);
                    setHifzFeedback("");
                  }}
                  className={`px-3 py-1.5 rounded-lg text-xs font-bold border cursor-pointer ${
                    hifzMode
                      ? "bg-[#B8860B] text-white border-[#B8860B]"
                      : "border-stone-300 dark:border-[#233830]"
                  }`}
                >
                  وضع التسميع الذكي
                </button>
              </div>
            )}

            {hifzMode && (
              <div className="pt-3 border-t border-stone-200 dark:border-[#233830] space-y-2.5">
                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={startOrStopHifzRecitation}
                    disabled={checkingHifz}
                    className={`inline-flex items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-bold text-white cursor-pointer ${
                      isRecordingHifz ? "bg-[#B91C1C]" : "bg-[#0B4F3B]"
                    }`}
                  >
                    {checkingHifz ? (
                      <Loader2 className="w-4 h-4 animate-spin" />
                    ) : isRecordingHifz ? (
                      <Square className="w-4 h-4" />
                    ) : (
                      <Mic className="w-4 h-4" />
                    )}
                    <span>
                      {checkingHifz
                        ? "جاري التصحيح..."
                        : isRecordingHifz
                        ? "إيقاف وتصحيح التسميع"
                        : "تسميع بالصوت"}
                    </span>
                  </button>

                  <button
                    type="button"
                    onClick={() => setRevealedCount((c) => Math.min(pageWords.length, c + 1))}
                    className="inline-flex items-center gap-1.5 rounded-xl border border-[#B8860B] px-3 py-2 text-xs font-bold cursor-pointer"
                  >
                    <Eye className="w-4 h-4 text-[#B8860B]" />
                    <span>تلميح الكلمة التالية</span>
                  </button>
                </div>

                {hifzFeedback && (
                  <p className="text-xs font-bold text-[#0B4F3B] dark:text-[#10B981]">
                    {hifzFeedback}
                  </p>
                )}
              </div>
            )}

            <div className="pt-2 border-t border-stone-200 dark:border-[#1E3A32] flex flex-wrap items-center gap-2">
              <select
                value={reciterId}
                onChange={(e) => setReciterId(e.target.value)}
                className="rounded-xl border border-stone-200 dark:border-[#1E3A32] bg-[#FAF8F5] dark:bg-[#071310] px-3 py-2 text-xs font-semibold"
              >
                {QURAN_RECITERS.map((r) => (
                  <option key={r.id} value={r.id}>
                    القارئ: {r.name}
                  </option>
                ))}
              </select>

              <button
                type="button"
                onClick={handlePlaySurahAudio}
                className="inline-flex items-center gap-1.5 rounded-xl bg-[#0B3B2E] dark:bg-[#10B981] text-white dark:text-[#071310] text-xs font-bold px-3.5 py-2 cursor-pointer"
              >
                {isPlaying ? <Pause className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5" />}
                <span>استماع للسورة (بث)</span>
              </button>

              <button
                type="button"
                onClick={handleDownloadFullYasser}
                disabled={yasserDownloading}
                className="inline-flex items-center gap-1.5 rounded-xl bg-[#0B4F3B] dark:bg-[#10B981] text-white dark:text-[#090F0D] text-xs font-bold px-3.5 py-2 cursor-pointer disabled:opacity-60"
              >
                {yasserDownloading ? (
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                ) : (
                  <Download className="w-3.5 h-3.5" />
                )}
                <span>
                  {yasserFullDone
                    ? "مصحف ياسر الدوسري (114 سورة) جاهز أوفلاين ✓"
                    : "تحميل مصحف الشيخ ياسر الدوسري كاملاً (114 سورة) أوفلاين"}
                </span>
              </button>

              {yasserProgress && yasserDownloading && (
                <div className="w-full space-y-1 pt-1">
                  <div className="flex justify-between text-[11px] font-bold">
                    <span>{yasserProgress.label}</span>
                    <span>{yasserProgress.pct}%</span>
                  </div>
                  <div className="h-1.5 w-full rounded-full bg-stone-200 dark:bg-[#1E3A32] overflow-hidden">
                    <div
                      className="h-full bg-[#C5A059] transition-all"
                      style={{ width: `${yasserProgress.pct}%` }}
                    />
                  </div>
                </div>
              )}

              <button
                type="button"
                onClick={handleDownloadOffline}
                disabled={downloadingOffline}
                className="inline-flex items-center gap-1.5 rounded-xl border border-[#C5A059] text-xs font-bold px-3.5 py-2 cursor-pointer disabled:opacity-60"
              >
                {downloadingOffline ? (
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                ) : (
                  <Download className="w-3.5 h-3.5" />
                )}
                <span>حفظ تلاوة إضافية</span>
              </button>
            </div>
          </div>
          )}

          {/* Mushaf Frame */}
          {loadingQuran ? (
            <div className="rounded-3xl bg-white dark:bg-[#0F211C] border border-stone-200 dark:border-[#1E3A32] p-12 text-center text-sm">
              جاري فتح المصحف الشريف...
            </div>
          ) : readingMode === "page" ? (
            <div className="w-full max-w-3xl mx-auto px-1.5 sm:px-4 space-y-2">
              <div ref={emblaRef} className="overflow-hidden rounded-3xl">
                <div className="flex">
                  {windowPages.map((pNum) => {
                    const slideAyahs = pagesByNumber[pNum] ?? [];
                    const slideSurah = slideAyahs[0]?.surahName ?? currentPageSurahName;
                    const slideJuz = slideAyahs[0]?.j ?? currentPageJuz;
                    const isCurrentSlide = pNum === currentPage;

                    return (
                      <div key={pNum} className="flex-[0_0_100%] min-w-0">
                        <div
                          onDoubleClick={() => setImmersiveMode((v) => !v)}
                          className={`rounded-3xl border-2 p-3.5 sm:p-6 shadow-sm transition-colors ${READER_THEME_STYLES[readerTheme]}`}
                        >
                          <div className="flex items-center justify-between text-xs font-bold pb-2.5 mb-3 border-b border-current/15">
                            <span>{slideSurah}</span>
                            <button
                              type="button"
                              onClick={() => setImmersiveMode((v) => !v)}
                              className="px-3 py-0.5 rounded-full bg-[#C5A059]/20 cursor-pointer"
                              title="اضغط لإخفاء/إظهار شريط الأدوات"
                            >
                              صفحة {pNum} من 604 {immersiveMode ? "• إظهار الأدوات" : ""}
                            </button>
                            <span>الجزء {slideJuz}</span>
                          </div>

                          <div
                            className="font-amiri text-justify"
                            style={{
                              fontSize:
                                fontSize === 26 && !largePrintMode
                                  ? "clamp(0.86rem, 2.02vh, 1.16rem)"
                                  : `${fontSize}px`,
                              lineHeight: fontSize === 26 && !largePrintMode ? 1.58 : 2.15,
                            }}
                          >
                            {isCurrentSlide && hifzMode ? (
                              hifzWordsResult.length > 0 ? (
                                hifzWordsResult.map((w, idx) => (
                                  <span
                                    key={idx}
                                    className={`inline-block mx-1 px-1 rounded ${
                                      w.status === "correct"
                                        ? "text-[#10B981]"
                                        : "bg-amber-200/70 text-amber-900"
                                    }`}
                                  >
                                    {w.word}
                                  </span>
                                ))
                              ) : (
                                pageWords.map((w, idx) => (
                                  <span
                                    key={idx}
                                    onClick={() => setRevealedCount((c) => Math.max(c, idx + 1))}
                                    className={`inline-block mx-1 cursor-pointer transition-all ${
                                      idx < revealedCount ? "" : "blur-sm opacity-35 select-none"
                                    }`}
                                  >
                                    {w}
                                  </span>
                                ))
                              )
                            ) : (
                              slideAyahs.map((ayah) => (
                                <span
                                  key={ayah.n}
                                  onClick={() => setActiveAyah(ayah)}
                                  className={`cursor-pointer rounded-lg transition-colors hover:bg-[#C5A059]/20 px-0.5 ${
                                    activeAyah?.n === ayah.n ? "bg-[#C5A059]/25" : ""
                                  }`}
                                >
                                  {ayah.ns === 1 && (
                                    <span className="block text-center font-cairo text-sm sm:text-base font-bold my-4 py-2 rounded-xl bg-[#C5A059]/15 border border-[#C5A059]/40">
                                      {ayah.surahName}
                                    </span>
                                  )}
                                  {ayah.t}{" "}
                                  <span className="inline-block text-[0.65em] font-cairo text-[#C5A059] mx-1">
                                    ﴿{ayah.ns}﴾
                                  </span>{" "}
                                </span>
                              ))
                            )}
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>

              {khatmaRoomParam && khatmaJuzParam && (
                <div className="mt-4">
                  <button
                    type="button"
                    onClick={completeKhatmaRoomJuz}
                    className="w-full rounded-xl bg-[#B8860B] text-white text-xs sm:text-sm font-bold min-h-[44px] cursor-pointer"
                  >
                    أتممت قراءة الجزء {khatmaJuzParam} ✓
                  </button>
                </div>
              )}

              <div className="mt-4 pt-4 border-t border-current/15 flex items-center justify-between">
                <button
                  type="button"
                  onClick={goPrevPage}
                  disabled={currentPage <= 1}
                  className="inline-flex items-center gap-1.5 rounded-xl border border-current/20 px-4 min-h-[44px] text-xs sm:text-sm font-bold disabled:opacity-40 cursor-pointer"
                >
                  <ChevronRight className="w-4 h-4" strokeWidth={1.5} />
                  <span>الصفحة السابقة</span>
                </button>

                <span className="text-xs opacity-70 hidden sm:inline">
                  اضغط على أي آية لعرض التفسير الميسر فوراً
                </span>

                <button
                  type="button"
                  onClick={goNextPage}
                  disabled={currentPage >= 604}
                  className="inline-flex items-center gap-1.5 rounded-xl border border-current/20 px-4 min-h-[44px] text-xs sm:text-sm font-bold disabled:opacity-40 cursor-pointer"
                >
                  <span>الصفحة التالية</span>
                  <ChevronLeft className="w-4 h-4" strokeWidth={1.5} />
                </button>
              </div>
            </div>
          ) : (
            <div
              className={`rounded-3xl border-2 p-5 sm:p-8 shadow-sm transition-colors ${READER_THEME_STYLES[readerTheme]}`}
            >
              {scrollSurah && (
                <>
                  <div className="text-center pb-4 mb-5 border-b border-current/15">
                    <h2 className="font-amiri text-2xl font-bold">{scrollSurah.name}</h2>
                  </div>
                  <div
                    className="font-amiri text-justify leading-[2.3]"
                    style={{ fontSize: `${fontSize}px` }}
                  >
                    {scrollSurah.ayahs.map((ayah) => (
                      <span
                        key={ayah.n}
                        onClick={() =>
                          setActiveAyah({
                            ...ayah,
                            surahNumber: scrollSurah.number,
                            surahName: scrollSurah.name,
                          })
                        }
                        className="cursor-pointer rounded-lg hover:bg-[#C5A059]/20 px-0.5"
                      >
                        {ayah.t}{" "}
                        <span className="inline-block text-[0.65em] font-cairo text-[#C5A059] mx-1">
                          ﴿{ayah.ns}﴾
                        </span>{" "}
                      </span>
                    ))}
                  </div>
                </>
              )}
            </div>
          )}
        </div>
      )}

      {/* TAB 2: DAILY WIRD TRACKER */}
      {tab === "wird" && (
        <div className="rounded-2xl bg-white dark:bg-[#0F211C] border border-stone-200 dark:border-[#1E3A32] p-5 sm:p-6 space-y-6">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div>
              <h2 className="text-lg sm:text-xl font-bold text-[#0B3B2E] dark:text-[#10B981]">
                متابعة الورد اليومي من القرآن الكريم
              </h2>
              <p className="text-xs text-stone-500 dark:text-stone-400 mt-0.5">
                ثبت وردك اليومي وحافظ على استمرارية القراءة دون انقطاع
              </p>
            </div>

            <div className="inline-flex items-center gap-2 rounded-xl bg-[#C5A059]/20 text-[#1A1F1C] dark:text-[#E2C275] px-4 py-2 text-sm font-bold">
              <Flame className="w-4 h-4 text-[#B91C1C]" strokeWidth={1.5} />
              <span>سلسلة الالتزام: {wird.streak} يوم</span>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            {[
              { pages: 4, label: "4 صفحات يومياً" },
              { pages: 10, label: "10 صفحات (نصف جزء)" },
              { pages: 20, label: "20 صفحة (جزء كامل)" },
            ].map((opt) => (
              <button
                key={opt.pages}
                type="button"
                onClick={() => updateWird({ ...wird, targetPages: opt.pages })}
                className={`rounded-xl border p-3.5 text-sm font-bold cursor-pointer ${
                  wird.targetPages === opt.pages
                    ? "bg-[#0B3B2E] dark:bg-[#10B981] text-white dark:text-[#071310] border-[#0B3B2E]"
                    : "bg-[#FAF8F5] dark:bg-[#071310] border-stone-200 dark:border-[#1E3A32]"
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>

          <div className="space-y-2">
            <div className="flex items-center justify-between text-xs sm:text-sm font-semibold">
              <span>تقدم اليوم: {wird.readToday} / {wird.targetPages} صفحة</span>
              <span>
                {Math.min(100, Math.round((wird.readToday / Math.max(1, wird.targetPages)) * 100))}%
              </span>
            </div>
            <div className="w-full h-3 rounded-full bg-stone-200 dark:bg-[#071310] overflow-hidden">
              <div
                className="h-full bg-[#0B3B2E] dark:bg-[#10B981] transition-all"
                style={{
                  width: `${Math.min(
                    100,
                    Math.round((wird.readToday / Math.max(1, wird.targetPages)) * 100)
                  )}%`,
                }}
              />
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-stone-200 dark:border-[#233830]">
            <span className="text-xs font-bold">مُخطّط الختمة الذكي:</span>
            <div className="flex items-center gap-2">
              {([7, 15, 30] as const).map((days) => (
                <button
                  key={days}
                  type="button"
                  onClick={() => setKhatmaDaysPlan(days)}
                  className={`px-3 py-1.5 rounded-lg text-xs font-bold cursor-pointer ${
                    khatmaDaysPlan === days
                      ? "bg-[#0B4F3B] text-white"
                      : "bg-[#F8F7F4] dark:bg-[#090F0D] border border-stone-200 dark:border-[#233830]"
                  }`}
                >
                  ختمة {days} يوماً ({Math.ceil(604 / days)} ص/يوم)
                </button>
              ))}
            </div>
          </div>

          <div className="flex flex-wrap gap-3">
            <button
              type="button"
              onClick={() =>
                updateWird({
                  ...wird,
                  readToday: Math.min(wird.targetPages, wird.readToday + 1),
                })
              }
              className="rounded-xl border border-stone-300 dark:border-[#1E3A32] bg-white dark:bg-[#071310] text-sm font-bold px-4 min-h-[44px] cursor-pointer"
            >
              + قرأت صفحة واحدة
            </button>
            <button
              type="button"
              onClick={handleCompleteWirdToday}
              className="inline-flex items-center gap-2 rounded-xl bg-[#0B3B2E] dark:bg-[#10B981] text-white dark:text-[#071310] text-sm font-bold px-5 min-h-[44px] cursor-pointer"
            >
              <CheckCircle2 className="w-4 h-4" strokeWidth={1.5} />
              <span>أتممت ورد اليوم ✓</span>
            </button>
          </div>
        </div>
      )}

      {/* TAB 3: COMMUNITY KHATMAH */}
      {tab === "khatmah" && (
        <div className="rounded-2xl bg-white dark:bg-[#0F211C] border border-stone-200 dark:border-[#1E3A32] p-5 sm:p-6 space-y-5">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="space-y-1">
              <h2 className="text-lg font-bold text-[#0B3B2E] dark:text-[#10B981] flex items-center gap-2">
                <HeartHandshake className="w-5 h-5 text-[#C5A059]" strokeWidth={1.5} />
                <span>الختمة الجماعية (30 جزءاً)</span>
              </h2>
              <p className="text-xs text-stone-600 dark:text-stone-300">
                اختر جزءاً لحجزه وقراءته ثم اضغط &quot;تمت القراءة&quot; لإهدائها صدقة جارية.
              </p>
            </div>
            <input
              type="text"
              value={readerName}
              onChange={(e) => setReaderName(e.target.value)}
              placeholder="اكتب اسمك (اختياري)"
              className="rounded-xl border border-stone-200 dark:border-[#1E3A32] bg-[#FAF8F5] dark:bg-[#071310] px-3.5 py-2 text-sm sm:w-56"
            />
          </div>

          <div className="max-w-sm">
            <CertificateGenerator
              type="khatmah"
              recipientName={readerName}
              khatmaNumber={1}
            />
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-5 lg:grid-cols-6 gap-3">
            {khatmahParts.map((part) => {
              const isCompleted = part.status === "completed";
              const isReserved = part.status === "reserved";
              return (
                <div
                  key={part.juz_number}
                  className={`rounded-xl border p-3.5 flex flex-col justify-between gap-2.5 ${
                    isCompleted
                      ? "bg-[#0B3B2E]/10 dark:bg-[#10B981]/15 border-[#0B3B2E]/40 dark:border-[#10B981]/40"
                      : isReserved
                      ? "bg-amber-50 dark:bg-amber-950/30 border-amber-300 dark:border-amber-700"
                      : "bg-[#FAF8F5] dark:bg-[#071310] border-stone-200 dark:border-[#1E3A32]"
                  }`}
                >
                  <div className="flex items-center justify-between">
                    <span className="font-bold text-sm">الجزء {part.juz_number}</span>
                    {isCompleted && (
                      <CheckCircle2 className="w-4 h-4 text-[#0B3B2E] dark:text-[#10B981]" strokeWidth={1.5} />
                    )}
                  </div>

                  {part.reserved_by && (
                    <p className="text-[11px] opacity-75 truncate">بواسطة: {part.reserved_by}</p>
                  )}

                  <div className="flex flex-col gap-1.5">
                    {!isCompleted && (
                      <>
                        {!isReserved && (
                          <button
                            type="button"
                            onClick={() => updateKhatmahPart(part.juz_number, "reserved")}
                            className="w-full rounded-lg bg-white dark:bg-[#0F211C] border border-stone-300 dark:border-[#1E3A32] text-xs font-semibold py-1.5 cursor-pointer"
                          >
                            حجز للقراءة
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() => updateKhatmahPart(part.juz_number, "completed")}
                          className="w-full rounded-lg bg-[#0B3B2E] dark:bg-[#10B981] text-white dark:text-[#071310] text-xs font-bold py-1.5 cursor-pointer"
                        >
                          تمت القراءة ✓
                        </button>
                      </>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* TAB 4: OFFLINE AUDIO DOWNLOADS */}
      {tab === "offline" && (
        <div className="rounded-2xl bg-white dark:bg-[#0F211C] border border-stone-200 dark:border-[#1E3A32] p-5 sm:p-6 space-y-4">
          <div className="flex items-center gap-2 text-[#0B3B2E] dark:text-[#10B981] font-bold">
            <HardDrive className="w-5 h-5 text-[#C5A059]" strokeWidth={1.5} />
            <h2>التلاوات الإضافية المحفوظة</h2>
          </div>

          {offlineItems.length === 0 ? (
            <p className="text-sm text-stone-500 dark:text-stone-400 py-8 text-center">
              السور الأساسية (الفاتحة، الكهف، يس، الملك، آية الكرسي) مدمجة بالفعل أعلى صفحة المصحف.
            </p>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
              {offlineItems.map((item) => {
                const playingThis = track?.id === item.id && isPlaying;
                return (
                  <div
                    key={item.id}
                    className="rounded-xl border border-stone-200 dark:border-[#1E3A32] bg-[#FAF8F5] dark:bg-[#071310] p-4 flex items-center justify-between gap-3"
                  >
                    <div className="min-w-0">
                      <p className="font-bold text-sm truncate">{item.surahName}</p>
                      <p className="text-xs opacity-70 truncate">{item.reciterName}</p>
                    </div>
                    <div className="flex items-center gap-1.5 shrink-0">
                      <button
                        type="button"
                        onClick={() => handlePlayOfflineItem(item)}
                        className="p-2 rounded-lg bg-[#0B3B2E] dark:bg-[#10B981] text-white dark:text-[#071310] cursor-pointer"
                        aria-label="تشغيل أوفلاين"
                      >
                        {playingThis ? <Pause className="w-4 h-4" /> : <Play className="w-4 h-4" />}
                      </button>
                      <button
                        type="button"
                        onClick={() => handleDeleteOffline(item.id)}
                        className="p-2 rounded-lg bg-white dark:bg-[#0F211C] border border-stone-200 dark:border-[#1E3A32] text-[#B91C1C] cursor-pointer"
                        aria-label="حذف"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* Quick Jump Drawer */}
      <AnimatePresence>
        {quickJumpOpen && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-[105] bg-black/50 backdrop-blur-sm flex items-end justify-center p-0 sm:p-4"
            onClick={() => setQuickJumpOpen(false)}
          >
            <motion.div
              initial={{ y: 40 }}
              animate={{ y: 0 }}
              exit={{ y: 40 }}
              onClick={(e) => e.stopPropagation()}
              className="w-full max-w-[480px] rounded-t-3xl sm:rounded-3xl bg-white dark:bg-[#0F211C] border border-stone-200 dark:border-[#1E3A32] p-5 space-y-4 max-h-[80vh] flex flex-col shadow-2xl"
            >
              <div className="flex items-center justify-between">
                <h3 className="text-base font-extrabold text-[#0B3B2E] dark:text-[#10B981]">
                  الانتقال السريع في المصحف
                </h3>
                <button
                  type="button"
                  onClick={() => setQuickJumpOpen(false)}
                  className="p-2 rounded-xl hover:bg-stone-100 dark:hover:bg-[#1E3A32] cursor-pointer"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>

              <div className="grid grid-cols-3 gap-1.5 rounded-xl bg-[#FAF8F5] dark:bg-[#071310] p-1 border border-stone-200 dark:border-[#1E3A32]">
                {[
                  { id: "surah", label: "السور (114)" },
                  { id: "juz", label: "الأجزاء (30)" },
                  { id: "page", label: "الصفحة (604)" },
                ].map((t) => (
                  <button
                    key={t.id}
                    type="button"
                    onClick={() => setQuickJumpTab(t.id as "surah" | "juz" | "page")}
                    className={`py-2 rounded-lg text-xs font-bold cursor-pointer ${
                      quickJumpTab === t.id
                        ? "bg-[#0B3B2E] dark:bg-[#10B981] text-white dark:text-[#071310]"
                        : ""
                    }`}
                  >
                    {t.label}
                  </button>
                ))}
              </div>

              <div className="flex-1 overflow-y-auto space-y-1.5 pr-1">
                {quickJumpTab === "surah" &&
                  surahs.map((s) => (
                    <button
                      key={s.number}
                      type="button"
                      onClick={() => {
                        jumpToSurah(s.number);
                        setQuickJumpOpen(false);
                      }}
                      className="w-full flex items-center justify-between rounded-xl px-3 py-2.5 text-xs sm:text-sm font-bold bg-[#FAF8F5] dark:bg-[#071310] hover:bg-[#0B3B2E]/10 cursor-pointer"
                    >
                      <span>{s.number}. {s.name}</span>
                      <span className="text-[11px] text-stone-500">ص {s.ayahs[0]?.p ?? 1}</span>
                    </button>
                  ))}

                {quickJumpTab === "juz" &&
                  Array.from({ length: 30 }, (_, i) => i + 1).map((j) => (
                    <button
                      key={j}
                      type="button"
                      onClick={() => {
                        jumpToJuz(j);
                        setQuickJumpOpen(false);
                      }}
                      className="w-full flex items-center justify-between rounded-xl px-3 py-2.5 text-xs sm:text-sm font-bold bg-[#FAF8F5] dark:bg-[#071310] hover:bg-[#0B3B2E]/10 cursor-pointer"
                    >
                      <span>الجزء {j}</span>
                      <span className="text-[11px] text-stone-500">انتقال</span>
                    </button>
                  ))}

                {quickJumpTab === "page" && (
                  <div className="grid grid-cols-5 gap-2 p-1">
                    {Array.from({ length: 604 }, (_, i) => i + 1).map((p) => (
                      <button
                        key={p}
                        type="button"
                        onClick={() => {
                          hasUserNavigated.current = true;
                          setCurrentPage(p);
                          setQuickJumpOpen(false);
                        }}
                        className={`py-2 rounded-xl text-xs font-bold border cursor-pointer ${
                          p === currentPage
                            ? "bg-[#0B3B2E] text-white border-[#0B3B2E]"
                            : "border-stone-200 dark:border-[#1E3A32]"
                        }`}
                      >
                        {p}
                      </button>
                    ))}
                  </div>
                )}
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* In-App Expanded Mushaf View (System Bars Stay Visible) */}
      {expandedMode && (
        <div
          className={`fixed inset-0 z-50 w-full h-[100dvh] pt-[env(safe-area-inset-top)] pb-[env(safe-area-inset-bottom)] flex flex-col ${
            mosqueSilentMode || readerTheme === "oled"
              ? "bg-[#0B1120] text-[#F8FAFC]"
              : "bg-[#FAF6EE] text-[#0F172A]"
          }`}
        >
          <div className="shrink-0 flex items-center justify-between gap-2 px-3 py-2 border-b border-[#D4AF37]/30 bg-[#0B3B24] text-white">
            <button
              type="button"
              onClick={() => setExpandedMode(false)}
              aria-label="خروج من وضع ملء الشاشة"
              className="w-9 h-9 rounded-xl bg-white/15 flex items-center justify-center cursor-pointer"
            >
              <X className="w-5 h-5" />
            </button>

            <div className="text-center">
              <p className="text-xs sm:text-sm font-extrabold text-[#FDE68A]">{currentPageSurahName}</p>
              <p className="text-[10px] text-emerald-100">
                صفحة {currentPage} من 604 • الجزء {currentPageJuz}
              </p>
            </div>

            <div className="flex items-center gap-1">
              <button
                type="button"
                onClick={goPrevPage}
                disabled={currentPage <= 1}
                aria-label="الصفحة السابقة"
                className="p-2 rounded-xl border border-white/20 disabled:opacity-35 cursor-pointer"
              >
                <ChevronRight className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={goNextPage}
                disabled={currentPage >= 604}
                aria-label="الصفحة التالية"
                className="p-2 rounded-xl border border-white/20 disabled:opacity-35 cursor-pointer"
              >
                <ChevronLeft className="w-4 h-4" />
              </button>
            </div>
          </div>

          <div
            ref={expandedBoxRef}
            onTouchStart={handleTouchStart}
            onTouchEnd={handleTouchEnd}
            className="relative flex-1 min-h-0 w-full px-4 sm:px-6 py-2.5 flex flex-col justify-between overflow-hidden"
          >
            {/* Right Edge Tap Zone -> Previous Page in RTL */}
            <button
              type="button"
              aria-label="الصفحة السابقة"
              onClick={goPrevPage}
              className="absolute inset-y-0 right-0 w-[12%] z-10 cursor-pointer"
            />
            {/* Left Edge Tap Zone -> Next Page in RTL */}
            <button
              type="button"
              aria-label="الصفحة التالية"
              onClick={goNextPage}
              className="absolute inset-y-0 left-0 w-[12%] z-10 cursor-pointer"
            />

            <div
              ref={expandedTextRef}
              className="mushaf-uthmani-text w-full"
              style={{
                fontSize: `${autoFitFont.fontSize}px`,
                lineHeight: autoFitFont.lineHeight,
                textAlign: "justify",
                textAlignLast: "center",
              }}
            >
              {pageAyahs.map((ayah) => (
                <span
                  key={ayah.n}
                  onClick={() => setActiveAyah(ayah)}
                  className="cursor-pointer rounded-lg hover:bg-[#D4AF37]/20 px-0.5"
                >
                  {ayah.ns === 1 && (
                    <span className="block text-center font-cairo text-xs font-bold my-1.5 py-1 rounded-lg bg-[#D4AF37]/15 border border-[#D4AF37]/40">
                      {ayah.surahName}
                    </span>
                  )}
                  {ayah.t}{" "}
                  <span
                    className="inline-block font-cairo text-[#C59B27] mx-0.5"
                    style={{ fontSize: "0.78em", verticalAlign: "baseline" }}
                  >
                    ﴿{ayah.ns}﴾
                  </span>{" "}
                </span>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* TAFSIR AL-MUYASSAR BOTTOM SHEET */}
      <AnimatePresence>
        {activeAyah && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={() => setActiveAyah(null)}
            className="fixed inset-0 z-[110] bg-black/50 backdrop-blur-sm flex items-end sm:items-center justify-center p-0 sm:p-4"
          >
            <motion.div
              initial={{ y: "100%" }}
              animate={{ y: 0 }}
              exit={{ y: "100%" }}
              transition={{ type: "spring", stiffness: 320, damping: 32 }}
              onClick={(e) => e.stopPropagation()}
              className="w-full sm:max-w-lg rounded-t-3xl sm:rounded-3xl bg-white dark:bg-[#0F211C] border border-stone-200 dark:border-[#1E3A32] p-6 space-y-4 shadow-2xl max-h-[82vh] overflow-y-auto safe-bottom"
            >
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2 text-[#0B3B2E] dark:text-[#10B981] font-bold">
                  <BookOpen className="w-5 h-5 text-[#C5A059]" strokeWidth={1.5} />
                  <span>
                    {activeAyah.surahName} — الآية {activeAyah.ns}
                  </span>
                </div>
                <button
                  type="button"
                  onClick={() => setActiveAyah(null)}
                  className="p-1.5 rounded-lg hover:bg-stone-100 dark:hover:bg-[#163029] cursor-pointer"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>

              <p className="font-amiri text-xl leading-loose bg-[#FAF8F5] dark:bg-[#071310] p-4 rounded-2xl border border-stone-200 dark:border-[#1E3A32]">
                {activeAyah.t} ﴿{activeAyah.ns}﴾
              </p>

              <div className="space-y-1.5">
                <p className="text-xs font-bold text-[#C5A059] dark:text-[#E2C275]">
                  التفسير الميسر (أوفلاين):
                </p>
                <p className="text-sm leading-relaxed text-stone-700 dark:text-stone-200">
                  {tafsirMap[String(activeAyah.n)] || "التفسير غير متوفر لهذه الآية."}
                </p>
              </div>

              {/* Off-screen Luxury Ayah Card for PNG Share */}
              <div className="overflow-hidden h-0 w-0 pointer-events-none" aria-hidden="true">
                <div
                  ref={ayahCardRef}
                  dir="rtl"
                  style={{
                    width: "800px",
                    padding: "36px",
                    backgroundColor: "#F8F7F4",
                    color: "#111827",
                    fontFamily: "CairoLocal, Cairo, sans-serif",
                  }}
                >
                  <div
                    style={{
                      backgroundColor: "#FFFFFF",
                      border: "4px solid #0B4F3B",
                      padding: "28px",
                      textAlign: "center",
                    }}
                  >
                    <div style={{ color: "#B8860B", fontWeight: 800, fontSize: "16px", marginBottom: "14px" }}>
                      {activeAyah.surahName} — الآية {activeAyah.ns}
                    </div>
                    <div style={{ fontFamily: "AmiriLocal, serif", fontSize: "28px", lineHeight: 2, color: "#0B4F3B" }}>
                      {activeAyah.t} ﴿{activeAyah.ns}﴾
                    </div>
                    <div style={{ marginTop: "18px", fontSize: "14px", color: "#4B5563", borderTop: "1px solid #E5E7EB", paddingTop: "12px" }}>
                      {tafsirMap[String(activeAyah.n)] || ""}
                    </div>
                    <div style={{ marginTop: "12px", fontSize: "12px", color: "#B8860B", fontWeight: 700 }}>
                      تطبيق أثر الخير — صدقة جارية
                    </div>
                  </div>
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => {
                    setSelectedSurahNum(activeAyah.surahNumber);
                    handlePlaySurahAudio();
                  }}
                  className="w-full inline-flex items-center justify-center gap-1.5 rounded-xl bg-[#0B3B2E] dark:bg-[#10B981] text-white dark:text-[#071310] text-xs font-bold min-h-[44px] cursor-pointer"
                >
                  <Volume2 className="w-4 h-4" />
                  <span>استماع للسورة ({activeAyah.surahName})</span>
                </button>
                <button
                  type="button"
                  onClick={() => handleShareAyahAsCard(activeAyah)}
                  className="w-full inline-flex items-center justify-center gap-1.5 rounded-xl bg-[#B8860B] text-white text-xs font-bold min-h-[44px] cursor-pointer"
                >
                  <Share2 className="w-4 h-4" />
                  <span>مشاركة كبطاقة فخمة</span>
                </button>
                <button
                  type="button"
                  onClick={() => handleCopyAyah(activeAyah)}
                  className="flex-1 inline-flex items-center justify-center gap-1.5 rounded-xl border border-stone-300 dark:border-[#1E3A32] bg-[#FAF8F5] dark:bg-[#071310] text-xs font-bold min-h-[44px] cursor-pointer"
                >
                  <Copy className="w-4 h-4" />
                  <span>نسخ</span>
                </button>
                <button
                  type="button"
                  onClick={() => handleShareAyah(activeAyah)}
                  className="flex-1 inline-flex items-center justify-center gap-1.5 rounded-xl border border-stone-300 dark:border-[#1E3A32] bg-[#FAF8F5] dark:bg-[#071310] text-xs font-bold min-h-[44px] cursor-pointer"
                >
                  <Share2 className="w-4 h-4" />
                  <span>مشاركة</span>
                </button>
                <button
                  type="button"
                  onClick={() => saveBookmark(activeAyah.p)}
                  className="flex-1 inline-flex items-center justify-center gap-1.5 rounded-xl bg-[#0B3B2E] dark:bg-[#10B981] text-white dark:text-[#071310] text-xs font-bold min-h-[44px] cursor-pointer"
                >
                  <Bookmark className="w-4 h-4" />
                  <span>حفظ العلامة</span>
                </button>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

export default function QuranPage() {
  return (
    <Suspense fallback={<div className="p-6 text-center text-sm">جاري فتح المصحف...</div>}>
      <QuranContent />
    </Suspense>
  );
}
