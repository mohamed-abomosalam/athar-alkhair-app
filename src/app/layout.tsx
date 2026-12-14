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

export const metadata: Metadata = {
  title: "أثر الخير",
  description:
    "أثر الخير — صدقة جارية: المصحف الشريف والتفسير الميسر أوفلاين، المكتبة الإسلامية، مواقيت الصلاة والأذان، الأذكار، وإذاعة القرآن الكريم، وشبكة التبرع بالدم.",
  manifest: "/manifest.json",
  icons: {
    icon: "/logo.png",
    apple: "/logo.png",
  },
};

export const viewport: Viewport = {
  themeColor: "#0B3B2E",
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
      <body className="min-h-screen flex flex-col bg-[#FAF8F5] dark:bg-[#071310] text-[#1A1F1C] dark:text-[#F1F5F3] antialiased overflow-x-hidden transition-colors font-cairo">
        <ThemeProvider>
          <GlobalAudioProvider>
            <NativeDeepLinkListener />
            <PermissionsModal />
            <OwnerAdminModal />
            <PwaInstallBanner />
            <WelcomeOnboarding />
            <Navbar />
            <main className="flex-1 w-full max-w-6xl mx-auto px-4 py-6 sm:py-8">
              {children}
            </main>
            <Footer />
            <MobileBottomNav />
            <KhairAssistant />
            <Toaster
              position="bottom-center"
              duration={3000}
              closeButton
              richColors
              dir="rtl"
              offset={{ bottom: "calc(env(safe-area-inset-bottom) + 76px)" }}
            />
          </GlobalAudioProvider>
        </ThemeProvider>
      </body>
    </html>
  );
}
