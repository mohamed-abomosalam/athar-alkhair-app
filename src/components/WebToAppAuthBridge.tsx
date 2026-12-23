"use client";

import { useEffect, useState } from "react";
import { Capacitor } from "@capacitor/core";
import { ExternalLink, X } from "lucide-react";

export function WebToAppAuthBridge() {
  const [deepLinkUrl, setDeepLinkUrl] = useState<string | null>(null);

  useEffect(() => {
    if (typeof window === "undefined" || Capacitor.isNativePlatform()) return;

    const isAndroidBrowser = /android/i.test(navigator.userAgent);
    const hasAuthParams =
      window.location.hash.includes("access_token=") ||
      window.location.search.includes("code=") ||
      window.location.search.includes("token_hash=");

    if (isAndroidBrowser && hasAuthParams) {
      setDeepLinkUrl(
        `atharalkhair://auth/callback${window.location.search}${window.location.hash}`
      );
    }
  }, []);

  if (!deepLinkUrl) return null;

  return (
    <div className="bg-[#0F5132] text-white px-4 py-3 border-b border-[#C8A951]/40 flex items-center justify-between gap-2 z-50">
      <a
        href={deepLinkUrl}
        className="flex-1 inline-flex items-center justify-center gap-2 rounded-xl bg-[#C8A951] text-[#111827] font-bold text-xs sm:text-sm py-2 px-3"
      >
        <ExternalLink className="w-4 h-4" />
        <span>فتح الحساب داخل تطبيق أثر الخير الآن</span>
      </a>
      <button
        type="button"
        onClick={() => setDeepLinkUrl(null)}
        aria-label="إغلاق"
        className="p-1.5 rounded-lg hover:bg-white/10 cursor-pointer"
      >
        <X className="w-4 h-4" />
      </button>
    </div>
  );
}
