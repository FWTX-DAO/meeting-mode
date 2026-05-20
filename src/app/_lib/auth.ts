import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { verifyAuthToken } from "@core/auth";
import { db } from "@core/database";
import { users } from "@core/database/schema";
import { eq } from "drizzle-orm";

async function getOrCreateUser(privyDid: string) {
  const existing = await db
    .select()
    .from(users)
    .where(eq(users.privyDid, privyDid))
    .limit(1);

  if (existing[0]) return existing[0];

  const rows = await db
    .insert(users)
    .values({ id: crypto.randomUUID(), privyDid })
    .returning();
  return rows[0];
}

export async function getAuthUser() {
  const cookieStore = await cookies();
  const token = cookieStore.get("privy-token")?.value;
  if (!token) return null;

  try {
    const claims = await verifyAuthToken(token);
    const user = await getOrCreateUser(claims.userId);
    return { claims, user };
  } catch {
    return null;
  }
}

export async function requireAuth() {
  const auth = await getAuthUser();
  if (!auth) redirect("/");
  return auth;
}

export async function requireChair() {
  const auth = await requireAuth();
  // Prototype: any authenticated user can act as Chair.
  // Production: check memberRoles for chair/council_member role.
  return auth;
}
