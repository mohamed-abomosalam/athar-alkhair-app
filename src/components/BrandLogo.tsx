"use client";

import { useState } from "react";

interface BrandLogoProps {
  size?: number;
  className?: string;
}

export function BrandLogo({ size = 40, className = "" }: BrandLogoProps) {
  const [imgError, setImgError] = useState(false);

  if (imgError) {
    return (
      <div
        style={{ width: size, height: size }}
        className={`flex items-center justify-center rounded-xl bg-[#0F4C3A] text-[#FAF8F5] border border-[#C5A059]/40 shrink-0 ${className}`}
        aria-label="شعار أثر الخير"
      >
        <svg
          width={Math.round(size * 0.62)}
          height={Math.round(size * 0.62)}
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.5"
          strokeLinecap="round"
          strokeLinejoin="round"
        >
          <path d="M12 3a6 6 0 0 0 9 9 9 9 0 1 1-9-9Z" />
          <path d="M12 12c-1.5 1.8-2.5 3.1-2.5 4.4a2.5 2.5 0 0 0 5 0c0-1.3-1-2.6-2.5-4.4Z" />
        </svg>
      </div>
    );
  }

  return (
    <img
      src="/logo.png"
      alt="شعار أثر الخير"
      width={size}
      height={size}
      onError={() => setImgError(true)}
      className={`rounded-xl object-cover border border-stone-200 bg-white shrink-0 ${className}`}
      style={{ width: size, height: size }}
    />
  );
}
