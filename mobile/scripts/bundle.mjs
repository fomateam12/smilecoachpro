import { build } from "esbuild";
import { cp, mkdir, readFile, writeFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import path from "node:path";
const mobile = fileURLToPath(new URL("../", import.meta.url));
const root = path.dirname(mobile);
const web = path.join(mobile, "www");
await mkdir(web, { recursive: true });
for (const name of [
  "styles.css",
  "assets",
  "icon-180.png",
  "icon-192.png",
  "icon-512.png",
]) {
  await cp(path.join(root, name), path.join(web, name), {
    recursive: true,
    filter: (source) => !source.endsWith("vision.mjs"),
  });
}
const html = (await readFile(path.join(root, "index.html"), "utf8"))
  .replace(/\s*<link rel="manifest".*?\/>/, "")
  .replace("./app.mjs", "./studio.js");
await writeFile(path.join(web, "index.html"), html);
await build({
  absWorkingDir: mobile,
  stdin: {
    contents: 'import "./scripts/bridge.mjs"; import "../app.mjs"',
    resolveDir: mobile,
    sourcefile: "mobile.mjs",
  },
  bundle: true,
  format: "esm",
  platform: "browser",
  target: ["ios16", "chrome100"],
  outfile: path.join(web, "studio.js"),
  legalComments: "eof",
  minify: false,
});
