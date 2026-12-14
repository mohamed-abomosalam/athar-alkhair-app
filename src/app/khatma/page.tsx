"use client";

import { Suspense, useEffect, useState } from "react";
import { useSearchParams } from "next/navigation";
import Link from "next/link";
import {
  Users,
  Plus,
  Copy,
  CheckCircle2,
  BookOpen,
  Sparkles,
  X,
} from "lucide-react";
import { toast } from "sonner";
import { getSupabaseClient } from "@/lib/supabase";

interface JuzItem {
  juz_number: number;
  status: "available" | "reserved" | "completed";
  reader_name: string;
}

interface RoomMeta {
  id?: string;
  room_code: string;
  title: string;
  intention: string;
  creator_name: string;
}

const JUZ_START_PAGES: Record<number, number> = {
  1: 1, 2: 22, 3: 42, 4: 62, 5: 82, 6: 102, 7: 121, 8: 142, 9: 162, 10: 182,
  11: 201, 12: 222, 13: 242, 14: 262, 15: 282, 16: 302, 17: 322, 18: 342, 19: 362, 20: 382,
  21: 402, 22: 422, 23: 442, 24: 462, 25: 482, 26: 502, 27: 522, 28: 542, 29: 562, 30: 582,
};

function defaultJuzList(): JuzItem[] {
  return Array.from({ length: 30 }, (_, i) => ({
    juz_number: i + 1,
    status: "available",
    reader_name: "",
  }));
}

function KhatmaContent() {
  const searchParams = useSearchParams();
  const roomParam = searchParams.get("room");

  const [room, setRoom] = useState<RoomMeta>({
    room_code: roomParam || "FAMILY-01",
    title: "ختمة أثر الخير المشتركة",
    intention: "صدقة جارية وشفاء للمرضى",
    creator_name: "أثر الخير",
  });
  const [juzList, setJuzList] = useState<JuzItem[]>(defaultJuzList);
  const [readerName, setReaderName] = useState("");
  const [showCreate, setShowCreate] = useState(false);
  const [newTitle, setNewTitle] = useState("");
  const [newIntention, setNewIntention] = useState("");
  const [duaModalOpen, setDuaModalOpen] = useState(false);

  useEffect(() => {
    const code = roomParam || "FAMILY-01";
    const supabase = getSupabaseClient();

    if (!supabase) {
      const local = localStorage.getItem(`athar_khatma_room_${code}`);
      if (local) {
        try {
          const parsed = JSON.parse(local) as { room: RoomMeta; juzList: JuzItem[] };
          setRoom(parsed.room);
          setJuzList(parsed.juzList);
        } catch {
          // ignore
        }
      }
      return;
    }

    let channel: ReturnType<typeof supabase.channel> | null = null;

    const loadRoom = async () => {
      const { data: roomData } = await supabase
        .from("khatma_rooms")
        .select("*")
        .eq("room_code", code)
        .maybeSingle();

      if (roomData) {
        setRoom(roomData as RoomMeta);
        const { data: parts } = await supabase
          .from("khatma_juz")
          .select("juz_number, status, reader_name")
          .eq("room_id", roomData.id)
          .order("juz_number", { ascending: true });

        if (parts && parts.length > 0) {
          setJuzList(parts as JuzItem[]);
        }

        channel = supabase
          .channel(`khatma-${roomData.id}`)
          .on(
            "postgres_changes",
            {
              event: "*",
              schema: "public",
              table: "khatma_juz",
              filter: `room_id=eq.${roomData.id}`,
            },
            (payload) => {
              const updated = payload.new as JuzItem;
              setJuzList((prev) =>
                prev.map((j) =>
                  j.juz_number === updated.juz_number ? updated : j
                )
              );
            }
          )
          .subscribe();
      }
    };

    loadRoom();
    return () => {
      if (channel) supabase.removeChannel(channel);
    };
  }, [roomParam]);

  const completedCount = juzList.filter((j) => j.status === "completed").length;

  useEffect(() => {
    if (completedCount === 30) {
      setDuaModalOpen(true);
    }
  }, [completedCount]);

  const handleCreateRoom = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newTitle.trim()) return;
    const code = `KH-${Math.random().toString(36).slice(2, 7).toUpperCase()}`;
    const createdMeta: RoomMeta = {
      room_code: code,
      title: newTitle.trim(),
      intention: newIntention.trim() || "ختمة مباركة لوجه الله",
      creator_name: readerName.trim() || "فاعل خير",
    };

    const freshJuz = defaultJuzList();
    const supabase = getSupabaseClient();
    if (supabase) {
      const { data: insertedRoom } = await supabase
        .from("khatma_rooms")
        .insert(createdMeta)
        .select()
        .single();

      if (insertedRoom) {
        createdMeta.id = insertedRoom.id;
        await supabase.from("khatma_juz").insert(
          freshJuz.map((j) => ({
            room_id: insertedRoom.id,
            juz_number: j.juz_number,
            status: "available",
          }))
        );
      }
    }

    localStorage.setItem(
      `athar_khatma_room_${code}`,
      JSON.stringify({ room: createdMeta, juzList: freshJuz })
    );
    setRoom(createdMeta);
    setJuzList(freshJuz);
    setShowCreate(false);
    toast.success(`تم إنشاء غرفة الختمة (${code})`);
  };

  const updateJuzStatus = async (
    juzNumber: number,
    nextStatus: "reserved" | "completed"
  ) => {
    const name = readerName.trim() || "فاعل خير";
    const nextList = juzList.map((j) =>
      j.juz_number === juzNumber ? { ...j, status: nextStatus, reader_name: name } : j
    );
    setJuzList(nextList);
    localStorage.setItem(
      `athar_khatma_room_${room.room_code}`,
      JSON.stringify({ room, juzList: nextList })
    );

    const supabase = getSupabaseClient();
    if (supabase && room.id) {
      await supabase
        .from("khatma_juz")
        .update({
          status: nextStatus,
          reader_name: name,
          updated_at: new Date().toISOString(),
        })
        .eq("room_id", room.id)
        .eq("juz_number", juzNumber);
    }

    toast.success(
      nextStatus === "completed"
        ? `تم بفضل الله إتمام الجزء ${juzNumber}`
        : `تم حجز الجزء ${juzNumber} باسم ${name}`
    );
  };

  const roomShareUrl = `https://athar-alkhair-app.vercel.app/khatma?room=${room.room_code}`;

  return (
    <div className="space-y-5">
      <div className="flex items-center justify-between gap-2">
        <div>
          <h1 className="text-2xl font-extrabold text-[#0B4F3B] dark:text-[#10B981]">
            الختمة العائلية المشتركة
          </h1>
          <p className="text-xs text-stone-600 dark:text-stone-300">
            مزامنة لحظية بين الأهل والأصدقاء (30 جزءاً)
          </p>
        </div>
        <button
          type="button"
          onClick={() => setShowCreate((v) => !v)}
          className="inline-flex items-center gap-1 rounded-xl bg-[#0B4F3B] text-white text-xs font-bold px-3 min-h-[40px] cursor-pointer"
        >
          <Plus className="w-4 h-4" />
          <span>غرفة جديدة</span>
        </button>
      </div>

      {showCreate && (
        <form
          onSubmit={handleCreateRoom}
          className="rounded-2xl bg-white dark:bg-[#121E1A] border border-stone-200 dark:border-[#233830] p-4 space-y-3"
        >
          <input
            type="text"
            required
            value={newTitle}
            onChange={(e) => setNewTitle(e.target.value)}
            placeholder="عنوان الختمة (مثال: ختمة عائلة آل سلامة)"
            className="w-full rounded-xl border border-stone-200 dark:border-[#233830] bg-[#F8F7F4] dark:bg-[#090F0D] px-3 py-2 text-sm"
          />
          <input
            type="text"
            value={newIntention}
            onChange={(e) => setNewIntention(e.target.value)}
            placeholder="النية (شفاء مريض / عن روح متوفى)"
            className="w-full rounded-xl border border-stone-200 dark:border-[#233830] bg-[#F8F7F4] dark:bg-[#090F0D] px-3 py-2 text-sm"
          />
          <button
            type="submit"
            className="w-full rounded-xl bg-[#0B4F3B] text-white text-sm font-bold min-h-[44px] cursor-pointer"
          >
            إنشاء الغرفة
          </button>
        </form>
      )}

      {/* Room Summary & Name */}
      <div className="rounded-2xl bg-white dark:bg-[#121E1A] border border-stone-200 dark:border-[#233830] p-4 space-y-3">
        <div className="flex items-start justify-between gap-2">
          <div>
            <h2 className="font-bold text-base text-[#0B4F3B] dark:text-[#10B981]">
              {room.title}
            </h2>
            <p className="text-xs opacity-75">{room.intention}</p>
          </div>
          <span className="text-xs font-bold px-2.5 py-1 rounded-full bg-[#B8860B]/15 text-[#B8860B] dark:text-[#FDE68A]">
            {completedCount} / 30
          </span>
        </div>

        <input
          type="text"
          value={readerName}
          onChange={(e) => setReaderName(e.target.value)}
          placeholder="اكتب اسمك قبل حجز أو قراءة أي جزء"
          className="w-full rounded-xl border border-stone-200 dark:border-[#233830] bg-[#F8F7F4] dark:bg-[#090F0D] px-3 py-2 text-sm"
        />

        <div className="flex gap-2">
          <button
            type="button"
            onClick={() => {
              navigator.clipboard.writeText(roomShareUrl).catch(() => undefined);
              toast.success("تم نسخ رابط غرفة الختمة!");
            }}
            className="flex-1 inline-flex items-center justify-center gap-1.5 rounded-xl border border-stone-300 dark:border-[#233830] min-h-[40px] text-xs font-bold cursor-pointer"
          >
            <Copy className="w-3.5 h-3.5" />
            <span>نسخ رابط الدعوة</span>
          </button>
          <a
            href={`https://wa.me/?text=${encodeURIComponent(
              `شارك معنا في ${room.title} (${room.intention}):\n${roomShareUrl}`
            )}`}
            target="_blank"
            rel="noopener noreferrer"
            className="flex-1 inline-flex items-center justify-center gap-1.5 rounded-xl bg-[#0B4F3B] text-white min-h-[40px] text-xs font-bold"
          >
            <Users className="w-3.5 h-3.5" />
            <span>مشاركة واتساب</span>
          </a>
        </div>
      </div>

      {/* 30 Juz Grid */}
      <div className="grid grid-cols-2 gap-2.5">
        {juzList.map((j) => {
          const isCompleted = j.status === "completed";
          const isReserved = j.status === "reserved";
          const startPage = JUZ_START_PAGES[j.juz_number] ?? 1;

          return (
            <div
              key={j.juz_number}
              className={`rounded-2xl border p-3.5 space-y-2 ${
                isCompleted
                  ? "bg-[#B8860B]/15 border-[#B8860B]"
                  : isReserved
                  ? "bg-amber-50 dark:bg-amber-950/30 border-amber-400"
                  : "bg-white dark:bg-[#121E1A] border-stone-200 dark:border-[#233830]"
              }`}
            >
              <div className="flex items-center justify-between">
                <span className="font-bold text-sm">الجزء {j.juz_number}</span>
                {isCompleted && <CheckCircle2 className="w-4 h-4 text-[#B8860B]" />}
              </div>

              {j.reader_name && (
                <p className="text-[11px] opacity-80 truncate">
                  {isCompleted ? `أتمّه: ${j.reader_name}` : `قيد القراءة: ${j.reader_name}`}
                </p>
              )}

              {!isCompleted && (
                <div className="space-y-1.5">
                  {!isReserved && (
                    <button
                      type="button"
                      onClick={() => updateJuzStatus(j.juz_number, "reserved")}
                      className="w-full rounded-lg border border-stone-300 dark:border-[#233830] text-[11px] font-bold py-1.5 cursor-pointer"
                    >
                      احجز هذا الجزء
                    </button>
                  )}

                  <Link
                    href={`/quran?page=${startPage}&khatmaRoom=${room.room_code}&juz=${j.juz_number}`}
                    className="w-full inline-flex items-center justify-center gap-1 rounded-lg bg-[#0B4F3B] text-white text-[11px] font-bold py-1.5"
                  >
                    <BookOpen className="w-3 h-3" />
                    <span>اقرأ الجزء الآن</span>
                  </Link>

                  <button
                    type="button"
                    onClick={() => updateJuzStatus(j.juz_number, "completed")}
                    className="w-full rounded-lg bg-[#B8860B] text-white text-[11px] font-bold py-1.5 cursor-pointer"
                  >
                    تم بفضل الله ✓
                  </button>
                </div>
              )}
            </div>
          );
        })}
      </div>

      {/* Khatma Completion Dua Modal */}
      {duaModalOpen && (
        <div className="fixed inset-0 z-[105] bg-black/60 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="relative w-full max-w-sm rounded-3xl bg-white dark:bg-[#121E1A] border border-[#B8860B] p-6 text-center space-y-4 shadow-2xl">
            <button
              type="button"
              onClick={() => setDuaModalOpen(false)}
              className="absolute top-4 left-4 p-1 rounded-lg cursor-pointer"
            >
              <X className="w-5 h-5" />
            </button>
            <Sparkles className="w-10 h-10 mx-auto text-[#B8860B]" />
            <h3 className="text-xl font-extrabold text-[#0B4F3B] dark:text-[#10B981]">
              مبارك إتمام الختمة!
            </h3>
            <p className="font-amiri text-lg leading-loose">
              اللهم ارحمنا بالقرآن واجعله لنا إماماً ونوراً وهدى ورحمة، اللهم ذكّرنا منه ما نسينا وعلّمنا منه ما جهلنا، وتقبل هذا العمل صدقة جارية خالصة لوجهك الكريم.
            </p>
          </div>
        </div>
      )}
    </div>
  );
}

export default function KhatmaPage() {
  return (
    <Suspense fallback={<div className="p-6 text-center text-sm">جاري التحميل...</div>}>
      <KhatmaContent />
    </Suspense>
  );
}
