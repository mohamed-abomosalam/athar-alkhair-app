"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Capacitor } from "@capacitor/core";
import { Home, Droplet, Clock, BookOpen, Sparkles } from "lucide-react";

const BOTTOM_ITEMS = [
  { href: "/", label: "الرئيسية", icon: Home },
  { href: "/blood", label: "التبرع بالدم", icon: Droplet },
  { href: "/prayer", label: "الصلاة", icon: Clock },
  { href: "/quran", label: "القرآن", icon: BookOpen },
  { href: "/adhkar", label: "الأذكار", icon: Sparkles },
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
      className="lg:hidden fixed bottom-0 inset-x-0 z-40 safe-bottom bg-white/95 dark:bg-[#0F211C]/95 backdrop-blur-md border-t border-stone-200 dark:border-[#1E3A32] px-1 py-1.5"
    >
      <div className="grid grid-cols-5 gap-1">
        {BOTTOM_ITEMS.map((item) => {
          const active = pathname === item.href;
          const Icon = item.icon;
          return (
            <Link
              key={item.href}
              href={item.href}
              onClick={triggerNavHaptic}
              className={`flex flex-col items-center justify-center gap-0.5 min-h-[44px] py-1.5 rounded-xl text-[11px] font-semibold transition-colors ${
                active
                  ? "text-[#0B3B2E] dark:text-[#10B981] bg-[#0B3B2E]/10 dark:bg-[#10B981]/15"
                  : "text-stone-600 dark:text-stone-300 hover:text-[#0B3B2E] dark:hover:text-[#10B981]"
              }`}
            >
              <Icon
                className={`w-4 h-4 ${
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
