"use client";

import React from "react";
import Link from "next/link";
import dynamic from "next/dynamic";
import { usePathname } from "next/navigation";
import { Home, Compass, PlusCircle, Heart } from "lucide-react";

const WalletMultiButton = dynamic(
  () =>
    import("@solana/wallet-adapter-react-ui").then(
      (mod) => mod.WalletMultiButton
    ),
  { ssr: false }
);

export function Navbar({ mode: _mode }: { mode?: "onchain" | "preview" }) {
  const pathname = usePathname();

  const navItems = [
    { href: "/", label: "Home", icon: Home },
    { href: "/ngos", label: "Explore NGOs", icon: Compass },
    { href: "/ngo?id=0", label: "Marmot Lab", icon: Heart },
    { href: "/join", label: "Join as NGO", icon: PlusCircle },
  ];

  return (
    <header className="sticky top-0 z-40 bg-white/95 backdrop-blur border-b border-marm-border">
      <div className="max-w-6xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-4">
        <Link href="/" className="flex items-center gap-2.5 group">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src="/images/logo.jpg"
            alt="OnlyMarms"
            className="w-9 h-9 rounded-full object-cover shadow-sm group-hover:scale-105 transition-transform"
          />
          <span className="text-xl font-extrabold tracking-tight text-marm-ink">
            Only<span className="text-marm-blue">Marms</span>
          </span>
        </Link>

        <nav className="hidden md:flex items-center gap-1">
          {navItems.map((item) => {
            const Icon = item.icon;
            const active =
              item.href === "/"
                ? pathname === "/"
                : pathname.startsWith(item.href.split("?")[0]);
            return (
              <Link
                key={item.href}
                href={item.href}
                className={`inline-flex items-center gap-2 px-4 py-2 rounded-full text-sm font-medium transition-colors ${
                  active
                    ? "bg-marm-blue/10 text-marm-blue font-semibold"
                    : "text-marm-slate hover:text-marm-ink hover:bg-gray-100"
                }`}
              >
                <Icon className="w-4 h-4" />
                {item.label}
              </Link>
            );
          })}
        </nav>

        <div className="flex items-center gap-2">
          <WalletMultiButton />
        </div>
      </div>

      {/* Mobile nav */}
      <div className="md:hidden border-t border-marm-border px-3 py-2 flex items-center justify-around bg-white">
        {navItems.map((item) => {
          const Icon = item.icon;
          const active =
            item.href === "/"
              ? pathname === "/"
              : pathname.startsWith(item.href.split("?")[0]);
          return (
            <Link
              key={item.href}
              href={item.href}
              className={`flex flex-col items-center gap-0.5 text-[11px] font-medium ${
                active ? "text-marm-blue" : "text-marm-slate"
              }`}
            >
              <Icon className="w-4 h-4" />
              {item.label}
            </Link>
          );
        })}
      </div>
    </header>
  );
}
