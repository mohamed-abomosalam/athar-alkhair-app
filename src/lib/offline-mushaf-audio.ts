"use client";

import { Capacitor } from "@capacitor/core";
import { unzipSync } from "fflate";
import { offlineDb } from "@/lib/offline-db";

export const YASSER_CORE_SURAHS = new Set<number>([
  1, 18, 36, 67, ...Array.from({ length: 37 }, (_, i) => 78 + i),
]);

export const YASSER_RELEASE_ZIP_URL =
  "https://github.com/mohamed-abomosalam/athar-alkhair-app/releases/download/mushaf-yasser-v1/yasser-dosari-full-mushaf.zip";

export const YASSER_MP3_SERVER = "https://server11.mp3quran.net/yasser";

function padSurah(num: number): string {
  return String(num).padStart(3, "0");
}

function uint8ToBase64(bytes: Uint8Array): string {
  let binary = "";
  const chunk = 0x8000;
  for (let i = 0; i < bytes.length; i += chunk) {
    binary += String.fromCharCode(...bytes.subarray(i, i + chunk));
  }
  return btoa(binary);
}

export async function resolveYasserSurahAudioUrl(surahNumber: number): Promise<string> {
  const pad = padSurah(surahNumber);

  // 1. Core bundled surahs play instantly offline out-of-the-box
  if (YASSER_CORE_SURAHS.has(surahNumber)) {
    return `/audio/yasser/${pad}.mp3`;
  }

  // 2. Native Capacitor Filesystem (Directory.Data)
  if (typeof window !== "undefined" && Capacitor.isNativePlatform()) {
    try {
      const { Filesystem, Directory } = await import("@capacitor/filesystem");
      const uriRes = await Filesystem.getUri({
        path: `yasser/${pad}.mp3`,
        directory: Directory.Data,
      });
      await Filesystem.stat({
        path: `yasser/${pad}.mp3`,
        directory: Directory.Data,
      });
      return Capacitor.convertFileSrc(uriRes.uri);
    } catch {
      // not downloaded yet
    }
  }

  // 3. Web IndexedDB (Dexie)
  if (offlineDb) {
    try {
      const rec = await offlineDb.quranAudio.get(`yasser_${surahNumber}`);
      if (rec?.blob) {
        return URL.createObjectURL(rec.blob);
      }
    } catch {
      // ignore
    }
  }

  // 4. Online stream fallback
  return `${YASSER_MP3_SERVER}/${pad}.mp3`;
}

async function storeSurahBytes(surahNumber: number, bytes: Uint8Array): Promise<void> {
  const pad = padSurah(surahNumber);
  if (typeof window !== "undefined" && Capacitor.isNativePlatform()) {
    const { Filesystem, Directory } = await import("@capacitor/filesystem");
    await Filesystem.writeFile({
      path: `yasser/${pad}.mp3`,
      data: uint8ToBase64(bytes),
      directory: Directory.Data,
      recursive: true,
    });
    return;
  }

  if (offlineDb) {
    const copy = new Uint8Array(bytes);
    await offlineDb.quranAudio.put({
      id: `yasser_${surahNumber}`,
      reciterId: "yasser",
      reciterName: "الشيخ ياسر الدوسري",
      surahNumber,
      surahName: `سورة ${surahNumber}`,
      blob: new Blob([copy], { type: "audio/mpeg" }),
      downloadedAt: Date.now(),
    });
  }
}

export async function downloadFullYasserMushaf(
  onProgress: (percent: number, label: string) => void
): Promise<{ totalSaved: number; method: "zip" | "sequential" }> {
  onProgress(2, "جاري التحقق من حزمة المصحف الكاملة...");

  // Try 1-tap GitHub Release ZIP first via fflate
  try {
    const res = await fetch(YASSER_RELEASE_ZIP_URL);
    if (res.ok && res.body) {
      const total = Number(res.headers.get("content-length") || "0");
      const reader = res.body.getReader();
      const chunks: Uint8Array[] = [];
      let loaded = 0;

      while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        if (value) {
          chunks.push(value);
          loaded += value.length;
          if (total > 0) {
            onProgress(
              Math.min(75, Math.round((loaded / total) * 75)),
              `جاري تحميل حزمة المصحف (${Math.round(loaded / 1024 / 1024)} MB)...`
            );
          }
        }
      }

      const fullBuf = new Uint8Array(loaded);
      let offset = 0;
      for (const c of chunks) {
        fullBuf.set(c, offset);
        offset += c.length;
      }

      onProgress(80, "جاري فك ضغط السور الـ 114...");
      const entries = unzipSync(fullBuf);
      const mp3Keys = Object.keys(entries).filter((k) => k.endsWith(".mp3"));
      let saved = 0;

      for (const key of mp3Keys) {
        const match = key.match(/(\d{3})\.mp3$/);
        if (!match) continue;
        const surahNum = Number(match[1]);
        if (surahNum >= 1 && surahNum <= 114 && !YASSER_CORE_SURAHS.has(surahNum)) {
          await storeSurahBytes(surahNum, entries[key]);
          saved++;
        }
        onProgress(
          80 + Math.round((saved / Math.max(1, mp3Keys.length)) * 20),
          `تم حفظ ${saved} سورة أوفلاين...`
        );
      }

      localStorage.setItem("athar_yasser_full_offline", "1");
      onProgress(100, "اكتمل تحميل مصحف الشيخ ياسر الدوسري كاملاً!");
      return { totalSaved: saved + YASSER_CORE_SURAHS.size, method: "zip" };
    }
  } catch {
    // Fallback to sequential per-surah download if ZIP release isn't reachable
  }

  const remainingSurahs = Array.from({ length: 114 }, (_, i) => i + 1).filter(
    (n) => !YASSER_CORE_SURAHS.has(n)
  );
  let saved = 0;

  for (const surahNum of remainingSurahs) {
    const pad = padSurah(surahNum);
    onProgress(
      Math.round((saved / remainingSurahs.length) * 100),
      `جاري حفظ سورة ${pad} من 114...`
    );
    const res = await fetch(`${YASSER_MP3_SERVER}/${pad}.mp3`);
    if (res.ok) {
      const buf = new Uint8Array(await res.arrayBuffer());
      await storeSurahBytes(surahNum, buf);
      saved++;
    }
  }

  localStorage.setItem("athar_yasser_full_offline", "1");
  onProgress(100, "تم حفظ المصحف الكامل للعمل بدون إنترنت!");
  return { totalSaved: saved + YASSER_CORE_SURAHS.size, method: "sequential" };
}
