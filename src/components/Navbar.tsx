"use client";

import { useEffect, useState } from "react";
import { createPortal } from "react-dom";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { AnimatePresence, motion } from "framer-motion";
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
} from "lucide-react";
import { BrandLogo } from "./BrandLogo";

const NAV_ITEMS = [
  { href: "/", label: "الرئيسية", icon: Home },
  { href: "/blood", label: "بنك الدم", icon: Droplet },
  { href: "/prayer", label: "الصلاة", icon: Clock },
  { href: "/quran", label: "القرآن", icon: BookOpen },
  { href: "/adhkar", label: "الأذكار", icon: Sparkles },
  { href: "/radio", label: "الإذاعة", icon: Radio },
  { href: "/about", label: "عن التطبيق", icon: Info },
];

export function Navbar() {
  const pathname = usePathname();
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    setMounted(true);
  }, []);

  useEffect(() => {
    if (!mounted) return;
    if (drawerOpen) {
      document.body.style.overflow = "hidden";
    } else {
      document.body.style.overflow = "";
    }
    return () => {
      document.body.style.overflow = "";
    };
  }, [drawerOpen, mounted]);

  const openWelcome = () => {
    window.dispatchEvent(new CustomEvent("athar:open-onboarding"));
  };

  return (
    <header className="sticky top-0 z-40 bg-[#FAF8F5]/95 backdrop-blur-md border-b border-stone-200">
      <div className="max-w-6xl mx-auto px-4 h-16 flex items-center justify-between gap-4">
        <Link href="/" className="flex items-center gap-2.5 shrink-0">
          <BrandLogo size={38} />
          <div>
            <span className="block text-base sm:text-lg font-bold text-[#0F4C3A] leading-tight">
              أثر الخير
            </span>
            <span className="block text-[11px] text-stone-500 leading-tight">
              صدقة جارية — مصر
            </span>
          </div>
        </Link>

        <nav className="hidden md:flex items-center gap-1">
          {NAV_ITEMS.map((item) => {
            const active = pathname === item.href;
            const Icon = item.icon;
            return (
              <Link
                key={item.href}
                href={item.href}
                className={`inline-flex items-center gap-1.5 px-3 py-2 rounded-xl text-sm font-semibold transition-colors ${
                  active
                    ? "bg-[#0F4C3A] text-white"
                    : "text-stone-700 hover:bg-stone-200/60 hover:text-[#0F4C3A]"
                }`}
              >
                <Icon className="w-4 h-4" strokeWidth={1.5} />
                <span>{item.label}</span>
              </Link>
            );
          })}
        </nav>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={openWelcome}
            title="رسالة التطبيق والصدقة الجارية"
            className="hidden sm:inline-flex items-center gap-1.5 rounded-xl border border-[#C5A059]/60 bg-white hover:bg-stone-100 text-[#0F4C3A] text-xs font-bold px-3 py-2 transition-colors cursor-pointer"
          >
            <HeartHandshake className="w-4 h-4 text-[#C5A059]" strokeWidth={1.5} />
            <span>رسالة الخير</span>
          </button>

          <Link
            href="/blood"
            className="hidden sm:inline-flex items-center gap-1.5 rounded-xl bg-[#B91C1C] hover:bg-[#991B1B] text-white text-xs sm:text-sm font-bold px-3.5 py-2 transition-colors"
          >
            <Droplet className="w-4 h-4" strokeWidth={1.5} />
            <span>استغاثة دم</span>
          </Link>

          <button
            type="button"
            onClick={() => setDrawerOpen(true)}
            aria-label="فتح القائمة"
            className="md:hidden p-2 rounded-xl border border-stone-200 bg-white text-stone-700 hover:bg-stone-100 cursor-pointer"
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
                className="fixed inset-0 z-[100] bg-black/50 backdrop-blur-sm md:hidden"
                onClick={() => setDrawerOpen(false)}
              >
                <motion.aside
                  initial={{ x: "100%" }}
                  animate={{ x: 0 }}
                  exit={{ x: "100%" }}
                  transition={{ type: "spring", stiffness: 320, damping: 32 }}
                  onClick={(e) => e.stopPropagation()}
                  className="fixed top-0 right-0 h-full w-72 bg-white shadow-2xl z-[101] border-l border-stone-200 p-5 flex flex-col justify-between overflow-y-auto"
                >
                  <div>
                    <div className="flex items-center justify-between pb-4 border-b border-stone-200">
                      <div className="flex items-center gap-2.5">
                        <BrandLogo size={36} />
                        <span className="font-bold text-[#0F4C3A]">أثر الخير</span>
                      </div>
                      <button
                        type="button"
                        onClick={() => setDrawerOpen(false)}
                        aria-label="إغلاق القائمة"
                        className="p-1.5 rounded-lg hover:bg-stone-100 cursor-pointer"
                      >
                        <X className="w-5 h-5" strokeWidth={1.5} />
                      </button>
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
                            className={`flex items-center gap-3 px-3.5 py-2.5 rounded-xl text-sm font-semibold transition-colors ${
                              active
                                ? "bg-[#0F4C3A] text-white"
                                : "text-stone-700 hover:bg-stone-100"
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
                        className="flex items-center gap-3 px-3.5 py-2.5 rounded-xl text-sm font-semibold text-[#0F4C3A] bg-[#FAF8F5] border border-[#C5A059]/40 mt-2 cursor-pointer"
                      >
                        <HeartHandshake className="w-4 h-4 text-[#C5A059]" strokeWidth={1.5} />
                        <span>رسالة التطبيق والصدقة</span>
                      </button>
                    </div>
                  </div>

                  <div className="rounded-xl bg-[#FAF8F5] border border-stone-200 p-3 text-center text-xs text-stone-600 mt-4">
                    تطبيق مجاني 100% وخالٍ من الإعلانات للأبد — لوجه الله تعالى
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
