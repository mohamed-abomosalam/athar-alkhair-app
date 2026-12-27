"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Capacitor } from "@capacitor/core";
import { motion } from "framer-motion";
import { Home, BookOpen, Sparkles, Droplet, LayoutGrid } from "lucide-react";

const BOTTOM_ITEMS = [
  { href: "/", label: "الرئيسية", icon: Home },
  { href: "/quran", label: "المصحف", icon: BookOpen },
  { href: "/adhkar", label: "الأذكار", icon: Sparkles },
  { href: "/blood", label: "بنك الدم", icon: Droplet },
  { href: "/hub", label: "المزيد", icon: LayoutGrid },
];

function triggerNavHaptic() {
  if (!Capacitor.isNativePlatform()) return;
  import("@capacitor/haptics")
    .then(({ Haptics, ImpactStyle }) => Haptics.impact({ style: ImpactStyle.Light }))
    .catch(() => undefined);
}

export function MobileBottomNav() {
  const pathname = usePathname();

  return (
    <nav
      aria-label="التنقل السريع"
      className="shrink-0 z-40 pb-[env(safe-area-inset-bottom)] bg-white/95 dark:bg-[#121E1A]/95 backdrop-blur-md border-t border-stone-200 dark:border-[#233830] px-1.5 pt-1.5"
    >
      <div className="grid grid-cols-5 gap-1 h-14 items-center">
        {BOTTOM_ITEMS.map((item) => {
          const active = pathname === item.href;
          const Icon = item.icon;
          return (
            <Link
              key={item.href}
              href={item.href}
              onClick={triggerNavHaptic}
              className={`relative flex flex-col items-center justify-center gap-0.5 min-h-[44px] py-1 rounded-xl text-[11px] font-bold transition-colors ${
                active
                  ? "text-[#0B4F3B] dark:text-[#10B981]"
                  : "text-stone-600 dark:text-stone-300 hover:text-[#0B4F3B] dark:hover:text-[#10B981]"
              }`}
            >
              {active && (
                <motion.span
                  layoutId="bottom-nav-indicator"
                  transition={{ type: "spring", stiffness: 380, damping: 30 }}
                  className="absolute inset-0 rounded-xl bg-[#0B4F3B]/10 dark:bg-[#1A2E27] -z-10"
                />
              )}
              <Icon
                className={`w-5 h-5 ${
                  item.href === "/blood" && !active ? "text-[#B91C1C] dark:text-red-400" : ""
                }`}
                strokeWidth={1.5}
              />
              <span className="truncate max-w-full">{item.label}</span>
            </Link>
          );
        })}
      </div>
    </nav>
  );
}
