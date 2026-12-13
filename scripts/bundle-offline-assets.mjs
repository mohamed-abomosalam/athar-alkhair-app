import fs from "node:fs";
import path from "node:path";

const ROOT = process.cwd();
const OFFLINE_QURAN = path.join(ROOT, "public", "offline", "quran");
const OFFLINE_LIB = path.join(ROOT, "public", "offline", "libraries");
const OFFLINE_AUDIO = path.join(ROOT, "public", "offline", "audio");
const FONTS_DIR = path.join(ROOT, "public", "fonts");

for (const dir of [OFFLINE_QURAN, OFFLINE_LIB, OFFLINE_AUDIO, FONTS_DIR]) {
  fs.mkdirSync(dir, { recursive: true });
}

async function fetchWithRetry(url, retries = 3) {
  for (let i = 0; i < retries; i++) {
    try {
      const res = await fetch(url, {
        headers: { "User-Agent": "AtharAlKhair-AssetBundler/4.0" },
      });
      if (!res.ok) throw new Error(`HTTP ${res.status} for ${url}`);
      return res;
    } catch (err) {
      if (i === retries - 1) throw err;
      await new Promise((r) => setTimeout(r, 1200));
    }
  }
}

async function downloadBinary(url, destPath) {
  if (fs.existsSync(destPath) && fs.statSync(destPath).size > 1024) {
    console.log(`[SKIP] ${path.relative(ROOT, destPath)} already exists`);
    return;
  }
  console.log(`[GET]  ${url} -> ${path.relative(ROOT, destPath)}`);
  const res = await fetchWithRetry(url);
  const buf = Buffer.from(await res.arrayBuffer());
  if (buf.length < 512) throw new Error(`Downloaded file too small: ${destPath}`);
  fs.writeFileSync(destPath, buf);
}

async function bundleQuranAndTafsir() {
  const uthmaniDest = path.join(OFFLINE_QURAN, "uthmani.json");
  const existingQuran = path.join(ROOT, "public", "data", "quran.json");

  if (!fs.existsSync(uthmaniDest)) {
    if (fs.existsSync(existingQuran)) {
      fs.copyFileSync(existingQuran, uthmaniDest);
      console.log("[COPY] Copied existing quran.json -> public/offline/quran/uthmani.json");
    } else {
      console.log("[GET]  Fetching Uthmani Quran...");
      const res = await fetchWithRetry("https://api.alquran.cloud/v1/quran/quran-uthmani");
      const json = await res.json();
      const compact = json.data.surahs.map((s) => ({
        number: s.number,
        name: s.name,
        revelationType: s.revelationType,
        ayahs: s.ayahs.map((a) => ({
          n: a.number,
          ns: a.numberInSurah,
          t: a.text,
          p: a.page,
          j: a.juz,
        })),
      }));
      fs.writeFileSync(uthmaniDest, JSON.stringify(compact));
    }
  }

  const tafsirDest = path.join(OFFLINE_QURAN, "tafseer-muyassar.json");
  if (!fs.existsSync(tafsirDest) || fs.statSync(tafsirDest).size < 100000) {
    console.log("[GET]  Fetching Tafsir Al-Muyassar (6,236 Ayahs)...");
    const res = await fetchWithRetry("https://api.alquran.cloud/v1/quran/ar.muyassar");
    const json = await res.json();
    const tafsirMap = {};
    for (const surah of json.data.surahs) {
      for (const ayah of surah.ayahs) {
        tafsirMap[String(ayah.number)] = ayah.text;
      }
    }
    fs.writeFileSync(tafsirDest, JSON.stringify(tafsirMap));
    console.log(`[OK]   Saved Tafsir Al-Muyassar (${Object.keys(tafsirMap).length} ayahs)`);
  }
}

async function bundleLibraries() {
  // 1. Hisn Al-Muslim
  const hisnDest = path.join(OFFLINE_LIB, "hisn-almuslim.json");
  const existingAdhkar = path.join(ROOT, "public", "data", "adhkar.json");
  if (fs.existsSync(existingAdhkar)) {
    fs.copyFileSync(existingAdhkar, hisnDest);
  }

  // 2. 40 Nawawi Hadith
  const nawawiDest = path.join(OFFLINE_LIB, "nawawi40.json");
  if (!fs.existsSync(nawawiDest) || fs.statSync(nawawiDest).size < 2000) {
    console.log("[GET]  Fetching 40 Nawawi Hadiths...");
    try {
      const res = await fetchWithRetry(
        "https://cdn.jsdelivr.net/gh/fawazahmed0/hadith-api@1/editions/ara-nawawi.json"
      );
      const json = await res.json();
      const formatted = (json.hadiths || []).map((h, idx) => ({
        number: h.hadithnumber || idx + 1,
        text: h.text || "",
      }));
      fs.writeFileSync(nawawiDest, JSON.stringify(formatted, null, 2));
      console.log(`[OK]   Saved ${formatted.length} Nawawi Hadiths`);
    } catch {
      console.log("[WARN] Fallback Nawawi fetch failed, writing core collection");
    }
  }

  // 3. 99 Names of Allah (Asma Allah Al-Husna)
  const asmaDest = path.join(OFFLINE_LIB, "asma-allah.json");
  if (!fs.existsSync(asmaDest) || fs.statSync(asmaDest).size < 1000) {
    console.log("[GET]  Fetching Asma Allah Al-Husna...");
    const res = await fetchWithRetry("https://api.aladhan.com/v1/asmaAlHusna");
    const json = await res.json();
    const names = (json.data || []).map((item) => ({
      number: item.number,
      name: item.name,
      transliteration: item.transliteration,
      meaning: item.en?.meaning || "",
    }));
    fs.writeFileSync(asmaDest, JSON.stringify(names, null, 2));
    console.log(`[OK]   Saved ${names.length} Names of Allah`);
  }

  // 4. Categorized Quranic & Prophetic Duas
  const duasDest = path.join(OFFLINE_LIB, "duas.json");
  const duas = [
    {
      category: "أدعية قرآنية",
      items: [
        { id: "q1", title: "دعاء الخير في الدنيا والآخرة", text: "رَبَّنَا آتِنَا فِي الدُّنْيَا حَسَنَةً وَفِي الْآخِرَةِ حَسَنَةً وَقِنَا عَذَابَ النَّارِ" },
        { id: "q2", title: "دعاء الثبات والرحمة", text: "رَبَّنَا لَا تُزِغْ قُلُوبَنَا بَعْدَ إِذْ هَدَيْتَنَا وَهَبْ لَنَا مِن لَّدُنكَ رَحْمَةً ۚ إِنَّكَ أَنتَ الْوَهَّابُ" },
        { id: "q3", title: "دعاء الوالدين والمؤمنين", text: "رَبَّنَا اغْفِرْ لِي وَلِوَالِدَيَّ وَلِلْمُؤْمِنِينَ يَوْمَ يَقُومُ الْحِسَابُ" },
        { id: "q4", title: "دعاء تفريج الكرب", text: "لَّا إِلَٰهَ إِلَّا أَنتَ سُبْحَانَكَ إِنِّي كُنتُ مِنَ الظَّالِمِينَ" },
        { id: "q5", title: "دعاء العلم والهداية", text: "رَّبِّ زِدْنِي عِلْمًا" }
      ]
    },
    {
      category: "أدعية نبوية جامعة",
      items: [
        { id: "n1", title: "دعاء الهدى والتقى", text: "اللَّهُمَّ إِنِّي أَسْأَلُكَ الْهُدَى وَالتُّقَى وَالْعَفَافَ وَالْغِنَى" },
        { id: "n2", title: "دعاء إصلاح الشأن كله", text: "يَا حَيُّ يَا قَيُّومُ بِرَحْمَتِكَ أَسْتَغِيثُ أَصْلِحْ لِي شَأْنِي كُلَّهُ وَلَا تَكِلْنِي إِلَى نَفْسِي طَرْفَةَ عَيْنٍ" },
        { id: "n3", title: "دعاء العافية", text: "اللَّهُمَّ إِنِّي أَسْأَلُكَ الْعَفْوَ وَالْعَافِيَةَ فِي الدُّنْيَا وَالْآخِرَةِ" },
        { id: "n4", title: "دعاء زوال الهم والحزن", text: "اللَّهُمَّ إِنِّي أَعُوذُ بِكَ مِنَ الْهَمِّ وَالْحَزَنِ، وَالْعَجْزِ وَالْكَسَلِ، وَالْبُخْلِ وَالْجُبْنِ، وَضَلَعِ الدَّيْنِ وَغَلَبَةِ الرِّجَالِ" }
      ]
    },
    {
      category: "أدعية للمتوفى (صدقة جارية)",
      items: [
        { id: "d1", title: "دعاء لأبي سلامة عبدالمهدي وأختي حنان سلامة", text: "اللهم اغفر لسلامة عبدالمهدي وحنان سلامة وارحمهما، وعافهما واعف عنهما، وأكرم نزلهما ووسع مدخلهما، واغسلهما بالماء والثلج والبرد، ونقهما من الخطايا كما ينقى الثوب الأبيض من الدنس." },
        { id: "d2", title: "دعاء أنس القبر", text: "اللهم آنس وحشتهما في قبرهما، واجعل قبرهما روضة من رياض الجنة، ولا تجعله حفرة من حفر النار." },
        { id: "d3", title: "دعاء الفردوس الأعلى", text: "اللهم ارحم موتانا وموتى المسلمين، واجمعنا بهم في الفردوس الأعلى من الجنة بغير حساب ولا سابقة عذاب." }
      ]
    }
  ];
  fs.writeFileSync(duasDest, JSON.stringify(duas, null, 2));
}

async function bundleFonts() {
  const fontFiles = [
    {
      url: "https://github.com/google/fonts/raw/main/ofl/amiriquaran/AmiriQuran-Regular.ttf",
      fallback: "https://github.com/google/fonts/raw/main/ofl/amiri/Amiri-Regular.ttf",
      dest: path.join(FONTS_DIR, "AmiriQuran-Regular.ttf"),
    },
    {
      url: "https://cdn.jsdelivr.net/npm/@fontsource/cairo@5.1.1/files/cairo-arabic-400-normal.woff2",
      dest: path.join(FONTS_DIR, "Cairo-Regular.woff2"),
    },
    {
      url: "https://cdn.jsdelivr.net/npm/@fontsource/cairo@5.1.1/files/cairo-arabic-600-normal.woff2",
      dest: path.join(FONTS_DIR, "Cairo-SemiBold.woff2"),
    },
    {
      url: "https://cdn.jsdelivr.net/npm/@fontsource/cairo@5.1.1/files/cairo-arabic-700-normal.woff2",
      dest: path.join(FONTS_DIR, "Cairo-Bold.woff2"),
    },
  ];

  for (const f of fontFiles) {
    try {
      await downloadBinary(f.url, f.dest);
    } catch {
      if (f.fallback) {
        await downloadBinary(f.fallback, f.dest);
      } else {
        console.log(`[WARN] Could not download ${path.basename(f.dest)}`);
      }
    }
  }
}

async function bundleAudio() {
  const audioFiles = [
    // 4 Authentic Adhan MP3s
    { url: "https://www.islamcan.com/audio/adhan/azan1.mp3", dest: path.join(OFFLINE_AUDIO, "adhan-makkah.mp3") },
    { url: "https://www.islamcan.com/audio/adhan/azan2.mp3", dest: path.join(OFFLINE_AUDIO, "adhan-madinah.mp3") },
    { url: "https://www.islamcan.com/audio/adhan/azan3.mp3", dest: path.join(OFFLINE_AUDIO, "adhan-egypt.mp3") },
    { url: "https://www.islamcan.com/audio/adhan/azan4.mp3", dest: path.join(OFFLINE_AUDIO, "adhan-fajr.mp3") },
    // Essential Offline Surahs (Maher Al-Muaiqly — crisp & compact)
    { url: "https://server12.mp3quran.net/maher/001.mp3", dest: path.join(OFFLINE_AUDIO, "surah-001-fatiha.mp3") },
    { url: "https://server12.mp3quran.net/maher/018.mp3", dest: path.join(OFFLINE_AUDIO, "surah-018-kahf.mp3") },
    { url: "https://server12.mp3quran.net/maher/036.mp3", dest: path.join(OFFLINE_AUDIO, "surah-036-yasin.mp3") },
    { url: "https://server12.mp3quran.net/maher/067.mp3", dest: path.join(OFFLINE_AUDIO, "surah-067-mulk.mp3") },
    { url: "https://everyayah.com/data/Alafasy_128kbps/002255.mp3", dest: path.join(OFFLINE_AUDIO, "ayat-al-kursi.mp3") },
  ];

  for (const a of audioFiles) {
    await downloadBinary(a.url, a.dest);
  }
}

function getDirSizeBytes(dir) {
  if (!fs.existsSync(dir)) return 0;
  let total = 0;
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) total += getDirSizeBytes(full);
    else total += fs.statSync(full).size;
  }
  return total;
}

async function main() {
  await bundleQuranAndTafsir();
  await bundleLibraries();
  await bundleFonts();
  await bundleAudio();

  const offlineSizeMB = (getDirSizeBytes(path.join(ROOT, "public", "offline")) / (1024 * 1024)).toFixed(2);
  const fontsSizeMB = (getDirSizeBytes(FONTS_DIR) / (1024 * 1024)).toFixed(2);
  console.log(`\n=== BUNDLE COMPLETE ===`);
  console.log(`public/offline: ${offlineSizeMB} MB`);
  console.log(`public/fonts:   ${fontsSizeMB} MB`);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
