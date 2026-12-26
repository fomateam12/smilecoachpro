import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync, existsSync } from "node:fs";
import {
  compare,
  crop,
  FACE,
  POSES,
  shapeHint,
  landmarks,
  stableShutter,
  dayKey,
  streak,
  cleanHistory,
  nearestFrame,
} from "../lib/coach.mjs";
import en from "../lang/en.mjs";
import tr from "../lang/tr.mjs";
const neutral = { smile: 0.45, pitch: 0.33, yaw: 0, roll: 0 };
test("Match loss and coaching direction agree with the four displayed weights", () => {
  const base = compare(neutral, neutral);
  assert.equal(base.score, 100);
  assert.deepEqual(base.parts, { smile: 100, pitch: 100, yaw: 100, roll: 100 });
  for (const [key, d, weight, lo, hi] of [
    ["smile", 0.5, 40, "smileMore", "soften"],
    ["pitch", 0.12, 25, "chinUp", "chinDown"],
    ["yaw", 0.3, 20, "turnLeft", "turnRight"],
    ["roll", 25, 15, "tiltRight", "tiltLeft"],
  ]) {
    for (const factor of [-1, 1]) {
      const match = compare(
        { ...neutral, [key]: neutral[key] + d * factor },
        neutral,
      );
      assert.equal(match.score, 100 - weight);
      assert.equal(match.parts[key], 0);
      assert.equal(match.tips[0], factor < 0 ? lo : hi);
    }
  }
  assert.equal(compare({ ...neutral, smile: 0.2 }, neutral).score, 80);
  assert.equal(compare({ ...neutral, pitch: NaN }, neutral), null);
  assert.equal(compare(neutral, { error: "noFace" }), null);
});
test("Nearest shot skips failed images, accepts zero and breaks ties in selection order", () => {
  assert.equal(nearestFrame([null, { score: 84 }, { score: 84 }]), 1);
  assert.equal(nearestFrame([null, { score: 0 }, null]), 1);
  assert.equal(nearestFrame([null, null]), -1);
  assert.equal(nearestFrame([{ score: 74 }, { score: 91 }, { score: 89 }]), 1);
});
test("Hold requires a continuous 1.2 seconds at or above 85 and resets after firing", () => {
  const trigger = stableShutter();
  assert.deepEqual(
    [0, 300, 600, 900, 1199, 1200, 1300].map((n) => trigger(n, 85)),
    [false, false, false, false, false, true, false],
  );
  for (const [now, score] of [
    [1500, 92],
    [1800, 84],
    [2000, 99],
    [2400, 97],
    [2750, null],
    [2900, 100],
    [3499, 100],
    [3800, 90],
    [4200, 99],
  ])
    assert.equal(trigger(now, score), false);
});
test("Wrong face count and tiny faces never produce a score", () => {
  assert.equal(landmarks({}, 200, 200).error, "noFace");
  assert.equal(
    landmarks({ faceLandmarks: [[], []] }, 200, 200).error,
    "manyFaces",
  );
  const f = Array.from({ length: 478 }, () => ({ x: 0.5, y: 0.5 }));
  assert.equal(landmarks({ faceLandmarks: [f] }, 200, 200).error, "closer");
});
test("Face angles compensate for input aspect ratio", () => {
  function estimate(width, height) {
    const f = Array.from({ length: 478 }, () => ({ x: 0.5, y: 0.5 }));
    for (const [i, x, y] of [
      [234, 120, 200],
      [454, 280, 200],
      [10, 200, 100],
      [152, 200, 320],
      [1, 200, 240],
      [33, 145, 180],
      [263, 255, 190],
    ]) {
      f[i] = { x: x / width, y: y / height };
    }
    return landmarks({ faceLandmarks: [f] }, width, height);
  }
  const a = estimate(400, 400),
    b = estimate(800, 400);
  for (const k of ["roll", "yaw", "pitch"]) assert.equal(a[k], b[k]);
  assert.ok(a.roll > 0);
});
test("Editable shape estimates cover six choices", () => {
  assert.deepEqual(
    [
      [1.4, 0.85, 0.85],
      [1.3, 0.84, 0.87],
      [1.3, 0.91, 0.9],
      [1.4, 0.75, 0.95],
      [1.6, 0.9, 0.9],
      [1.42, 0.72, 0.77],
    ].map((args) => shapeHint(...args)),
    FACE,
  );
});
test("Camera capture uses the visible center crop with no upscaling", () => {
  assert.deepEqual(crop(1920, 1080, 1), [420, 0, 1080, 1080, 1080, 1080]);
  assert.deepEqual(crop(1080, 1920, 1), [0, 420, 1080, 1080, 1080, 1080]);
  assert.deepEqual(crop(4000, 3000, 4 / 3).slice(-2), [1600, 1200]);
});
test("Only valid date, pose, and integer score can enter the limited history", () => {
  const record = { date: "2026-12-25", pose: "laugh", score: 71 };
  const bad = [
    { ...record, date: "2026-02-31" },
    { ...record, pose: "unknown" },
    { ...record, score: 101 },
    { ...record, score: 3.5 },
    null,
  ];
  assert.deepEqual(
    cleanHistory([...bad, { ...record, photo: "data:", age: 21 }]),
    [record],
  );
  assert.equal(cleanHistory(Array(130).fill(record)).length, 120);
  assert.deepEqual(cleanHistory({}), []);
});
test("Local day streak de-duplicates sessions and crosses month boundaries", () => {
  const history = ["2026-11-30", "2026-11-30", "2026-11-29", "2026-11-27"].map(
    (date) => ({ date }),
  );
  const now = new Date(2026, 11, 1, 0, 1);
  assert.equal(dayKey(now), "2026-12-01");
  assert.equal(streak(history, now), 2);
  assert.equal(streak(history, new Date(2026, 11, 2)), 0);
  assert.equal(streak([{ date: dayKey(now) }, ...history], now), 3);
});
test("English is the default, translations and installed app names stay consistent", () => {
  const shape = (obj) =>
    typeof obj === "string"
      ? true
      : Array.isArray(obj)
        ? obj.map(shape)
        : Object.fromEntries(
            Object.entries(obj).map(([key, val]) => [key, shape(val)]),
          );
  assert.deepEqual(shape(en), shape(tr));
  assert.equal(en.poses.length, POSES.length);
  assert.equal(en.shapes.length, FACE.length);
  assert.match(readFileSync("index.html", "utf8"), /<html lang="en">/);
  const manifest = JSON.parse(readFileSync("manifest.webmanifest"));
  assert.equal(manifest.name, "SmileCoachPro");
  for (const icon of manifest.icons) assert.ok(existsSync("." + icon.src));
});
