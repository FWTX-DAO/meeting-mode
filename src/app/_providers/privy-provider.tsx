"use client";

import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { PrivyProvider } from "@privy-io/react-auth";
import { useState, type ReactNode } from "react";

export function Providers({ children }: { children: ReactNode }) {
  const [queryClient] = useState(() => new QueryClient());
  const appId = process.env.NEXT_PUBLIC_PRIVY_APP_ID;

  if (!appId) {
    return (
      <QueryClientProvider client={queryClient}>
        <div className="min-h-screen bg-gray-950 text-gray-100 flex items-center justify-center">
          <div className="text-center">
            <h1 className="text-xl font-bold mb-2">Meeting Mode</h1>
            <p className="text-gray-400">
              Missing NEXT_PUBLIC_PRIVY_APP_ID — check your .env.local
            </p>
          </div>
        </div>
      </QueryClientProvider>
    );
  }

  return (
    <QueryClientProvider client={queryClient}>
      <PrivyProvider
        appId={appId}
        config={{
          loginMethods: ["wallet", "email", "google"],
          appearance: { theme: "dark" },
        }}
      >
        {children}
      </PrivyProvider>
    </QueryClientProvider>
  );
}
