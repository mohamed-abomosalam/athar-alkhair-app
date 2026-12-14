import { NextRequest, NextResponse } from "next/server";
import { createClient } from "@supabase/supabase-js";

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
    const body = (await req.json()) as {
      pin?: string;
      target?: "donors" | "emergency_requests" | "assistant_logs" | "all";
    };

    const expectedPin = process.env.ADMIN_RESET_PIN ?? "";
    if (!expectedPin || body.pin !== expectedPin) {
      return NextResponse.json(
        { error: "رمز التحقق غير صحيح." },
        { status: 401, headers: CORS_HEADERS }
      );
    }

    const url = process.env.NEXT_PUBLIC_SUPABASE_URL ?? "";
    const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY ?? "";
    if (!url || !serviceKey) {
      return NextResponse.json(
        { error: "إعدادات الخادم غير مكتملة." },
        { status: 500, headers: CORS_HEADERS }
      );
    }

    const adminSupabase = createClient(url, serviceKey);
    const target = body.target ?? "all";

    if (target === "donors" || target === "all") {
      await adminSupabase.from("donors").delete().neq("id", "00000000-0000-0000-0000-000000000000");
    }
    if (target === "emergency_requests" || target === "all") {
      await adminSupabase
        .from("emergency_requests")
        .delete()
        .neq("id", "00000000-0000-0000-0000-000000000000");
    }
    if (target === "assistant_logs" || target === "all") {
      await adminSupabase
        .from("assistant_logs")
        .delete()
        .neq("id", "00000000-0000-0000-0000-000000000000");
    }

    return NextResponse.json(
      { ok: true, target },
      { status: 200, headers: CORS_HEADERS }
    );
  } catch {
    return NextResponse.json(
      { error: "حدث خطأ أثناء تنفيذ العملية." },
      { status: 500, headers: CORS_HEADERS }
    );
  }
}
