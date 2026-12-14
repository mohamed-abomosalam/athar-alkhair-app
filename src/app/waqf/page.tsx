"use client";

import { Suspense, useEffect, useRef, useState } from "react";
import { useSearchParams } from "next/navigation";
import Link from "next/link";
import { Capacitor } from "@capacitor/core";
import {
  GitFork,
  Heart,
  Share2,
  BookOpen,
  Droplet,
  Sparkles,
  Copy,
  Download,
  Plus,
} from "lucide-react";
import { toast } from "sonner";
import { getSupabaseClient } from "@/lib/supabase";

interface WaqfPageData {
  code: string;
  parent_code?: string | null;
  title: string;
  honoree_name: string;
  dedication_type: "deceased" | "self" | "parents" | "general";
  dua_message: string;
  dhikr_count: number;
  khatma_juz_count: number;
  blood_actions_count: number;
  direct_referrals: number;
  tree_total_impact: number;
}

const DEFAULT_WAQF: WaqfPageData = {
  code: "SALAMA-HANAN",
  title: "وقف أثر الخير",
  honoree_name: "أبي سلامة عبدالمهدي وأختي حنان سلامة",
  dedication_type: "deceased",
  dua_message: "اللهم اغفر لهما وارحمهما واجعل هذا العمل نوراً وصدقة جارية لهما في عليين.",
  dhikr_count: 1420,
  khatma_juz_count: 68,
  blood_actions_count: 24,
  direct_referrals: 19,
  tree_total_impact: 1531,
};

function generateWaqfCode(): string {
  return `WQ-${Math.random().toString(36).slice(2, 7).toUpperCase()}`;
}

function WaqfContent() {
  const searchParams = useSearchParams();
  const codeParam = searchParams.get("code");

  const [waqf, setWaqf] = useState<WaqfPageData>(DEFAULT_WAQF);
  const [creating, setCreating] = useState(false);

  // Create form
  const [honoreeName, setHonoreeName] = useState("");
  const [dedicationType, setDedicationType] =
    useState<WaqfPageData["dedication_type"]>("deceased");
  const [duaMessage, setDuaMessage] = useState(
    "اللهم تقبل هذا العمل صدقة جارية وبارك في أثره."
  );

  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const targetCode = codeParam || "SALAMA-HANAN";
    const loadWaqf = async () => {
      const supabase = getSupabaseClient();
      if (!supabase) {
        const localRaw = localStorage.getItem(`athar_waqf_${targetCode}`);
        if (localRaw) {
          try {
            setWaqf(JSON.parse(localRaw) as WaqfPageData);
          } catch {
            // ignore
          }
        }
        return;
      }

      const { data } = await supabase
        .from("waqf_pages")
        .select("*")
        .eq("code", targetCode)
        .maybeSingle();

      if (data) {
        setWaqf(data as WaqfPageData);
      }
    };
    loadWaqf();
  }, [codeParam]);

  const handleSparkDeed = async (type: "dhikr" | "khatma" | "blood", label: string) => {
    const updated: WaqfPageData = {
      ...waqf,
      dhikr_count: waqf.dhikr_count + (type === "dhikr" ? 1 : 0),
      khatma_juz_count: waqf.khatma_juz_count + (type === "khatma" ? 1 : 0),
      blood_actions_count: waqf.blood_actions_count + (type === "blood" ? 1 : 0),
      tree_total_impact: waqf.tree_total_impact + 1,
    };
    setWaqf(updated);
    localStorage.setItem(`athar_waqf_${waqf.code}`, JSON.stringify(updated));
    toast.success(`تقبل الله! تم احتساب (${label}) في شجرة الأثر`);

    const supabase = getSupabaseClient();
    if (supabase) {
      await supabase.rpc("increment_waqf_impact", {
        p_code: waqf.code,
        p_type: type,
        p_amount: 1,
      });
    }
  };

  const handleCreateWaqf = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!honoreeName.trim()) {
      toast.error("يرجى كتابة اسم المُهدى إليه.");
      return;
    }

    const newCode = generateWaqfCode();
    const newWaqf: WaqfPageData = {
      code: newCode,
      parent_code: waqf.code,
      title: `صدقة جارية عن ${honoreeName.trim()}`,
      honoree_name: honoreeName.trim(),
      dedication_type: dedicationType,
      dua_message: duaMessage.trim(),
      dhikr_count: 0,
      khatma_juz_count: 0,
      blood_actions_count: 0,
      direct_referrals: 0,
      tree_total_impact: 0,
    };

    const supabase = getSupabaseClient();
    if (supabase) {
      const { error } = await supabase.from("waqf_pages").insert({
        code: newWaqf.code,
        parent_code: newWaqf.parent_code,
        title: newWaqf.title,
        honoree_name: newWaqf.honoree_name,
        dedication_type: newWaqf.dedication_type,
        dua_message: newWaqf.dua_message,
      });
      if (!error && newWaqf.parent_code) {
        await supabase.rpc("increment_waqf_impact", {
          p_code: newWaqf.parent_code,
          p_type: "referral",
          p_amount: 1,
        });
      }
    }

    localStorage.setItem(`athar_waqf_${newWaqf.code}`, JSON.stringify(newWaqf));
    setWaqf(newWaqf);
    setCreating(false);
    setHonoreeName("");
    toast.success(`تم إنشاء صفحتك الوقفية (${newCode}) بنجاح!`);
  };

  const shareUrl = `https://athar-alkhair-app.vercel.app/waqf?code=${waqf.code}`;

  const handleDownloadCard = async () => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    canvas.width = 1080;
    canvas.height = 1080;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    ctx.fillStyle = "#0B4F3B";
    ctx.fillRect(0, 0, 1080, 1080);

    ctx.strokeStyle = "#FDE68A";
    ctx.lineWidth = 10;
    ctx.strokeRect(44, 44, 992, 992);

    ctx.fillStyle = "#FDE68A";
    ctx.font = "bold 40px sans-serif";
    ctx.textAlign = "center";
    ctx.fillText("أثر الخير — الوقف الرقمي", 540, 170);

    ctx.fillStyle = "#FFFFFF";
    ctx.font = "bold 54px sans-serif";
    ctx.fillText(waqf.title, 540, 380);

    ctx.fillStyle = "#6EE7B7";
    ctx.font = "34px sans-serif";
    ctx.fillText(`إجمالي الأثر في الشجرة: ${waqf.tree_total_impact} عمل صالح`, 540, 560);

    ctx.fillStyle = "#FDE68A";
    ctx.font = "28px sans-serif";
    ctx.fillText(`كود الوقف: ${waqf.code}`, 540, 910);

    const dataUrl = canvas.toDataURL("image/png");
    if (Capacitor.isNativePlatform()) {
      try {
        const { Filesystem, Directory } = await import("@capacitor/filesystem");
        const { Share } = await import("@capacitor/share");
        const saved = await Filesystem.writeFile({
          path: `athar-waqf-${waqf.code}.png`,
          data: dataUrl.split(",")[1],
          directory: Directory.Cache,
        });
        await Share.share({
          title: waqf.title,
          text: `${waqf.title}\nشارك في الصدقة الجارية:\n${shareUrl}`,
          url: saved.uri,
        });
        return;
      } catch {
        // fallback below
      }
    }

    const a = document.createElement("a");
    a.download = `athar-waqf-${waqf.code}.png`;
    a.href = dataUrl;
    a.click();
    toast.success("تم حفظ بطاقة الوقف الرقمي!");
  };

  return (
    <div className="space-y-5">
      <div className="flex items-center justify-between gap-2">
        <div>
          <h1 className="text-2xl font-extrabold text-[#0B4F3B] dark:text-[#10B981]">
            الوقف الرقمي وشجرة الأثر
          </h1>
          <p className="text-xs text-stone-600 dark:text-stone-300">
            الدال على الخير كفاعله — تتضاعف الحسنات عبر الأجيال
          </p>
        </div>
        <button
          type="button"
          onClick={() => setCreating((v) => !v)}
          className="inline-flex items-center gap-1 rounded-xl bg-[#0B4F3B] text-white text-xs font-bold px-3 min-h-[40px] cursor-pointer"
        >
          <Plus className="w-4 h-4" />
          <span>أنشئ وقفاً</span>
        </button>
      </div>

      {creating && (
        <form
          onSubmit={handleCreateWaqf}
          className="rounded-2xl bg-white dark:bg-[#121E1A] border border-stone-200 dark:border-[#233830] p-4 space-y-3"
        >
          <h2 className="font-bold text-sm">إنشاء صفحة وقف رقمي في 15 ثانية</h2>
          <input
            type="text"
            required
            value={honoreeName}
            onChange={(e) => setHonoreeName(e.target.value)}
            placeholder="اسم المُهدى إليه (مثال: أبي / أختي / عائلتي)"
            className="w-full rounded-xl border border-stone-200 dark:border-[#233830] bg-[#F8F7F4] dark:bg-[#090F0D] px-3 py-2 text-sm"
          />
          <select
            value={dedicationType}
            onChange={(e) =>
              setDedicationType(e.target.value as WaqfPageData["dedication_type"])
            }
            className="w-full rounded-xl border border-stone-200 dark:border-[#233830] bg-[#F8F7F4] dark:bg-[#090F0D] px-3 py-2 text-sm"
          >
            <option value="deceased">عن روح متوفى</option>
            <option value="parents">بر بالوالدين</option>
            <option value="self">صدقة عن النفس</option>
            <option value="general">صدقة عامة للمسلمين</option>
          </select>
          <textarea
            rows={2}
            value={duaMessage}
            onChange={(e) => setDuaMessage(e.target.value)}
            className="w-full rounded-xl border border-stone-200 dark:border-[#233830] bg-[#F8F7F4] dark:bg-[#090F0D] px-3 py-2 text-sm"
          />
          <button
            type="submit"
            className="w-full rounded-xl bg-[#0B4F3B] text-white text-sm font-bold min-h-[44px] cursor-pointer"
          >
            إصدار رابط الوقف الرقمي
          </button>
        </form>
      )}

      {/* Main Waqf Dedication Card */}
      <div className="rounded-3xl bg-[#0B4F3B] text-white p-6 space-y-4 shadow-md border border-[#B8860B]/50">
        <div className="flex items-center justify-between text-xs text-[#FDE68A]">
          <span className="font-bold">كود الوقف: {waqf.code}</span>
          <span>صدقة جارية</span>
        </div>

        <div className="text-center space-y-2 py-2">
          <h2 className="text-xl font-extrabold">{waqf.title}</h2>
          <p className="font-amiri text-lg text-[#FDE68A] leading-relaxed">
            {waqf.dua_message}
          </p>
        </div>

        {/* Quick Deed Spark Buttons */}
        <div className="grid grid-cols-3 gap-2">
          <button
            type="button"
            onClick={() => handleSparkDeed("dhikr", "تسبيحة واستغفار")}
            className="rounded-xl bg-white/10 hover:bg-white/20 p-2.5 text-center space-y-1 cursor-pointer"
          >
            <Sparkles className="w-4 h-4 mx-auto text-[#FDE68A]" />
            <span className="block text-[11px] font-bold">سبّح الآن</span>
          </button>

          <Link
            href="/quran"
            onClick={() => handleSparkDeed("khatma", "قراءة قرآن")}
            className="rounded-xl bg-white/10 hover:bg-white/20 p-2.5 text-center space-y-1"
          >
            <BookOpen className="w-4 h-4 mx-auto text-[#6EE7B7]" />
            <span className="block text-[11px] font-bold">اقرأ قرآن</span>
          </Link>

          <Link
            href="/blood"
            onClick={() => handleSparkDeed("blood", "مساهمة بنك الدم")}
            className="rounded-xl bg-white/10 hover:bg-white/20 p-2.5 text-center space-y-1"
          >
            <Droplet className="w-4 h-4 mx-auto text-red-300" />
            <span className="block text-[11px] font-bold">تبرع بالدم</span>
          </Link>
        </div>
      </div>

      {/* Live Impact Tree Visualization */}
      <div className="rounded-2xl bg-white dark:bg-[#121E1A] border border-stone-200 dark:border-[#233830] p-5 space-y-4">
        <div className="flex items-center gap-2 text-[#0B4F3B] dark:text-[#10B981] font-bold">
          <GitFork className="w-5 h-5 text-[#B8860B]" />
          <h2>شجرة الأثر الحي</h2>
        </div>

        <div className="rounded-2xl bg-[#F8F7F4] dark:bg-[#090F0D] border border-stone-200 dark:border-[#233830] p-4 text-center space-y-1">
          <span className="text-xs opacity-70">إجمالي الأعمال المتولدة عبر الشجرة</span>
          <p className="text-3xl font-extrabold text-[#0B4F3B] dark:text-[#10B981]">
            {waqf.tree_total_impact}
          </p>
        </div>

        <div className="grid grid-cols-2 gap-2.5 text-center text-xs">
          <div className="rounded-xl bg-[#F8F7F4] dark:bg-[#090F0D] p-3 border border-stone-200 dark:border-[#233830]">
            <strong className="block text-base">{waqf.dhikr_count}</strong>
            <span className="opacity-75">تسبيح واستغفار</span>
          </div>
          <div className="rounded-xl bg-[#F8F7F4] dark:bg-[#090F0D] p-3 border border-stone-200 dark:border-[#233830]">
            <strong className="block text-base">{waqf.khatma_juz_count}</strong>
            <span className="opacity-75">قراءة قرآن</span>
          </div>
          <div className="rounded-xl bg-[#F8F7F4] dark:bg-[#090F0D] p-3 border border-stone-200 dark:border-[#233830]">
            <strong className="block text-base">{waqf.blood_actions_count}</strong>
            <span className="opacity-75">مبادرات دم</span>
          </div>
          <div className="rounded-xl bg-[#F8F7F4] dark:bg-[#090F0D] p-3 border border-stone-200 dark:border-[#233830]">
            <strong className="block text-base">{waqf.direct_referrals}</strong>
            <span className="opacity-75">فروع متفرعة</span>
          </div>
        </div>

        <div className="flex gap-2">
          <button
            type="button"
            onClick={() => {
              navigator.clipboard.writeText(shareUrl).catch(() => undefined);
              toast.success("تم نسخ رابط الوقف الرقمي!");
            }}
            className="flex-1 inline-flex items-center justify-center gap-1.5 rounded-xl border border-stone-300 dark:border-[#233830] min-h-[44px] text-xs font-bold cursor-pointer"
          >
            <Copy className="w-4 h-4" />
            <span>نسخ الرابط</span>
          </button>
          <button
            type="button"
            onClick={handleDownloadCard}
            className="flex-1 inline-flex items-center justify-center gap-1.5 rounded-xl bg-[#B8860B] text-white min-h-[44px] text-xs font-bold cursor-pointer"
          >
            <Download className="w-4 h-4" />
            <span>حفظ / مشاركة البطاقة</span>
          </button>
        </div>
      </div>

      <canvas ref={canvasRef} className="hidden" />
    </div>
  );
}

export default function WaqfPage() {
  return (
    <Suspense fallback={<div className="p-6 text-center text-sm">جاري التحميل...</div>}>
      <WaqfContent />
    </Suspense>
  );
}
