import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import { Capacitor } from "@capacitor/core";

const rawSupabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL ?? "";
const supabaseAnonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY ?? "";

export const isSupabaseConfigured =
  Boolean(rawSupabaseUrl) &&
  Boolean(supabaseAnonKey) &&
  !rawSupabaseUrl.includes("your-project-id") &&
  !supabaseAnonKey.includes("your-supabase-anon-key");

export const NETWORK_ERROR_AR =
  "تعذّر الاتصال بالخادم حالياً، يرجى التحقق من اتصال الإنترنت والمحاولة مرة أخرى";

/**
 * Reliable storage adapter: uses Capacitor Preferences on native Android,
 * falling back seamlessly to window.localStorage on web.
 */
const capacitorStorageAdapter = {
  getItem: async (key: string): Promise<string | null> => {
    if (typeof window === "undefined") return null;
    if (Capacitor.isNativePlatform()) {
      try {
        const { Preferences } = await import("@capacitor/preferences");
        const { value } = await Preferences.get({ key });
        return value ?? localStorage.getItem(key);
      } catch {
        return localStorage.getItem(key);
      }
    }
    return localStorage.getItem(key);
  },
  setItem: async (key: string, value: string): Promise<void> => {
    if (typeof window === "undefined") return;
    localStorage.setItem(key, value);
    if (Capacitor.isNativePlatform()) {
      try {
        const { Preferences } = await import("@capacitor/preferences");
        await Preferences.set({ key, value });
      } catch {
        // ignore
      }
    }
  },
  removeItem: async (key: string): Promise<void> => {
    if (typeof window === "undefined") return;
    localStorage.removeItem(key);
    if (Capacitor.isNativePlatform()) {
      try {
        const { Preferences } = await import("@capacitor/preferences");
        await Preferences.remove({ key });
      } catch {
        // ignore
      }
    }
  },
};

function resolveEffectiveSupabaseUrl(): string {
  if (
    typeof window !== "undefined" &&
    !Capacitor.isNativePlatform() &&
    window.location.hostname.endsWith("vercel.app")
  ) {
    return `${window.location.origin}/sb-proxy`;
  }
  return rawSupabaseUrl;
}

let cachedClient: SupabaseClient | null = null;

export function getSupabaseClient(): SupabaseClient | null {
  if (!isSupabaseConfigured) return null;
  if (!cachedClient) {
    cachedClient = createClient(resolveEffectiveSupabaseUrl(), supabaseAnonKey, {
      auth: {
        persistSession: true,
        autoRefreshToken: true,
        detectSessionInUrl: true,
        storageKey: "athar_alkhair_auth_v1",
        storage: capacitorStorageAdapter,
      },
    });
  }
  return cachedClient;
}

const RETRY_DELAYS_MS = [600, 1500, 3000];

export async function withSupabaseRetry<T>(fn: () => Promise<T>): Promise<T> {
  let lastError: unknown;
  for (let attempt = 0; attempt <= RETRY_DELAYS_MS.length; attempt++) {
    try {
      return await fn();
    } catch (err) {
      lastError = err;
      if (attempt < RETRY_DELAYS_MS.length) {
        await new Promise((resolve) => setTimeout(resolve, RETRY_DELAYS_MS[attempt]));
      }
    }
  }
  throw lastError;
}

export function sanitizeNetworkError(err: unknown): string {
  const msg = err instanceof Error ? err.message : String(err ?? "");
  const lower = msg.toLowerCase();
  if (
    lower.includes("supabase.co") ||
    lower.includes("unable to resolve host") ||
    lower.includes("failed to fetch") ||
    lower.includes("network") ||
    lower.includes("timeout") ||
    lower.includes("fetch")
  ) {
    return NETWORK_ERROR_AR;
  }
  if (lower.includes("email not confirmed")) {
    return "يرجى تفعيل بريدك الإلكتروني أولاً عبر الرابط المرسل إليك أو رمز التحقق.";
  }
  if (lower.includes("invalid login credentials")) {
    return "بيانات الدخول غير صحيحة، يرجى التأكد من البريد/اسم المستخدم وكلمة المرور.";
  }
  if (lower.includes("already registered") || lower.includes("already exists")) {
    return "هذا البريد الإلكتروني مسجل بالفعل، يمكنك تسجيل الدخول مباشرة.";
  }
  return NETWORK_ERROR_AR;
}
