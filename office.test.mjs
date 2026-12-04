import { brief as contextFor, rpc } from "./distrito.mjs";
import test from "node:test";
import assert from "node:assert/strict";
import { mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import {
  store,
  agentRecord,
  taskRecord,
  agentAction,
} from "./office-store.mjs";
const fixture = () => {
  const dir = mkdtempSync(join(tmpdir(), "distrito-test-")),
    state = store(dir),
    db = state.db;
  db.docs.push(
    { id: "open", title: "Proceso", body: "Instrucción A" },
    { id: "hidden", title: "Privado", body: "No mostrar" },
  );
  const agent = agentRecord(db, {
    name: "QA",
    role: "Pruebas",
    canDelegate: true,
    docIds: ["open"],
  });
  const task = taskRecord(db, { title: "Verificar", agentId: agent.id });
  return { dir, ...state, agent, task };
};
test("editar el puesto conserva la sesión y cambiar el modelo marca la próxima ejecución", () => {
  const { db, agent } = fixture();
  agent.sessionId = "anterior";
  agentRecord(db, {
    ...agent,
    role: "Diseño",
    instructions: "Revisar contraste",
    docIds: [],
  });
  assert.equal(agent.role, "Diseño");
  assert.deepEqual(agent.docIds, []);
  assert.ok(!agent.needsSession);
  agentRecord(db, { ...agent, model: "otro-modelo", effort: "high" });
  assert.equal(agent.needsSession, true);
  assert.equal(agent.sessionId, "anterior");
});
test("la ficha, memoria y entrega sobreviven al reinicio", () => {
  const { dir, db, save, agent, task } = fixture();
  agentAction(db, agent, task, {
    accion: "finalizar",
    resumen: "Tres pruebas pasaron.",
  });
  save();
  const restored = store(dir).db;
  assert.equal(restored.tasks[0].status, "completada");
  assert.equal(restored.notes[0].agentId, agent.id);
  assert.equal(restored.notes[0].body, "Tres pruebas pasaron.");
});
test("los permisos visuales filtran biblioteca y el equipo puede consultar fichas", () => {
  const { db, agent, task } = fixture();
  const other = agentRecord(db, { name: "Diseño" });
  const second = taskRecord(db, { title: "Diseñar", agentId: other.id });
  assert.doesNotMatch(contextFor(db, agent, task), /Privado/);
  assert.throws(() =>
    agentAction(db, agent, task, {
      accion: "leer",
      tipo: "biblioteca",
      id: "hidden",
    }),
  );
  assert.match(
    agentAction(db, agent, task, {
      accion: "leer",
      tipo: "tareas",
      id: second.id,
    }),
    /Diseñar/,
  );
});
test("un responsable crea un empleado y le delega una ficha sin transmitir permiso de delegación", () => {
  const { db, agent, task } = fixture();
  agentAction(db, agent, task, {
    accion: "crear",
    nombre: "Dev",
    rol: "Desarrollo",
  });
  const child = db.agents[1];
  assert.equal(child.canDelegate, false);
  agentAction(db, agent, task, {
    accion: "delegar",
    agente: child.id,
    titulo: "Revisar",
    detalle: "Ejecutar pruebas",
  });
  assert.equal(db.tasks[1].parentId, task.id);
  assert.throws(() =>
    agentAction(db, child, db.tasks[1], {
      accion: "crear",
      nombre: "Otro",
      rol: "QA",
    }),
  );
});
test("la incorporación muestra los cinco niveles y el catálogo respeta cada ficha", () => {
  const { db, agent } = fixture();
  db.company = "Servicios digitales";
  agent.canDelegate = false;
  const message = contextFor(db, agent);
  for (const level of [
    "Empresa",
    "Distrito",
    "Empleado",
    "Conocimiento",
    "Memoria",
    "Servicios digitales",
    "list_team",
    "read_memory",
  ])
    assert.ok(message.includes(level));
  const call = (name, args = {}) =>
    rpc(db, agent.id, {
      id: 1,
      method: "tools/call",
      params: { name, arguments: args },
    }).result;
  assert.equal(call("read_document", { id: "hidden" }).isError, true);
  assert.equal(call("delegate_task").isError, true);
  call("save_memory", { body: "Validado" });
  assert.match(call("read_memory").content[0].text, /Validado/);
  call("notify_manager", { body: "Revisión lista" });
  assert.equal(db.events[0].body, "Revisión lista");
});
import {
  saveFolder,
  saveDocument,
  upload,
  download,
  folderPath,
} from "./library.mjs";
import { createOffice } from "./office-runtime.mjs";
test("mover carpetas conserva accesos y rechaza ciclos", () => {
  const { db, agent } = fixture();
  const parent = saveFolder(db, { title: "Clientes" });
  const child = saveFolder(db, { title: "Diseño", parentId: parent });
  saveDocument(db, { ...db.docs[0], folderId: child });
  assert.throws(() =>
    saveFolder(db, { id: parent, title: "Clientes", parentId: child }),
  );
  assert.equal(folderPath(db, child), "Clientes / Diseño");
  assert.match(contextFor(db, agent), /Clientes \/ Diseño/);
  assert.deepEqual(agent.docIds, ["open"]);
});
test("los originales sobreviven al reinicio y el texto queda disponible", () => {
  const { db, dir, save } = fixture();
  const bytes = Buffer.from([0, 255, 1, 2]);
  const id = upload(db, dir, "original.pdf", "", bytes, save);
  upload(db, dir, "nota.md", "", Buffer.from("Información"), save);
  const restored = store(dir).db;
  assert.deepEqual(download(restored, dir, id).bytes, bytes);
  assert.equal(restored.docs.at(-1).body, "Información");
  assert.throws(() => download(restored, dir, "../office.json"));
});
test("el coordinador funciona con un adaptador aislado y conserva documentos antiguos", async () => {
  const { db, save } = fixture();
  const office = createOffice(
    { db, save },
    { listMachines: async () => [], listSessions: async () => [] },
  );
  await office.refresh();
  assert.equal(office.state().docs[0].path, "");
  assert.deepEqual(office.state().errors, []);
});
test("programación colombiana persiste, respeta la hora y evita envíos dobles",async()=>{
 const {db,save,agent,task,dir}=fixture();
 agent.machineId="pc";agent.sessionId="sesion";
 const schedule=new Date(Date.now()+86400000).toISOString().slice(0,16);
 taskRecord(db,{...task,schedule});save();
 const sent=[];
 const office=createOffice(store(dir),{listMachines:async()=>[{id:"pc",online:true}],listSessions:async()=>[],sendMessage:async(...args)=>sent.push(args)});
 await office.refresh();
 const due=Date.parse(schedule+"-05:00");
 await office.tick(due-1);assert.equal(sent.length,0);
 await Promise.all([office.tick(due),office.tick(due)]);
 assert.equal(sent.length,1);
 assert.equal(office.state().tasks[0].status,"enviada");
});
test("un horario vencido queda para envío manual",async()=>{
 const {db,save,task}=fixture();
 taskRecord(db,{...task,schedule:new Date(Date.now()+86400000).toISOString().slice(0,16)});
 const office=createOffice({db,save},{});
 await office.tick(Date.parse(task.scheduledAt)+300000);
 assert.equal(task.scheduledAt,null);
 assert.match(task.scheduleNotice,/vencido/);
});
test("eliminar conserva autoría, memorias y tareas tras reiniciar, y revoca el acceso MCP", async()=>{
  const {db,save,dir,agent,task}=fixture();
  const office=createOffice({db,save},{});
  agentAction(db,agent,task,{accion:"finalizar",resumen:"Entrega histórica"});
  await office.mutate("removeEmployee",{id:agent.id});
  const restored=store(dir).db;
  assert.equal(restored.agents.length,0);
  assert.equal(restored.formerEmployees[0].name,agent.name);
  assert.equal(restored.tasks[0].agentId,agent.id);
  assert.equal(restored.notes[0].agentId,agent.id);
  assert.throws(()=>rpc(restored,agent.id,{id:1,method:"tools/list"}));
  await assert.rejects(office.mutate("removeEmployee",{id:agent.id}));
});
test("bloquea la eliminación con encargos propios o delegaciones pendientes",async()=>{
  const {db,save,agent,task}=fixture();
  const office=createOffice({db,save},{});
  for(const status of ["pendiente","enviando","enviada","revisar"]){
    task.status=status;
    await assert.rejects(office.mutate("removeEmployee",{id:agent.id}),/tareas abiertas/);
  }
  task.agentId=agentRecord(db,{name:"Otro"}).id;
  task.status="pendiente";task.delegatedBy=agent.id;
  await assert.rejects(office.mutate("removeEmployee",{id:agent.id}),/tareas abiertas/);
  assert.equal(db.agents.length,2);
});
