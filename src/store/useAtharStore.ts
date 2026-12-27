"use client";

import { create } from "zustand";
import { persist } from "zustand/middleware";

export interface LastReadState {
  surahNumber: number;
  surahName: string;
  ayahNumber: number;
  page: number;
  juz: number;
}

export type MushafThemeMode = "paper" | "dark" | "sepia";

interface AtharStoreState {
  lastRead: LastReadState | null;
  mushafFontSize: number;
  mushafTheme: MushafThemeMode;
  adhkarProgress: Record<string, Record<string, number>>;
  tasbihCount: number;
  tasbihLifetime: number;
  setLastRead: (next: LastReadState) => void;
  setMushafFontSize: (size: number) => void;
  setMushafTheme: (theme: MushafThemeMode) => void;
  incrementAdhkar: (category: string, id: string, target: number) => number;
  resetAdhkarCategory: (category: string) => void;
  incrementTasbih: () => void;
  resetTasbih: () => void;
}

export const useAtharStore = create<AtharStoreState>()(
  persist(
    (set, get) => ({
      lastRead: null,
      mushafFontSize: 26,
      mushafTheme: "paper",
      adhkarProgress: {},
      tasbihCount: 0,
      tasbihLifetime: 0,

      setLastRead: (next) => {
        set({ lastRead: next });
        if (typeof window !== "undefined") {
          localStorage.setItem("athar_last_read_v1", JSON.stringify(next));
          localStorage.setItem("athar_mushaf_bookmark", String(next.page));
        }
      },

      setMushafFontSize: (size) => {
        const clamped = Math.max(16, Math.min(36, size));
        set({ mushafFontSize: clamped });
        if (typeof window !== "undefined") {
          localStorage.setItem("athar_quran_font_size", String(clamped));
        }
      },

      setMushafTheme: (mushafTheme) => set({ mushafTheme }),

      incrementAdhkar: (category, id, target) => {
        const prevMap = get().adhkarProgress[category] ?? {};
        const current = prevMap[id] ?? 0;
        if (current >= target) return current;
        const next = current + 1;
        set({
          adhkarProgress: {
            ...get().adhkarProgress,
            [category]: {
              ...prevMap,
              [id]: next,
            },
          },
        });
        return next;
      },

      resetAdhkarCategory: (category) => {
        const nextAll = { ...get().adhkarProgress };
        delete nextAll[category];
        set({ adhkarProgress: nextAll });
      },

      incrementTasbih: () => {
        const nextCount = get().tasbihCount + 1;
        const nextLifetime = get().tasbihLifetime + 1;
        set({ tasbihCount: nextCount, tasbihLifetime: nextLifetime });
        if (typeof window !== "undefined") {
          localStorage.setItem("athar_tasbih_lifetime", String(nextLifetime));
        }
      },

      resetTasbih: () => set({ tasbihCount: 0 }),
    }),
    {
      name: "athar_zustand_store_v1",
      partialize: (state) => ({
        lastRead: state.lastRead,
        mushafFontSize: state.mushafFontSize,
        mushafTheme: state.mushafTheme,
        adhkarProgress: state.adhkarProgress,
        tasbihCount: state.tasbihCount,
        tasbihLifetime: state.tasbihLifetime,
      }),
    }
  )
);
