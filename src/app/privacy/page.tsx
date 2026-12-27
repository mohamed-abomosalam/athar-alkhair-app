import Link from "next/link";
import { ShieldCheck, Lock, HeartHandshake, EyeOff, ArrowRight } from "lucide-react";

export default function PrivacyPolicyPage() {
  return (
    <div className="space-y-6 pb-8">
      <div className="flex items-center justify-between gap-2">
        <h1 className="text-2xl font-extrabold text-[#0B4F3B] dark:text-[#10B981]">
          سياسة الخصوصية وحماية البيانات
        </h1>
        <Link
          href="/blood"
          className="inline-flex items-center gap-1 rounded-xl border border-stone-200 dark:border-[#233830] px-3 py-2 text-xs font-bold"
        >
          <ArrowRight className="w-4 h-4" />
          <span>بنك الدم</span>
        </Link>
      </div>

      <section className="rounded-3xl bg-white dark:bg-[#121E1A] border border-stone-200 dark:border-[#233830] p-6 space-y-5 shadow-sm">
        <div className="flex items-start gap-3">
          <HeartHandshake className="w-6 h-6 text-[#0B4F3B] dark:text-[#10B981] shrink-0 mt-0.5" />
          <div className="space-y-1">
            <h2 className="text-base font-extrabold">1. الغرض الإنساني الحصري لبيانات المتبرعين</h2>
            <p className="text-xs sm:text-sm text-stone-600 dark:text-stone-300 leading-relaxed">
              تُستخدم بيانات المتبرعين بالدم (الاسم، الفصيلة، المدينة/المنطقة، ورقم الهاتف) حصرياً لتسهيل التواصل الإنساني العاجل لإنقاذ المرضى. لا يتم بيع أو تأجير أو مشاركة أي بيانات شخصية لأغراض تجارية أو إعلانية مطلقاً، فالتطبيق مجاني 100% وخالٍ من الإعلانات لوجه الله تعالى.
            </p>
          </div>
        </div>

        <div className="flex items-start gap-3">
          <EyeOff className="w-6 h-6 text-[#0B4F3B] dark:text-[#10B981] shrink-0 mt-0.5" />
          <div className="space-y-1">
            <h2 className="text-base font-extrabold">2. إخفاء الأرقام ومنع الجمع الآلي (Anti-Scraping)</h2>
            <p className="text-xs sm:text-sm text-stone-600 dark:text-stone-300 leading-relaxed">
              تظهر أرقام هواتف المتبرعين مُقنّعة افتراضياً ولا يُسمح بقراءة جدول المتبرعين الكامل أو البريد الإلكتروني أو تاريخ الميلاد عبر الاستعلامات العامة، مع تقييد معدل كشف الرقم الفردي لحماية خصوصية المتبرعين.
            </p>
          </div>
        </div>

        <div className="flex items-start gap-3">
          <Lock className="w-6 h-6 text-[#0B4F3B] dark:text-[#10B981] shrink-0 mt-0.5" />
          <div className="space-y-1">
            <h2 className="text-base font-extrabold">3. التشفير والأذونات الدنيا</h2>
            <p className="text-xs sm:text-sm text-stone-600 dark:text-stone-300 leading-relaxed">
              تتم جميع الاتصالات عبر بروتوكول HTTPS المشفر فقط، ولا يطلب التطبيق أي أذونات حساسة غير ضرورية (لا يقرأ الرسائل، ولا جهات الاتصال، ولا الملفات الخارجية).
            </p>
          </div>
        </div>

        <div className="flex items-start gap-3">
          <ShieldCheck className="w-6 h-6 text-[#0B4F3B] dark:text-[#10B981] shrink-0 mt-0.5" />
          <div className="space-y-1">
            <h2 className="text-base font-extrabold">4. تحكم المتبرع الكامل في بياناته</h2>
            <p className="text-xs sm:text-sm text-stone-600 dark:text-stone-300 leading-relaxed">
              يحق للمتبرع في أي وقت تعديل بياناته، أو تفعيل الإيقاف المؤقت، أو تسجيل تبرعه لتفعيل فترة الراحة الطبية (90 يوماً)، أو التواصل معنا لحذف حسابه نهائياً.
            </p>
          </div>
        </div>
      </section>
    </div>
  );
}
