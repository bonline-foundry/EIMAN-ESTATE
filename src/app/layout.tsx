import type { Metadata } from "next";
import { DM_Sans, Cormorant_Garamond } from "next/font/google";
import "./globals.css";
import SmoothScroll from "@/components/SmoothScroll";
import FloatingControls from "@/components/FloatingControls";
import BackToHome from "@/components/BackToHome";
import MobileBrochureButton from "@/components/MobileBrochureButton";
import TransitionProvider from "@/components/TransitionProvider";
import BookingProvider from "@/components/BookingProvider";
import IntroProvider from "@/components/IntroProvider";
import AudioProvider from "@/components/AudioProvider";
import Header from "@/components/Header";
import Footer from "@/components/Footer";
import { Agentation } from "agentation";

const dmSans = DM_Sans({
  variable: "--font-dm-sans",
  subsets: ["latin"],
  weight: ["100", "200", "300", "400", "500", "700"],
});

const cormorant = Cormorant_Garamond({
  variable: "--font-cormorant",
  subsets: ["latin"],
  weight: ["300", "400", "500", "600", "700"],
  style: ["normal", "italic"],
});

export const metadata: Metadata = {
  title: {
    default: "Eiman Estates Ltd.",
    template: "%s | Eiman Estates Ltd.",
  },
  description:
    "Eiman Estates Limited is founded on a simple yet powerful belief: real estate development should be built on fairness, integrity and ethical business practices. We aspire to bring a more responsible approach to the industry.",
  keywords: [
    "Velora Inani",
    "Velora Emporio",
    "Eiman Estates",
    "hotel investment Cox's Bazar",
    "Inani Beach hotel",
    "lifestyle hotel Bangladesh",
    "hotel unit ownership",
  ],
  metadataBase: new URL(process.env.SITE_URL || "https://www.eimanestates.com"),
  openGraph: {
    title: "Eiman Estates Ltd.",
    description:
      "Eiman Estates Limited is founded on a simple yet powerful belief: real estate development should be built on fairness, integrity and ethical business practices. We aspire to bring a more responsible approach to the industry.",
    url: "https://www.eimanestates.com",
    siteName: "Eiman Estates Ltd.",
    locale: "en_US",
    type: "website",
  },
  twitter: {
    card: "summary_large_image",
    title: "Eiman Estates Ltd.",
    description:
      "Eiman Estates Limited is founded on a simple yet powerful belief: real estate development should be built on fairness, integrity and ethical business practices. We aspire to bring a more responsible approach to the industry.",
  },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html
      lang="en"
      className={`${dmSans.variable} ${cormorant.variable} h-full antialiased`}
    >
      <head>
        <link rel="stylesheet" href="https://cdn.jsdelivr.net/npm/@xz/fonts@1/serve/metropolis.min.css" />
      </head>
      <body className="min-h-full bg-cream text-dark-green">
        <IntroProvider>
          <AudioProvider>
            <TransitionProvider>
              <BookingProvider>
                <SmoothScroll>
                  <Header />
                  <BackToHome />
                  {children}
                  <Footer />
                </SmoothScroll>
                <FloatingControls />
                <MobileBrochureButton />
                {process.env.NODE_ENV === "development" && <Agentation />}
              </BookingProvider>
            </TransitionProvider>
          </AudioProvider>
        </IntroProvider>
      </body>
    </html>
  );
}
