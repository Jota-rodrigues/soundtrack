import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "SoundTrack — Music. Lyrics. Videos. All in one.",
  description:
    "Seu streaming de música estilo Spotify com letras completas em todas as faixas, videoclipes do YouTube integrados no palco e estatísticas musicais.",
  icons: {
    icon: "/assets/logos/app-icon.svg",
  },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="pt-BR" suppressHydrationWarning className="dark h-full antialiased">
      <body suppressHydrationWarning className="h-full bg-[#0E1116] text-white font-sans">
        {children}
      </body>
    </html>
  );
}
