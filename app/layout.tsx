import type { Metadata, Viewport } from "next";
import { Cormorant_Garamond, Karla } from "next/font/google";
import { EVENT } from "@/lib/event";
import { eventDescription, eventOpenGraph, eventTwitter } from "@/lib/metadata";
import { appUrl } from "@/lib/urls";
import "./globals.css";

const display = Cormorant_Garamond({
  subsets: ["latin"],
  weight: ["500", "600", "700"],
  style: ["normal", "italic"],
  variable: "--font-cormorant",
});

const body = Karla({
  subsets: ["latin"],
  weight: ["400", "500", "700"],
  variable: "--font-karla",
});

export const metadata: Metadata = {
  metadataBase: new URL(appUrl()),
  applicationName: EVENT.name,
  title: { default: EVENT.name, template: `%s | ${EVENT.name}` },
  description: eventDescription,
  keywords: [EVENT.name, EVENT.church, "Alagbado", "Christmas", "event tickets"],
  openGraph: eventOpenGraph,
  twitter: eventTwitter,
  // This is an operations app with personal ticket links, not a public directory.
  robots: { index: false, follow: false },
  appleWebApp: { capable: true, title: EVENT.name, statusBarStyle: "default" },
  formatDetection: { telephone: false },
};

export const viewport: Viewport = { themeColor: "#7b1520", colorScheme: "light" };

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" className={`${display.variable} ${body.variable} h-full antialiased`}>
      <body className="min-h-full flex flex-col font-body">{children}</body>
    </html>
  );
}
