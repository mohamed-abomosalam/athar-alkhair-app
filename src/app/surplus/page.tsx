"use client";

import { useEffect, useMemo, useState } from "react";
import {
  HeartHandshake,
  Plus,
  Phone,
  MessageCircle,
  AlertTriangle,
  CheckCircle2,
} from "lucide-react";
import { toast } from "sonner";
import { getSupabaseClient } from "@/lib/supabase";
import { toEgyptTelLink, toEgyptWhatsAppLink } from "@/lib/egypt-data";

type SurplusCategory = "medical_device" | "sealed_medicine" | "books" | "other";

interface SurplusItem {
  id: string;
  category: SurplusCategory;
  title: string;
  description: string;
  city: string;
  contact_phone: string;
  status: "available" | "claimed";
}

const CATEGORY_LABELS: Record<SurplusCategory, string> = {
  medical_device: "أجهزة طبية",
  sealed_medicine: "أدوية مختومة صالحة",
  books: "كتب ومصاحف",
  other: "مستلزمات أخرى",
};

const INITIAL_SURPLUS: SurplusItem[] = [
  {
    id: "sur-1",
    category: "medical_device",
    title: "كرسي متحرك طبي بحالة ممتازة",
    description: "متاح للإهداء لوجه الله لمن يحتاجه",
    city: "مدينة نصر",
    contact_phone: "01063864546",
    status: "available",
  },
  {
    id: "sur-2",
    category: "books",
    title: "مجموعة مصاحف وكتب دراسية",
    description: "كتب ومصاحف جديدة للتسليم مجاناً",
    city: "المعادي",
    contact_phone: "01012345678",
    status: "available",
  },
];

export default function SurplusPage() {
  const [items, setItems] = useState<SurplusItem[]>(INITIAL_SURPLUS);
  const [filterCat, setFilterCat] = useState<SurplusCategory | "ALL">("ALL");
  const [filterCity, setFilterCity] = useState("");
  const [showAdd, setShowAdd] = useState(false);

  const [category, setCategory] = useState<SurplusCategory>("medical_device");
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [city, setCity] = useState("");
  const [phone, setPhone] = useState("");

  useEffect(() => {
    const loadItems = async () => {
      const supabase = getSupabaseClient();
      if (!supabase) return;
      const { data } = await supabase
        .from("surplus_items")
        .select("*")
        .eq("status", "available")
        .order("created_at", { ascending: false });
      if (data && data.length > 0) {
        setItems(data as SurplusItem[]);
      }
    };
    loadItems();
  }, []);

  const handleAdd = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim() || !city.trim() || !phone.trim()) {
      toast.error("يرجى إكمال البيانات المطلوبة.");
      return;
    }

    const newItem: SurplusItem = {
      id: `sur-${Date.now()}`,
      category,
      title: title.trim(),
      description: description.trim(),
      city: city.trim(),
      contact_phone: phone.trim(),
      status: "available",
    };

    const supabase = getSupabaseClient();
    if (supabase) {
      const { data } = await supabase
        .from("surplus_items")
        .insert({
          category: newItem.category,
          title: newItem.title,
          description: newItem.description,
          city: newItem.city,
          contact_phone: newItem.contact_phone,
          contact_whatsapp: newItem.contact_phone,
        })
        .select()
        .single();
      if (data) newItem.id = (data as SurplusItem).id;
    }

    setItems((prev) => [newItem, ...prev]);
    setShowAdd(false);
    setTitle("");
    setDescription("");
    toast.success("جزاك الله خيراً! تم نشر العطاء بنجاح.");
  };

  const markClaimed = async (id: string) => {
    setItems((prev) => prev.filter((i) => i.id !== id));
    const supabase = getSupabaseClient();
    if (supabase) {
      await supabase.from("surplus_items").update({ status: "claimed" }).eq("id", id);
    }
    toast.success("تم التسليم بحمد الله — كتب الله أجركم");
  };

  const visible = useMemo(() => {
    return items.filter((item) => {
      if (item.status !== "available") return false;
      if (filterCat !== "ALL" && item.category !== filterCat) return false;
      if (filterCity.trim() && !item.city.includes(filterCity.trim())) return false;
      return true;
    });
  }, [items, filterCat, filterCity]);

  return (
    <div className="space-y-5">
      <div className="flex items-center justify-between gap-2">
        <div>
          <h1 className="text-2xl font-extrabold text-[#0B4F3B] dark:text-[#10B981]">
            بوابة الخير الصامت (الفائض)
          </h1>
          <p className="text-xs text-stone-600 dark:text-stone-300">
            تبادل الأجهزة الطبية والكتب والأدوية المختومة لوجه الله
          </p>
        </div>
        <button
          type="button"
          onClick={() => setShowAdd((v) => !v)}
          className="inline-flex items-center gap-1 rounded-xl bg-[#0B4F3B] text-white text-xs font-bold px-3 min-h-[40px] cursor-pointer"
        >
          <Plus className="w-4 h-4" />
          <span>إضافة عطاء</span>
        </button>
      </div>

      {/* Mandatory Medical Disclaimer */}
      <div className="rounded-2xl bg-amber-50 dark:bg-amber-950/30 border border-amber-300 dark:border-amber-700 p-3.5 flex items-start gap-2.5 text-xs text-amber-800 dark:text-amber-200">
        <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
        <span>
          <strong>تنبيه طبي مهم:</strong> يُشترط في الأدوية أن تكون مختومة وصالحة التاريخ، ويُنصح دائماً بمراجعة الطبيب أو الصيدلي قبل استخدام أي دواء.
        </span>
      </div>

      {showAdd && (
        <form
          onSubmit={handleAdd}
          className="rounded-2xl bg-white dark:bg-[#121E1A] border border-stone-200 dark:border-[#233830] p-4 space-y-3"
        >
          <select
            value={category}
            onChange={(e) => setCategory(e.target.value as SurplusCategory)}
            className="w-full rounded-xl border border-stone-200 dark:border-[#233830] bg-[#F8F7F4] dark:bg-[#090F0D] px-3 py-2 text-sm"
          >
            {Object.entries(CATEGORY_LABELS).map(([k, label]) => (
              <option key={k} value={k}>
                {label}
              </option>
            ))}
          </select>
          <input
            type="text"
            required
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="العنوان (مثال: جهاز أكسجين 5 لتر)"
            className="w-full rounded-xl border border-stone-200 dark:border-[#233830] bg-[#F8F7F4] dark:bg-[#090F0D] px-3 py-2 text-sm"
          />
          <input
            type="text"
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            placeholder="وصف مختصر للحالة"
            className="w-full rounded-xl border border-stone-200 dark:border-[#233830] bg-[#F8F7F4] dark:bg-[#090F0D] px-3 py-2 text-sm"
          />
          <div className="grid grid-cols-2 gap-2">
            <input
              type="text"
              required
              value={city}
              onChange={(e) => setCity(e.target.value)}
              placeholder="المدينة / المنطقة"
              className="w-full rounded-xl border border-stone-200 dark:border-[#233830] bg-[#F8F7F4] dark:bg-[#090F0D] px-3 py-2 text-sm"
            />
            <input
              type="tel"
              required
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              placeholder="رقم التواصل"
              className="w-full rounded-xl border border-stone-200 dark:border-[#233830] bg-[#F8F7F4] dark:bg-[#090F0D] px-3 py-2 text-sm"
            />
          </div>
          <button
            type="submit"
            className="w-full rounded-xl bg-[#0B4F3B] text-white text-sm font-bold min-h-[44px] cursor-pointer"
          >
            نشر لوجه الله
          </button>
        </form>
      )}

      {/* Filters */}
      <div className="grid grid-cols-2 gap-2">
        <select
          value={filterCat}
          onChange={(e) => setFilterCat(e.target.value as SurplusCategory | "ALL")}
          className="rounded-xl border border-stone-200 dark:border-[#233830] bg-white dark:bg-[#121E1A] px-3 py-2 text-xs font-semibold"
        >
          <option value="ALL">كل الأقسام</option>
          {Object.entries(CATEGORY_LABELS).map(([k, label]) => (
            <option key={k} value={k}>
              {label}
            </option>
          ))}
        </select>

        <input
          type="text"
          value={filterCity}
          onChange={(e) => setFilterCity(e.target.value)}
          placeholder="تصفية بالمدينة..."
          className="rounded-xl border border-stone-200 dark:border-[#233830] bg-white dark:bg-[#121E1A] px-3 py-2 text-xs"
        />
      </div>

      {/* Items */}
      <div className="space-y-3">
        {visible.map((item) => (
          <div
            key={item.id}
            className="rounded-2xl bg-white dark:bg-[#121E1A] border border-stone-200 dark:border-[#233830] p-4 space-y-3"
          >
            <div className="flex items-start justify-between gap-2">
              <div>
                <span className="inline-flex items-center gap-1 text-[10px] font-bold px-2 py-0.5 rounded-full bg-[#0B4F3B]/10 dark:bg-[#1A2E27] text-[#0B4F3B] dark:text-[#6EE7B7]">
                  <HeartHandshake className="w-3 h-3" />
                  <span>{CATEGORY_LABELS[item.category]}</span>
                </span>
                <h2 className="font-bold text-sm mt-1.5">{item.title}</h2>
                {item.description && (
                  <p className="text-xs opacity-75 mt-0.5">{item.description}</p>
                )}
              </div>
              <span className="text-[11px] font-semibold opacity-75 shrink-0">
                {item.city}
              </span>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <a
                href={toEgyptTelLink(item.contact_phone)}
                className="flex-1 inline-flex items-center justify-center gap-1 rounded-xl bg-[#0B4F3B] text-white text-xs font-bold py-2"
              >
                <Phone className="w-3.5 h-3.5" />
                <span>اتصال</span>
              </a>
              <a
                href={toEgyptWhatsAppLink(item.contact_phone, `بخصوص: ${item.title}`)}
                target="_blank"
                rel="noopener noreferrer"
                className="flex-1 inline-flex items-center justify-center gap-1 rounded-xl border border-stone-300 dark:border-[#233830] text-xs font-bold py-2"
              >
                <MessageCircle className="w-3.5 h-3.5 text-[#0B4F3B]" />
                <span>واتساب</span>
              </a>
              <button
                type="button"
                onClick={() => markClaimed(item.id)}
                className="inline-flex items-center gap-1 rounded-xl bg-[#B8860B]/15 text-[#B8860B] dark:text-[#FDE68A] text-[11px] font-bold px-3 py-2 cursor-pointer"
              >
                <CheckCircle2 className="w-3.5 h-3.5" />
                <span>تم التسليم بحمد الله</span>
              </button>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
