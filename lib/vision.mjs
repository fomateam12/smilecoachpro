import { landmarks } from "./coach.mjs";
const model =
  "https://storage.googleapis.com/mediapipe-models/face_landmarker/face_landmarker/float16/1/face_landmarker.task";
const checksum =
  "64184e229b263107bc2b804c6625db1341ff2bb731874b0bcc2fe6544e0bc9ff";
let pending;
export const cacheName = "scp-landmarks-1";
async function modelBytes() {
  let cache;
  try {
    cache = await caches.open(cacheName);
  } catch {}
  let stored;
  try {
    stored = await cache?.match(model);
  } catch {}
  const response =
    stored ||
    (await fetch(model, {
      credentials: "omit",
      referrerPolicy: "no-referrer",
    }));
  if (!response.ok) throw new Error("Model unavailable");
  const bytes = await response.arrayBuffer();
  const hash = Array.from(
    new Uint8Array(await crypto.subtle.digest("SHA-256", bytes)),
    (n) => n.toString(16).padStart(2, "0"),
  ).join("");
  if (hash !== checksum) {
    await cache?.delete(model);
    throw new Error("Model download incomplete");
  }
  if (!stored && cache)
    try {
      await cache.put(model, new Response(bytes));
    } catch {}
  return new Uint8Array(bytes);
}
async function load() {
  const [{ FilesetResolver, FaceLandmarker }, modelAssetBuffer] =
    await Promise.all([import("../assets/vision/vision.mjs"), modelBytes()]);
  const tasks = await FilesetResolver.forVisionTasks(
    new URL("../assets/vision", import.meta.url).href,
  );
  return FaceLandmarker.createFromOptions(tasks, {
    baseOptions: { modelAssetBuffer, delegate: "CPU" },
    runningMode: "IMAGE",
    numFaces: 2,
    outputFaceBlendshapes: true,
    minFaceDetectionConfidence: 0.5,
    minFacePresenceConfidence: 0.5,
  });
}
export async function engine() {
  if (!pending)
    pending = load().catch((e) => {
      pending = null;
      throw e;
    });
  return pending;
}
export function read(model, source) {
  const w = source.naturalWidth || source.width,
    h = source.naturalHeight || source.height;
  return landmarks(model.detect(source), w, h);
}
