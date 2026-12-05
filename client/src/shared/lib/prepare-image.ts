import type { Text } from "@/shared/i18n/lang";

/** What the server takes as it is (server/src/lib/uploads.ts) and how big a file may be (routes/cabinet.ts). */
const SERVER_TYPES = new Set(["image/jpeg", "image/png", "image/webp"]);
const AS_IS_TYPES = new Set(["image/svg+xml", "image/gif", "application/pdf"]);
export const UPLOAD_MAX_BYTES = 5 * 1024 * 1024;
export const LOGO_MAX_BYTES = 2 * 1024 * 1024;
/** A photo that has to be re-encoded anyway is not kept larger than this on its long side. */
const MAX_SIDE = 2560;
/** Phones and Windows often give HEIC and some others no MIME type, so the name is checked too. */
const IMAGE_NAME = /\.(jpe?g|png|webp|gif|svg|heic|heif|avif|bmp|tiff?|jfif)$/i;

export type UploadProblemKind = "format" | "size" | "broken";

/** A file that could not be uploaded, with the reason the person can act on. */
export class UploadProblem extends Error {
  constructor(public kind: UploadProblemKind, public fileName: string) {
    super(`${kind}: ${fileName}`);
  }
}

export function looksLikeImage(file: File) {
  return file.type.startsWith("image/") || IMAGE_NAME.test(file.name);
}

function loadImage(file: File) {
  return new Promise<HTMLImageElement>((resolve, reject) => {
    const url = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      URL.revokeObjectURL(url);
      if (img.naturalWidth && img.naturalHeight) resolve(img);
      else reject(new Error("empty image"));
    };
    img.onerror = () => {
      URL.revokeObjectURL(url);
      reject(new Error("cannot decode"));
    };
    img.src = url;
  });
}

function toBlob(canvas: HTMLCanvasElement, type: string, quality: number) {
  return new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, type, quality));
}

/** Draws the picture at most `side` px long and encodes it as WebP (JPEG on white where WebP cannot be written). */
async function encode(img: HTMLImageElement, side: number, quality: number) {
  const scale = Math.min(1, side / Math.max(img.naturalWidth, img.naturalHeight));
  const canvas = document.createElement("canvas");
  canvas.width = Math.max(1, Math.round(img.naturalWidth * scale));
  canvas.height = Math.max(1, Math.round(img.naturalHeight * scale));
  const ctx = canvas.getContext("2d");
  if (!ctx) return null;
  ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
  const webp = await toBlob(canvas, "image/webp", quality);
  if (webp && webp.type === "image/webp") return webp;
  ctx.globalCompositeOperation = "destination-over";
  ctx.fillStyle = "#ffffff";
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  return toBlob(canvas, "image/jpeg", quality);
}

/**
 * Makes a picture uploadable before it is sent: a file the server already takes is sent untouched; a photo that is
 * too heavy, or in a format the server does not take (HEIC, AVIF, BMP, TIFF…), is redrawn in the browser and sent as
 * WebP. Throws an UploadProblem when that is not possible (the browser cannot open the format).
 */
export async function prepareImage(file: File, maxBytes = UPLOAD_MAX_BYTES): Promise<File> {
  if (AS_IS_TYPES.has(file.type)) {
    if (file.size > maxBytes) throw new UploadProblem("size", file.name);
    return file;
  }
  if (!looksLikeImage(file)) throw new UploadProblem("format", file.name);
  const accepted = SERVER_TYPES.has(file.type);
  if (accepted && file.size <= maxBytes) return file;

  let img: HTMLImageElement;
  try {
    img = await loadImage(file);
  } catch {
    throw new UploadProblem(accepted ? "broken" : "format", file.name);
  }

  let side = Math.min(MAX_SIDE, Math.max(img.naturalWidth, img.naturalHeight));
  let quality = 0.85;
  for (let attempt = 0; attempt < 5; attempt += 1) {
    const blob = await encode(img, side, quality);
    if (!blob) break;
    if (blob.size <= maxBytes) {
      const ext = blob.type === "image/webp" ? "webp" : "jpg";
      const base = file.name.replace(/\.[^.]+$/, "") || "photo";
      return new File([blob], `${base}.${ext}`, { type: blob.type, lastModified: Date.now() });
    }
    side = Math.round(side * 0.8);
    quality = Math.max(0.7, quality - 0.05);
  }
  throw new UploadProblem("size", file.name);
}

const REASONS: Record<UploadProblemKind, Text> = {
  format: {
    uz: "bu formatdagi rasmni ochib boʻlmadi. JPG, PNG yoki WEBP yuklang",
    ru: "фото в этом формате не открывается. Загрузите JPG, PNG или WEBP",
    en: "this format cannot be opened. Upload JPG, PNG or WEBP",
  },
  size: {
    uz: "fayl juda katta (5 MB gacha, logo 2 MB gacha)",
    ru: "файл слишком большой (до 5 МБ, логотип до 2 МБ)",
    en: "the file is too large (up to 5 MB, a logo up to 2 MB)",
  },
  broken: {
    uz: "rasm buzilgan yoki ochilmaydi",
    ru: "файл повреждён или не открывается",
    en: "the file is damaged or will not open",
  },
};

/** The message for failed uploads ("IMG_1.heic, IMG_2.heic: …"), or null when the error was not about the file. */
export function uploadProblemText(errors: unknown[], t: (text: Text) => string): string | null {
  const groups = new Map<UploadProblemKind, string[]>();
  for (const error of errors) {
    if (!(error instanceof UploadProblem)) continue;
    groups.set(error.kind, [...(groups.get(error.kind) || []), error.fileName]);
  }
  if (!groups.size) return null;
  return Array.from(groups, ([kind, names]) => {
    const shown = names.slice(0, 3).join(", ") + (names.length > 3 ? ` +${names.length - 3}` : "");
    return `${shown}: ${t(REASONS[kind])}.`;
  }).join(" ");
}
