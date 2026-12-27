"use client";

import { useState } from "react";
import Link from "next/link";
import { Capacitor, CapacitorHttp } from "@capacitor/core";
import { AnimatePresence, motion } from "framer-motion";
import {
  MessageSquareHeart,
  Send,
  X,
  Loader2,
  Zap,
  Phone,
  MessageCircle,
  Droplet,
} from "lucide-react";
import { getOfflineChatReply, matchesSpecialRule } from "@/lib/offlineChatEngine";
import { toEgyptTelLink, toEgyptWhatsAppLink } from "@/lib/egypt-data";
import { getApiUrl } from "@/lib/api-url";

interface MatchedDonorCard {
  id: string;
  full_name: string;
  blood_type: string;
  city_village: string;
  phone: string;
}

interface MatchedSurplusCard {
  id: string;
  title: string;
  city: string;
  contact_phone: string;
}

interface ChatMessage {
  id: string;
  role: "user" | "assistant";
  text: string;
  isOffline?: boolean;
  matchedDonors?: MatchedDonorCard[];
  matchedSurplus?: MatchedSurplusCard[];
}

const SUGGESTED_QUESTIONS = [
  "محتاج متبرع فصيلة O+",
  "ما هي شروط التبرع بالدم؟",
  "كيف أستخدم المصحف والقبلة أوفلاين؟",
];

const ROUTE_ACTIONS: Array<{ path: string; label: string }> = [
  { path: "/blood", label: "الانتقال إلى بنك الدم" },
  { path: "/quran", label: "الانتقال إلى المصحف" },
  { path: "/adhkar", label: "الانتقال إلى الأذكار" },
  { path: "/prayer", label: "الانتقال إلى مواقيت الصلاة" },
  { path: "/library", label: "الانتقال إلى المكتبة" },
  { path: "/radio", label: "الانتقال إلى الإذاعة" },
  { path: "/hub", label: "الانتقال إلى بوابة الخير" },
];

function sanitizeChatText(raw: string): string {
  return raw
    .replace(/[*`#]+/g, "")
    .replace(/\/(blood|quran|adhkar|prayer|library|radio|hub)\/?/gi, "")
    .replace(/\s{2,}/g, " ")
    .trim();
}

function extractChatActions(raw: string): Array<{ path: string; label: string }> {
  const lower = raw.toLowerCase();
  return ROUTE_ACTIONS.filter((a) => lower.includes(a.path));
}

export function KhairAssistant() {
  const [open, setOpen] = useState(false);
  const [input, setInput] = useState("");
  const [loading, setLoading] = useState(false);
  const [messages, setMessages] = useState<ChatMessage[]>([
    {
      id: "welcome",
      role: "assistant",
      text: "السلام عليكم ورحمة الله وبركاته. أنا مساعد أثر الخير، كيف يمكنني مساعدتك اليوم؟",
    },
  ]);

  const sendMessage = async (textOverride?: string) => {
    const content = (textOverride ?? input).trim();
    if (!content || loading) return;

    const userMsg: ChatMessage = {
      id: `u-${Date.now()}`,
      role: "user",
      text: content,
    };

    const nextHistory = [...messages, userMsg];
    setMessages(nextHistory);
    if (!textOverride) setInput("");
    setLoading(true);

    const payloadMessages = nextHistory
      .filter((m) => m.id !== "welcome")
      .slice(-6)
      .map((m) => ({ role: m.role, text: m.text }));

    let specialContext = false;
    let specialUseIndex = 0;
    if (typeof window !== "undefined" && matchesSpecialRule(content)) {
      const currentUses = Number(localStorage.getItem("athar_special_rule_uses") || "0");
      if (currentUses < 5) {
        specialContext = true;
        specialUseIndex = currentUses;
        localStorage.setItem("athar_special_rule_uses", String(currentUses + 1));
      }
    }

    try {
      let replyText = "";
      let matchedDonors: MatchedDonorCard[] = [];
      let matchedSurplus: MatchedSurplusCard[] = [];

      if (Capacitor.isNativePlatform()) {
        const response = await CapacitorHttp.post({
          url: getApiUrl("/api/chat"),
          headers: { "Content-Type": "application/json" },
          data: { messages: payloadMessages, specialContext },
          connectTimeout: 10000,
          readTimeout: 15000,
        });

        if (response.status >= 200 && response.status < 300) {
          const data = response.data as {
            reply?: string;
            matchedDonors?: MatchedDonorCard[];
            matchedSurplus?: MatchedSurplusCard[];
          };
          if (data?.reply) replyText = data.reply;
          if (data?.matchedDonors) matchedDonors = data.matchedDonors;
          if (data?.matchedSurplus) matchedSurplus = data.matchedSurplus;
        }
      } else {
        const controller = new AbortController();
        const timeoutId = setTimeout(() => controller.abort(), 12000);
        try {
          const res = await fetch("/api/chat", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ messages: payloadMessages, specialContext }),
            signal: controller.signal,
          });
          if (res.ok) {
            const data = (await res.json()) as {
              reply?: string;
              matchedDonors?: MatchedDonorCard[];
              matchedSurplus?: MatchedSurplusCard[];
            };
            if (data.reply) replyText = data.reply;
            if (data.matchedDonors) matchedDonors = data.matchedDonors;
            if (data.matchedSurplus) matchedSurplus = data.matchedSurplus;
          }
        } finally {
          clearTimeout(timeoutId);
        }
      }

      if (replyText) {
        setMessages((prev) => [
          ...prev,
          {
            id: `a-${Date.now()}`,
            role: "assistant",
            text: replyText,
            isOffline: false,
            matchedDonors,
            matchedSurplus,
          },
        ]);
      } else {
        const offlineReply = getOfflineChatReply(content, specialContext, specialUseIndex);
        setMessages((prev) => [
          ...prev,
          { id: `a-${Date.now()}`, role: "assistant", text: offlineReply, isOffline: true },
        ]);
      }
    } catch {
      const offlineReply = getOfflineChatReply(content, specialContext, specialUseIndex);
      setMessages((prev) => [
        ...prev,
        { id: `a-${Date.now()}`, role: "assistant", text: offlineReply, isOffline: true },
      ]);
    } finally {
      setLoading(false);
    }
  };

  return (
    <>
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        aria-label="رفيقك الإيماني"
        className="fixed bottom-20 left-4 z-40 inline-flex items-center gap-2 rounded-full bg-[#0F5132] dark:bg-[#10B981] text-white dark:text-[#090F0D] shadow-lg border border-[#C8A951]/50 px-3.5 py-2.5 text-xs font-bold transition-transform active:scale-95 cursor-pointer"
      >
        <MessageSquareHeart className="w-4 h-4 text-[#C8A951] dark:text-[#090F0D]" strokeWidth={1.5} />
        <span>رفيقك الإيماني</span>
      </button>

      <AnimatePresence>
        {open && (
          <motion.div
            initial={{ opacity: 0, y: 16, scale: 0.96 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 16, scale: 0.96 }}
            transition={{ duration: 0.2 }}
            className="fixed bottom-36 left-4 z-50 w-[calc(100vw-2rem)] max-w-sm rounded-2xl bg-white dark:bg-[#121E1A] border border-stone-200 dark:border-[#233830] shadow-2xl overflow-hidden flex flex-col max-h-[72vh]"
          >
            <div className="bg-[#0B4F3B] text-white px-4 py-3 flex items-center justify-between">
              <div className="flex items-center gap-2">
                <MessageSquareHeart className="w-5 h-5 text-[#FDE68A]" strokeWidth={1.5} />
                <div>
                  <p className="text-sm font-bold">مساعد أثر الخير</p>
                  <p className="text-[11px] text-stone-200">متصل + وضع أوفلاين الذكي</p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setOpen(false)}
                aria-label="إغلاق المساعد"
                className="p-1 rounded-lg hover:bg-white/10 cursor-pointer"
              >
                <X className="w-4 h-4" strokeWidth={1.5} />
              </button>
            </div>

            <div className="flex-1 overflow-y-auto p-3.5 space-y-3 bg-[#F8F7F4] dark:bg-[#090F0D]">
              {messages.map((msg) => {
                const actions = msg.role === "assistant" ? extractChatActions(msg.text) : [];
                const cleanText = msg.role === "assistant" ? sanitizeChatText(msg.text) : msg.text;
                return (
                <div
                  key={msg.id}
                  className={`flex flex-col ${
                    msg.role === "user" ? "items-start" : "items-end"
                  }`}
                >
                  <div
                    className={`max-w-[90%] rounded-2xl px-3.5 py-2.5 text-xs sm:text-sm leading-relaxed whitespace-pre-wrap ${
                      msg.role === "user"
                        ? "bg-[#0B4F3B] dark:bg-[#10B981] text-white dark:text-[#090F0D]"
                        : "bg-white dark:bg-[#121E1A] border border-stone-200 dark:border-[#233830] text-stone-800 dark:text-stone-100"
                    }`}
                  >
                    {cleanText}
                    {actions.length > 0 && (
                      <div className="flex flex-wrap gap-1.5 mt-2.5 pt-2 border-t border-stone-200/70 dark:border-[#233830]">
                        {actions.map((act) => (
                          <Link
                            key={act.path}
                            href={act.path}
                            onClick={() => setOpen(false)}
                            className="inline-flex items-center gap-1 rounded-xl bg-[#0B4F3B] dark:bg-[#10B981] text-white dark:text-[#090F0D] text-[11px] font-bold px-3 py-1.5"
                          >
                            {act.label}
                          </Link>
                        ))}
                      </div>
                    )}
                  </div>

                  {msg.matchedDonors && msg.matchedDonors.length > 0 && (
                    <div className="w-full space-y-2 mt-2">
                      {msg.matchedDonors.map((d) => (
                        <div
                          key={d.id}
                          className="rounded-xl bg-white dark:bg-[#121E1A] border border-stone-200 dark:border-[#233830] p-2.5 text-xs space-y-2"
                        >
                          <div className="flex items-center justify-between">
                            <span className="font-bold">{d.full_name}</span>
                            <span
                              dir="ltr"
                              className="bg-[#B91C1C] text-white font-bold px-2 py-0.5 rounded-md"
                            >
                              {d.blood_type}
                            </span>
                          </div>
                          <p className="text-[11px] opacity-75">{d.city_village}</p>
                          <div className="flex items-center gap-1.5">
                            <a
                              href={toEgyptTelLink(d.phone)}
                              className="flex-1 inline-flex items-center justify-center gap-1 bg-[#0B4F3B] text-white rounded-lg py-1.5 font-bold"
                            >
                              <Phone className="w-3 h-3" />
                              <span>اتصال</span>
                            </a>
                            <a
                              href={toEgyptWhatsAppLink(d.phone, "تواصل عبر مساعد أثر الخير للتبرع بالدم")}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="flex-1 inline-flex items-center justify-center gap-1 border border-stone-300 dark:border-[#233830] rounded-lg py-1.5 font-bold"
                            >
                              <MessageCircle className="w-3 h-3 text-[#0B4F3B]" />
                              <span>واتساب</span>
                            </a>
                          </div>
                        </div>
                      ))}
                      <Link
                        href="/blood"
                        onClick={() => setOpen(false)}
                        className="w-full inline-flex items-center justify-center gap-1.5 rounded-xl bg-[#B91C1C] text-white text-xs font-bold py-2"
                      >
                        <Droplet className="w-3.5 h-3.5" />
                        <span>الانتقال إلى بنك الدم الخيري</span>
                      </Link>
                    </div>
                  )}

                  {msg.matchedSurplus && msg.matchedSurplus.length > 0 && (
                    <div className="w-full space-y-2 mt-2">
                      {msg.matchedSurplus.map((s) => (
                        <div
                          key={s.id}
                          className="rounded-xl bg-white dark:bg-[#121E1A] border border-stone-200 dark:border-[#233830] p-2.5 text-xs space-y-1.5"
                        >
                          <p className="font-bold">{s.title}</p>
                          <p className="text-[11px] opacity-75">{s.city}</p>
                          <div className="flex items-center gap-1.5">
                            <a
                              href={toEgyptTelLink(s.contact_phone)}
                              className="flex-1 inline-flex items-center justify-center gap-1 bg-[#0B4F3B] text-white rounded-lg py-1.5 font-bold"
                            >
                              <Phone className="w-3 h-3" />
                              <span>اتصال</span>
                            </a>
                            <a
                              href={toEgyptWhatsAppLink(s.contact_phone, `بخصوص: ${s.title}`)}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="flex-1 inline-flex items-center justify-center gap-1 border border-stone-300 dark:border-[#233830] rounded-lg py-1.5 font-bold"
                            >
                              <MessageCircle className="w-3 h-3 text-[#0B4F3B]" />
                              <span>واتساب</span>
                            </a>
                          </div>
                        </div>
                      ))}
                      <Link
                        href="/surplus"
                        onClick={() => setOpen(false)}
                        className="w-full inline-flex items-center justify-center gap-1.5 rounded-xl bg-[#B8860B] text-white text-xs font-bold py-2"
                      >
                        <span>فتح بوابة الخير الصامت</span>
                      </Link>
                    </div>
                  )}

                  {msg.isOffline && (
                    <span className="inline-flex items-center gap-1 mt-1 px-2 py-0.5 rounded-full bg-[#B8860B]/20 text-[#0B4F3B] dark:text-[#FDE68A] text-[10px] font-bold">
                      <Zap className="w-3 h-3" strokeWidth={1.5} />
                      <span>⚡ وضع أوفلاين الذكي</span>
                    </span>
                  )}
                </div>
                );
              })}

              {loading && (
                <div className="flex items-center gap-2 text-xs text-stone-500 dark:text-stone-400 px-2">
                  <Loader2 className="w-4 h-4 animate-spin text-[#0B4F3B] dark:text-[#10B981]" strokeWidth={1.5} />
                  <span>جاري البحث والإجابة...</span>
                </div>
              )}

              {messages.length <= 2 && (
                <div className="pt-2 flex flex-wrap gap-1.5">
                  {SUGGESTED_QUESTIONS.map((q) => (
                    <button
                      key={q}
                      type="button"
                      onClick={() => sendMessage(q)}
                      className="text-[11px] bg-white dark:bg-[#121E1A] hover:bg-stone-100 border border-stone-200 dark:border-[#233830] text-stone-700 dark:text-stone-200 rounded-lg px-2.5 py-1.5 transition-colors cursor-pointer"
                    >
                      {q}
                    </button>
                  ))}
                </div>
              )}
            </div>

            <form
              onSubmit={(e) => {
                e.preventDefault();
                sendMessage();
              }}
              className="p-2.5 bg-white dark:bg-[#121E1A] border-t border-stone-200 dark:border-[#233830] flex items-center gap-2"
            >
              <input
                type="text"
                value={input}
                onChange={(e) => setInput(e.target.value)}
                placeholder="اكتب سؤالك هنا..."
                className="flex-1 rounded-xl border border-stone-200 dark:border-[#233830] bg-[#F8F7F4] dark:bg-[#090F0D] text-stone-900 dark:text-stone-100 px-3 py-2 text-sm focus:outline-none focus:border-[#0B4F3B] dark:focus:border-[#10B981]"
              />
              <button
                type="submit"
                disabled={loading || !input.trim()}
                aria-label="إرسال"
                className="p-2.5 rounded-xl bg-[#0B4F3B] dark:bg-[#10B981] disabled:opacity-50 text-white dark:text-[#090F0D] transition-colors cursor-pointer"
              >
                <Send className="w-4 h-4" strokeWidth={1.5} />
              </button>
            </form>
          </motion.div>
        )}
      </AnimatePresence>
    </>
  );
}
