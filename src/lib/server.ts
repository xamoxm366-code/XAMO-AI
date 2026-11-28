import { createClient } from "@supabase/supabase-js";
import type { NextRequest } from "next/server";

import { AccessError } from "./access-error";

export const ADMIN_EMAIL = "xamoxm366@gmail.com";
export const ADMIN_DENIED = "You don't have access to the admin panel.";
export function serviceClient() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL,
    key = process.env.SUPABASE_SERVICE_ROLE_KEY;
  return url && key
    ? createClient(url, key, {
        auth: { persistSession: false, autoRefreshToken: false },
      })
    : null;
}
export function bearer(req: NextRequest) {
  return req.headers.get("authorization")?.match(/^Bearer (\S+)$/i)?.[1];
}
export async function identify(req: NextRequest) {
  const client = serviceClient();
  const token = bearer(req);
  if (!client || !token) return null;
  const { data, error } = await client.auth.getUser(token);
  return error ||
    !data.user?.email_confirmed_at ||
    (data.user?.banned_until && new Date(data.user.banned_until) > new Date())
    ? null
    : data.user;
}
export async function requireUserIfToken(req: NextRequest) {
  if (!req.headers.has("authorization")) return null;
  const user = await identify(req);
  if (!user) {
    throw new AccessError(
      "This session is unavailable. Please sign in again.",
      401,
    );
  }
  if (user.email) {
    const entry = await serviceClient()!
      .from("xamo_suspended_emails")
      .select("email")
      .eq("email", user.email.trim().toLowerCase())
      .maybeSingle();
    if (entry.error)
      throw new AccessError("Could not check account access.", 503);
    if (entry.data)
      throw new AccessError("This email cannot access XAMO.", 403);
  }
  return user;
}
export async function adminUser(req: NextRequest) {
  const user = await identify(req);
  if (user?.email?.toLowerCase() !== ADMIN_EMAIL) return null;
  // getUser validated the same token with Supabase. Its AMR identifies
  // the current session, unlike the list of providers linked to the account.
  let claims;
  try {
    claims = JSON.parse(
      Buffer.from(bearer(req)!.split(".")[1], "base64url").toString("utf8"),
    );
  } catch {
    return null;
  }
  if (
    claims.sub !== user.id ||
    !Array.isArray(claims.amr) ||
    !claims.amr.some(
      (entry: { method?: string } | null) => entry?.method === "oauth",
    )
  )
    return null;
  const identities = user.identities || [];
  return identities.some(
    (identity) =>
      identity.provider === "google" &&
      identity.identity_data?.email_verified === true &&
      String(identity.identity_data?.email).toLowerCase() === ADMIN_EMAIL,
  ) &&
    identities.every((identity) =>
      ["google", "email"].includes(identity.provider),
    )
    ? user
    : null;
}
