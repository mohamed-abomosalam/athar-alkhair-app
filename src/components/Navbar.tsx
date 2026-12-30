"use client";

import { useEffect, useState } from "react";
import { createPortal } from "react-dom";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { AnimatePresence, motion } from "framer-motion";
import { Capacitor } from "@capacitor/core";
import {
  Menu,
  X,
  Home,
  Droplet,
  Clock,
  BookOpen,
  Sparkles,
  Radio,
  Info,
  HeartHandshake,
  Sun,
  Moon,
  Library,
  LogOut,
  LayoutGrid,
  Bell,
  Share2,
} from "lucide-react";
import { BrandLogo } from "./BrandLogo";
import { useTheme } from "./ThemeProvider";
import { getSupabaseClient } from "@/lib/supabase";
import { shareAtharApp } from "@/lib/share-app";
import { toast } from "sonner";

const NAV_ITEMS = [
  { href: "/", label: "الرئيسية", icon: Home },
  { href: "/quran", label: "المصحف الشريف", icon: BookOpen },
  { href: "/prayer", label: "الصلاة والقبلة", icon: Clock },
  { href: "/blood", label: "بنك الدم الخيري", icon: Droplet },
  { href: "/hub", label: "بوابة الخير", icon: LayoutGrid },
  { href: "/library", label: "المكتبة الإسلامية", icon: Library },
  { href: "/adhkar", label: "الأذكار والسبحة", icon: Sparkles },
  { href: "/radio", label: "إذاعة القرآن", icon: Radio },
  { href: "/about", label: "عن التطبيق", icon: Info },
];

export function Navbar() {
  const pathname = usePathname();
  const { theme, toggleTheme } = useTheme();
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [mounted, setMounted] = useState(false);
  const [isSignedIn, setIsSignedIn] = useState(false);
  const [versionTapCount, setVersionTapCount] = useState(0);

  useEffect(() => {
    setMounted(true);
    const supabase = getSupabaseClient();
    if (!supabase) return;
    supabase.auth.getSession().then(({ data }) => {
      setIsSignedIn(Boolean(data.session));
    });
    const { data: sub } = supabase.auth.onAuthStateChange((_ev, session) => {
      setIsSignedIn(Boolean(session));
    });
    return () => sub.subscription.unsubscribe();
  }, []);

  useEffect(() => {
    setDrawerOpen(false);
  }, [pathname]);

  useEffect(() => {
    if (!mounted) return;
    document.body.style.overflow = drawerOpen ? "hidden" : "";
    return () => {
      document.body.style.overflow = "";
    };
  }, [drawerOpen, mounted]);

  useEffect(() => {
    if (!drawerOpen || !Capacitor.isNativePlatform()) return;
    let removeListener: (() => void) | undefined;

    import("@capacitor/app")
      .then(({ App }) =>
        App.addListener("backButton", () => {
          setDrawerOpen(false);
        })
      )
      .then((handle) => {
        removeListener = () => handle.remove();
      })
      .catch(() => undefined);

    return () => {
      if (removeListener) removeListener();
    };
  }, [drawerOpen]);

  const handleLogout = async () => {
    const supabase = getSupabaseClient();
    if (supabase) {
      await supabase.auth.signOut();
    }
    localStorage.removeItem("athar_my_donor_profile");
    setIsSignedIn(false);
    setDrawerOpen(false);
    toast.success("تم تسجيل الخروج بنجاح");
  };

  const handleVersionTap = () => {
    const next = versionTapCount + 1;
    if (next >= 7) {
      setVersionTapCount(0);
      setDrawerOpen(false);
      window.dispatchEvent(new CustomEvent("athar:open-owner-panel"));
    } else {
      setVersionTapCount(next);
    }
  };

  const openWelcome = () => {
    window.dispatchEvent(new CustomEvent("athar:open-onboarding"));
  };

  return (
    <header className="shrink-0 z-40 safe-top bg-[#F8F7F4]/95 dark:bg-[#090F0D]/95 backdrop-blur-md border-b border-stone-200 dark:border-[#233830] transition-colors">
      <div className="px-4 h-14 flex items-center justify-between gap-2">
        <Link href="/" className="flex items-center gap-2 shrink-0">
          <BrandLogo size={34} />
          <div>
            <span className="block text-base font-bold text-[#0B4F3B] dark:text-[#10B981] leading-tight">
              أثر الخير
            </span>
            <span className="block text-[10px] text-stone-500 dark:text-stone-400 leading-tight">
              صدقة جارية
            </span>
          </div>
        </Link>

        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={shareAtharApp}
            aria-label="مشاركة التطبيق كصدقة جارية"
            title="مشاركة التطبيق كصدقة جارية"
            className="min-w-[40px] min-h-[40px] flex items-center justify-center rounded-xl border border-[#C8A951]/50 bg-white dark:bg-[#121E1A] text-[#B8860B] dark:text-[#FDE68A] cursor-pointer"
          >
            <Share2 className="w-4 h-4" strokeWidth={1.5} />
          </button>

          <button
            type="button"
            onClick={() => window.dispatchEvent(new CustomEvent("athar:open-permissions"))}
            aria-label="إدارة التنبيهات والأذونات"
            className="min-w-[40px] min-h-[40px] flex items-center justify-center rounded-xl border border-stone-200 dark:border-[#233830] bg-white dark:bg-[#121E1A] text-stone-700 dark:text-stone-200 cursor-pointer"
          >
            <Bell className="w-4 h-4" strokeWidth={1.5} />
          </button>

          <button
            type="button"
            onClick={toggleTheme}
            aria-label={theme === "dark" ? "تفعيل المظهر الفاتح" : "تفعيل المظهر الداكن"}
            className="min-w-[40px] min-h-[40px] flex items-center justify-center rounded-xl border border-stone-200 dark:border-[#233830] bg-white dark:bg-[#121E1A] text-[#0B4F3B] dark:text-[#FDE68A] cursor-pointer"
          >
            {theme === "dark" ? (
              <Sun className="w-4 h-4" strokeWidth={1.5} />
            ) : (
              <Moon className="w-4 h-4" strokeWidth={1.5} />
            )}
          </button>

          <button
            type="button"
            onClick={() => setDrawerOpen(true)}
            aria-label="فتح القائمة"
            className="min-w-[40px] min-h-[40px] flex items-center justify-center rounded-xl border border-stone-200 dark:border-[#233830] bg-white dark:bg-[#121E1A] text-stone-700 dark:text-stone-200 cursor-pointer"
          >
            <Menu className="w-5 h-5" strokeWidth={1.5} />
          </button>
        </div>
      </div>

      {mounted &&
        createPortal(
          <AnimatePresence>
            {drawerOpen && (
              <motion.div
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                className="fixed inset-0 z-[100] bg-black/50 backdrop-blur-sm"
                onClick={() => setDrawerOpen(false)}
              >
                <motion.aside
                  initial={{ x: "100%" }}
                  animate={{ x: 0 }}
                  exit={{ x: "100%" }}
                  transition={{ type: "spring", stiffness: 320, damping: 32 }}
                  onClick={(e) => e.stopPropagation()}
                  className="fixed top-0 right-0 h-full w-80 max-w-[85vw] bg-white dark:bg-[#121E1A] shadow-2xl z-[101] border-l border-stone-200 dark:border-[#233830] p-5 safe-top safe-bottom flex flex-col justify-between overflow-y-auto"
                >
                  <div>
                    <div className="flex items-center justify-between pb-4 border-b border-stone-200 dark:border-[#233830]">
                      <div className="flex items-center gap-2.5">
                        <BrandLogo size={38} />
                        <div>
                          <span className="block font-bold text-[#0B4F3B] dark:text-[#10B981]">
                            أثر الخير
                          </span>
                          <span className="block text-[11px] text-stone-500 dark:text-stone-400">
                            صدقة جارية
                          </span>
                        </div>
                      </div>

                      <div className="flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={toggleTheme}
                          aria-label="تبديل المظهر"
                          className="min-w-[44px] min-h-[44px] flex items-center justify-center rounded-xl bg-[#F8F7F4] dark:bg-[#090F0D] border border-stone-200 dark:border-[#233830] text-[#0B4F3B] dark:text-[#FDE68A] cursor-pointer"
                        >
                          {theme === "dark" ? (
                            <Sun className="w-4 h-4" strokeWidth={1.5} />
                          ) : (
                            <Moon className="w-4 h-4" strokeWidth={1.5} />
                          )}
                        </button>

                        <button
                          type="button"
                          onClick={() => setDrawerOpen(false)}
                          aria-label="إغلاق القائمة"
                          className="min-w-[44px] min-h-[44px] flex items-center justify-center rounded-xl hover:bg-stone-100 dark:hover:bg-[#1A2E27] text-stone-700 dark:text-stone-200 cursor-pointer"
                        >
                          <X className="w-5 h-5" strokeWidth={1.5} />
                        </button>
                      </div>
                    </div>

                    <div className="mt-4 flex flex-col gap-1.5">
                      {NAV_ITEMS.map((item) => {
                        const active = pathname === item.href;
                        const Icon = item.icon;
                        return (
                          <Link
                            key={item.href}
                            href={item.href}
                            onClick={() => setDrawerOpen(false)}
                            className={`flex items-center gap-3 px-3.5 min-h-[44px] rounded-xl text-sm font-semibold transition-colors ${
                              active
                                ? "bg-[#0B4F3B] dark:bg-[#10B981] text-white dark:text-[#090F0D]"
                                : "text-stone-700 dark:text-stone-200 hover:bg-stone-100 dark:hover:bg-[#1A2E27]"
                            }`}
                          >
                            <Icon className="w-4 h-4" strokeWidth={1.5} />
                            <span>{item.label}</span>
                          </Link>
                        );
                      })}

                      <button
                        type="button"
                        onClick={() => {
                          setDrawerOpen(false);
                          openWelcome();
                        }}
                        className="flex items-center gap-3 px-3.5 min-h-[44px] rounded-xl text-sm font-semibold text-[#0B4F3B] dark:text-[#FDE68A] bg-[#F8F7F4] dark:bg-[#090F0D] border border-[#B8860B]/40 mt-2 cursor-pointer"
                      >
                        <HeartHandshake className="w-4 h-4 text-[#B8860B] dark:text-[#FDE68A]" strokeWidth={1.5} />
                        <span>رسالة الصدقة الجارية</span>
                      </button>

                      <button
                        type="button"
                        onClick={() => {
                          setDrawerOpen(false);
                          window.dispatchEvent(new CustomEvent("athar:open-permissions"));
                        }}
                        className="flex items-center gap-3 px-3.5 min-h-[44px] rounded-xl text-sm font-semibold text-stone-700 dark:text-stone-200 hover:bg-stone-100 dark:hover:bg-[#1A2E27] cursor-pointer"
                      >
                        <Sparkles className="w-4 h-4 text-[#0B4F3B] dark:text-[#10B981]" strokeWidth={1.5} />
                        <span>إدارة أذونات التطبيق</span>
                      </button>
                    </div>
                  </div>

                  <div className="rounded-xl bg-[#F8F7F4] dark:bg-[#090F0D] border border-stone-200 dark:border-[#233830] p-3.5 text-center space-y-2 mt-6">
                    {isSignedIn && (
                      <button
                        type="button"
                        onClick={handleLogout}
                        className="w-full inline-flex items-center justify-center gap-1.5 rounded-lg bg-[#B91C1C]/10 text-[#B91C1C] text-xs font-bold py-2 cursor-pointer"
                      >
                        <LogOut className="w-3.5 h-3.5" strokeWidth={1.5} />
                        <span>تسجيل الخروج</span>
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={handleVersionTap}
                      className="text-[11px] font-bold text-[#0B4F3B] dark:text-[#10B981] cursor-default select-none"
                    >
                      الإصدار V9.0
                    </button>
                    <p className="text-xs text-stone-600 dark:text-stone-300">
                      صدقة جارية مجانية 100% وخالية من الإعلانات
                    </p>
                  </div>
                </motion.aside>
              </motion.div>
            )}
          </AnimatePresence>,
          document.body
        )}
    </header>
  );
}
