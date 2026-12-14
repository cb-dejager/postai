"use client";

/**
 * Prepares phone photos for AI analysis: converts iPhone HEIC/HEIF to JPEG and
 * downscales huge camera images so even cheap, shaky photos upload fast and
 * read reliably. PDFs pass through untouched.
 */

const MAX_DIMENSION = 2000;

type HeicConverter = (options: { blob: Blob; toType: string; quality: number }) => Promise<Blob>;

async function convertHeic(file: File): Promise<File> {
  const mod = (await import("heic2any")) as unknown as { default: HeicConverter };
  const blob = await mod.default({ blob: file, toType: "image/jpeg", quality: 0.9 });
  const out = Array.isArray(blob) ? blob[0] : blob;
  return new File([out], file.name.replace(/\.[^.]+$/, "") + ".jpg", { type: "image/jpeg" });
}

function downscale(file: File): Promise<File> {
  return new Promise((resolve) => {
    const url = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      try {
        const scale = Math.min(1, MAX_DIMENSION / Math.max(img.naturalWidth, img.naturalHeight));
        if (scale >= 1 && file.type === "image/jpeg") {
          URL.revokeObjectURL(url);
          resolve(file);
          return;
        }
        const canvas = document.createElement("canvas");
        canvas.width = Math.round(img.naturalWidth * scale);
        canvas.height = Math.round(img.naturalHeight * scale);
        const ctx = canvas.getContext("2d");
        if (!ctx) throw new Error("no 2d context");
        ctx.fillStyle = "#ffffff";
        ctx.fillRect(0, 0, canvas.width, canvas.height);
        ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
        canvas.toBlob(
          (blob) => {
            URL.revokeObjectURL(url);
            if (!blob) {
              resolve(file);
              return;
            }
            resolve(
              new File([blob], file.name.replace(/\.[^.]+$/, "") + ".jpg", { type: "image/jpeg" }),
            );
          },
          "image/jpeg",
          0.85,
        );
      } catch {
        URL.revokeObjectURL(url);
        resolve(file);
      }
    };
    img.onerror = () => {
      URL.revokeObjectURL(url);
      resolve(file);
    };
    img.src = url;
  });
}

export async function prepareUploadFile(file: File): Promise<File> {
  const type = file.type === "image/jpg" ? "image/jpeg" : file.type;
  const isHeic =
    type === "image/heic" || type === "image/heif" || /\.hei[cf]$/i.test(file.name);
  try {
    if (isHeic) return await downscale(await convertHeic(file));
    if (type.startsWith("image/")) return await downscale(file);
  } catch {
    return file;
  }
  return file;
}
