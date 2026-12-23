export interface Governorate {
  id: string;
  name: string;
  lat: number;
  lng: number;
}

export const EGYPT_GOVERNORATES: Governorate[] = [
  { id: "cairo", name: "القاهرة", lat: 30.0444, lng: 31.2357 },
  { id: "giza", name: "الجيزة", lat: 30.0131, lng: 31.2089 },
  { id: "alexandria", name: "الإسكندرية", lat: 31.2001, lng: 29.9187 },
  { id: "dakahlia", name: "الدقهلية", lat: 31.0409, lng: 31.3785 },
  { id: "sharqia", name: "الشرقية", lat: 30.5852, lng: 31.502 },
  { id: "gharbia", name: "الغربية", lat: 30.7865, lng: 31.0004 },
  { id: "qalyubia", name: "القليوبية", lat: 30.466, lng: 31.1848 },
  { id: "menoufia", name: "المنوفية", lat: 30.5503, lng: 31.0106 },
  { id: "beheira", name: "البحيرة", lat: 31.0341, lng: 30.4682 },
  { id: "kafr-el-sheikh", name: "كفر الشيخ", lat: 31.1107, lng: 30.9388 },
  { id: "damietta", name: "دمياط", lat: 31.4175, lng: 31.8144 },
  { id: "port-said", name: "بورسعيد", lat: 31.2653, lng: 32.3019 },
  { id: "ismailia", name: "الإسماعيلية", lat: 30.5965, lng: 32.2715 },
  { id: "suez", name: "السويس", lat: 29.9668, lng: 32.5498 },
  { id: "fayoum", name: "الفيوم", lat: 29.3084, lng: 30.8428 },
  { id: "beni-suef", name: "بني سويف", lat: 29.0661, lng: 31.0994 },
  { id: "minya", name: "المنيا", lat: 28.0871, lng: 30.7618 },
  { id: "asyut", name: "أسيوط", lat: 27.1783, lng: 31.1859 },
  { id: "sohag", name: "سوهاج", lat: 26.5591, lng: 31.6957 },
  { id: "qena", name: "قنا", lat: 26.1551, lng: 32.716 },
  { id: "luxor", name: "الأقصر", lat: 25.6872, lng: 32.6396 },
  { id: "aswan", name: "أسوان", lat: 24.0889, lng: 32.8998 },
  { id: "red-sea", name: "البحر الأحمر", lat: 27.2579, lng: 33.8116 },
  { id: "new-valley", name: "الوادي الجديد", lat: 25.439, lng: 30.5586 },
  { id: "matrouh", name: "مطروح", lat: 31.3543, lng: 27.2373 },
  { id: "north-sinai", name: "شمال سيناء", lat: 31.1321, lng: 33.8033 },
  { id: "south-sinai", name: "جنوب سيناء", lat: 28.2364, lng: 33.6254 },
];

export const BLOOD_TYPES = ["O+", "O-", "A+", "A-", "B+", "B-", "AB+", "AB-"] as const;
export type BloodType = (typeof BLOOD_TYPES)[number];

/**
 * Medical compatibility: Which donor blood types can safely donate to a recipient blood type
 */
export const COMPATIBLE_DONORS_FOR_RECIPIENT: Record<BloodType, BloodType[]> = {
  "O-": ["O-"],
  "O+": ["O+", "O-"],
  "A-": ["A-", "O-"],
  "A+": ["A+", "A-", "O+", "O-"],
  "B-": ["B-", "O-"],
  "B+": ["B+", "B-", "O+", "O-"],
  "AB-": ["AB-", "A-", "B-", "O-"],
  "AB+": ["O+", "O-", "A+", "A-", "B+", "B-", "AB+", "AB-"],
};

export interface DonorProfile {
  id: string;
  user_id?: string | null;
  email?: string | null;
  full_name: string;
  birth_date?: string | null;
  phone: string;
  governorate: string;
  city_village: string;
  blood_type: BloodType;
  last_donation_date?: string | null;
  is_paused: boolean;
  total_donations: number;
  created_at?: string;
}

export interface EmergencyRequest {
  id: string;
  blood_type: BloodType;
  governorate: string;
  hospital: string;
  city_village?: string;
  contact_phone: string;
  units_needed: number;
  notes?: string;
  is_fulfilled: boolean;
  created_at: string;
}

export function getDonorEligibility(donor: {
  last_donation_date?: string | null;
  is_paused?: boolean;
}): {
  eligible: boolean;
  daysRemaining: number;
  daysSinceLast: number | null;
  label: string;
} {
  if (donor.is_paused) {
    return {
      eligible: false,
      daysRemaining: 0,
      daysSinceLast: null,
      label: "غير متاح مؤقتاً",
    };
  }
  if (!donor.last_donation_date) {
    return {
      eligible: true,
      daysRemaining: 0,
      daysSinceLast: null,
      label: "متاح للتبرع الآن",
    };
  }
  const last = new Date(donor.last_donation_date);
  if (Number.isNaN(last.getTime())) {
    return {
      eligible: true,
      daysRemaining: 0,
      daysSinceLast: null,
      label: "متاح للتبرع الآن",
    };
  }
  const diffMs = Date.now() - last.getTime();
  const daysSince = Math.floor(diffMs / (1000 * 60 * 60 * 24));
  if (daysSince >= 90) {
    return {
      eligible: true,
      daysRemaining: 0,
      daysSinceLast: daysSince,
      label: "متاح للتبرع الآن",
    };
  }
  const remaining = Math.max(1, 90 - daysSince);
  return {
    eligible: false,
    daysRemaining: remaining,
    daysSinceLast: daysSince,
    label: `متبقي ${remaining} يوم للجاهزية`,
  };
}

export function toEgyptWhatsAppLink(phone: string, text?: string): string {
  const digits = phone.replace(/\D/g, "");
  let international = digits;
  if (digits.startsWith("01")) {
    international = `20${digits.slice(1)}`;
  } else if (digits.startsWith("20")) {
    international = digits;
  } else if (!digits.startsWith("20") && digits.length === 10) {
    international = `20${digits}`;
  }
  const base = `https://wa.me/${international}`;
  return text ? `${base}?text=${encodeURIComponent(text)}` : base;
}

export function toEgyptTelLink(phone: string): string {
  const digits = phone.replace(/\D/g, "");
  if (digits.startsWith("01")) {
    return `tel:+20${digits.slice(1)}`;
  }
  return `tel:+${digits}`;
}

export const INITIAL_DEMO_DONORS: DonorProfile[] = [
  {
    id: "demo-1",
    full_name: "أحمد محمود السيد",
    phone: "01012345678",
    governorate: "القاهرة",
    city_village: "مدينة نصر",
    blood_type: "O+",
    last_donation_date: null,
    is_paused: false,
    total_donations: 4,
  },
  {
    id: "demo-2",
    full_name: "محمد عبد الرحمن علي",
    phone: "01123456789",
    governorate: "الجيزة",
    city_village: "الدقي",
    blood_type: "A+",
    last_donation_date: "2025-01-10",
    is_paused: false,
    total_donations: 3,
  },
  {
    id: "demo-3",
    full_name: "كريم حسن إبراهيم",
    phone: "01234567890",
    governorate: "الإسكندرية",
    city_village: "سموحة",
    blood_type: "O-",
    last_donation_date: null,
    is_paused: false,
    total_donations: 6,
  },
  {
    id: "demo-4",
    full_name: "مصطفى طارق الدسوقي",
    phone: "01098765432",
    governorate: "الدقهلية",
    city_village: "المنصورة — طلخا",
    blood_type: "B+",
    last_donation_date: "2025-02-01",
    is_paused: false,
    total_donations: 2,
  },
  {
    id: "demo-5",
    full_name: "عمر فاروق الشناوي",
    phone: "01554321987",
    governorate: "الشرقية",
    city_village: "الزقازيق",
    blood_type: "AB+",
    last_donation_date: null,
    is_paused: false,
    total_donations: 5,
  },
  {
    id: "demo-6",
    full_name: "يوسف علاء الدين",
    phone: "01022334455",
    governorate: "الغربية",
    city_village: "طنطا",
    blood_type: "A-",
    last_donation_date: null,
    is_paused: false,
    total_donations: 2,
  },
  {
    id: "demo-7",
    full_name: "إسلام سعيد المنياوي",
    phone: "01188776655",
    governorate: "المنيا",
    city_village: "ملوي",
    blood_type: "B-",
    last_donation_date: null,
    is_paused: false,
    total_donations: 1,
  },
  {
    id: "demo-8",
    full_name: "حسام نبيل القناوي",
    phone: "01299887766",
    governorate: "أسيوط",
    city_village: "مركز أسيوط",
    blood_type: "O+",
    last_donation_date: null,
    is_paused: false,
    total_donations: 7,
  },
  {
    id: "demo-9",
    full_name: "محمود إبراهيم الشريف",
    phone: "01055667722",
    governorate: "الشرقية",
    city_village: "كفر شريف",
    blood_type: "B+",
    last_donation_date: null,
    is_paused: false,
    total_donations: 3,
  },
];

export const INITIAL_EMERGENCY_REQUESTS: EmergencyRequest[] = [
  {
    id: "sos-1",
    blood_type: "O-",
    governorate: "القاهرة",
    hospital: "مستشفى قصر العيني الفرنساوي",
    city_village: "المنيل",
    contact_phone: "01063864546",
    units_needed: 3,
    notes: "حالة طارئة في قسم الجراحة — مطلوب متبرعين خلال ساعات",
    is_fulfilled: false,
    created_at: new Date().toISOString(),
  },
  {
    id: "sos-2",
    blood_type: "A+",
    governorate: "الدقهلية",
    hospital: "مركز الأورام — جامعة المنصورة",
    city_village: "المنصورة",
    contact_phone: "01012345678",
    units_needed: 2,
    notes: "مطلوب صفائح دموية أو دم كامل فصيلة A+",
    is_fulfilled: false,
    created_at: new Date().toISOString(),
  },
];
