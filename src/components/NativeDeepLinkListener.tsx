"use client";

import { useEffect, useRef } from "react";
import { usePathname, useRouter } from "next/navigation";
import { Capacitor } from "@capacitor/core";
import { toast } from "sonner";
import { getSupabaseClient, sanitizeNetworkError } from "@/lib/supabase";

export function NativeDeepLinkListener() {
  const router = useRouter();
  const pathname = usePathname();
  const lastBackPress = useRef<number>(0);

  // Deep link handler (atharalkhair://auth/callback)
  useEffect(() => {
    if (typeof window === "undefined" || !Capacitor.isNativePlatform()) return;

    let cleanup: (() => void) | undefined;

    const setupListener = async () => {
      try {
        const { App } = await import("@capacitor/app");
        const handle = await App.addListener("appUrlOpen", async ({ url }) => {
          if (
            !url ||
            (!url.startsWith("atharalkhair://auth/callback") &&
              !url.includes("auth-callback"))
          ) {
            return;
          }

          const supabase = getSupabaseClient();
          if (!supabase) return;

          try {
            const parsed = new URL(url);
            const hashParams = new URLSearchParams(
              parsed.hash.startsWith("#") ? parsed.hash.slice(1) : parsed.hash
            );
            const queryParams = parsed.searchParams;

            const accessToken =
              hashParams.get("access_token") ?? queryParams.get("access_token");
            const refreshToken =
              hashParams.get("refresh_token") ?? queryParams.get("refresh_token");
            const code = queryParams.get("code");
            const tokenHash = queryParams.get("token_hash");
            const otpType = (queryParams.get("type") ?? "signup") as
              | "signup"
              | "email"
              | "recovery";

            let userId: string | null = null;
            let userEmail: string | null = null;
            let meta: Record<string, unknown> = {};

            if (accessToken && refreshToken) {
              const { data, error } = await supabase.auth.setSession({
                access_token: accessToken,
                refresh_token: refreshToken,
              });
              if (!error && data.user) {
                userId = data.user.id;
                userEmail = data.user.email ?? null;
                meta = (data.user.user_metadata as Record<string, unknown>) ?? {};
              }
            } else if (code) {
              const { data, error } = await supabase.auth.exchangeCodeForSession(code);
              if (!error && data.user) {
                userId = data.user.id;
                userEmail = data.user.email ?? null;
                meta = (data.user.user_metadata as Record<string, unknown>) ?? {};
              }
            } else if (tokenHash) {
              const { data, error } = await supabase.auth.verifyOtp({
                token_hash: tokenHash,
                type: otpType,
              });
              if (!error && data.user) {
                userId = data.user.id;
                userEmail = data.user.email ?? null;
                meta = (data.user.user_metadata as Record<string, unknown>) ?? {};
              }
            }

            if (userId) {
              const fullName = String(meta.full_name ?? "").trim();
              const username = String(meta.username ?? "").trim();
              const phone = String(meta.phone ?? "").trim();
              const birthDate = meta.birth_date ? String(meta.birth_date) : null;
              const governorate = String(meta.governorate ?? "عام");
              const cityVillage = String(meta.city_village ?? "");
              const bloodType = String(meta.blood_type ?? "O+");
              const lastDonation = meta.last_donation_date
                ? String(meta.last_donation_date)
                : null;

              const profileRow = {
                user_id: userId,
                username: username || null,
                email: userEmail,
                full_name: fullName || "متبرع أثر الخير",
                birth_date: birthDate,
                phone: phone || "01000000000",
                governorate,
                city_village: cityVillage,
                blood_type: bloodType,
                last_donation_date: lastDonation,
                is_available: true,
                updated_at: new Date().toISOString(),
              };

              if (fullName && phone) {
                await supabase
                  .from("donors")
                  .upsert(profileRow, { onConflict: "user_id" });
              }

              localStorage.setItem(
                "athar_alkhair_profile_v1",
                JSON.stringify(profileRow)
              );

              toast.success("تم تفعيل حسابك وتسجيل دخولك بنجاح");
              router.push("/blood");
            }
          } catch (err) {
            toast.error(sanitizeNetworkError(err));
          }
        });

        cleanup = () => handle.remove();
      } catch {
        // ignore
      }
    };

    setupListener();
    return () => {
      if (cleanup) cleanup();
    };
  }, [router]);

  // Global Android hardware Back Button handler
  useEffect(() => {
    if (typeof window === "undefined" || !Capacitor.isNativePlatform()) return;
    let cleanup: (() => void) | undefined;

    import("@capacitor/app")
      .then(({ App }) =>
        App.addListener("backButton", ({ canGoBack }) => {
          if (pathname !== "/" && canGoBack) {
            window.history.back();
            return;
          }
          if (pathname !== "/") {
            router.push("/");
            return;
          }
          const now = Date.now();
          if (now - lastBackPress.current < 2000) {
            App.exitApp();
          } else {
            lastBackPress.current = now;
            toast.info("اضغط مرة أخرى للخروج من التطبيق");
          }
        })
      )
      .then((handle) => {
        cleanup = () => handle.remove();
      })
      .catch(() => undefined);

    return () => {
      if (cleanup) cleanup();
    };
  }, [pathname, router]);

  return null;
}
