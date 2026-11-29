/* Lokaler Testserver: liefert die Seite aus und beantwortet /api/fenster
   wie Vercel. Start: npm run dev  →  http://localhost:3000
   Daten landen in .lokal-daten.json (nicht im Git). */

import http from "node:http";
import { readFile } from "node:fs/promises";
import { extname, join, normalize } from "node:path";
import { fileURLToPath } from "node:url";
import handler from "../api/fenster.js";

const WURZEL = fileURLToPath(new URL("..", import.meta.url));
const PORT = Number(process.env.PORT) || 3000;
const TYPEN = {
  ".html": "text/html; charset=utf-8", ".css": "text/css; charset=utf-8",
  ".js": "text/javascript; charset=utf-8", ".svg": "image/svg+xml",
  ".png": "image/png", ".jpg": "image/jpeg", ".ico": "image/x-icon"
};

http.createServer(async (req, res) => {
  const pfad = new URL(req.url, "http://x").pathname;
  if (pfad === "/api/fenster") return handler(req, res);
  try {
    const datei = normalize(join(WURZEL, pfad === "/" ? "index.html" : decodeURIComponent(pfad)));
    if (!datei.startsWith(WURZEL) || /[\\/](api|scripts)[\\/]|[\\/]\./.test(datei.slice(WURZEL.length - 1))) throw 0;
    const inhalt = await readFile(datei);
    res.writeHead(200, { "Content-Type": TYPEN[extname(datei)] || "application/octet-stream", "Cache-Control": "no-store" });
    res.end(inhalt);
  } catch {
    res.writeHead(404, { "Content-Type": "text/plain; charset=utf-8" });
    res.end("Nicht gefunden");
  }
}).listen(PORT, "127.0.0.1", () => console.log("Adventskalender läuft auf http://localhost:" + PORT));
