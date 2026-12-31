"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { Capacitor, CapacitorHttp } from "@capacitor/core";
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
  Heart,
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
import { getApiUrl } from "@/lib/api-url";
import { ArabicDatePicker } from "@/components/ArabicDatePicker";
import { useAtharStore } from "@/store/useAtharStore";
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

const POPULAR_CITIES = [
  "القاهرة",
  "الجيزة",
  "الإسكندرية",
  "المنصورة",
  "طنطا",
  "كفر شريف",
  "الزقازيق",
  "أسيوط",
  "أسوان",
];

function normalizeArabicSearch(input: string): string {
  return input
    .replace(/[\u064B-\u065F\u0670\u0640]/g, "")
    .replace(/[أإآ]/g, "ا")
    .replace(/ة/g, "ه")
    .replace(/ى/g, "ي")
    .replace(/\s+/g, "")
    .toLowerCase();
}

function maskPhoneMiddle(phone: string): string {
  const digits = phone.replace(/\D/g, "");
  if (digits.length < 6) return "010••••••00";
  return `${digits.slice(0, 3)}••••••${digits.slice(-2)}`;
}

export default function BloodBankPage() {
  // Split Experience Top Sub-Tabs (Emergency Tab active by default)
  const [mainTab, setMainTab] = useState<"emergency" | "account">("emergency");

  const [donors, setDonors] = useState<DonorProfile[]>(INITIAL_DEMO_DONORS);
  const [sosList, setSosList] = useState<EmergencyRequest[]>(INITIAL_EMERGENCY_REQUESTS);

  // Emergency Search & Anti-Scraping Reveal state
  const [filterBlood, setFilterBlood] = useState<BloodType | "ALL">("ALL");
  const [filterCity, setFilterCity] = useState<string>("");
  const [availableOnly, setAvailableOnly] = useState<boolean>(true);
  const [includeCompatible, setIncludeCompatible] = useState<boolean>(true);
  const [revealedDonorIds, setRevealedDonorIds] = useState<Record<string, boolean>>({});
  const [revealTimestamps, setRevealTimestamps] = useState<number[]>([]);

  // Auth Gate state: explicit 'login' | 'register' | 'verify_otp'
  const [authMode, setAuthMode] = useState<"login" | "register" | "verify_otp" | "forgot_password">("register");
  const [signedInUserId, setSignedInUserId] = useState<string | null>(null);
  const [authLoading, setAuthLoading] = useState<boolean>(false);
  const [registrationSent, setRegistrationSent] = useState<boolean>(false);
  const [resendCooldown, setResendCooldown] = useState<number>(0);
  const [otpToken, setOtpToken] = useState<string>("");
  const [failCooldownUntil, setFailCooldownUntil] = useState<number>(0);
  const [resetEmail, setResetEmail] = useState<string>("");
  const [newPasswordInput, setNewPasswordInput] = useState<string>("");
  const [confirmNewPassword, setConfirmNewPassword] = useState<string>("");
  const [showNewPass, setShowNewPass] = useState<boolean>(false);
  const [changingPass, setChangingPass] = useState<boolean>(false);

  // Login fields
  const [loginIdentifier, setLoginIdentifier] = useState("");
  const [loginPassword, setLoginPassword] = useState("");
  const [showLoginPass, setShowLoginPass] = useState(false);

  // Mandatory Single-Step Registration Fields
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
  const [confirmDonatedModal, setConfirmDonatedModal] = useState(false);
  const [confirmDeleteModal, setConfirmDeleteModal] = useState(false);
  const [deletingAccount, setDeletingAccount] = useState(false);
  const { adhkarProgress, tasbihLifetime } = useAtharStore();
  const editSectionRef = useRef<HTMLDivElement>(null);
  const passwordSectionRef = useRef<HTMLFormElement>(null);
  const certificateSectionRef = useRef<HTMLDivElement>(null);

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
      if (typeof window !== "undefined") {
        const sp = new URLSearchParams(window.location.search);
        if (sp.get("tab") === "account" || sp.get("tab") === "portal" || sp.get("cert") === "1") {
          setMainTab("account");
        }
        if (sp.get("cert") === "1") {
          setTimeout(() => {
            certificateSectionRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
          }, 500);
        }
      }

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
            supabase
              .from("public_donors")
              .select("id,full_name,blood_type,governorate,city_village,is_paused,is_available,last_donation_date,total_donations,masked_phone")
              .limit(100),
            supabase
              .from("emergency_requests")
              .select("*")
              .eq("is_fulfilled", false)
              .order("created_at", { ascending: false }),
            supabase.auth.getSession(),
          ])
        );

        if (donorsRes.data && donorsRes.data.length > 0) {
          const mapped = donorsRes.data.map((row: Record<string, unknown>) => ({
            id: String(row.id ?? ""),
            full_name: String(row.full_name ?? ""),
            blood_type: (row.blood_type as BloodType) ?? "O+",
            governorate: String(row.governorate ?? ""),
            city_village: String(row.city_village ?? ""),
            is_paused: Boolean(row.is_paused),
            is_available: row.is_available !== false,
            last_donation_date: row.last_donation_date ? String(row.last_donation_date) : undefined,
            total_donations: Number(row.total_donations ?? 0),
            phone: String(row.masked_phone ?? "010••••••00"),
          })) as DonorProfile[];
          setDonors(mapped);
        }
        if (sosRes.data && sosRes.data.length > 0) {
          const nowMs = Date.now();
          const activeSos = (sosRes.data as (EmergencyRequest & { expires_at?: string })[]).filter(
            (r) => !r.expires_at || new Date(r.expires_at).getTime() > nowMs
          );
          setSosList(activeSos);
        }

        const user = sessionRes.data.session?.user;
        if (user && user.email_confirmed_at) {
          setSignedInUserId(user.id);
          setUserEmail(user.email ?? "");
          const ownRes = await supabase
            .from("donors")
            .select("*")
            .eq("user_id", user.id)
            .maybeSingle();
          if (ownRes.data) {
            const mine = ownRes.data as DonorProfile & { username?: string };
            hydrateFromProfile(mine);
            localStorage.setItem("athar_alkhair_profile_v1", JSON.stringify(mine));
          }
        }
      } catch {
        // Keep offline demo/cached data silently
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

  const handleRevealDonorPhone = async (donorId: string) => {
    if (revealedDonorIds[donorId]) return;
    const now = Date.now();
    const recent = revealTimestamps.filter((ts) => now - ts < 60000);
    if (recent.length >= 12) {
      toast.error("تم الوصول للحد المؤقت لكشف الأرقام. يرجى الانتظار دقيقة واحدة.");
      return;
    }

    if (!donorId.startsWith("demo-")) {
      const supabase = getSupabaseClient();
      if (supabase) {
        try {
          const { data: realPhone } = await supabase.rpc("reveal_donor_contact", {
            p_donor_id: donorId,
          });
          if (typeof realPhone === "string" && realPhone.trim()) {
            setDonors((prev) =>
              prev.map((d) => (d.id === donorId ? { ...d, phone: realPhone.trim() } : d))
            );
          }
        } catch {
          // fallback to existing phone if RPC unavailable
        }
      }
    }

    setRevealTimestamps([...recent, now]);
    setRevealedDonorIds((prev) => ({ ...prev, [donorId]: true }));
  };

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
      window.dispatchEvent(
        new CustomEvent("athar:post-signup-welcome", {
          detail: { fullName: cleanName, bloodType, city: cleanCity },
        })
      );
      window.dispatchEvent(new Event("athar:profile-updated"));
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

      setLoginIdentifier(cleanEmail);
      setRegistrationSent(true);
      setResendCooldown(60);
      setAuthMode("login");
      window.dispatchEvent(
        new CustomEvent("athar:post-signup-welcome", {
          detail: { fullName: cleanName, bloodType, city: cleanCity },
        })
      );
      window.dispatchEvent(new Event("athar:profile-updated"));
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

  const handleForgotPassword = async (e: React.FormEvent) => {
    e.preventDefault();
    const targetEmail = resetEmail.trim();
    if (!targetEmail.includes("@")) {
      toast.error("يرجى إدخال البريد الإلكتروني المرتبط بحسابك.");
      return;
    }
    const supabase = getSupabaseClient();
    if (!supabase) {
      toast.error("استعادة كلمة المرور تتطلب اتصالاً بالإنترنت.");
      return;
    }
    setAuthLoading(true);
    try {
      const { error } = await withSupabaseRetry(() =>
        supabase.auth.resetPasswordForEmail(targetEmail, {
          redirectTo: Capacitor.isNativePlatform()
            ? "atharalkhair://auth/callback"
            : window.location.origin,
        })
      );
      setAuthLoading(false);
      if (error) {
        toast.error(sanitizeNetworkError(error));
        return;
      }
      toast.success("تم إرسال رابط استعادة كلمة المرور إلى بريدك الإلكتروني بنجاح.");
      setAuthMode("login");
    } catch (err) {
      setAuthLoading(false);
      toast.error(sanitizeNetworkError(err));
    }
  };

  const handleChangePassword = async (e: React.FormEvent) => {
    e.preventDefault();
    if (newPasswordInput.length < 8 || !/[a-zA-Z]/.test(newPasswordInput) || !/\d/.test(newPasswordInput)) {
      toast.error("يجب أن تتكون كلمة المرور الجديدة من 8 أحرف وأرقام على الأقل.");
      return;
    }
    if (newPasswordInput !== confirmNewPassword) {
      toast.error("كلمة المرور الجديدة وتأكيدها غير متطابقين.");
      return;
    }
    const supabase = getSupabaseClient();
    if (!supabase) {
      toast.error("تغيير كلمة المرور يتطلب اتصالاً بالإنترنت.");
      return;
    }
    setChangingPass(true);
    try {
      const { error } = await supabase.auth.updateUser({ password: newPasswordInput });
      if (error) {
        toast.error(sanitizeNetworkError(error));
      } else {
        toast.success("تم تحديث كلمة المرور بنجاح.");
        setNewPasswordInput("");
        setConfirmNewPassword("");
      }
    } catch (err) {
      toast.error(sanitizeNetworkError(err));
    } finally {
      setChangingPass(false);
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
      full_name: sanitizeText(fullName),
      birth_date: birthDate || null,
      phone: phone.trim(),
      governorate: sanitizeText(cityVillage),
      city_village: sanitizeText(cityVillage),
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
      try {
        const { data, error } = await withSupabaseRetry(() =>
          Promise.resolve(
            supabase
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
                  is_available:
                    !payload.is_paused && getDonorEligibility(payload).eligible,
                  total_donations: payload.total_donations,
                  updated_at: new Date().toISOString(),
                },
                { onConflict: "user_id" }
              )
              .select()
              .single()
          )
        );

        if (error) {
          toast.error(sanitizeNetworkError(error));
          return;
        }
        if (data) payload.id = (data as DonorProfile).id;
      } catch (err) {
        toast.error(sanitizeNetworkError(err));
        return;
      }
    }

    localStorage.setItem(
      "athar_alkhair_profile_v1",
      JSON.stringify({ ...payload, username })
    );
    setMyDonorId(payload.id);
    setDonors((prev) => [payload, ...prev.filter((d) => d.id !== payload.id)]);
    toast.success("تم حفظ بيانات المتبرع بنجاح.");
  };

  const confirmDonatedToday = async () => {
    const todayIso = new Date().toISOString();
    const todayDate = todayIso.slice(0, 10);
    const nextTotal = totalDonations + 1;
    setLastDonationDate(todayDate);
    setIsPaused(false);
    setTotalDonations(nextTotal);
    setConfirmDonatedModal(false);
    await saveDonorProfile({
      last_donation_date: todayDate,
      is_paused: false,
      total_donations: nextTotal,
    });
    window.dispatchEvent(new Event("athar:profile-updated"));
    toast.success("تقبل الله منك! تم تفعيل فترة الراحة الطبية 90 يوماً تلقائياً.");
  };

  const handleDeleteAccount = async () => {
    setDeletingAccount(true);
    try {
      const supabase = getSupabaseClient();
      if (supabase && signedInUserId) {
        const { data: sessionData } = await supabase.auth.getSession();
        const token = sessionData.session?.access_token;
        if (token) {
          const endpoint = getApiUrl("/api/donor/delete");
          if (Capacitor.isNativePlatform()) {
            await CapacitorHttp.post({
              url: endpoint,
              headers: {
                "Content-Type": "application/json",
                Authorization: `Bearer ${token}`,
              },
              data: {},
            });
          } else {
            await fetch(endpoint, {
              method: "POST",
              headers: {
                "Content-Type": "application/json",
                Authorization: `Bearer ${token}`,
              },
            });
          }
        }
        await supabase.auth.signOut();
      }
      localStorage.removeItem("athar_alkhair_profile_v1");
      setSignedInUserId(null);
      setMyDonorId(null);
      setConfirmDeleteModal(false);
      setAuthMode("login");
      toast.success("تم حذف حساب المتبرع وبياناته نهائياً.");
    } catch {
      toast.error("تعذر حذف الحساب حالياً، يرجى المحاولة مرة أخرى.");
    } finally {
      setDeletingAccount(false);
    }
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
      governorate: sanitizeText(sosCity) || "عام",
      hospital: sanitizeText(sosHospital),
      city_village: sanitizeText(sosCity),
      contact_phone: sosPhone.trim(),
      units_needed: sosUnits,
      notes: sanitizeText(sosNotes),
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
      toast.success("اكتمل العدد المطلوب لهذه الاستغاثة بحمد الله!");
    } else {
      toast.success("بارك الله فيك! تم تسجيل انطلاقك (أنا في الطريق الآن).");
    }
  };

  const handleFulfillSos = async (req: EmergencyRequest) => {
    setSosList((prev) => prev.filter((item) => item.id !== req.id));
    const supabase = getSupabaseClient();
    if (supabase && !req.id.startsWith("sos-")) {
      await supabase
        .from("emergency_requests")
        .update({ is_fulfilled: true })
        .eq("id", req.id);
    }
    toast.success("تم إغلاق حالة الاستغاثة بحمد الله.");
  };

  const shareAppreciationCard = async () => {
    try {
      const canvas = document.createElement("canvas");
      canvas.width = 1080;
      canvas.height = 680;
      const ctx = canvas.getContext("2d");
      if (!ctx) return;

      ctx.fillStyle = "#0F5132";
      ctx.fillRect(0, 0, canvas.width, canvas.height);

      ctx.strokeStyle = "#C8A951";
      ctx.lineWidth = 8;
      ctx.strokeRect(28, 28, canvas.width - 56, canvas.height - 56);

      ctx.fillStyle = "#C8A951";
      ctx.font = "bold 40px Cairo, sans-serif";
      ctx.textAlign = "center";
      ctx.fillText("بطاقة شكر وتقدير — أثر الخير", 540, 125);

      ctx.fillStyle = "#FDE68A";
      ctx.font = "bold 30px Cairo, sans-serif";
      ctx.fillText("وسام «منقذ حياة»", 540, 185);

      ctx.fillStyle = "#FFFFFF";
      ctx.font = "bold 52px Cairo, sans-serif";
      ctx.fillText(fullName || "متبرع أثر الخير", 540, 300);

      ctx.fillStyle = "#E5E7EB";
      ctx.font = "bold 32px Cairo, sans-serif";
      ctx.fillText(`فصيلة الدم: ${bloodType}   •   عدد التبرعات: ${totalDonations}`, 540, 385);

      ctx.fillStyle = "#FDE68A";
      ctx.font = "28px Amiri, serif";
      ctx.fillText("﴿وَمَنْ أَحْيَاهَا فَكَأَنَّمَا أَحْيَا النَّاسَ جَمِيعًا﴾", 540, 490);

      ctx.fillStyle = "#D1FAE5";
      ctx.font = "22px Cairo, sans-serif";
      ctx.fillText("صدقة جارية • تطبيق أثر الخير المجاني", 540, 585);

      const dataUrl = canvas.toDataURL("image/png");

      if (Capacitor.isNativePlatform()) {
        const { Filesystem, Directory } = await import("@capacitor/filesystem");
        const { Share } = await import("@capacitor/share");
        const base64Data = dataUrl.split(",")[1];
        const saved = await Filesystem.writeFile({
          path: "athar-life-saver-card.png",
          data: base64Data,
          directory: Directory.Cache,
        });
        await Share.share({
          title: "بطاقة أثر الخير — منقذ حياة",
          text: `تشرفت بالتبرع بالدم عبر تطبيق أثر الخير (فصيلة ${bloodType}).`,
          url: saved.uri,
        });
        return;
      }

      const link = document.createElement("a");
      link.download = "athar-life-saver-card.png";
      link.href = dataUrl;
      link.click();
      toast.success("تم تحميل بطاقة «منقذ حياة» بدون رقم الهاتف للمشاركة.");
    } catch {
      toast.error("تعذر إنشاء بطاقة الشكر حالياً.");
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

  // Live donor counts per blood type (available donors)
  const countsByBloodType = useMemo(() => {
    const map: Record<string, number> = { ALL: 0 };
    for (const bt of BLOOD_TYPES) map[bt] = 0;
    for (const d of donors) {
      const elig = getDonorEligibility(d);
      if (!availableOnly || elig.eligible) {
        map.ALL += 1;
        map[d.blood_type] = (map[d.blood_type] ?? 0) + 1;
      }
    }
    return map;
  }, [donors, availableOnly]);

  // Arabic-normalized emergency search filtering
  const visibleDonors = useMemo(() => {
    const allowedTypes: BloodType[] | null =
      filterBlood === "ALL"
        ? null
        : includeCompatible
        ? COMPATIBLE_DONORS_FOR_RECIPIENT[filterBlood]
        : [filterBlood];

    const normalizedQuery = normalizeArabicSearch(filterCity);

    const filtered = donors.filter((d) => {
      const elig = getDonorEligibility(d);
      if (availableOnly && !elig.eligible) return false;
      if (allowedTypes && !allowedTypes.includes(d.blood_type)) return false;
      if (normalizedQuery) {
        const hay = normalizeArabicSearch(`${d.city_village} ${d.governorate}`);
        if (!hay.includes(normalizedQuery)) return false;
      }
      return true;
    });

    if (filterBlood === "ALL") return filtered;
    return filtered.sort((a, b) => {
      const aExact = a.blood_type === filterBlood ? 0 : 1;
      const bExact = b.blood_type === filterBlood ? 0 : 1;
      return aExact - bExact;
    });
  }, [donors, filterBlood, filterCity, availableOnly, includeCompatible]);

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
    <div className="space-y-5">
      {/* Header */}
      <div className="space-y-1">
        <h1 className="text-2xl font-extrabold text-[#0F5132] dark:text-[#10B981]">
          بنك الدم الخيري
        </h1>
        <p className="text-xs text-stone-600 dark:text-stone-300">
          تواصل مباشر وفوري مع المتبرعين في جميع المحافظات والمراكز والقرى
        </p>
      </div>

      {/* Top 2 Split Experience Sub-Tabs */}
      <div className="grid grid-cols-2 rounded-2xl bg-white dark:bg-[#121E1A] border border-stone-200 dark:border-[#233830] p-1 shadow-sm">
        <button
          type="button"
          onClick={() => setMainTab("emergency")}
          className={`min-h-[46px] rounded-xl text-xs font-extrabold px-2 transition-colors cursor-pointer ${
            mainTab === "emergency"
              ? "bg-[#B91C1C] text-white"
              : "text-stone-700 dark:text-stone-200"
          }`}
        >
          بحث عاجل (طوارئ — بدون تسجيل)
        </button>
        <button
          type="button"
          onClick={() => setMainTab("account")}
          className={`min-h-[46px] rounded-xl text-xs font-extrabold px-2 transition-colors cursor-pointer ${
            mainTab === "account"
              ? "bg-[#0F5132] dark:bg-[#10B981] text-white dark:text-[#090F0D]"
              : "text-stone-700 dark:text-stone-200"
          }`}
        >
          تسجيل / حساب متبرع
        </button>
      </div>

      {/* ================================================================= */}
      {/* TAB 1: URGENT NO-LOGIN EMERGENCY BLOOD SEARCH                     */}
      {/* ================================================================= */}
      {mainTab === "emergency" && (
        <div className="space-y-6">
          {/* Quick Actions */}
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => setPreCheckOpen(true)}
              className="flex-1 inline-flex items-center justify-center gap-1.5 rounded-xl border border-stone-300 dark:border-[#233830] bg-white dark:bg-[#121E1A] text-xs font-bold min-h-[42px] px-3 cursor-pointer"
            >
              <UserCheck className="w-4 h-4 text-[#0F5132] dark:text-[#10B981]" strokeWidth={1.5} />
              <span>فحص الأهلية</span>
            </button>
            <button
              type="button"
              onClick={() => setSosOpen((v) => !v)}
              className="flex-1 inline-flex items-center justify-center gap-1.5 rounded-xl bg-[#B91C1C] text-white text-xs font-bold min-h-[42px] px-3 cursor-pointer"
            >
              <PlusCircle className="w-4 h-4" strokeWidth={1.5} />
              <span>نشر استغاثة عاجلة</span>
            </button>
          </div>

          {/* Smart Filter Bar */}
          <section className="rounded-2xl bg-white dark:bg-[#121E1A] border border-stone-200 dark:border-[#233830] p-4 space-y-3.5">
            <div className="flex items-center justify-between">
              <h2 className="text-sm font-extrabold text-[#0F5132] dark:text-[#10B981] flex items-center gap-1.5">
                <Search className="w-4 h-4" strokeWidth={1.5} />
                <span>اختر فصيلة الدم والمدينة</span>
              </h2>
              <span className="text-[11px] font-bold px-2.5 py-0.5 rounded-full bg-[#0F5132]/10 dark:bg-[#1A2E27] text-[#0F5132] dark:text-[#6EE7B7]">
                {visibleDonors.length} نتيجة
              </span>
            </div>

            {/* Blood Group Pills with Live Counts */}
            <div className="flex flex-wrap gap-1.5" dir="ltr">
              <button
                type="button"
                onClick={() => setFilterBlood("ALL")}
                className={`px-3 py-1.5 rounded-xl text-xs font-extrabold border cursor-pointer ${
                  filterBlood === "ALL"
                    ? "bg-[#0F5132] text-white border-[#0F5132]"
                    : "bg-[#F8F7F4] dark:bg-[#090F0D] border-stone-200 dark:border-[#233830]"
                }`}
              >
                الكل ({countsByBloodType.ALL})
              </button>
              {BLOOD_TYPES.map((bt) => (
                <button
                  key={bt}
                  type="button"
                  onClick={() => setFilterBlood(bt)}
                  className={`px-2.5 py-1.5 rounded-xl text-xs font-extrabold border cursor-pointer ${
                    filterBlood === bt
                      ? "bg-[#B91C1C] text-white border-[#B91C1C]"
                      : "bg-[#F8F7F4] dark:bg-[#090F0D] border-stone-200 dark:border-[#233830]"
                  }`}
                >
                  {bt} ({countsByBloodType[bt] ?? 0})
                </button>
              ))}
            </div>

            {/* Arabic-Normalized City/Village Input + Suggestions */}
            <div className="space-y-2">
              <input
                type="text"
                list="egypt-city-suggestions"
                value={filterCity}
                onChange={(e) => setFilterCity(e.target.value)}
                placeholder="ابحث بالمدينة أو القرية (مثال: كفر شريف، المنصورة، القاهرة)..."
                className="w-full rounded-xl border border-stone-200 dark:border-[#233830] bg-[#F8F7F4] dark:bg-[#090F0D] px-3.5 py-2.5 text-sm"
              />
              <datalist id="egypt-city-suggestions">
                {POPULAR_CITIES.map((c) => (
                  <option key={c} value={c} />
                ))}
              </datalist>
            </div>

            <div className="flex flex-wrap gap-3 text-xs">
              <label className="inline-flex items-center gap-1.5 cursor-pointer font-semibold">
                <input
                  type="checkbox"
                  checked={availableOnly}
                  onChange={(e) => setAvailableOnly(e.target.checked)}
                  className="rounded text-[#0F5132]"
                />
                <span>المتاحون للتبرع الآن فقط</span>
              </label>

              {filterBlood !== "ALL" && (
                <label className="inline-flex items-center gap-1.5 cursor-pointer font-semibold">
                  <input
                    type="checkbox"
                    checked={includeCompatible}
                    onChange={(e) => setIncludeCompatible(e.target.checked)}
                    className="rounded text-[#0F5132]"
                  />
                  <span>عرض الفصائل المتوافقة طبياً</span>
                </label>
              )}
            </div>
          </section>

          {/* Donor Results Cards */}
          <section className="space-y-3">
            {visibleDonors.map((donor) => {
              const elig = getDonorEligibility(donor);
              const isRevealed = Boolean(revealedDonorIds[donor.id]);

              return (
                <div
                  key={donor.id}
                  className="rounded-2xl bg-white dark:bg-[#121E1A] border border-stone-200 dark:border-[#233830] p-4 space-y-3 shadow-sm"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <p className="font-extrabold text-sm">{donor.full_name}</p>
                      <p className="text-xs opacity-75 mt-0.5">
                        {donor.city_village || donor.governorate}
                        {donor.governorate && donor.city_village !== donor.governorate
                          ? ` — ${donor.governorate}`
                          : ""}
                      </p>
                      <div className="flex flex-wrap items-center gap-1.5 mt-1.5">
                        <span
                          className={`inline-flex items-center gap-1 text-[11px] font-bold px-2.5 py-0.5 rounded-full ${
                            elig.eligible
                              ? "bg-[#0F5132]/10 dark:bg-[#1A2E27] text-[#0F5132] dark:text-[#6EE7B7]"
                              : "bg-amber-100 dark:bg-amber-950/40 text-amber-800 dark:text-amber-300"
                          }`}
                        >
                          {elig.eligible ? "متاح الآن" : "في فترة راحة طبية"}
                        </span>
                        {filterBlood !== "ALL" && (
                          <span
                            className={`inline-flex items-center gap-1 text-[10px] font-bold px-2 py-0.5 rounded-full ${
                              donor.blood_type === filterBlood
                                ? "bg-emerald-100 dark:bg-emerald-950/50 text-emerald-800 dark:text-emerald-300"
                                : "bg-[#C8A951]/20 text-[#926B10] dark:text-[#FDE68A]"
                            }`}
                          >
                            {donor.blood_type === filterBlood ? "مطابق تماماً" : "متبرع متوافق طبياً"}
                          </span>
                        )}
                        <span className="text-[10px] opacity-65">
                          {donor.last_donation_date
                            ? `آخر تبرع: ${donor.last_donation_date}`
                            : "لم يتبرع مؤخراً"}
                        </span>
                      </div>
                    </div>

                    <span
                      dir="ltr"
                      className="text-sm font-extrabold text-white bg-[#B91C1C] px-3 py-1 rounded-xl shrink-0"
                    >
                      {donor.blood_type}
                    </span>
                  </div>

                  {/* Anti-Scraping 1-Tap Reveal & Contact */}
                  {!isRevealed ? (
                    <div className="flex items-center justify-between gap-2 rounded-xl bg-[#F8F7F4] dark:bg-[#090F0D] border border-stone-200 dark:border-[#233830] p-2.5">
                      <span dir="ltr" className="text-xs font-mono font-bold opacity-75">
                        {maskPhoneMiddle(donor.phone)}
                      </span>
                      <button
                        type="button"
                        onClick={() => handleRevealDonorPhone(donor.id)}
                        className="rounded-lg bg-[#0F5132] text-white text-xs font-bold px-3 py-2 cursor-pointer"
                      >
                        إظهار الرقم والاتصال العاجل
                      </button>
                    </div>
                  ) : (
                    <div className="space-y-2">
                      <p dir="ltr" className="text-center font-mono text-sm font-extrabold text-[#0F5132] dark:text-[#6EE7B7]">
                        {donor.phone}
                      </p>
                      <div className="flex items-center gap-2">
                        <a
                          href={toEgyptTelLink(donor.phone)}
                          className="flex-1 inline-flex items-center justify-center gap-1.5 rounded-xl bg-[#0F5132] text-white text-xs font-bold min-h-[42px]"
                        >
                          <Phone className="w-3.5 h-3.5" strokeWidth={1.5} />
                          <span>اتصال مباشر</span>
                        </a>
                        <a
                          href={toEgyptWhatsAppLink(
                            donor.phone,
                            `السلام عليكم، نحتاج متبرع دم فصيلة (${filterBlood !== "ALL" ? filterBlood : donor.blood_type}) في (${donor.city_village || donor.governorate}) بشكل عاجل عبر منصة أثر الخير. هل يمكنك المساعدة؟`
                          )}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="flex-1 inline-flex items-center justify-center gap-1.5 rounded-xl border border-[#0F5132] text-[#0F5132] dark:text-[#6EE7B7] text-xs font-bold min-h-[42px]"
                        >
                          <MessageCircle className="w-3.5 h-3.5" strokeWidth={1.5} />
                          <span>واتساب عاجل</span>
                        </a>
                      </div>
                    </div>
                  )}
                </div>
              );
            })}

            {visibleDonors.length === 0 && (
              <div className="rounded-2xl bg-white dark:bg-[#121E1A] border border-stone-200 dark:border-[#233830] p-6 text-center text-xs text-stone-500">
                لا يوجد متبرعون مطابقون للبحث حالياً. جرّب اختيار «الكل» أو تفعيل الفصائل المتوافقة طبياً.
              </div>
            )}
          </section>

          {/* Emergency SOS Form & Board */}
          {sosOpen && (
            <form
              onSubmit={handleCreateSos}
              className="rounded-2xl bg-white dark:bg-[#121E1A] border border-[#B91C1C]/30 p-4 space-y-3"
            >
              <h3 className="font-bold text-sm">إضافة طلب دم عاجل</h3>
              <div className="grid grid-cols-2 gap-2.5">
                <select
                  value={sosBlood}
                  onChange={(e) => setSosBlood(e.target.value as BloodType)}
                  className="rounded-xl border border-stone-200 dark:border-[#233830] bg-[#F8F7F4] dark:bg-[#090F0D] px-3 py-2 text-sm"
                >
                  {BLOOD_TYPES.map((bt) => (
                    <option key={bt} value={bt}>
                      {bt}
                    </option>
                  ))}
                </select>
                <input
                  type="number"
                  min={1}
                  max={20}
                  value={sosUnits}
                  onChange={(e) => setSosUnits(Number(e.target.value) || 1)}
                  placeholder="عدد الأكياس"
                  className="rounded-xl border border-stone-200 dark:border-[#233830] bg-[#F8F7F4] dark:bg-[#090F0D] px-3 py-2 text-sm"
                />
              </div>
              <input
                type="text"
                required
                value={sosHospital}
                onChange={(e) => setSosHospital(e.target.value)}
                placeholder="اسم المستشفى / المركز الطبي"
                className="w-full rounded-xl border border-stone-200 dark:border-[#233830] bg-[#F8F7F4] dark:bg-[#090F0D] px-3 py-2 text-sm"
              />
              <div className="grid grid-cols-2 gap-2.5">
                <input
                  type="text"
                  required
                  value={sosCity}
                  onChange={(e) => setSosCity(e.target.value)}
                  placeholder="المدينة / المنطقة"
                  className="rounded-xl border border-stone-200 dark:border-[#233830] bg-[#F8F7F4] dark:bg-[#090F0D] px-3 py-2 text-sm"
                />
                <input
                  type="tel"
                  required
                  value={sosPhone}
                  onChange={(e) => setSosPhone(e.target.value)}
                  placeholder="رقم هاتف المرافق"
                  className="rounded-xl border border-stone-200 dark:border-[#233830] bg-[#F8F7F4] dark:bg-[#090F0D] px-3 py-2 text-sm"
                />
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
                  className="px-4 py-2 rounded-xl border border-stone-200 dark:border-[#233830] text-xs cursor-pointer"
                >
                  إلغاء
                </button>
                <button
                  type="submit"
                  className="px-5 py-2 rounded-xl bg-[#B91C1C] text-white text-xs font-bold cursor-pointer"
                >
                  نشر الاستغاثة
                </button>
              </div>
            </form>
          )}

          {/* Emergency SOS Board */}
          <section className="space-y-3">
            <div className="flex items-center gap-2 text-[#B91C1C] dark:text-red-400">
              <ShieldAlert className="w-5 h-5" strokeWidth={1.5} />
              <h2 className="text-base font-bold">نداءات الاستغاثة العاجلة</h2>
            </div>

            {sosList.map((req) => (
              <div
                key={req.id}
                className="rounded-2xl bg-white dark:bg-[#121E1A] border border-stone-200 dark:border-[#233830] overflow-hidden shadow-sm"
              >
                <div
                  ref={(el) => {
                    sosCardRefs.current[req.id] = el;
                  }}
                  className="p-4 bg-white text-[#111827] space-y-2.5"
                >
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <BrandLogo size={26} />
                      <span className="text-[11px] font-bold text-[#B91C1C] bg-[#B91C1C]/10 px-2.5 py-0.5 rounded-full">
                        استغاثة دم عاجلة
                      </span>
                    </div>
                    <span
                      dir="ltr"
                      className="text-base font-extrabold text-white bg-[#B91C1C] px-2.5 py-0.5 rounded-lg"
                    >
                      {req.blood_type}
                    </span>
                  </div>

                  <div>
                    <p className="font-bold text-sm">{req.hospital}</p>
                    <p className="text-xs text-stone-600 mt-0.5">
                      {req.city_village || req.governorate} • مطلوب {req.units_needed} كيس دم
                    </p>
                    {req.notes && (
                      <p className="text-xs text-stone-700 mt-2 bg-[#F8F7F4] p-2 rounded-xl border border-stone-200">
                        {req.notes}
                      </p>
                    )}
                  </div>

                  <div className="space-y-1 pt-1">
                    <div className="flex justify-between text-[11px] font-bold text-stone-600">
                      <span>المطلوب: {req.units_needed} متبرعين</span>
                      <span>استجاب: {sosResponses[req.id] ?? 0}</span>
                    </div>
                    <div className="w-full h-2 rounded-full bg-stone-200 overflow-hidden">
                      <div
                        className="h-full bg-[#0F5132] transition-all"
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

                <div className="px-4 py-3 bg-[#F8F7F4] dark:bg-[#090F0D] border-t border-stone-200 dark:border-[#233830] space-y-2">
                  <button
                    type="button"
                    onClick={() => handleOnMyWay(req)}
                    disabled={Boolean(respondedIds[req.id])}
                    className="w-full inline-flex items-center justify-center gap-1.5 rounded-xl bg-[#B91C1C] disabled:opacity-60 text-white text-xs font-bold py-2.5 cursor-pointer"
                  >
                    <span>{respondedIds[req.id] ? "تم تسجيل استجابتك ✓" : "أنا في الطريق الآن 🚑"}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => handleFulfillSos(req)}
                    className="w-full inline-flex items-center justify-center gap-1.5 rounded-xl border border-[#0F5132]/40 text-[#0F5132] dark:text-[#6EE7B7] text-xs font-bold py-2 cursor-pointer"
                  >
                    <CheckCircle2 className="w-3.5 h-3.5" />
                    <span>تم الاكتفاء — إغلاق الحالة</span>
                  </button>
                  <div className="flex items-center gap-2">
                    <a
                      href={toEgyptTelLink(req.contact_phone)}
                      className="flex-1 inline-flex items-center justify-center gap-1 rounded-xl bg-[#0F5132] text-white text-xs font-bold py-2"
                    >
                      <Phone className="w-3.5 h-3.5" />
                      <span>اتصال</span>
                    </a>
                    <a
                      href={toEgyptWhatsAppLink(
                        req.contact_phone,
                        `استغاثة دم عاجلة (${req.blood_type}) في ${req.hospital}`
                      )}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="flex-1 inline-flex items-center justify-center gap-1 rounded-xl border border-stone-300 dark:border-[#233830] bg-white dark:bg-[#121E1A] text-xs font-semibold py-2"
                    >
                      <MessageCircle className="w-3.5 h-3.5 text-[#0F5132]" />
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
                      className="inline-flex items-center gap-1 rounded-xl border border-[#C8A951] bg-white dark:bg-[#121E1A] text-xs font-semibold px-3 py-2 cursor-pointer"
                    >
                      <Download className="w-3.5 h-3.5 text-[#C8A951]" />
                    </button>
                  </div>
                </div>
              </div>
            ))}
          </section>

          {/* Live Recharts Distribution */}
          <section className="rounded-2xl bg-white dark:bg-[#121E1A] border border-stone-200 dark:border-[#233830] p-4 space-y-2">
            <h3 className="text-sm font-bold text-[#0F5132] dark:text-[#10B981]">
              توزيع المتبرعين المتاحين حسب الفصيلة
            </h3>
            <div className="h-52 w-full" dir="ltr">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={chartData}>
                  <XAxis dataKey="bloodType" tick={{ fontSize: 11 }} />
                  <YAxis allowDecimals={false} tick={{ fontSize: 11 }} />
                  <Tooltip />
                  <Bar dataKey="count" radius={[6, 6, 0, 0]}>
                    {chartData.map((entry) => (
                      <Cell
                        key={entry.bloodType}
                        fill={entry.bloodType.includes("-") ? "#B91C1C" : "#0F5132"}
                      />
                    ))}
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
            </div>
          </section>
        </div>
      )}

      {/* ================================================================= */}
      {/* TAB 2: DONOR REGISTRATION / LOGIN / PROFILE & 90-DAY REST         */}
      {/* ================================================================= */}
      {mainTab === "account" && (
        <div className="space-y-5">
          {!signedInUserId ? (
            <div className="rounded-3xl bg-white dark:bg-[#121E1A] border border-stone-200 dark:border-[#233830] p-5 shadow-sm space-y-5">
              <div className="text-center space-y-1">
                <h2 className="text-xl font-extrabold text-[#0F5132] dark:text-[#10B981]">
                  حساب المتبرع بالدم
                </h2>
                <p className="text-xs text-stone-600 dark:text-stone-300">
                  سجّل بياناتك مرة واحدة لإدارة توفرك وإصدار شهادة المتبرع
                </p>
              </div>

              <div className="grid grid-cols-2 rounded-xl bg-[#F8F7F4] dark:bg-[#090F0D] border border-stone-200 dark:border-[#233830] p-1">
                <button
                  type="button"
                  onClick={() => setAuthMode("register")}
                  className={`min-h-[44px] rounded-lg text-xs font-bold cursor-pointer ${
                    authMode === "register"
                      ? "bg-[#0F5132] text-white"
                      : "text-stone-600 dark:text-stone-300"
                  }`}
                >
                  إنشاء حساب جديد
                </button>
                <button
                  type="button"
                  onClick={() => setAuthMode("login")}
                  className={`min-h-[44px] rounded-lg text-xs font-bold cursor-pointer ${
                    authMode === "login" || authMode === "verify_otp"
                      ? "bg-[#0F5132] text-white"
                      : "text-stone-600 dark:text-stone-300"
                  }`}
                >
                  تسجيل الدخول
                </button>
              </div>

              {registrationSent && (
                <div className="rounded-2xl bg-[#0F5132]/10 dark:bg-[#1A2E27] border border-[#0F5132]/40 p-4 space-y-3">
                  <p className="text-xs font-semibold text-[#0F5132] dark:text-[#6EE7B7] leading-relaxed">
                    تم إنشاء حسابك بنجاح وإرسال رسالة التفعيل إلى بريدك الإلكتروني. يرجى فتح بريدك والضغط على رابط التفعيل (أو إدخال رمز التحقق) ثم تسجيل الدخول.
                  </p>
                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      onClick={handleResendConfirmation}
                      disabled={resendCooldown > 0}
                      className="rounded-xl bg-[#0F5132] text-white text-xs font-bold px-3 py-2 cursor-pointer disabled:opacity-50"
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
                <form onSubmit={handleRegister} className="space-y-3.5">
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

                  <div>
                    <label className="block text-xs font-bold mb-1">5. تاريخ الميلاد *</label>
                    <ArabicDatePicker value={birthDate} onChange={setBirthDate} />
                  </div>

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

                  <p className="text-[11px] text-center text-stone-500 dark:text-stone-400">
                    بالتسجيل فإنك توافق على{" "}
                    <Link href="/privacy" className="text-[#0F5132] dark:text-[#10B981] font-bold underline">
                      سياسة الخصوصية وحماية بيانات المتبرعين
                    </Link>
                  </p>

                  <button
                    type="submit"
                    disabled={authLoading}
                    className="w-full rounded-xl bg-[#0F5132] hover:opacity-90 text-white font-bold min-h-[48px] text-sm cursor-pointer disabled:opacity-60"
                  >
                    {authLoading ? "جاري التسجيل..." : "تسجيل حساب متبرع"}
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
                    className="w-full rounded-xl bg-[#0F5132] text-white font-bold min-h-[48px] text-sm cursor-pointer disabled:opacity-60"
                  >
                    {authLoading ? "جاري التفعيل..." : "تفعيل الحساب والدخول"}
                  </button>
                </form>
              ) : authMode === "forgot_password" ? (
                <form onSubmit={handleForgotPassword} className="space-y-4">
                  <p className="text-xs text-stone-600 dark:text-stone-300 leading-relaxed">
                    أدخل بريدك الإلكتروني المسجل وسنرسل لك رابطاً آمناً لإعادة تعيين كلمة المرور.
                  </p>
                  <div>
                    <label className="block text-xs font-bold mb-1">البريد الإلكتروني</label>
                    <input
                      type="email"
                      required
                      dir="ltr"
                      value={resetEmail}
                      onChange={(e) => setResetEmail(e.target.value)}
                      placeholder="name@gmail.com"
                      className="w-full rounded-xl border border-stone-200 dark:border-[#233830] bg-[#F8F7F4] dark:bg-[#090F0D] px-3.5 py-2.5 text-sm text-left"
                    />
                  </div>
                  <button
                    type="submit"
                    disabled={authLoading}
                    className="w-full rounded-xl bg-[#0F5132] text-white font-bold min-h-[48px] text-sm cursor-pointer disabled:opacity-60"
                  >
                    {authLoading ? "جاري الإرسال..." : "إرسال رابط الاستعادة"}
                  </button>
                  <button
                    type="button"
                    onClick={() => setAuthMode("login")}
                    className="w-full text-center text-xs font-bold text-stone-500 underline cursor-pointer"
                  >
                    العودة إلى تسجيل الدخول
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
                    <div className="flex justify-end pt-1">
                      <button
                        type="button"
                        onClick={() => {
                          setResetEmail(loginIdentifier.includes("@") ? loginIdentifier : "");
                          setAuthMode("forgot_password");
                        }}
                        className="text-xs font-bold text-[#0F5132] dark:text-[#6EE7B7] underline cursor-pointer"
                      >
                        نسيت كلمة المرور؟
                      </button>
                    </div>
                  </div>

                  <button
                    type="submit"
                    disabled={authLoading}
                    className="w-full rounded-xl bg-[#0F5132] text-white font-bold min-h-[48px] text-sm cursor-pointer disabled:opacity-60"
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
          ) : (
            <div className="space-y-5">
              {/* Digital Donor Card & Earned Milestone Badges */}
              <div className="rounded-3xl bg-[#0B3B24] text-white border border-[#D4AF37]/50 p-5 space-y-4 shadow-md">
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div>
                    <span className="text-[11px] font-bold text-[#FDE68A]">
                      بطاقة المتبرع الرقمية {username ? `(@${username})` : ""}
                    </span>
                    <h2 className="text-xl font-extrabold mt-0.5">
                      {fullName || "بطل العطاء الإنساني"}
                    </h2>
                    <p className="text-xs text-emerald-100 mt-0.5">
                      {cityVillage || "غير محدد"}
                      {birthDate && /^\d{4}-\d{2}-\d{2}$/.test(birthDate)
                        ? ` • ${new Date().getFullYear() - Number(birthDate.slice(0, 4))} سنة`
                        : ""}
                    </p>
                  </div>

                  <div className="flex items-center gap-2">
                    <span
                      dir="ltr"
                      className="rounded-xl bg-[#B91C1C] text-white text-sm font-extrabold px-3 py-1.5 border border-[#FDE68A]/50"
                    >
                      {bloodType}
                    </span>
                    <button
                      type="button"
                      onClick={handleLogout}
                      className="inline-flex items-center gap-1 rounded-xl bg-white/10 hover:bg-white/20 text-xs font-bold px-3 py-1.5 text-red-200 cursor-pointer"
                    >
                      <LogOut className="w-3.5 h-3.5" />
                      <span>خروج</span>
                    </button>
                  </div>
                </div>

                {/* Milestone Badges */}
                <div className="flex flex-wrap gap-1.5">
                  <span className="inline-flex items-center gap-1 rounded-full bg-white/15 border border-[#D4AF37]/40 px-3 py-1 text-[11px] font-bold text-[#FDE68A]">
                    🏅 متبرع مبادر
                  </span>
                  {(totalDonations >= 1 || livesSavedCount >= 1) && (
                    <span className="inline-flex items-center gap-1 rounded-full bg-[#D4AF37] text-[#0F172A] px-3 py-1 text-[11px] font-extrabold">
                      ❤️ منقذ حياة ({Math.max(totalDonations, livesSavedCount)})
                    </span>
                  )}
                  {(tasbihLifetime > 0 || Object.keys(adhkarProgress).length > 0) && (
                    <span className="inline-flex items-center gap-1 rounded-full bg-emerald-500/25 border border-emerald-300/40 px-3 py-1 text-[11px] font-bold text-emerald-100">
                      📿 مواظب على الأذكار
                    </span>
                  )}
                </div>

                {/* Quick Shortcuts */}
                <div className="grid grid-cols-3 gap-2 pt-1">
                  <button
                    type="button"
                    onClick={() =>
                      certificateSectionRef.current?.scrollIntoView({ behavior: "smooth", block: "start" })
                    }
                    className="rounded-xl bg-[#D4AF37] text-[#0F172A] text-[11px] font-extrabold py-2 px-2 cursor-pointer"
                  >
                    عرض وتحميل شهادة التقدير
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      editSectionRef.current?.scrollIntoView({ behavior: "smooth", block: "start" })
                    }
                    className="rounded-xl bg-white/15 hover:bg-white/20 text-white text-[11px] font-bold py-2 px-2 cursor-pointer"
                  >
                    تعديل البيانات
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      passwordSectionRef.current?.scrollIntoView({ behavior: "smooth", block: "start" })
                    }
                    className="rounded-xl bg-white/15 hover:bg-white/20 text-white text-[11px] font-bold py-2 px-2 cursor-pointer"
                  >
                    تغيير كلمة المرور
                  </button>
                </div>
              </div>

              {/* Logged-in Donor Profile Card */}
              <div
                ref={editSectionRef}
                className="rounded-2xl bg-white dark:bg-[#121E1A] border border-stone-200 dark:border-[#233830] p-5 space-y-4"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <h3 className="text-base font-bold text-[#0F5132] dark:text-[#10B981]">
                    تعديل البيانات وحالة التوفر
                  </h3>
                </div>

                {/* 90-Day Medical Rest Status Banner */}
                <div
                  className={`rounded-2xl p-3.5 text-xs font-bold flex items-center gap-2 ${
                    myEligibility.eligible
                      ? "bg-[#0F5132]/10 dark:bg-[#1A2E27] text-[#0F5132] dark:text-[#6EE7B7]"
                      : "bg-amber-100 dark:bg-amber-950/40 text-amber-800 dark:text-amber-300"
                  }`}
                >
                  <Heart className="w-4 h-4 shrink-0" />
                  <span>
                    {myEligibility.eligible
                      ? myEligibility.label
                      : myEligibility.daysRemaining > 0
                      ? `في فترة راحة طبية — متبقي ${myEligibility.daysRemaining} يوم للعودة للتبرع تلقائياً`
                      : myEligibility.label}
                  </span>
                </div>

                <div className="grid grid-cols-1 gap-3">
                  <input
                    type="text"
                    value={fullName}
                    onChange={(e) => setFullName(e.target.value)}
                    placeholder="الاسم الكامل"
                    className="w-full rounded-xl border border-stone-200 dark:border-[#233830] bg-[#F8F7F4] dark:bg-[#090F0D] px-3 py-2 text-sm"
                  />
                  <div className="grid grid-cols-2 gap-2.5">
                    <input
                      type="tel"
                      value={phone}
                      onChange={(e) => setPhone(e.target.value)}
                      placeholder="الهاتف"
                      className="rounded-xl border border-stone-200 dark:border-[#233830] bg-[#F8F7F4] dark:bg-[#090F0D] px-3 py-2 text-sm"
                    />
                    <select
                      value={bloodType}
                      onChange={(e) => setBloodType(e.target.value as BloodType)}
                      className="rounded-xl border border-stone-200 dark:border-[#233830] bg-[#F8F7F4] dark:bg-[#090F0D] px-3 py-2 text-sm"
                    >
                      {BLOOD_TYPES.map((bt) => (
                        <option key={bt} value={bt}>
                          {bt}
                        </option>
                      ))}
                    </select>
                  </div>
                  <input
                    type="text"
                    value={cityVillage}
                    onChange={(e) => setCityVillage(e.target.value)}
                    placeholder="المدينة / المنطقة"
                    className="w-full rounded-xl border border-stone-200 dark:border-[#233830] bg-[#F8F7F4] dark:bg-[#090F0D] px-3 py-2 text-sm"
                  />
                </div>

                <div className="flex flex-wrap gap-2">
                  <button
                    type="button"
                    onClick={() => saveDonorProfile()}
                    className="flex-1 rounded-xl bg-[#0F5132] text-white text-xs font-bold min-h-[44px] px-4 cursor-pointer"
                  >
                    حفظ التعديلات
                  </button>
                  <button
                    type="button"
                    onClick={() => setConfirmDonatedModal(true)}
                    className="flex-1 inline-flex items-center justify-center gap-1.5 rounded-xl bg-[#C8A951] text-[#111827] text-xs font-bold min-h-[44px] px-4 cursor-pointer"
                  >
                    <CheckCircle2 className="w-4 h-4" />
                    <span>تبرعت بالدم اليوم</span>
                  </button>
                  <button
                    type="button"
                    onClick={handleTogglePause}
                    className="w-full inline-flex items-center justify-center gap-1.5 rounded-xl border border-stone-300 dark:border-[#233830] text-xs font-semibold min-h-[42px] cursor-pointer"
                  >
                    {isPaused ? (
                      <>
                        <PlayCircle className="w-4 h-4 text-[#0F5132]" />
                        <span>تفعيل التوفر</span>
                      </>
                    ) : (
                      <>
                        <PauseCircle className="w-4 h-4 text-amber-600" />
                        <span>غير متاح مؤقتاً</span>
                      </>
                    )}
                  </button>
                  <button
                    type="button"
                    onClick={() => setConfirmDeleteModal(true)}
                    className="w-full inline-flex items-center justify-center gap-1.5 rounded-xl border border-red-200 dark:border-red-900/50 text-[#B91C1C] dark:text-red-400 text-xs font-semibold min-h-[40px] cursor-pointer"
                  >
                    <span>حذف الحساب نهائياً</span>
                  </button>
                </div>
              </div>

              {/* Change Password Card */}
              <form
                ref={passwordSectionRef}
                onSubmit={handleChangePassword}
                className="rounded-2xl bg-white dark:bg-[#121E1A] border border-stone-200 dark:border-[#233830] p-5 space-y-3"
              >
                <h3 className="text-sm font-extrabold text-[#0F5132] dark:text-[#10B981]">
                  تغيير كلمة المرور
                </h3>
                <div className="relative">
                  <input
                    type={showNewPass ? "text" : "password"}
                    minLength={8}
                    required
                    value={newPasswordInput}
                    onChange={(e) => setNewPasswordInput(e.target.value)}
                    placeholder="كلمة المرور الجديدة (8 أحرف وأرقام على الأقل)"
                    className="w-full rounded-xl border border-stone-200 dark:border-[#233830] bg-[#F8F7F4] dark:bg-[#090F0D] px-3.5 py-2.5 text-sm pl-10"
                  />
                  <button
                    type="button"
                    onClick={() => setShowNewPass((v) => !v)}
                    className="absolute left-3 top-2.5 text-stone-400 cursor-pointer"
                  >
                    {showNewPass ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                </div>
                <input
                  type={showNewPass ? "text" : "password"}
                  minLength={8}
                  required
                  value={confirmNewPassword}
                  onChange={(e) => setConfirmNewPassword(e.target.value)}
                  placeholder="تأكيد كلمة المرور الجديدة"
                  className="w-full rounded-xl border border-stone-200 dark:border-[#233830] bg-[#F8F7F4] dark:bg-[#090F0D] px-3.5 py-2.5 text-sm"
                />
                <button
                  type="submit"
                  disabled={changingPass}
                  className="w-full rounded-xl bg-[#0F5132] text-white text-xs font-bold min-h-[42px] cursor-pointer disabled:opacity-60"
                >
                  {changingPass ? "جاري التحديث..." : "تحديث كلمة المرور"}
                </button>
              </form>

              {/* Honor Card & PDF Certificate */}
              <div
                ref={certificateSectionRef}
                className="rounded-2xl bg-white dark:bg-[#121E1A] border border-stone-200 dark:border-[#233830] p-5 space-y-3"
              >
                <div
                  ref={honorCardRef}
                  className="rounded-2xl bg-[#0F5132] text-white p-5 space-y-3 text-center border border-[#C8A951]/50"
                >
                  <div className="flex items-center justify-between">
                    <BrandLogo size={34} />
                    <span className="inline-flex items-center gap-1 text-[11px] font-bold bg-[#C8A951] text-[#111827] px-2.5 py-1 rounded-full">
                      <Award className="w-3.5 h-3.5" />
                      <span>بطل أثر الخير</span>
                    </span>
                  </div>
                  <p className="text-lg font-extrabold">{fullName || "متبرع أثر الخير"}</p>
                  <p className="text-xs text-[#FDE68A]">{cityVillage}</p>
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
                  onClick={shareAppreciationCard}
                  className="w-full inline-flex items-center justify-center gap-2 rounded-xl bg-[#C8A951] text-[#111827] text-xs font-extrabold min-h-[44px] cursor-pointer"
                >
                  <Award className="w-4 h-4" />
                  <span>مشاركة بطاقة «منقذ حياة» (بدون رقم الهاتف)</span>
                </button>

                <button
                  type="button"
                  onClick={() =>
                    downloadElementAsPng(honorCardRef.current, "athar-alkhair-donor-badge.png")
                  }
                  className="w-full inline-flex items-center justify-center gap-2 rounded-xl border border-[#0F5132] dark:border-[#10B981] text-[#0F5132] dark:text-[#10B981] text-xs font-bold min-h-[44px] cursor-pointer"
                >
                  <Download className="w-4 h-4" />
                  <span>تحميل شارة &quot;بطل أثر الخير&quot;</span>
                </button>

                <CertificateGenerator
                  type="blood"
                  recipientName={fullName}
                  bloodType={bloodType}
                />
              </div>
            </div>
          )}
        </div>
      )}

      {/* Custom Delete Account Confirmation Modal */}
      {confirmDeleteModal && (
        <div className="fixed inset-0 z-[105] bg-black/55 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="w-full max-w-sm rounded-3xl bg-white dark:bg-[#121E1A] border border-stone-200 dark:border-[#233830] p-6 space-y-4 shadow-2xl text-center">
            <AlertTriangle className="w-10 h-10 mx-auto text-[#B91C1C]" />
            <h3 className="text-lg font-extrabold">حذف حساب المتبرع نهائياً</h3>
            <p className="text-xs text-stone-600 dark:text-stone-300 leading-relaxed">
              سيتم حذف ملفك الشخصي وبياناتك من شبكة بنك الدم بشكل نهائي ولا يمكن التراجع عن هذا الإجراء.
            </p>
            <div className="flex gap-2">
              <button
                type="button"
                onClick={() => setConfirmDeleteModal(false)}
                className="flex-1 rounded-xl border border-stone-300 dark:border-[#233830] text-xs font-bold min-h-[44px] cursor-pointer"
              >
                إلغاء
              </button>
              <button
                type="button"
                disabled={deletingAccount}
                onClick={handleDeleteAccount}
                className="flex-1 rounded-xl bg-[#B91C1C] text-white text-xs font-bold min-h-[44px] cursor-pointer disabled:opacity-60"
              >
                {deletingAccount ? "جاري الحذف..." : "تأكيد الحذف"}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Custom 90-Day Donation Confirmation Modal */}
      {confirmDonatedModal && (
        <div className="fixed inset-0 z-[105] bg-black/55 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="w-full max-w-sm rounded-3xl bg-white dark:bg-[#121E1A] border border-stone-200 dark:border-[#233830] p-6 space-y-4 shadow-2xl text-center">
            <Heart className="w-10 h-10 mx-auto text-[#B91C1C]" />
            <h3 className="text-lg font-extrabold">تأكيد التبرع بالدم اليوم</h3>
            <p className="text-xs text-stone-600 dark:text-stone-300 leading-relaxed">
              عند التأكيد سيتم تسجيل تبرعك اليوم وتفعيل فترة الراحة الطبية لمدة 90 يوماً تلقائياً حفاظاً على صحتك.
            </p>
            <div className="flex gap-2">
              <button
                type="button"
                onClick={() => setConfirmDonatedModal(false)}
                className="flex-1 rounded-xl border border-stone-300 dark:border-[#233830] text-xs font-bold min-h-[44px] cursor-pointer"
              >
                إلغاء
              </button>
              <button
                type="button"
                onClick={confirmDonatedToday}
                className="flex-1 rounded-xl bg-[#0F5132] text-white text-xs font-bold min-h-[44px] cursor-pointer"
              >
                نعم، تبرعت اليوم ✓
              </button>
            </div>
          </div>
        </div>
      )}

      {/* 5-Question Medical Pre-Check Modal */}
      {preCheckOpen && (
        <div className="fixed inset-0 z-50 bg-black/50 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="w-full max-w-lg rounded-2xl bg-white dark:bg-[#121E1A] border border-stone-200 dark:border-[#233830] p-6 space-y-4 shadow-xl">
            <div className="flex items-center justify-between">
              <h3 className="text-lg font-bold text-[#0F5132] dark:text-[#10B981]">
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
                    className="mt-1 rounded text-[#0F5132]"
                  />
                  <span>{q}</span>
                </label>
              ))}
            </div>

            <div
              className={`rounded-xl p-3 text-xs sm:text-sm font-semibold flex items-center gap-2 ${
                allPreCheckPassed
                  ? "bg-[#0F5132]/10 text-[#0F5132] dark:text-[#6EE7B7]"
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
