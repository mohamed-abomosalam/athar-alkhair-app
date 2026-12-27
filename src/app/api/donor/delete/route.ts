import { NextResponse } from "next/server";
import { createClient } from "@supabase/supabase-js";

const CORS_HEADERS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
  "Access-Control-Allow-Headers": "Content-Type, Authorization",
};

export async function OPTIONS() {
  return new NextResponse(null, { status: 204, headers: CORS_HEADERS });
}

export async function POST(req: Request) {
  try {
    const authHeader = req.headers.get("authorization") ?? "";
    const token = authHeader.replace(/^Bearer\s+/i, "").trim();
    if (!token) {
      return NextResponse.json({ error: "Missing auth token" }, { status: 401, headers: CORS_HEADERS });
    }

    const url = process.env.NEXT_PUBLIC_SUPABASE_URL ?? "";
    const anonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY ?? "";
    const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY ?? "";

    if (!url || !anonKey || !serviceKey) {
      return NextResponse.json({ error: "Server configuration incomplete" }, { status: 500, headers: CORS_HEADERS });
    }

    const userClient = createClient(url, anonKey);
    const { data: userData, error: userErr } = await userClient.auth.getUser(token);
    if (userErr || !userData.user) {
      return NextResponse.json({ error: "Invalid session" }, { status: 401, headers: CORS_HEADERS });
    }

    const adminClient = createClient(url, serviceKey);
    await adminClient.from("donors").delete().eq("user_id", userData.user.id);
    const { error: deleteErr } = await adminClient.auth.admin.deleteUser(userData.user.id);
    if (deleteErr) {
      return NextResponse.json({ error: "Failed to delete user" }, { status: 500, headers: CORS_HEADERS });
    }

    return NextResponse.json({ ok: true }, { headers: CORS_HEADERS });
  } catch {
    return NextResponse.json({ error: "Unexpected error" }, { status: 500, headers: CORS_HEADERS });
  }
}
