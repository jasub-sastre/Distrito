import { saveDocument, saveFolder, folderPath } from "./library.mjs";
import { brief, rpc } from "./distrito.mjs";
import {
  uid,
  now,
  find,
  fail,
  string,
  event,
  agentRecord,
  removeEmployee,
  taskRecord,
  addNote,
  agentAction,
} from "./office-store.mjs";
export function createOffice({ db, save }, happier) {
  let machines = [],
    sessions = [],
    requests = [],
    updatedAt = null,
    errors = [],
    refreshing = null;
  const activeTask = (t) =>
    ["enviando", "enviada", "revisar"].includes(t.status);
  function seen(key) {
    if (db.seen.includes(key)) return true;
    db.seen.push(key);
    return false;
  }
  function describe(agent) {
    const session = sessions.find((s) => s.id === agent.sessionId);
    if (!agent.sessionId) return "Sin sesión";
    if (errors.length) return "Sin verificar";
    if (!session) return "Sesión no visible";
    if (session.permissionCount > 0) return "Requiere atención";
    if (session.pendingCount > 0) return "En cola";
    return session.active ? "Sesión activa" : "Desconectada";
  }
  async function receive(agent) {
    const task = db.tasks.find(
      (t) => t.agentId === agent.id && t.status === "enviada",
    );
    if (!agent.sessionId || (!task && !agent.contextEnabled)) return;
    const rows = await happier.history(agent.sessionId);
    for (const row of rows) {
      if (!db.agents.includes(agent)) return;
      if (
        !["assistant", "agent"].includes(row.role) ||
        (task && task.status !== "enviada")
      )
        continue;
      const legacy = task ? "OFICINA " + task.id + " " : null;
      const last = String(row.text || "")
        .trim()
        .split(/\r?\n/)
        .at(-1);
      const prefix = last.startsWith("DISTRITO ") ? "DISTRITO " : legacy;
      if (!prefix || !last.startsWith(prefix)) continue;
      const key = agent.sessionId + ":" + (row.id || last);
      if (seen(key)) continue;
      let reply;
      try {
        if (prefix === "DISTRITO ") {
          const params = JSON.parse(last.slice(prefix.length));
          const result = rpc(db, agent.id, {
            id: key,
            method: "tools/call",
            params,
          }).result;
          reply = result.content[0].text;
          if (params.name === "finish_task" && !result.isError) reply = "";
          if (result.isError) event(db, "Consulta rechazada", reply, agent.id);
        } else
          reply = agentAction(
            db,
            agent,
            task,
            JSON.parse(last.slice(prefix.length)),
          );
      } catch (e) {
        event(db, "Solicitud de oficina rechazada", e.message, agent.id);
      }
      save();
      if (reply)
        try {
          await happier.sendMessage(agent.sessionId, reply);
        } catch (e) {
          event(db, "Respuesta pendiente de revisión", e.message, agent.id);
          save();
        }
    }
  }
  function refresh() {
    if (refreshing) return refreshing;
    refreshing = (async () => {
      const results = await Promise.allSettled([
        happier.listMachines(),
        happier.listSessions(),
      ]);
      errors = [];
      if (results[0].status === "fulfilled") machines = results[0].value;
      else errors.push(results[0].reason.message);
      if (results[1].status === "fulfilled") {
        sessions = results[1].value;
        machines = machines.map((m) => ({
          ...m,
          name:
            !m.name || m.name === m.id
              ? sessions.find((s) => s.machineId === m.id && s.host)?.host ||
                m.name ||
                m.id
              : m.name,
        }));
        const tracked = sessions.filter(
          (s) =>
            s.active ||
            s.permissionCount > 0 ||
            db.agents.some((a) => a.sessionId === s.id),
        );
        const inspections = await Promise.allSettled(
          tracked.map(async (s) => {
            const count = await happier.pendingRequestsCount(s.id);
            s.permissionCount = count;
            return count > 0
              ? [
                  {
                    kind: "attention",
                    id: s.id,
                    sessionId: s.id,
                    title: s.title,
                    count,
                  },
                ]
              : [];
          }),
        );
        const live = [];
        inspections.forEach((r, i) => {
          if (r.status === "rejected") {
            errors.push(
              "Bandeja de " + tracked[i].title + ": " + r.reason.message,
            );
            return;
          }
          for (const item of r.value) {
            live.push(item);
            if (!seen("req:" + item.sessionId + ":" + item.id))
              event(
                db,
                "Solicitud en Happier",
                item.title + " · " + (item.tool || item.kind),
                db.agents.find((a) => a.sessionId === item.sessionId)?.id,
              );
          }
        });
        requests = live;
        for (const agent of db.agents) {
          const s = sessions.find((x) => x.id === agent.sessionId);
          const notice =
            s?.permissionCount > 0
              ? "Respuesta pendiente"
              : s?.pendingCount > 0
                ? "Mensaje en cola"
                : "";
          if (notice && agent.lastNotice !== notice)
            event(db, notice, agent.name, agent.id);
          agent.lastNotice = notice;
          try {
            await receive(agent);
          } catch (e) {
            errors.push(agent.name + ": " + e.message);
          }
        }
        // Despacha un solo nivel, dentro del alcance aprobado para el agente de origen.
        for (const task of db.tasks.filter(
          (t) => t.delegatedBy && t.status === "pendiente" && !t.scheduledAt && !t.scheduleNotice,
        )) {
          const source = find(db.agents, task.delegatedBy),
            target = find(db.agents, task.agentId);
          const parent = find(db.tasks, task.parentId);
          if (
            !source.canDelegate ||
            parent.parentId ||
            source.id === target.id ||
            target.canDelegate
          )
            continue;
          if (
            source.permissionMode !== target.permissionMode ||
            source.profileId !== target.profileId ||
            target.docIds.some((id) => !source.docIds.includes(id))
          )
            continue;
          if (!target.sessionId && (!target.machineId || !target.directory))
            continue;
          if (db.tasks.some((x) => x.agentId === target.id && activeTask(x)))
            continue;
          try {
            await dispatch(task.id);
          } catch (e) {
            errors.push(e.message);
          }
        }
      } else errors.push(results[1].reason.message);
      updatedAt = now();
      save();
    })().finally(() => {
      refreshing = null;
    });
    return refreshing;
  }
  const launching = new Set();
  async function introduce(a) {
    if (!a.sessionId) fail("Vincula una sesión primero.");
    const message = brief(db, a);
    a.contextEnabled = true;
    save();
    await happier.sendMessage(a.sessionId, message);
    a.lastBrief = message;
    event(db, "Contexto enviado", a.name, a.id);
    save();
  }
  async function launch(a, taskId) {
    if (launching.has(a.id)) fail("Ya se está creando la sesión.");
    if (!a.machineId || !a.directory)
      fail("Elige equipo y carpeta en Editar empleado.");
    if (
      db.tasks.some(
        (t) => t.agentId === a.id && t.id !== taskId && activeTask(t),
      )
    )
      fail(
        "Resuelve la tarea en curso antes de cambiar de sesión. La ficha quedó guardada.",
      );
    launching.add(a.id);
    try {
      const result = await happier.spawnSession({
        ...a,
        title: a.name,
        attemptId: taskId || uid(),
      });
      a.sessionId = result.sessionId;
      a.needsSession = false;
      a.contextEnabled = true;
      a.lastBrief = "";
      event(
        db,
        "Sesión creada",
        a.name +
          " · " +
          a.provider +
          " · " +
          (a.model || "Modelo predeterminado"),
        a.id,
      );
      save();
      if (!taskId) await introduce(a);
    } finally {
      launching.delete(a.id);
    }
  }
  async function dispatch(id) {
    const t = find(db.tasks, id),
      a = find(db.agents, t.agentId);
    if (launching.has(a.id))
      fail("Espera a que termine la creación de sesión.");
    if (
      !["pendiente", "revisar"].includes(t.status) ||
      db.tasks.some((x) => x !== t && x.agentId === a.id && activeTask(x))
    )
      fail("Revisa la tarea actual de este empleado antes de enviar otra.");
    if (!a.sessionId && (!a.machineId || !a.directory))
      fail("Selecciona computador y carpeta para iniciar una sesión.");
    const message = brief(db, a, t);
    t.status = "enviando";
    save();
    try {
      if (!a.sessionId || a.needsSession) await launch(a, t.id);
      await happier.sendMessage(a.sessionId, message, t.id);
      a.contextEnabled = true;
      a.lastBrief = message;
      t.status = "enviada";
      t.sentAt = now();
      t.sessionId = a.sessionId;
      event(db, "Tarea enviada", t.title, a.id);
    } catch (e) {
      t.status = "revisar";
      event(db, "Revisar el envío", e.message, a.id);
      throw e;
    } finally {
      save();
    }
  }
  async function mutate(route, b) {
    if (launching.has(b.id))
      fail("Espera a que termine la creación de sesión.");
    switch (route) {
      case "removeEmployee":
        removeEmployee(db,b.id);
        break;
      case "launch":
        await launch(find(db.agents, b.id));
        return;
      case "company":
        db.company = string(b.body, 5000);
        break;
      case "introduce":
        await introduce(find(db.agents, b.id));
        return;
      case "refresh":
        await refresh();
        return;
      case "agent": {
        const a = agentRecord(db, b);
        save();
        return a.id;
      }
      case "task":
        taskRecord(db, b);
        break;
      case "doc":
        saveDocument(db, b);
        break;
      case "folder":
        saveFolder(db, b);
        break;
      case "note":
        addNote(db, b.agentId, b.body);
        break;
      case "dispatch":
        await dispatch(b.id);
        break;
      case "complete": {
        const t = find(db.tasks, b.id);
        if (t.status === "enviando") fail("El envío está en curso.");
        if (t.status === "completada") return;
        t.status = "completada";
        t.completedAt = now();
        event(db, "Tarea cerrada desde la oficina", t.title, t.agentId);
        break;
      }
      case "inbox":
        find(db.events, b.id).read = true;
        break;
      case "bind": {
        const a = find(db.agents, b.id);
        if (
          db.tasks.some(
            (t) =>
              t.agentId === a.id &&
              activeTask(t) &&
              (t.status !== "revisar" || a.sessionId),
          )
        )
          fail("Cierra la tarea actual antes de cambiar la sesión.");
        if (b.sessionId) {
          const s = find(sessions, b.sessionId);
          if (db.agents.some((x) => x.id !== a.id && x.sessionId === s.id))
            fail("Esa sesión ya tiene empleado.");
          if (a.machineId && s.machineId && s.machineId !== a.machineId)
            fail("La sesión pertenece a otro computador.");
        }
        a.sessionId = string(b.sessionId, 300);
        a.contextEnabled = false;
        a.lastBrief = "";
        a.needsSession = false;
        break;
      }
      default:
        fail("Operación desconocida.");
    }
    save();
  }
  function state() {
    return {
      company: db.company || "",
      formerEmployees: db.formerEmployees || [],
      agents: db.agents.map((a) => ({
        ...a,
        preview: brief(db, a),
        status: describe(a),
      })),
      tasks: db.tasks,
      folders: db.folders.map((f) => ({ ...f, path: folderPath(db, f.id) })),
      docs: db.docs.map((d) => ({ ...d, path: folderPath(db, d.folderId) })),
      notes: db.notes,
      events: db.events,
      machines,
      sessions,
      requests,
      errors,
      connection: { error: errors.join(" · "), updatedAt },
    };
  }
  async function tick(time=Date.now()){
    const due=db.tasks.filter(t=>t.status==="pendiente" && t.scheduledAt && Date.parse(t.scheduledAt)<=time)
      .sort((a,b)=>a.scheduledAt.localeCompare(b.scheduledAt));
    await Promise.all(due.map(async t=>{
      const agent=find(db.agents,t.agentId);
      if(time-Date.parse(t.scheduledAt)>=300000){
        t.scheduleNotice="Horario vencido. Reprograma o envía manualmente.";
        t.scheduledAt=null;
        t.schedule="";
        event(db,"Horario vencido",t.title,agent.id);
        save();
        return;
      }
      if(launching.has(agent.id)||db.tasks.some(x=>x.agentId===agent.id&&activeTask(x)))return;
      const machineId=agent.machineId||sessions.find(x=>x.id===agent.sessionId)?.machineId;
      if(!machines.some(m=>m.id===machineId&&m.online))return;
      try{await dispatch(t.id);}
      catch(error){
        if(t.status==="pendiente"){
          t.scheduleNotice=error.message;t.scheduledAt=null;t.schedule="";
          event(db,"Revisar programación",error.message,agent.id);save();
        }
      }
    }));
  }
  return { state, refresh, mutate, tick };
}
