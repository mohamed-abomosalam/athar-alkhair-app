"use client";

import { useEffect, useMemo, useRef, useState } from "react";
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
  CalendarCheck,
  Trash2,
  Loader2,
} from "lucide-react";
import { toast } from "sonner";
import { QURAN_RECITERS, formatSurahMp3Url } from "@/lib/islamic-data";
import { getSupabaseClient } from "@/lib/supabase";
import { offlineDb, type OfflineAudioRecord } from "@/lib/offline-db";
import { useGlobalAudio } from "@/components/GlobalAudioProvider";

interface SurahMeta {
  number: number;
  name: string;
  englishName: string;
  numberOfAyahs: number;
}

interface AyahItem {
  number: number;
  numberInSurah: number;
  text: string;
  tafseer: string;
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

interface MemoDayItem {
  day: number;
  newPart: string;
  reviewPart: string;
  newDone: boolean;
  reviewDone: boolean;
}

interface MemoPlanState {
  goal: "juz_amma" | "baqarah" | "full_quran";
  pace: "quarter" | "half" | "one";
  days: MemoDayItem[];
}

const DEFAULT_KHATMAH: KhatmahPart[] = Array.from({ length: 30 }, (_, i) => ({
  juz_number: i + 1,
  reserved_by: "",
  status: "available",
}));

function buildMemoSchedule(
  goal: MemoPlanState["goal"],
  pace: MemoPlanState["pace"]
): MemoDayItem[] {
  const totalPages = goal === "juz_amma" ? 23 : goal === "baqarah" ? 48 : 604;
  const pagesPerDay = pace === "quarter" ? 0.25 : pace === "half" ? 0.5 : 1;
  const totalDays = Math.min(30, Math.ceil(totalPages / pagesPerDay));
  const paceLabel =
    pace === "quarter" ? "ربع صفحة" : pace === "half" ? "نصف صفحة" : "صفحة كاملة";
  const goalLabel =
    goal === "juz_amma" ? "جزء عمّ" : goal === "baqarah" ? "سورة البقرة" : "المصحف";

  return Array.from({ length: totalDays }, (_, i) => ({
    day: i + 1,
    newPart: `${goalLabel} — حفظ ${paceLabel} (اليوم ${i + 1})`,
    reviewPart: i === 0 ? "قراءة تمهيدية للورد" : `مراجعة ما تم حفظه (الأيام 1 إلى ${i})`,
    newDone: false,
    reviewDone: false,
  }));
}

export default function QuranPage() {
  const { track, isPlaying, playTrack, togglePlay } = useGlobalAudio();
  const [tab, setTab] = useState<"mushaf" | "offline" | "wird" | "memo" | "khatmah">("mushaf");

  // Mushaf state
  const [surahs, setSurahs] = useState<SurahMeta[]>([]);
  const [selectedSurah, setSelectedSurah] = useState<number>(1);
  const [reciterId, setReciterId] = useState<string>(QURAN_RECITERS[0].id);
  const [ayahs, setAyahs] = useState<AyahItem[]>([]);
  const [loadingSurah, setLoadingSurah] = useState<boolean>(true);
  const [selectedAyah, setSelectedAyah] = useState<AyahItem | null>(null);
  const [playingAyahNum, setPlayingAyahNum] = useState<number | null>(null);
  const [bookmark, setBookmark] = useState<{ surah: number; ayah: number } | null>(null);
  const ayahAudioRef = useRef<HTMLAudioElement | null>(null);

  // Offline downloads
  const [downloadingOffline, setDownloadingOffline] = useState(false);
  const [offlineItems, setOfflineItems] = useState<OfflineAudioRecord[]>([]);

  // Daily Wird state
  const [wird, setWird] = useState<WirdState>({
    targetPages: 4,
    readToday: 0,
    streak: 0,
    lastCompletedDate: "",
  });

  // Memorization Plan state
  const [memoPlan, setMemoPlan] = useState<MemoPlanState>(() => ({
    goal: "juz_amma",
    pace: "half",
    days: buildMemoSchedule("juz_amma", "half"),
  }));

  // Khatmah state
  const [khatmahParts, setKhatmahParts] = useState<KhatmahPart[]>(DEFAULT_KHATMAH);
  const [readerName, setReaderName] = useState<string>("");

  const activeReciter = useMemo(
    () => QURAN_RECITERS.find((r) => r.id === reciterId) ?? QURAN_RECITERS[0],
    [reciterId]
  );

  const activeSurahName = useMemo(
    () => surahs.find((s) => s.number === selectedSurah)?.name ?? `سورة ${selectedSurah}`,
    [surahs, selectedSurah]
  );

  const refreshOfflineList = async () => {
    if (!offlineDb) return;
    const all = await offlineDb.quranAudio.orderBy("downloadedAt").reverse().toArray();
    setOfflineItems(all);
  };

  useEffect(() => {
    const savedBookmark = localStorage.getItem("athar_quran_bookmark");
    if (savedBookmark) {
      try {
        const parsed = JSON.parse(savedBookmark) as { surah: number; ayah: number };
        setBookmark(parsed);
        setSelectedSurah(parsed.surah);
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

    const savedMemo = localStorage.getItem("athar_memo_plan");
    if (savedMemo) {
      try {
        setMemoPlan(JSON.parse(savedMemo) as MemoPlanState);
      } catch {
        // ignore
      }
    }

    refreshOfflineList();

    const loadSurahs = async () => {
      const cached = localStorage.getItem("athar_surah_list");
      if (cached) {
        try {
          setSurahs(JSON.parse(cached) as SurahMeta[]);
          return;
        } catch {
          // ignore
        }
      }
      try {
        const res = await fetch("https://api.alquran.cloud/v1/surah");
        const json = (await res.json()) as { data?: SurahMeta[] };
        if (json.data) {
          setSurahs(json.data);
          localStorage.setItem("athar_surah_list", JSON.stringify(json.data));
        }
      } catch {
        toast.error("تعذر تحميل قائمة السور.");
      }
    };

    loadSurahs();
  }, []);

  // Load Surah from Dexie first, then network
  useEffect(() => {
    const loadSurahContent = async () => {
      setLoadingSurah(true);
      if (offlineDb) {
        const stored = await offlineDb.quranSurahs.get(selectedSurah);
        if (stored && stored.ayahs.length > 0) {
          setAyahs(stored.ayahs);
          setLoadingSurah(false);
          return;
        }
      }

      try {
        const res = await fetch(
          `https://api.alquran.cloud/v1/surah/${selectedSurah}/editions/quran-uthmani,ar.muyassar`
        );
        const json = (await res.json()) as {
          data?: Array<{
            name?: string;
            ayahs: Array<{ number: number; numberInSurah: number; text: string }>;
          }>;
        };
        if (json.data && json.data.length >= 2) {
          const uthmani = json.data[0].ayahs;
          const muyassar = json.data[1].ayahs;
          const merged: AyahItem[] = uthmani.map((a, idx) => ({
            number: a.number,
            numberInSurah: a.numberInSurah,
            text: a.text,
            tafseer: muyassar[idx]?.text ?? "",
          }));
          setAyahs(merged);
          if (offlineDb) {
            await offlineDb.quranSurahs.put({
              surahNumber: selectedSurah,
              name: json.data[0].name ?? `سورة ${selectedSurah}`,
              ayahs: merged,
              updatedAt: Date.now(),
            });
          }
        }
      } catch {
        toast.error("تعذر تحميل آيات السورة بدون إنترنت. حمّلها مسبقاً للاستخدام أوفلاين.");
      } finally {
        setLoadingSurah(false);
      }
    };

    loadSurahContent();
  }, [selectedSurah]);

  // Load Khatmah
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

  const handlePlayFullSurah = async () => {
    const audioId = `${activeReciter.id}_${selectedSurah}`;
    if (track?.id === audioId) {
      togglePlay();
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
      title: `${activeSurahName} — ${activeReciter.name}`,
      subtitle: "تلاوة كاملة مستمرة",
      src: formatSurahMp3Url(activeReciter.mp3Server, selectedSurah),
      kind: "quran",
    });
  };

  const handleDownloadOffline = async () => {
    if (!offlineDb) return;
    setDownloadingOffline(true);
    try {
      // Save text/tafseer if not saved
      if (ayahs.length > 0) {
        await offlineDb.quranSurahs.put({
          surahNumber: selectedSurah,
          name: activeSurahName,
          ayahs,
          updatedAt: Date.now(),
        });
      }

      const mp3Url = formatSurahMp3Url(activeReciter.mp3Server, selectedSurah);
      const res = await fetch(mp3Url);
      if (!res.ok) throw new Error("Audio fetch failed");
      const blob = await res.blob();

      const id = `${activeReciter.id}_${selectedSurah}`;
      await offlineDb.quranAudio.put({
        id,
        reciterId: activeReciter.id,
        reciterName: activeReciter.name,
        surahNumber: selectedSurah,
        surahName: activeSurahName,
        blob,
        downloadedAt: Date.now(),
      });

      await refreshOfflineList();
      toast.success(`تم حفظ ${activeSurahName} (${activeReciter.name}) للاستماع بدون إنترنت!`);
    } catch {
      toast.error("تعذر تحميل الملف الصوتي حالياً. تأكد من اتصالك بالإنترنت.");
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

  const togglePlayAyah = async (ayah: AyahItem) => {
    if (playingAyahNum === ayah.number && ayahAudioRef.current) {
      ayahAudioRef.current.pause();
      setPlayingAyahNum(null);
      return;
    }
    if (ayahAudioRef.current) {
      ayahAudioRef.current.pause();
    }
    const url = `https://cdn.islamic.network/quran/audio/128/${activeReciter.edition}/${ayah.number}.mp3`;
    const audio = new Audio(url);
    ayahAudioRef.current = audio;
    audio.onended = () => setPlayingAyahNum(null);
    try {
      await audio.play();
      setPlayingAyahNum(ayah.number);
    } catch {
      toast.error("تعذر تشغيل الآية صوتياً.");
    }
  };

  const saveBookmark = (ayahNum: number) => {
    const next = { surah: selectedSurah, ayah: ayahNum };
    setBookmark(next);
    localStorage.setItem("athar_quran_bookmark", JSON.stringify(next));
    toast.success(`تم حفظ علامة التوقف عند الآية ${ayahNum}`);
  };

  // Wird helpers
  const updateWird = (next: WirdState) => {
    setWird(next);
    localStorage.setItem("athar_daily_wird", JSON.stringify(next));
  };

  const handleCompleteWirdToday = () => {
    const today = new Date().toISOString().slice(0, 10);
    const alreadyDoneToday = wird.lastCompletedDate === today;
    const nextStreak = alreadyDoneToday ? wird.streak : wird.streak + 1;
    updateWird({
      ...wird,
      readToday: wird.targetPages,
      streak: nextStreak,
      lastCompletedDate: today,
    });
    toast.success("ما شاء الله! تم تسجيل إتمام ورد اليوم.");
  };

  // Memo Plan helpers
  const updateMemoPlan = (next: MemoPlanState) => {
    setMemoPlan(next);
    localStorage.setItem("athar_memo_plan", JSON.stringify(next));
  };

  const regenerateMemoPlan = (goal: MemoPlanState["goal"], pace: MemoPlanState["pace"]) => {
    updateMemoPlan({
      goal,
      pace,
      days: buildMemoSchedule(goal, pace),
    });
    toast.success("تم تحديث خطة الحفظ والمراجعة.");
  };

  const toggleMemoDayField = (dayNum: number, field: "newDone" | "reviewDone") => {
    const nextDays = memoPlan.days.map((d) =>
      d.day === dayNum ? { ...d, [field]: !d[field] } : d
    );
    updateMemoPlan({ ...memoPlan, days: nextDays });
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

  const completedKhatmah = khatmahParts.filter((p) => p.status === "completed").length;
  const fullSurahTrackId = `${activeReciter.id}_${selectedSurah}`;
  const isPlayingCurrentSurah = track?.id === fullSurahTrackId && isPlaying;

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4">
        <div>
          <h1 className="text-2xl sm:text-3xl font-extrabold text-[#0F4C3A]">
            القرآن الكريم والرفيق اليومي
          </h1>
          <p className="text-sm text-stone-600 mt-1">
            تلاوة وتفسير ميسر أوفلاين، تحميل السور بدون إنترنت، الورد اليومي، خطة الحفظ، والختمة الجماعية
          </p>
        </div>

        <div className="flex flex-wrap gap-2">
          {[
            { id: "mushaf", label: "المصحف والتفسير" },
            { id: "offline", label: `المحفوظات أوفلاين (${offlineItems.length})` },
            { id: "wird", label: "الورد اليومي" },
            { id: "memo", label: "خطة الحفظ والمراجعة" },
            { id: "khatmah", label: `الختمة الجماعية (${completedKhatmah}/30)` },
          ].map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => setTab(item.id as typeof tab)}
              className={`px-3.5 py-2 rounded-xl text-xs sm:text-sm font-bold transition-colors cursor-pointer ${
                tab === item.id
                  ? "bg-[#0F4C3A] text-white"
                  : "bg-white border border-stone-200 text-stone-700 hover:bg-stone-100"
              }`}
            >
              {item.label}
            </button>
          ))}
        </div>
      </div>

      {/* TAB 1: MUSHAF */}
      {tab === "mushaf" && (
        <div className="space-y-5">
          <div className="rounded-2xl bg-white border border-stone-200 p-4 space-y-3">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <select
                value={selectedSurah}
                onChange={(e) => {
                  setSelectedSurah(Number(e.target.value));
                  setSelectedAyah(null);
                }}
                className="rounded-xl border border-stone-200 bg-[#FAF8F5] px-3 py-2.5 text-sm font-semibold"
              >
                {surahs.length > 0 ? (
                  surahs.map((s) => (
                    <option key={s.number} value={s.number}>
                      {s.number}. {s.name} ({s.numberOfAyahs} آية)
                    </option>
                  ))
                ) : (
                  <option value={1}>1. سورة الفاتحة</option>
                )}
              </select>

              <select
                value={reciterId}
                onChange={(e) => setReciterId(e.target.value)}
                className="rounded-xl border border-stone-200 bg-[#FAF8F5] px-3 py-2.5 text-sm font-semibold"
              >
                {QURAN_RECITERS.map((r) => (
                  <option key={r.id} value={r.id}>
                    القارئ: {r.name} ({r.origin})
                  </option>
                ))}
              </select>
            </div>

            <div className="flex flex-wrap items-center gap-2.5">
              <button
                type="button"
                onClick={handlePlayFullSurah}
                className="inline-flex items-center gap-2 rounded-xl bg-[#0F4C3A] hover:bg-[#0B3A2C] text-white text-xs sm:text-sm font-bold px-4 py-2.5 cursor-pointer"
              >
                {isPlayingCurrentSurah ? (
                  <>
                    <Pause className="w-4 h-4 text-[#C5A059]" strokeWidth={1.5} />
                    <span>إيقاف السورة</span>
                  </>
                ) : (
                  <>
                    <Play className="w-4 h-4 text-[#C5A059]" strokeWidth={1.5} />
                    <span>استماع للسورة كاملة</span>
                  </>
                )}
              </button>

              <button
                type="button"
                onClick={handleDownloadOffline}
                disabled={downloadingOffline}
                className="inline-flex items-center gap-2 rounded-xl border border-[#C5A059] bg-[#FAF8F5] hover:bg-stone-100 text-[#0F4C3A] text-xs sm:text-sm font-bold px-4 py-2.5 cursor-pointer disabled:opacity-60"
              >
                {downloadingOffline ? (
                  <Loader2 className="w-4 h-4 animate-spin" strokeWidth={1.5} />
                ) : (
                  <Download className="w-4 h-4" strokeWidth={1.5} />
                )}
                <span>تحميل للاستماع بدون إنترنت</span>
              </button>

              {bookmark && (
                <div className="text-xs font-semibold text-[#0F4C3A] bg-[#0F4C3A]/10 px-3 py-2 rounded-xl flex items-center gap-1.5 mr-auto">
                  <Bookmark className="w-4 h-4" strokeWidth={1.5} />
                  <span>
                    علامتك: سورة {bookmark.surah} آية {bookmark.ayah}
                  </span>
                </div>
              )}
            </div>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
            <div className="lg:col-span-2 rounded-2xl bg-white border border-stone-200 p-5 sm:p-7 space-y-4">
              {loadingSurah ? (
                <p className="text-center py-10 text-sm text-stone-500">
                  جاري تحميل الآيات الكريمة...
                </p>
              ) : (
                ayahs.map((ayah) => {
                  const isBookmarked =
                    bookmark?.surah === selectedSurah && bookmark?.ayah === ayah.numberInSurah;
                  const isPlayingAyah = playingAyahNum === ayah.number;

                  return (
                    <div
                      key={ayah.number}
                      onClick={() => setSelectedAyah(ayah)}
                      className={`rounded-xl p-4 border transition-colors cursor-pointer ${
                        selectedAyah?.number === ayah.number
                          ? "border-[#0F4C3A] bg-[#0F4C3A]/5"
                          : "border-stone-100 bg-[#FAF8F5] hover:border-stone-300"
                      }`}
                    >
                      <p className="font-amiri text-xl sm:text-2xl leading-[2.2] text-stone-900">
                        {ayah.text}{" "}
                        <span className="inline-block text-sm font-cairo text-[#0F4C3A] bg-[#0F4C3A]/10 px-2 py-0.5 rounded-full">
                          ﴿{ayah.numberInSurah}﴾
                        </span>
                      </p>
                      <div className="mt-3 flex items-center gap-2">
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            togglePlayAyah(ayah);
                          }}
                          className="inline-flex items-center gap-1 text-xs font-semibold text-[#0F4C3A] bg-white border border-stone-200 px-2.5 py-1 rounded-lg cursor-pointer"
                        >
                          {isPlayingAyah ? (
                            <Pause className="w-3.5 h-3.5" strokeWidth={1.5} />
                          ) : (
                            <Play className="w-3.5 h-3.5" strokeWidth={1.5} />
                          )}
                          <span>{isPlayingAyah ? "إيقاف" : "استماع للآية"}</span>
                        </button>

                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            saveBookmark(ayah.numberInSurah);
                          }}
                          className={`inline-flex items-center gap-1 text-xs font-semibold px-2.5 py-1 rounded-lg border cursor-pointer ${
                            isBookmarked
                              ? "bg-[#C5A059] text-[#1C1917] border-[#C5A059]"
                              : "bg-white text-stone-600 border-stone-200"
                          }`}
                        >
                          <Bookmark className="w-3.5 h-3.5" strokeWidth={1.5} />
                          <span>{isBookmarked ? "محفوظة" : "حفظ العلامة"}</span>
                        </button>
                      </div>
                    </div>
                  );
                })
              )}
            </div>

            <div className="rounded-2xl bg-white border border-stone-200 p-5 h-fit sticky top-20 space-y-3">
              <div className="flex items-center gap-2 text-[#0F4C3A] font-bold">
                <BookOpen className="w-5 h-5" strokeWidth={1.5} />
                <h2>التفسير الميسر</h2>
              </div>
              {selectedAyah ? (
                <div className="space-y-2">
                  <p className="text-xs font-bold text-[#C5A059]">
                    الآية رقم {selectedAyah.numberInSurah}
                  </p>
                  <p className="text-sm leading-relaxed text-stone-700 bg-[#FAF8F5] p-3.5 rounded-xl border border-stone-200">
                    {selectedAyah.tafseer}
                  </p>
                </div>
              ) : (
                <p className="text-xs sm:text-sm text-stone-500 leading-relaxed">
                  اضغط على أي آية لعرض التفسير الميسر الخاص بها هنا.
                </p>
              )}
            </div>
          </div>
        </div>
      )}

      {/* TAB 2: OFFLINE DOWNLOADS */}
      {tab === "offline" && (
        <div className="rounded-2xl bg-white border border-stone-200 p-5 sm:p-6 space-y-4">
          <div className="flex items-center gap-2 text-[#0F4C3A] font-bold">
            <HardDrive className="w-5 h-5 text-[#C5A059]" strokeWidth={1.5} />
            <h2>السور المحفوظة للاستماع بدون إنترنت (IndexedDB)</h2>
          </div>

          {offlineItems.length === 0 ? (
            <p className="text-sm text-stone-500 py-8 text-center">
              لم تقم بتحميل أي سورة بعد. افتح تبويب &quot;المصحف والتفسير&quot; واضغط على
              &quot;تحميل للاستماع بدون إنترنت&quot;.
            </p>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
              {offlineItems.map((item) => {
                const playingThis = track?.id === item.id && isPlaying;
                return (
                  <div
                    key={item.id}
                    className="rounded-xl border border-stone-200 bg-[#FAF8F5] p-4 flex items-center justify-between gap-3"
                  >
                    <div className="min-w-0">
                      <p className="font-bold text-sm text-stone-900 truncate">
                        {item.surahName}
                      </p>
                      <p className="text-xs text-stone-500 truncate">{item.reciterName}</p>
                    </div>
                    <div className="flex items-center gap-1.5 shrink-0">
                      <button
                        type="button"
                        onClick={() => handlePlayOfflineItem(item)}
                        className="p-2 rounded-lg bg-[#0F4C3A] text-white cursor-pointer"
                        aria-label="تشغيل أوفلاين"
                      >
                        {playingThis ? (
                          <Pause className="w-4 h-4" strokeWidth={1.5} />
                        ) : (
                          <Play className="w-4 h-4" strokeWidth={1.5} />
                        )}
                      </button>
                      <button
                        type="button"
                        onClick={() => handleDeleteOffline(item.id)}
                        className="p-2 rounded-lg bg-white border border-stone-200 text-[#B91C1C] cursor-pointer"
                        aria-label="حذف"
                      >
                        <Trash2 className="w-4 h-4" strokeWidth={1.5} />
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* TAB 3: DAILY WIRD TRACKER */}
      {tab === "wird" && (
        <div className="rounded-2xl bg-white border border-stone-200 p-5 sm:p-6 space-y-6">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div>
              <h2 className="text-lg sm:text-xl font-bold text-[#0F4C3A]">
                متابعة الورد اليومي من القرآن الكريم
              </h2>
              <p className="text-xs text-stone-500 mt-0.5">
                ثبت وردك اليومي وحافظ على استمرارية القراءة دون انقطاع
              </p>
            </div>

            <div className="inline-flex items-center gap-2 rounded-xl bg-[#C5A059]/20 text-[#1C1917] px-4 py-2 text-sm font-bold">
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
                    ? "bg-[#0F4C3A] text-white border-[#0F4C3A]"
                    : "bg-[#FAF8F5] border-stone-200 text-stone-700"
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
            <div className="w-full h-3 rounded-full bg-stone-200 overflow-hidden">
              <div
                className="h-full bg-[#0F4C3A] transition-all"
                style={{
                  width: `${Math.min(
                    100,
                    Math.round((wird.readToday / Math.max(1, wird.targetPages)) * 100)
                  )}%`,
                }}
              />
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
              className="rounded-xl border border-stone-300 bg-white hover:bg-stone-100 text-sm font-bold px-4 py-2.5 cursor-pointer"
            >
              + قرأت صفحة واحدة
            </button>
            <button
              type="button"
              onClick={handleCompleteWirdToday}
              className="inline-flex items-center gap-2 rounded-xl bg-[#0F4C3A] hover:bg-[#0B3A2C] text-white text-sm font-bold px-5 py-2.5 cursor-pointer"
            >
              <CheckCircle2 className="w-4 h-4 text-[#C5A059]" strokeWidth={1.5} />
              <span>أتممت ورد اليوم ✓</span>
            </button>
          </div>
        </div>
      )}

      {/* TAB 4: MEMORIZATION PLAN */}
      {tab === "memo" && (
        <div className="rounded-2xl bg-white border border-stone-200 p-5 sm:p-6 space-y-5">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <h2 className="text-lg sm:text-xl font-bold text-[#0F4C3A] flex items-center gap-2">
                <CalendarCheck className="w-5 h-5 text-[#C5A059]" strokeWidth={1.5} />
                <span>خطة حفظ القرآن الكريم ومراجعته</span>
              </h2>
              <p className="text-xs text-stone-500 mt-0.5">
                اختر الهدف ومقدار الحفظ اليومي ليتم توليد جدولك الشخصي المحفوظ تلقائياً
              </p>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <select
              value={memoPlan.goal}
              onChange={(e) =>
                regenerateMemoPlan(
                  e.target.value as MemoPlanState["goal"],
                  memoPlan.pace
                )
              }
              className="rounded-xl border border-stone-200 bg-[#FAF8F5] px-3 py-2.5 text-sm font-semibold"
            >
              <option value="juz_amma">الهدف: جزء عمّ</option>
              <option value="baqarah">الهدف: سورة البقرة</option>
              <option value="full_quran">الهدف: المصحف كاملاً</option>
            </select>

            <select
              value={memoPlan.pace}
              onChange={(e) =>
                regenerateMemoPlan(
                  memoPlan.goal,
                  e.target.value as MemoPlanState["pace"]
                )
              }
              className="rounded-xl border border-stone-200 bg-[#FAF8F5] px-3 py-2.5 text-sm font-semibold"
            >
              <option value="quarter">المقدار اليومي: ربع صفحة</option>
              <option value="half">المقدار اليومي: نصف صفحة</option>
              <option value="one">المقدار اليومي: صفحة كاملة</option>
            </select>
          </div>

          <div className="space-y-2.5 max-h-[420px] overflow-y-auto pr-1">
            {memoPlan.days.map((d) => (
              <div
                key={d.day}
                className="rounded-xl border border-stone-200 bg-[#FAF8F5] p-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
              >
                <div className="space-y-0.5">
                  <p className="text-xs font-bold text-[#0F4C3A]">اليوم {d.day}</p>
                  <p className="text-sm font-semibold text-stone-900">{d.newPart}</p>
                  <p className="text-xs text-stone-500">{d.reviewPart}</p>
                </div>
                <div className="flex items-center gap-3 shrink-0">
                  <label className="inline-flex items-center gap-1.5 text-xs font-bold cursor-pointer">
                    <input
                      type="checkbox"
                      checked={d.newDone}
                      onChange={() => toggleMemoDayField(d.day, "newDone")}
                      className="rounded text-[#0F4C3A]"
                    />
                    <span>الحفظ الجديد</span>
                  </label>
                  <label className="inline-flex items-center gap-1.5 text-xs font-bold cursor-pointer">
                    <input
                      type="checkbox"
                      checked={d.reviewDone}
                      onChange={() => toggleMemoDayField(d.day, "reviewDone")}
                      className="rounded text-[#0F4C3A]"
                    />
                    <span>المراجعة</span>
                  </label>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* TAB 5: COMMUNITY KHATMAH */}
      {tab === "khatmah" && (
        <div className="rounded-2xl bg-white border border-stone-200 p-5 sm:p-6 space-y-5">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="space-y-1">
              <h2 className="text-lg font-bold text-[#0F4C3A] flex items-center gap-2">
                <HeartHandshake className="w-5 h-5 text-[#C5A059]" strokeWidth={1.5} />
                <span>الختمة الجماعية (30 جزءاً)</span>
              </h2>
              <p className="text-xs text-stone-600">
                اختر جزءاً لحجزه وقراءته ثم اضغط &quot;تمت القراءة&quot; لإهدائها صدقة جارية.
              </p>
            </div>
            <input
              type="text"
              value={readerName}
              onChange={(e) => setReaderName(e.target.value)}
              placeholder="اكتب اسمك (اختياري)"
              className="rounded-xl border border-stone-200 bg-[#FAF8F5] px-3.5 py-2 text-sm sm:w-56"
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
                      ? "bg-[#0F4C3A]/10 border-[#0F4C3A]/40"
                      : isReserved
                      ? "bg-amber-50 border-amber-300"
                      : "bg-[#FAF8F5] border-stone-200"
                  }`}
                >
                  <div className="flex items-center justify-between">
                    <span className="font-bold text-sm text-stone-900">
                      الجزء {part.juz_number}
                    </span>
                    {isCompleted && (
                      <CheckCircle2 className="w-4 h-4 text-[#0F4C3A]" strokeWidth={1.5} />
                    )}
                  </div>

                  {part.reserved_by && (
                    <p className="text-[11px] text-stone-600 truncate">
                      بواسطة: {part.reserved_by}
                    </p>
                  )}

                  <div className="flex flex-col gap-1.5">
                    {!isCompleted && (
                      <>
                        {!isReserved && (
                          <button
                            type="button"
                            onClick={() => updateKhatmahPart(part.juz_number, "reserved")}
                            className="w-full rounded-lg bg-white border border-stone-300 hover:bg-stone-100 text-xs font-semibold py-1.5 cursor-pointer"
                          >
                            حجز للقراءة
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() => updateKhatmahPart(part.juz_number, "completed")}
                          className="w-full rounded-lg bg-[#0F4C3A] text-white text-xs font-bold py-1.5 cursor-pointer"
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
    </div>
  );
}
