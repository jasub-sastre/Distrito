import { mkdirSync, readFileSync, writeFileSync, renameSync } from "node:fs";
import { join } from "node:path";
export function store(dir) {
  mkdirSync(dir, { recursive: true });
  const file = join(dir, "office.json");
  let db;
  try {
    db = JSON.parse(readFileSync(file, "utf8"));
  } catch (e) {
    if (e.code !== "ENOENT") throw e;
    db = { agents: [], tasks: [], docs: [], notes: [], events: [], seen: [] };
  }
  db.folders ??= [];
  for (const task of db.tasks)
    if (task.status === "enviando") task.status = "revisar";
  function save() {
    writeFileSync(file + ".tmp", JSON.stringify(db, null, 2), { flush: true });
    renameSync(file + ".tmp", file);
  }
  save();
  return { db, save };
}
