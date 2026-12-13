# دليل تصدير تطبيق أثر الخير إلى ملف Android APK

هذا الدليل يشرح الخطوات الدقيقة لتحويل مشروع **أثر الخير (Athar Al-Khair)** إلى تطبيق أندرويد أصلي `.apk` باستخدام **Capacitor** مع دعم إشعارات الأذان المحلية (`@capacitor/local-notifications`).

---

## المتطلبات الأساسية
1. **Node.js 20+** و **npm**
2. **Android Studio** (مع Android SDK 34+ و Build-Tools)
3. **Java JDK 17+**

---

## الطريقة الموصى بها (ربط APK بالخادم الإنتاجي لتشغيل `/api/assistant` و Supabase)

بما أن المنصة تحتوي على Route Handler للذكاء الاصطناعي (`/api/assistant`)، فإن أفضل وأسرع طريقة لإصدار `.apk` يعمل بكامل الميزات:

1. انشر التطبيق على **Vercel** أو أي استضافة تدعم Next.js (واحفظ رابط الموقع مثل `https://athar-alkhair.vercel.app`).
2. في ملف `capacitor.config.ts`، أضف رابط الاستضافة داخل `server.url`:
   ```ts
   server: {
     url: "https://athar-alkhair.vercel.app",
     androidScheme: "https",
     cleartext: false,
   }
   ```
3. أضف منصة أندرويد (تُنفذ مرة واحدة فقط):
   ```bash
   npx cap add android
   ```
4. زامن التعديلات وافتح Android Studio:
   ```bash
   npx cap sync android
   npx cap open android
   ```
5. من داخل **Android Studio**:
   - انتظر اكتمال Gradle Sync.
   - اختر من القائمة العلوية: **Build > Build Bundle(s) / APK(s) > Build APK(s)**.
   - ستجد الملف الناتج في:
     `android/app/build/outputs/apk/debug/app-debug.apk`
   - لإصدار نسخة متجر Google Play أو نسخة موقعة رسمياً:
     **Build > Generate Signed Bundle / APK...**

---

## إعداد إشعارات الأذان وأيقونة التطبيق في أندرويد
- تأكد من وضع ملف صوت الأذان في:
  `android/app/src/main/res/raw/adhan.wav`
- لتغيير أيقونة التطبيق الرسمية باستخدام `public/logo.png`:
  ```bash
  npx @capacitor/assets generate --android --iconPath public/logo.png
  ```

---

## تثبيت PWA مباشرة بدون APK (بديل فوري)
- يدعم التطبيق التثبيت الفوري عبر المتصفح على أندرويد (Chrome) و iOS (Safari) من خلال شريط `<PwaInstallBanner />` وملف `public/manifest.json` و `public/sw.js` بدون أي تحذيرات Play Protect.
