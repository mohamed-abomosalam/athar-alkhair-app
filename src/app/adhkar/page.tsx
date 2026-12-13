"use client";

import { useState } from "react";
import { motion } from "framer-motion";
import { RotateCcw, Sparkles, CheckCircle2 } from "lucide-react";
import { toast } from "sonner";
import {
  ADHKAR_CATEGORIES,
  ADHKAR_DATA,
  type AdhkarCategory,
} from "@/lib/islamic-data";

export default function AdhkarPage() {
  const [category, setCategory] = useState<AdhkarCategory>("morning");
  const [counts, setCounts] = useState<Record<string, number>>({});
  const [tasbihCount, setTasbihCount] = useState<number>(0);

  const items = ADHKAR_DATA[category];

  const handleTapDhikr = (id: string, target: number) => {
    const current = counts[id] ?? 0;
    if (current >= target) return;
    const next = current + 1;
    setCounts((prev) => ({ ...prev, [id]: next }));
    if (next === target) {
      toast.success("أتممت هذا الذكر — تقبل الله منك");
    }
  };

  const resetCategory = () => {
    const updated = { ...counts };
    for (const item of items) {
      delete updated[item.id];
    }
    setCounts(updated);
  };

  return (
    <div className="space-y-8">
      <div>
        <h1 className="text-2xl sm:text-3xl font-extrabold text-[#0F4C3A]">
          الأذكار والمسبحة الإلكترونية
        </h1>
        <p className="text-sm text-stone-600 mt-1">
          حصن المسلم اليومي مع عداد تسبيح هادئ ومريح
        </p>
      </div>

      {/* Category Tabs */}
      <div className="flex flex-wrap gap-2">
        {ADHKAR_CATEGORIES.map((cat) => (
          <button
            key={cat.id}
            onClick={() => setCategory(cat.id)}
            className={`px-4 py-2 rounded-xl text-xs sm:text-sm font-bold transition-colors cursor-pointer ${
              category === cat.id
                ? "bg-[#0F4C3A] text-white"
                : "bg-white border border-stone-200 text-stone-700 hover:bg-stone-100"
            }`}
          >
            {cat.label}
          </button>
        ))}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Adhkar Cards */}
        <div className="lg:col-span-2 space-y-4">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-stone-500">
              اضغط على بطاقة الذكر لاحتساب التكرار
            </span>
            <button
              onClick={resetCategory}
              className="inline-flex items-center gap-1 text-xs font-semibold text-stone-600 hover:text-[#0F4C3A] cursor-pointer"
            >
              <RotateCcw className="w-3.5 h-3.5" strokeWidth={1.5} />
              <span>إعادة تعيين</span>
            </button>
          </div>

          {items.map((item) => {
            const current = counts[item.id] ?? 0;
            const done = current >= item.target;

            return (
              <motion.button
                key={item.id}
                type="button"
                whileTap={{ scale: 0.99 }}
                onClick={() => handleTapDhikr(item.id, item.target)}
                className={`w-full text-right rounded-2xl border p-5 transition-colors cursor-pointer ${
                  done
                    ? "bg-[#0F4C3A]/10 border-[#0F4C3A]/40"
                    : "bg-white border-stone-200 hover:border-[#0F4C3A]/30"
                }`}
              >
                <p className="font-amiri text-xl sm:text-2xl leading-loose text-stone-900">
                  {item.text}
                </p>
                {item.virtue && (
                  <p className="text-xs text-[#0F4C3A] mt-2">{item.virtue}</p>
                )}

                <div className="mt-4 flex items-center justify-between">
                  <span className="text-xs text-stone-500">
                    التكرار المطلوب: {item.target}
                  </span>
                  <span
                    className={`inline-flex items-center gap-1.5 text-xs font-bold px-3 py-1 rounded-full ${
                      done
                        ? "bg-[#0F4C3A] text-white"
                        : "bg-[#FAF8F5] border border-stone-200 text-stone-800"
                    }`}
                  >
                    {done && <CheckCircle2 className="w-3.5 h-3.5" strokeWidth={1.5} />}
                    <span>
                      {current} / {item.target}
                    </span>
                  </span>
                </div>
              </motion.button>
            );
          })}
        </div>

        {/* Interactive Tasbih Counter */}
        <div className="rounded-2xl bg-white border border-stone-200 p-6 h-fit sticky top-20 flex flex-col items-center text-center gap-5">
          <div className="flex items-center gap-2 text-[#0F4C3A] font-bold">
            <Sparkles className="w-5 h-5 text-[#C5A059]" strokeWidth={1.5} />
            <h2>المسبحة التفاعلية</h2>
          </div>

          <motion.button
            type="button"
            whileTap={{ scale: 0.93 }}
            onClick={() => setTasbihCount((c) => c + 1)}
            className="w-44 h-44 rounded-full bg-[#0F4C3A] hover:bg-[#0B3A2C] text-white shadow-lg border-4 border-[#C5A059]/60 flex flex-col items-center justify-center gap-1 cursor-pointer select-none"
          >
            <span className="text-4xl font-extrabold font-mono">{tasbihCount}</span>
            <span className="text-xs text-[#C5A059]">اضغط للتسبيح</span>
          </motion.button>

          <button
            type="button"
            onClick={() => setTasbihCount(0)}
            className="inline-flex items-center gap-1.5 text-xs font-semibold text-stone-600 hover:text-[#B91C1C] cursor-pointer"
          >
            <RotateCcw className="w-3.5 h-3.5" strokeWidth={1.5} />
            <span>تصفير العداد</span>
          </button>
        </div>
      </div>
    </div>
  );
}
