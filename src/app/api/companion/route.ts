import { NextRequest, NextResponse } from "next/server";
import { getOfflineCompanionSession } from "@/lib/emotional-quran-offline";

const CORS_HEADERS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
  "Access-Control-Allow-Headers": "Content-Type, Authorization",
};

export async function OPTIONS() {
  return new NextResponse(null, { status: 204, headers: CORS_HEADERS });
}

export async function POST(req: NextRequest) {
  try {
    const body = (await req.json()) as { mood?: string };
    const moodText = (body.mood ?? "").trim();
    if (!moodText) {
      return NextResponse.json(
        { error: "الرجاء اختيار شعورك أو كتابته." },
        { status: 400, headers: CORS_HEADERS }
      );
    }

    const fallback = getOfflineCompanionSession(moodText);
    const key =
      process.env.GEMINI_API_KEY_PRIMARY ||
      process.env.GEMINI_API_KEY_BACKUP ||
      process.env.GEMINI_API_KEY ||
      "";

    if (!key) {
      return NextResponse.json(
        { session: fallback, offline: true },
        { status: 200, headers: CORS_HEADERS }
      );
    }

    try {
      const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent?key=${encodeURIComponent(
        key
      )}`;
      const prompt = `المستخدم يشعر بـ: "${moodText}".
أعد JSON فقط بالشكل التالي بدون أي نص إضافي:
{
  "moodLabel": "عنوان قصير هادئ للجلسة",
  "verses": [
    { "surah": "اسم السورة", "ayahNumber": 1, "globalAyah": 1, "text": "نص الآية الدقيق", "tafseer": "تفسير ميسر موجز" }
  ],
  "dua": "دعاء نبوي أو مأثور مناسب"
}
اختر 3 آيات قرآنية دقيقة ومشهورة تبعث السكينة لهذه الحالة.`;

      const res = await fetch(endpoint, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          contents: [{ role: "user", parts: [{ text: prompt }] }],
          generationConfig: {
            temperature: 0.3,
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
          if (parsed?.verses?.length >= 1 && parsed?.dua) {
            return NextResponse.json(
              { session: parsed, offline: false },
              { status: 200, headers: CORS_HEADERS }
            );
          }
        }
      }
    } catch {
      // fallback below
    }

    return NextResponse.json(
      { session: fallback, offline: true },
      { status: 200, headers: CORS_HEADERS }
    );
  } catch {
    return NextResponse.json(
      { error: "Invalid request" },
      { status: 400, headers: CORS_HEADERS }
    );
  }
}
