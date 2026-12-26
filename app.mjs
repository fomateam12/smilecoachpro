import { showReview } from "./lib/review.mjs";
import tr from "./lang/tr.mjs";
import en from "./lang/en.mjs";
import { POSES, FACE, dayKey, streak, cleanHistory } from "./lib/coach.mjs";
import { localPhoto, loadImage } from "./lib/photo.mjs";
import { engine, read } from "./lib/vision.mjs";
import { icon } from "./lib/icons.mjs";
import { runCamera } from "./lib/camera.mjs";
const $ = (selector) => document.querySelector(selector);
const file = $("#file"),
  app = $("#app"),
  dialog = $("#dialog"),
  header = $("#header");
const native = window.smileCoachNative;
if (native) {
  for (const messages of [en, tr]) {
    messages.savePhoto = messages.saveNative;
    messages.helpItems[messages.helpItems.length - 1] = messages.nativeHelp;
  }
}
const params = new URLSearchParams(location.search);
const preset = POSES.slice(0, 4).indexOf(params.get("pose"));
const historyKey = "scp-practice-1";
let lang = params.get("lang") === "tr" ? "tr" : "en",
  t = lang === "en" ? en : tr;
let pose = Math.max(0, preset),
  page = "studio",
  custom = "",
  session = null;
let picker = "",
  pickId = 0,
  epoch = 0,
  stopCamera,
  toastTimeout,
  installPrompt;
const user = { mood: 0, shape: -1, age: -1, gender: -1, zodiac: -1 };
const today = new Date();
const daily =
  ((Math.floor(
    Date.UTC(today.getFullYear(), today.getMonth(), today.getDate()) / 86400000,
  ) %
    4) +
    4) %
  4;
const photo = (i) => (i === 4 ? custom : `./assets/portrait-${i}.webp`);
const button = (action, label, symbol = "", style = "", attrs = "") =>
  `<button type="button" data-action="${action}" class="${style}" ${attrs}>${symbol ? icon(symbol) : ""}${label}</button>`;
const single = (action, label, symbol, style = "") =>
  button(
    action,
    "",
    symbol,
    "circle " + style,
    `aria-label="${label}" title="${label}"`,
  );
const label = (title, symbol = "profile") =>
  `<div class="eyebrow">${icon(symbol, 18)}${title}</div>`;
const privacy = () => `<p class="privacy">${icon("lock", 15)}${t.private}</p>`;
function notify(msg) {
  const toast = $("#toast");
  toast.hidden = false;
  toast.textContent = msg;
  clearTimeout(toastTimeout);
  toastTimeout = setTimeout(() => (toast.hidden = true), 5000);
}
function navbar() {
  document.documentElement.lang = lang;
  header.innerHTML = `<div class="bar">
 <button class="brand" data-action="studio" aria-label="SmileCoachPro"><img src="./assets/logo.svg" width="39" height="39" alt=""><span>SmileCoach<b>Pro</b></span></button>
 <nav>${["studio", "profile", "progress"].map((k) => button(k, t[k], k, "tab", (page === "camera" || page === "review" ? "studio" : page) === k ? 'aria-current="page"' : "")).join("")}</nav>
 <div class="tools">${button("language", lang.toUpperCase(), "world", "locale", `aria-label="${t.language}" title="${lang === "tr" ? "English" : "Türkçe"}"`)}${single("help", t.help, "help")}</div></div>`;
}
function selectPose(index) {
  if (index === 4 && !custom) return pick("reference");
  pose = index;
  show("studio");
}
function reference() {
  return `<figure class="viewfinder">
 <img class="main-photo ${pose === 4 ? "own" : ""}" src="${photo(pose)}" alt="${t.poses[pose][0]}" fetchpriority="high">
 <span class="badge">${icon("frame", 17)} ${t.ref}</span>
 ${pose < 4 ? single("share", t.share, "share", "glass top-right") : single("reference", t.change, "image", "glass top-right")}
 <div class="slider">${single("prev", t.prev, "prev", "glass")}<span>0${pose + 1} <i>/</i> 0${custom ? 5 : 4}</span>${single("next", t.next, "next", "glass")}</div>
 </figure>`;
}
function gallery() {
  const count = custom ? 5 : 4;
  return `<section class="gallery"><h2>${t.choose}</h2><div class="choices">
 ${t.poses
   .slice(0, count)
   .map(
     (p, i) =>
       `<button class="thumb" data-action="pose" data-index="${i}" aria-pressed="${pose === i}"><span><img alt="" src="${photo(i)}">${pose === i ? `<i>${icon("check", 14)}</i>` : ""}</span>${p[1]}</button>`,
   )
   .join("")}
 ${!custom ? `<button class="thumb plus" data-action="reference" aria-label="${t.mine}"><span>${icon("plus", 26)}</span>${t.custom}</button>` : ""}
 </div></section>`;
}
function studio() {
  const [title, , desc, a, b] = t.poses[pose];
  app.innerHTML = `<div class="studio layout">${reference()}
 <div class="panel">${label(preset === pose ? t.shared : t.practice)}
 <h1>${title}</h1><p class="intro">${desc}</p>
 <div class="tips"><p>${icon("angle")}${a}</p><p>${icon("smile")}${b}</p></div>
 ${gallery()}
 <div class="actions">${button("camera", t.camera, "studio", "primary")}${button("upload", t.upload, "image", "outline", `title="${t.compareMore}"`)}</div>
 <div class="below">${privacy()}${pose === 4 ? button("remove", t.remove, "close", "text") : button("demo", t.sample, "play", "text")}</div>
 </div></div>`;
}
function show(to) {
  epoch++;
  stopCamera?.();
  stopCamera = null;
  if (dialog.open) dialog.close();
  if (to !== "review") session = null;
  const switched = page !== to;
  page = to;
  navbar();
  if (to === "studio") studio();
  if (to === "profile") profile();
  if (to === "progress") progress();
  if (to === "camera") {
    stopCamera = runCamera({
      app,
      t,
      ref: photo(pose),
      button,
      icon,
      single,
      privacy,
      notify,
      onShot: (urls) => review(urls),
      onStop: (message) => {
        show("studio");
        if (message) notify(message);
      },
    });
  }
  if (to === "review") {
    const version = epoch;
    showReview({
      app,
      session,
      t,
      photo,
      pose,
      active: () => version === epoch,
      save: saveScore,
      button,
      label,
      icon,
    });
  }
  if (switched) window.scrollTo(0, 0);
}
function review(images, demo = false) {
  session = { images, demo, index: 0, picked: false, logged: new Set() };
  show("review");
}
function saveScore(score) {
  try {
    localStorage.setItem(
      historyKey,
      JSON.stringify(
        cleanHistory([
          { date: dayKey(), score, pose: POSES[pose] },
          ...entries(),
        ]),
      ),
    );
    return true;
  } catch {
    notify(t.noData);
    return false;
  }
}
function group(key, title, names) {
  return `<fieldset><legend>${title}</legend><div class="chips">${names.map((name, i) => button("choice", name, "", "chip", `data-key="${key}" data-index="${i}" aria-pressed="${user[key] === i}"`)).join("")}</div></fieldset>`;
}
function dropdown(key, values) {
  return `<label>${t[key]}<select data-pref="${key}"><option value="-1">${t.optional}</option>${values.map((v, i) => `<option value="${i}" ${user[key] === i ? "selected" : ""}>${v}</option>`).join("")}</select></label>`;
}
const suggested = () => [0, 1, 2, 3, 1][user.mood];
function recommendation() {
  const i = suggested();
  const tips = [
    user.mood === 4 ? t.mystery : t.poses[i][3],
    t.faceTips[user.shape],
    t.ageTips[user.age],
    t.genderTips[user.gender],
    t.signTips[user.zodiac],
  ].filter(Boolean);
  $("#recommend").innerHTML =
    `<img src="${photo(i)}" alt=""><div>${label(t.personal)}<h2>${t.poses[i][0]}</h2><ul>${tips.map((tip) => `<li>${tip}</li>`).join("")}</ul>${button("try", t.choosePose, "arrow", "primary")}</div>`;
}
function profile() {
  app.innerHTML = `<div class="subpage profile">
 <section><h1>${t.profileTitle}</h1><p class="intro">${t.profileIntro}</p>
 ${group("mood", t.mood, t.moods)}
 ${group("shape", t.shape, t.shapes)}
 <div class="photo-select">${button("estimate", t.estimate, "frame", "outline")}<span id="suggestion" role="status">${t.front}</span></div>
 <details><summary>${t.prefs} <small>${t.optional}</small></summary>
 <div class="prefs">${dropdown("age", ["13–17", "18–29", "30–49", "50+"])}${dropdown("gender", t.genders)}${dropdown("zodiac", t.signs)}</div><p class="hint">${t.signInfo}</p></details></section>
 <aside id="recommend"></aside></div>`;
  recommendation();
}
function entries() {
  try {
    return cleanHistory(JSON.parse(localStorage.getItem(historyKey)));
  } catch {
    return [];
  }
}
function progress() {
  const history = entries();
  const stats = [
    [t.count, history.length],
    [
      t.best,
      history.length ? Math.max(...history.map((s) => s.score)) + "%" : "—",
    ],
    [t.streak, streak(history)],
  ];
  app.innerHTML = `<div class="subpage progress">
 <h1>${t.statsTitle}</h1><p class="intro">${t.statsInfo}</p>
 <div class="stats">${stats.map(([k, v]) => `<div><strong>${v}</strong>${k}</div>`).join("")}</div>
 <button class="daily" data-action="daily"><img src="${photo(daily)}" alt=""><span>${label(t.today, "calendar")}<b>${t.poses[daily][0]}</b></span>${icon("arrow", 26)}</button>
 ${
   history.length
     ? `<div class="below"><h2>${t.recent}</h2>${button("clear", t.clear, "", "text")}</div><ol>${history
         .map((entry) => {
           const i = POSES.indexOf(entry.pose);
           return `<li>${i === 4 ? icon("frame", 40) : `<img alt="" src="${photo(i)}">`}<b>${t.poses[i][1]}</b><time>${new Date(entry.date + "T12:00:00").toLocaleDateString(lang, { day: "numeric", month: "short", year: "numeric" })}</time><strong>${entry.score}%</strong></li>`;
         })
         .join("")}</ol>`
     : `<p class="empty">${t.empty}</p>`
 }</div>`;
}
function modal(title, content) {
  dialog.innerHTML = `<div class="modal-head"><h2 id="dialog-title">${title}</h2>${single("close", t.close, "close")}</div>${content}`;
  dialog.showModal();
}
function help() {
  modal(
    t.how,
    `<ol>${t.helpItems.map(([a, b]) => `<li><b>${a}</b><p>${b}</p></li>`).join("")}</ol><div class="privacy-note"><b>${t.privacyTitle}</b><p>${t.privacyText}</p><p><a href="https://www.smilecoachpro.com/privacy.html" target="_blank" rel="noopener noreferrer">${t.fullPolicy}</a> · <a href="https://www.smilecoachpro.com/support.html" target="_blank" rel="noopener noreferrer">${t.supportPage}</a></p></div><div class="actions">${button("demo", t.demo, "play", "primary")}${installPrompt ? button("install", t.install, "down", "outline") : ""}</div>`,
  );
}
async function share() {
  if (pose === 4) return notify(t.referenceHelp);
  const url = new URL(
    "/",
    native ? "https://www.smilecoachpro.com/" : location.href,
  );
  url.searchParams.set("pose", POSES[pose]);
  url.searchParams.set("lang", lang);
  try {
    if (native) {
      await native.share({
        title: "SmileCoachPro",
        text: t.shareTitle,
        url: url.href,
      });
      return;
    }
    if (navigator.share) {
      await navigator.share({
        title: "SmileCoachPro",
        text: t.shareTitle,
        url: url.href,
      });
      return;
    }
    await navigator.clipboard.writeText(url.href);
    notify(t.copy);
  } catch (e) {
    if (e.name !== "AbortError") {
      modal(t.copied, '<input id="link" type="text" readonly>');
      $("#link").value = url.href;
      $("#link").select();
    }
  }
}
function pick(type) {
  pickId++;
  picker = type;
  file.multiple = type === "upload";
  file.value = "";
  file.click();
}
file.onchange = async () => {
  const files = Array.from(file.files || []);
  file.value = "";
  if (!files.length) return;
  if (files.length > (picker === "upload" ? 3 : 1))
    return notify(t.chooseFiles);
  const version = epoch,
    attempt = pickId,
    kind = picker,
    images = [];
  try {
    for (const f of files) {
      images.push(await localPhoto(f));
      if (version !== epoch || attempt !== pickId) return;
    }
  } catch {
    if (version === epoch && attempt === pickId) notify(t.badFile);
    return;
  }
  const src = images[0];
  if (kind === "reference") {
    custom = src;
    selectPose(4);
    return;
  }
  if (kind === "upload") {
    review(images);
    return;
  }
  const msg = $("#suggestion");
  msg.textContent = t.loading;
  try {
    const [model, img] = await Promise.all([engine(), loadImage(src)]);
    if (version !== epoch || attempt !== pickId) return;
    const guess = read(model, img);
    const index = FACE.indexOf(guess.shape);
    if (index === -1) {
      msg.textContent = t[guess.error] || t.badPhoto;
      return;
    }
    choose("shape", index);
    msg.textContent = t.guess;
  } catch {
    if (version === epoch && attempt === pickId)
      msg.textContent = t.unavailable;
  }
};
function choose(key, value) {
  user[key] = value;
  document
    .querySelectorAll(`[data-key="${key}"]`)
    .forEach((el) =>
      el.setAttribute(
        "aria-pressed",
        String(Number(el.dataset.index) === value),
      ),
    );
  recommendation();
}
app.onchange = (e) => {
  if (e.target.dataset.pref)
    choose(e.target.dataset.pref, Number(e.target.value));
};
document.addEventListener("click", (e) => {
  const el = e.target.closest("button[data-action]");
  if (!el || el.disabled) return;
  const { action, index, key } = el.dataset;
  switch (action) {
    case "studio":
    case "progress":
    case "profile":
    case "camera":
      return show(action);
    case "language": {
      lang = lang === "en" ? "tr" : "en";
      t = lang === "tr" ? tr : en;
      const url = new URL(location.href);
      url.searchParams.set("lang", lang);
      history.replaceState(null, "", url);
      return show(page === "camera" ? "studio" : page);
    }
    case "pose":
      return selectPose(Number(index));
    case "choice":
      return choose(
        key,
        key === "shape" && user.shape === Number(index) ? -1 : Number(index),
      );
    case "try":
      return selectPose(suggested());
    case "daily":
      return selectPose(daily);
    case "prev":
    case "next": {
      const n = custom ? 5 : 4;
      return selectPose((pose + (action === "prev" ? -1 : 1) + n) % n);
    }
    case "reference":
    case "upload":
    case "estimate":
      return pick(action);
    case "remove":
      custom = "";
      return selectPose(0);
    case "share":
      return share();
    case "help":
      if (page === "camera") show("studio");
      return help();
    case "close":
      return dialog.close();
    case "demo": {
      if (pose === 4) pose = 0;
      return review(
        [1, 2, 3].map((n) => photo((pose + n) % 4)),
        true,
      );
    }
    case "retry":
      return show("review");
    case "download": {
      if (!session || session.demo) return;
      if (native) {
        el.disabled = true;
        native
          .save(session.images[session.index])
          .then(() => notify(t.savedNative))
          .catch(() => notify(t.failedNative))
          .finally(() => {
            el.disabled = false;
          });
        return;
      }
      const link = document.createElement("a");
      link.href = session.images[session.index];
      link.download = "SmileCoachPro-" + dayKey() + ".jpg";
      link.click();
      return;
    }
    case "clear":
      return modal(
        t.confirm,
        `<div class="actions">${button("close", t.cancel, "", "outline")}${button("erase", t.clear, "", "primary")}</div>`,
      );
    case "erase":
      try {
        localStorage.removeItem(historyKey);
        show("progress");
      } catch {
        dialog.close();
        notify(t.noData);
      }
      return;
    case "install":
      if (installPrompt) {
        installPrompt.prompt();
        installPrompt = null;
        dialog.close();
      }
      return;
  }
});
window.addEventListener("beforeinstallprompt", (e) => {
  e.preventDefault();
  installPrompt = e;
});
window.addEventListener("pagehide", () => {
  if (page === "camera") show("studio");
});
document.addEventListener("visibilitychange", () => {
  if (document.hidden && page === "camera") {
    show("studio");
    notify(t.paused);
  }
});
show("studio");
if (!native && "serviceWorker" in navigator)
  navigator.serviceWorker.register("./sw.js").catch(() => {});
