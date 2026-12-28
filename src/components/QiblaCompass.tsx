"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Capacitor } from "@capacitor/core";
import { Compass, LocateFixed, RefreshCw, AlertTriangle } from "lucide-react";

const KAABA_LAT = 21.422487;
const KAABA_LNG = 39.826206;

function toRad(deg: number): number {
  return (deg * Math.PI) / 180;
}

function toDeg(rad: number): number {
  return (rad * 180) / Math.PI;
}

function calculateQiblaBearing(lat: number, lng: number): number {
  const lat1 = toRad(lat);
  const lat2 = toRad(KAABA_LAT);
  const dLon = toRad(KAABA_LNG - lng);
  const y = Math.sin(dLon);
  const x = Math.cos(lat1) * Math.tan(lat2) - Math.sin(lat1) * Math.cos(dLon);
  return Math.round((toDeg(Math.atan2(y, x)) + 360) % 360);
}

function getCardinalArabic(deg: number): string {
  const dirs = ["شمالاً", "شمال شرق", "شرقاً", "جنوب شرق", "جنوباً", "جنوب غرب", "غرباً", "شمال غرب"];
  return dirs[Math.round(deg / 45) % 8];
}

function calculateDistanceToMakkahKm(lat: number, lng: number): number {
  const R = 6371;
  const dLat = toRad(KAABA_LAT - lat);
  const dLng = toRad(KAABA_LNG - lng);
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos(toRad(lat)) *
      Math.cos(toRad(KAABA_LAT)) *
      Math.sin(dLng / 2) *
      Math.sin(dLng / 2);
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return Math.round(R * c);
}

function getTiltCompensatedHeading(alphaDeg: number, betaDeg: number, gammaDeg: number): number {
  const _x = toRad(betaDeg);
  const _y = toRad(gammaDeg);
  const _z = toRad(alphaDeg);

  const cX = Math.cos(_x);
  const cY = Math.cos(_y);
  const cZ = Math.cos(_z);
  const sX = Math.sin(_x);
  const sY = Math.sin(_y);
  const sZ = Math.sin(_z);

  const Vx = -cZ * sY - sZ * sX * cY;
  const Vy = -sZ * sY + cZ * sX * cY;

  let compassHeading = Math.atan2(Vx, Vy);
  if (compassHeading < 0) compassHeading += 2 * Math.PI;

  const screenAngle =
    typeof window !== "undefined" && window.screen?.orientation?.angle
      ? window.screen.orientation.angle
      : 0;

  return (toDeg(compassHeading) + screenAngle + 360) % 360;
}

interface QiblaCompassProps {
  fallbackCoords: { lat: number; lng: number };
  locationLabel: string;
}

export function QiblaCompass({ fallbackCoords, locationLabel }: QiblaCompassProps) {
  const [gpsCoords, setGpsCoords] = useState<{ lat: number; lng: number } | null>(null);
  const [satelliteLocked, setSatelliteLocked] = useState(false);
  const [locking, setLocking] = useState(false);

  const [smoothedHeading, setSmoothedHeading] = useState<number>(0);
  const [hasSensor, setHasSensor] = useState<boolean>(false);
  const [needsCalibration, setNeedsCalibration] = useState<boolean>(false);

  const sinAvgRef = useRef<number>(0);
  const cosAvgRef = useRef<number>(1);
  const prevHeadingRef = useRef<number>(0);
  const wasAlignedRef = useRef<boolean>(false);

  const activeCoords = gpsCoords ?? fallbackCoords;

  const qiblaBearing = useMemo(
    () => calculateQiblaBearing(activeCoords.lat, activeCoords.lng),
    [activeCoords.lat, activeCoords.lng]
  );

  const distanceKm = useMemo(
    () => calculateDistanceToMakkahKm(activeCoords.lat, activeCoords.lng),
    [activeCoords.lat, activeCoords.lng]
  );

  const lockSatellites = useCallback(async () => {
    setLocking(true);
    try {
      if (Capacitor.isNativePlatform()) {
        const { Geolocation } = await import("@capacitor/geolocation");
        await Geolocation.requestPermissions();
        const pos = await Geolocation.getCurrentPosition({
          enableHighAccuracy: false,
          timeout: 10000,
          maximumAge: 300000,
        });
        const next = { lat: pos.coords.latitude, lng: pos.coords.longitude };
        setGpsCoords(next);
        setSatelliteLocked(true);
        localStorage.setItem("athar_last_gps", JSON.stringify(next));
      } else if (navigator.geolocation) {
        await new Promise<void>((resolve, reject) => {
          navigator.geolocation.getCurrentPosition(
            (pos) => {
              const next = { lat: pos.coords.latitude, lng: pos.coords.longitude };
              setGpsCoords(next);
              setSatelliteLocked(true);
              localStorage.setItem("athar_last_gps", JSON.stringify(next));
              resolve();
            },
            (err) => reject(err),
            { enableHighAccuracy: false, timeout: 10000, maximumAge: 300000 }
          );
        });
      }
    } catch {
      setSatelliteLocked(false);
    } finally {
      setLocking(false);
    }
  }, []);

  useEffect(() => {
    const cached = localStorage.getItem("athar_last_gps");
    if (cached) {
      try {
        const parsed = JSON.parse(cached) as { lat: number; lng: number };
        if (typeof parsed.lat === "number" && typeof parsed.lng === "number") {
          setGpsCoords(parsed);
        }
      } catch {
        // ignore
      }
    }
    lockSatellites();
  }, [lockSatellites]);

  useEffect(() => {
    let usingAbsolute = false;

    const processEvent = (e: DeviceOrientationEvent, isAbsolute: boolean) => {
      if (isAbsolute) usingAbsolute = true;
      if (!isAbsolute && usingAbsolute) return;

      const webkitHeading = (
        e as DeviceOrientationEvent & { webkitCompassHeading?: number }
      ).webkitCompassHeading;

      let rawHeading: number | null = null;
      if (typeof webkitHeading === "number" && !Number.isNaN(webkitHeading)) {
        rawHeading = (webkitHeading + 360) % 360;
      } else if (typeof e.alpha === "number" && !Number.isNaN(e.alpha)) {
        const beta = typeof e.beta === "number" && !Number.isNaN(e.beta) ? e.beta : 0;
        const gamma = typeof e.gamma === "number" && !Number.isNaN(e.gamma) ? e.gamma : 0;
        rawHeading =
          Math.abs(beta) > 8 || Math.abs(gamma) > 8
            ? getTiltCompensatedHeading(e.alpha, beta, gamma)
            : (360 - e.alpha + 360) % 360;
      }

      if (rawHeading === null) return;
      setHasSensor(true);

      const delta = ((rawHeading - prevHeadingRef.current + 540) % 360) - 180;
      if (Math.abs(delta) > 55) {
        setNeedsCalibration(true);
      } else if (Math.abs(delta) < 15) {
        setNeedsCalibration(false);
      }
      prevHeadingRef.current = rawHeading;

      // Circular vector smoothing (eliminates 0/360 jitter)
      const weight = 0.18;
      const rad = toRad(rawHeading);
      sinAvgRef.current = (1 - weight) * sinAvgRef.current + weight * Math.sin(rad);
      cosAvgRef.current = (1 - weight) * cosAvgRef.current + weight * Math.cos(rad);
      const smoothed = (toDeg(Math.atan2(sinAvgRef.current, cosAvgRef.current)) + 360) % 360;
      setSmoothedHeading(smoothed);
    };

    const onAbs = (e: Event) => processEvent(e as DeviceOrientationEvent, true);
    const onRel = (e: DeviceOrientationEvent) => processEvent(e, false);

    window.addEventListener("deviceorientationabsolute", onAbs);
    window.addEventListener("deviceorientation", onRel);
    return () => {
      window.removeEventListener("deviceorientationabsolute", onAbs);
      window.removeEventListener("deviceorientation", onRel);
    };
  }, []);

  const relativeAngle = hasSensor
    ? ((qiblaBearing - smoothedHeading + 540) % 360) - 180
    : qiblaBearing;

  const isAligned = hasSensor && Math.abs(relativeAngle) <= 3;

  useEffect(() => {
    if (isAligned && !wasAlignedRef.current) {
      wasAlignedRef.current = true;
      if (Capacitor.isNativePlatform()) {
        import("@capacitor/haptics")
          .then(({ Haptics, ImpactStyle }) =>
            Haptics.impact({ style: ImpactStyle.Light })
          )
          .catch(() => undefined);
      }
    } else if (!isAligned) {
      wasAlignedRef.current = false;
    }
  }, [isAligned]);

  return (
    <div className="rounded-3xl bg-white dark:bg-[#0F211C] border border-stone-200 dark:border-[#1E3A32] p-6 space-y-5 shadow-sm">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h2 className="text-lg sm:text-xl font-bold text-[#0B3B2E] dark:text-[#10B981] flex items-center gap-2">
            <Compass className="w-5 h-5 text-[#C5A059]" strokeWidth={1.5} />
            <span>بوصلة القبلة بالأقمار الصناعية (أوفلاين)</span>
          </h2>
          <p className="text-xs text-stone-500 dark:text-stone-400 mt-0.5">
            {satelliteLocked
              ? "🛰️ متصل بالأقمار الصناعية (أوفلاين)"
              : `الموقع المحدد: ${locationLabel}`}
          </p>
        </div>

        <button
          type="button"
          onClick={lockSatellites}
          disabled={locking}
          className="inline-flex items-center gap-1.5 rounded-xl bg-[#0B3B2E] dark:bg-[#10B981] text-white dark:text-[#071310] text-xs font-bold px-3.5 min-h-[40px] cursor-pointer disabled:opacity-60"
        >
          {locking ? (
            <RefreshCw className="w-3.5 h-3.5 animate-spin" />
          ) : (
            <LocateFixed className="w-3.5 h-3.5" />
          )}
          <span>{locking ? "جاري التحديد..." : "تحديث GPS"}</span>
        </button>
      </div>

      {/* Compass Dial */}
      <div className="flex flex-col items-center justify-center py-2">
        <div
          className={`relative w-64 h-64 rounded-full border-4 flex items-center justify-center transition-all duration-300 ${
            isAligned
              ? "border-[#10B981] shadow-[0_0_28px_rgba(16,185,129,0.45)] bg-[#10B981]/5"
              : "border-[#C5A059]/60 bg-[#FAF8F5] dark:bg-[#071310]"
          }`}
        >
          <span className="absolute top-2.5 text-[11px] font-extrabold text-[#B91C1C]">شمال N</span>
          <span className="absolute bottom-2.5 text-[11px] font-bold text-stone-500">جنوب S</span>
          <span className="absolute right-3 text-[11px] font-bold text-stone-500">شرق E</span>
          <span className="absolute left-3 text-[11px] font-bold text-stone-500">غرب W</span>

          <div
            className="w-44 h-44 flex items-center justify-center transition-transform duration-75"
            style={{
              transform: `rotate3d(0, 0, 1, ${relativeAngle}deg)`,
            }}
          >
            <div className="relative flex flex-col items-center">
              <div className="w-0 h-0 border-l-[10px] border-l-transparent border-r-[10px] border-r-transparent border-b-[46px] border-b-[#0B3B2E] dark:border-b-[#10B981]" />
              <div className="w-10 h-10 -mt-2 rounded-xl bg-[#0B3B2E] dark:bg-[#10B981] border-2 border-[#C5A059] flex items-center justify-center text-white dark:text-[#071310] font-bold text-sm shadow">
                🕋
              </div>
              <div className="w-1.5 h-12 bg-stone-300 dark:bg-stone-700 rounded-b-full" />
            </div>
          </div>
        </div>

        <div className="mt-4 text-center space-y-1.5">
          {isAligned ? (
            <p className="inline-flex items-center gap-1.5 rounded-full bg-[#10B981]/15 text-[#0B3B2E] dark:text-[#10B981] px-4 py-1.5 text-sm font-extrabold">
              أنت الآن باتجاه القبلة تماماً 🕋
            </p>
          ) : (
            <p className="text-sm font-bold text-stone-700 dark:text-stone-200">
              {hasSensor
                ? "وجّه أعلى الهاتف نحو أيقونة الكعبة"
                : "وضع الدرجات الثابت — وجّه هاتفك نحو زاوية القبلة"}
            </p>
          )}

          <div className="flex flex-wrap items-center justify-center gap-3 text-xs text-stone-600 dark:text-stone-300 pt-1">
            <span>
              زاوية القبلة:{" "}
              <strong dir="ltr">
                {qiblaBearing}°
              </strong>{" "}
              ({getCardinalArabic(qiblaBearing)})
            </span>
            {hasSensor && (
              <>
                <span>•</span>
                <span>
                  اتجاه هاتفك الحالي: <strong dir="ltr">{Math.round(smoothedHeading)}°</strong>
                </span>
              </>
            )}
            <span>•</span>
            <span>
              المسافة لمكة: <strong>{distanceKm.toLocaleString("ar-EG")} كم</strong>
            </span>
          </div>
        </div>
      </div>

      {needsCalibration && (
        <div className="rounded-xl bg-amber-50 dark:bg-amber-950/30 border border-amber-300/60 p-3 flex items-center gap-2 text-xs text-amber-800 dark:text-amber-200">
          <AlertTriangle className="w-4 h-4 shrink-0" />
          <span>لأعلى دقة، حرّك الهاتف على شكل رقم 8 بعيداً عن المعادن.</span>
        </div>
      )}
    </div>
  );
}
