// Inline the local Vite output into one offline HTML. Use a blob for the module worker.
import { readFileSync, writeFileSync } from "node:fs";
const read = (path) => readFileSync("dist" + path, "utf8");
const data = (path, mime) =>
  "data:" + mime + ";base64," + readFileSync("dist" + path).toString("base64");
let html = read("/index.html");
const js = html.match(/src="(\/assets\/index-[^"]+.js)"/)[1];
const css = html.match(/href="(\/assets\/index-[^"]+.css)"/)[1];
const styles = read(css).replace(
  /url\((\/assets\/[^)]+)\)/g,
  (_, path) =>
    "url(" + data(path, path.endsWith("2") ? "font/woff2" : "font/woff") + ")",
);
const code = read(js);
const worker = code.match(/\/assets\/worker-[\w-]+\.js/)[0];
const workerUrl =
  'URL.createObjectURL(new Blob([document.getElementById("workerCode").textContent],{type:"text/javascript"}))';
const main = code.replace(
  /new URL\([^)]*?\/assets\/worker-[^)]*\)/,
  () => workerUrl,
);
if (main === code) throw Error("No se encontró el worker");
const safe = (source) => source.replace(/<\/script/gi, "<\\/script");
html = html
  .replaceAll("/mark.svg", data("/mark.svg", "image/svg+xml"))
  .replace(
    /<script src="\/codemirror.min.js"><\/script>/,
    () => "<script>" + safe(read("/codemirror.min.js")) + "</script>",
  )
  .replace(
    /<link rel="stylesheet" crossorigin [^>]+>/,
    () => "<style>" + styles + "</style>",
  )
  .replace(
    /<script type="module" crossorigin [^>]+><\/script>/,
    () =>
      '<script id="workerCode" type="text/plain">' +
      safe(read(worker)) +
      '</script><script type="module">' +
      safe(main) +
      "</script>",
  );
writeFileSync("dist/Codemageddon-Autobattler.html", html);
// Same offline build with the race workspace selected at startup.
writeFileSync(
  "dist/Codemageddon-Carreras.html",
  html.replace('<body data-start="sumo">', '<body data-start="race">'),
);
