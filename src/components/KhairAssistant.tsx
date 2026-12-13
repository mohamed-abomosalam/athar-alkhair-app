"use client";

import { useState } from "react";
import { Capacitor } from "@capacitor/core";
import { AnimatePresence, motion } from "framer-motion";
import { MessageSquareHeart, Send, X, ThumbsUp, ThumbsDown, Loader2 } from "lucide-react";
import { toast } from "sonner";

interface ChatMessage {
  id: string;
  role: "user" | "assistant";
  text: string;
  logId?: string | null;
  rated?: 1 | -1;
}

const SUGGESTED_QUESTIONS = [
  "ما هي شروط التبرع بالدم في مصر؟",
  "ما هي الفصائل المتوافقة مع O+؟",
  "كيف أشارك في الختمة الجماعية؟",
];

function getAssistantEndpoint(): string {
  if (typeof window !== "undefined" && Capacitor.isNativePlatform()) {
    return "https://athar-alkhair-app.vercel.app/api/assistant";
  }
  return "/api/assistant";
}

export function KhairAssistant() {
  const [open, setOpen] = useState(false);
  const [input, setInput] = useState("");
  const [loading, setLoading] = useState(false);
  const [messages, setMessages] = useState<ChatMessage[]>([
    {
      id: "welcome",
      role: "assistant",
      text: "السلام عليكم ورحمة الله وبركاته. أنا مساعد أثر الخير، كيف يمكنني مساعدتك اليوم في التبرع بالدم أو الأذكار أو استخدام المنصة؟",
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

    setMessages((prev) => [...prev, userMsg]);
    if (!textOverride) setInput("");
    setLoading(true);

    try {
      const res = await fetch(getAssistantEndpoint(), {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "chat", message: content }),
      });
      const data = (await res.json()) as {
        reply?: string;
        logId?: string | null;
        error?: string;
      };

      setMessages((prev) => [
        ...prev,
        {
          id: `a-${Date.now()}`,
          role: "assistant",
          text: data.reply || data.error || "تعذر الاتصال بالمساعد حالياً.",
          logId: data.logId ?? null,
        },
      ]);
    } catch {
      setMessages((prev) => [
        ...prev,
        {
          id: `a-err-${Date.now()}`,
          role: "assistant",
          text: "حدث خطأ في الاتصال. يرجى المحاولة مرة أخرى.",
        },
      ]);
    } finally {
      setLoading(false);
    }
  };

  const rateMessage = async (msgId: string, logId: string | null | undefined, rating: 1 | -1) => {
    setMessages((prev) =>
      prev.map((m) => (m.id === msgId ? { ...m, rated: rating } : m))
    );
    toast.success("شكراً لتقييمك — يساعدنا هذا على تحسين المساعد باستمرار");

    if (logId) {
      await fetch(getAssistantEndpoint(), {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "rate", logId, rating }),
      }).catch(() => undefined);
    }
  };

  return (
    <>
      <button
        onClick={() => setOpen((v) => !v)}
        aria-label="مساعد أثر الخير الذكي"
        className="fixed bottom-20 md:bottom-6 left-4 z-40 inline-flex items-center gap-2 rounded-full bg-[#0F4C3A] hover:bg-[#0B3A2C] text-white shadow-lg border border-[#C5A059]/40 px-4 py-3 text-sm font-semibold transition-transform active:scale-95 cursor-pointer"
      >
        <MessageSquareHeart className="w-5 h-5 text-[#C5A059]" strokeWidth={1.5} />
        <span className="hidden sm:inline">مساعد الخير</span>
      </button>

      <AnimatePresence>
        {open && (
          <motion.div
            initial={{ opacity: 0, y: 16, scale: 0.96 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 16, scale: 0.96 }}
            transition={{ duration: 0.2 }}
            className="fixed bottom-36 lg:bottom-20 left-4 z-50 w-[calc(100vw-2rem)] max-w-sm rounded-2xl bg-white dark:bg-[#0F211C] border border-stone-200 dark:border-[#1E3A32] shadow-2xl overflow-hidden flex flex-col max-h-[70vh]"
          >
            <div className="bg-[#0F4C3A] text-white px-4 py-3 flex items-center justify-between">
              <div className="flex items-center gap-2">
                <MessageSquareHeart className="w-5 h-5 text-[#C5A059]" strokeWidth={1.5} />
                <div>
                  <p className="text-sm font-bold">مساعد أثر الخير</p>
                  <p className="text-[11px] text-stone-200">مدعوم بقاعدة بيانات مصر الحية</p>
                </div>
              </div>
              <button
                onClick={() => setOpen(false)}
                aria-label="إغلاق المساعد"
                className="p-1 rounded-lg hover:bg-white/10 cursor-pointer"
              >
                <X className="w-4 h-4" strokeWidth={1.5} />
              </button>
            </div>

            <div className="flex-1 overflow-y-auto p-3.5 space-y-3 bg-[#FAF8F5] dark:bg-[#071310]">
              {messages.map((msg) => (
                <div
                  key={msg.id}
                  className={`flex flex-col ${
                    msg.role === "user" ? "items-start" : "items-end"
                  }`}
                >
                  <div
                    className={`max-w-[88%] rounded-2xl px-3.5 py-2.5 text-xs sm:text-sm leading-relaxed whitespace-pre-wrap ${
                      msg.role === "user"
                        ? "bg-[#0B3B2E] dark:bg-[#10B981] text-white dark:text-[#071310]"
                        : "bg-white dark:bg-[#0F211C] border border-stone-200 dark:border-[#1E3A32] text-stone-800 dark:text-stone-100"
                    }`}
                  >
                    {msg.text}
                  </div>
                  {msg.role === "assistant" && msg.id !== "welcome" && (
                    <div className="flex items-center gap-1.5 mt-1 px-1">
                      <button
                        onClick={() => rateMessage(msg.id, msg.logId, 1)}
                        disabled={Boolean(msg.rated)}
                        aria-label="إجابة مفيدة"
                        className={`p-1 rounded hover:bg-stone-200 cursor-pointer ${
                          msg.rated === 1 ? "text-[#0F4C3A]" : "text-stone-400"
                        }`}
                      >
                        <ThumbsUp className="w-3.5 h-3.5" strokeWidth={1.5} />
                      </button>
                      <button
                        onClick={() => rateMessage(msg.id, msg.logId, -1)}
                        disabled={Boolean(msg.rated)}
                        aria-label="إجابة غير مفيدة"
                        className={`p-1 rounded hover:bg-stone-200 cursor-pointer ${
                          msg.rated === -1 ? "text-[#B91C1C]" : "text-stone-400"
                        }`}
                      >
                        <ThumbsDown className="w-3.5 h-3.5" strokeWidth={1.5} />
                      </button>
                    </div>
                  )}
                </div>
              ))}

              {loading && (
                <div className="flex items-center gap-2 text-xs text-stone-500 px-2">
                  <Loader2 className="w-4 h-4 animate-spin text-[#0F4C3A]" strokeWidth={1.5} />
                  <span>جاري البحث والإجابة...</span>
                </div>
              )}

              {messages.length <= 2 && (
                <div className="pt-2 flex flex-wrap gap-1.5">
                  {SUGGESTED_QUESTIONS.map((q) => (
                    <button
                      key={q}
                      onClick={() => sendMessage(q)}
                      className="text-[11px] bg-white hover:bg-stone-100 border border-stone-200 text-stone-700 rounded-lg px-2.5 py-1.5 transition-colors cursor-pointer"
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
              className="p-2.5 bg-white dark:bg-[#0F211C] border-t border-stone-200 dark:border-[#1E3A32] flex items-center gap-2"
            >
              <input
                type="text"
                value={input}
                onChange={(e) => setInput(e.target.value)}
                placeholder="اكتب سؤالك هنا..."
                className="flex-1 rounded-xl border border-stone-200 dark:border-[#1E3A32] bg-[#FAF8F5] dark:bg-[#071310] text-stone-900 dark:text-stone-100 px-3 py-2 text-sm focus:outline-none focus:border-[#0B3B2E] dark:focus:border-[#10B981]"
              />
              <button
                type="submit"
                disabled={loading || !input.trim()}
                aria-label="إرسال"
                className="p-2.5 rounded-xl bg-[#0F4C3A] hover:bg-[#0B3A2C] disabled:opacity-50 text-white transition-colors cursor-pointer"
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
