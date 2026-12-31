"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Capacitor } from "@capacitor/core";
import { motion } from "framer-motion";
import { Home, LayoutGrid } from "lucide-react";
import {
  RehalQuranIcon,
  RubElHizbIcon,
  HeartDropBloodIcon,
} from "@/components/IslamicIcons";

const BOTTOM_ITEMS = [
  { href: "/", label: "الرئيسية", icon: Home },
  { href: "/quran", label: "المصحف", icon: RehalQuranIcon },
  { href: "/adhkar", label: "الأذكار", icon: RubElHizbIcon },
  { href: "/blood", label: "بنك الدم", icon: HeartDropBloodIcon },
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
      className="shrink-0 z-40 pb-[env(safe-area-inset-bottom)] bg-[#FAF6EE]/95 dark:bg-slate-900/95 backdrop-blur-md border-t border-[#D4AF37]/30 px-2 pt-1.5 shadow-[0_-4px_20px_rgba(11,59,36,0.06)]"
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
              className={`relative flex flex-col items-center justify-center gap-0.5 min-h-[44px] py-1 rounded-2xl text-[11px] font-bold transition-all active:scale-95 ${
                active
                  ? "text-white dark:text-[#071310]"
                  : "text-slate-600 dark:text-slate-300 hover:text-[#0F5132] dark:hover:text-[#D4AF37]"
              }`}
            >
              {active && (
                <motion.span
                  layoutId="bottom-nav-indicator"
                  transition={{ type: "spring", stiffness: 380, damping: 30 }}
                  className="absolute inset-0 rounded-2xl bg-[#0F5132] dark:bg-[#10B981] border border-[#D4AF37]/60 shadow-sm -z-10"
                />
              )}
              <Icon
                className={`w-5 h-5 ${
                  active
                    ? "text-[#D4AF37] dark:text-[#071310]"
                    : item.href === "/blood"
                    ? "text-[#B91C1C] dark:text-red-400"
                    : ""
                }`}
              />
              <span className="truncate max-w-full">{item.label}</span>
            </Link>
          );
        })}
      </div>
    </nav>
  );
}
