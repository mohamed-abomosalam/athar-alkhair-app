import { BLOOD_TYPES, type BloodType } from "./egypt-data";

export const DISPOSABLE_EMAIL_DOMAINS = [
  "tempmail.com",
  "temp-mail.org",
  "mailinator.com",
  "guerrillamail.com",
  "10minutemail.com",
  "yopmail.com",
  "sharklasers.com",
  "trashmail.com",
  "getnada.com",
  "mohmal.com",
  "dispostable.com",
] as const;

export const DISPOSABLE_EMAIL_ERROR_AR =
  "يرجى استخدام بريد إلكتروني شخصي حقيقي (مثل Gmail أو Outlook) لتفعيل الحساب وحماية بيانات المتبرعين.";

export function isDisposableEmail(email: string): boolean {
  const parts = email.trim().toLowerCase().split("@");
  if (parts.length !== 2) return false;
  const domain = parts[1];
  return DISPOSABLE_EMAIL_DOMAINS.some(
    (blocked) => domain === blocked || domain.endsWith(`.${blocked}`)
  );
}

export function isStrongPassword(password: string): boolean {
  if (password.length < 8) return false;
  const hasLetter = /[a-zA-Z\u0600-\u06FF]/.test(password);
  const hasDigit = /[0-9]/.test(password);
  return hasLetter && hasDigit;
}

export function isValidEgyptPhone(phone: string): boolean {
  return /^01[0125][0-9]{8}$/.test(phone.trim());
}

export function isValidBloodType(bt: string): bt is BloodType {
  return (BLOOD_TYPES as readonly string[]).includes(bt);
}

export function sanitizeText(input: string): string {
  return input
    .replace(/<script\b[^<]*(?:(?!<\/script>)<[^<]*)*<\/script>/gi, "")
    .replace(/<[^>]*>?/gm, "")
    .trim();
}
