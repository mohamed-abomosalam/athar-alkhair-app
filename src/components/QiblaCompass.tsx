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

/**
 * Exact Spherical Trigonometry Great-Circle Bearing to Kaaba
 */
function calculateQiblaBearing(lat: number, lng: number): number {
  const phi1 = toRad(lat);
  const phi2 = toRad(KAABA_LAT);
  const deltaLambda = toRad(KAABA_LNG - lng);

  const y = Math.sin(deltaLambda) * Math.cos(phi2);
  const x =
    Math.cos(phi1) * Math.sin(phi2) -
    Math.sin(phi1) * Math.cos(phi2) * Math.cos(deltaLambda);

  return Math.round((toDeg(Math.atan2(y, x)) + 360) % 360);
}

/**
 * Haversine Great-Circle Distance to Makkah in Kilometers
 */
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

  const headingRef = useRef<number>(0);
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
          enableHighAccuracy: true,
          timeout: 15000,
          maximumAge: 0,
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
            { enableHighAccuracy: true, timeout: 15000, maximumAge: 0 }
          );
        });
      }
    } catch {
      setSatelliteLocked(false);
    } finally {
      setLocking(false);
    }
  }, []);

  // Instant startup from cached GPS + attempt background satellite lock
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

  // Sensor-Fusion & Low-Pass Circular Interpolation
  useEffect(() => {
    const handleOrientation = (e: DeviceOrientationEvent) => {
      const webkitHeading = (
        e as DeviceOrientationEvent & { webkitCompassHeading?: number }
      ).webkitCompassHeading;

      let rawHeading: number | null = null;
      if (typeof webkitHeading === "number" && !Number.isNaN(webkitHeading)) {
        rawHeading = webkitHeading;
      } else if (typeof e.alpha === "number" && !Number.isNaN(e.alpha)) {
        rawHeading = (360 - e.alpha) % 360;
      }

      if (rawHeading === null) return;
      setHasSensor(true);

      const current = headingRef.current;
      // Shortest circular angle delta (-180 to +180)
      const delta = ((rawHeading - current + 540) % 360) - 180;

      if (Math.abs(delta) > 55) {
        setNeedsCalibration(true);
      } else if (Math.abs(delta) < 15) {
        setNeedsCalibration(false);
      }

      const alpha = 0.2;
      const smoothed = (current + alpha * delta + 360) % 360;
      headingRef.current = smoothed;
      setSmoothedHeading(smoothed);
    };

    window.addEventListener("deviceorientationabsolute", handleOrientation as EventListener);
    window.addEventListener("deviceorientation", handleOrientation);

    return () => {
      window.removeEventListener(
        "deviceorientationabsolute",
        handleOrientation as EventListener
      );
      window.removeEventListener("deviceorientation", handleOrientation);
    };
  }, []);

  // Relative needle rotation & alignment check (±3°)
  const dialRotation = hasSensor ? (qiblaBearing - smoothedHeading + 360) % 360 : qiblaBearing;
  const shortestDiffToKaaba = Math.abs(((dialRotation + 180) % 360) - 180);
  const isAligned = hasSensor && shortestDiffToKaaba <= 3;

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
              : `الموقع الاحتياطي: ${locationLabel}`}
          </p>
        </div>

        <button
          type="button"
          onClick={lockSatellites}
          disabled={locking}
          className="inline-flex items-center gap-1.5 rounded-xl border border-stone-300 dark:border-[#1E3A32] bg-[#FAF8F5] dark:bg-[#071310] text-xs font-bold px-3.5 min-h-[44px] cursor-pointer"
        >
          {locking ? (
            <RefreshCw className="w-4 h-4 animate-spin text-[#0B3B2E] dark:text-[#10B981]" />
          ) : (
            <LocateFixed className="w-4 h-4 text-[#0B3B2E] dark:text-[#10B981]" />
          )}
          <span>تحديث القمر الصناعي</span>
        </button>
      </div>

      {/* Compass Dial */}
      <div className="flex flex-col items-center justify-center py-4 gap-5">
        <div
          className={`relative w-64 h-64 rounded-full border-4 flex items-center justify-center transition-all duration-300 ${
            isAligned
              ? "border-[#10B981] shadow-[0_0_32px_rgba(16,185,129,0.45)] bg-[#10B981]/10"
              : "border-[#C5A059]/60 bg-[#FAF8F5] dark:bg-[#071310]"
          }`}
        >
          {/* Inner Geometric Ring */}
          <div className="absolute inset-4 rounded-full border border-dashed border-[#C5A059]/40" />

          {/* Cardinal Markers */}
          <span className="absolute top-2 text-[11px] font-extrabold text-[#B91C1C]">
            N
          </span>
          <span className="absolute bottom-2 text-[11px] font-bold opacity-50">S</span>
          <span className="absolute right-3 text-[11px] font-bold opacity-50">E</span>
          <span className="absolute left-3 text-[11px] font-bold opacity-50">W</span>

          {/* Smooth 60fps GPU-accelerated Needle */}
          <div
            className="w-full h-full flex items-center justify-center will-change-transform"
            style={{
              transform: `rotate3d(0, 0, 1, ${dialRotation.toFixed(1)}deg)`,
            }}
          >
            <div className="relative flex flex-col items-center">
              <div className="text-2xl mb-1" title="الكعبة المشرفة">
                🕋
              </div>
              <div
                className={`w-1.5 h-20 rounded-full ${
                  isAligned ? "bg-[#10B981]" : "bg-[#0B3B2E] dark:bg-[#E2C275]"
                }`}
              />
              <div className="w-4 h-4 rounded-full bg-[#C5A059] border-2 border-white -mt-2" />
              <div className="w-1 h-14 rounded-full bg-stone-300 dark:bg-stone-600 -mt-1" />
            </div>
          </div>
        </div>

        {/* Alignment Lock Banner */}
        {isAligned ? (
          <div className="rounded-2xl bg-[#10B981] text-[#071310] font-extrabold text-sm px-5 py-2.5 shadow-md">
            أنت الآن باتجاه القبلة تماماً 🕋
          </div>
        ) : (
          <div className="flex flex-wrap items-center justify-center gap-4 text-center">
            <div className="rounded-xl bg-[#FAF8F5] dark:bg-[#071310] border border-stone-200 dark:border-[#1E3A32] px-4 py-2">
              <span className="block text-[11px] text-stone-500 dark:text-stone-400">
                زاوية القبلة
              </span>
              <span className="text-lg font-extrabold text-[#0B3B2E] dark:text-[#10B981]">
                {qiblaBearing}°
              </span>
            </div>
            <div className="rounded-xl bg-[#FAF8F5] dark:bg-[#071310] border border-stone-200 dark:border-[#1E3A32] px-4 py-2">
              <span className="block text-[11px] text-stone-500 dark:text-stone-400">
                المسافة إلى مكة
              </span>
              <span className="text-lg font-extrabold text-[#0B3B2E] dark:text-[#10B981]">
                {distanceKm.toLocaleString("ar-EG")} كم
              </span>
            </div>
          </div>
        )}

        {(needsCalibration || !hasSensor) && (
          <div className="w-full rounded-xl bg-amber-50 dark:bg-amber-950/30 border border-amber-300 dark:border-amber-700 p-3 flex items-center justify-center gap-2 text-xs text-amber-800 dark:text-amber-200">
            <AlertTriangle className="w-4 h-4 shrink-0" strokeWidth={1.5} />
            <span>
              لأعلى دقة، حرّك الهاتف على شكل رقم 8 بعيداً عن المعادن
            </span>
          </div>
        )}
      </div>
    </div>
  );
}
