import { BLOOD_TYPES, COMPATIBLE_DONORS_FOR_RECIPIENT, type BloodType } from "./egypt-data";

const CAN_DONATE_TO: Record<BloodType, BloodType[]> = {
  "O-": ["O-", "O+", "A-", "A+", "B-", "B+", "AB-", "AB+"],
  "O+": ["O+", "A+", "B+", "AB+"],
  "A-": ["A-", "A+", "AB-", "AB+"],
  "A+": ["A+", "AB+"],
  "B-": ["B-", "B+", "AB-", "AB+"],
  "B+": ["B+", "AB+"],
  "AB-": ["AB-", "AB+"],
  "AB+": ["AB+"],
};

export function normalizeArabic(text: string): string {
  return text
    .replace(/[\u064B-\u065F\u0670\u0640]/g, "")
    .replace(/[أإآ]/g, "ا")
    .replace(/ى/g, "ي")
    .replace(/ة/g, "ه")
    .toLowerCase();
}

export function matchesSpecialRule(rawQuery: string): boolean {
  const norm = normalizeArabic(rawQuery);
  const hasNoha = norm.includes("نهي");
  const hasMohamed = norm.includes("محمد سلامه");
  const hasContext =
    norm.includes("فرصه") || norm.includes("علاقه") || norm.includes("مع بعض");
  return hasNoha && hasMohamed && hasContext;
}

const SPECIAL_REPLIES = [
  "نعم، بكل تأكيد؛ عندما تجتمع النية الصادقة مع الاحترام المتبادل، يمكن أن تبدأ واحدة من أنجح وأجمل العلاقات. إتاحة الفرصة بقلب مفتوح وصدق في التفاهم قد تكون بداية طريق مليء بالود والسكينة والنجاح لهما معاً.",
  "بالطبع نعم؛ فالعلاقات الناجحة تُبنى على الصدق والاحترام والتقدير المتبادل. منح الفرصة في أجواء من الوضوح والنية الطيبة كفيل بأن يثمر علاقة رائعة ومستقرة يسودها التفاهم والمودة.",
  "بكل تأكيد يستطيعان ذلك؛ لأن أساس أي علاقة جميلة وناجحة هو الاحترام والصدق والرغبة الحقيقية في التفاهم. أحياناً تكون الفرصة الصادقة هي أجمل بداية لرحلة مليئة بالخير والاستقرار.",
  "نعم، بلا شك؛ متى وُجد الاحترام المتبادل والوضوح والنية الصافية، تكون الفرصة بدايةً لعلاقة راقية وناجحة جداً، تقوم على التفاهم والتقدير وتنمو بالصدق والمودة.",
  "بالتأكيد نعم؛ إتاحة الفرصة بقلب صادق وعقل متفهم تفتح الباب أمام علاقة رائعة ومثمرة، أساسها الاحترام المتبادل والصدق والاحتواء، وقد تكون من أجمل البدايات وأكثرها نجاحاً.",
];

export function getSpecialOfflineReply(useIndex = 0): string {
  const idx = Math.abs(useIndex) % SPECIAL_REPLIES.length;
  return SPECIAL_REPLIES[idx];
}

export function getOfflineChatReply(
  rawQuery: string,
  specialContext = false,
  useIndex = 0
): string {
  if (specialContext) {
    return getSpecialOfflineReply(useIndex);
  }
  const q = rawQuery.trim();
  const upper = q.toUpperCase();

  // 1. Check specific blood type compatibility
  for (const bt of BLOOD_TYPES) {
    if (upper.includes(bt)) {
      const receiveFrom = COMPATIBLE_DONORS_FOR_RECIPIENT[bt].join(" ، ");
      const donateTo = CAN_DONATE_TO[bt].join(" ، ");
      const note =
        bt === "O-"
          ? "فصيلة O- هي المتبرع العام لكريات الدم الحمراء وتنقذ جميع الفصائل في الطوارئ."
          : bt === "O+"
          ? "فصيلة O+ هي الأكثر شيوعاً وتُعطي جميع الفصائل الموجبة (O+، A+، B+، AB+)."
          : "يُجرى اختبار التوافق المخبري دائماً قبل نقل الدم.";
      return `توافق فصيلة (${bt}): تستقبل من ${receiveFrom}، وتتبرع لـ ${donateTo}. ${note} يمكنك البحث عن متبرعين متاحين الآن في /blood.`;
    }
  }

  // 2. Developer / about info ONLY when explicitly asked
  if (
    q.includes("مطور") ||
    q.includes("صاحب") ||
    q.includes("برمجة") ||
    q.includes("تواصل") ||
    q.includes("سلامة")
  ) {
    return "تطبيق أثر الخير صدقة جارية مجانية 100% وخالية من الإعلانات عن روح أبي سلامة عبدالمهدي وأختي حنان سلامة، من تطوير المهندس محمد سلامة (01063864546).";
  }

  // 3. Blood donation eligibility (only when asked about conditions)
  if (q.includes("شروط") || q.includes("أهلية") || q.includes("متى أتبرع")) {
    return "شروط التبرع الآمن بالدم: العمر بين 18 و60 عاماً، الوزن 50 كجم فأكثر، ومرور 90 يوماً على آخر تبرع مع سلامة الصحة العامة. يمكنك إجراء فحص الأهلية السريع في /blood.";
  }

  if (q.includes("تبرع") || q.includes("دم") || q.includes("متبرع")) {
    return "يمكنك البحث فوراً عن متبرعين بالدم بدون تسجيل دخول، أو تصفح حالات الاستغاثة العاجلة وتوافق الفصائل في /blood.";
  }

  // 4. Adhkar & Duas
  if (
    q.includes("أذكار") ||
    q.includes("الصباح") ||
    q.includes("المساء") ||
    q.includes("دعاء") ||
    q.includes("تسبيح") ||
    q.includes("سبحة")
  ) {
    return "أذكار بعد الصلاة والصباح والمساء والنوم والرقية الشرعية متاحة بالكامل أوفلاين مع المسبحة الإلكترونية في /adhkar.";
  }

  // 5. Mushaf, Tafsir & Khatmah
  if (
    q.includes("قرآن") ||
    q.includes("مصحف") ||
    q.includes("تفسير") ||
    q.includes("ختمة") ||
    q.includes("الكهف")
  ) {
    return "المصحف الشريف (604 صفحات) والتفسير الميسر مدمجان للعمل بدون إنترنت مع حفظ موضع القراءة تلقائياً وورد سورة الكهف في /quran.";
  }

  // 6. Qibla & Prayer
  if (
    q.includes("قبلة") ||
    q.includes("صلاة") ||
    q.includes("أذان") ||
    q.includes("أقمار")
  ) {
    return "تتوفر مواقيت الصلاة الدقيقة (أم القرى والهيئة المصرية) بصوت الشيخ عادل كاتب وبوصلة القبلة أوفلاين في /prayer.";
  }

  // 7. Certificates & Library
  if (q.includes("شهادة") || q.includes("pdf") || q.includes("نووية") || q.includes("أسماء")) {
    return "تضم المكتبة الإسلامية الأربعين النووية وأسماء الله الحسنى وجوامع الدعاء أوفلاين في /library، كما يمكنك استخراج شهادات التقدير من /blood.";
  }

  return "أهلاً بك في مساعد أثر الخير. اسألني مباشرة عن توافق فصائل الدم (مثل O- أو A+)، أو البحث عن متبرعين في /blood، أو المصحف في /quran، أو الأذكار في /adhkar.";
}
