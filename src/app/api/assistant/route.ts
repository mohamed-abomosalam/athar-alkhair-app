import { NextRequest, NextResponse } from "next/server";
import { createClient } from "@supabase/supabase-js";
import { INITIAL_DEMO_DONORS, getDonorEligibility } from "@/lib/egypt-data";

const GEMINI_MODEL = "gemini-2.5-flash";

function getServerSupabase() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL ?? "";
  const key = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY ?? "";
  if (!url || !key || url.includes("your-project-id") || key.includes("your-supabase-anon-key")) {
    return null;
  }
  return createClient(url, key);
}

async function callGeminiWithKey(apiKey: string, systemPrompt: string, userMessage: string) {
  const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/${GEMINI_MODEL}:generateContent?key=${encodeURIComponent(
    apiKey
  )}`;

  const res = await fetch(endpoint, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      systemInstruction: {
        parts: [{ text: systemPrompt }],
      },
      contents: [
        {
          role: "user",
          parts: [{ text: userMessage }],
        },
      ],
      generationConfig: {
        temperature: 0.4,
        maxOutputTokens: 700,
      },
    }),
  });

  if (!res.ok) {
    const errText = await res.text();
    throw new Error(`Gemini HTTP ${res.status}: ${errText.slice(0, 200)}`);
  }

  const data = (await res.json()) as {
    candidates?: Array<{
      content?: {
        parts?: Array<{ text?: string }>;
      };
    }>;
  };

  const reply = data.candidates?.[0]?.content?.parts?.[0]?.text?.trim();
  if (!reply) {
    throw new Error("Empty Gemini response");
  }
  return reply;
}

export async function POST(req: NextRequest) {
  try {
    const body = (await req.json()) as {
      message?: string;
      action?: "chat" | "rate";
      logId?: string;
      rating?: 1 | -1;
    };

    const supabase = getServerSupabase();

    if (body.action === "rate" && body.logId && (body.rating === 1 || body.rating === -1)) {
      if (supabase) {
        await supabase
          .from("assistant_logs")
          .update({ helpful_rating: body.rating })
          .eq("id", body.logId);
      }
      return NextResponse.json({ ok: true });
    }

    const userMessage = (body.message ?? "").trim();
    if (!userMessage) {
      return NextResponse.json(
        { error: "الرجاء كتابة سؤالك أولاً." },
        { status: 400 }
      );
    }

    // 1. Load active assistant_knowledge + live available donor counts
    let knowledgeBlock = "";
    let donorSummary = "";

    if (supabase) {
      const [knowledgeRes, donorsRes] = await Promise.all([
        supabase
          .from("assistant_knowledge")
          .select("topic, question_pattern, answer_text")
          .eq("is_active", true)
          .order("priority", { ascending: false })
          .limit(12),
        supabase
          .from("donors")
          .select("governorate, blood_type, last_donation_date, is_paused")
          .eq("is_paused", false),
      ]);

      if (knowledgeRes.data && knowledgeRes.data.length > 0) {
        knowledgeBlock = knowledgeRes.data
          .map((k) => `- [${k.topic}] ${k.question_pattern}: ${k.answer_text}`)
          .join("\n");
      }

      if (donorsRes.data && donorsRes.data.length > 0) {
        const counts = new Map<string, number>();
        for (const d of donorsRes.data) {
          const elig = getDonorEligibility(d);
          if (elig.eligible) {
            const key = `${d.governorate} (${d.blood_type})`;
            counts.set(key, (counts.get(key) ?? 0) + 1);
          }
        }
        donorSummary = Array.from(counts.entries())
          .slice(0, 20)
          .map(([k, v]) => `${k}: ${v}`)
          .join(" | ");
      }
    }

    if (!donorSummary) {
      const counts = new Map<string, number>();
      for (const d of INITIAL_DEMO_DONORS) {
        if (getDonorEligibility(d).eligible) {
          const key = `${d.governorate} (${d.blood_type})`;
          counts.set(key, (counts.get(key) ?? 0) + 1);
        }
      }
      donorSummary = Array.from(counts.entries())
        .map(([k, v]) => `${k}: ${v}`)
        .join(" | ");
    }

    const systemPrompt = `أنت "مساعد أثر الخير"، مساعد خيري وإسلامي هادئ وموثوق مخصص لجمهورية مصر العربية فقط.
المبادئ الأساسية:
- أجب بالعربية الفصحى المبسطة والهادئة، بإيجاز ووضوح.
- المنصة صدقة جارية عن روح أبي سلامة عبدالمهدي وأختي حنان سلامة، مجانية 100% وخالية من الإعلانات للأبد، من تطوير المهندس محمد سلامة (01063864546).
- لا تفتِ في المسائل الفقهية المعقدة؛ وجّه المستخدم للمتخصصين عند الحاجة، واذكر المعلومة الطبية العامة للتبرع بالدم مع التنبيه على استشارة الطبيب عند الشك.
- أقسام التطبيق: بنك الدم المصري (/blood)، مواقيت الصلاة والأذان (/prayer)، القرآن والختمة الجماعية (/quran)، الأذكار والمسبحة (/adhkar)، إذاعة القرآن الكريم (/radio)، عن التطبيق (/about).

إحصائيات المتبرعين المتاحين حالياً في مصر:
${donorSummary || "تتوفر بيانات المتبرعين في صفحة بنك الدم."}

${knowledgeBlock ? `قاعدة المعرفة المجتمعية المعتمدة:\n${knowledgeBlock}` : ""}`;

    const primaryKey = process.env.GEMINI_API_KEY_PRIMARY ?? "";
    const backupKey = process.env.GEMINI_API_KEY_BACKUP ?? "";

    let replyText = "";
    let keyUsed: "primary" | "backup" | "fallback" = "primary";

    if (primaryKey) {
      try {
        replyText = await callGeminiWithKey(primaryKey, systemPrompt, userMessage);
        keyUsed = "primary";
      } catch {
        if (backupKey) {
          try {
            replyText = await callGeminiWithKey(backupKey, systemPrompt, userMessage);
            keyUsed = "backup";
          } catch {
            keyUsed = "fallback";
          }
        } else {
          keyUsed = "fallback";
        }
      }
    } else if (backupKey) {
      try {
        replyText = await callGeminiWithKey(backupKey, systemPrompt, userMessage);
        keyUsed = "backup";
      } catch {
        keyUsed = "fallback";
      }
    } else {
      keyUsed = "fallback";
    }

    if (!replyText) {
      replyText =
        "أهلاً بك في منصة أثر الخير. يمكنك البحث عن متبرعي الدم في جميع محافظات مصر عبر صفحة بنك الدم (/blood)، أو متابعة مواقيت الصلاة (/prayer)، أو قراءة القرآن والختمة الجماعية (/quran). لأي استفسار عاجل يمكنك التواصل مع المطور محمد سلامة على 01063864546.";
    }

    let logId: string | null = null;
    if (supabase) {
      const { data: inserted } = await supabase
        .from("assistant_logs")
        .insert({
          user_message: userMessage,
          assistant_reply: replyText,
          model_used: GEMINI_MODEL,
          key_used: keyUsed,
        })
        .select("id")
        .single();
      logId = inserted?.id ?? null;
    }

    return NextResponse.json({
      reply: replyText,
      model: GEMINI_MODEL,
      keyUsed,
      logId,
    });
  } catch {
    return NextResponse.json(
      { error: "حدث خطأ غير متوقع أثناء معالجة الطلب." },
      { status: 500 }
    );
  }
}
