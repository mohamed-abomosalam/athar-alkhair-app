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
    name: "إذاعة القرآن الكريم من القاهرة",
    subtitle: "البث المباشر 24/7",
    description:
      "البث الحي المباشر لإذاعة القرآن الكريم من القاهرة على مدار الساعة بدون انقطاع أو إعلانات.",
    streamUrl: "https://stream.radiojar.com/8s5u5tpdtwzuv",
    fallbackUrls: [
      "https://n0e.radiojar.com/8s5u5tpdtwzuv",
      "https://n0a.radiojar.com/8s5u5tpdtwzuv",
    ],
  },
];

export interface QuranReciter {
  id: string;
  name: string;
  origin: string;
  edition: string;
  mp3Server: string;
  isOfflineCapable: boolean;
}

export const QURAN_RECITERS: QuranReciter[] = [
  {
    id: "yasser",
    name: "الشيخ ياسر الدوسري",
    origin: "مصحف كامل أوفلاين — يعمل بدون إنترنت",
    edition: "ar.alafasy",
    mp3Server: "https://server11.mp3quran.net/yasser",
    isOfflineCapable: true,
  },
  {
    id: "minshawi",
    name: "الشيخ محمد صديق المنشاوي",
    origin: "بث أونلاين فائق الجودة — 114 سورة",
    edition: "ar.minshawi",
    mp3Server: "https://server10.mp3quran.net/minsh",
    isOfflineCapable: false,
  },
];

export interface SahihHadithItem {
  id: string;
  title: string;
  text: string;
  citation: string;
  vocabulary: string;
  meaning: string;
}

export const SAHIH_HADITHS: SahihHadithItem[] = [
  {
    id: "sh-1",
    title: "الأعمال بالنيات",
    text: "إِنَّمَا الأَعْمَالُ بِالنِّيَّاتِ، وَإِنَّمَا لِكُلِّ امْرِئٍ مَا نَوَى، فَمَنْ كَانَتْ هِجْرَتُهُ إِلَى دُنْيَا يُصِيبُهَا أَوْ إِلَى امْرَأَةٍ يَنْكِحُهَا فَهِجْرَتُهُ إِلَى مَا هَاجَرَ إِلَيْهِ.",
    citation: "صحيح البخاري (1) وصحيح مسلم (1907)",
    vocabulary: "امْرِئٍ: إنسان • يُصِيبُهَا: يدركها وينالها",
    meaning: "صلاح الأعمال وقبولها عند الله متوقف على إخلاص النية لله تعالى وحده.",
  },
  {
    id: "sh-2",
    title: "فضل قراءة القرآن وتعلّمه",
    text: "خَيْرُكُمْ مَنْ تَعَلَّمَ القُرْآنَ وَعَلَّمَهُ.",
    citation: "صحيح البخاري (5027)",
    vocabulary: "خَيْرُكُمْ: أفضلكم وأعظمكم قدراً عند الله",
    meaning: "بيان عظم شرف أهل القرآن تعلّماً وتدبّراً وتعليماً للناس.",
  },
  {
    id: "sh-3",
    title: "المؤمن للمؤمن كالبنيان",
    text: "المُؤْمِنُ لِلْمُؤْمِنِ كَالْبُنْيَانِ يَشُدُّ بَعْضُهُ بَعْضاً.",
    citation: "صحيح البخاري (481) وصحيح مسلم (2585)",
    vocabulary: "يَشُدُّ بَعْضُهُ بَعْضاً: يقوّي ويثبّت بعضه بعضاً",
    meaning: "الحث على التكافل والتعاون وإغاثة الملهوفين والتبرع بالدم والصدقات.",
  },
  {
    id: "sh-4",
    title: "تفريج كربات المسلمين",
    text: "مَنْ نَفَّسَ عَنْ مُؤْمِنٍ كُرْبَةً مِنْ كُرَبِ الدُّنْيَا نَفَّسَ اللَّهُ عَنْهُ كُرْبَةً مِنْ كُرَبِ يَوْمِ الْقِيَامَةِ، وَاللَّهُ فِي عَوْنِ الْعَبْدِ مَا كَانَ الْعَبْدُ فِي عَوْنِ أَخِيهِ.",
    citation: "صحيح مسلم (2699)",
    vocabulary: "نَفَّسَ: فرّج وخفّف • كُرْبَةً: شدة ومشقة عظيمة",
    meaning: "الجزاء من جنس العمل؛ فمن سعى في إنقاذ مريض أو تفريج همٍّ أعانه الله في الدنيا والآخرة.",
  },
  {
    id: "sh-5",
    title: "الصدقة الجارية بعد الموت",
    text: "إِذَا مَاتَ الإِنْسَانُ انْقَطَعَ عَمَلُهُ إِلَّا مِنْ ثَلَاثَةٍ: إِلَّا مِنْ صَدَقَةٍ جَارِيَةٍ، أَوْ عِلْمٍ يُنْتَفَعُ بِهِ، أَوْ وَلَدٍ صَالِحٍ يَدْعُو لَهُ.",
    citation: "صحيح مسلم (1631)",
    vocabulary: "صَدَقَةٍ جَارِيَةٍ: وقف خيري يستمر نفعه وثوابه بعد الموت",
    meaning: "أهمية إقامة الصدقات الجارية والدعاء للوالدين والأهل بالرحمة والمغفرة.",
  },
  {
    id: "sh-6",
    title: "الدال على الخير كفاعله",
    text: "مَنْ دَلَّ عَلَى خَيْرٍ فَلَهُ مِثْلُ أَجْرِ فَاعِلِهِ.",
    citation: "صحيح مسلم (1893)",
    vocabulary: "دَلَّ: أرشد وساهم في نشره",
    meaning: "نشر الخير والتطبيقات النافعة ومساعدة المرضى يكتب لصاحبه مثل أجر من عمل به.",
  },
  {
    id: "sh-7",
    title: "أفضل الصيام بعد رمضان",
    text: "أَفْضَلُ الصِّيَامِ بَعْدَ رَمَضَانَ شَهْرُ اللَّهِ الْمُحَرَّمُ، وَأَفْضَلُ الصَّلَاةِ بَعْدَ الْفَرِيضَةِ صَلَاةُ اللَّيْلِ.",
    citation: "صحيح مسلم (1163)",
    vocabulary: "الفريضة: الصلوات الخمس المكتوبة",
    meaning: "الترغيب في صيام التطوع وقيام الليل والمحافظة على النوافل.",
  },
  {
    id: "sh-8",
    title: "صيام ثلاثة أيام من كل شهر",
    text: "يَا أَبَا ذَرٍّ إِذَا صُمْتَ مِنَ الشَّهْرِ ثَلَاثَةَ أَيَّامٍ فَصُمْ ثَلَاثَ عَشْرَةَ وَأَرْبَعَ عَشْرَةَ وَخَمْسَ عَشْرَةَ.",
    citation: "سنن الترمذي (761) والنسائي (2424) — حسنه الألباني",
    vocabulary: "الأيام البيض: ليالي اكتمال القمر (13 و14 و15 هجرياً)",
    meaning: "استحباب صيام الأيام البيض من كل شهر هجري وكونها تعدل صيام الدهر.",
  },
];

export function formatSurahMp3Url(server: string, surahNumber: number): string {
  const padded = String(surahNumber).padStart(3, "0");
  return `${server}/${padded}.mp3`;
}
