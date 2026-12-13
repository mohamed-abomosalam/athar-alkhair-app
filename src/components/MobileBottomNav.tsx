"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Home, Droplet, Clock, BookOpen, Sparkles } from "lucide-react";

const BOTTOM_ITEMS = [
  { href: "/", label: "الرئيسية", icon: Home },
  { href: "/blood", label: "التبرع بالدم", icon: Droplet },
  { href: "/prayer", label: "الصلاة", icon: Clock },
  { href: "/quran", label: "القرآن", icon: BookOpen },
  { href: "/adhkar", label: "الأذكار", icon: Sparkles },
];

export function MobileBottomNav() {
  const pathname = usePathname();

  return (
    <nav
      aria-label="التنقل السريع"
      className="md:hidden fixed bottom-0 inset-x-0 z-40 bg-white/95 backdrop-blur-md border-t border-stone-200 px-1 py-1.5"
    >
      <div className="grid grid-cols-5 gap-1">
        {BOTTOM_ITEMS.map((item) => {
          const active = pathname === item.href;
          const Icon = item.icon;
          return (
            <Link
              key={item.href}
              href={item.href}
              className={`flex flex-col items-center justify-center gap-0.5 py-1.5 rounded-xl text-[11px] font-semibold transition-colors ${
                active
                  ? "text-[#0F4C3A] bg-[#0F4C3A]/10"
                  : "text-stone-600 hover:text-[#0F4C3A]"
              }`}
            >
              <Icon
                className={`w-4 h-4 ${
                  item.href === "/blood" && !active ? "text-[#B91C1C]" : ""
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
