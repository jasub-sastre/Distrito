import { upload, download, maxFileBytes } from "./library.mjs";
import { rpc } from "./distrito.mjs";
import { store } from "./storage.mjs";
import { fail } from "./office-store.mjs";
import { createOffice } from "./office-runtime.mjs";
import http from "node:http";
import { readFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import { join } from "node:path";
import * as happier from "./bridge.mjs";
const root = fileURLToPath(new URL(".", import.meta.url));
const dataDir = process.env.OFFICE_DATA || join(root, "data");
const { db, save } = store(dataDir);
const port = Number(process.env.OFFICE_PORT || 4371);
const { state, refresh, mutate, tick } = createOffice({ db, save }, happier);
setInterval(()=>void tick().catch(console.error),5000).unref();
const files = new Map([
  ["/", ["index.html", "text/html"]],
  ["/app.js", ["app.js", "text/javascript"]],
  ["/office.js", ["office.js", "text/javascript"]],
  ["/style.css", ["style.css", "text/css"]],
]);
const server = http.createServer(async (req, res) => {
  const json = (code, data) => {
    res.writeHead(code, {
      "Content-Type": "application/json; charset=utf-8",
      "Cache-Control": "no-store",
    });
    res.end(JSON.stringify(data));
  };
  try {
    const host = req.headers.host;
    if (
      !["127.0.0.1:" + port, "localhost:" + port].includes(host) ||
      (req.headers.origin && req.headers.origin !== "http://" + host)
    )
      return json(403, { error: "Origen no permitido." });
    const path = new URL(req.url, "http://" + host).pathname;
    if (req.method === "GET" && path === "/api/state")
      return json(200, state());
    if (req.method === "GET" && path.startsWith("/api/download/")) {
      const file = download(db, dataDir, path.slice("/api/download/".length));
      res.writeHead(200, {
        "Content-Type": "application/octet-stream",
        "Content-Disposition":
          "attachment; filename*=UTF-8''" +
          encodeURIComponent(file.name).replaceAll("'", "%27"),
        "Cache-Control": "no-store",
        "X-Content-Type-Options": "nosniff",
      });
      return res.end(file.bytes);
    }
    if (req.method === "POST" && path === "/api/upload") {
      if (req.headers["content-type"] !== "application/octet-stream")
        return json(415, { error: "Formato de carga inválido" });
      const query = new URL(req.url, "http://" + host).searchParams;
      const parts = [];
      let total = 0;
      for await (const part of req) {
        total += part.length;
        if (total > maxFileBytes)
          return json(413, { error: "Máximo 20 MB por archivo." });
        parts.push(part);
      }
      const id = upload(
        db,
        dataDir,
        query.get("name"),
        query.get("folder") || "",
        Buffer.concat(parts),
        save,
      );
      return json(201, { ok: true, id });
    }
    if (req.method === "GET" && files.has(path)) {
      const [file, mime] = files.get(path);
      const content = await readFile(join(root, file));
      res.writeHead(200, {
        "Content-Type": mime + "; charset=utf-8",
        "Cache-Control": "no-cache",
        "X-Content-Type-Options": "nosniff",
      });
      return res.end(content);
    }
    if (req.method === "POST" && path.startsWith("/api/")) {
      if (req.headers["content-type"]?.split(";")[0] !== "application/json")
        return json(415, { error: "Se requiere JSON." });
      const parts = [];
      let size = 0;
      for await (const chunk of req) {
        size += chunk.length;
        if (size > 131072) fail("Solicitud demasiado grande.");
        parts.push(chunk);
      }
      if (path.startsWith("/api/mcp/")) {
        const msg = JSON.parse(Buffer.concat(parts).toString());
        if (msg.id === undefined) {
          res.writeHead(202);
          res.end();
          return;
        }
        const result = rpc(db, path.slice("/api/mcp/".length), msg);
        save();
        return json(200, result);
      }
      const id = await mutate(
        path.slice(5),
        JSON.parse(Buffer.concat(parts).toString() || "{}"),
      );
      return json(200, { ok: true, id });
    }
    json(404, { error: "Ruta desconocida." });
  } catch (e) {
    json(400, { error: e.message });
  }
});
server.listen(port, "127.0.0.1", () => {
  console.log("Oficina Happier en http://127.0.0.1:" + port);
  void refresh().catch(console.error);
});
setInterval(() => void refresh().catch(console.error), 30000).unref();
