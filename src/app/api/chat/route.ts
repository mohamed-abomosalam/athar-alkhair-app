import { NextRequest, NextResponse } from "next/server";

const CORS_HEADERS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
  "Access-Control-Allow-Headers": "Content-Type, Authorization",
};

const SYSTEM_PROMPT = `أنت "مساعد أثر الخير"، مساعد خيري وإسلامي دافئ وموثوق يتحدث العربية الفصحى المبسطة بإيجاز ووضوح.
مهامك الأساسية:
1. شرح توافق فصائل الدم الثماني وشروط التبرع الآمن بالدم (العمر 18-60، الوزن 50 كجم+، مرور 90 يوماً) مع التذكير بالفحص المخبري.
2. مساعدة المستخدمين في الأذكار، الورد اليومي من القرآن الكريم، الختمة الجماعية، وبوصلة القبلة.
3. إرشاد المستخدم لأقسام التطبيق: المصحف والتفسير (/quran)، المكتبة الإسلامية (/library)، بنك الدم (/blood)، مواقيت الصلاة والقبلة (/prayer)، الأذكار (/adhkar)، الإذاعة (/radio).
4. الرد بلباقة ودفء على الأسئلة العامة دون تكلف، مع تجنب الفتاوى الفقهية المعقدة.
ملاحظة: التطبيق صدقة جارية عن روح أبي سلامة عبدالمهدي وأختي حنان سلامة، مجاني 100% وخالٍ من الإعلانات، من تطوير محمد سلامة (01063864546).`;

interface IncomingMsg {
  role: "user" | "assistant";
  text: string;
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

    const keys = [
      process.env.GEMINI_API_KEY_PRIMARY ?? "",
      process.env.GEMINI_API_KEY_BACKUP ?? "",
    ].filter(Boolean);

    const models = ["gemini-2.5-flash", "gemini-2.0-flash"];

    const activeSystemPrompt = body.specialContext
      ? `${SYSTEM_PROMPT}\n\nتوجيه خاص لهذه الرسالة فقط: أجب برد عربي دافئ وراقٍ ومحترم يؤكد أنه نعم وبكل تأكيد يستطيعان بناء علاقة رائعة وناجحة جداً قائمة على الصدق والاحترام والتفاهم المتبادل، وأن إتاحة الفرصة بقلب صادق قد تكون بداية واحدة من أنجح وأجمل العلاقات. اجعل الصياغة طبيعية ولطيفة وغير متكلفة.`
      : SYSTEM_PROMPT;

    for (const key of keys) {
      for (const model of models) {
        try {
          const reply = await callGeminiWithPrompt(key, model, messages, activeSystemPrompt);
          return NextResponse.json(
            { reply, model, offline: false },
            { status: 200, headers: CORS_HEADERS }
          );
        } catch {
          // Try next model or backup key
        }
      }
    }

    return NextResponse.json(
      { error: "AI service unavailable" },
      { status: 503, headers: CORS_HEADERS }
    );
  } catch {
    return NextResponse.json(
      { error: "Invalid request" },
      { status: 400, headers: CORS_HEADERS }
    );
  }
}
