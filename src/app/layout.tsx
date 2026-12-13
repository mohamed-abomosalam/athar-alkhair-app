import type { Metadata, Viewport } from "next";
import { Cairo, Amiri } from "next/font/google";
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

const cairo = Cairo({
  subsets: ["arabic", "latin"],
  weight: ["400", "500", "600", "700", "800"],
  variable: "--font-cairo",
  display: "swap",
});

const amiri = Amiri({
  subsets: ["arabic", "latin"],
  weight: ["400", "700"],
  variable: "--font-amiri",
  display: "swap",
});

export const metadata: Metadata = {
  title: "أثر الخير",
  description:
    "منصة خيرية مصرية مجانية 100% وخالية من الإعلانات: شبكة التبرع بالدم في 27 محافظة، مواقيت الصلاة والأذان، المصحف الشريف أوفلاين، الأذكار، وإذاعة القرآن الكريم من القاهرة.",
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
    <html
      lang="ar"
      dir="rtl"
      suppressHydrationWarning
      className={`${cairo.variable} ${amiri.variable}`}
    >
      <head>
        <script dangerouslySetInnerHTML={{ __html: THEME_INIT_SCRIPT }} />
      </head>
      <body className="min-h-screen flex flex-col bg-[#FAF8F5] dark:bg-[#071310] text-[#1A1F1C] dark:text-[#F1F5F3] antialiased overflow-x-hidden transition-colors">
        <ThemeProvider>
          <GlobalAudioProvider>
            <NativeDeepLinkListener />
            <PwaInstallBanner />
            <WelcomeOnboarding />
            <Navbar />
            <main className="flex-1 w-full max-w-6xl mx-auto px-4 py-6 sm:py-8">
              {children}
            </main>
            <Footer />
            <MobileBottomNav />
            <KhairAssistant />
            <Toaster position="top-center" richColors dir="rtl" />
          </GlobalAudioProvider>
        </ThemeProvider>
      </body>
    </html>
  );
}
