export const SADAQAH_DEDICATION_TEXT =
  "صدقة جارية عن روح أبي سلامة عبدالمهدي وأختي حنان سلامة — نسألكم الدعاء لهما بالرحمة والمغفرة";

export const DECEASED_PRAYERS: string[] = [
  "اللهم اغفر لسلامة عبدالمهدي وحنان سلامة وارحمهما، وعافهما واعف عنهما، وأكرم نزلهما ووسع مدخلهما، واغسلهما بالماء والثلج والبرد.",
  "اللهم آنس وحشتهما في قبرهما، واجعل قبرهما روضة من رياض الجنة، ولا تجعله حفرة من حفر النار.",
  "اللهم ابدلهما داراً خيراً من دارهما وأهلاً خيراً من أهلهما، وأدخلهما الجنة بغير حساب ولا سابقة عذاب.",
  "اللهم اجعل هذا العمل الخيري نوراً لهما في قبرهما، ومغفرةً لذنوبهما، ورفعةً لدرجاتهما في عليين.",
  "اللهم ارحمهما رحمةً تسع السماوات والأرض، واجمعنا بهما في الفردوس الأعلى من الجنة مع النبيين والصديقين والشهداء.",
];

export interface DhikrItem {
  id: string;
  text: string;
  target: number;
  virtue?: string;
}

export type AdhkarCategory =
  | "morning"
  | "evening"
  | "sleep"
  | "after_prayer"
  | "deceased";

export const ADHKAR_CATEGORIES: { id: AdhkarCategory; label: string }[] = [
  { id: "morning", label: "أذكار الصباح" },
  { id: "evening", label: "أذكار المساء" },
  { id: "after_prayer", label: "أذكار بعد الصلاة" },
  { id: "sleep", label: "أذكار النوم" },
  { id: "deceased", label: "أدعية للمتوفى" },
];

export const ADHKAR_DATA: Record<AdhkarCategory, DhikrItem[]> = {
  morning: [
    {
      id: "m1",
      text: "أَصْبَحْنَا وَأَصْبَحَ الْمُلْكُ لِلَّهِ، وَالْحَمْدُ لِلَّهِ، لَا إِلَٰهَ إِلَّا اللَّهُ وَحْدَهُ لَا شَرِيكَ لَهُ، لَهُ الْمُلْكُ وَلَهُ الْحَمْدُ وَهُوَ عَلَى كُلِّ شَيْءٍ قَدِيرٌ.",
      target: 1,
      virtue: "بداية اليوم بتوحيد الله وحمده",
    },
    {
      id: "m2",
      text: "اللَّهُمَّ بِكَ أَصْبَحْنَا، وَبِكَ أَمْسَيْنَا، وَبِكَ نَحْيَا، وَبِكَ نَمُوتُ، وَإِلَيْكَ النُّشُورُ.",
      target: 1,
    },
    {
      id: "m3",
      text: "بِسْمِ اللَّهِ الَّذِي لَا يَضُرُّ مَعَ اسْمِهِ شَيْءٌ فِي الْأَرْضِ وَلَا فِي السَّمَاءِ وَهُوَ السَّمِيعُ الْعَلِيمُ.",
      target: 3,
      virtue: "لم يضره شيء بإذن الله",
    },
    {
      id: "m4",
      text: "سُبْحَانَ اللَّهِ وَبِحَمْدِهِ، عَدَدَ خَلْقِهِ، وَرِضَا نَفْسِهِ، وَزِنَةَ عَرْشِهِ، وَمِدَادَ كَلِمَاتِهِ.",
      target: 3,
    },
    {
      id: "m5",
      text: "أَسْتَغْفِرُ اللَّهَ الْعَظِيمَ وَأَتُوبُ إِلَيْهِ.",
      target: 33,
    },
  ],
  evening: [
    {
      id: "e1",
      text: "أَمْسَيْنَا وَأَمْسَى الْمُلْكُ لِلَّهِ، وَالْحَمْدُ لِلَّهِ، لَا إِلَٰهَ إِلَّا اللَّهُ وَحْدَهُ لَا شَرِيكَ لَهُ، لَهُ الْمُلْكُ وَلَهُ الْحَمْدُ وَهُوَ عَلَى كُلِّ شَيْءٍ قَدِيرٌ.",
      target: 1,
    },
    {
      id: "e2",
      text: "أَعُوذُ بِكَلِمَاتِ اللَّهِ التَّامَّاتِ مِنْ شَرِّ مَا خَلَقَ.",
      target: 3,
      virtue: "حفظ من كل شر في الليل",
    },
    {
      id: "e3",
      text: "اللَّهُمَّ إِنِّي أَسْأَلُكَ الْعَفْوَ وَالْعَافِيَةَ فِي الدُّنْيَا وَالْآخِرَةِ.",
      target: 1,
    },
    {
      id: "e4",
      text: "حَسْبِيَ اللَّهُ لَا إِلَٰهَ إِلَّا هُوَ عَلَيْهِ تَوَكَّلْتُ وَهُوَ رَبُّ الْعَرْشِ الْعَظِيمِ.",
      target: 7,
      virtue: "كفاه الله ما أهمه",
    },
  ],
  after_prayer: [
    { id: "p1", text: "أَسْتَغْفِرُ اللَّهَ", target: 3 },
    {
      id: "p2",
      text: "اللَّهُمَّ أَنْتَ السَّلَامُ وَمِنْكَ السَّلَامُ، تَبَارَكْتَ يَا ذَا الْجَلَالِ وَالْإِكْرَامِ.",
      target: 1,
    },
    { id: "p3", text: "سُبْحَانَ اللَّهِ", target: 33 },
    { id: "p4", text: "الْحَمْدُ لِلَّهِ", target: 33 },
    { id: "p5", text: "اللَّهُ أَكْبَرُ", target: 33 },
    {
      id: "p6",
      text: "لَا إِلَٰهَ إِلَّا اللَّهُ وَحْدَهُ لَا شَرِيكَ لَهُ، لَهُ الْمُلْكُ وَلَهُ الْحَمْدُ وَهُوَ عَلَى كُلِّ شَيْءٍ قَدِيرٌ.",
      target: 1,
    },
  ],
  sleep: [
    {
      id: "s1",
      text: "بِاسْمِكَ اللَّهُمَّ أَمُوتُ وَأَحْيَا.",
      target: 1,
    },
    {
      id: "s2",
      text: "اللَّهُمَّ قِنِي عَذَابَكَ يَوْمَ تَبْعَثُ عِبَادَكَ.",
      target: 3,
    },
    {
      id: "s3",
      text: "سُبْحَانَ اللَّهِ (33) — الْحَمْدُ لِلَّهِ (33) — اللَّهُ أَكْبَرُ (34).",
      target: 1,
    },
  ],
  deceased: DECEASED_PRAYERS.map((text, idx) => ({
    id: `d-${idx + 1}`,
    text,
    target: 1,
    virtue: "صدقة جارية بالدعاء لأبي سلامة عبدالمهدي وأختي حنان سلامة ولموتى المسلمين",
  })),
};

export interface MuezzinOption {
  id: string;
  name: string;
  location: string;
  audioUrl: string;
  standardSound: string;
  fajrSound: string;
}

export const MUEZZIN_OPTIONS: MuezzinOption[] = [
  {
    id: "adel_katib",
    name: "الشيخ عادل كاتب (المسجد النبوي)",
    location: "المدينة المنورة — صدى ساحات الحرم",
    audioUrl: "/audio/adhan-adel-katib.mp3",
    standardSound: "/audio/adhan-adel-katib.mp3",
    fajrSound: "/audio/adhan-adel-katib-fajr.mp3",
  },
  {
    id: "makkah",
    name: "أذان مكة المكرمة",
    location: "المسجد الحرام — مدمج أوفلاين",
    audioUrl: "/offline/audio/adhan-makkah.mp3",
    standardSound: "/offline/audio/adhan-makkah.mp3",
    fajrSound: "/audio/adhan-adel-katib-fajr.mp3",
  },
  {
    id: "madinah",
    name: "أذان المسجد النبوي",
    location: "المدينة المنورة — مدمج أوفلاين",
    audioUrl: "/offline/audio/adhan-madinah.mp3",
    standardSound: "/offline/audio/adhan-madinah.mp3",
    fajrSound: "/audio/adhan-adel-katib-fajr.mp3",
  },
  {
    id: "classic",
    name: "الأذان الكلاسيكي الخاشع",
    location: "أذان أصيل — مدمج أوفلاين",
    audioUrl: "/offline/audio/adhan-egypt.mp3",
    standardSound: "/offline/audio/adhan-egypt.mp3",
    fajrSound: "/offline/audio/adhan-fajr.mp3",
  },
  {
    id: "fajr",
    name: "أذان الفجر — الشيخ عادل كاتب",
    location: "نداء الفجر (الصلاة خير من النوم)",
    audioUrl: "/audio/adhan-adel-katib-fajr.mp3",
    standardSound: "/audio/adhan-adel-katib-fajr.mp3",
    fajrSound: "/audio/adhan-adel-katib-fajr.mp3",
  },
];

export interface RadioStation {
  id: string;
  name: string;
  subtitle: string;
  description: string;
  streamUrl: string;
  fallbackUrls: string[];
}

export const EGYPT_RADIO_STATIONS: RadioStation[] = [
  {
    id: "cairo-quran",
    name: "إذاعة القرآن الكريم",
    subtitle: "البث المباشر المتواصل",
    description:
      "البث المباشر لإذاعة القرآن الكريم — تلاوات خاشعة وبرامج التفسير والفقه على مدار الساعة بدون إعلانات.",
    streamUrl: "https://stream.radiojar.com/8s5u5tpdtwzuv",
    fallbackUrls: [
      "https://n0a.radiojar.com/8s5u5tpdtwzuv?rj-ttl=5&rj-tok=AAABjK",
      "https://Qurango.net/radio/tarateel",
    ],
  },
  {
    id: "tilawah-radio",
    name: "إذاعة دولة التلاوة",
    subtitle: "تلاوات خاشعة 24 ساعة",
    description:
      "بث متواصل لأخشع التلاوات القرآنية بأصوات كبار القراء: الحصري، المنشاوي، عبدالباسط، مصطفى إسماعيل، والطبلاوي.",
    streamUrl: "https://Qurango.net/radio/mahmoud_khalil_alhussary",
    fallbackUrls: [
      "https://Qurango.net/radio/mohammed_siddiq_alminshawi",
      "https://Qurango.net/radio/abdulbasit_abdulsamad",
    ],
  },
];

export interface QuranReciter {
  id: string;
  name: string;
  origin: string;
  edition: string;
  mp3Server: string;
}

export const QURAN_RECITERS: QuranReciter[] = [
  {
    id: "husary",
    name: "محمود خليل الحصري",
    origin: "مرتل متقن",
    edition: "ar.husary",
    mp3Server: "https://server13.mp3quran.net/husr",
  },
  {
    id: "minshawi",
    name: "محمد صديق المنشاوي",
    origin: "تلاوة خاشعة",
    edition: "ar.minshawi",
    mp3Server: "https://server10.mp3quran.net/minsh",
  },
  {
    id: "abdulbasit",
    name: "عبدالباسط عبدالصمد",
    origin: "مرتل",
    edition: "ar.abdulbasitmurattal",
    mp3Server: "https://server7.mp3quran.net/basit",
  },
  {
    id: "mustafa-ismail",
    name: "مصطفى إسماعيل",
    origin: "تلاوة متميزة",
    edition: "ar.husary",
    mp3Server: "https://server8.mp3quran.net/mustafa",
  },
  {
    id: "tablawi",
    name: "محمد محمود الطبلاوي",
    origin: "تلاوة خاشعة",
    edition: "ar.minshawi",
    mp3Server: "https://server12.mp3quran.net/tblawi",
  },
  {
    id: "banna",
    name: "محمود علي البنا",
    origin: "مرتل",
    edition: "ar.husary",
    mp3Server: "https://server8.mp3quran.net/bna",
  },
  {
    id: "refaat",
    name: "محمد رفعت",
    origin: "تراث أصيل",
    edition: "ar.abdulbasitmurattal",
    mp3Server: "https://server14.mp3quran.net/refat",
  },
  {
    id: "naina",
    name: "أحمد نعينع",
    origin: "تلاوة خاشعة",
    edition: "ar.husary",
    mp3Server: "https://server11.mp3quran.net/ahmad_nu",
  },
  {
    id: "alafasy",
    name: "مشاري راشد العفاسي",
    origin: "تلاوة مرتلة",
    edition: "ar.alafasy",
    mp3Server: "https://server8.mp3quran.net/afs",
  },
  {
    id: "maher",
    name: "ماهر المعيقلي",
    origin: "تلاوة مرتلة",
    edition: "ar.mahermuaiqly",
    mp3Server: "https://server12.mp3quran.net/maher",
  },
  {
    id: "dosari",
    name: "ياسر الدوسري",
    origin: "تلاوة خاشعة",
    edition: "ar.alafasy",
    mp3Server: "https://server11.mp3quran.net/yasser",
  },
  {
    id: "qatami",
    name: "ناصر القطامي",
    origin: "تلاوة خاشعة",
    edition: "ar.alafasy",
    mp3Server: "https://server6.mp3quran.net/qtm",
  },
  {
    id: "ghamdi",
    name: "سعد الغامدي",
    origin: "تلاوة مرتلة",
    edition: "ar.alafasy",
    mp3Server: "https://server7.mp3quran.net/s_gmd",
  },
  {
    id: "abbad",
    name: "فارس عباد",
    origin: "تلاوة مرتلة",
    edition: "ar.alafasy",
    mp3Server: "https://server8.mp3quran.net/frs_a",
  },
  {
    id: "abkar",
    name: "إدريس أبكر",
    origin: "تلاوة خاشعة",
    edition: "ar.alafasy",
    mp3Server: "https://server6.mp3quran.net/abkr",
  },
];

export function formatSurahMp3Url(server: string, surahNumber: number): string {
  const padded = String(surahNumber).padStart(3, "0");
  return `${server}/${padded}.mp3`;
}
