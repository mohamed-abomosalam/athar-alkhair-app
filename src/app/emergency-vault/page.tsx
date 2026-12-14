"use client";

import { useEffect, useRef, useState } from "react";
import { Capacitor } from "@capacitor/core";
import QRCode from "qrcode";
import {
  ShieldCheck,
  Lock,
  Unlock,
  Download,
  Plus,
  Trash2,
  Smartphone,
} from "lucide-react";
import { toast } from "sonner";
import { BLOOD_TYPES, type BloodType } from "@/lib/egypt-data";

type WallpaperTheme = "emerald" | "obsidian" | "ivory";

interface VaultEntry {
  id: string;
  section: "debts_on_me" | "debts_to_me" | "trusts" | "will";
  title: string;
  details: string;
  createdAt: string;
}

const SECTION_LABELS: Record<VaultEntry["section"], string> = {
  debts_on_me: "ديون عليّ",
  debts_to_me: "ديون لي",
  trusts: "أمانات عندي",
  will: "وصيتي الخاصة",
};

const VAULT_STORAGE_KEY = "athar_encrypted_vault_v9";

async function deriveAesKey(pin: string, salt: Uint8Array): Promise<CryptoKey> {
  const enc = new TextEncoder();
  const keyMaterial = await crypto.subtle.importKey(
    "raw",
    enc.encode(pin),
    "PBKDF2",
    false,
    ["deriveKey"]
  );
  return crypto.subtle.deriveKey(
    {
      name: "PBKDF2",
      salt: salt as BufferSource,
      iterations: 100000,
      hash: "SHA-256",
    },
    keyMaterial,
    { name: "AES-GCM", length: 256 },
    false,
    ["encrypt", "decrypt"]
  );
}

async function encryptVaultData(pin: string, entries: VaultEntry[]): Promise<string> {
  const salt = crypto.getRandomValues(new Uint8Array(16));
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const key = await deriveAesKey(pin, salt);
  const encoded = new TextEncoder().encode(JSON.stringify(entries));
  const cipher = await crypto.subtle.encrypt({ name: "AES-GCM", iv }, key, encoded);

  const pack = {
    salt: Array.from(salt),
    iv: Array.from(iv),
    cipher: Array.from(new Uint8Array(cipher)),
  };
  return JSON.stringify(pack);
}

async function decryptVaultData(pin: string, rawPack: string): Promise<VaultEntry[]> {
  const pack = JSON.parse(rawPack) as {
    salt: number[];
    iv: number[];
    cipher: number[];
  };
  const salt = new Uint8Array(pack.salt);
  const iv = new Uint8Array(pack.iv);
  const cipher = new Uint8Array(pack.cipher);
  const key = await deriveAesKey(pin, salt);
  const plainBuf = await crypto.subtle.decrypt({ name: "AES-GCM", iv }, key, cipher);
  const decoded = new TextDecoder().decode(plainBuf);
  return JSON.parse(decoded) as VaultEntry[];
}

export default function EmergencyVaultPage() {
  const [tab, setTab] = useState<"wallpaper" | "vault">("wallpaper");

  // Lockscreen Wallpaper state
  const [wpTheme, setWpTheme] = useState<WallpaperTheme>("emerald");
  const [wpName, setWpName] = useState("محمد سلامة");
  const [wpBlood, setWpBlood] = useState<BloodType>("O+");
  const [wpAllergies, setWpAllergies] = useState("لا توجد حساسية معروفة");
  const [wpIcePhone, setWpIcePhone] = useState("01063864546");
  const canvasRef = useRef<HTMLCanvasElement>(null);

  // Encrypted Vault state
  const [pin, setPin] = useState("");
  const [unlocked, setUnlocked] = useState(false);
  const [hasExistingVault, setHasExistingVault] = useState(false);
  const [entries, setEntries] = useState<VaultEntry[]>([]);
  const [newSection, setNewSection] = useState<VaultEntry["section"]>("debts_on_me");
  const [newTitle, setNewTitle] = useState("");
  const [newDetails, setNewDetails] = useState("");

  useEffect(() => {
    setHasExistingVault(Boolean(localStorage.getItem(VAULT_STORAGE_KEY)));
  }, []);

  const handleGenerateWallpaper = async () => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    canvas.width = 1080;
    canvas.height = 2340;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    const palette =
      wpTheme === "emerald"
        ? { bg: "#0B4F3B", card: "#122B22", text: "#FFFFFF", accent: "#FDE68A" }
        : wpTheme === "obsidian"
        ? { bg: "#090F0D", card: "#121E1A", text: "#F9FAFB", accent: "#10B981" }
        : { bg: "#F8F7F4", card: "#FFFFFF", text: "#111827", accent: "#0B4F3B" };

    ctx.fillStyle = palette.bg;
    ctx.fillRect(0, 0, 1080, 2340);

    // Leave top 720px clear for phone lockscreen clock/date
    ctx.fillStyle = palette.card;
    ctx.beginPath();
    ctx.roundRect(80, 760, 920, 1180, 48);
    ctx.fill();

    ctx.strokeStyle = palette.accent;
    ctx.lineWidth = 6;
    ctx.stroke();

    ctx.fillStyle = "#B91C1C";
    ctx.beginPath();
    ctx.roundRect(140, 820, 800, 96, 24);
    ctx.fill();

    ctx.fillStyle = "#FFFFFF";
    ctx.font = "bold 42px sans-serif";
    ctx.textAlign = "center";
    ctx.fillText("بطاقة الطوارئ الطبية — أثر الخير", 540, 882);

    ctx.fillStyle = palette.text;
    ctx.font = "bold 54px sans-serif";
    ctx.fillText(wpName || "الاسم", 540, 1020);

    ctx.fillStyle = palette.accent;
    ctx.font = "bold 72px sans-serif";
    ctx.fillText(`فصيلة الدم: ${wpBlood}`, 540, 1135);

    ctx.fillStyle = palette.text;
    ctx.font = "34px sans-serif";
    ctx.fillText(`الحساسية / الحالة: ${wpAllergies}`, 540, 1230);
    ctx.fillText(`هاتف الطوارئ (ICE): ${wpIcePhone}`, 540, 1300);

    const qrPayload = `ATHAR-ICE|NAME:${wpName}|BLOOD:${wpBlood}|ALLERGY:${wpAllergies}|ICE:${wpIcePhone}`;
    const qrDataUrl = await QRCode.toDataURL(qrPayload, { width: 380, margin: 2 });
    const qrImg = new Image();
    await new Promise<void>((resolve) => {
      qrImg.onload = () => resolve();
      qrImg.src = qrDataUrl;
    });
    ctx.drawImage(qrImg, 350, 1370, 380, 380);

    ctx.fillStyle = palette.accent;
    ctx.font = "28px sans-serif";
    ctx.fillText("امسح الرمز للوصول السريع لبيانات الطوارئ", 540, 1820);

    const pngUrl = canvas.toDataURL("image/png");
    if (Capacitor.isNativePlatform()) {
      try {
        const { Filesystem, Directory } = await import("@capacitor/filesystem");
        const { Share } = await import("@capacitor/share");
        const saved = await Filesystem.writeFile({
          path: `athar-lockscreen-ice-${Date.now()}.png`,
          data: pngUrl.split(",")[1],
          directory: Directory.Cache,
        });
        await Share.share({
          title: "خلفية الطوارئ الطبية",
          url: saved.uri,
        });
        toast.success("تم حفظ الخلفية وفتح المشاركة لتعيينها كقفل شاشة!");
        return;
      } catch {
        // fallback below
      }
    }

    const a = document.createElement("a");
    a.download = "athar-lockscreen-emergency.png";
    a.href = pngUrl;
    a.click();
    toast.success("تم تحميل خلفية قفل الشاشة بدقة 1080×2340!");
  };

  const handleUnlockOrCreateVault = async (e: React.FormEvent) => {
    e.preventDefault();
    if (pin.length < 4) {
      toast.error("أدخل رمز PIN من 4 أرقام على الأقل.");
      return;
    }

    const existing = localStorage.getItem(VAULT_STORAGE_KEY);
    if (!existing) {
      const encrypted = await encryptVaultData(pin, []);
      localStorage.setItem(VAULT_STORAGE_KEY, encrypted);
      setEntries([]);
      setHasExistingVault(true);
      setUnlocked(true);
      toast.success("تم إنشاء خزنتك المشفرة محلياً بنجاح!");
      return;
    }

    try {
      const decrypted = await decryptVaultData(pin, existing);
      setEntries(decrypted);
      setUnlocked(true);
      toast.success("تم فك تشفير الخزنة بنجاح.");
    } catch {
      toast.error("رمز PIN غير صحيح.");
    }
  };

  const handleAddEntry = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newTitle.trim()) return;

    const next: VaultEntry[] = [
      {
        id: `v-${Date.now()}`,
        section: newSection,
        title: newTitle.trim(),
        details: newDetails.trim(),
        createdAt: new Date().toISOString(),
      },
      ...entries,
    ];
    setEntries(next);
    const encrypted = await encryptVaultData(pin, next);
    localStorage.setItem(VAULT_STORAGE_KEY, encrypted);
    setNewTitle("");
    setNewDetails("");
    toast.success("تم الحفظ والتشفير محلياً (AES-GCM).");
  };

  const handleDeleteEntry = async (id: string) => {
    const next = entries.filter((item) => item.id !== id);
    setEntries(next);
    const encrypted = await encryptVaultData(pin, next);
    localStorage.setItem(VAULT_STORAGE_KEY, encrypted);
  };

  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-2xl font-extrabold text-[#0B4F3B] dark:text-[#10B981]">
          الطوارئ الطبية وخزنة الوصية
        </h1>
        <p className="text-xs text-stone-600 dark:text-stone-300">
          خلفية قفل شاشة للطوارئ + خزنة مشفرة 100% على جهازك فقط
        </p>
      </div>

      <div className="grid grid-cols-2 rounded-xl bg-white dark:bg-[#121E1A] border border-stone-200 dark:border-[#233830] p-1">
        <button
          type="button"
          onClick={() => setTab("wallpaper")}
          className={`min-h-[44px] rounded-lg text-xs font-bold cursor-pointer ${
            tab === "wallpaper" ? "bg-[#0B4F3B] text-white" : "text-stone-600 dark:text-stone-300"
          }`}
        >
          خلفية قفل الشاشة
        </button>
        <button
          type="button"
          onClick={() => setTab("vault")}
          className={`min-h-[44px] rounded-lg text-xs font-bold cursor-pointer ${
            tab === "vault" ? "bg-[#0B4F3B] text-white" : "text-stone-600 dark:text-stone-300"
          }`}
        >
          خزنة وصيتي وديوني
        </button>
      </div>

      {tab === "wallpaper" ? (
        <div className="rounded-2xl bg-white dark:bg-[#121E1A] border border-stone-200 dark:border-[#233830] p-4 space-y-3.5">
          <div className="flex items-center gap-2 text-sm font-bold text-[#0B4F3B] dark:text-[#10B981]">
            <Smartphone className="w-4 h-4" />
            <span>توليد خلفية قفل شاشة (1080×2340)</span>
          </div>

          <div className="grid grid-cols-3 gap-2">
            {(
              [
                { id: "emerald", label: "زمردي" },
                { id: "obsidian", label: "ليلي" },
                { id: "ivory", label: "كريمي" },
              ] as const
            ).map((t) => (
              <button
                key={t.id}
                type="button"
                onClick={() => setWpTheme(t.id)}
                className={`py-2 rounded-xl text-xs font-bold border cursor-pointer ${
                  wpTheme === t.id
                    ? "bg-[#0B4F3B] text-white border-[#0B4F3B]"
                    : "border-stone-200 dark:border-[#233830]"
                }`}
              >
                {t.label}
              </button>
            ))}
          </div>

          <input
            type="text"
            value={wpName}
            onChange={(e) => setWpName(e.target.value)}
            placeholder="الاسم الكامل"
            className="w-full rounded-xl border border-stone-200 dark:border-[#233830] bg-[#F8F7F4] dark:bg-[#090F0D] px-3 py-2 text-sm"
          />

          <div className="grid grid-cols-2 gap-2">
            <select
              value={wpBlood}
              onChange={(e) => setWpBlood(e.target.value as BloodType)}
              className="rounded-xl border border-stone-200 dark:border-[#233830] bg-[#F8F7F4] dark:bg-[#090F0D] px-3 py-2 text-sm font-bold"
            >
              {BLOOD_TYPES.map((bt) => (
                <option key={bt} value={bt}>
                  فصيلة {bt}
                </option>
              ))}
            </select>
            <input
              type="tel"
              value={wpIcePhone}
              onChange={(e) => setWpIcePhone(e.target.value)}
              placeholder="رقم الطوارئ ICE"
              className="rounded-xl border border-stone-200 dark:border-[#233830] bg-[#F8F7F4] dark:bg-[#090F0D] px-3 py-2 text-sm"
            />
          </div>

          <input
            type="text"
            value={wpAllergies}
            onChange={(e) => setWpAllergies(e.target.value)}
            placeholder="الحساسية أو الأمراض المزمنة"
            className="w-full rounded-xl border border-stone-200 dark:border-[#233830] bg-[#F8F7F4] dark:bg-[#090F0D] px-3 py-2 text-sm"
          />

          <button
            type="button"
            onClick={handleGenerateWallpaper}
            className="w-full inline-flex items-center justify-center gap-2 rounded-xl bg-[#B8860B] text-white text-sm font-bold min-h-[44px] cursor-pointer"
          >
            <Download className="w-4 h-4" />
            <span>إنشاء ومشاركة خلفية القفل PNG</span>
          </button>

          <canvas ref={canvasRef} className="hidden" />
        </div>
      ) : (
        <div className="space-y-4">
          <div className="rounded-2xl bg-[#0B4F3B]/10 dark:bg-[#1A2E27] border border-[#0B4F3B]/30 p-3.5 flex items-center gap-2.5 text-xs text-[#0B4F3B] dark:text-[#6EE7B7]">
            <ShieldCheck className="w-5 h-5 shrink-0" />
            <span>
              <strong>خصوصية مطلقة:</strong> جميع بيانات الوصية والديون مشفرة على جهازك بـ AES-GCM ولا تُرسل لأي خادم. يُنصح بمراجعتها كل 30 يوماً.
            </span>
          </div>

          {!unlocked ? (
            <form
              onSubmit={handleUnlockOrCreateVault}
              className="rounded-2xl bg-white dark:bg-[#121E1A] border border-stone-200 dark:border-[#233830] p-5 space-y-3 text-center"
            >
              <Lock className="w-8 h-8 mx-auto text-[#B8860B]" />
              <h2 className="font-bold text-base">
                {hasExistingVault ? "أدخل رمز PIN لفتح الخزنة" : "أنشئ رمز PIN لحماية خزنتك"}
              </h2>
              <input
                type="password"
                inputMode="numeric"
                minLength={4}
                required
                value={pin}
                onChange={(e) => setPin(e.target.value)}
                placeholder="••••"
                className="w-full rounded-xl border border-stone-200 dark:border-[#233830] bg-[#F8F7F4] dark:bg-[#090F0D] px-3 py-2.5 text-center text-lg tracking-widest"
              />
              <button
                type="submit"
                className="w-full inline-flex items-center justify-center gap-2 rounded-xl bg-[#0B4F3B] text-white text-sm font-bold min-h-[44px] cursor-pointer"
              >
                <Unlock className="w-4 h-4" />
                <span>{hasExistingVault ? "فتح الخزنة" : "إنشاء وفتح الخزنة"}</span>
              </button>
            </form>
          ) : (
            <div className="space-y-4">
              <form
                onSubmit={handleAddEntry}
                className="rounded-2xl bg-white dark:bg-[#121E1A] border border-stone-200 dark:border-[#233830] p-4 space-y-3"
              >
                <select
                  value={newSection}
                  onChange={(e) => setNewSection(e.target.value as VaultEntry["section"])}
                  className="w-full rounded-xl border border-stone-200 dark:border-[#233830] bg-[#F8F7F4] dark:bg-[#090F0D] px-3 py-2 text-sm font-bold"
                >
                  {Object.entries(SECTION_LABELS).map(([k, label]) => (
                    <option key={k} value={k}>
                      {label}
                    </option>
                  ))}
                </select>
                <input
                  type="text"
                  required
                  value={newTitle}
                  onChange={(e) => setNewTitle(e.target.value)}
                  placeholder="العنوان / المبلغ / الشخص"
                  className="w-full rounded-xl border border-stone-200 dark:border-[#233830] bg-[#F8F7F4] dark:bg-[#090F0D] px-3 py-2 text-sm"
                />
                <textarea
                  rows={2}
                  value={newDetails}
                  onChange={(e) => setNewDetails(e.target.value)}
                  placeholder="التفاصيل..."
                  className="w-full rounded-xl border border-stone-200 dark:border-[#233830] bg-[#F8F7F4] dark:bg-[#090F0D] px-3 py-2 text-sm"
                />
                <button
                  type="submit"
                  className="w-full inline-flex items-center justify-center gap-1.5 rounded-xl bg-[#0B4F3B] text-white text-sm font-bold min-h-[44px] cursor-pointer"
                >
                  <Plus className="w-4 h-4" />
                  <span>حفظ وتشفير</span>
                </button>
              </form>

              <div className="space-y-2.5">
                {entries.map((entry) => (
                  <div
                    key={entry.id}
                    className="rounded-2xl bg-white dark:bg-[#121E1A] border border-stone-200 dark:border-[#233830] p-4 flex items-start justify-between gap-3"
                  >
                    <div>
                      <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-[#B8860B]/15 text-[#B8860B] dark:text-[#FDE68A]">
                        {SECTION_LABELS[entry.section]}
                      </span>
                      <p className="font-bold text-sm mt-1">{entry.title}</p>
                      {entry.details && (
                        <p className="text-xs opacity-75 mt-0.5">{entry.details}</p>
                      )}
                    </div>
                    <button
                      type="button"
                      onClick={() => handleDeleteEntry(entry.id)}
                      className="p-2 text-[#B91C1C] cursor-pointer"
                      aria-label="حذف"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
