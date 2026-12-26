import sharp from "sharp";
import { readFile, readdir } from "node:fs/promises";
const logo = await readFile("../assets/logo.svg", "utf8");
const base = logo.replace('rx="29"', 'rx="0"');
const ink = "#db3956";
const paper = "#fffbf7";
const square = (svg, w) =>
  sharp(Buffer.from(svg), { density: 1700 }).resize(w, w).png();
const ios = "ios/App/App/Assets.xcassets/";
const res = "android/app/src/main/res/";
await square(base, 1024)
  .flatten({ background: ink })
  .toFile(ios + "AppIcon.appiconset/AppIcon-512@2x.png");
const densities = { mdpi: 48, hdpi: 72, xhdpi: 96, xxhdpi: 144, xxxhdpi: 192 };
for (const [density, size] of Object.entries(densities)) {
  const dir = res + "mipmap-" + density + "/";
  const fg = logo
    .replace("0 0 100 100", "-30 -30 160 160")
    .replace(/<rect[^>]+>/, "");
  await square(fg, Math.round(size * 2.25)).toFile(
    dir + "ic_launcher_foreground.png",
  );
  await square(logo, size).toFile(dir + "ic_launcher.png");
  await square(logo.replace('rx="29"', 'rx="50"'), size).toFile(
    dir + "ic_launcher_round.png",
  );
}
async function launch(file) {
  const { width, height } = await sharp(file).metadata();
  const mark = await square(
    logo,
    Math.round(Math.min(width, height) * 0.185),
  ).toBuffer();
  await sharp({ create: { width, height, channels: 3, background: paper } })
    .composite([{ input: mark, gravity: "center" }])
    .png()
    .toFile(file);
}
for (const file of await readdir(ios + "Splash.imageset"))
  if (file.endsWith(".png")) await launch(ios + "Splash.imageset/" + file);
for (const dir of await readdir(res))
  if (dir.startsWith("drawable") && dir !== "drawable-v24")
    await launch(res + dir + "/splash.png");
