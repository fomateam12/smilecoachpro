import { engine, read } from "./vision.mjs";
import { frame, loadImage } from "./photo.mjs";
import { compare, stableShutter } from "./coach.mjs";

export function runCamera({
  app,
  t,
  ref,
  button,
  icon,
  single,
  privacy,
  notify,
  onShot,
  onStop,
}) {
  app.innerHTML = `<div class="layout live">
 <figure class="viewfinder">
 <video autoplay muted playsinline></video>
 <img class="ghost" src="${ref}" alt="">
 <div id="grid" hidden></div><div class="badge">${icon("studio", 16)}${t.live}</div>
 ${single("studio", t.stop, "close", "glass top-right")}
 <strong id="timer-value"></strong>
 <div id="cue" role="status">${t.start}</div></figure>
 <div class="panel">
 ${label()}
 <div class="score"><b id="score">—</b>${t.compare}</div>
 <p class="hint">${t.matchHint}</p>
 <label class="opacity"><span>${t.opacity} <output for="alpha">25%</output></span><input id="alpha" type="range" min="0" max="100" value="25"></label>
 <div class="checks"><label><input type="checkbox" id="burst">${t.burst}</label><label><input type="checkbox" id="lines">${t.grid}</label><label><input type="checkbox" id="timer">${t.timer}</label><label><input type="checkbox" id="auto" disabled>${t.auto}</label></div>
 <p class="hint" id="explain">${t.autoHint}</p>
 <div class="actions">${button("shutter", t.shutter, "studio", "primary", "disabled")}${button("studio", t.stop, "close", "outline")}</div>
 ${privacy()}
 </div></div>`;
  function label() {
    return `<div class="eyebrow">${icon("profile")}${t.coach}</div>`;
  }
  const find = (sel) => app.querySelector(sel);
  const video = find("video"),
    cue = find("#cue"),
    auto = find("#auto"),
    timer = find("#timer"),
    counter = find("#timer-value"),
    shutter = find('[data-action="shutter"]'),
    score = find("#score");
  const canvas = document.createElement("canvas");
  const ratio = () => video.clientWidth / video.clientHeight;
  const stable = stableShutter();
  const burst = find("#burst");
  function explain() {
    find("#explain").textContent = burst.checked
      ? t.burstHint + (auto.checked ? " " + t.autoHint : "")
      : t.autoHint;
  }
  burst.onchange = explain;
  let stream,
    closed = false,
    poll,
    countdown,
    model,
    target,
    ready = false,
    shooting = false,
    nextShot;
  function cleanup() {
    closed = true;
    clearTimeout(poll);
    clearInterval(countdown);
    clearTimeout(nextShot);
    stream?.getTracks().forEach((track) => track.stop());
    video.srcObject = null;
  }
  function capture() {
    if (closed || !ready || shooting) return;
    shooting = true;
    const n = burst.checked ? 3 : 1;
    const images = [];
    const controls = [shutter, burst, auto, timer];
    const disabled = controls.map((el) => el.disabled);
    controls.forEach((el) => (el.disabled = true));
    function take() {
      if (closed) return;
      try {
        images.push(
          frame(video, ratio(), 1600, true).toDataURL("image/jpeg", 0.95),
        );
        if (images.length === n) {
          onShot(images);
          return;
        }
        counter.textContent = images.length + " / " + n;
        nextShot = setTimeout(take, 700);
      } catch {
        shooting = false;
        counter.textContent = "";
        controls.forEach((el, i) => (el.disabled = disabled[i]));
        notify(t.noShot);
      }
    }
    take();
  }
  function cancelTimer() {
    clearInterval(countdown);
    countdown = null;
    counter.textContent = "";
    shutter.textContent = t.shutter;
  }
  shutter.onclick = () => {
    if (countdown) return cancelTimer();
    if (!timer.checked) return capture();
    let n = 3;
    counter.textContent = n;
    shutter.textContent = t.cancel;
    countdown = setInterval(() => {
      n--;
      if (n) {
        counter.textContent = n;
        return;
      }
      cancelTimer();
      capture();
    }, 1000);
  };
  timer.onchange = () => {
    auto.checked = false;
    explain();
    stable(0, null);
    if (countdown) cancelTimer();
  };
  auto.onchange = () => {
    timer.checked = false;
    explain();
    stable(0, null);
    if (countdown) cancelTimer();
  };
  find("#lines").onchange = (e) => (find("#grid").hidden = !e.target.checked);
  find("#alpha").oninput = (e) => {
    find(".ghost").style.opacity = e.target.value / 100;
    find("output").textContent = e.target.value + "%";
  };
  function say(text) {
    if (cue.textContent !== text) cue.textContent = text;
  }
  function unavailable(message) {
    auto.checked = false;
    auto.disabled = true;
    score.textContent = "—";
    say(message);
  }
  function scan() {
    if (closed) return;
    try {
      if (video.readyState >= 2 && video.clientHeight > 0) {
        const actual = read(model, frame(video, ratio(), 480, true, canvas));
        const result = compare(actual, target);
        score.textContent = result ? result.score + "%" : "—";
        say(t[actual.error || result?.tip || "relax"]);
        if (
          !shooting &&
          auto.checked &&
          stable(performance.now(), result?.score)
        ) {
          auto.checked = false;
          capture();
          if (closed) return;
        }
      }
      poll = setTimeout(scan, 130);
    } catch {
      unavailable(t.unavailable);
    }
  }
  async function start() {
    try {
      stream = await navigator.mediaDevices.getUserMedia({
        video: {
          facingMode: "user",
          width: { ideal: 1280 },
          height: { ideal: 1280 },
        },
        audio: false,
      });
      if (closed) {
        cleanup();
        return;
      }
      video.srcObject = stream;
      stream.getVideoTracks()[0].onended = () => {
        if (!closed) onStop(t.paused);
      };
      await video.play();
      if (closed) return;
      ready = true;
      shutter.disabled = false;
      say(t.loading);
    } catch {
      if (!closed) onStop(t.noCam);
      return;
    }
    try {
      const [detector, image] = await Promise.all([engine(), loadImage(ref)]);
      if (closed) return;
      model = detector;
      target = read(model, image);
      if (target.error) {
        unavailable(t.invalidRef);
        return;
      }
      if (!shooting) auto.disabled = false;
      scan();
    } catch {
      if (!closed) unavailable(t.unavailable);
    }
  }
  start();
  return cleanup;
}
