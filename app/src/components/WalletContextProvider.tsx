"use client";

import React, { useMemo } from "react";
import {
  ConnectionProvider,
  WalletProvider,
} from "@solana/wallet-adapter-react";
import { WalletModalProvider } from "@solana/wallet-adapter-react-ui";
import {
  PhantomWalletAdapter,
  SolflareWalletAdapter,
} from "@solana/wallet-adapter-wallets";
import { RPC_URL } from "@/lib/constants";
import "@solana/wallet-adapter-react-ui/styles.css";

// eslint-disable-next-line @typescript-eslint/no-explicit-any
const ConnProvider = ConnectionProvider as React.ComponentType<any>;
// eslint-disable-next-line @typescript-eslint/no-explicit-any
const WProvider = WalletProvider as React.ComponentType<any>;
// eslint-disable-next-line @typescript-eslint/no-explicit-any
const WModalProvider = WalletModalProvider as React.ComponentType<any>;

export function WalletContextProvider({
  children,
}: {
  children: React.ReactNode;
}) {
  const wallets = useMemo(
    () => [new PhantomWalletAdapter(), new SolflareWalletAdapter()],
    []
  );

  return (
    <ConnProvider endpoint={RPC_URL}>
      <WProvider wallets={wallets} autoConnect>
        <WModalProvider>{children}</WModalProvider>
      </WProvider>
    </ConnProvider>
  );
}
