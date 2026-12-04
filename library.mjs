import { randomUUID } from "node:crypto";
import { mkdirSync, writeFileSync, readFileSync, unlinkSync } from "node:fs";
import { join } from "node:path";

export const maxFileBytes = 20 * 1024 * 1024;
function label(value) {
  if (typeof value !== "string" || !value.trim() || value.length > 220)
    throw Error("Usa un nombre de hasta 220 caracteres.");
  return value.trim();
}
function folder(db, id) {
  const item = db.folders.find((f) => f.id === id);
  if (!item) throw Error("Carpeta desconocida.");
  return item;
}
export function folderPath(db, id) {
  const path = [],
    visited = new Set();
  while (id) {
    if (visited.has(id))
      throw Error("Una carpeta no puede contenerse a sí misma.");
    visited.add(id);
    const f = folder(db, id);
    path.unshift(f.title);
    id = f.parentId;
  }
  return path.join(" / ");
}
export function saveFolder(db, b) {
  const old = b.id ? folder(db, b.id) : null;
  const item = {
    id: old?.id || randomUUID(),
    title: label(b.title),
    parentId: b.parentId || "",
  };
  if (
    db.folders.some(
      (f) =>
        f.id !== item.id &&
        f.parentId === item.parentId &&
        f.title.toLowerCase() === item.title.toLowerCase(),
    )
  )
    throw Error("Ya existe esa carpeta aquí.");
  const folders = db.folders.filter((f) => f.id !== item.id).concat(item);
  folderPath({ folders }, item.id);
  db.folders = folders;
  return item.id;
}
export function saveDocument(db, b) {
  const old = db.docs.find((d) => d.id === b.id);
  if (b.id && !old) throw Error("Documento desconocido.");
  const folderId = b.folderId ?? old?.folderId ?? "";
  folderPath(db, folderId);
  if (typeof b.body !== "string" || b.body.length > 24000)
    throw Error("El texto admite hasta 24.000 caracteres.");
  const doc = {
    ...old,
    id: old?.id || randomUUID(),
    title: label(b.title),
    folderId,
    body: b.body,
  };
  if (old) Object.assign(old, doc);
  else db.docs.push(doc);
  return doc.id;
}
export function upload(db, dir, name, folderId, bytes, save) {
  name = label(name);
  folderPath(db, folderId);
  if (bytes.length > maxFileBytes) throw Error("Máximo 20 MB por archivo.");
  let body = "";
  if (
    /\.(txt|md|csv|json|yaml|yml|log|tsv|xml|js|ts|py|css|html)$/i.test(name)
  ) {
    try {
      const text = new TextDecoder("utf-8", { fatal: true }).decode(bytes);
      if (text.length <= 24000 && !text.includes("\0")) body = text;
    } catch {
      /* El original se conserva aunque use otra codificación. */
    }
  }
  const id = randomUUID(),
    directory = join(dir, "files");
  mkdirSync(directory, { recursive: true });
  writeFileSync(join(directory, id), bytes, { flag: "wx" });
  db.docs.push({
    id,
    title: name,
    filename: name,
    size: bytes.length,
    folderId,
    body,
  });
  try {
    save();
  } catch (error) {
    db.docs.pop();
    unlinkSync(join(directory, id));
    throw error;
  }
  return id;
}
export function download(db, dir, id) {
  const doc = db.docs.find((d) => d.id === id && d.filename);
  if (!doc || !/^[a-f0-9-]{36}$/.test(id)) throw Error("Archivo desconocido.");
  return { name: doc.filename, bytes: readFileSync(join(dir, "files", id)) };
}
