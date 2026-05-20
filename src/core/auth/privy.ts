import { PrivyClient } from "@privy-io/server-auth";

export const privyClient = new PrivyClient(
  process.env.NEXT_PUBLIC_PRIVY_APP_ID!,
  process.env.PRIVY_APP_SECRET!,
);

export async function verifyAuthToken(token: string) {
  return privyClient.verifyAuthToken(token);
}
