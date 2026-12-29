"use client";

import { useEffect, useMemo, useState } from "react";
import { BookMarked, Search, CheckCircle2, Copy, Share2, Sparkles } from "lucide-react";
import { toast } from "sonner";
import { SAHIH_HADITHS } from "@/lib/islamic-data";

interface NawawiHadith {
  number: number;
  text: string;
}

interface AsmaName {
  number: number;
  name: string;
  transliteration: string;
  meaning: string;
}

interface DuaCategory {
  category: string;
  items: Array<{ id: string; title: string; text: string }>;
}

export default function IslamicLibraryPage() {
  const [tab, setTab] = useState<"sahih" | "nawawi" | "asma" | "duas">("sahih");
  const [hadiths, setHadiths] = useState<NawawiHadith[]>([]);
  const [names, setNames] = useState<AsmaName[]>([]);
  const [duas, setDuas] = useState<DuaCategory[]>([]);
  const [search, setSearch] = useState("");
  const [readSet, setReadSet] = useState<number[]>([]);
  const [selectedName, setSelectedName] = useState<AsmaName | null>(null);

  useEffect(() => {
    const saved = localStorage.getItem("athar_nawawi_read");
    if (saved) {
      try {
        setReadSet(JSON.parse(saved) as number[]);
      } catch {
        // ignore
      }
    }

    Promise.all([
      fetch("/offline/libraries/nawawi40.json").then((r) => r.json()),
      fetch("/offline/libraries/asma-allah.json").then((r) => r.json()),
      fetch("/offline/libraries/duas.json").then((r) => r.json()),
    ])
      .then(([nData, aData, dData]) => {
        setHadiths(nData as NawawiHadith[]);
        setNames(aData as AsmaName[]);
        setDuas(dData as DuaCategory[]);
      })
      .catch(() => toast.error("تعذر تحميل المكتبة الإسلامية."));
  }, []);

  const toggleHadithRead = (num: number) => {
    const next = readSet.includes(num)
      ? readSet.filter((x) => x !== num)
      : [...readSet, num];
    setReadSet(next);
    localStorage.setItem("athar_nawawi_read", JSON.stringify(next));
  };

  const filteredHadiths = useMemo(() => {
    const q = search.trim();
    if (!q) return hadiths;
    return hadiths.filter((h) => h.text.includes(q) || String(h.number) === q);
  }, [hadiths, search]);

  const copyText = async (text: string) => {
    try {
      await navigator.clipboard.writeText(text);
      toast.success("تم النسخ بنجاح.");
    } catch {
      toast.error("تعذر النسخ.");
    }
  };

  const shareText = async (text: string) => {
    if (navigator.share) {
      await navigator.share({ text: `${text}\n— عبر تطبيق أثر الخير` }).catch(() => undefined);
    } else {
      await copyText(text);
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl sm:text-3xl font-extrabold text-[#0B3B2E] dark:text-[#10B981]">
          المكتبة الإسلامية (أوفلاين 100%)
        </h1>
        <p className="text-sm text-stone-600 dark:text-stone-300 mt-1">
          الأربعون النووية، أسماء الله الحسنى الـ 99، وجوامع الدعاء — متاحة دائماً بدون إنترنت
        </p>
      </div>

      <div className="flex flex-wrap gap-2">
        {[
          { id: "sahih", label: `الأحاديث الصحيحة (${SAHIH_HADITHS.length})` },
          { id: "nawawi", label: `الأربعون النووية (${readSet.length}/${hadiths.length || 42})` },
          { id: "asma", label: "أسماء الله الحسنى (99)" },
          { id: "duas", label: "جوامع الدعاء" },
        ].map((t) => (
          <button
            key={t.id}
            type="button"
            onClick={() => setTab(t.id as typeof tab)}
            className={`px-4 min-h-[44px] rounded-xl text-xs sm:text-sm font-bold cursor-pointer transition-colors ${
              tab === t.id
                ? "bg-[#0B3B2E] dark:bg-[#10B981] text-white dark:text-[#071310]"
                : "bg-white dark:bg-[#0F211C] border border-stone-200 dark:border-[#1E3A32] text-stone-700 dark:text-stone-200"
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>

      {tab === "sahih" && (
        <div className="space-y-3">
          {SAHIH_HADITHS.map((h) => (
            <div
              key={h.id}
              className="rounded-2xl bg-white dark:bg-[#0F211C] border border-stone-200 dark:border-[#1E3A32] p-5 space-y-3 shadow-sm"
            >
              <div className="flex items-center justify-between gap-2">
                <h2 className="text-sm font-extrabold text-[#0B4F3B] dark:text-[#10B981]">
                  {h.title}
                </h2>
                <span className="text-[11px] font-bold px-2.5 py-0.5 rounded-full bg-[#C5A059]/15 text-[#B8860B] dark:text-[#FDE68A]">
                  {h.citation}
                </span>
              </div>
              <p className="font-amiri text-xl leading-loose text-[#111827] dark:text-[#F9FAFB]">
                {h.text}
              </p>
              <div className="rounded-xl bg-[#FAF8F5] dark:bg-[#071310] border border-stone-200 dark:border-[#1E3A32] p-3 space-y-1.5 text-xs">
                <p>
                  <strong className="text-[#0B4F3B] dark:text-[#6EE7B7]">معاني المفردات: </strong>
                  <span className="text-stone-700 dark:text-stone-300">{h.vocabulary}</span>
                </p>
                <p>
                  <strong className="text-[#B8860B] dark:text-[#FDE68A]">معنى الحديث وما يُستفاد منه: </strong>
                  <span className="text-stone-700 dark:text-stone-300">{h.meaning}</span>
                </p>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* TAB 1: 40 NAWAWI */}
      {tab === "nawawi" && (
        <div className="space-y-4">
          <div className="relative">
            <Search className="w-4 h-4 text-stone-400 absolute right-3.5 top-3.5" strokeWidth={1.5} />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="ابحث في متن الأحاديث النووية أو رقم الحديث..."
              className="w-full rounded-2xl border border-stone-200 dark:border-[#1E3A32] bg-white dark:bg-[#0F211C] pr-10 pl-4 py-3 text-sm"
            />
          </div>

          <div className="space-y-3">
            {filteredHadiths.map((h) => {
              const isRead = readSet.includes(h.number);
              return (
                <div
                  key={h.number}
                  className={`rounded-2xl border p-5 space-y-3 transition-colors ${
                    isRead
                      ? "bg-[#0B3B2E]/5 dark:bg-[#10B981]/10 border-[#0B3B2E]/30 dark:border-[#10B981]/40"
                      : "bg-white dark:bg-[#0F211C] border-stone-200 dark:border-[#1E3A32]"
                  }`}
                >
                  <div className="flex items-center justify-between">
                    <span className="inline-flex items-center gap-1.5 text-xs font-bold text-[#0B3B2E] dark:text-[#10B981]">
                      <BookMarked className="w-4 h-4 text-[#C5A059]" strokeWidth={1.5} />
                      <span>الحديث رقم {h.number}</span>
                    </span>
                    <button
                      type="button"
                      onClick={() => toggleHadithRead(h.number)}
                      className={`inline-flex items-center gap-1 text-xs font-bold px-3 py-1 rounded-full cursor-pointer ${
                        isRead
                          ? "bg-[#0B3B2E] dark:bg-[#10B981] text-white dark:text-[#071310]"
                          : "bg-[#FAF8F5] dark:bg-[#071310] border border-stone-200 dark:border-[#1E3A32]"
                      }`}
                    >
                      <CheckCircle2 className="w-3.5 h-3.5" strokeWidth={1.5} />
                      <span>{isRead ? "تمت القراءة" : "تحديد كمقروء"}</span>
                    </button>
                  </div>

                  <p className="font-amiri text-lg sm:text-xl leading-loose">{h.text}</p>

                  <div className="flex items-center gap-2 pt-1">
                    <button
                      type="button"
                      onClick={() => copyText(h.text)}
                      className="inline-flex items-center gap-1 text-xs font-semibold px-3 py-1.5 rounded-lg border border-stone-200 dark:border-[#1E3A32] cursor-pointer"
                    >
                      <Copy className="w-3.5 h-3.5" />
                      <span>نسخ</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => shareText(h.text)}
                      className="inline-flex items-center gap-1 text-xs font-semibold px-3 py-1.5 rounded-lg border border-stone-200 dark:border-[#1E3A32] cursor-pointer"
                    >
                      <Share2 className="w-3.5 h-3.5" />
                      <span>مشاركة</span>
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* TAB 2: 99 NAMES OF ALLAH */}
      {tab === "asma" && (
        <div className="space-y-4">
          {selectedName && (
            <div className="rounded-2xl bg-[#0B3B2E] text-white p-5 flex items-center justify-between gap-4">
              <div>
                <p className="font-amiri text-3xl font-bold text-[#E2C275]">
                  {selectedName.name}
                </p>
                <p className="text-xs text-stone-200 mt-1">
                  {selectedName.transliteration} — {selectedName.meaning}
                </p>
              </div>
              <Sparkles className="w-7 h-7 text-[#E2C275] shrink-0" strokeWidth={1.5} />
            </div>
          )}

          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-3">
            {names.map((item) => (
              <button
                key={item.number}
                type="button"
                onClick={() => setSelectedName(item)}
                className={`rounded-2xl border p-4 text-center transition-colors cursor-pointer ${
                  selectedName?.number === item.number
                    ? "bg-[#0B3B2E] text-white border-[#0B3B2E]"
                    : "bg-white dark:bg-[#0F211C] border-stone-200 dark:border-[#1E3A32] hover:border-[#C5A059]"
                }`}
              >
                <span className="block text-[10px] font-bold opacity-60">{item.number}</span>
                <span className="block font-amiri text-2xl font-bold my-1">{item.name}</span>
                <span className="block text-[11px] opacity-75 truncate">{item.meaning}</span>
              </button>
            ))}
          </div>
        </div>
      )}

      {/* TAB 3: DUAS */}
      {tab === "duas" && (
        <div className="space-y-6">
          {duas.map((cat) => (
            <div key={cat.category} className="space-y-3">
              <h2 className="text-lg font-bold text-[#0B3B2E] dark:text-[#10B981]">
                {cat.category}
              </h2>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                {cat.items.map((d) => (
                  <div
                    key={d.id}
                    className="rounded-2xl bg-white dark:bg-[#0F211C] border border-stone-200 dark:border-[#1E3A32] p-5 flex flex-col justify-between gap-3"
                  >
                    <div>
                      <p className="text-xs font-bold text-[#C5A059] dark:text-[#E2C275]">
                        {d.title}
                      </p>
                      <p className="font-amiri text-xl leading-loose mt-1.5">{d.text}</p>
                    </div>
                    <div className="flex items-center gap-2 pt-2 border-t border-stone-100 dark:border-[#1E3A32]">
                      <button
                        type="button"
                        onClick={() => copyText(d.text)}
                        className="inline-flex items-center gap-1 text-xs font-semibold px-3 py-1.5 rounded-lg border border-stone-200 dark:border-[#1E3A32] cursor-pointer"
                      >
                        <Copy className="w-3.5 h-3.5" />
                        <span>نسخ</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => shareText(d.text)}
                        className="inline-flex items-center gap-1 text-xs font-semibold px-3 py-1.5 rounded-lg border border-stone-200 dark:border-[#1E3A32] cursor-pointer"
                      >
                        <Share2 className="w-3.5 h-3.5" />
                        <span>مشاركة</span>
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
