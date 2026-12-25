import type { Metadata } from "next";
import { WalletContextProvider } from "@/components/WalletContextProvider";
import "./globals.css";

const SITE_URL =
  process.env.NEXT_PUBLIC_SITE_URL || "https://onlymarms.org";

export const metadata: Metadata = {
  metadataBase: new URL(SITE_URL),
  title: "OnlyMarms — The marmots saved themselves. Now they’re saving everyone else.",
  description:
    "The marmots saved themselves. Now they’re saving everyone else. Support Marmot Research & verified causes directly — 0% platform fee.",
  openGraph: {
    title: "OnlyMarms",
    description:
      "The marmots saved themselves. Now they’re saving everyone else.",
    url: SITE_URL,
    siteName: "OnlyMarms",
    images: [
      {
        url: "/images/marmot-sunbathe.jpg",
        width: 1200,
        height: 900,
        alt: "OnlyMarms — The marmots saved themselves. Now they’re saving everyone else.",
      },
    ],
    type: "website",
  },
  twitter: {
    card: "summary_large_image",
    site: "@onlymarmsfans",
    creator: "@onlymarmsfans",
    title: "OnlyMarms",
    description:
      "The marmots saved themselves. Now they’re saving everyone else.",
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
