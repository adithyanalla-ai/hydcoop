// Stands in for the public media project: only the three requests Public Launch Mode is allowed to make.
import { createServer } from "node:http";
import { readFileSync } from "node:fs";

const bytes = readFileSync("public/brand/emblem.png");
const photo = (n) => ({ id: `00000000-0000-0000-0000-00000000000${n}`, fileId: `10000000-0000-0000-0000-00000000000${n}`, alt: `Test photograph ${n}`, width: 800, height: 600, x: 50, y: 50 });
createServer((req, res) => {
  const url = new URL(req.url, "http://localhost");
  const json = (body) => res.writeHead(200, { "content-type": "application/json" }).end(JSON.stringify(body));
  if (url.pathname === "/rest/v1/rpc/home_media") return json({ mode: "photos", seconds: 3, mp4: "", webm: "", poster: "", photos: [photo(1), photo(2)] });
  if (url.pathname === "/rest/v1/files") return json([{ bucket: "public-content", path: "test.png", mime: "image/png" }]);
  if (url.pathname === "/storage/v1/object/public-content/test.png") return res.writeHead(200, { "content-type": "image/png" }).end(bytes);
  if (url.pathname === "/") return json({ ok: true });
  res.writeHead(404).end();
}).listen(3299);
