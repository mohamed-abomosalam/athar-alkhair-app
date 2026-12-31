import type { Metadata, Viewport } from "next";
import { Toaster } from "sonner";
import "./globals.css";
import { Navbar } from "@/components/Navbar";
import { MobileBottomNav } from "@/components/MobileBottomNav";
import { Footer } from "@/components/Footer";
import { PwaInstallBanner } from "@/components/PwaInstallBanner";
import { WelcomeOnboarding } from "@/components/WelcomeOnboarding";
import { KhairAssistant } from "@/components/KhairAssistant";
import { GlobalAudioProvider } from "@/components/GlobalAudioProvider";
import { ThemeProvider } from "@/components/ThemeProvider";
import { NativeDeepLinkListener } from "@/components/NativeDeepLinkListener";
import { PermissionsModal } from "@/components/PermissionsModal";
import { OwnerAdminModal } from "@/components/OwnerAdminModal";
import { WebToAppAuthBridge } from "@/components/WebToAppAuthBridge";
import { PostAdhanDuaModal } from "@/components/PostAdhanDuaModal";
import { PostSignupWelcomeModal } from "@/components/PostSignupWelcomeModal";

export const metadata: Metadata = {
  title: "أثر الخير",
  description:
    "أثر الخير — صدقة جارية: المصحف الشريف والتفسير الميسر أوفلاين، المكتبة الإسلامية، مواقيت الصلاة والأذان، الأذكار، إذاعة القرآن الكريم، وبنك الدم الخيري.",
  manifest: "/manifest.json",
  icons: {
    icon: "/logo.png",
    apple: "/logo.png",
  },
};

export const viewport: Viewport = {
  themeColor: "#0B4F3B",
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
};

const THEME_INIT_SCRIPT = `(function(){try{var t=localStorage.getItem('athar_theme');if(t==='dark'){document.documentElement.classList.add('dark');}}catch(e){}})();`;

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="ar" dir="rtl" suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: THEME_INIT_SCRIPT }} />
      </head>
      <body className="min-h-[100dvh] bg-[#ECEAE4] dark:bg-[#050908] text-[#111827] dark:text-[#F9FAFB] antialiased flex justify-center overflow-hidden font-cairo">
        <ThemeProvider>
          <GlobalAudioProvider>
            <NativeDeepLinkListener />
            <PermissionsModal />
            <PostAdhanDuaModal />
            <PostSignupWelcomeModal />
            <OwnerAdminModal />
            <WelcomeOnboarding />

            {/* Centered WhatsApp / Instagram Native App-Shell Container */}
            <div className="w-full max-w-[480px] h-[100dvh] flex flex-col bg-[#F8F7F4] dark:bg-[#090F0D] sm:border-x sm:border-stone-200 sm:dark:border-[#233830] sm:shadow-2xl relative overflow-hidden">
              <WebToAppAuthBridge />
              <PwaInstallBanner />
              <Navbar />
              <main className="flex-1 overflow-y-auto overflow-x-hidden overscroll-y-contain px-4 py-4 pb-[calc(env(safe-area-inset-bottom)+24px)] space-y-6">
                {children}
                <Footer />
              </main>
              <MobileBottomNav />
            </div>

            <KhairAssistant />
            <Toaster
              position="top-center"
              duration={3500}
              closeButton
              richColors
              dir="rtl"
              offset={{ top: "calc(env(safe-area-inset-top) + 64px)" }}
              toastOptions={{ className: "z-50" }}
            />
          </GlobalAudioProvider>
        </ThemeProvider>
      </body>
    </html>
  );
}
