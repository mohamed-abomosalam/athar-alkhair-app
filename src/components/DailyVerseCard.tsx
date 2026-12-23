"use client";

import { useMemo, useRef } from "react";
import { Capacitor } from "@capacitor/core";
import { BookOpen, Share2 } from "lucide-react";
import { toast } from "sonner";
import { SADAQAH_DEDICATION_TEXT } from "@/lib/islamic-data";

const DAILY_VERSES = [
  {
    surah: "سورة البقرة — آية 152",
    ayah: "فَاذْكُرُونِي أَذْكُرْكُمْ وَاشْكُرُوا لِي وَلَا تَكْفُرُونِ",
    tafseer: "اذكروني بالطاعة والثناء أذكركم بالرحمة والمغفرة، واشكروا نعمي عليكم.",
  },
  {
    surah: "سورة الشرح — آية 5-6",
    ayah: "فَإِنَّ مَعَ الْعُسْرِ يُسْرًا ۝ إِنَّ مَعَ الْعُسْرِ يُسْرًا",
    tafseer: "مع الضيق والشدة يأتي الفرج واليسر القريب من الله عز وجل.",
  },
  {
    surah: "سورة الرعد — آية 28",
    ayah: "أَلَا بِذِكْرِ اللَّهِ تَطْمَئِنُّ الْقُلُوبُ",
    tafseer: "بذكر الله وطاعته تسكن القلوب وتطمئن ويزول قلقها.",
  },
  {
    surah: "سورة المائدة — آية 32",
    ayah: "وَمَنْ أَحْيَاهَا فَكَأَنَّمَا أَحْيَا النَّاسَ جَمِيعًا",
    tafseer: "من كان سبباً في إنقاذ نفس واحدة فكأنما أنقذ البشرية كلها لعِظم الأجر.",
  },
  {
    surah: "سورة الزمر — آية 53",
    ayah: "لَا تَقْنَطُوا مِن رَّحْمَةِ اللَّهِ ۚ إِنَّ اللَّهَ يَغْفِرُ الذُّنُوبَ جَمِيعًا",
    tafseer: "لا تيأسوا من رحمة الله مهما عظمت الذنوب، فإن الله يغفر لمن تاب.",
  },
];

export function DailyVerseCard() {
  const canvasRef = useRef<HTMLCanvasElement>(null);

  const verse = useMemo(() => {
    const dayOfYear = Math.floor(Date.now() / (1000 * 60 * 60 * 24));
    return DAILY_VERSES[dayOfYear % DAILY_VERSES.length];
  }, []);

  const handleShareCard = async () => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    canvas.width = 1080;
    canvas.height = 1080;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    ctx.fillStyle = "#0F5132";
    ctx.fillRect(0, 0, 1080, 1080);

    ctx.strokeStyle = "#C8A951";
    ctx.lineWidth = 10;
    ctx.strokeRect(44, 44, 992, 992);

    ctx.fillStyle = "#C8A951";
    ctx.font = "bold 36px sans-serif";
    ctx.textAlign = "center";
    ctx.fillText("بطاقة آية وتفسير اليوم — أثر الخير", 540, 160);

    ctx.fillStyle = "#FFFFFF";
    ctx.font = "bold 46px serif";
    ctx.fillText(verse.ayah, 540, 410);

    ctx.fillStyle = "#E5E7EB";
    ctx.font = "30px sans-serif";
    ctx.fillText(verse.surah, 540, 520);

    ctx.fillStyle = "#FDE68A";
    ctx.font = "28px sans-serif";
    ctx.fillText(verse.tafseer, 540, 650);

    ctx.fillStyle = "#C8A951";
    ctx.font = "24px sans-serif";
    ctx.fillText(SADAQAH_DEDICATION_TEXT, 540, 930);

    const dataUrl = canvas.toDataURL("image/png");
    const shareText = `${verse.ayah}\n(${verse.surah})\nالتفسير الميسر: ${verse.tafseer}\n\n${SADAQAH_DEDICATION_TEXT}`;

    if (Capacitor.isNativePlatform()) {
      try {
        const { Filesystem, Directory } = await import("@capacitor/filesystem");
        const { Share } = await import("@capacitor/share");
        const saved = await Filesystem.writeFile({
          path: `athar-daily-verse-${Date.now()}.png`,
          data: dataUrl.split(",")[1],
          directory: Directory.Cache,
        });
        await Share.share({
          title: "آية وتفسير اليوم — أثر الخير",
          text: shareText,
          url: saved.uri,
        });
        return;
      } catch {
        // fallback below
      }
    }

    if (navigator.share) {
      await navigator.share({ title: "آية وتفسير اليوم", text: shareText }).catch(() => undefined);
    } else {
      const a = document.createElement("a");
      a.download = "athar-daily-verse.png";
      a.href = dataUrl;
      a.click();
      toast.success("تم تحميل البطاقة الدعوية!");
    }
  };

  return (
    <section className="rounded-3xl bg-[#0F5132] text-white border border-[#C8A951]/60 p-5 space-y-3 shadow-sm">
      <div className="flex items-center justify-between text-xs text-[#C8A951] font-bold">
        <span className="inline-flex items-center gap-1.5">
          <BookOpen className="w-4 h-4" strokeWidth={1.5} />
          <span>بطاقة آية وتفسير اليوم</span>
        </span>
        <span>{verse.surah}</span>
      </div>

      <p className="font-amiri text-xl sm:text-2xl leading-loose text-center py-1">
        ﴿ {verse.ayah} ﴾
      </p>

      <p className="text-xs sm:text-sm text-stone-100 bg-white/10 rounded-xl p-3 leading-relaxed">
        <strong>التفسير الميسر:</strong> {verse.tafseer}
      </p>

      <button
        type="button"
        onClick={handleShareCard}
        className="w-full inline-flex items-center justify-center gap-2 rounded-xl bg-[#C8A951] hover:opacity-90 text-[#111827] text-xs sm:text-sm font-bold min-h-[44px] cursor-pointer"
      >
        <Share2 className="w-4 h-4" strokeWidth={1.5} />
        <span>مشاركة كبطاقة دعوية</span>
      </button>

      <canvas ref={canvasRef} className="hidden" />
    </section>
  );
}
