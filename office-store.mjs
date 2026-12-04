import { randomUUID } from "node:crypto";

export const uid = () => randomUUID();
export const now = () => new Date().toISOString();
export function fail(message) {
  throw new Error(message);
}
export function string(value, max = 16000) {
  if (value == null) return "";
  if (typeof value !== "string" || value.length > max)
    fail("Texto inválido o demasiado largo.");
  return value.trim();
}
function required(value, max) {
  return string(value, max) || fail("Falta un campo obligatorio.");
}
export function find(rows, id) {
  return rows.find((row) => row.id === id) || fail("Registro desconocido.");
}
export function event(db, title, body = "", agentId = "") {
  db.events.unshift({
    id: uid(),
    title,
    body,
    agentId,
    time: now(),
    read: false,
  });
}
export {store} from "./storage.mjs";
export function removeEmployee(db, id) {
  const agent = find(db.agents, id);
  const open = db.tasks.filter(t => t.status !== "completada" &&
    (t.agentId === id || (t.delegatedBy === id && t.status === "pendiente")));
  if (open.length) fail("Antes de eliminar este empleado, revisa sus tareas abiertas: " + open.map(t => t.title).join(", "));
  db.formerEmployees ??= [];
  db.formerEmployees.push({id, name:agent.name, removedAt:now()});
  db.agents.splice(db.agents.indexOf(agent), 1);
  event(db, "Empleado eliminado", agent.name, id);
}
export function agentRecord(db, b) {
  const old = b.id ? find(db.agents, b.id) : null;
  const a = {
    id: old?.id || uid(),
    name: required(b.name, 100),
    area: string(b.area, 100),
    role: string(b.role, 150),
    skills: string(
      Array.isArray(b.skills) ? b.skills.join(", ") : b.skills,
      2500,
    ),
    instructions: string(b.instructions, 8000),
    provider: required(b.provider || "codex", 80),
    model: string(b.model, 150),
    effort: string(b.effort, 80),
    profileId: string(b.profileId, 200),
    permissionMode: string(b.permissionMode || "default", 80),
    machineId: string(b.machineId, 200),
    directory: string(b.directory, 1500),
    canDelegate: b.canDelegate === true,
    docIds: [],
    sessionId: old?.sessionId || "",
    createdAt: old?.createdAt || now(),
  };
  if (!Array.isArray(b.docIds ?? [])) fail("Biblioteca inválida.");
  a.docIds = [...new Set(b.docIds ?? [])].map((id) => find(db.docs, id).id);
  if (
    old?.sessionId &&
    [
      "provider",
      "machineId",
      "directory",
      "model",
      "effort",
      "permissionMode",
      "profileId",
      "canDelegate",
    ].some((k) => old[k] !== a[k])
  )
    a.needsSession = true;
  if (old) Object.assign(old, a);
  else db.agents.push(a);
  return a;
}
export function taskRecord(db, b) {
  const schedule=string(b.schedule,16);
  const date=new Date(schedule+"-05:00");
  if(schedule && (!/^\d{4}-\d\d-\d\dT\d\d:\d\d$/.test(schedule)||!Number.isFinite(+date)||+date<=Date.now()||new Date(+date-18000000).toISOString().slice(0,16)!==schedule))
    fail("Elige una fecha futura válida en hora de Colombia.");
  const old = b.id ? find(db.tasks, b.id) : null;
  if (old && old.status !== "pendiente")
    fail("La tarea ya salió de preparación.");
  const item = {
    id: old?.id || uid(),
    title: required(b.title, 220),
    body: string(b.body),
    agentId: find(db.agents, b.agentId).id,
    status: "pendiente",
    schedule,
    scheduledAt:schedule?date.toISOString():null,
    scheduleNotice:"",
    createdAt: old?.createdAt || now(),
  };
  if (old) Object.assign(old, item);
  else db.tasks.push(item);
  return item;
}
export function addNote(db, id, body, taskId = "") {
  find(db.agents, id);
  const note = {
    id: uid(),
    agentId: id,
    taskId,
    body: required(body),
    time: now(),
  };
  db.notes.unshift(note);
  event(db, "Memoria registrada", note.body.slice(0, 160), id);
}
export function agentAction(db, a, t, cmd) {
  switch (cmd.accion) {
    case "finalizar":
      t.result = required(cmd.resumen);
      addNote(db, a.id, cmd.resumen, t.id);
      t.status = "completada";
      t.completedAt = now();
      event(db, "Tarea completada", t.title, a.id);
      return "";
    case "leer": {
      const groups = {
        tareas: db.tasks,
        memorias: db.notes.filter((x) => x.agentId === a.id),
        biblioteca: db.docs.filter((d) => a.docIds.includes(d.id)),
      };
      const rows = Object.hasOwn(groups, cmd.tipo)
        ? groups[cmd.tipo]
        : fail("Colección desconocida.");
      if (cmd.id) return JSON.stringify(find(rows, cmd.id));
      return JSON.stringify(
        rows
          .slice(-100)
          .map((x) => ({
            id: x.id,
            title: x.title || x.body.slice(0, 90),
            status: x.status,
          })),
      );
    }
    case "crear": {
      if (!a.canDelegate) fail("Este empleado no puede crear empleados.");
      const child = agentRecord(db, {
        ...a,
        id: undefined,
        name: required(cmd.nombre, 100),
        role: required(cmd.rol, 150),
        canDelegate: false,
      });
      event(db, "Empleado creado por " + a.name, child.name, a.id);
      return "Empleado creado: " + child.id;
    }
    case "delegar": {
      if (!a.canDelegate) fail("Este empleado no puede delegar.");
      const dest = find(db.agents, cmd.agente);
      const child = taskRecord(db, {
        title: cmd.titulo,
        body: cmd.detalle,
        agentId: dest.id,
      });
      child.parentId = t.id;
      child.delegatedBy = a.id;
      event(db, "Trabajo delegado", child.title, dest.id);
      return "Ficha delegada: " + child.id;
    }
    default:
      fail("Acción de oficina desconocida.");
  }
}
