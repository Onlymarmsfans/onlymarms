import type { Metadata } from "next";
import { WalletContextProvider } from "@/components/WalletContextProvider";
import "./globals.css";

const SITE_URL =
  process.env.NEXT_PUBLIC_SITE_URL || "https://onlymarms.fans";

export const metadata: Metadata = {
  metadataBase: new URL(SITE_URL),
  title: "OnlyMarms — Support Wildlife & Charity Causes (0% Fee)",
  description:
    "OnlyFans for wildlife & science NGOs. Unlock field photos and support Marmot Research & verified Pump.fun Charity Coins — 100% goes straight to the cause.",
  openGraph: {
    title: "OnlyMarms — OnlyFans for Wildlife & Science NGOs",
    description:
      "Born from $ONLYMARMS. Support Marmot Research & verified Pump.fun Charity Coins directly — 0% platform cut.",
    url: SITE_URL,
    siteName: "OnlyMarms",
    images: [
      {
        url: "/images/marmot-sunbathe.jpg",
        width: 1200,
        height: 900,
        alt: "Yellow-bellied marmot sunbathing on an alpine rock — OnlyMarms",
      },
    ],
    type: "website",
  },
  twitter: {
    card: "summary_large_image",
    site: "@onlymarmsfans",
    creator: "@onlymarmsfans",
    title: "OnlyMarms — OnlyFans for Wildlife & Science NGOs",
    description:
      "Support Marmot Research ($ONLYMARMS) & verified Pump.fun Charity Coins directly. 0% platform fee.",
    images: ["/images/marmot-sunbathe.jpg"],
  },
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en">
      <head>
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link
          rel="preconnect"
          href="https://fonts.gstatic.com"
          crossOrigin="anonymous"
        />
        <link
          href="https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600;700;800&display=swap"
          rel="stylesheet"
        />
      </head>
      <body className="font-sans bg-[#F7F9FB] text-marm-ink antialiased selection:bg-marm-blue selection:text-white">
        <WalletContextProvider>{children}</WalletContextProvider>
      </body>
    </html>
  );
}
