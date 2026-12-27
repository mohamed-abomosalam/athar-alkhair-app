import Dexie, { type Table } from "dexie";

export interface OfflineSurahRecord {
  surahNumber: number;
  name: string;
  ayahs: Array<{
    number: number;
    numberInSurah: number;
    text: string;
    tafseer: string;
  }>;
  updatedAt: number;
}

export interface OfflineAudioRecord {
  id: string; // `${reciterId}_${surahNumber}`
  reciterId: string;
  reciterName: string;
  surahNumber: number;
  surahName: string;
  blob: Blob;
  downloadedAt: number;
}

export interface OfflinePrayerScheduleRecord {
  key: string; // `${govId}_${month}_${year}`
  govId: string;
  month: number;
  year: number;
  days: Array<{
    dateKey: string; // DD-MM-YYYY
    hijri: string;
    gregorian: string;
    timings: {
      Fajr: string;
      Sunrise: string;
      Dhuhr: string;
      Asr: string;
      Maghrib: string;
      Isha: string;
    };
  }>;
  updatedAt: number;
}

export interface OfflineJsonCacheRecord {
  key: string;
  payload: unknown;
  updatedAt: number;
}

class AtharOfflineDatabase extends Dexie {
  quranSurahs!: Table<OfflineSurahRecord, number>;
  quranAudio!: Table<OfflineAudioRecord, string>;
  prayerSchedules!: Table<OfflinePrayerScheduleRecord, string>;
  jsonCache!: Table<OfflineJsonCacheRecord, string>;

  constructor() {
    super("AtharAlKhairOfflineDB");
    this.version(1).stores({
      quranSurahs: "surahNumber, updatedAt",
      quranAudio: "id, reciterId, surahNumber, downloadedAt",
      prayerSchedules: "key, govId, month, year",
    });
    this.version(2).stores({
      quranSurahs: "surahNumber, updatedAt",
      quranAudio: "id, reciterId, surahNumber, downloadedAt",
      prayerSchedules: "key, govId, month, year",
      jsonCache: "key, updatedAt",
    });
  }
}

export const offlineDb =
  typeof window !== "undefined" ? new AtharOfflineDatabase() : null;
