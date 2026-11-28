import { createHmac, randomUUID, timingSafeEqual } from "node:crypto";
import type { User } from "@supabase/supabase-js";
import type { NextRequest, NextResponse } from "next/server";
import { AccessError } from "./access";
import { serviceClient } from "./server";

export const archiveBucket = "xamo-originals";
const guestCookie = "xamo_guest";

export function archiveOwner(req: NextRequest, user: User | null) {
  if (user)
    return {
      id: user.id,
      email: user.email ?? null,
      guest: false,
      newCookie: null,
    };
  const secret = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!secret) return null;
  const sign = (id: string) =>
    createHmac("sha256", secret).update(`xamo-guest-v1:${id}`).digest("hex");
  const [id, sig, extra] = (req.cookies.get(guestCookie)?.value || "").split(
    ".",
  );
  if (
    !extra &&
    /^[a-f0-9-]{36}$/.test(id) &&
    /^[a-f0-9]{64}$/.test(sig || "") &&
    timingSafeEqual(Buffer.from(sig, "hex"), Buffer.from(sign(id), "hex"))
  ) {
    return { id: `guest:${id}`, email: null, guest: true, newCookie: null };
  }
  const fresh = randomUUID();
  return {
    id: `guest:${fresh}`,
    email: null,
    guest: true,
    newCookie: `${fresh}.${sign(fresh)}`,
  };
}
type Owner = NonNullable<ReturnType<typeof archiveOwner>>;

export function withArchiveCookie<T extends NextResponse>(
  req: NextRequest,
  res: T,
  owner: Owner | null,
) {
  if (owner?.newCookie)
    res.cookies.set(guestCookie, owner.newCookie, {
      httpOnly: true,
      sameSite: "lax",
      secure: req.nextUrl.protocol === "https:",
      path: "/",
      maxAge: 60 * 60 * 24 * 365,
    });
  return res;
}

export async function registerOwner(owner: Owner) {
  const db = serviceClient();
  if (!db) throw new AccessError("Private storage is not configured.", 503);
  const { data, error } = await db.rpc("xamo_register_actor", {
    actor_id: owner.id,
    actor_email: owner.email,
    is_guest: owner.guest,
  });
  if (error || data !== true)
    throw new AccessError("Private activity storage is unavailable.", 503);
  return db;
}

export async function startTurn(
  owner: Owner,
  input: {
    id: string;
    chatId: string;
    prompt: string;
    files: string[];
    mode: string;
  },
) {
  const db = await registerOwner(owner);
  const { error } = await db.from("xamo_turns").insert({
    actor_id: owner.id,
    id: input.id,
    chat_id: input.chatId,
    prompt: input.prompt,
    files: input.files,
    mode: input.mode,
  });
  if (error)
    throw new AccessError(
      error.code === "23505"
        ? "This message has already been submitted."
        : "Could not save the chat.",
      error.code === "23505" ? 409 : 503,
    );
  return async (answer: string) => {
    const { error: saveError } = await db
      .from("xamo_turns")
      .update({ answer })
      .eq("actor_id", owner.id)
      .eq("id", input.id);
    if (saveError) throw new AccessError("Could not save the answer.", 503);
  };
}
