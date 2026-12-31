import type { SVGProps } from "react";

type IconProps = SVGProps<SVGSVGElement>;

/** Minaret & Crescent with sound waves — Adhan & Prayer Times */
export function MinaretAdhanIcon({ className = "w-6 h-6", ...props }: IconProps) {
  return (
    <svg viewBox="0 0 24 24" fill="none" className={className} {...props}>
      <path
        d="M12 2.5C10.9 3.6 10.4 4.8 10.6 6H13.4C13.6 4.8 13.1 3.6 12 2.5Z"
        fill="#D4AF37"
      />
      <path
        d="M9.5 6.5H14.5L15.3 10.5H8.7L9.5 6.5Z"
        stroke="currentColor"
        strokeWidth="1.6"
        strokeLinejoin="round"
      />
      <path
        d="M8 10.5H16V20.5H8V10.5Z"
        stroke="currentColor"
        strokeWidth="1.6"
        strokeLinejoin="round"
      />
      <path d="M11 20.5V16.5C11 15.9 11.45 15.5 12 15.5C12.55 15.5 13 15.9 13 16.5V20.5" stroke="#D4AF37" strokeWidth="1.6" />
      <path d="M5.5 7.5C4.5 8.8 4.5 10.7 5.5 12" stroke="#D4AF37" strokeWidth="1.5" strokeLinecap="round" />
      <path d="M18.5 7.5C19.5 8.8 19.5 10.7 18.5 12" stroke="#D4AF37" strokeWidth="1.5" strokeLinecap="round" />
    </svg>
  );
}

/** Open Mushaf resting on a traditional wooden Rehal */
export function RehalQuranIcon({ className = "w-6 h-6", ...props }: IconProps) {
  return (
    <svg viewBox="0 0 24 24" fill="none" className={className} {...props}>
      <path
        d="M3.5 6.5C6.5 5.5 9.5 6 12 8C14.5 6 17.5 5.5 20.5 6.5V15.5C17.5 14.5 14.5 15 12 17C9.5 15 6.5 14.5 3.5 15.5V6.5Z"
        stroke="currentColor"
        strokeWidth="1.6"
        strokeLinejoin="round"
      />
      <path d="M12 8V17" stroke="#D4AF37" strokeWidth="1.6" strokeLinecap="round" />
      <path d="M6 17.5L12 20.5L18 17.5" stroke="#D4AF37" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" />
      <path d="M7.5 21.5L12 19L16.5 21.5" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

/** Ornate Islamic Shield with Checkmark — Ruqyah Shari'ah */
export function RuqyahShieldIcon({ className = "w-6 h-6", ...props }: IconProps) {
  return (
    <svg viewBox="0 0 24 24" fill="none" className={className} {...props}>
      <path
        d="M12 2.5L19.5 5.5V11.5C19.5 16.3 16.3 20.3 12 21.8C7.7 20.3 4.5 16.3 4.5 11.5V5.5L12 2.5Z"
        stroke="currentColor"
        strokeWidth="1.6"
        strokeLinejoin="round"
      />
      <path
        d="M8.8 12.2L11 14.4L15.4 9.8"
        stroke="#D4AF37"
        strokeWidth="1.9"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

/** Compassionate Heart-Drop emblem — Blood Bank */
export function HeartDropBloodIcon({ className = "w-6 h-6", ...props }: IconProps) {
  return (
    <svg viewBox="0 0 24 24" fill="none" className={className} {...props}>
      <path
        d="M12 20.5C12 20.5 4.5 15.6 4.5 9.8C4.5 7.2 6.5 5.2 9 5.2C10.5 5.2 11.5 5.9 12 6.8C12.5 5.9 13.5 5.2 15 5.2C17.5 5.2 19.5 7.2 19.5 9.8C19.5 15.6 12 20.5 12 20.5Z"
        stroke="currentColor"
        strokeWidth="1.6"
        strokeLinejoin="round"
      />
      <path
        d="M12 9.5C12 9.5 10 11.8 10 13.3C10 14.4 10.9 15.3 12 15.3C13.1 15.3 14 14.4 14 13.3C14 11.8 12 9.5 12 9.5Z"
        fill="#D4AF37"
      />
    </svg>
  );
}

/** Classic Gold-Trimmed Broadcast Receiver — Cairo Quran Radio */
export function CairoRadioIcon({ className = "w-6 h-6", ...props }: IconProps) {
  return (
    <svg viewBox="0 0 24 24" fill="none" className={className} {...props}>
      <rect
        x="3.5"
        y="8"
        width="17"
        height="12"
        rx="2.5"
        stroke="currentColor"
        strokeWidth="1.6"
      />
      <path d="M7.5 8L15.5 3.5" stroke="#D4AF37" strokeWidth="1.6" strokeLinecap="round" />
      <circle cx="8.5" cy="14" r="2.2" stroke="#D4AF37" strokeWidth="1.6" />
      <path d="M13.5 12H17.5M13.5 15.5H17.5" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" />
    </svg>
  );
}

/** 8-Point Islamic Star (Rub el Hizb) — Qibla, Sahih Hadiths & Adhkar */
export function RubElHizbIcon({ className = "w-6 h-6", ...props }: IconProps) {
  return (
    <svg viewBox="0 0 24 24" fill="none" className={className} {...props}>
      <rect
        x="5.5"
        y="5.5"
        width="13"
        height="13"
        rx="1.2"
        stroke="currentColor"
        strokeWidth="1.5"
      />
      <rect
        x="5.5"
        y="5.5"
        width="13"
        height="13"
        rx="1.2"
        transform="rotate(45 12 12)"
        stroke="#D4AF37"
        strokeWidth="1.5"
      />
      <circle cx="12" cy="12" r="2" fill="currentColor" />
    </svg>
  );
}
