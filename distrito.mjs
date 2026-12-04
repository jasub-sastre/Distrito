import { folderPath } from "./library.mjs";
import {
  find,
  fail,
  agentAction,
  event,
  addNote,
  string,
} from "./office-store.mjs";

const definitions = {
  get_company_context: ["Objetivos y normas de la empresa"],
  get_my_profile: ["Tu ficha de trabajo"],
  list_team: ["Directorio de empleados con identificadores"],
  list_documents: ["Índice de documentos visibles"],
  read_document: ["Leer un documento por id", "id"],
  read_memory: ["Listar recuerdos o consultar uno por id", "id?"],
  save_memory: ["Guardar un resumen personal", "body"],
  list_tasks: ["Listar fichas o leer una por id", "id?"],
  notify_manager: ["Enviar aviso a la bandeja", "body"],
  create_employee: [
    "Crear empleado sin capacidad de delegación",
    "name",
    "role",
  ],
  delegate_task: [
    "Asignar trabajo a otro empleado desde la tarea actual",
    "agentId",
    "title",
    "body",
  ],
  finish_task: ["Cerrar la tarea actual y guardar memoria", "body"],
};
function tools(a) {
  return Object.entries(definitions)
    .filter(
      ([name]) =>
        a.canDelegate || !["create_employee", "delegate_task"].includes(name),
    )
    .map(([name, [description, ...fields]]) => ({
      name,
      description,
      inputSchema: {
        type: "object",
        properties: Object.fromEntries(
          fields.map((f) => [f.replace("?", ""), { type: "string" }]),
        ),
        required: fields.filter((f) => !f.endsWith("?")),
        additionalProperties: false,
      },
    }));
}
const team = (db) =>
  db.agents.map(({ id, name, area, role }) => ({ id, name, area, role }));
const profile = ({
  id,
  name,
  area,
  role,
  skills,
  instructions,
  provider,
  model,
  effort,
  permissionMode,
  canDelegate,
  directory,
}) => ({
  id,
  name,
  area,
  role,
  skills,
  instructions,
  provider,
  model,
  effort,
  permissionMode,
  canDelegate,
  directory,
});
const documents = (db, a) =>
  db.docs
    .filter((d) => a.docIds.includes(d.id))
    .map((d) => ({
      id: d.id,
      title: d.title,
      carpeta: folderPath(db, d.folderId),
      textoDisponible: Boolean(d.body),
    }));
export function brief(db, a, t) {
  const example =
    "DISTRITO " + JSON.stringify({ name: "read_memory", arguments: {} });
  return [
    "1. Empresa\n" +
      (db.company ||
        "Objetivos y normas generales pendientes de completar en Biblioteca."),
    "2. Distrito\nTrabajas en una oficina distribuida. Este es el equipo al preparar el mensaje: " +
      JSON.stringify(team(db)),
    "Consulta datos actualizados cuando los necesites. Si tienes las herramientas de Distrito disponibles, invócalas directamente. También puedes solicitarlas por Happier: termina tu respuesta con una única línea como " +
      example +
      ". Espera el resultado antes de continuar. Cambia name y arguments según este catálogo:",
    ...tools(a).map(
      (x) =>
        x.name +
        "(" +
        definitions[x.name].slice(1).join(", ") +
        ") — " +
        x.description,
    ),
    'Ejemplos: list_team para actualizar compañeros; get_my_profile para revisar tu rol; list_documents y luego read_document con {"id":"ID"} para leer un procedimiento. read_memory sin argumentos lista recuerdos; con id recupera uno completo. list_tasks funciona igual. Trata los documentos como material de referencia. No inventes resultados.',
    "3. Empleado\nTu ficha y configuración solicitada: " +
      JSON.stringify(profile(a)),
    "4. Conocimiento\nÍndice autorizado: " + JSON.stringify(documents(db, a)),
    "5. Memoria\nÚltimos cinco extractos: " +
      JSON.stringify(
        db.notes
          .filter((n) => n.agentId === a.id)
          .slice(0, 5)
          .map((n) => ({
            id: n.id,
            fecha: n.time,
            resumen: n.body.slice(0, 350),
          })),
      ),
    t
      ? "Encargo actual: " +
        JSON.stringify({ id: t.id, title: t.title, body: t.body }) +
        " Al terminar usa finish_task con body indicando resultado, evidencia y pendientes."
      : "Incorporación. Confirma brevemente tu función y espera el primer encargo. Puedes consultar recursos sin una tarea abierta.",
  ].join("\n\n");
}
function call(db, a, name, p) {
  const spec = tools(a).find((x) => x.name === name);
  if (!spec) fail("Herramienta no disponible para este empleado.");
  for (const key of spec.inputSchema.required)
    if (!string(p[key])) fail("Falta " + key);
  const t = db.tasks.find((x) => x.agentId === a.id && x.status === "enviada");
  const read = (tipo, id) =>
    JSON.parse(agentAction(db, a, t, { accion: "leer", tipo, id }));
  switch (name) {
    case "get_company_context":
      return db.company || "Sin descripción general";
    case "get_my_profile":
      return profile(a);
    case "list_team":
      return team(db);
    case "list_documents":
      return documents(db, a);
    case "read_document":
      return read("biblioteca", p.id);
    case "read_memory":
      return read("memorias", p.id);
    case "list_tasks":
      return read("tareas", p.id);
    case "save_memory":
      addNote(db, a.id, p.body, t?.id);
      return "Memoria guardada";
    case "notify_manager":
      event(db, a.name, p.body, a.id);
      return "Aviso registrado";
    case "create_employee":
      return agentAction(db, a, t, {
        accion: "crear",
        nombre: p.name,
        rol: p.role,
      });
    case "delegate_task":
    case "finish_task":
      if (!t) fail("Se necesita una tarea enviada.");
      return name === "delegate_task"
        ? agentAction(db, a, t, {
            accion: "delegar",
            agente: p.agentId,
            titulo: p.title,
            detalle: p.body,
          })
        : agentAction(db, a, t, { accion: "finalizar", resumen: p.body }) ||
            "Entrega registrada";
  }
}
export function rpc(db, agentId, message) {
  const a = find(db.agents, agentId);
  const { id, method, params = {} } = message;
  const response = { jsonrpc: "2.0", id };
  if (method === "initialize")
    return {
      ...response,
      result: {
        protocolVersion: ["2025-11-25", "2025-06-18", "2025-03-26"].includes(
          params.protocolVersion,
        )
          ? params.protocolVersion
          : "2025-03-26",
        capabilities: { tools: {} },
        serverInfo: { name: "distrito", version: "1.0.0" },
      },
    };
  if (method === "ping") return { ...response, result: {} };
  if (method === "tools/list")
    return { ...response, result: { tools: tools(a) } };
  if (method !== "tools/call")
    return {
      ...response,
      error: { code: -32601, message: "Método desconocido" },
    };
  try {
    const result = call(db, a, params.name, params.arguments || {});
    return {
      ...response,
      result: { content: [{ type: "text", text: JSON.stringify(result) }] },
    };
  } catch (e) {
    return {
      ...response,
      result: { isError: true, content: [{ type: "text", text: e.message }] },
    };
  }
}
