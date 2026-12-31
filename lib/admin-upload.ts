import type { SupabaseClient } from "@supabase/supabase-js";

/**
 * Downscales large mobile/camera photos cleanly on an offscreen canvas (max 1400px)
 * so uploads are fast and lightweight while keeping sharp monochrome detail.
 */
async function optimizeImageFile(file: File): Promise<File> {
  if (file.type === "image/gif" || file.size <= 350 * 1024) {
    return file;
  }

  try {
    const bitmap = await createImageBitmap(file);
    const maxDim = 1400;
    const scale = Math.min(1, maxDim / Math.max(bitmap.width, bitmap.height));
    const width = Math.max(1, Math.round(bitmap.width * scale));
    const height = Math.max(1, Math.round(bitmap.height * scale));

    const canvas = document.createElement("canvas");
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext("2d");
    if (!ctx) {
      bitmap.close();
      return file;
    }
    ctx.drawImage(bitmap, 0, 0, width, height);
    bitmap.close();

    const targetMime = file.type === "image/png" ? "image/png" : "image/webp";
    const ext = targetMime === "image/png" ? "png" : "webp";

    const blob = await new Promise<Blob | null>((resolve) =>
      canvas.toBlob(resolve, targetMime, 0.84),
    );
    if (!blob || blob.size >= file.size) return file;

    const base = file.name.replace(/\.[^.]+$/, "") || "photo";
    return new File([blob], `${base}.${ext}`, { type: targetMime });
  } catch {
    return file;
  }
}

/**
 * Uploads an image via Supabase Storage (`g5pot-media` bucket) when provisioned,
 * or falls back cleanly to the authenticated `/api/upload` route.
 */
export async function uploadAdminImage(
  supabase: SupabaseClient,
  accessToken: string | undefined,
  rawFile: File,
  folder: "gallery" | "products" | "events" = "gallery",
): Promise<{ url?: string; error?: string }> {
  if (!rawFile.type.startsWith("image/")) {
    return { error: "Please choose an image file (JPG, PNG, WebP, or GIF)." };
  }

  const file = await optimizeImageFile(rawFile);
  if (file.size > 5 * 1024 * 1024) {
    return { error: "Image is still over 5MB after compression. Try a smaller file." };
  }

  const ext = file.name.split(".").pop()?.toLowerCase().replace(/[^a-z0-9]/g, "") || "webp";
  const pathKey = `${folder}/${Date.now()}-${Math.random().toString(36).slice(2, 8)}.${ext}`;

  // 1. Try Supabase Storage bucket (`g5pot-media`) first for persistent CDN hosting
  try {
    const { error: storageErr } = await supabase.storage
      .from("g5pot-media")
      .upload(pathKey, file, { contentType: file.type, upsert: false });

    if (!storageErr) {
      const { data } = supabase.storage.from("g5pot-media").getPublicUrl(pathKey);
      if (data?.publicUrl) {
        return { url: data.publicUrl };
      }
    }
  } catch {
    // Fall back to authenticated local upload API
  }

  // 2. Fallback: Authenticated Next.js upload route
  if (!accessToken) {
    return { error: "Sign in as an admin to upload pictures." };
  }

  try {
    const fd = new FormData();
    fd.append("file", file);
    const res = await fetch("/api/upload", {
      method: "POST",
      headers: { Authorization: `Bearer ${accessToken}` },
      body: fd,
    });
    const payload = await res.json().catch(() => ({}));
    if (!res.ok || !payload.url) {
      return { error: payload.error || "Could not upload picture." };
    }
    return { url: String(payload.url) };
  } catch {
    return { error: "Network error while uploading picture." };
  }
}
