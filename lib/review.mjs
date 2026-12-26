import { TARGET, compare, nearestFrame } from "./coach.mjs";
import { engine, read } from "./vision.mjs";
import { loadImage } from "./photo.mjs";

export function showReview({
  app,
  session,
  t,
  photo,
  pose,
  active,
  save,
  button,
  label,
  icon,
}) {
  const { demo, images, logged } = session;
  const many = images.length > 1;
  const ref = photo(pose);
  const title = t.poses[pose][0];
  const find = (sel) => app.querySelector(sel);
  const name = (i) =>
    demo
      ? t.poses[(pose + i + 1) % 4][0]
      : many
        ? t.frame + " " + (i + 1)
        : t.still;
  app.innerHTML = `<section class="review layout">
 <div class="photos">
 <div class="comparison">
 <figure><img src="${ref}" alt="${title}"><figcaption>${t.ref}</figcaption></figure>
 <figure><img id="current" alt=""><figcaption id="caption"></figcaption></figure>
 </div>
 <div id="frames"></div></div>
 <div class="panel">
 ${label(demo ? t.sampleLabel : many ? t.burst : t.review, "frame")}
 <h1>${title}</h1>
 <div id="outcome" aria-live="polite"></div>
 <p class="hint">${demo ? t.sampleHint : t.photoHint}</p>
 <div class="actions">${demo ? button("camera", t.camera, "studio", "primary") + button("upload", t.upload, "image", "outline") : button("download", t.savePhoto, "down", "primary") + button("log", t.log, "check", "outline", "disabled")}</div>
 <div class="below">${button("studio", t.returnStudio, "prev", "text")}${!demo ? button("upload", t.other, "image", "text") : ""}</div>
 </div></section>`;
  const log = find('[data-action="log"]');
  const output = find("#outcome");
  let results = null,
    best = -1;
  const errors = [];
  function display(index) {
    session.index = index;
    const match = results?.[index];
    const current = find("#current");
    current.src = images[index];
    current.alt = name(index);
    find("#caption").textContent = name(index);
    if (many) {
      const frames = find("#frames");
      if (!frames.childElementCount) {
        images.forEach((src, i) => {
          const thumb = document.createElement("button");
          thumb.innerHTML = `<img src="${src}" alt=""><span></span>`;
          thumb.onclick = () => {
            session.picked = true;
            display(i);
          };
          frames.append(thumb);
        });
      }
      Array.from(frames.children).forEach((el, i) => {
        const value = results?.[i] ? results[i].score + "%" : "—";
        el.setAttribute("aria-pressed", String(index === i));
        el.setAttribute(
          "aria-label",
          [name(i), value, i === best ? t.closest : ""].join(" "),
        );
        el.classList.toggle("winner", i === best);
        el.lastElementChild.innerHTML = `${i === best ? icon("profile", 15) : ""}${value}`;
      });
    }
    if (log) {
      log.disabled = !match || logged.has(index);
      log.innerHTML = icon("check") + (logged.has(index) ? t.logged : t.log);
      log.onclick = () => {
        if (!active() || !match || logged.has(index)) return;
        if (save(match.score)) {
          logged.add(index);
          log.disabled = true;
          log.textContent = t.logged;
        }
      };
    }
    if (!results) {
      output.innerHTML = `<p class="notice">${t.loading}</p>`;
      return;
    }
    if (!match) {
      const error = errors[index] || "badPhoto";
      output.innerHTML = `<p class="notice">${t[error]}</p>${error === "unavailable" ? button("retry", t.retry, "redo", "text") : error === "invalidRef" ? button("reference", t.change, "image", "text") : ""}`;
      return;
    }
    const { score, tips, parts } = match;
    const suggestions =
      score >= TARGET ? ["great", ...tips.slice(0, 1)] : tips.slice(0, 2);
    output.innerHTML = `<div class="score"><b>${score}%</b> ${many && index === best ? t.closest : t.compare}</div>
 <meter min="0" max="100" value="${score}" aria-label="${t.compare}"></meter>
 <p class="hint">${t.matchHint}</p>
 <div class="tips">${suggestions.map((k) => `<p>${icon(k === "great" ? "check" : "smile")}${t[k]}</p>`).join("")}</div>
 <details><summary>${t.breakdown}</summary>
 <div class="breakdown">${Object.entries(parts)
   .map(
     ([key, value]) =>
       `<div><span>${t.parts[key]}</span><b>${value}%</b></div>`,
   )
   .join("")}</div>
 <p class="hint">${t.weights}</p></details>`;
  }
  display(session.index);
  async function analyze() {
    const matches = [];
    try {
      const [model, targetImage] = await Promise.all([
        engine(),
        loadImage(ref),
      ]);
      if (!active()) return;
      const target = read(model, targetImage);
      for (const [i, src] of images.entries()) {
        if (target.error) {
          errors[i] = "invalidRef";
          matches.push(null);
          continue;
        }
        try {
          const img = await loadImage(src);
          if (!active()) return;
          const actual = read(model, img);
          errors[i] = actual.error;
          matches.push(compare(actual, target));
        } catch {
          errors[i] = "unavailable";
          matches.push(null);
        }
      }
    } catch {
      for (let i = 0; i < images.length; i++) errors[i] = "unavailable";
    }
    if (!active()) return;
    results = matches;
    best = nearestFrame(results);
    display(!session.picked && best !== -1 ? best : session.index);
  }
  analyze();
}
