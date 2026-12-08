import type { Metadata, Viewport } from "next";
import localFont from "next/font/local";
import { Inter } from "next/font/google";
import { Providers } from "@/components/providers";
import { OfflineBanner } from "@/components/offline-banner";
import "./globals.css";

/* -------------------------------------------------------------------------- */
/*            Root layout: fonts match onealpha-group-website                   */
/* -------------------------------------------------------------------------- */

const raleway = localFont({
  src: [
    { path: "./fonts/Raleway-Regular.ttf", weight: "400" },
    { path: "./fonts/Raleway-Medium.ttf", weight: "500" },
    { path: "./fonts/Raleway-SemiBold.ttf", weight: "600" },
    { path: "./fonts/Raleway-Bold.ttf", weight: "700" },
  ],
  variable: "--font-raleway",
  display: "swap",
});

const ptSans = localFont({
  src: [{ path: "./fonts/PTSans-Bold.ttf", weight: "700" }],
  variable: "--font-pt-sans",
  display: "swap",
});

const inter = Inter({ variable: "--font-inter", subsets: ["latin"], display: "swap" });

export const metadata: Metadata = {
  title: "Onealpha Group · Event Check-in",
  description: "Entrance desk check-in for the Onealpha Group end-of-year event",
  robots: { index: false, follow: false },
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
  themeColor: "#0e0918",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en-NG" className={`${raleway.variable} ${ptSans.variable} ${inter.variable}`}>
      <body className="min-h-dvh font-sans font-medium">
        <Providers>
          <OfflineBanner />
          {children}
        </Providers>
      </body>
    </html>
  );
}
