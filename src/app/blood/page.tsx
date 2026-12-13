"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { Capacitor } from "@capacitor/core";
import { toPng } from "html-to-image";
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  ResponsiveContainer,
  Cell,
} from "recharts";
import {
  Droplet,
  Search,
  Phone,
  MessageCircle,
  CheckCircle2,
  AlertTriangle,
  Download,
  UserCheck,
  ShieldAlert,
  PauseCircle,
  PlayCircle,
  Award,
  X,
  PlusCircle,
  Mail,
} from "lucide-react";
import { toast } from "sonner";
import {
  BLOOD_TYPES,
  COMPATIBLE_DONORS_FOR_RECIPIENT,
  EGYPT_GOVERNORATES,
  INITIAL_DEMO_DONORS,
  INITIAL_EMERGENCY_REQUESTS,
  getDonorEligibility,
  toEgyptTelLink,
  toEgyptWhatsAppLink,
  type BloodType,
  type DonorProfile,
  type EmergencyRequest,
} from "@/lib/egypt-data";
import { getSupabaseClient, isSupabaseConfigured } from "@/lib/supabase";
import { BrandLogo } from "@/components/BrandLogo";
import { CertificateGenerator } from "@/components/CertificateGenerator";

const PRECHECK_QUESTIONS = [
  "هل عمرك بين 18 و 60 عاماً؟",
  "هل وزنك 50 كجم على الأقل؟",
  "هل مرّ 90 يوماً على آخر مرة تبرعت فيها بالدم (أو لم تتبرع من قبل)؟",
  "هل تتمتع بصحة جيدة اليوم ولا تعاني من حمى أو نزلة برد حادة؟",
  "هل أنت خالٍ من الأمراض المزمنة المانعة للتبرع أو عمليات جراحية خلال آخر 6 أشهر؟",
];

export default function BloodBankPage() {
  const [donors, setDonors] = useState<DonorProfile[]>(INITIAL_DEMO_DONORS);
  const [sosList, setSosList] = useState<EmergencyRequest[]>(INITIAL_EMERGENCY_REQUESTS);

  // Filters
  const [filterBlood, setFilterBlood] = useState<BloodType | "ALL">("ALL");
  const [filterGov, setFilterGov] = useState<string>("ALL");
  const [filterVillage, setFilterVillage] = useState<string>("");
  const [includeCompatible, setIncludeCompatible] = useState<boolean>(true);

  // Auth & Profile state
  const [userEmail, setUserEmail] = useState<string>("");
  const [otpInput, setOtpInput] = useState<string>("");
  const [otpSent, setOtpSent] = useState<boolean>(false);
  const [signedInUserId, setSignedInUserId] = useState<string | null>(null);
  const [authLoading, setAuthLoading] = useState<boolean>(false);
  const [registrationSent, setRegistrationSent] = useState<boolean>(false);

  // Donor form state
  const [myDonorId, setMyDonorId] = useState<string | null>(null);
  const [fullName, setFullName] = useState("");
  const [birthDate, setBirthDate] = useState("");
  const [phone, setPhone] = useState("");
  const [governorate, setGovernorate] = useState(EGYPT_GOVERNORATES[0].name);
  const [cityVillage, setCityVillage] = useState("");
  const [bloodType, setBloodType] = useState<BloodType>("O+");
  const [lastDonationDate, setLastDonationDate] = useState("");
  const [isPaused, setIsPaused] = useState(false);
  const [totalDonations, setTotalDonations] = useState(0);

  // Pre-check modal
  const [preCheckOpen, setPreCheckOpen] = useState(false);
  const [preCheckAnswers, setPreCheckAnswers] = useState<boolean[]>(
    PRECHECK_QUESTIONS.map(() => false)
  );

  // Emergency SOS form
  const [sosOpen, setSosOpen] = useState(false);
  const [sosBlood, setSosBlood] = useState<BloodType>("O-");
  const [sosGov, setSosGov] = useState(EGYPT_GOVERNORATES[0].name);
  const [sosHospital, setSosHospital] = useState("");
  const [sosVillage, setSosVillage] = useState("");
  const [sosPhone, setSosPhone] = useState("");
  const [sosUnits, setSosUnits] = useState(2);
  const [sosNotes, setSosNotes] = useState("");

  // Shareable card refs
  const honorCardRef = useRef<HTMLDivElement>(null);
  const sosCardRefs = useRef<Record<string, HTMLDivElement | null>>({});

  useEffect(() => {
    const loadData = async () => {
      const supabase = getSupabaseClient();
      if (!supabase) {
        const localSaved = localStorage.getItem("athar_my_donor_profile");
        if (localSaved) {
          try {
            const parsed = JSON.parse(localSaved) as DonorProfile;
            setMyDonorId(parsed.id);
            setFullName(parsed.full_name);
            setBirthDate(parsed.birth_date ?? "");
            setPhone(parsed.phone);
            setGovernorate(parsed.governorate);
            setCityVillage(parsed.city_village);
            setBloodType(parsed.blood_type);
            setLastDonationDate(parsed.last_donation_date ?? "");
            setIsPaused(parsed.is_paused);
            setTotalDonations(parsed.total_donations ?? 0);
            setDonors((prev) => [parsed, ...prev.filter((d) => d.id !== parsed.id)]);
          } catch {
            // ignore
          }
        }
        return;
      }

      const [donorsRes, sosRes, sessionRes] = await Promise.all([
        supabase.from("donors").select("*").order("created_at", { ascending: false }),
        supabase
          .from("emergency_requests")
          .select("*")
          .eq("is_fulfilled", false)
          .order("created_at", { ascending: false }),
        supabase.auth.getSession(),
      ]);

      if (donorsRes.data && donorsRes.data.length > 0) {
        setDonors(donorsRes.data as DonorProfile[]);
      }
      if (sosRes.data && sosRes.data.length > 0) {
        setSosList(sosRes.data as EmergencyRequest[]);
      }

      const user = sessionRes.data.session?.user;
      if (user) {
        setSignedInUserId(user.id);
        setUserEmail(user.email ?? "");
        const mine = (donorsRes.data as DonorProfile[] | null)?.find(
          (d) => d.user_id === user.id
        );
        if (mine) {
          setMyDonorId(mine.id);
          setFullName(mine.full_name);
          setBirthDate(mine.birth_date ?? "");
          setPhone(mine.phone);
          setGovernorate(mine.governorate);
          setCityVillage(mine.city_village);
          setBloodType(mine.blood_type);
          setLastDonationDate(mine.last_donation_date ?? "");
          setIsPaused(mine.is_paused);
          setTotalDonations(mine.total_donations ?? 0);
        }
      }
    };

    loadData();
  }, []);

  const handleSendOtp = async () => {
    if (!userEmail.includes("@")) {
      toast.error("الرجاء إدخال بريد إلكتروني صحيح.");
      return;
    }
    const supabase = getSupabaseClient();
    if (!supabase) {
      setOtpSent(true);
      toast.info("الوضع التجريبي المحلي: أدخل أي 6 أرقام لتسجيل الدخول.");
      return;
    }
    setAuthLoading(true);
    const { error } = await supabase.auth.signInWithOtp({
      email: userEmail.trim(),
      options: { shouldCreateUser: true },
    });
    setAuthLoading(false);
    if (error) {
      toast.error(error.message);
      return;
    }
    setOtpSent(true);
    toast.success("تم إرسال رمز التحقق (6 أرقام) إلى بريدك الإلكتروني.");
  };

  const handleVerifyOtp = async () => {
    if (otpInput.trim().length < 6) {
      toast.error("الرجاء إدخال رمز التحقق المكون من 6 أرقام.");
      return;
    }
    const supabase = getSupabaseClient();
    if (!supabase) {
      setSignedInUserId("local-user");
      toast.success("تم تسجيل الدخول بنجاح في الوضع المحلي.");
      return;
    }
    setAuthLoading(true);
    const { data, error } = await supabase.auth.verifyOtp({
      email: userEmail.trim(),
      token: otpInput.trim(),
      type: "email",
    });
    setAuthLoading(false);
    if (error) {
      toast.error("رمز التحقق غير صحيح أو منتهي الصلاحية.");
      return;
    }
    setSignedInUserId(data.user?.id ?? null);
    toast.success("تم تأكيد حسابك بنجاح!");
  };

  const handleFullRegister = async () => {
    if (!fullName.trim() || !phone.trim() || !userEmail.includes("@")) {
      toast.error("يرجى إدخال الاسم الكامل، البريد الإلكتروني الصحيح، ورقم الهاتف المصري.");
      return;
    }

    const supabase = getSupabaseClient();
    if (!supabase) {
      await saveDonorProfile();
      setRegistrationSent(true);
      return;
    }

    setAuthLoading(true);
    const redirectTarget = Capacitor.isNativePlatform()
      ? "com.atharalkhair.app://auth-callback"
      : "https://athar-alkhair-app.vercel.app/blood";

    const randomPass =
      typeof crypto !== "undefined" && crypto.randomUUID
        ? crypto.randomUUID()
        : `Athar_${Date.now()}_${Math.random()}`;

    const { error } = await supabase.auth.signUp({
      email: userEmail.trim(),
      password: randomPass,
      options: {
        emailRedirectTo: redirectTarget,
        data: {
          full_name: fullName.trim(),
          phone: phone.trim(),
          governorate,
          city_village: cityVillage.trim(),
          blood_type: bloodType,
          last_donation_date: lastDonationDate || null,
        },
      },
    });
    setAuthLoading(false);

    if (error) {
      toast.error(error.message);
      return;
    }

    setRegistrationSent(true);
    toast.success("تم إرسال رابط التفعيل إلى بريدك الإلكتروني بنجاح.");
  };

  const saveDonorProfile = async (override?: Partial<DonorProfile>) => {
    if (!fullName.trim() || !phone.trim()) {
      toast.error("يرجى كتابة الاسم الكامل ورقم الهاتف المصري.");
      return;
    }

    const payload: DonorProfile = {
      id: myDonorId ?? `donor-${Date.now()}`,
      user_id: signedInUserId,
      email: userEmail || null,
      full_name: fullName.trim(),
      birth_date: birthDate || null,
      phone: phone.trim(),
      governorate,
      city_village: cityVillage.trim(),
      blood_type: bloodType,
      last_donation_date:
        override?.last_donation_date !== undefined
          ? override.last_donation_date
          : lastDonationDate || null,
      is_paused: override?.is_paused !== undefined ? override.is_paused : isPaused,
      total_donations:
        override?.total_donations !== undefined
          ? override.total_donations
          : totalDonations,
    };

    const supabase = getSupabaseClient();
    if (supabase && signedInUserId) {
      const { data, error } = await supabase
        .from("donors")
        .upsert(
          {
            user_id: signedInUserId,
            email: payload.email,
            full_name: payload.full_name,
            birth_date: payload.birth_date,
            phone: payload.phone,
            governorate: payload.governorate,
            city_village: payload.city_village,
            blood_type: payload.blood_type,
            last_donation_date: payload.last_donation_date,
            is_paused: payload.is_paused,
            total_donations: payload.total_donations,
            updated_at: new Date().toISOString(),
          },
          { onConflict: "user_id" }
        )
        .select()
        .single();

      if (error) {
        toast.error("تعذر الحفظ في قاعدة البيانات: " + error.message);
        return;
      }
      if (data) {
        payload.id = (data as DonorProfile).id;
      }
    } else {
      localStorage.setItem("athar_my_donor_profile", JSON.stringify(payload));
    }

    setMyDonorId(payload.id);
    setDonors((prev) => [payload, ...prev.filter((d) => d.id !== payload.id)]);
    toast.success("تم حفظ بيانات المتبرع بنجاح.");
  };

  const handleDonatedToday = async () => {
    const today = new Date().toISOString().slice(0, 10);
    const nextTotal = totalDonations + 1;
    setLastDonationDate(today);
    setTotalDonations(nextTotal);
    await saveDonorProfile({ last_donation_date: today, total_donations: nextTotal });
    toast.success("جزاك الله خيراً! تم تسجيل تبرعك اليوم وتفعيل فترة الراحة 90 يوماً.");
  };

  const handleTogglePause = async () => {
    const nextPaused = !isPaused;
    setIsPaused(nextPaused);
    await saveDonorProfile({ is_paused: nextPaused });
  };

  const handleCreateSos = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!sosHospital.trim() || !sosPhone.trim()) {
      toast.error("يرجى إدخال اسم المستشفى ورقم التواصل.");
      return;
    }
    const newReq: EmergencyRequest = {
      id: `sos-${Date.now()}`,
      blood_type: sosBlood,
      governorate: sosGov,
      hospital: sosHospital.trim(),
      city_village: sosVillage.trim(),
      contact_phone: sosPhone.trim(),
      units_needed: sosUnits,
      notes: sosNotes.trim(),
      is_fulfilled: false,
      created_at: new Date().toISOString(),
    };

    const supabase = getSupabaseClient();
    if (supabase) {
      const { data, error } = await supabase
        .from("emergency_requests")
        .insert({
          blood_type: newReq.blood_type,
          governorate: newReq.governorate,
          hospital: newReq.hospital,
          city_village: newReq.city_village,
          contact_phone: newReq.contact_phone,
          units_needed: newReq.units_needed,
          notes: newReq.notes,
        })
        .select()
        .single();
      if (!error && data) {
        newReq.id = (data as EmergencyRequest).id;
      }
    }

    setSosList((prev) => [newReq, ...prev]);
    setSosOpen(false);
    setSosHospital("");
    setSosNotes("");
    toast.success("تم نشر نداء الاستغاثة العاجل بنجاح.");
  };

  const downloadElementAsPng = async (el: HTMLElement | null, filename: string) => {
    if (!el) return;
    try {
      const dataUrl = await toPng(el, { cacheBust: true, pixelRatio: 2 });
      const link = document.createElement("a");
      link.download = filename;
      link.href = dataUrl;
      link.click();
      toast.success("تم تحميل البطاقة كصورة PNG للمشاركة.");
    } catch {
      toast.error("تعذر تصدير الصورة حالياً.");
    }
  };

  // Filtered available donors
  const visibleDonors = useMemo(() => {
    const allowedTypes: BloodType[] | null =
      filterBlood === "ALL"
        ? null
        : includeCompatible
        ? COMPATIBLE_DONORS_FOR_RECIPIENT[filterBlood]
        : [filterBlood];

    return donors.filter((d) => {
      const elig = getDonorEligibility(d);
      if (!elig.eligible) return false;
      if (allowedTypes && !allowedTypes.includes(d.blood_type)) return false;
      if (filterGov !== "ALL" && d.governorate !== filterGov) return false;
      if (
        filterVillage.trim() &&
        !`${d.city_village} ${d.governorate}`
          .toLowerCase()
          .includes(filterVillage.trim().toLowerCase())
      ) {
        return false;
      }
      return true;
    });
  }, [donors, filterBlood, filterGov, filterVillage, includeCompatible]);

  // Live Recharts stats
  const chartData = useMemo(() => {
    return BLOOD_TYPES.map((bt) => ({
      bloodType: bt,
      count: donors.filter(
        (d) => d.blood_type === bt && getDonorEligibility(d).eligible
      ).length,
    }));
  }, [donors]);

  const myEligibility = getDonorEligibility({
    last_donation_date: lastDonationDate,
    is_paused: isPaused,
  });

  const allPreCheckPassed = preCheckAnswers.every(Boolean);

  return (
    <div className="space-y-8">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl sm:text-3xl font-extrabold text-[#0B3B2E] dark:text-[#10B981]">
            بنك الدم الخيري
          </h1>
          <p className="text-sm text-stone-600 dark:text-stone-300 mt-1">
            تواصل مباشر مع المتبرعين المتاحين في جميع المحافظات والمناطق
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <button
            onClick={() => setPreCheckOpen(true)}
            className="inline-flex items-center gap-2 rounded-xl border border-stone-300 bg-white hover:bg-stone-100 text-stone-800 text-xs sm:text-sm font-semibold px-4 py-2.5 cursor-pointer"
          >
            <UserCheck className="w-4 h-4 text-[#0F4C3A]" strokeWidth={1.5} />
            <span>فحص الأهلية السريع</span>
          </button>
          <button
            onClick={() => setSosOpen((v) => !v)}
            className="inline-flex items-center gap-2 rounded-xl bg-[#B91C1C] hover:bg-[#991B1B] text-white text-xs sm:text-sm font-bold px-4 py-2.5 cursor-pointer"
          >
            <PlusCircle className="w-4 h-4" strokeWidth={1.5} />
            <span>نشر استغاثة دم عاجلة</span>
          </button>
        </div>
      </div>

      {/* Emergency SOS Board */}
      <section className="space-y-4">
        <div className="flex items-center gap-2 text-[#B91C1C]">
          <ShieldAlert className="w-5 h-5" strokeWidth={1.5} />
          <h2 className="text-lg sm:text-xl font-bold">نداءات الاستغاثة العاجلة</h2>
        </div>

        {sosOpen && (
          <form
            onSubmit={handleCreateSos}
            className="rounded-2xl bg-white border border-[#B91C1C]/30 p-5 space-y-4"
          >
            <h3 className="font-bold text-stone-900">إضافة طلب دم عاجل</h3>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
              <div>
                <label className="block text-xs font-semibold text-stone-600 mb-1">
                  الفصيلة المطلوبة
                </label>
                <select
                  value={sosBlood}
                  onChange={(e) => setSosBlood(e.target.value as BloodType)}
                  className="w-full rounded-xl border border-stone-200 bg-[#FAF8F5] px-3 py-2 text-sm"
                >
                  {BLOOD_TYPES.map((bt) => (
                    <option key={bt} value={bt}>
                      {bt}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-xs font-semibold text-stone-600 mb-1">
                  المحافظة
                </label>
                <select
                  value={sosGov}
                  onChange={(e) => setSosGov(e.target.value)}
                  className="w-full rounded-xl border border-stone-200 bg-[#FAF8F5] px-3 py-2 text-sm"
                >
                  {EGYPT_GOVERNORATES.map((g) => (
                    <option key={g.id} value={g.name}>
                      {g.name}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-xs font-semibold text-stone-600 mb-1">
                  المستشفى / المركز الطبي
                </label>
                <input
                  type="text"
                  required
                  value={sosHospital}
                  onChange={(e) => setSosHospital(e.target.value)}
                  placeholder="مثال: مستشفى الدمرداش"
                  className="w-full rounded-xl border border-stone-200 bg-[#FAF8F5] px-3 py-2 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-stone-600 mb-1">
                  المركز / المنطقة
                </label>
                <input
                  type="text"
                  value={sosVillage}
                  onChange={(e) => setSosVillage(e.target.value)}
                  placeholder="مثال: العباسية"
                  className="w-full rounded-xl border border-stone-200 bg-[#FAF8F5] px-3 py-2 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-stone-600 mb-1">
                  رقم هاتف المرافق
                </label>
                <input
                  type="tel"
                  required
                  value={sosPhone}
                  onChange={(e) => setSosPhone(e.target.value)}
                  placeholder="010xxxxxxxx"
                  className="w-full rounded-xl border border-stone-200 bg-[#FAF8F5] px-3 py-2 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-stone-600 mb-1">
                  عدد الأكياس المطلوبة
                </label>
                <input
                  type="number"
                  min={1}
                  max={20}
                  value={sosUnits}
                  onChange={(e) => setSosUnits(Number(e.target.value) || 1)}
                  className="w-full rounded-xl border border-stone-200 bg-[#FAF8F5] px-3 py-2 text-sm"
                />
              </div>
            </div>
            <input
              type="text"
              value={sosNotes}
              onChange={(e) => setSosNotes(e.target.value)}
              placeholder="ملاحظات إضافية (اختياري)"
              className="w-full rounded-xl border border-stone-200 bg-[#FAF8F5] px-3 py-2 text-sm"
            />
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setSosOpen(false)}
                className="px-4 py-2 rounded-xl border border-stone-200 text-sm cursor-pointer"
              >
                إلغاء
              </button>
              <button
                type="submit"
                className="px-5 py-2 rounded-xl bg-[#B91C1C] text-white text-sm font-bold cursor-pointer"
              >
                نشر الاستغاثة
              </button>
            </div>
          </form>
        )}

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {sosList.map((req) => (
            <div
              key={req.id}
              className="rounded-2xl bg-white border border-stone-200 overflow-hidden shadow-sm"
            >
              {/* Shareable SOS Card Surface */}
              <div
                ref={(el) => {
                  sosCardRefs.current[req.id] = el;
                }}
                className="p-5 bg-white space-y-3"
              >
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <BrandLogo size={28} />
                    <span className="text-xs font-bold text-[#B91C1C] bg-[#B91C1C]/10 px-2.5 py-1 rounded-full">
                      استغاثة دم عاجلة
                    </span>
                  </div>
                  <span
                    dir="ltr"
                    className="text-xl font-extrabold text-white bg-[#B91C1C] px-3 py-1 rounded-xl"
                  >
                    {req.blood_type}
                  </span>
                </div>

                <div>
                  <p className="font-bold text-stone-900 text-base">{req.hospital}</p>
                  <p className="text-xs text-stone-600 mt-0.5">
                    محافظة {req.governorate}
                    {req.city_village ? ` — ${req.city_village}` : ""} • مطلوب{" "}
                    {req.units_needed} كيس دم
                  </p>
                  {req.notes && (
                    <p className="text-xs text-stone-700 mt-2 bg-[#FAF8F5] p-2.5 rounded-xl border border-stone-200">
                      {req.notes}
                    </p>
                  )}
                </div>

                <p className="text-[11px] text-stone-400">
                  منصة أثر الخير • صدقة جارية مجانية وخالية من الإعلانات
                </p>
              </div>

              <div className="px-5 py-3 bg-[#FAF8F5] border-t border-stone-200 flex flex-wrap items-center gap-2">
                <a
                  href={toEgyptTelLink(req.contact_phone)}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-[#0F4C3A] text-white text-xs font-bold px-3 py-2"
                >
                  <Phone className="w-3.5 h-3.5" strokeWidth={1.5} />
                  <span>اتصال</span>
                </a>
                <a
                  href={toEgyptWhatsAppLink(
                    req.contact_phone,
                    `استغاثة دم عاجلة (${req.blood_type}) في ${req.hospital} - ${req.governorate}`
                  )}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1.5 rounded-xl border border-stone-300 bg-white text-stone-800 text-xs font-semibold px-3 py-2"
                >
                  <MessageCircle className="w-3.5 h-3.5 text-[#0F4C3A]" strokeWidth={1.5} />
                  <span>واتساب</span>
                </a>
                <button
                  onClick={() =>
                    downloadElementAsPng(
                      sosCardRefs.current[req.id],
                      `athar-sos-${req.blood_type}.png`
                    )
                  }
                  className="inline-flex items-center gap-1.5 rounded-xl border border-[#C5A059] bg-white text-stone-800 text-xs font-semibold px-3 py-2 mr-auto cursor-pointer"
                >
                  <Download className="w-3.5 h-3.5 text-[#C5A059]" strokeWidth={1.5} />
                  <span>تحميل بطاقة الاستغاثة</span>
                </button>
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* Search & Filter Egypt-Wide Donors + Recharts */}
      <section className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="lg:col-span-2 rounded-2xl bg-white border border-stone-200 p-5 space-y-4">
          <div className="flex items-center justify-between gap-2">
            <h2 className="text-lg font-bold text-[#0F4C3A] flex items-center gap-2">
              <Search className="w-5 h-5" strokeWidth={1.5} />
              <span>البحث عن متبرع في مصر</span>
            </h2>
            <span className="text-xs font-bold text-[#0F4C3A] bg-[#0F4C3A]/10 px-2.5 py-1 rounded-full">
              {visibleDonors.length} متبرع متاح الآن
            </span>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <select
              value={filterBlood}
              onChange={(e) => setFilterBlood(e.target.value as BloodType | "ALL")}
              className="rounded-xl border border-stone-200 bg-[#FAF8F5] px-3 py-2.5 text-sm"
            >
              <option value="ALL">كل فصائل الدم</option>
              {BLOOD_TYPES.map((bt) => (
                <option key={bt} value={bt}>
                  فصيلة {bt}
                </option>
              ))}
            </select>

            <select
              value={filterGov}
              onChange={(e) => setFilterGov(e.target.value)}
              className="rounded-xl border border-stone-200 bg-[#FAF8F5] px-3 py-2.5 text-sm"
            >
              <option value="ALL">كل محافظات مصر (27)</option>
              {EGYPT_GOVERNORATES.map((g) => (
                <option key={g.id} value={g.name}>
                  {g.name}
                </option>
              ))}
            </select>

            <input
              type="text"
              value={filterVillage}
              onChange={(e) => setFilterVillage(e.target.value)}
              placeholder="ابحث بالمركز أو القرية..."
              className="rounded-xl border border-stone-200 bg-[#FAF8F5] px-3 py-2.5 text-sm"
            />
          </div>

          <label className="inline-flex items-center gap-2 text-xs sm:text-sm text-stone-700 cursor-pointer">
            <input
              type="checkbox"
              checked={includeCompatible}
              onChange={(e) => setIncludeCompatible(e.target.checked)}
              className="rounded border-stone-300 text-[#0F4C3A]"
            />
            <span>عرض الفصائل المتوافقة طبياً مع الفصيلة المختارة</span>
          </label>

          {filterBlood !== "ALL" && includeCompatible && (
            <div className="text-xs text-[#0F4C3A] bg-[#0F4C3A]/5 border border-[#0F4C3A]/20 rounded-xl p-2.5">
              الفصائل المتوافقة للتبرع لصاحب فصيلة{" "}
              <strong dir="ltr">{filterBlood}</strong>:{" "}
              <span dir="ltr" className="font-bold">
                {COMPATIBLE_DONORS_FOR_RECIPIENT[filterBlood].join(" • ")}
              </span>
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
            {visibleDonors.map((donor) => (
              <div
                key={donor.id}
                className="rounded-xl border border-stone-200 bg-[#FAF8F5] p-4 flex flex-col justify-between gap-3"
              >
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <p className="font-bold text-stone-900 text-sm">{donor.full_name}</p>
                    <p className="text-xs text-stone-600 mt-0.5">
                      {donor.governorate}
                      {donor.city_village ? ` — ${donor.city_village}` : ""}
                    </p>
                    <span className="inline-flex items-center gap-1 mt-1.5 text-[11px] font-semibold text-[#0F4C3A] bg-[#0F4C3A]/10 px-2 py-0.5 rounded-full">
                      <CheckCircle2 className="w-3 h-3" strokeWidth={1.5} />
                      <span>متاح للتبرع الآن</span>
                    </span>
                  </div>
                  <span
                    dir="ltr"
                    className="text-sm font-extrabold text-white bg-[#B91C1C] px-2.5 py-1 rounded-lg shrink-0"
                  >
                    {donor.blood_type}
                  </span>
                </div>

                <div className="flex items-center gap-2">
                  <a
                    href={toEgyptTelLink(donor.phone)}
                    className="flex-1 inline-flex items-center justify-center gap-1.5 rounded-lg bg-[#0F4C3A] text-white text-xs font-bold py-2"
                  >
                    <Phone className="w-3.5 h-3.5" strokeWidth={1.5} />
                    <span>اتصال</span>
                  </a>
                  <a
                    href={toEgyptWhatsAppLink(
                      donor.phone,
                      `السلام عليكم، وجدت رقمك على منصة أثر الخير للتبرع بالدم في ${donor.governorate}.`
                    )}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="flex-1 inline-flex items-center justify-center gap-1.5 rounded-lg border border-stone-300 bg-white text-stone-800 text-xs font-semibold py-2"
                  >
                    <MessageCircle className="w-3.5 h-3.5 text-[#0F4C3A]" strokeWidth={1.5} />
                    <span>واتساب</span>
                  </a>
                </div>
              </div>
            ))}

            {visibleDonors.length === 0 && (
              <div className="sm:col-span-2 text-center py-8 text-sm text-stone-500">
                لا يوجد متبرعون متاحون حالياً بهذه المواصفات. جرّب البحث في كل المحافظات أو نشر استغاثة عاجلة.
              </div>
            )}
          </div>
        </div>

        {/* Live Recharts Distribution */}
        <div className="rounded-2xl bg-white border border-stone-200 p-5 flex flex-col justify-between">
          <div>
            <h3 className="text-base font-bold text-[#0F4C3A]">
              توزيع المتبرعين المتاحين حسب الفصيلة
            </h3>
            <p className="text-xs text-stone-500 mt-0.5">
              إحصائية حية للمتبرعين الجاهزين طبياً (مضى 90 يوماً فأكثر)
            </p>
          </div>
          <div className="h-64 w-full mt-4" dir="ltr">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={chartData}>
                <XAxis dataKey="bloodType" tick={{ fontSize: 12 }} />
                <YAxis allowDecimals={false} tick={{ fontSize: 12 }} />
                <Tooltip />
                <Bar dataKey="count" radius={[6, 6, 0, 0]}>
                  {chartData.map((entry) => (
                    <Cell
                      key={entry.bloodType}
                      fill={entry.bloodType.includes("-") ? "#B91C1C" : "#0F4C3A"}
                    />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>
      </section>

      {/* Donor Registration / Profile & Honor Card */}
      <section id="donor-auth" className="grid grid-cols-1 lg:grid-cols-3 gap-6 scroll-mt-20">
        <div className="lg:col-span-2 rounded-2xl bg-white border border-stone-200 p-5 sm:p-6 space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="text-lg sm:text-xl font-bold text-[#0F4C3A]">
                حساب المتبرع بالدم (تسجيل دخول برمز OTP)
              </h2>
              <p className="text-xs text-stone-500">
                {isSupabaseConfigured
                  ? "تسجيل دائم بالبريد الإلكتروني بدون كلمة مرور"
                  : "يعمل حالياً بالحفظ المحلي السريع (ويمكن ربطه بـ Supabase لاحقاً)"}
              </p>
            </div>
            <span
              className={`text-xs font-bold px-3 py-1 rounded-full ${
                myEligibility.eligible
                  ? "bg-[#0F4C3A]/10 text-[#0F4C3A]"
                  : "bg-amber-100 text-amber-800"
              }`}
            >
              {myEligibility.label}
            </span>
          </div>

          {!signedInUserId && (
            <div className="rounded-xl bg-[#FAF8F5] border border-stone-200 p-4 space-y-3">
              <div className="flex items-center gap-2 text-xs font-bold text-stone-700">
                <Mail className="w-4 h-4 text-[#0F4C3A]" strokeWidth={1.5} />
                <span>تحقق بالبريد الإلكتروني (اختياري للتعديل الدائم عبر الأجهزة)</span>
              </div>
              <div className="flex flex-col sm:flex-row gap-2">
                <input
                  type="email"
                  value={userEmail}
                  onChange={(e) => setUserEmail(e.target.value)}
                  placeholder="name@gmail.com"
                  className="flex-1 rounded-xl border border-stone-200 bg-white px-3 py-2 text-sm"
                />
                <button
                  type="button"
                  onClick={handleSendOtp}
                  disabled={authLoading}
                  className="rounded-xl bg-[#0F4C3A] text-white text-xs sm:text-sm font-bold px-4 py-2 cursor-pointer"
                >
                  إرسال رمز OTP
                </button>
              </div>
              {otpSent && (
                <div className="flex flex-col sm:flex-row gap-2">
                  <input
                    type="text"
                    value={otpInput}
                    onChange={(e) => setOtpInput(e.target.value)}
                    placeholder="أدخل الرمز المكون من 6 أرقام"
                    className="flex-1 rounded-xl border border-stone-200 bg-white px-3 py-2 text-sm"
                  />
                  <button
                    type="button"
                    onClick={handleVerifyOtp}
                    disabled={authLoading}
                    className="rounded-xl bg-[#C5A059] text-[#1C1917] text-xs sm:text-sm font-bold px-4 py-2 cursor-pointer"
                  >
                    تأكيد الرمز
                  </button>
                </div>
              )}
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-stone-600 mb-1">
                الاسم الكامل
              </label>
              <input
                type="text"
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
                placeholder="الاسم الثلاثي"
                className="w-full rounded-xl border border-stone-200 bg-[#FAF8F5] px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-stone-600 mb-1">
                رقم الموبايل / واتساب (مصر)
              </label>
              <input
                type="tel"
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                placeholder="010xxxxxxxx"
                className="w-full rounded-xl border border-stone-200 bg-[#FAF8F5] px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-stone-600 mb-1">
                المحافظة
              </label>
              <select
                value={governorate}
                onChange={(e) => setGovernorate(e.target.value)}
                className="w-full rounded-xl border border-stone-200 bg-[#FAF8F5] px-3 py-2 text-sm"
              >
                {EGYPT_GOVERNORATES.map((g) => (
                  <option key={g.id} value={g.name}>
                    {g.name}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-semibold text-stone-600 mb-1">
                المركز / المدينة / القرية
              </label>
              <input
                type="text"
                value={cityVillage}
                onChange={(e) => setCityVillage(e.target.value)}
                placeholder="مثال: مركز طلخا"
                className="w-full rounded-xl border border-stone-200 bg-[#FAF8F5] px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-stone-600 mb-1">
                فصيلة الدم
              </label>
              <select
                value={bloodType}
                onChange={(e) => setBloodType(e.target.value as BloodType)}
                className="w-full rounded-xl border border-stone-200 bg-[#FAF8F5] px-3 py-2 text-sm"
              >
                {BLOOD_TYPES.map((bt) => (
                  <option key={bt} value={bt}>
                    {bt}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-semibold text-stone-600 mb-1">
                تاريخ الميلاد
              </label>
              <input
                type="date"
                value={birthDate}
                onChange={(e) => setBirthDate(e.target.value)}
                className="w-full rounded-xl border border-stone-200 bg-[#FAF8F5] px-3 py-2 text-sm"
              />
            </div>
            <div className="sm:col-span-2">
              <label className="block text-xs font-semibold text-stone-600 mb-1">
                تاريخ آخر تبرع بالدم (اتركه فارغاً إذا لم تتبرع من قبل)
              </label>
              <input
                type="date"
                value={lastDonationDate}
                onChange={(e) => setLastDonationDate(e.target.value)}
                className="w-full rounded-xl border border-stone-200 bg-[#FAF8F5] px-3 py-2 text-sm"
              />
            </div>
          </div>

          {registrationSent && (
            <div className="rounded-2xl bg-[#0B3B2E]/10 dark:bg-[#10B981]/15 border border-[#0B3B2E]/30 dark:border-[#10B981]/40 p-4 text-xs sm:text-sm font-semibold text-[#0B3B2E] dark:text-[#10B981] leading-relaxed">
              تم إرسال رابط التفعيل إلى بريدك الإلكتروني بنجاح. افتح بريدك واضغط على الرابط ليتم تحويلك مباشرة إلى حسابك داخل تطبيق أثر الخير.
            </div>
          )}

          <div className="flex flex-wrap items-center gap-2.5 pt-2">
            {!signedInUserId && (
              <button
                type="button"
                onClick={handleFullRegister}
                disabled={authLoading}
                className="rounded-xl bg-[#0B3B2E] dark:bg-[#10B981] text-white dark:text-[#071310] text-sm font-bold px-5 min-h-[44px] cursor-pointer disabled:opacity-60"
              >
                تسجيل
              </button>
            )}
            <button
              type="button"
              onClick={() => saveDonorProfile()}
              className="rounded-xl bg-[#0F4C3A] hover:bg-[#0B3A2C] text-white text-sm font-bold px-5 py-2.5 cursor-pointer"
            >
              حفظ بيانات المتبرع
            </button>
            <button
              type="button"
              onClick={handleDonatedToday}
              className="inline-flex items-center gap-1.5 rounded-xl bg-[#C5A059] hover:bg-[#b58f48] text-[#1C1917] text-sm font-bold px-4 py-2.5 cursor-pointer"
            >
              <CheckCircle2 className="w-4 h-4" strokeWidth={1.5} />
              <span>تبرعت اليوم ✓</span>
            </button>
            <button
              type="button"
              onClick={handleTogglePause}
              className="inline-flex items-center gap-1.5 rounded-xl border border-stone-300 bg-white text-stone-700 text-sm font-semibold px-4 py-2.5 cursor-pointer"
            >
              {isPaused ? (
                <>
                  <PlayCircle className="w-4 h-4 text-[#0F4C3A]" strokeWidth={1.5} />
                  <span>تفعيل التوفر</span>
                </>
              ) : (
                <>
                  <PauseCircle className="w-4 h-4 text-amber-600" strokeWidth={1.5} />
                  <span>غير متاح مؤقتاً</span>
                </>
              )}
            </button>
          </div>
        </div>

        {/* Shareable Donor Honor Card */}
        <div className="rounded-2xl bg-white border border-stone-200 p-5 flex flex-col justify-between gap-4">
          <div
            ref={honorCardRef}
            className="rounded-2xl bg-[#0F4C3A] text-white p-5 space-y-4 text-center border border-[#C5A059]/50"
          >
            <div className="flex items-center justify-between">
              <BrandLogo size={34} />
              <span className="inline-flex items-center gap-1 text-[11px] font-bold bg-[#C5A059] text-[#1C1917] px-2.5 py-1 rounded-full">
                <Award className="w-3.5 h-3.5" strokeWidth={1.5} />
                <span>بطل أثر الخير</span>
              </span>
            </div>
            <div className="space-y-1 py-2">
              <p className="text-xs text-stone-200">فخور بكوني متبرعاً بالدم في مصر</p>
              <p className="text-lg font-extrabold text-white">
                {fullName || "متبرع أثر الخير"}
              </p>
              <p className="text-xs text-[#C5A059]">
                {governorate} {cityVillage ? `— ${cityVillage}` : ""}
              </p>
            </div>
            <div className="flex items-center justify-center gap-4 pt-2 border-t border-white/15 text-xs">
              <span>
                الفصيلة: <strong dir="ltr">{bloodType}</strong>
              </span>
              <span>•</span>
              <span>التبرعات: {totalDonations}</span>
            </div>
          </div>

          <button
            type="button"
            onClick={() =>
              downloadElementAsPng(honorCardRef.current, "athar-alkhair-donor-badge.png")
            }
            className="w-full inline-flex items-center justify-center gap-2 rounded-xl border border-[#0F4C3A] text-[#0F4C3A] hover:bg-[#0F4C3A]/5 text-sm font-bold py-2.5 cursor-pointer"
          >
            <Download className="w-4 h-4" strokeWidth={1.5} />
            <span>تحميل شارة &quot;بطل أثر الخير&quot;</span>
          </button>

          <CertificateGenerator
            type="blood"
            recipientName={fullName}
            bloodType={bloodType}
          />
        </div>
      </section>

      {/* 5-Question Medical Pre-Check Modal */}
      {preCheckOpen && (
        <div className="fixed inset-0 z-50 bg-stone-950/50 flex items-center justify-center p-4">
          <div className="w-full max-w-lg rounded-2xl bg-white border border-stone-200 p-6 space-y-4 shadow-xl">
            <div className="flex items-center justify-between">
              <h3 className="text-lg font-bold text-[#0F4C3A]">
                فحص الأهلية السريع قبل التبرع
              </h3>
              <button
                onClick={() => setPreCheckOpen(false)}
                className="p-1 rounded-lg hover:bg-stone-100 cursor-pointer"
              >
                <X className="w-5 h-5" strokeWidth={1.5} />
              </button>
            </div>

            <div className="space-y-2.5">
              {PRECHECK_QUESTIONS.map((q, idx) => (
                <label
                  key={q}
                  className="flex items-start gap-3 rounded-xl bg-[#FAF8F5] border border-stone-200 p-3 text-xs sm:text-sm cursor-pointer"
                >
                  <input
                    type="checkbox"
                    checked={preCheckAnswers[idx]}
                    onChange={(e) => {
                      const next = [...preCheckAnswers];
                      next[idx] = e.target.checked;
                      setPreCheckAnswers(next);
                    }}
                    className="mt-1 rounded text-[#0F4C3A]"
                  />
                  <span>{q}</span>
                </label>
              ))}
            </div>

            <div
              className={`rounded-xl p-3 text-xs sm:text-sm font-semibold flex items-center gap-2 ${
                allPreCheckPassed
                  ? "bg-[#0F4C3A]/10 text-[#0F4C3A]"
                  : "bg-amber-50 text-amber-800"
              }`}
            >
              {allPreCheckPassed ? (
                <>
                  <CheckCircle2 className="w-4 h-4 shrink-0" strokeWidth={1.5} />
                  <span>مؤهل مبدئياً للتبرع بالدم! تفضل بتسجيل بياناتك أو التوجه لأقرب بنك دم.</span>
                </>
              ) : (
                <>
                  <AlertTriangle className="w-4 h-4 shrink-0" strokeWidth={1.5} />
                  <span>يرجى استيفاء جميع الشروط الخمسة والتأكد مع طبيب بنك الدم قبل التبرع.</span>
                </>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
