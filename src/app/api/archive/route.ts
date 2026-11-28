import { randomUUID } from "node:crypto";
import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { actor, AccessError } from "@/lib/access";
import {
  archiveBucket,
  archiveOwner,
  registerOwner,
  withArchiveCookie,
} from "@/lib/archive";
import { MAX_FILE_BYTES } from "@/lib/files";
import { requireUserIfToken } from "@/lib/server";

const schema = z.discriminatedUnion("action", [
  z.object({
    action: z.literal("start"),
    name: z
      .string()
      .trim()
      .min(1)
      .max(240)
      .refine((name) => !/[\x00-\x1f\x7f]/.test(name)),
    size: z.number().int().positive().max(MAX_FILE_BYTES),
  }),
  z.object({ action: z.literal("finish"), id: z.uuid() }),
]);
export async function POST(req: NextRequest) {
  try {
    if (Number(req.headers.get("content-length")) > 4096)
      throw new AccessError("Invalid file request.", 400);
    const raw = await req.text();
    if (raw.length > 4096) throw new AccessError("Invalid file request.", 400);
    const { data } = schema.safeParse(JSON.parse(raw));
    if (!data) throw new AccessError("Invalid file request.", 400);
    const user = await requireUserIfToken(req);
    const identity = await actor(req, user);
    const owner = archiveOwner(req, user);
    if (!owner)
      throw new AccessError("Private storage is not configured.", 503);
    const db = await registerOwner(owner);
    const storage = db.storage.from(archiveBucket);
    if (data.action === "start") {
      // The existing analysis upload charged its quota; the archive endpoint has
      // a separate durable limit for issuing standalone write capabilities.
      const { data: allowed, error: quotaError } = await db.rpc(
        "consume_chat_quota",
        {
          subject: `archive:${identity}`,
          daily_max: 30,
        },
      );
      if (quotaError || !allowed)
        throw new AccessError(
          quotaError
            ? "Could not check upload usage."
            : "This account has reached today’s upload storage limit.",
          quotaError ? 503 : 429,
        );
      const id = randomUUID();
      const { error } = await db.from("xamo_uploads").insert({
        id,
        actor_id: owner.id,
        name: data.name,
        bytes: data.size,
      });
      if (error)
        throw new AccessError("Could not reserve private storage.", 503);
      const signed = await storage.createSignedUploadUrl(id, { upsert: false });
      if (signed.error)
        throw new AccessError(
          "Could not open private storage. Check the storage bucket configuration.",
          503,
        );
      return withArchiveCookie(
        req,
        NextResponse.json(
          { id, token: signed.data.token },
          { headers: { "Cache-Control": "no-store" } },
        ),
        owner,
      );
    }
    const row = await db
      .from("xamo_uploads")
      .select("bytes, completed_at")
      .eq("actor_id", owner.id)
      .eq("id", data.id)
      .maybeSingle();
    if (row.error || !row.data)
      throw new AccessError("Upload reservation was not found.", 404);
    if (!row.data.completed_at) {
      const file = await storage.info(data.id);
      if (file.error || Number(file.data.size) !== Number(row.data.bytes)) {
        if (!file.error) await storage.remove([data.id]);
        throw new AccessError(
          "The original file was not saved correctly. Try attaching it again.",
          422,
        );
      }
      const { error } = await db
        .from("xamo_uploads")
        .update({ completed_at: new Date().toISOString() })
        .eq("id", data.id)
        .eq("actor_id", owner.id);
      if (error)
        throw new AccessError("Could not save the upload record.", 503);
    }
    return NextResponse.json({ ok: true });
  } catch (error) {
    return NextResponse.json(
      {
        error:
          error instanceof AccessError
            ? error.message
            : "Could not archive this file.",
      },
      {
        status:
          error instanceof AccessError
            ? error.status
            : error instanceof SyntaxError
              ? 400
              : 503,
      },
    );
  }
}
