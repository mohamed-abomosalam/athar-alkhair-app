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

export function getOfflineChatReply(rawQuery: string): string {
  const q = rawQuery.trim();
  const upper = q.toUpperCase();

  // 1. Check specific blood type compatibility
  for (const bt of BLOOD_TYPES) {
    if (upper.includes(bt)) {
      const receiveFrom = COMPATIBLE_DONORS_FOR_RECIPIENT[bt].join(" ، ");
      const donateTo = CAN_DONATE_TO[bt].join(" ، ");
      return `توافق فصيلة الدم (${bt}):\n• يستقبل بأمان من: ${receiveFrom}\n• يتبرع لـ: ${donateTo}\n\nتنبيه طبي: يُجرى اختبار التوافق المخبري دائماً قبل النقل.`;
    }
  }

  // 2. Blood donation eligibility & tips
  if (
    q.includes("شروط") ||
    q.includes("تبرع") ||
    q.includes("الدم") ||
    q.includes("أهلية") ||
    q.includes("متبرع")
  ) {
    return "شروط ونصائح التبرع بالدم الآمن:\n• العمر بين 18 و 60 عاماً، والوزن 50 كجم على الأقل.\n• مرور 90 يوماً على آخر تبرع بالدم.\n• التمتع بصحة جيدة وتناول وجبة خفيفة وشرب الماء قبل التبرع.\n• يمكنك استخدام «فحص الأهلية السريع» في صفحة بنك الدم وإصدار شهادة PDF بعد التسجيل.";
  }

  // 3. Adhkar & Duas
  if (
    q.includes("أذكار") ||
    q.includes("الصباح") ||
    q.includes("المساء") ||
    q.includes("دعاء") ||
    q.includes("تسبيح") ||
    q.includes("سبحة")
  ) {
    return "أذكار الصباح والمساء والنوم والرقية الشرعية متاحة بالكامل في قسم «الأذكار» بدون إنترنت، مع المسبحة الإلكترونية التفاعلية وعداد التسبيح الدائم.";
  }

  // 4. Mushaf, Tafsir & Khatmah
  if (
    q.includes("قرآن") ||
    q.includes("مصحف") ||
    q.includes("تفسير") ||
    q.includes("ختمة")
  ) {
    return "المصحف الشريف (604 صفحة بالرسم العثماني) والتفسير الميسر لجميع الآيات مدمجان بالكامل في قسم «القرآن» للعمل أوفلاين. اضغط على أي آية لعرض التفسير الميسر فوراً، أو شارك في الختمة الجماعية وأصدر شهادة إتمام الختمة بصيغة PDF.";
  }

  // 5. Qibla & Prayer
  if (
    q.includes("قبلة") ||
    q.includes("صلاة") ||
    q.includes("أذان") ||
    q.includes("أقمار")
  ) {
    return "في قسم «الصلاة» تتوفر مواقيت الصلاة والأذان بالخلفية بصوت الأذان المدمج، وبوصلة القبلة بالأقمار الصناعية (GPS) التي تعمل في أي مكان حتى بدون إنترنت. لأعلى دقة حرّك الهاتف على شكل رقم 8 بعيداً عن المعادن.";
  }

  // 6. Certificates & Library
  if (q.includes("شهادة") || q.includes("pdf") || q.includes("نووية") || q.includes("أسماء")) {
    return "يمكنك إصدار شهادات PDF فاخرة من صفحة «بنك الدم» (شهادة متبرع) أو من تبويب «الختمة الجماعية» في صفحة القرآن، كما تضم «المكتبة الإسلامية» الأربعين النووية وأسماء الله الحسنى الـ 99 وجوامع الدعاء أوفلاين.";
  }

  return "أهلاً بك في مساعد أثر الخير (وضع أوفلاين الذكي). يمكنك سؤالي عن:\n• توافق فصائل الدم الثماني (مثل O+ أو AB-)\n• شروط التبرع بالدم الآمن\n• كيفية استخدام المصحف والتفسير الميسر أوفلاين\n• بوصلة القبلة بالأقمار الصناعية والأذكار وشهادات PDF.";
}
