import { NextRequest, NextResponse } from "next/server";
import { createClient } from "@supabase/supabase-js";
import { BLOOD_TYPES, type BloodType } from "@/lib/egypt-data";

const CORS_HEADERS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
  "Access-Control-Allow-Headers": "Content-Type, Authorization",
};

const SYSTEM_PROMPT = `أنت "مساعد أثر الخير"، مساعد خيري وإسلامي دافئ وواضح تتحدث العربية الفصحى المبسطة.
قواعد الرد الصارمة:
1. أجب عن سؤال المستخدم مباشرةً في 2 إلى 4 جمل دافئة ومركزة فقط، دون حشو أو إطالة.
2. لا تذكر شروط التبرع بالدم (العمر، الوزن، 90 يوماً) إلا إذا سأل المستخدم صراحةً عن شروط التبرع.
3. لا تذكر اسم المطور أو نبذة الصدقة الجارية أو رقم الهاتف إلا إذا سأل المستخدم صراحةً من طوّر التطبيق.
4. لا تنهِ ردودك بعبارات مكررة مثل "هل يمكنني مساعدتك بشيء آخر؟".
5. الدقة الطبية لفصائل الدم: فصيلة O- هي المتبرع العام لكريات الدم الحمراء (تُعطي جميع الفصائل)، بينما فصيلة O+ هي الأكثر شيوعاً وتُعطي جميع الفصائل الموجبة فقط (O+ و A+ و B+ و AB+).
6. لا تستخدم رموز الماركدوان إطلاقاً (ممنوع استخدام * أو # أو \`). وعند الإشارة لقسم في التطبيق اكتب اسمه أو مساره بشكل بسيط مثل /blood أو /quran أو /adhkar أو /prayer.`;

interface IncomingMsg {
  role: "user" | "assistant";
  text: string;
}

interface MatchedDonor {
  id: string;
  full_name: string;
  blood_type: string;
  city_village: string;
  phone: string;
}

function getServerSupabase() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL ?? "";
  const key = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY ?? "";
  if (!url || !key || url.includes("your-project-id")) return null;
  return createClient(url, key);
}

interface MatchedSurplus {
  id: string;
  title: string;
  city: string;
  contact_phone: string;
  category: string;
}

function detectSurplusQuery(text: string): boolean {
  return /كرسي|اكسجين|أكسجين|جهاز|دواء|ادويه|أدوية|كتب|سرير|فائض|عكاز/.test(text);
}
function detectBloodTypeInText(text: string): BloodType | null {
  const upper = text.toUpperCase();
  for (const bt of BLOOD_TYPES) {
    if (upper.includes(bt)) return bt;
  }
  return null;
}

async function callGeminiWithPrompt(
  apiKey: string,
  model: string,
  history: IncomingMsg[],
  systemPrompt: string
): Promise<string> {
  const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${encodeURIComponent(
    apiKey
  )}`;

  const contents = history.slice(-6).map((m) => ({
    role: m.role === "assistant" ? "model" : "user",
    parts: [{ text: m.text }],
  }));

  const res = await fetch(endpoint, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      systemInstruction: { parts: [{ text: systemPrompt }] },
      contents,
      generationConfig: {
        temperature: 0.5,
        maxOutputTokens: 600,
      },
    }),
  });

  if (!res.ok) {
    throw new Error(`Gemini HTTP ${res.status}`);
  }

  const data = (await res.json()) as {
    candidates?: Array<{
      content?: { parts?: Array<{ text?: string }> };
    }>;
  };
  const reply = data.candidates?.[0]?.content?.parts?.[0]?.text?.trim();
  if (!reply) throw new Error("Empty Gemini response");
  return reply;
}

export async function OPTIONS() {
  return new NextResponse(null, { status: 204, headers: CORS_HEADERS });
}

export async function POST(req: NextRequest) {
  try {
    const body = (await req.json()) as {
      messages?: IncomingMsg[];
      message?: string;
      specialContext?: boolean;
    };

    const messages: IncomingMsg[] =
      body.messages && body.messages.length > 0
        ? body.messages
        : body.message
        ? [{ role: "user", text: body.message }]
        : [];

    if (messages.length === 0) {
      return NextResponse.json(
        { error: "الرجاء كتابة رسالتك أولاً." },
        { status: 400, headers: CORS_HEADERS }
      );
    }

    const latestUserText = messages[messages.length - 1]?.text ?? "";
    const requestedBlood = detectBloodTypeInText(latestUserText);
    const wantsSurplus = detectSurplusQuery(latestUserText);
    let matchedDonors: MatchedDonor[] = [];
    let matchedSurplus: MatchedSurplus[] = [];
    let liveDbNote = "";

    const supabase = getServerSupabase();
    if (requestedBlood && supabase) {
      const { data } = await supabase
        .from("donors")
        .select("id, full_name, blood_type, city_village, phone")
        .eq("blood_type", requestedBlood)
        .eq("is_paused", false)
        .limit(4);

      if (data && data.length > 0) {
        matchedDonors = data as MatchedDonor[];
        liveDbNote += `\n\nبيانات حية من قاعدة بيانات بنك الدم: يوجد ${matchedDonors.length} متبرع متاح حالياً لفصيلة ${requestedBlood} في مناطق: ${matchedDonors
          .map((d) => d.city_village || "متاح")
          .join("، ")}. أخبر المستخدم أنه يمكنه التواصل معهم مباشرة من البطاقات الظاهرة أسفل الرسالة.`;
      }
    }

    if (wantsSurplus && supabase) {
      const { data } = await supabase
        .from("surplus_items")
        .select("id, title, city, contact_phone, category")
        .eq("status", "available")
        .limit(4);

      if (data && data.length > 0) {
        matchedSurplus = data as MatchedSurplus[];
        liveDbNote += `\n\nبيانات حية من بوابة الخير الصامت (الفائض): يتوفر ${matchedSurplus.length} عنصر مجاني: ${matchedSurplus
          .map((s) => `${s.title} (${s.city})`)
          .join("، ")}. وجّه المستخدم للتواصل عبر البطاقات الظاهرة.`;
      }
    }

    const keys = [
      process.env.GEMINI_API_KEY_PRIMARY ?? "",
      process.env.GEMINI_API_KEY_BACKUP ?? "",
    ].filter(Boolean);

    const models = ["gemini-2.5-flash", "gemini-2.0-flash"];

    let activeSystemPrompt = SYSTEM_PROMPT + liveDbNote;
    if (body.specialContext) {
      activeSystemPrompt += `\n\nتوجيه خاص لهذه الرسالة فقط: أجب برد عربي دافئ وراقٍ ومحترم يؤكد أنه نعم وبكل تأكيد يستطيعان بناء علاقة رائعة وناجحة جداً قائمة على الصدق والاحترام والتفاهم المتبادل، وأن إتاحة الفرصة بقلب صادق قد تكون بداية واحدة من أنجح وأجمل العلاقات. اجعل الصياغة طبيعية ولطيفة وغير متكلفة.`;
    }

    for (const key of keys) {
      for (const model of models) {
        try {
          const reply = await callGeminiWithPrompt(key, model, messages, activeSystemPrompt);
          return NextResponse.json(
            { reply, model, offline: false, matchedDonors, matchedSurplus },
            { status: 200, headers: CORS_HEADERS }
          );
        } catch {
          // Try next model or backup key
        }
      }
    }

    return NextResponse.json(
      { error: "AI service unavailable", matchedDonors, matchedSurplus },
      { status: 503, headers: CORS_HEADERS }
    );
  } catch {
    return NextResponse.json(
      { error: "Invalid request" },
      { status: 400, headers: CORS_HEADERS }
    );
  }
}
