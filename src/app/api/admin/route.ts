import { NextRequest, NextResponse } from "next/server";
import {
  ADMIN_DENIED,
  ADMIN_EMAIL,
  adminUser,
  serviceClient,
} from "@/lib/server";
import { archiveBucket } from "@/lib/archive";
import { z } from "zod";

const limit = 25;
const actorId = z.union([z.uuid(), z.string().regex(/^guest:[a-f0-9-]{36}$/)]);
const email = z.string().trim().toLowerCase().max(254).pipe(z.email());
const json = (data: object, status = 200) =>
  NextResponse.json(data, {
    status,
    headers: { "Cache-Control": "no-store" },
  });
const denied = () => json({ error: ADMIN_DENIED }, 403);
const unavailable = () =>
  json(
    { error: "Admin data is unavailable. Check the Supabase database setup." },
    503,
  );

export async function GET(req: NextRequest) {
  const admin = await adminUser(req);
  if (!admin) return denied();
  const db = serviceClient()!;
  const params = req.nextUrl.searchParams;
  const view = params.get("view") || "accounts";
  const page = Number(params.get("page") || 1);
  if (!Number.isSafeInteger(page) || page < 1 || page > 100000)
    return json({ error: "Invalid page." }, 400);
  const from = (page - 1) * limit;
  const to = from + limit - 1;
  if (view === "session") return json({ id: admin.id });
  if (view === "download") {
    const id = z.uuid().safeParse(params.get("id"));
    if (!id.success) return json({ error: "Invalid file." }, 400);
    const file = await db
      .from("xamo_uploads")
      .select("id, name")
      .eq("id", id.data)
      .not("completed_at", "is", null)
      .maybeSingle();
    if (file.error) return unavailable();
    if (!file.data) return json({ error: "File not found." }, 404);
    const signed = await db.storage
      .from(archiveBucket)
      .createSignedUrl(id.data, 30, {
        download: file.data.name,
      });
    if (signed.error) return unavailable();
    return json({ url: signed.data.signedUrl });
  }
  if (["chats", "turns", "files"].includes(view)) {
    const owner = actorId.safeParse(params.get("actor"));
    if (!owner.success) return json({ error: "Invalid account." }, 400);
    if (view === "chats") {
      const result = await db.rpc("xamo_list_conversations", {
        target_actor: owner.data,
        page_offset: from,
        page_size: limit + 1,
      });
      if (result.error) return unavailable();
      return json({
        items: result.data.slice(0, limit),
        more: result.data.length > limit,
      });
    }
    const conversation = z.uuid().safeParse(params.get("chat"));
    if (view === "turns" && !conversation.success)
      return json({ error: "Invalid conversation." }, 400);
    const result =
      view === "turns"
        ? await db
            .from("xamo_turns")
            .select("id,chat_id,prompt,answer,files,mode,created_at", {
              count: "exact",
            })
            .eq("actor_id", owner.data)
            .eq("chat_id", conversation.data!)
            .order("created_at")
            .order("id")
            .range(from, to)
        : await db
            .from("xamo_uploads")
            .select("id,name,bytes,completed_at", { count: "exact" })
            .eq("actor_id", owner.data)
            .not("completed_at", "is", null)
            .order("completed_at", { ascending: false })
            .order("id")
            .range(from, to);
    if (result.error) return unavailable();
    return json({ items: result.data, more: (result.count ?? 0) > to + 1 });
  }
  if (view === "activity") {
    const result = await db
      .from("xamo_actors")
      .select("id,email,guest,last_seen,deleted_at", { count: "exact" })
      .order("last_seen", { ascending: false })
      .order("id")
      .range(from, to);
    if (result.error) return unavailable();
    return json({ items: result.data, more: (result.count ?? 0) > to + 1 });
  }
  if (view === "suspended") {
    const result = await db
      .from("xamo_suspended_emails")
      .select("email,created_at", { count: "exact" })
      .order("created_at", { ascending: false })
      .order("email")
      .range(from, to);
    if (result.error) return unavailable();
    return json({ items: result.data, more: (result.count ?? 0) > to + 1 });
  }
  if (view !== "accounts") return json({ error: "Invalid view." }, 400);
  const [users, settings] = await Promise.all([
    db.auth.admin.listUsers({ page, perPage: limit }),
    db
      .from("app_settings")
      .select("ai_enabled, daily_limit")
      .eq("id", 1)
      .single(),
  ]);
  if (users.error || settings.error) return unavailable();
  return json({
    items: users.data.users.map((u) => ({
      id: u.id,
      email: u.email,
      verified: !!u.email_confirmed_at,
      created: u.created_at,
      banned: !!u.banned_until && new Date(u.banned_until) > new Date(),
    })),
    more: users.data.nextPage !== null || users.data.total > page * limit,
    settings: settings.data,
    providerConnected: !!process.env.GEMINI_API_KEY,
    webSearch: process.env.ENABLE_WEB_SEARCH !== "false",
  });
}
const schema = z.discriminatedUnion("action", [
  z.object({
    action: z.literal("settings"),
    ai_enabled: z.boolean(),
    daily_limit: z.number().int().min(1).max(1000).nullable(),
  }),
  z.object({ action: z.literal("delete"), id: z.uuid() }),
  z.object({ action: z.literal("suspend"), email, banned: z.boolean() }),
]);
export async function PATCH(req: NextRequest) {
  const admin = await adminUser(req);
  if (!admin) return denied();
  let body;
  try {
    if (Number(req.headers.get("content-length")) > 4096)
      return json({ error: "Invalid request." }, 400);
    const raw = await req.text();
    if (raw.length > 4096) return json({ error: "Invalid request." }, 400);
    body = schema.safeParse(JSON.parse(raw));
  } catch {
    return json({ error: "Invalid request." }, 400);
  }
  if (!body.success) return json({ error: "Invalid request." }, 400);
  const db = serviceClient()!;
  const input = body.data;
  if (input.action === "settings") {
    const result = await db
      .from("app_settings")
      .update({ ai_enabled: input.ai_enabled, daily_limit: input.daily_limit })
      .eq("id", 1)
      .select()
      .single();
    return result.error ? unavailable() : json({ ok: true });
  }
  if (input.action === "suspend") {
    if (input.email === ADMIN_EMAIL)
      return json({ error: "The administrator is protected." }, 400);
    if (input.banned) {
      const entry = await db
        .from("xamo_suspended_emails")
        .upsert({ email: input.email });
      if (entry.error) return unavailable();
    }
    const target = await db.rpc("xamo_find_user_by_email", {
      target_email: input.email,
    });
    if (target.error) return unavailable();
    if (target.data) {
      const account = await db.auth.admin.updateUserById(target.data, {
        ban_duration: input.banned ? "876000h" : "none",
      });
      if (account.error)
        return json(
          { error: "The account change did not finish. Please retry." },
          503,
        );
    }
    if (!input.banned) {
      const entry = await db
        .from("xamo_suspended_emails")
        .delete()
        .eq("email", input.email);
      if (entry.error) return unavailable();
    }
    return json({ ok: true });
  }
  if (input.id === admin.id)
    return json({ error: "The administrator is protected." }, 400);
  const target = await db.auth.admin.getUserById(input.id);
  if (target.data?.user?.email?.toLowerCase() === ADMIN_EMAIL)
    return json({ error: "The administrator is protected." }, 400);
  if (target.error && target.error.status !== 404) return unavailable();
  if (target.data?.user) {
    const removed = await db.auth.admin.deleteUser(input.id);
    if (removed.error) return unavailable();
  }
  const entry = await db
    .from("xamo_actors")
    .update({ deleted_at: new Date().toISOString() })
    .eq("id", input.id);
  return entry.error
    ? json(
        {
          error:
            "The account was removed, but its activity status could not be updated. Retry to update the activity status.",
        },
        503,
      )
    : json({ ok: true });
}
