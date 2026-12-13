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
    "منصة خيرية مصرية مجانية 100% وخالية من الإعلانات: شبكة التبرع بالدم في 27 محافظة، مواقيت الصلاة والأذان، القرآن الكريم أوفلاين والختمة الجماعية، الأذكار، وإذاعة القرآن الكريم من القاهرة.",
  manifest: "/manifest.json",
  icons: {
    icon: "/logo.png",
    apple: "/logo.png",
  },
};

export const viewport: Viewport = {
  themeColor: "#0F4C3A",
  width: "device-width",
  initialScale: 1,
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="ar" dir="rtl" className={`${cairo.variable} ${amiri.variable}`}>
      <body className="min-h-screen flex flex-col bg-[#FAF8F5] text-[#1C1917] antialiased overflow-x-hidden">
        <GlobalAudioProvider>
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
      </body>
    </html>
  );
}
