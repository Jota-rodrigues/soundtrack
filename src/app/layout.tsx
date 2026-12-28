import type { Metadata, Viewport } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "Soundtrack — Music. Lyrics. Videos. All in one.",
  description:
    "Streaming musical com capas de álbum oficiais, letras cinéticas completas, videoclipes integrados no palco e sincronização em tempo real Desktop ↔ Mobile.",
  manifest: "/manifest.json",
  appleWebApp: {
    capable: true,
    statusBarStyle: "black-translucent",
    title: "Soundtrack",
  },
  icons: {
    icon: "/assets/logos/app-icon.svg",
    apple: "/assets/logos/app-icon.svg",
  },
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  maximumScale: 1,
  userScalable: false,
  viewportFit: "cover",
  themeColor: "#0A0A0C",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="pt-BR" suppressHydrationWarning className="dark h-full antialiased">
      <body suppressHydrationWarning className="h-full bg-[#0A0A0C] text-[#F5F5F7] font-sans">
        {children}
      </body>
    </html>
  );
}
