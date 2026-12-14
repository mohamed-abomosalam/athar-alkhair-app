import { NextRequest, NextResponse } from "next/server";

const CORS_HEADERS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
  "Access-Control-Allow-Headers": "Content-Type, Authorization",
};

export async function OPTIONS() {
  return new NextResponse(null, { status: 204, headers: CORS_HEADERS });
}

function normalizeWord(w: string): string {
  return w
    .replace(/[\u064B-\u065F\u0670\u0640\u06D6-\u06ED]/g, "")
    .replace(/[أإآٱ]/g, "ا")
    .replace(/ى/g, "ي")
    .replace(/ة/g, "ه")
    .trim();
}

export async function POST(req: NextRequest) {
  try {
    const body = (await req.json()) as {
      expectedText?: string;
      audioBase64?: string;
      mimeType?: string;
      spokenTranscript?: string;
    };

    const expectedText = (body.expectedText ?? "").trim();
    if (!expectedText) {
      return NextResponse.json(
        { error: "Missing expectedText" },
        { status: 400, headers: CORS_HEADERS }
      );
    }

    const expectedWords = expectedText.split(/\s+/).filter(Boolean);
    const key =
      process.env.GEMINI_API_KEY_PRIMARY ||
      process.env.GEMINI_API_KEY_BACKUP ||
      process.env.GEMINI_API_KEY ||
      "";

    if (key && body.audioBase64) {
      try {
        const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent?key=${encodeURIComponent(
          key
        )}`;

        const prompt = `قارن تلاوة المستخدم الصوتية بالنص القرآني الدقيق التالي:
"${expectedText}"
أعد JSON فقط بدون أي نص إضافي:
{
  "accuracy": 95,
  "words": [
    { "word": "الكلمة", "status": "correct" }
  ],
  "feedback": "تشجيع لطيف وملاحظة مختصرة بالعربية"
}
حيث status يكون "correct" أو "missed" أو "mistake" لكل كلمة بالترتيب.`;

        const res = await fetch(endpoint, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            contents: [
              {
                role: "user",
                parts: [
                  { text: prompt },
                  {
                    inlineData: {
                      mimeType: body.mimeType || "audio/webm",
                      data: body.audioBase64,
                    },
                  },
                ],
              },
            ],
            generationConfig: {
              temperature: 0.2,
              responseMimeType: "application/json",
            },
          }),
        });

        if (res.ok) {
          const json = (await res.json()) as {
            candidates?: Array<{ content?: { parts?: Array<{ text?: string }> } }>;
          };
          const raw = json.candidates?.[0]?.content?.parts?.[0]?.text;
          if (raw) {
            const parsed = JSON.parse(raw);
            if (Array.isArray(parsed?.words)) {
              return NextResponse.json(parsed, { status: 200, headers: CORS_HEADERS });
            }
          }
        }
      } catch {
        // Fallback to transcript matching below
      }
    }

    // Transcript-based or graceful fallback
    const spokenWords = (body.spokenTranscript ?? "")
      .split(/\s+/)
      .map(normalizeWord)
      .filter(Boolean);

    let correctCount = 0;
    const words = expectedWords.map((w, idx) => {
      const nw = normalizeWord(w);
      const matched = spokenWords.includes(nw) || (spokenWords[idx] && spokenWords[idx] === nw);
      if (matched) correctCount++;
      return {
        word: w,
        status: spokenWords.length === 0 ? "correct" : matched ? "correct" : "missed",
      };
    });

    const accuracy =
      spokenWords.length === 0
        ? 100
        : Math.round((correctCount / Math.max(1, expectedWords.length)) * 100);

    return NextResponse.json(
      {
        accuracy,
        words,
        feedback:
          accuracy >= 85
            ? "ما شاء الله! تلاوة متقنة ومباركة، استمر بارك الله فيك."
            : "أحسنت المحاولة! راجع الكلمات المظللة باللون الكهرماني وأعد التسميع.",
      },
      { status: 200, headers: CORS_HEADERS }
    );
  } catch {
    return NextResponse.json(
      { error: "Invalid request" },
      { status: 400, headers: CORS_HEADERS }
    );
  }
}
