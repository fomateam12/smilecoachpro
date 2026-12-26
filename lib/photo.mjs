import { crop } from "./coach.mjs";
export async function loadImage(url) {
  const img = new Image();
  img.src = url;
  await img.decode();
  return img;
}
export function frame(
  source,
  aspect,
  limit = 1600,
  mirror = false,
  canvas = document.createElement("canvas"),
) {
  const w = source.videoWidth || source.naturalWidth,
    h = source.videoHeight || source.naturalHeight;
  if (!w || !h) throw new Error("Empty image");
  const [x, y, sw, sh, dw, dh] = crop(w, h, aspect || w / h, limit);
  if (!dw || !dh) throw new Error("Invalid proportions");
  if (canvas.width !== dw) canvas.width = dw;
  if (canvas.height !== dh) canvas.height = dh;
  const ctx = canvas.getContext("2d", { alpha: false });
  ctx.setTransform(mirror ? -1 : 1, 0, 0, 1, mirror ? dw : 0, 0);
  ctx.fillStyle = "#fff";
  ctx.fillRect(0, 0, dw, dh);
  ctx.drawImage(source, x, y, sw, sh, 0, 0, dw, dh);
  return canvas;
}
export async function localPhoto(file) {
  if (
    file.size >= 24 * 1024 ** 2 ||
    !/^image\/(png|jpe?g|webp|heic|heif)$/i.test(file.type)
  )
    throw new Error("Unsupported photo");
  const url = URL.createObjectURL(file);
  try {
    const photo = await loadImage(url);
    if (photo.naturalWidth * photo.naturalHeight > 65000000)
      throw new Error("Photo too large");
    return frame(photo).toDataURL("image/jpeg", 0.94);
  } finally {
    URL.revokeObjectURL(url);
  }
}
