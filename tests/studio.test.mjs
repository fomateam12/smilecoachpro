import test, { mock } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { setImmediate as settle } from "node:timers/promises";
import { JSDOM } from "jsdom";
const { window } = new JSDOM(readFileSync("index.html", "utf8"), {
  url: "https://www.smilecoachpro.com/",
  pretendToBeVisual: true,
});
for (const field of [
  "window",
  "document",
  "location",
  "history",
  "localStorage",
  "navigator",
  "Image",
]) {
  Object.defineProperty(globalThis, field, {
    value: window[field],
    configurable: true,
  });
}
window.scrollTo = () => {};
window.HTMLDialogElement.prototype.showModal = function () {
  this.open = true;
};
window.HTMLDialogElement.prototype.close = function () {
  this.open = false;
};
window.HTMLImageElement.prototype.decode = async () => {};
window.HTMLMediaElement.prototype.play = async () => {};
window.HTMLCanvasElement.prototype.getContext = () => ({
  setTransform() {},
  drawImage() {},
  fillRect() {},
});
let index = 0;
window.HTMLCanvasElement.prototype.toDataURL = () =>
  "data:image/jpeg;base64," + ++index;
let offline = false;
mock.module("../lib/vision.mjs", {
  exports: {
    engine: async () => {
      if (offline) throw Error("offline");
      return {};
    },
    read: (_model, img) => ({
      pitch: 0,
      yaw: 0,
      roll: 0,
      shape: "square",
      smile: img.src?.includes("portrait-1")
        ? 0.4
        : img.src?.includes("portrait-3")
          ? 0.2
          : 0,
    }),
  },
});
const $ = (selector) => document.querySelector(selector);
const click = (action) => $(`[data-action="${action}"]`).click();
await import("../app.mjs");
test("Studio starts in English, supports all presets and rejects unsolicited camera access", () => {
  assert.equal(document.documentElement.lang, "en");
  assert.equal($("h1").textContent, "Natural smile");
  assert.equal($("video"), null);
  click("prev");
  assert.equal($("h1").textContent, "Gentle smile");
  click("next");
  assert.equal($("h1").textContent, "Natural smile");
  click("help");
  assert.equal($("dialog").open, true);
  click("close");
  click("language");
  assert.equal(document.documentElement.lang, "tr");
  click("language");
  assert.equal(document.documentElement.lang, "en");
});
test("For you changes pose and adds the selected shape advice", () => {
  click("profile");
  $('[data-key="mood"][data-index="2"]').click();
  $('[data-key="shape"][data-index="1"]').click();
  assert.match($("#recommend").textContent, /above eye level/);
  click("try");
  assert.equal($("h1").textContent, "A real laugh");
  $('[data-action="pose"][data-index="0"]').click();
});
test("Demo ranks three frames and never writes any progress or offers downloads", async () => {
  click("demo");
  await settle();
  assert.equal($("#current").getAttribute("src"), "./assets/portrait-2.webp");
  assert.equal($("#frames").children.length, 3);
  assert.equal($("meter").value, 100);
  assert.equal($('[data-action="log"]'), null);
  assert.equal($('[data-action="download"]'), null);
  $("#frames button").click();
  assert.equal($("meter").value, 68);
  assert.equal(localStorage.length, 0);
  click("studio");
});
test("Rejecting camera permission returns to the studio", async () => {
  navigator.mediaDevices = {
    getUserMedia: async () => {
      throw Error("unavailable");
    },
  };
  click("camera");
  await settle();
  assert.equal($("video"), null);
  assert.match($("#toast").textContent, /Could not open/);
});
test("Leaving while camera permission is pending disposes of the late stream", async () => {
  let resolve,
    stopped = 0;
  navigator.mediaDevices.getUserMedia = () =>
    new Promise((done) => (resolve = done));
  click("camera");
  click("profile");
  resolve({
    getTracks: () => [
      {
        stop() {
          stopped++;
        },
      },
    ],
  });
  await settle();
  assert.equal(stopped, 1);
  assert.ok($("#recommend"));
  click("studio");
});
let stopped = 0;
function camera() {
  const track = {
    stop() {
      stopped++;
    },
  };
  navigator.mediaDevices.getUserMedia = async (constraints) => {
    assert.equal(constraints.audio, false);
    return { getTracks: () => [track], getVideoTracks: () => [track] };
  };
  click("camera");
  const video = $("video");
  for (const key of [
    "videoWidth",
    "videoHeight",
    "clientWidth",
    "clientHeight",
  ])
    Object.defineProperty(video, key, { value: 480 });
}
test("Live mode starts manual, timer cancels, and backgrounding stops the camera", async () => {
  camera();
  await settle();
  assert.equal($("#auto").checked, false);
  assert.equal($("#burst").checked, false);
  $("#timer").click();
  click("shutter");
  assert.equal($("#timer-value").textContent, "3");
  click("shutter");
  assert.equal($("#timer-value").textContent, "");
  window.dispatchEvent(new window.Event("pagehide"));
  assert.equal(stopped, 1);
  assert.equal($("video"), null);
});
test("Three captures are selectable. Only an explicit save records data and scores can be cleared", async () => {
  camera();
  await settle();
  $("#burst").click();
  click("shutter");
  await new Promise((r) => setTimeout(r, 1500));
  assert.equal(stopped, 2);
  assert.equal($("#frames").children.length, 3);
  assert.equal(localStorage.length, 0);
  $("#frames").lastElementChild.click();
  assert.ok($("#current").src.endsWith("3"));
  click("log");
  click("log");
  const items = JSON.parse(localStorage.getItem("scp-practice-1"));
  assert.equal(items.length, 1);
  assert.deepEqual(Object.keys(items[0]).sort(), ["date", "pose", "score"]);
  click("progress");
  assert.equal($(".stats strong").textContent, "1");
  click("clear");
  click("close");
  assert.equal(localStorage.length, 1);
  click("clear");
  click("erase");
  assert.equal(localStorage.length, 0);
  click("studio");
});
test("Offline model failure still supports manual photos and retry", async () => {
  offline = true;
  camera();
  await settle();
  assert.equal($("#auto").disabled, true);
  click("shutter");
  await settle();
  assert.ok($('[data-action="download"]'));
  assert.equal($('[data-action="log"]').disabled, true);
  offline = false;
  click("retry");
  await settle();
  assert.equal($("meter").value, 100);
  click("studio");
});
test("A custom guide is removable, private and never stored between sessions", async () => {
  const input = $("#file");
  const setFiles = (files) =>
    Object.defineProperty(input, "files", { value: files, configurable: true });
  for (const key of ["naturalWidth", "naturalHeight"])
    Object.defineProperty(window.HTMLImageElement.prototype, key, {
      get: () => 600,
      configurable: true,
    });
  click("reference");
  const f = new Blob(["test"], { type: "image/jpeg" });
  setFiles([f]);
  await input.onchange();
  assert.equal($("h1").textContent, "Your own pose");
  assert.equal($('[data-action="share"]'), null);
  assert.equal(input.multiple, false);
  click("remove");
  assert.ok($('[data-action="reference"]'));
  click("upload");
  assert.ok(input.multiple);
  setFiles([f, f, f, f]);
  await input.onchange();
  assert.match($("#toast").textContent, /up to three/);
  setFiles([f, f]);
  await input.onchange();
  await settle();
  assert.equal($("#frames").children.length, 2);
  assert.equal(localStorage.length, 0);
  click("studio");
});
test("Shared URL contains only a pose and language even with an existing query", async () => {
  history.replaceState(null, "", "/?unrelated=ignored");
  let url;
  navigator.share = async (data) => {
    url = new URL(data.url);
  };
  click("share");
  await settle();
  assert.deepEqual([...url.searchParams.keys()], ["pose", "lang"]);
  assert.equal(url.searchParams.get("lang"), "en");
  window.close();
});
