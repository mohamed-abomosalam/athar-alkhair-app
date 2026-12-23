# أثر الخير — صدقة جارية

منصة خيرية وإسلامية شاملة تعمل أوفلاين بالكامل (Next.js + Capacitor Android + Supabase).

## إعداد قاعدة البيانات والحماية (Supabase)
1. نفّذ [`supabase_schema.sql`](supabase_schema.sql) ثم [`supabase_schema_v9.sql`](supabase_schema_v9.sql) داخل **Supabase SQL Editor**.
2. نفّذ [`supabase/security_hardening.sql`](supabase/security_hardening.sql) لتفعيل:
   - سياسات RLS الصارمة على جدول `donors` بحيث لا يُسمح بالإدخال أو التعديل إلا للحسابات المفعّلة بالبريد (`email_confirmed_at IS NOT NULL`).
   - منع تكرار البريد الإلكتروني أو `user_id`.
   - إخفاء أرقام الهواتف في العرض العام `public_donors` عن غير المسجلين.
3. في إعدادات **Supabase Auth > URL Configuration** أضف:
   - `atharalkhair://auth/callback`
   - `https://athar-alkhair-app.vercel.app`
