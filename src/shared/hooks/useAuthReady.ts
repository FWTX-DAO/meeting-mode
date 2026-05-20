"use client";

import { usePrivy } from "@privy-io/react-auth";

export function useAuthReady(): boolean {
  const { ready, authenticated } = usePrivy();
  return ready && authenticated;
}
