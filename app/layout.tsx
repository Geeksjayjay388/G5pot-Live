import type { Metadata, Viewport } from "next";
import type { ReactNode } from "react";
import "./globals.css";
import Intro from "@/components/Intro";
import DesktopNav from "@/components/DesktopNav";
import MobileTabBar from "@/components/MobileTabBar";
import PlayerDock from "@/components/PlayerDock";
import { PlayerProvider } from "@/components/PlayerContext";

export const metadata: Metadata = {
  title: "G5POT LIVE — The Broadcast",
  description: "G5POT LIVE podcast brand: shows, events, exclusive content, merch and live radio.",
  openGraph: { title: "G5POT LIVE", type: "website" },
};

export const viewport: Viewport = {
  themeColor: "#0a0a0a",
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="en">
      <body>
        <PlayerProvider>
          <Intro />
          <DesktopNav />
          <main>{children}</main>
          <footer>
            G5POT LIVE — [PLACEHOLDER footer] ·{" "}
            <a href="https://youtube.com/@hhthepriest" target="_blank" rel="noreferrer">YouTube @hhthepriest</a>
          </footer>
          <PlayerDock />
          <MobileTabBar />
        </PlayerProvider>
      </body>
    </html>
  );
}
