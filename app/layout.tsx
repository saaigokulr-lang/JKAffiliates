import type { Metadata } from "next";
import { Cinzel, Cormorant_Garamond, Geist, Geist_Mono, Jost, Montserrat } from "next/font/google";
import PageSectionTransitions from "../components/PageSectionTransitions";
import PersistentMusicPlayer from "../components/PersistentMusicPlayer";
import "./globals.css";

const cinzel = Cinzel({ variable: "--font-cinzel", subsets: ["latin"], weight: ["700"] });
const geistSans = Geist({ variable: "--font-geist-sans", subsets: ["latin"] });
const geistMono = Geist_Mono({ variable: "--font-geist-mono", subsets: ["latin"] });
const montserrat = Montserrat({ variable: "--font-montserrat", subsets: ["latin"], weight: ["500","600","700","800"] });
const cormorantGaramond = Cormorant_Garamond({ variable: "--font-cormorant-garamond", subsets: ["latin"], weight: ["300"], style: ["normal","italic"] });
const jost = Jost({ variable: "--font-jost", subsets: ["latin"], weight: ["200","300"] });

export const metadata: Metadata = {
  title: "JK Affiliates",
  description: "Curated bundles by designers and stylists.",
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html
      lang="en"
      className={`${geistSans.variable} ${geistMono.variable} ${cinzel.variable} ${montserrat.variable} ${cormorantGaramond.variable} ${jost.variable} h-full antialiased`}
    >
      <body className="min-h-full flex flex-col">
        <PageSectionTransitions />
        <PersistentMusicPlayer>{children}</PersistentMusicPlayer>
      </body>
    </html>
  );
}
