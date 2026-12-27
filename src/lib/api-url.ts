import { Capacitor } from "@capacitor/core";

const DEFAULT_API_BASE = "https://athar-alkhair-app.vercel.app";

export function getApiUrl(path: string): string {
  const normalized = path.startsWith("/") ? path : `/${path}`;
  if (typeof window !== "undefined" && Capacitor.isNativePlatform()) {
    const base = (process.env.NEXT_PUBLIC_API_BASE_URL || DEFAULT_API_BASE).replace(/\/+$/, "");
    return `${base}${normalized}`;
  }
  return normalized;
}
