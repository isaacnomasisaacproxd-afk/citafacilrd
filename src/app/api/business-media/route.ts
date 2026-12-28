import { NextResponse } from "next/server";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { mediaDb } from "@/features/media/data";
import { enforceApiRateLimit } from "@/lib/security/rate-limit";
import { requireBusinessManager } from "@/lib/auth/guards";

const MAX_BYTES = 2 * 1024 * 1024;
const MAX_GALLERY = 6;
const reply = (message: string, status: number) => NextResponse.json({ message }, { status, headers: { "Cache-Control": "no-store" } });

// Solo se aceptan peticiones de esta misma web y de un administrador del negocio.
async function authorize(request: Request, businessId: unknown) {
  const origin = request.headers.get("origin");
  const host = request.headers.get("x-forwarded-host") ?? request.headers.get("host");
  if (!origin || new URL(origin).host !== host) return null;
  const id = z.uuid().safeParse(businessId);
  if (!id.success) return null;
  try { await requireBusinessManager(id.data); } catch { return null; }
  return id.data;
}

// El tipo se decide por el contenido del archivo, no por su nombre.
function detect(bytes: Uint8Array) {
  if (bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff) return { ext: "jpg", type: "image/jpeg" };
  if (bytes[0] === 0x89 && bytes[1] === 0x50 && bytes[2] === 0x4e && bytes[3] === 0x47) return { ext: "png", type: "image/png" };
  if (String.fromCharCode(...bytes.slice(0, 4)) === "RIFF" && String.fromCharCode(...bytes.slice(8, 12)) === "WEBP") return { ext: "webp", type: "image/webp" };
  return null;
}

export async function POST(request: Request) {
  const limited = await enforceApiRateLimit(request, "business_media", 30, 60 * 60);
  if (limited?.status === 429) return limited;
  if (Number(request.headers.get("content-length") ?? 0) > MAX_BYTES + 64 * 1024) return reply("La foto es demasiado grande.", 413);

  const form = await request.formData().catch(() => null);
  const businessId = await authorize(request, form?.get("businessId"));
  if (!businessId) return reply("No tienes permiso para cambiar estas fotos.", 403);
  const kind = z.enum(["logo", "cover", "gallery"]).safeParse(form?.get("kind"));
  const file = form?.get("file");
  if (!kind.success || !(file instanceof File) || !file.size || file.size > MAX_BYTES) return reply("Elige una foto de hasta 2 MB.", 400);
  const bytes = new Uint8Array(await file.arrayBuffer());
  const format = detect(bytes);
  if (!format) return reply("Usa una foto JPG, PNG o WEBP.", 400);

  const db = mediaDb();
  const { data: current, error: readError } = await db.from("business_media").select("id,path").eq("business_id", businessId).eq("kind", kind.data);
  if (readError) return reply("Las fotos todavía no están activadas.", 503);
  if (kind.data === "gallery" && current.length >= MAX_GALLERY) return reply(`Puedes tener hasta ${MAX_GALLERY} fotos. Quita una primero.`, 409);

  const path = `${businessId}/${kind.data}-${crypto.randomUUID()}.${format.ext}`;
  const bucket = db.storage.from("business-media");
  const { error: uploadError } = await bucket.upload(path, bytes, { contentType: format.type, upsert: false });
  if (uploadError) return reply("No se pudo subir la foto.", 500);
  const { error: saveError } = await db.from("business_media").insert({ business_id: businessId, kind: kind.data, path });
  if (saveError) { await bucket.remove([path]); return reply("No se pudo guardar la foto.", 500); }

  // Logo y portada son únicos: la anterior se borra solo cuando la nueva ya está guardada.
  if (kind.data !== "gallery" && current.length) {
    await db.from("business_media").delete().in("id", current.map((item: { id: string }) => item.id));
    await bucket.remove(current.map((item: { path: string }) => item.path));
  }
  revalidatePath("/app/configuracion");
  return reply("Foto guardada.", 200);
}

export async function DELETE(request: Request) {
  const body = await request.json().catch(() => null);
  const businessId = await authorize(request, body?.businessId);
  const id = z.uuid().safeParse(body?.id);
  if (!businessId || !id.success) return reply("No tienes permiso para cambiar estas fotos.", 403);
  const db = mediaDb();
  const { data } = await db.from("business_media").select("path").eq("id", id.data).eq("business_id", businessId).maybeSingle();
  if (!data) return reply("Esa foto ya no existe.", 404);
  await db.from("business_media").delete().eq("id", id.data).eq("business_id", businessId);
  await db.storage.from("business-media").remove([data.path]);
  revalidatePath("/app/configuracion");
  return reply("Foto eliminada.", 200);
}
