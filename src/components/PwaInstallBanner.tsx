"use client";

import { useEffect, useState } from "react";
import { Capacitor } from "@capacitor/core";
import { Download, X, Smartphone } from "lucide-react";
import { BrandLogo } from "./BrandLogo";

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: "accepted" | "dismissed"; platform: string }>;
}

export function PwaInstallBanner() {
  const [deferredPrompt, setDeferredPrompt] = useState<BeforeInstallPromptEvent | null>(null);
  const [isIos, setIsIos] = useState(false);
  const [dismissed, setDismissed] = useState(true);

  useEffect(() => {
    if (typeof window === "undefined") return;

    // Never show install banner inside Native Android APK
    if (Capacitor.isNativePlatform()) {
      setDismissed(true);
      return;
    }

    if ("serviceWorker" in navigator) {
      navigator.serviceWorker.register("/sw.js").catch(() => undefined);
    }

    // Never show install banner when already running as standalone PWA
    const isStandalone =
      window.matchMedia("(display-mode: standalone)").matches ||
      (window.navigator as Navigator & { standalone?: boolean }).standalone === true;

    if (isStandalone) {
      setDismissed(true);
      return;
    }

    const alreadyDismissed = sessionStorage.getItem("athar_pwa_banner_dismissed") === "1";
    if (alreadyDismissed) return;

    const ua = window.navigator.userAgent.toLowerCase();
    const iosDevice = /iphone|ipad|ipod/.test(ua);
    setIsIos(iosDevice);

    if (iosDevice) {
      setDismissed(false);
    }

    const handler = (e: Event) => {
      setDeferredPrompt(e as BeforeInstallPromptEvent);
      setDismissed(false);
    };

    window.addEventListener("beforeinstallprompt", handler);
    return () => window.removeEventListener("beforeinstallprompt", handler);
  }, []);

  const handleInstall = async () => {
    if (!deferredPrompt) return;
    await deferredPrompt.prompt();
    const choice = await deferredPrompt.userChoice;
    if (choice.outcome === "accepted") {
      setDismissed(true);
    }
    setDeferredPrompt(null);
  };

  const handleDismiss = () => {
    setDismissed(true);
    sessionStorage.setItem("athar_pwa_banner_dismissed", "1");
  };

  if (dismissed || (!deferredPrompt && !isIos)) return null;

  return (
    <div className="bg-[#0F5132] text-[#FAF8F5] border-b border-[#C8A951]/30 px-4 py-2.5">
      <div className="max-w-6xl mx-auto flex items-center justify-between gap-3 text-xs sm:text-sm">
        <div className="flex items-center gap-2.5 min-w-0">
          <BrandLogo size={32} className="border-[#C8A951]/40" />
          <div className="min-w-0">
            <p className="font-bold truncate">ثبّت تطبيق أثر الخير على هاتفك</p>
            {isIos ? (
              <p className="text-[11px] text-stone-200 truncate">
                اضغط على زر المشاركة في Safari ثم اختر &quot;إضافة إلى الشاشة الرئيسية&quot;
              </p>
            ) : (
              <p className="text-[11px] text-stone-200 truncate">
                تثبيت فوري آمن وخالٍ من الإعلانات للعمل بدون إنترنت
              </p>
            )}
          </div>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          {deferredPrompt && (
            <button
              type="button"
              onClick={handleInstall}
              className="inline-flex items-center gap-1.5 bg-[#C8A951] hover:opacity-90 text-[#111827] font-bold px-3 py-1.5 rounded-lg transition-opacity cursor-pointer"
            >
              <Download className="w-3.5 h-3.5" strokeWidth={1.5} />
              <span>تثبيت الآن</span>
            </button>
          )}
          {isIos && !deferredPrompt && (
            <span className="inline-flex items-center gap-1 bg-white/10 px-2.5 py-1 rounded-lg text-[11px]">
              <Smartphone className="w-3.5 h-3.5" strokeWidth={1.5} />
              iOS
            </span>
          )}
          <button
            type="button"
            onClick={handleDismiss}
            aria-label="إغلاق إشعار التثبيت"
            className="p-1 rounded-lg hover:bg-white/10 transition-colors cursor-pointer"
          >
            <X className="w-4 h-4" strokeWidth={1.5} />
          </button>
        </div>
      </div>
    </div>
  );
}
