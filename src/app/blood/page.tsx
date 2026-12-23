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
  Eye,
  EyeOff,
  LogOut,
  Lock,
} from "lucide-react";
import { toast } from "sonner";
import {
  BLOOD_TYPES,
  COMPATIBLE_DONORS_FOR_RECIPIENT,
  INITIAL_DEMO_DONORS,
  INITIAL_EMERGENCY_REQUESTS,
  getDonorEligibility,
  toEgyptTelLink,
  toEgyptWhatsAppLink,
  type BloodType,
  type DonorProfile,
  type EmergencyRequest,
} from "@/lib/egypt-data";
import {
  getSupabaseClient,
  withSupabaseRetry,
  sanitizeNetworkError,
} from "@/lib/supabase";
import {
  isDisposableEmail,
  DISPOSABLE_EMAIL_ERROR_AR,
  isStrongPassword,
  isValidEgyptPhone,
  isValidBloodType,
  sanitizeText,
} from "@/lib/validation";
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

  // Auth Gate state: explicit 'login' | 'register' | 'verify_otp'
  const [authMode, setAuthMode] = useState<"login" | "register" | "verify_otp">("register");
  const [signedInUserId, setSignedInUserId] = useState<string | null>(null);
  const [authLoading, setAuthLoading] = useState<boolean>(false);
  const [registrationSent, setRegistrationSent] = useState<boolean>(false);
  const [resendCooldown, setResendCooldown] = useState<number>(0);
  const [otpToken, setOtpToken] = useState<string>("");
  const [failCooldownUntil, setFailCooldownUntil] = useState<number>(0);

  // Login fields
  const [loginIdentifier, setLoginIdentifier] = useState("");
  const [loginPassword, setLoginPassword] = useState("");
  const [showLoginPass, setShowLoginPass] = useState(false);

  // Mandatory Single-Step Registration Fields (Exact Order)
  const [fullName, setFullName] = useState("");
  const [username, setUsername] = useState("");
  const [usernameError, setUsernameError] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [phone, setPhone] = useState("");
  const [birthDate, setBirthDate] = useState("");
  const [bloodType, setBloodType] = useState<BloodType>("O+");
  const [cityVillage, setCityVillage] = useState("");
  const [userEmail, setUserEmail] = useState("");

  // Donor profile extra fields
  const [myDonorId, setMyDonorId] = useState<string | null>(null);
  const [lastDonationDate, setLastDonationDate] = useState("");
  const [isPaused, setIsPaused] = useState(false);
  const [totalDonations, setTotalDonations] = useState(0);
  const [livesSavedCount, setLivesSavedCount] = useState(0);
  const [respondedIds, setRespondedIds] = useState<Record<string, boolean>>({});
  const [sosResponses, setSosResponses] = useState<Record<string, number>>({});
  const [geoRadarEnabled, setGeoRadarEnabled] = useState(false);

  // Filters
  const [filterBlood, setFilterBlood] = useState<BloodType | "ALL">("ALL");
  const [filterCity, setFilterCity] = useState<string>("");
  const [includeCompatible, setIncludeCompatible] = useState<boolean>(true);

  // Pre-check modal
  const [preCheckOpen, setPreCheckOpen] = useState(false);
  const [preCheckAnswers, setPreCheckAnswers] = useState<boolean[]>(
    PRECHECK_QUESTIONS.map(() => false)
  );

  // Emergency SOS form
  const [sosOpen, setSosOpen] = useState(false);
  const [sosBlood, setSosBlood] = useState<BloodType>("O-");
  const [sosHospital, setSosHospital] = useState("");
  const [sosCity, setSosCity] = useState("");
  const [sosPhone, setSosPhone] = useState("");
  const [sosUnits, setSosUnits] = useState(2);
  const [sosNotes, setSosNotes] = useState("");

  const honorCardRef = useRef<HTMLDivElement>(null);
  const sosCardRefs = useRef<Record<string, HTMLDivElement | null>>({});

  // 60-second resend cooldown timer
  useEffect(() => {
    if (resendCooldown <= 0) return;
    const t = setInterval(() => {
      setResendCooldown((prev) => (prev <= 1 ? 0 : prev - 1));
    }, 1000);
    return () => clearInterval(t);
  }, [resendCooldown]);

  useEffect(() => {
    const hydrateFromProfile = (p: DonorProfile & { username?: string }) => {
      setMyDonorId(p.id);
      setFullName(p.full_name);
      setUsername(p.username ?? "");
      setBirthDate(p.birth_date ?? "");
      setPhone(p.phone);
      setCityVillage(p.city_village);
      setBloodType(p.blood_type);
      setLastDonationDate(p.last_donation_date ?? "");
      setIsPaused(p.is_paused);
      setTotalDonations(p.total_donations ?? 0);
    };

    const loadData = async () => {
      // Instant restore from persistent profile cache
      const cachedProfileRaw =
        localStorage.getItem("athar_alkhair_profile_v1") ??
        localStorage.getItem("athar_my_donor_profile");
      if (cachedProfileRaw) {
        try {
          const parsed = JSON.parse(cachedProfileRaw) as DonorProfile & { username?: string };
          if (parsed.user_id) {
            setSignedInUserId(parsed.user_id);
            hydrateFromProfile(parsed);
            setDonors((prev) => [parsed, ...prev.filter((d) => d.id !== parsed.id)]);
          }
        } catch {
          // ignore
        }
      }

      const supabase = getSupabaseClient();
      if (!supabase) return;

      try {
        const [donorsRes, sosRes, sessionRes] = await withSupabaseRetry(() =>
          Promise.all([
            supabase.from("donors").select("*").order("created_at", { ascending: false }),
            supabase
              .from("emergency_requests")
              .select("*")
              .eq("is_fulfilled", false)
              .order("created_at", { ascending: false }),
            supabase.auth.getSession(),
          ])
        );

        if (donorsRes.data && donorsRes.data.length > 0) {
          setDonors(donorsRes.data as DonorProfile[]);
        }
        if (sosRes.data && sosRes.data.length > 0) {
          setSosList(sosRes.data as EmergencyRequest[]);
        }

        const user = sessionRes.data.session?.user;
        if (user && user.email_confirmed_at) {
          setSignedInUserId(user.id);
          setUserEmail(user.email ?? "");
          const mine = (donorsRes.data as (DonorProfile & { username?: string })[] | null)?.find(
            (d) => d.user_id === user.id
          );
          if (mine) {
            hydrateFromProfile(mine);
            localStorage.setItem("athar_alkhair_profile_v1", JSON.stringify(mine));
          }
        }
      } catch {
        // Keep cached offline data silently
      }
    };

    loadData();

    const supabase = getSupabaseClient();
    if (!supabase) return;
    const { data: sub } = supabase.auth.onAuthStateChange(async (event, session) => {
      if ((event === "SIGNED_IN" || event === "TOKEN_REFRESHED") && session?.user) {
        if (!session.user.email_confirmed_at) return;
        setSignedInUserId(session.user.id);
        setUserEmail(session.user.email ?? "");
        try {
          const { data: mine } = await supabase
            .from("donors")
            .select("*")
            .eq("user_id", session.user.id)
            .maybeSingle();
          if (mine) {
            hydrateFromProfile(mine as DonorProfile & { username?: string });
            localStorage.setItem("athar_alkhair_profile_v1", JSON.stringify(mine));
          }
        } catch {
          // ignore
        }
      } else if (event === "SIGNED_OUT") {
        setSignedInUserId(null);
        localStorage.removeItem("athar_alkhair_profile_v1");
      }
    });

    return () => sub.subscription.unsubscribe();
  }, []);

  const checkUsernameUnique = async (nameToCheck: string): Promise<boolean> => {
    const clean = nameToCheck.trim();
    if (clean.length < 3) return false;

    const supabase = getSupabaseClient();
    if (!supabase) return true;

    try {
      const { data, error } = await supabase.rpc("check_username_available", {
        p_username: clean,
      });
      if (!error && typeof data === "boolean") {
        if (!data) {
          setUsernameError("اسم المستخدم هذا مستخدم من قبل، يرجى اختيار اسم آخر");
        } else {
          setUsernameError("");
        }
        return data;
      }
    } catch {
      // fallback
    }
    return true;
  };

  const handleRegister = async (e: React.FormEvent) => {
    e.preventDefault();
    if (Date.now() < failCooldownUntil) {
      toast.error("يرجى الانتظار بضع ثوانٍ قبل إعادة المحاولة.");
      return;
    }

    const cleanName = sanitizeText(fullName);
    const cleanUsername = sanitizeText(username);
    const cleanCity = sanitizeText(cityVillage);
    const cleanEmail = userEmail.trim().toLowerCase();
    const cleanPhone = phone.trim();

    if (!cleanName || !cleanUsername || !birthDate || !cleanCity || !cleanEmail.includes("@")) {
      toast.error("يرجى استيفاء جميع الحقول المطلوبة بشكل صحيح.");
      return;
    }

    if (isDisposableEmail(cleanEmail)) {
      toast.error(DISPOSABLE_EMAIL_ERROR_AR);
      return;
    }

    if (!isStrongPassword(password)) {
      toast.error("كلمة المرور يجب أن تكون 8 أحرف على الأقل وتحتوي على حروف وأرقام.");
      return;
    }

    if (!isValidEgyptPhone(cleanPhone)) {
      toast.error("يرجى إدخال رقم هاتف مصري صحيح يبدأ بـ 010 أو 011 أو 012 أو 015 (11 رقماً).");
      return;
    }

    if (!isValidBloodType(bloodType)) {
      toast.error("يرجى اختيار فصيلة دم صحيحة.");
      return;
    }

    setAuthLoading(true);
    const available = await checkUsernameUnique(cleanUsername);
    if (!available) {
      setAuthLoading(false);
      setFailCooldownUntil(Date.now() + 5000);
      toast.error("اسم المستخدم هذا مستخدم من قبل، يرجى اختيار اسم آخر");
      return;
    }

    const supabase = getSupabaseClient();
    if (!supabase) {
      const localProfile: DonorProfile & { username: string } = {
        id: `donor-${Date.now()}`,
        user_id: "local-user",
        username: cleanUsername,
        email: cleanEmail,
        full_name: cleanName,
        birth_date: birthDate,
        phone: cleanPhone,
        governorate: cleanCity,
        city_village: cleanCity,
        blood_type: bloodType,
        last_donation_date: null,
        is_paused: false,
        total_donations: 0,
      };
      localStorage.setItem("athar_alkhair_profile_v1", JSON.stringify(localProfile));
      setMyDonorId(localProfile.id);
      setDonors((prev) => [localProfile, ...prev]);
      setAuthLoading(false);
      setLoginIdentifier(cleanEmail);
      setRegistrationSent(true);
      setResendCooldown(60);
      setAuthMode("login");
      toast.success("تم إنشاء حسابك بنجاح! يرجى تسجيل الدخول.");
      return;
    }

    const redirectTarget = Capacitor.isNativePlatform()
      ? "atharalkhair://auth/callback"
      : window.location.origin;

    try {
      const { data, error } = await withSupabaseRetry(() =>
        supabase.auth.signUp({
          email: cleanEmail,
          password,
          options: {
            emailRedirectTo: redirectTarget,
            data: {
              full_name: cleanName,
              username: cleanUsername,
              phone: cleanPhone,
              birth_date: birthDate,
              blood_type: bloodType,
              city_village: cleanCity,
              governorate: cleanCity,
            },
          },
        })
      );
      setAuthLoading(false);

      if (error) {
        setFailCooldownUntil(Date.now() + 5000);
        toast.error(sanitizeNetworkError(error));
        return;
      }

      if (data.session && data.user && data.user.email_confirmed_at) {
        setSignedInUserId(data.user.id);
        const profileRow = {
          user_id: data.user.id,
          username: cleanUsername,
          email: cleanEmail,
          full_name: cleanName,
          birth_date: birthDate,
          phone: cleanPhone,
          governorate: cleanCity,
          city_village: cleanCity,
          blood_type: bloodType,
          is_available: true,
        };
        await supabase.from("donors").upsert(profileRow, { onConflict: "user_id" });
        localStorage.setItem("athar_alkhair_profile_v1", JSON.stringify(profileRow));
        toast.success("تم التسجيل والدخول بنجاح!");
        return;
      }

      // Immediately unmount registration and switch to login view with pre-filled email
      setLoginIdentifier(cleanEmail);
      setRegistrationSent(true);
      setResendCooldown(60);
      setAuthMode("login");
      toast.success("تم إنشاء حسابك بنجاح! تفقد بريدك الإلكتروني لتفعيل الحساب.");
    } catch (err) {
      setAuthLoading(false);
      setFailCooldownUntil(Date.now() + 5000);
      toast.error(sanitizeNetworkError(err));
    }
  };

  const handleResendConfirmation = async () => {
    if (resendCooldown > 0) return;
    const targetEmail = (loginIdentifier.includes("@") ? loginIdentifier : userEmail).trim();
    if (!targetEmail.includes("@")) {
      toast.error("يرجى إدخال بريدك الإلكتروني لإعادة إرسال رسالة التفعيل.");
      return;
    }
    const supabase = getSupabaseClient();
    if (!supabase) return;

    try {
      setResendCooldown(60);
      const { error } = await withSupabaseRetry(() =>
        supabase.auth.resend({
          type: "signup",
          email: targetEmail,
          options: {
            emailRedirectTo: Capacitor.isNativePlatform()
              ? "atharalkhair://auth/callback"
              : window.location.origin,
          },
        })
      );
      if (error) {
        toast.error(sanitizeNetworkError(error));
      } else {
        toast.success("تمت إعادة إرسال رسالة التفعيل إلى بريدك الإلكتروني.");
      }
    } catch (err) {
      toast.error(sanitizeNetworkError(err));
    }
  };

  const handleVerifySignupOtp = async (e: React.FormEvent) => {
    e.preventDefault();
    const targetEmail = (loginIdentifier.includes("@") ? loginIdentifier : userEmail).trim();
    if (!targetEmail.includes("@") || otpToken.trim().length < 6) {
      toast.error("يرجى إدخال البريد الإلكتروني ورمز التفعيل المكون من 6 أرقام.");
      return;
    }
    const supabase = getSupabaseClient();
    if (!supabase) return;

    setAuthLoading(true);
    try {
      const { data, error } = await withSupabaseRetry(() =>
        supabase.auth.verifyOtp({
          email: targetEmail,
          token: otpToken.trim(),
          type: "signup",
        })
      );
      setAuthLoading(false);

      if (error || !data.user) {
        setFailCooldownUntil(Date.now() + 5000);
        toast.error("رمز التفعيل غير صحيح أو منتهي الصلاحية.");
        return;
      }

      setSignedInUserId(data.user.id);
      setUserEmail(data.user.email ?? targetEmail);
      toast.success("تم تفعيل حسابك وتسجيل دخولك بنجاح!");
    } catch (err) {
      setAuthLoading(false);
      toast.error(sanitizeNetworkError(err));
    }
  };

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    if (Date.now() < failCooldownUntil) {
      toast.error("يرجى الانتظار بضع ثوانٍ قبل إعادة المحاولة.");
      return;
    }
    if (!loginIdentifier.trim() || !loginPassword) {
      toast.error("يرجى إدخال اسم المستخدم أو البريد الإلكتروني وكلمة المرور.");
      return;
    }

    const supabase = getSupabaseClient();
    if (!supabase) {
      const cached = localStorage.getItem("athar_alkhair_profile_v1");
      if (cached) {
        setSignedInUserId("local-user");
        toast.success("تم تسجيل الدخول بنجاح!");
        return;
      }
      toast.error("تعذّر الاتصال بالخادم حالياً، يرجى التحقق من اتصال الإنترنت.");
      return;
    }

    setAuthLoading(true);
    try {
      let emailToUse = loginIdentifier.trim();
      if (!emailToUse.includes("@")) {
        const { data: resolvedEmail } = await withSupabaseRetry(() =>
          Promise.resolve(
            supabase.rpc("get_email_by_username", { p_username: emailToUse })
          )
        );
        if (!resolvedEmail) {
          setAuthLoading(false);
          setFailCooldownUntil(Date.now() + 5000);
          toast.error("اسم المستخدم غير موجود.");
          return;
        }
        emailToUse = String(resolvedEmail);
      }

      const { data, error } = await withSupabaseRetry(() =>
        supabase.auth.signInWithPassword({
          email: emailToUse,
          password: loginPassword,
        })
      );
      setAuthLoading(false);

      if (error) {
        setFailCooldownUntil(Date.now() + 5000);
        if (error.message.toLowerCase().includes("email not confirmed")) {
          setRegistrationSent(true);
        }
        toast.error(sanitizeNetworkError(error));
        return;
      }

      if (!data.user || !data.user.email_confirmed_at) {
        await supabase.auth.signOut();
        setRegistrationSent(true);
        toast.error("يرجى تفعيل بريدك الإلكتروني أولاً قبل تسجيل الدخول.");
        return;
      }

      setSignedInUserId(data.user.id);
      setUserEmail(data.user.email ?? emailToUse);
      toast.success("مرحباً بعودتك في بنك الدم الخيري!");
    } catch (err) {
      setAuthLoading(false);
      setFailCooldownUntil(Date.now() + 5000);
      toast.error(sanitizeNetworkError(err));
    }
  };

  const handleLogout = async () => {
    const supabase = getSupabaseClient();
    if (supabase) {
      await supabase.auth.signOut();
    }
    localStorage.removeItem("athar_alkhair_profile_v1");
    localStorage.removeItem("athar_my_donor_profile");
    setSignedInUserId(null);
    setMyDonorId(null);
    setAuthMode("login");
    toast.success("تم تسجيل الخروج بنجاح.");
  };

  const saveDonorProfile = async (override?: Partial<DonorProfile>) => {
    if (!fullName.trim() || !phone.trim()) {
      toast.error("يرجى كتابة الاسم الكامل ورقم الهاتف.");
      return;
    }

    const payload: DonorProfile = {
      id: myDonorId ?? `donor-${Date.now()}`,
      user_id: signedInUserId,
      email: userEmail || null,
      full_name: fullName.trim(),
      birth_date: birthDate || null,
      phone: phone.trim(),
      governorate: cityVillage.trim(),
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
    if (supabase && signedInUserId && signedInUserId !== "local-user") {
      const { data, error } = await supabase
        .from("donors")
        .upsert(
          {
            user_id: signedInUserId,
            username: username.trim() || null,
            email: payload.email,
            full_name: payload.full_name,
            birth_date: payload.birth_date,
            phone: payload.phone,
            governorate: payload.governorate,
            city_village: payload.city_village,
            blood_type: payload.blood_type,
            last_donation_date: payload.last_donation_date,
            is_paused: payload.is_paused,
            is_available: !payload.is_paused,
            total_donations: payload.total_donations,
            updated_at: new Date().toISOString(),
          },
          { onConflict: "user_id" }
        )
        .select()
        .single();

      if (error) {
        toast.error("تعذر الحفظ: " + error.message);
        return;
      }
      if (data) payload.id = (data as DonorProfile).id;
    } else {
      localStorage.setItem("athar_my_donor_profile", JSON.stringify({ ...payload, username }));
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
      governorate: sosCity.trim() || "عام",
      hospital: sosHospital.trim(),
      city_village: sosCity.trim(),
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

  const handleOnMyWay = async (req: EmergencyRequest) => {
    if (respondedIds[req.id]) return;
    const currentCount = sosResponses[req.id] ?? 0;
    const nextCount = currentCount + 1;
    setRespondedIds((prev) => ({ ...prev, [req.id]: true }));
    setSosResponses((prev) => ({ ...prev, [req.id]: nextCount }));
    setLivesSavedCount((c) => c + 1);

    const supabase = getSupabaseClient();
    if (supabase) {
      await supabase.rpc("respond_to_blood_request", {
        p_request_id: req.id,
        p_donor_name: fullName || "متبرع أثر الخير",
        p_donor_phone: phone || "",
      });
    }

    if (nextCount >= req.units_needed) {
      setSosList((prev) => prev.filter((item) => item.id !== req.id));
      toast.success("اكتمل العدد المطلوب لهذه الاستغاثة بحمد الله! جزاك الله خيراً.");
    } else {
      toast.success("بارك الله فيك! تم تسجيل انطلاقك (أنا في الطريق الآن).");
    }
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
      if (
        filterCity.trim() &&
        !`${d.city_village} ${d.governorate}`
          .toLowerCase()
          .includes(filterCity.trim().toLowerCase())
      ) {
        return false;
      }
      return true;
    });
  }, [donors, filterBlood, filterCity, includeCompatible]);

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

  // STRICT AUTH GATE FOR UNAUTHENTICATED USERS
  if (!signedInUserId) {
    return (
      <div className="max-w-2xl mx-auto space-y-6">
        <div className="rounded-3xl bg-white dark:bg-[#121E1A] border border-stone-200 dark:border-[#233830] p-6 sm:p-8 shadow-sm space-y-6">
          <div className="text-center space-y-2">
            <div className="inline-flex items-center gap-2 rounded-full bg-[#B91C1C]/10 text-[#B91C1C] dark:text-red-400 px-3.5 py-1 text-xs font-bold">
              <Lock className="w-3.5 h-3.5" strokeWidth={1.5} />
              <span>بوابة بنك الدم الخيري</span>
            </div>
            <h1 className="text-2xl sm:text-3xl font-extrabold text-[#0B4F3B] dark:text-[#10B981]">
              سجّل كمتبرع أو ادخل لحسابك
            </h1>
            <p className="text-xs sm:text-sm text-stone-600 dark:text-stone-300">
              للانضمام إلى شبكة إنقاذ الأرواح والبحث عن المتبرعين أو نشر نداءات الاستغاثة العاجلة
            </p>
          </div>

          <div className="grid grid-cols-2 rounded-xl bg-[#F8F7F4] dark:bg-[#090F0D] border border-stone-200 dark:border-[#233830] p-1">
            <button
              type="button"
              onClick={() => setAuthMode("register")}
              className={`min-h-[44px] rounded-lg text-sm font-bold cursor-pointer ${
                authMode === "register"
                  ? "bg-[#0B4F3B] text-white"
                  : "text-stone-600 dark:text-stone-300"
              }`}
            >
              إنشاء حساب جديد
            </button>
            <button
              type="button"
              onClick={() => setAuthMode("login")}
              className={`min-h-[44px] rounded-lg text-sm font-bold cursor-pointer ${
                authMode === "login" || authMode === "verify_otp"
                  ? "bg-[#0B4F3B] text-white"
                  : "text-stone-600 dark:text-stone-300"
              }`}
            >
              تسجيل الدخول
            </button>
          </div>

          {registrationSent && (
            <div className="rounded-2xl bg-[#0F5132]/10 dark:bg-[#1A2E27] border border-[#0F5132]/40 p-4 space-y-3">
              <p className="text-xs sm:text-sm font-semibold text-[#0F5132] dark:text-[#6EE7B7] leading-relaxed">
                تم إنشاء حسابك بنجاح وإرسال رسالة التفعيل إلى بريدك الإلكتروني. يرجى فتح بريدك والضغط على رابط التفعيل (أو إدخال رمز التحقق) ثم تسجيل الدخول.
              </p>
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={handleResendConfirmation}
                  disabled={resendCooldown > 0}
                  className="rounded-xl bg-[#0F5132] text-white text-xs font-bold px-3.5 py-2 cursor-pointer disabled:opacity-50"
                >
                  {resendCooldown > 0
                    ? `إعادة الإرسال خلال ${resendCooldown} ثانية`
                    : "إعادة إرسال رسالة التفعيل"}
                </button>
                <button
                  type="button"
                  onClick={() =>
                    setAuthMode(authMode === "verify_otp" ? "login" : "verify_otp")
                  }
                  className="rounded-xl border border-[#0F5132]/40 text-[#0F5132] dark:text-[#6EE7B7] text-xs font-bold px-3 py-2 cursor-pointer"
                >
                  {authMode === "verify_otp"
                    ? "العودة لتسجيل الدخول"
                    : "لديّ رمز تفعيل مكون من 6 أرقام"}
                </button>
              </div>
            </div>
          )}

          {authMode === "register" ? (
            <form onSubmit={handleRegister} className="space-y-4">
              {/* 1. الاسم الكامل */}
              <div>
                <label className="block text-xs font-bold mb-1">1. الاسم الكامل *</label>
                <input
                  type="text"
                  required
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                  placeholder="الاسم الثلاثي"
                  className="w-full rounded-xl border border-stone-200 dark:border-[#233830] bg-[#F8F7F4] dark:bg-[#090F0D] px-3.5 py-2.5 text-sm"
                />
              </div>

              {/* 2. اسم المستخدم */}
              <div>
                <label className="block text-xs font-bold mb-1">2. اسم المستخدم (Username) *</label>
                <input
                  type="text"
                  required
                  dir="ltr"
                  value={username}
                  onChange={(e) => {
                    setUsername(e.target.value);
                    setUsernameError("");
                  }}
                  onBlur={() => username.trim() && checkUsernameUnique(username)}
                  placeholder="ahmed_salama"
                  className="w-full rounded-xl border border-stone-200 dark:border-[#233830] bg-[#F8F7F4] dark:bg-[#090F0D] px-3.5 py-2.5 text-sm text-left"
                />
                {usernameError && (
                  <p className="text-xs text-[#B91C1C] dark:text-red-400 font-semibold mt-1">
                    {usernameError}
                  </p>
                )}
              </div>

              {/* 3. كلمة المرور */}
              <div>
                <label className="block text-xs font-bold mb-1">3. كلمة المرور *</label>
                <div className="relative">
                  <input
                    type={showPassword ? "text" : "password"}
                    required
                    minLength={8}
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="8 أحرف وأرقام على الأقل"
                    className="w-full rounded-xl border border-stone-200 dark:border-[#233830] bg-[#F8F7F4] dark:bg-[#090F0D] px-3.5 py-2.5 text-sm pl-10"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((v) => !v)}
                    className="absolute left-3 top-2.5 text-stone-400 cursor-pointer"
                  >
                    {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                </div>
              </div>

              {/* 4. رقم الهاتف / الواتساب */}
              <div>
                <label className="block text-xs font-bold mb-1">4. رقم الهاتف / الواتساب *</label>
                <input
                  type="tel"
                  required
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  placeholder="010xxxxxxxx"
                  className="w-full rounded-xl border border-stone-200 dark:border-[#233830] bg-[#F8F7F4] dark:bg-[#090F0D] px-3.5 py-2.5 text-sm"
                />
              </div>

              {/* 5. تاريخ الميلاد */}
              <div>
                <label className="block text-xs font-bold mb-1">5. تاريخ الميلاد *</label>
                <input
                  type="date"
                  required
                  value={birthDate}
                  onChange={(e) => setBirthDate(e.target.value)}
                  className="w-full rounded-xl border border-stone-200 dark:border-[#233830] bg-[#F8F7F4] dark:bg-[#090F0D] px-3.5 py-2.5 text-sm"
                />
              </div>

              {/* 6. فصيلة الدم (Pill Selector) */}
              <div>
                <label className="block text-xs font-bold mb-1.5">6. فصيلة الدم *</label>
                <div className="grid grid-cols-4 gap-2" dir="ltr">
                  {BLOOD_TYPES.map((bt) => (
                    <button
                      key={bt}
                      type="button"
                      onClick={() => setBloodType(bt)}
                      className={`min-h-[42px] rounded-xl text-sm font-extrabold border cursor-pointer transition-colors ${
                        bloodType === bt
                          ? "bg-[#B91C1C] text-white border-[#B91C1C]"
                          : "bg-[#F8F7F4] dark:bg-[#090F0D] border-stone-200 dark:border-[#233830]"
                      }`}
                    >
                      {bt}
                    </button>
                  ))}
                </div>
              </div>

              {/* 7. المدينة / المنطقة */}
              <div>
                <label className="block text-xs font-bold mb-1">7. المدينة / المنطقة *</label>
                <input
                  type="text"
                  required
                  value={cityVillage}
                  onChange={(e) => setCityVillage(e.target.value)}
                  placeholder="المدينة أو الحي أو المنطقة"
                  className="w-full rounded-xl border border-stone-200 dark:border-[#233830] bg-[#F8F7F4] dark:bg-[#090F0D] px-3.5 py-2.5 text-sm"
                />
              </div>

              {/* 8. البريد الإلكتروني (at the bottom right above Submit) */}
              <div>
                <label className="block text-xs font-bold mb-1">8. البريد الإلكتروني *</label>
                <input
                  type="email"
                  required
                  dir="ltr"
                  value={userEmail}
                  onChange={(e) => setUserEmail(e.target.value)}
                  placeholder="name@gmail.com"
                  className="w-full rounded-xl border border-stone-200 dark:border-[#233830] bg-[#F8F7F4] dark:bg-[#090F0D] px-3.5 py-2.5 text-sm text-left"
                />
              </div>

              <button
                type="submit"
                disabled={authLoading}
                className="w-full rounded-xl bg-[#0B4F3B] hover:opacity-90 text-white font-bold min-h-[48px] text-sm cursor-pointer disabled:opacity-60"
              >
                {authLoading ? "جاري التسجيل..." : "تسجيل وفتح بنك الدم"}
              </button>
            </form>
          ) : authMode === "verify_otp" ? (
            <form onSubmit={handleVerifySignupOtp} className="space-y-4">
              <div>
                <label className="block text-xs font-bold mb-1">البريد الإلكتروني</label>
                <input
                  type="email"
                  required
                  dir="ltr"
                  value={loginIdentifier}
                  onChange={(e) => setLoginIdentifier(e.target.value)}
                  placeholder="name@gmail.com"
                  className="w-full rounded-xl border border-stone-200 dark:border-[#233830] bg-[#F8F7F4] dark:bg-[#090F0D] px-3.5 py-2.5 text-sm text-left"
                />
              </div>
              <div>
                <label className="block text-xs font-bold mb-1">
                  رمز التفعيل المكون من 6 أرقام
                </label>
                <input
                  type="text"
                  inputMode="numeric"
                  required
                  dir="ltr"
                  maxLength={8}
                  value={otpToken}
                  onChange={(e) => setOtpToken(e.target.value)}
                  placeholder="123456"
                  className="w-full rounded-xl border border-stone-200 dark:border-[#233830] bg-[#F8F7F4] dark:bg-[#090F0D] px-3.5 py-2.5 text-center text-lg tracking-widest"
                />
              </div>
              <button
                type="submit"
                disabled={authLoading}
                className="w-full rounded-xl bg-[#0F5132] hover:opacity-90 text-white font-bold min-h-[48px] text-sm cursor-pointer disabled:opacity-60"
              >
                {authLoading ? "جاري التفعيل..." : "تفعيل الحساب والدخول"}
              </button>
            </form>
          ) : (
            <form onSubmit={handleLogin} className="space-y-4">
              <div>
                <label className="block text-xs font-bold mb-1">
                  اسم المستخدم أو البريد الإلكتروني
                </label>
                <input
                  type="text"
                  required
                  dir="ltr"
                  value={loginIdentifier}
                  onChange={(e) => setLoginIdentifier(e.target.value)}
                  placeholder="username أو name@gmail.com"
                  className="w-full rounded-xl border border-stone-200 dark:border-[#233830] bg-[#F8F7F4] dark:bg-[#090F0D] px-3.5 py-2.5 text-sm text-left"
                />
              </div>

              <div>
                <label className="block text-xs font-bold mb-1">كلمة المرور</label>
                <div className="relative">
                  <input
                    type={showLoginPass ? "text" : "password"}
                    required
                    value={loginPassword}
                    onChange={(e) => setLoginPassword(e.target.value)}
                    placeholder="••••••••"
                    className="w-full rounded-xl border border-stone-200 dark:border-[#233830] bg-[#F8F7F4] dark:bg-[#090F0D] px-3.5 py-2.5 text-sm pl-10"
                  />
                  <button
                    type="button"
                    onClick={() => setShowLoginPass((v) => !v)}
                    className="absolute left-3 top-2.5 text-stone-400 cursor-pointer"
                  >
                    {showLoginPass ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                </div>
              </div>

              <button
                type="submit"
                disabled={authLoading}
                className="w-full rounded-xl bg-[#0B4F3B] hover:opacity-90 text-white font-bold min-h-[48px] text-sm cursor-pointer disabled:opacity-60"
              >
                {authLoading ? "جاري الدخول..." : "تسجيل الدخول"}
              </button>

              {!registrationSent && (
                <button
                  type="button"
                  onClick={() => setAuthMode("verify_otp")}
                  className="w-full text-center text-xs font-bold text-[#0F5132] dark:text-[#6EE7B7] underline cursor-pointer pt-1"
                >
                  لديّ رمز تفعيل مكون من 6 أرقام
                </button>
              )}
            </form>
          )}
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-8">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl sm:text-3xl font-extrabold text-[#0B4F3B] dark:text-[#10B981]">
            بنك الدم الخيري
          </h1>
          <p className="text-sm text-stone-600 dark:text-stone-300 mt-1">
            تواصل مباشر مع المتبرعين المتاحين في جميع المحافظات والمناطق
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() => setPreCheckOpen(true)}
            className="inline-flex items-center gap-2 rounded-xl border border-stone-300 dark:border-[#233830] bg-white dark:bg-[#121E1A] text-xs sm:text-sm font-semibold px-4 min-h-[44px] cursor-pointer"
          >
            <UserCheck className="w-4 h-4 text-[#0B4F3B] dark:text-[#10B981]" strokeWidth={1.5} />
            <span>فحص الأهلية السريع</span>
          </button>
          <button
            type="button"
            onClick={() => setSosOpen((v) => !v)}
            className="inline-flex items-center gap-2 rounded-xl bg-[#B91C1C] hover:bg-[#991B1B] text-white text-xs sm:text-sm font-bold px-4 min-h-[44px] cursor-pointer"
          >
            <PlusCircle className="w-4 h-4" strokeWidth={1.5} />
            <span>نشر استغاثة دم عاجلة</span>
          </button>
          <button
            type="button"
            onClick={handleLogout}
            className="inline-flex items-center gap-1.5 rounded-xl border border-stone-300 dark:border-[#233830] bg-white dark:bg-[#121E1A] text-xs font-bold px-3 min-h-[44px] text-[#B91C1C] cursor-pointer"
          >
            <LogOut className="w-4 h-4" strokeWidth={1.5} />
            <span>تسجيل الخروج</span>
          </button>
        </div>
      </div>

      {/* Emergency SOS Board */}
      <section className="space-y-4">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2 text-[#B91C1C] dark:text-red-400">
            <ShieldAlert className="w-5 h-5" strokeWidth={1.5} />
            <h2 className="text-lg font-bold">رادار النبض والاستغاثات</h2>
          </div>
          <button
            type="button"
            onClick={() => {
              setGeoRadarEnabled((v) => !v);
              toast.success(
                !geoRadarEnabled
                  ? "تم تفعيل رادار النبض الجغرافي حسب الأقرب"
                  : "تم إيقاف الفرز الجغرافي"
              );
            }}
            className={`text-[11px] font-bold px-3 py-1.5 rounded-full border cursor-pointer ${
              geoRadarEnabled
                ? "bg-[#0B4F3B] text-white border-[#0B4F3B]"
                : "border-stone-300 dark:border-[#233830]"
            }`}
          >
            📡 رادار القرب
          </button>
        </div>

        {sosOpen && (
          <form
            onSubmit={handleCreateSos}
            className="rounded-2xl bg-white dark:bg-[#121E1A] border border-[#B91C1C]/30 p-5 space-y-4"
          >
            <h3 className="font-bold">إضافة طلب دم عاجل</h3>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
              <div>
                <label className="block text-xs font-semibold mb-1">الفصيلة المطلوبة</label>
                <select
                  value={sosBlood}
                  onChange={(e) => setSosBlood(e.target.value as BloodType)}
                  className="w-full rounded-xl border border-stone-200 dark:border-[#233830] bg-[#F8F7F4] dark:bg-[#090F0D] px-3 py-2 text-sm"
                >
                  {BLOOD_TYPES.map((bt) => (
                    <option key={bt} value={bt}>
                      {bt}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-xs font-semibold mb-1">المستشفى / المركز الطبي</label>
                <input
                  type="text"
                  required
                  value={sosHospital}
                  onChange={(e) => setSosHospital(e.target.value)}
                  placeholder="اسم المستشفى"
                  className="w-full rounded-xl border border-stone-200 dark:border-[#233830] bg-[#F8F7F4] dark:bg-[#090F0D] px-3 py-2 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold mb-1">المدينة / المنطقة</label>
                <input
                  type="text"
                  required
                  value={sosCity}
                  onChange={(e) => setSosCity(e.target.value)}
                  placeholder="المدينة أو المنطقة"
                  className="w-full rounded-xl border border-stone-200 dark:border-[#233830] bg-[#F8F7F4] dark:bg-[#090F0D] px-3 py-2 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold mb-1">رقم هاتف المرافق</label>
                <input
                  type="tel"
                  required
                  value={sosPhone}
                  onChange={(e) => setSosPhone(e.target.value)}
                  placeholder="010xxxxxxxx"
                  className="w-full rounded-xl border border-stone-200 dark:border-[#233830] bg-[#F8F7F4] dark:bg-[#090F0D] px-3 py-2 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold mb-1">عدد الأكياس المطلوبة</label>
                <input
                  type="number"
                  min={1}
                  max={20}
                  value={sosUnits}
                  onChange={(e) => setSosUnits(Number(e.target.value) || 1)}
                  className="w-full rounded-xl border border-stone-200 dark:border-[#233830] bg-[#F8F7F4] dark:bg-[#090F0D] px-3 py-2 text-sm"
                />
              </div>
            </div>
            <input
              type="text"
              value={sosNotes}
              onChange={(e) => setSosNotes(e.target.value)}
              placeholder="ملاحظات إضافية (اختياري)"
              className="w-full rounded-xl border border-stone-200 dark:border-[#233830] bg-[#F8F7F4] dark:bg-[#090F0D] px-3 py-2 text-sm"
            />
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setSosOpen(false)}
                className="px-4 py-2 rounded-xl border border-stone-200 dark:border-[#233830] text-sm cursor-pointer"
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
              className="rounded-2xl bg-white dark:bg-[#121E1A] border border-stone-200 dark:border-[#233830] overflow-hidden shadow-sm"
            >
              <div
                ref={(el) => {
                  sosCardRefs.current[req.id] = el;
                }}
                className="p-5 bg-white text-[#111827] space-y-3"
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
                  <p className="font-bold text-base">{req.hospital}</p>
                  <p className="text-xs text-stone-600 mt-0.5">
                    {req.city_village || req.governorate} • مطلوب {req.units_needed} كيس دم
                  </p>
                  {req.notes && (
                    <p className="text-xs text-stone-700 mt-2 bg-[#F8F7F4] p-2.5 rounded-xl border border-stone-200">
                      {req.notes}
                    </p>
                  )}
                </div>

                <p className="text-[11px] text-stone-400">
                  أثر الخير • صدقة جارية مجانية وخالية من الإعلانات
                </p>

                <div className="space-y-1 pt-1">
                  <div className="flex justify-between text-[11px] font-bold text-stone-600">
                    <span>المطلوب: {req.units_needed} متبرعين</span>
                    <span>استجاب: {sosResponses[req.id] ?? 0}</span>
                  </div>
                  <div className="w-full h-2 rounded-full bg-stone-200 overflow-hidden">
                    <div
                      className="h-full bg-[#0B4F3B] transition-all"
                      style={{
                        width: `${Math.min(
                          100,
                          Math.round(((sosResponses[req.id] ?? 0) / Math.max(1, req.units_needed)) * 100)
                        )}%`,
                      }}
                    />
                  </div>
                </div>
              </div>

              <div className="px-5 py-3 bg-[#F8F7F4] dark:bg-[#090F0D] border-t border-stone-200 dark:border-[#233830] flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={() => handleOnMyWay(req)}
                  disabled={Boolean(respondedIds[req.id])}
                  className="w-full inline-flex items-center justify-center gap-1.5 rounded-xl bg-[#B91C1C] hover:bg-[#991B1B] disabled:opacity-60 text-white text-xs font-bold py-2.5 cursor-pointer"
                >
                  <span>{respondedIds[req.id] ? "تم تسجيل استجابتك ✓" : "أنا في الطريق الآن 🚑"}</span>
                </button>
                <a
                  href={toEgyptTelLink(req.contact_phone)}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-[#0B4F3B] text-white text-xs font-bold px-3 py-2"
                >
                  <Phone className="w-3.5 h-3.5" strokeWidth={1.5} />
                  <span>اتصال</span>
                </a>
                <a
                  href={toEgyptWhatsAppLink(
                    req.contact_phone,
                    `استغاثة دم عاجلة (${req.blood_type}) في ${req.hospital}`
                  )}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1.5 rounded-xl border border-stone-300 dark:border-[#233830] bg-white dark:bg-[#121E1A] text-xs font-semibold px-3 py-2"
                >
                  <MessageCircle className="w-3.5 h-3.5 text-[#0B4F3B] dark:text-[#10B981]" strokeWidth={1.5} />
                  <span>واتساب</span>
                </a>
                <button
                  type="button"
                  onClick={() =>
                    downloadElementAsPng(
                      sosCardRefs.current[req.id],
                      `athar-sos-${req.blood_type}.png`
                    )
                  }
                  className="inline-flex items-center gap-1.5 rounded-xl border border-[#B8860B] bg-white dark:bg-[#121E1A] text-xs font-semibold px-3 py-2 mr-auto cursor-pointer"
                >
                  <Download className="w-3.5 h-3.5 text-[#B8860B]" strokeWidth={1.5} />
                  <span>تحميل البطاقة</span>
                </button>
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* Search & Filter Donors + Recharts */}
      <section className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="lg:col-span-2 rounded-2xl bg-white dark:bg-[#121E1A] border border-stone-200 dark:border-[#233830] p-5 space-y-4">
          <div className="flex items-center justify-between gap-2">
            <h2 className="text-lg font-bold text-[#0B4F3B] dark:text-[#10B981] flex items-center gap-2">
              <Search className="w-5 h-5" strokeWidth={1.5} />
              <span>البحث عن متبرع</span>
            </h2>
            <span className="text-xs font-bold text-[#0B4F3B] dark:text-[#6EE7B7] bg-[#0B4F3B]/10 dark:bg-[#1A2E27] px-2.5 py-1 rounded-full">
              {visibleDonors.length} متبرع متاح الآن
            </span>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <select
              value={filterBlood}
              onChange={(e) => setFilterBlood(e.target.value as BloodType | "ALL")}
              className="rounded-xl border border-stone-200 dark:border-[#233830] bg-[#F8F7F4] dark:bg-[#090F0D] px-3 py-2.5 text-sm"
            >
              <option value="ALL">كل فصائل الدم</option>
              {BLOOD_TYPES.map((bt) => (
                <option key={bt} value={bt}>
                  فصيلة {bt}
                </option>
              ))}
            </select>

            <input
              type="text"
              value={filterCity}
              onChange={(e) => setFilterCity(e.target.value)}
              placeholder="ابحث بالمدينة أو المنطقة..."
              className="rounded-xl border border-stone-200 dark:border-[#233830] bg-[#F8F7F4] dark:bg-[#090F0D] px-3 py-2.5 text-sm"
            />
          </div>

          <label className="inline-flex items-center gap-2 text-xs sm:text-sm cursor-pointer">
            <input
              type="checkbox"
              checked={includeCompatible}
              onChange={(e) => setIncludeCompatible(e.target.checked)}
              className="rounded border-stone-300 text-[#0B4F3B]"
            />
            <span>عرض الفصائل المتوافقة طبياً مع الفصيلة المختارة</span>
          </label>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
            {visibleDonors.map((donor) => (
              <div
                key={donor.id}
                className="rounded-xl border border-stone-200 dark:border-[#233830] bg-[#F8F7F4] dark:bg-[#090F0D] p-4 flex flex-col justify-between gap-3"
              >
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <p className="font-bold text-sm">{donor.full_name}</p>
                    <p className="text-xs opacity-75 mt-0.5">
                      {donor.city_village || donor.governorate}
                    </p>
                    <span className="inline-flex items-center gap-1 mt-1.5 text-[11px] font-semibold text-[#0B4F3B] dark:text-[#6EE7B7] bg-[#0B4F3B]/10 dark:bg-[#1A2E27] px-2 py-0.5 rounded-full">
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
                    className="flex-1 inline-flex items-center justify-center gap-1.5 rounded-lg bg-[#0B4F3B] text-white text-xs font-bold py-2"
                  >
                    <Phone className="w-3.5 h-3.5" strokeWidth={1.5} />
                    <span>اتصال</span>
                  </a>
                  <a
                    href={toEgyptWhatsAppLink(
                      donor.phone,
                      `السلام عليكم، وجدت رقمك على منصة أثر الخير للتبرع بالدم.`
                    )}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="flex-1 inline-flex items-center justify-center gap-1.5 rounded-lg border border-stone-300 dark:border-[#233830] bg-white dark:bg-[#121E1A] text-xs font-semibold py-2"
                  >
                    <MessageCircle className="w-3.5 h-3.5 text-[#0B4F3B] dark:text-[#10B981]" strokeWidth={1.5} />
                    <span>واتساب</span>
                  </a>
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* Live Recharts Distribution */}
        <div className="rounded-2xl bg-white dark:bg-[#121E1A] border border-stone-200 dark:border-[#233830] p-5 flex flex-col justify-between">
          <div>
            <h3 className="text-base font-bold text-[#0B4F3B] dark:text-[#10B981]">
              توزيع المتبرعين المتاحين
            </h3>
            <p className="text-xs opacity-70 mt-0.5">
              إحصائية حية للمتبرعين الجاهزين طبياً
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
                      fill={entry.bloodType.includes("-") ? "#B91C1C" : "#0B4F3B"}
                    />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>
      </section>

      {/* Logged-in Donor Profile & Certificates */}
      <section id="donor-auth" className="grid grid-cols-1 lg:grid-cols-3 gap-6 scroll-mt-20">
        <div className="lg:col-span-2 rounded-2xl bg-white dark:bg-[#121E1A] border border-stone-200 dark:border-[#233830] p-5 sm:p-6 space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <div className="flex items-center gap-2 flex-wrap">
                <h2 className="text-lg sm:text-xl font-bold text-[#0B4F3B] dark:text-[#10B981]">
                  ملف المتبرع الشخصي {username ? `(@${username})` : ""}
                </h2>
                {livesSavedCount > 0 && (
                  <span className="text-[11px] font-bold px-2.5 py-0.5 rounded-full bg-[#B8860B]/20 text-[#B8860B] dark:text-[#FDE68A]">
                    🏅 منقذ أرواح ({livesSavedCount})
                  </span>
                )}
              </div>
              <p className="text-xs opacity-70">يمكنك تعديل بياناتك أو تحديث تاريخ تبرعك في أي وقت</p>
            </div>
            <span
              className={`text-xs font-bold px-3 py-1 rounded-full ${
                myEligibility.eligible
                  ? "bg-[#0B4F3B]/10 dark:bg-[#1A2E27] text-[#0B4F3B] dark:text-[#6EE7B7]"
                  : "bg-amber-100 text-amber-800"
              }`}
            >
              {myEligibility.eligible
                ? myEligibility.label
                : myEligibility.daysRemaining > 0
                ? `متبقي ${myEligibility.daysRemaining} يوم لاستعادة أهليتك الصحية للتبرع`
                : myEligibility.label}
            </span>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold mb-1">الاسم الكامل</label>
              <input
                type="text"
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
                className="w-full rounded-xl border border-stone-200 dark:border-[#233830] bg-[#F8F7F4] dark:bg-[#090F0D] px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold mb-1">رقم الهاتف / واتساب</label>
              <input
                type="tel"
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                className="w-full rounded-xl border border-stone-200 dark:border-[#233830] bg-[#F8F7F4] dark:bg-[#090F0D] px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold mb-1">المدينة / المنطقة</label>
              <input
                type="text"
                value={cityVillage}
                onChange={(e) => setCityVillage(e.target.value)}
                className="w-full rounded-xl border border-stone-200 dark:border-[#233830] bg-[#F8F7F4] dark:bg-[#090F0D] px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold mb-1">فصيلة الدم</label>
              <select
                value={bloodType}
                onChange={(e) => setBloodType(e.target.value as BloodType)}
                className="w-full rounded-xl border border-stone-200 dark:border-[#233830] bg-[#F8F7F4] dark:bg-[#090F0D] px-3 py-2 text-sm"
              >
                {BLOOD_TYPES.map((bt) => (
                  <option key={bt} value={bt}>
                    {bt}
                  </option>
                ))}
              </select>
            </div>
            <div className="sm:col-span-2">
              <label className="block text-xs font-semibold mb-1">
                تاريخ آخر تبرع بالدم
              </label>
              <input
                type="date"
                value={lastDonationDate}
                onChange={(e) => setLastDonationDate(e.target.value)}
                className="w-full rounded-xl border border-stone-200 dark:border-[#233830] bg-[#F8F7F4] dark:bg-[#090F0D] px-3 py-2 text-sm"
              />
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2.5 pt-2">
            <button
              type="button"
              onClick={() => saveDonorProfile()}
              className="rounded-xl bg-[#0B4F3B] text-white text-sm font-bold px-5 min-h-[44px] cursor-pointer"
            >
              حفظ التعديلات
            </button>
            <button
              type="button"
              onClick={handleDonatedToday}
              className="inline-flex items-center gap-1.5 rounded-xl bg-[#B8860B] text-white text-sm font-bold px-4 min-h-[44px] cursor-pointer"
            >
              <CheckCircle2 className="w-4 h-4" strokeWidth={1.5} />
              <span>تبرعت اليوم ✓</span>
            </button>
            <button
              type="button"
              onClick={handleTogglePause}
              className="inline-flex items-center gap-1.5 rounded-xl border border-stone-300 dark:border-[#233830] text-sm font-semibold px-4 min-h-[44px] cursor-pointer"
            >
              {isPaused ? (
                <>
                  <PlayCircle className="w-4 h-4 text-[#0B4F3B]" strokeWidth={1.5} />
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

        {/* Honor Card & PDF Certificate */}
        <div className="rounded-2xl bg-white dark:bg-[#121E1A] border border-stone-200 dark:border-[#233830] p-5 flex flex-col justify-between gap-4">
          <div
            ref={honorCardRef}
            className="rounded-2xl bg-[#0B4F3B] text-white p-5 space-y-4 text-center border border-[#B8860B]/50"
          >
            <div className="flex items-center justify-between">
              <BrandLogo size={34} />
              <span className="inline-flex items-center gap-1 text-[11px] font-bold bg-[#B8860B] text-white px-2.5 py-1 rounded-full">
                <Award className="w-3.5 h-3.5" strokeWidth={1.5} />
                <span>بطل أثر الخير</span>
              </span>
            </div>
            <div className="space-y-1 py-2">
              <p className="text-xs text-stone-200">فخور بكوني متبرعاً بالدم في سبيل الله</p>
              <p className="text-lg font-extrabold text-white">
                {fullName || "متبرع أثر الخير"}
              </p>
              <p className="text-xs text-[#FDE68A]">{cityVillage}</p>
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
            className="w-full inline-flex items-center justify-center gap-2 rounded-xl border border-[#0B4F3B] dark:border-[#10B981] text-[#0B4F3B] dark:text-[#10B981] text-sm font-bold min-h-[44px] cursor-pointer"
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
        <div className="fixed inset-0 z-50 bg-black/50 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="w-full max-w-lg rounded-2xl bg-white dark:bg-[#121E1A] border border-stone-200 dark:border-[#233830] p-6 space-y-4 shadow-xl">
            <div className="flex items-center justify-between">
              <h3 className="text-lg font-bold text-[#0B4F3B] dark:text-[#10B981]">
                فحص الأهلية السريع قبل التبرع
              </h3>
              <button
                type="button"
                onClick={() => setPreCheckOpen(false)}
                className="p-1 rounded-lg cursor-pointer"
              >
                <X className="w-5 h-5" strokeWidth={1.5} />
              </button>
            </div>

            <div className="space-y-2.5">
              {PRECHECK_QUESTIONS.map((q, idx) => (
                <label
                  key={q}
                  className="flex items-start gap-3 rounded-xl bg-[#F8F7F4] dark:bg-[#090F0D] border border-stone-200 dark:border-[#233830] p-3 text-xs sm:text-sm cursor-pointer"
                >
                  <input
                    type="checkbox"
                    checked={preCheckAnswers[idx]}
                    onChange={(e) => {
                      const next = [...preCheckAnswers];
                      next[idx] = e.target.checked;
                      setPreCheckAnswers(next);
                    }}
                    className="mt-1 rounded text-[#0B4F3B]"
                  />
                  <span>{q}</span>
                </label>
              ))}
            </div>

            <div
              className={`rounded-xl p-3 text-xs sm:text-sm font-semibold flex items-center gap-2 ${
                allPreCheckPassed
                  ? "bg-[#0B4F3B]/10 text-[#0B4F3B] dark:text-[#6EE7B7]"
                  : "bg-amber-50 dark:bg-amber-950/30 text-amber-800 dark:text-amber-200"
              }`}
            >
              {allPreCheckPassed ? (
                <>
                  <CheckCircle2 className="w-4 h-4 shrink-0" strokeWidth={1.5} />
                  <span>مؤهل مبدئياً للتبرع بالدم!</span>
                </>
              ) : (
                <>
                  <AlertTriangle className="w-4 h-4 shrink-0" strokeWidth={1.5} />
                  <span>يرجى استيفاء جميع الشروط والتأكد مع الطبيب قبل التبرع.</span>
                </>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
