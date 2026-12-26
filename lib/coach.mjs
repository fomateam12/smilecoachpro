export const POSES = ["natural", "confident", "laugh", "gentle", "custom"];
export const FACE = ["oval", "round", "square", "heart", "long", "diamond"];
export const TARGET = 85;
const clamp = (n) => Math.min(1, Math.max(0, n));
const distance = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);

// Convert normalized landmarks to square units before comparing different aspect ratios.
export function landmarks(result, width, height) {
  if (!result?.faceLandmarks?.length) return { error: "noFace" };
  if (result.faceLandmarks.length !== 1) return { error: "manyFaces" };
  const face = result.faceLandmarks[0];
  const p = (i) => ({ x: face[i].x * width, y: face[i].y * height });
  const w = distance(p(234), p(454)),
    h = distance(p(10), p(152));
  if (!w || !h || w < width * 0.1) return { error: "closer" };
  const cats = result.faceBlendshapes?.[0]?.categories ?? [];
  const val = (k) => cats.find((c) => c.categoryName === k)?.score ?? 0;
  const roll =
    (Math.atan2(p(263).y - p(33).y, p(263).x - p(33).x) * 180) / Math.PI;
  const yaw = (distance(p(1), p(454)) - distance(p(1), p(234))) / w;
  const pitch = distance(p(152), p(1)) / h;
  const smile = (val("mouthSmileLeft") + val("mouthSmileRight")) / 2;
  const jaw = distance(p(172), p(397)) / w;
  const brow = distance(p(54), p(284)) / w;
  const shape = Math.abs(yaw) > 0.17 ? null : shapeHint(h / w, jaw, brow);
  return { smile, pitch, yaw, roll, shape };
}

// An editable pose suggestion, never an identity or attractiveness score.
export function shapeHint(ratio, jaw, brow) {
  if (ratio > 1.53) return "long";
  if (brow > 0.9 && jaw < 0.8) return "heart";
  if (jaw < 0.8 && brow < 0.84) return "diamond";
  if (ratio < 1.33) return jaw > 0.88 ? "square" : "round";
  return "oval";
}
export function compare(actual, target) {
  if (!actual || !target || actual.error || target.error) return null;
  const terms = [
    ["smile", 0.5, 40, "smileMore", "soften"],
    ["pitch", 0.12, 25, "chinUp", "chinDown"],
    ["yaw", 0.3, 20, "turnLeft", "turnRight"],
    ["roll", 25, 15, "tiltRight", "tiltLeft"],
  ];
  const scores = terms.map(([key, range, weight, negative, positive]) => {
    const delta = actual[key] - target[key];
    const loss = clamp(Math.abs(delta) / range) * weight;
    return {
      key,
      match: Math.round(100 * (1 - loss / weight)),
      loss,
      tip: delta < 0 ? negative : positive,
    };
  });
  const score = Math.round(100 - scores.reduce((s, t) => s + t.loss, 0));
  if (!Number.isFinite(score)) return null;
  const parts = Object.fromEntries(
    scores.map((item) => [item.key, item.match]),
  );
  const tips = scores
    .sort((a, b) => b.loss - a.loss)
    .filter((s) => s.loss > 3)
    .map((s) => s.tip);
  return {
    score,
    parts,
    tip: score >= TARGET ? "hold" : tips[0] || "relax",
    tips: tips.slice(0, 3),
  };
}
export function stableShutter() {
  let start = null,
    last = null;
  return (now, score) => {
    if (score < TARGET || score == null || !Number.isFinite(score)) {
      start = last = null;
      return false;
    }
    if (start === null || now - last > 550 || now < last) start = now;
    last = now;
    if (now - start >= 1200) {
      start = last = null;
      return true;
    }
    return false;
  };
}
export function dayKey(d = new Date()) {
  return [
    d.getFullYear(),
    String(d.getMonth() + 1).padStart(2, "0"),
    String(d.getDate()).padStart(2, "0"),
  ].join("-");
}
export function streak(history, now = new Date()) {
  const days = new Set(history.map((r) => r.date));
  const d = new Date(now);
  d.setHours(12, 0, 0, 0);
  if (!days.has(dayKey(d))) d.setDate(d.getDate() - 1);
  let count = 0;
  while (days.has(dayKey(d))) {
    count++;
    d.setDate(d.getDate() - 1);
  }
  return count;
}
export function cleanHistory(items) {
  if (!Array.isArray(items)) return [];
  return items
    .filter(
      (i) =>
        i &&
        POSES.includes(i.pose) &&
        typeof i.date === "string" &&
        /^\d{4}-\d\d-\d\d$/.test(i.date) &&
        dayKey(new Date(i.date + "T12:00:00")) === i.date &&
        Number.isInteger(i.score) &&
        i.score >= 0 &&
        i.score <= 100,
    )
    .slice(0, 120)
    .map(({ date, pose, score }) => ({ date, pose, score }));
}
export function crop(w, h, aspect, limit = 1600) {
  const sw = Math.min(w, h * aspect),
    sh = sw / aspect;
  const scale = Math.min(1, limit / Math.max(sw, sh));
  return [
    (w - sw) / 2,
    (h - sh) / 2,
    sw,
    sh,
    Math.round(sw * scale),
    Math.round(sh * scale),
  ];
}
export function nearestFrame(results) {
  let best = -1;
  for (const [i, result] of results.entries()) {
    if (
      result?.score != null &&
      (best === -1 || result.score > results[best].score)
    )
      best = i;
  }
  return best;
}
