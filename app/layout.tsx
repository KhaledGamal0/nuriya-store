import type { Metadata, Viewport } from "next";
import type { ReactNode } from "react";
import { IBM_Plex_Sans_Arabic, Instrument_Serif, Poppins } from "next/font/google";
import { BagProvider } from "@/components/BagProvider";
import Script from "next/script";
import { VisitorPlace } from "@/components/VisitorPlace";
import { MetaPixel } from "@/components/MetaPixel";
import { META_PIXEL_ID, fbCookies, fbInit } from "@/lib/pixel";
import dynamic from "next/dynamic";
import { StoreProvider } from "@/components/StoreProvider";
import { getAreas, getCatalog } from "@/lib/store";
import { Header } from "@/components/Header";
import { LogoSymbol } from "@/components/LogoSymbol";
import { NavLoader } from "@/components/NavLoader";
import { Footer } from "@/components/Footer";
import "./globals.css";
import { siteUrl } from "@/lib/site";

// The offer popup's code loads only while an offer runs (Dec 4 2026): no offer, no popup download.
const LaunchOffer = dynamic(() => import("@/components/LaunchOffer").then((m) => m.LaunchOffer));

const display = Instrument_Serif({ subsets: ["latin"], weight: "400", style: "normal", variable: "--font-display", display: "swap" });
const body = Poppins({ subsets: ["latin"], weight: ["400", "500"], variable: "--font-body", display: "swap" });
const arabic = IBM_Plex_Sans_Arabic({ subsets: ["arabic"], weight: ["400", "500"], variable: "--font-arabic", display: "swap", preload: false });

const SITE_URL = siteUrl();

export const metadata: Metadata = {
  metadataBase: new URL(SITE_URL),
  title: { default: "Nuriya — comfy · everyday pieces", template: "%s · Nuriya" },
  description: "Soft, oversized everyday pieces from Cairo. Not loud. Just unforgettable.",
  openGraph: { siteName: "Nuriya", locale: "en_EG", type: "website" },
  // Meta (Facebook/Instagram ads) domain verification for nuriya.app — public value, safe in code.
  other: { "facebook-domain-verification": "mtu8fh7mkjmjr6w2fippk8iq2hrsdo" },
};

export const viewport: Viewport = {
  themeColor: "#ffffff",
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
};

export default async function RootLayout({ children }: { children: ReactNode }) {
  const [catalog, areas] = await Promise.all([getCatalog(), getAreas()]);
  // Same rule as inside the popup: a timed sale, or a limited-pieces offer with pieces left.
  const offerRuns = Boolean(catalog.sale) || (catalog.compareAtPiasters != null && (catalog.offerPiecesLeft ?? 0) > 0);
  return (
    <html lang="en" data-scroll-behavior="smooth" className={`${display.variable} ${body.variable} ${arabic.variable}`}>
      <body>
        {/* Photo heights use the screen height measured ONCE (updated only when the phone turns), so the top
            photo never resizes or "zooms" while the browser bars slide in and out during scrolling. */}
        <Script id="svh" strategy="beforeInteractive">{`(function(){try{var n=performance.getEntriesByType('navigation')[0];if(n&&n.type==='reload'&&'scrollRestoration' in history){history.scrollRestoration='manual';var t=function(){scrollTo(0,0)};t();addEventListener('DOMContentLoaded',t);addEventListener('load',function(){t();setTimeout(function(){t();history.scrollRestoration='auto'},50)})}}catch(e){}})();(function(){var w=0;function s(){if(innerWidth===w)return;w=innerWidth;document.documentElement.style.setProperty('--svh',innerHeight/100+'px')}s();addEventListener('resize',s)})()`}</Script>
        <LogoSymbol />
        <a className="skip" href="#main">
          Skip to content
        </a>
        <StoreProvider catalog={catalog} areas={areas}>
        <BagProvider>
          <Header />
          <main id="main">{children}</main>
          <Footer />
          {offerRuns && <LaunchOffer />}
          <NavLoader />
        </BagProvider>
        </StoreProvider>
        {/* Visitor counts (Vercel Web Analytics): no cookies, no personal data, ~1 KB loaded after everything else. */}
        {process.env.VERCEL === "1" && (
          <>
            <Script id="va-init" strategy="afterInteractive">{`window.va=window.va||function(){(window.vaq=window.vaq||[]).push(arguments)}`}</Script>
            <Script src="/_vercel/insights/script.js" strategy="lazyOnload" />
            <VisitorPlace />
            {/* Meta Pixel for the ads: a tiny queue first, Meta's script only after the page has loaded. */}
            <Script id="fb-cookies" strategy="beforeInteractive">{fbCookies}</Script>
            <Script id="fb-init" strategy="beforeInteractive">{fbInit(META_PIXEL_ID)}</Script>
            <MetaPixel />
          </>
        )}
      </body>
    </html>
  );
}
