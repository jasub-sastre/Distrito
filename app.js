import { drawOffice } from "./office.js";

const $ = (id) => document.getElementById(id);
const names = {
  office: "Oficina",
  agents: "Empleados",
  tasks: "Tareas",
  docs: "Biblioteca",
  inbox: "Bandeja",
  stats: "Estadísticas",
};
const paths = {
  office: "M3 10l9-6 9 6v11H3z M8 21v-8h8v8",
  agents:
    "M16 20H2v-2a6 6 0 0 1 14 0z M13 7a4 4 0 1 1-8 0 4 4 0 0 1 8 0 M17 5a4 4 0 0 1 0 8 M18 15a6 6 0 0 1 4 5",
  tasks: "M5 3h14v18H5z M8 9l1 1 2-3 M13 9h3 M8 15l1 1 2-3 M13 15h3",
  docs: "M2 6h8l2 3h10v11H2z",
  inbox: "M3 14l3-9h12l3 9v6H3z M3 14h5l2 3h4l2-3h5",
  stats: "M3 20h18 M6 16v-5 M12 16V4 M18 16V8",
  plus: "M12 5v14 M5 12h14",
  refresh: "M20 7v5h-5 M20 12a8 8 0 1 0-2 6",
};
function icon(key) {
  return (
    '<svg class="ico" viewBox="0 0 24 24" aria-hidden="true"><path d="' +
    paths[key] +
    '"/></svg>'
  );
}
function e(value) {
  return String(value ?? "").replace(
    /[&<>"']/g,
    (c) =>
      ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[
        c
      ],
  );
}
function btn(action, label, id = "", cls = "") {
  return (
    '<button data-act="' +
    action +
    '" data-id="' +
    e(id) +
    '" class="' +
    cls +
    '">' +
    label +
    "</button>"
  );
}
function tag(t) {
  return '<span class="tag">' + e(t) + "</span>";
}
function title(t, desc = "", button = "") {
  return (
    '<div class="heading"><div><h1>' +
    t +
    "</h1>" +
    (desc ? "<p>" + desc + "</p>" : "") +
    "</div>" +
    button +
    "</div>"
  );
}
function block(t, body, extra = "") {
  return (
    '<section class="card"><div class="card-head"><h2>' +
    t +
    "</h2>" +
    extra +
    "</div>" +
    body +
    "</section>"
  );
}
function empty(t) {
  return '<div class="empty">' + t + "</div>";
}
function metric(iconKey, n, label) {
  return (
    '<div class="metric"><div class="tile-icon">' +
    icon(iconKey) +
    "</div><div><b>" +
    n +
    "</b><small>" +
    label +
    "</small></div></div>"
  );
}
function add(key, t) {
  return btn(key, icon("plus") + t, "", "primary");
}
function stamp(t) {
  const d = new Date(t);
  return !t || Number.isNaN(+d)
    ? ""
    : d.toLocaleString("es-CO", {
        day: "numeric",
        month: "short",
        hour: "2-digit",
        minute: "2-digit",
      });
}
let s = {
    agents: [],
    tasks: [],
    notes: [],
    events: [],
    docs: [],
    sessions: [],
    machines: [],
    connection: {},
    errors: [],
  },
  page = "office",
  cleanup,
  old = "",
  timer,
  refreshing = false;
const getAgent = (id) => s.agents.find((a) => a.id === id);
const getTask = (id) => s.tasks.find((a) => a.id === id);
const getDoc = (id) => s.docs.find((a) => a.id === id);
function who(id) {
  const former=s.formerEmployees?.find(a=>a.id===id);
  return getAgent(id)?.name || (former ? former.name+" (eliminado)" : "Sin asignar");
}
function identity(a) {
  return (
    '<span class="identity"><span class="avatar">' +
    e(a.name.slice(0, 2).toUpperCase()) +
    "</span><span><b>" +
    e(a.name) +
    '</b><br><span class="meta">' +
    e([a.role, a.area].filter(Boolean).join(" · ")) +
    "</span></span></span>"
  );
}
function machineName(m) {
  return (
    m.name ||
    m.displayName ||
    m.host ||
    m.metadata?.displayName ||
    m.metadata?.host ||
    m.id
  );
}
function sessionName(x) {
  return x.title || x.name || x.metadata?.name || x.id;
}
function notice(t) {
  $("toast").textContent = t;
  clearTimeout(timer);
  timer = setTimeout(() => ($("toast").textContent = ""), 6000);
}
async function api(path, data) {
  const r = await fetch(
    "/api/" + path,
    data === undefined
      ? { cache: "no-store" }
      : {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(data),
        },
  );
  const v = await r.json();
  if (!r.ok || v.error) throw Error(v.error || "Falló la solicitud");
  return v;
}
async function load(force = false) {
  const state = await api("state");
  const signature = JSON.stringify(state);
  s = state;
  if (
    !force &&
    document
      .querySelector('form[data-form="company"] textarea')
      ?.matches(":focus")
  )
    return;
  if (force || signature !== old) {
    old = signature;
    render();
  }
}
function nav() {
  const count = s.events.filter((x) => !x.read).length + attention();
  $("nav").innerHTML = Object.entries(names)
    .map(([k, v]) =>
      btn(
        "nav",
        icon(k) +
          v +
          (k === "inbox" && count
            ? '<span class="count">' + count + "</span>"
            : ""),
        k,
        k === page ? "active" : "",
      ),
    )
    .join("");
  $("crumb").textContent = names[page];
  document.title = names[page] + " · Distrito";
  const c = s.connection || {};
  $("connection").textContent = c.error
    ? "Sin conexión"
    : c.updatedAt
      ? "Sincronizado"
      : "Pendiente de sincronizar";
  $("lamp").classList.toggle("ok", Boolean(c.updatedAt && !c.error));
}
function agentRows() {
  return (
    s.agents
      .map(
        (a) =>
          '<div class="row">' +
          identity(a) +
          '<div class="actions">' +
          tag(a.status || "Disponible") +
          btn("profile", "Ver ficha", a.id) +
          btn("agent", "Editar empleado", a.id) +
          btn(
            "launch",
            a.sessionId ? "Nueva sesión" : "Crear sesión",
            a.id,
            "primary",
          ) +
          "</div></div>",
      )
      .join("") ||
    empty("Crea tu primer empleado para asignarle un escritorio.")
  );
}
function home() {
  return (
    title(
      "Oficina de agentes",
      "Actividad y equipo en un solo lugar.",
      add("agent", "Nuevo empleado"),
    ) +
    '<div class="stats">' +
    metric("agents", s.agents.length, "Empleados") +
    metric(
      "tasks",
      s.tasks.filter((t) => t.status !== "completada").length,
      "Tareas abiertas",
    ) +
    metric(
      "inbox",
      s.events.filter((v) => !v.read).length + attention(),
      "Avisos pendientes",
    ) +
    "</div>" +
    block(
      "Planta de trabajo",
      '<div class="floor"><canvas id="floor" aria-label="Plano isométrico de la oficina. Las fichas de empleados también están en la lista inferior."></canvas></div><div class="floor-caption"><span>' +
        icon("office") +
        " Vista isométrica</span><span>" +
        s.machines.length +
        " equipos detectados</span></div>",
      tag(s.agents.length + " puestos asignados"),
    ) +
    block(
      "Equipo",
      agentRows(),
      btn("nav", "Ver empleados", "agents", "textbtn"),
    )
  );
}
function taskTiming(t){
  if(t.scheduleNotice)return e(t.scheduleNotice);
  if(!t.schedule)return "";
  return (t.status==="pendiente"?"Programada · ":"Horario previsto · ")+e(t.schedule.replace("T"," "))+" · Colombia";
}
function tasks() {
  return (
    title(
      "Tareas",
      "Fichas y entregas del equipo.",
      add("task", "Nueva tarea"),
    ) +
    block(
      "Registro de tareas",
      s.tasks
        .map(
          (t) =>
            '<div class="row"><div><b>' +
            e(t.title) +
            '</b><div class="meta">' +
            e(who(t.agentId)) +
            (taskTiming(t)?"<br>"+taskTiming(t):"")+
            '</div></div><div class="actions">' +
            tag(t.status) +
            btn("showtask", "Ver tarea", t.id) +
            "</div></div>",
        )
        .join("") ||
        empty(
          "Aún no hay tareas. Crea una ficha para asignar trabajo a un empleado.",
        ),
    )
  );
}

let currentFolder = "";
function folderOptions(exclude) {
  return [
    ["", "Biblioteca"],
    ...(s.folders || [])
      .filter((f) => f.id !== exclude)
      .map((f) => [f.id, f.path]),
  ];
}
function folderForm(id) {
  const f = s.folders.find((x) => x.id === id);
  panel(
    f ? "Editar carpeta" : "Nueva carpeta",
    wrap(
      "folder",
      input("title", "Nombre", f?.title, true) +
        select(
          "parentId",
          "Dentro de",
          folderOptions(id),
          f?.parentId ?? currentFolder,
        ),
      id,
    ),
  );
}
function libraryNavigation() {
  let f = s.folders.find((x) => x.id === currentFolder);
  const links = [];
  while (f) {
    links.unshift(btn("openFolder", e(f.title), f.id));
    f = s.folders.find((x) => x.id === f.parentId);
  }
  const children = s.folders.filter((x) => x.parentId === currentFolder);
  return (
    '<div class="actions">' +
    [btn("openFolder", "Biblioteca"), ...links].join(" / ") +
    "</div>" +
    '<div class="actions">' +
    add("folder", "Nueva carpeta") +
    btn("upload", "Subir archivos", "", "primary") +
    '</div><p id="uploadStatus" role="status"></p>' +
    children
      .map(
        (x) =>
          '<div class="row">' +
          btn("openFolder", "📁 " + e(x.title), x.id) +
          btn("folder", "Renombrar o mover", x.id) +
          "</div>",
      )
      .join("")
  );
}
async function uploadFiles() {
  const picker = document.createElement("input");
  picker.type = "file";
  picker.multiple = true;
  const target = currentFolder;
  picker.onchange = async () => {
    const messages = [];
    for (const file of picker.files) {
      try {
        if (file.size > 20971520) throw Error("Máximo 20 MB");
        const query = new URLSearchParams({ name: file.name, folder: target });
        const response = await fetch("/api/upload?" + query, {
          method: "POST",
          headers: { "Content-Type": "application/octet-stream" },
          body: file,
        });
        const result = await response.json();
        if (!response.ok) throw Error(result.error);
        messages.push(file.name + " guardado");
      } catch (error) {
        messages.push(file.name + " · " + error.message);
      }
    }
    await load(true);
    notice(messages.join(" · "));
  };
  picker.click();
}
function docs() {
  return (
    title(
      "Biblioteca",
      "Procesos, instrucciones y documentos de la empresa.",
      add("doc", "Nuevo documento"),
    ) +
    libraryNavigation() +
    block(
      "Empresa",
      wrap(
        "company",
        area(
          "body",
          "Actividad, objetivos, estructura y normas comunes",
          s.company,
        ),
        "",
        "Guardar contexto común",
      ),
    ) +
    '<div class="cards">' +
    (s.docs
      .filter((d) => (d.folderId || "") === currentFolder)
      .map(
        (d) =>
          '<article class="card">' +
          icon("docs") +
          "<h3>" +
          e(d.title) +
          '</h3><p class="muted">' +
          e((d.body || "").slice(0, 120)) +
          '</p><div class="actions">' +
          btn("showdoc", "Abrir documento", d.id) +
          "</div></article>",
      )
      .join("") || empty("Sin documentos en esta carpeta.")) +
    "</div>"
  );
}
const happier =
  '<a class="button" href="https://cloud.happier.dev/" target="_blank" rel="noopener">Abrir Happier</a>';
function attention() {
  return (s.requests || []).reduce((n, r) => n + Number(r.count || 1), 0);
}
function requestRows() {
  return (s.requests || [])
    .map(
      (r) =>
        '<div class="row unread"><div><b>' +
        e(r.title || "La sesión solicita atención") +
        '</b><p class="meta">' +
        e(r.tool || r.sessionId) +
        " · " +
        e(r.count || 1) +
        " pendiente(s)</p></div>" +
        happier +
        "</div>",
    )
    .join("");
}
function inbox() {
  return (
    title("Bandeja", "Notificaciones de todos los empleados.", happier) +
    (attention()
      ? block("Sesiones que requieren atención", requestRows())
      : "") +
    block(
      "Actividad",
      s.events
        .slice()
        .sort((a, b) => new Date(b.time) - new Date(a.time))
        .map(
          (v) =>
            '<article class="row ' +
            (!v.read ? "unread" : "") +
            '"><div><b>' +
            e(v.title) +
            '</b><div class="meta">' +
            e(stamp(v.time)) +
            (v.agentId ? " · " + e(who(v.agentId)) : "") +
            '</div><p class="preserve">' +
            e(v.body) +
            "</p></div>" +
            (!v.read ? btn("read", "Marcar leída", v.id) : tag("Leída")) +
            "</article>",
        )
        .join("") || empty("No hay avisos registrados."),
    ) +
    block(
      "Aprobaciones del proveedor",
      '<p class="box">Abre la bandeja de Happier para revisar el comando o archivo solicitado y responder con los permisos disponibles.</p>',
    )
  );
}
function stats() {
  const done = s.tasks.filter((t) => t.status === "completada").length;
  return (
    title(
      "Estadísticas",
      "Resultados calculados con las fichas registradas en esta oficina.",
    ) +
    '<div class="stats">' +
    metric("tasks", s.tasks.length, "Tareas registradas") +
    metric("stats", done, "Completadas") +
    metric("docs", s.notes.length, "Memorias") +
    "</div>" +
    block(
      "Actividad por empleado",
      s.agents.length
        ? '<div class="tablewrap"><table><thead><tr><th>Empleado</th><th>Asignadas</th><th>Completadas</th><th>Delegadas</th><th>Por revisar</th><th>Tiempo medio hasta cierre</th><th>Memorias</th><th>Avance</th></tr></thead><tbody>' +
            s.agents
              .map((a) => {
                const tasks = s.tasks.filter((t) => t.agentId === a.id),
                  complete = tasks.filter(
                    (t) => t.status === "completada",
                  ).length;
                const durations = tasks
                  .filter((t) => t.sentAt && t.completedAt)
                  .map((t) => Date.parse(t.completedAt) - Date.parse(t.sentAt));
                const average = durations.length
                  ? Math.round(
                      durations.reduce((sum, value) => sum + value, 0) /
                        durations.length /
                        1000,
                    ) + " s"
                  : "—";
                return (
                  "<tr><td>" +
                  e(a.name) +
                  "</td><td>" +
                  tasks.length +
                  "</td><td>" +
                  complete +
                  "</td><td>" +
                  s.tasks.filter((t) => t.delegatedBy === a.id).length +
                  "</td><td>" +
                  tasks.filter((t) => t.status === "revisar").length +
                  "</td><td>" +
                  average +
                  "</td><td>" +
                  s.notes.filter((n) => n.agentId === a.id).length +
                  '</td><td><div class="graph" title="' +
                  complete +
                  " de " +
                  tasks.length +
                  '"><i style="width:' +
                  (tasks.length ? (complete * 100) / tasks.length : 0) +
                  '%"></i></div></td></tr>'
                );
              })
              .join("") +
            "</tbody></table></div>"
        : empty("Las estadísticas se mostrarán al crear empleados."),
    )
  );
}
function render() {
  if (typeof cleanup === "function") cleanup();
  cleanup = null;
  nav();
  const views = {
    office: home,
    agents: () =>
      title(
        "Empleados",
        "Roles, habilidades y memorias del equipo.",
        add("agent", "Nuevo empleado"),
      ) + block("Directorio", agentRows()),
    tasks,
    docs,
    inbox,
    stats,
  };
  const issues = [
    ...new Set([s.connection?.error, ...(s.errors || [])].filter(Boolean)),
  ];
  $("content").innerHTML =
    (issues.length
      ? '<details class="warning"><summary>Revisar conexión con Happier</summary>' +
        issues.map((x) => "<p>" + e(x) + "</p>").join("") +
        "</details>"
      : "") + views[page]();
  if (page === "office") {
    cleanup = drawOffice($("floor"), s.agents, (id) =>
      visit("profile", typeof id === "object" ? id.id : id),
    );
  }
}
const screens = {
  context: (id) => {
    const a = getAgent(id);
    panel(
      "Contexto de " + a.name,
      '<div class="box"><h3>Próxima presentación</h3><p class="preserve">' +
        e(a.preview) +
        '</p><h3>Último contexto enviado desde Distrito</h3><p class="preserve">' +
        e(a.lastBrief || "Sin envío registrado") +
        "</p><h3>MCP local de esta ficha</h3><code>" +
        e(location.origin + "/api/mcp/" + id) +
        "</code></div>",
    );
  },
  folder: folderForm,
  upload: uploadFiles,
  openFolder: (id) => {
    currentFolder = id;
    render();
  },
  agent: agentForm,
  profile,
  task: taskForm,
  showtask: showTask,
  doc: docForm,
  showdoc: showDoc,
  bind,
};

let stack = [];
const drafts = new Map();
history.replaceState({ page, currentFolder, stack }, "");
function remember() {
  const current = stack.at(-1);
  if (current) {
    current.scroll = $("panel").scrollTop;
    const form = $("modalBody").querySelector("form");
    if (form && !form.dataset.saved)
      drafts.set(
        current.key,
        Array.from(form.elements).map((el) => [el.value, el.checked]),
      );
  }
  const focused = document.activeElement;
  if (focused?.dataset.act) {
    const target = { act: focused.dataset.act, id: focused.dataset.id };
    if (current) current.focus = target;
    else history.replaceState({ ...history.state, focus: target }, "");
  }
  history.replaceState({ ...history.state, stack, scroll: window.scrollY }, "");
}
function visit(act, id, replace = false) {
  remember();
  const item = { act, id, key: crypto.randomUUID() };
  if (replace) stack.pop();
  stack.push(item);
  history[replace ? "replaceState" : "pushState"](
    { ...history.state, stack },
    "",
  );
  display();
}
function display() {
  const item = stack.at(-1);
  if (item) {
    if(item.id && ["agent","profile","bind","context"].includes(item.act) && !getAgent(item.id)){
      panel("Empleado eliminado","<p>La ficha ya no está disponible. Puedes volver al directorio.</p>");
      return;
    }
    screens[item.act](item.id);
    const form = $("modalBody").querySelector("form");
    if (form)
      Array.from(form.elements).forEach((el, i) => {
        const saved = drafts.get(item.key)?.[i];
        if (!saved || el.type === "file" || el.tagName === "BUTTON") return;
        el.value = saved[0];
        if (el.type === "checkbox") el.checked = saved[1];
      });
    $("panel").scrollTop = item.scroll || 0;
    $("modalTitle").focus({ preventScroll: true });
  } else {
    $("panel").close();
    render();
    window.scrollTo(0, history.state.scroll || 0);
  }
  const focus = item ? item.focus : history.state.focus;
  if (focus)
    Array.from(
      (item ? $("modalBody") : $("content")).querySelectorAll("[data-act]"),
    )
      .find((b) => b.dataset.act === focus.act && b.dataset.id === focus.id)
      ?.focus({ preventScroll: true });
}
window.addEventListener("popstate", (ev) => {
  if (!ev.state?.stack) return;
  const prev = stack.at(-1),
    form = $("modalBody").querySelector("form");
  if (prev && form && !form.dataset.saved)
    drafts.set(
      prev.key,
      Array.from(form.elements).map((el) => [el.value, el.checked]),
    );
  page = ev.state.page;
  currentFolder = ev.state.currentFolder;
  stack = ev.state.stack;
  display();
});
$("back").onclick = () => history.back();
$("panel").oncancel = (ev) => {
  ev.preventDefault();
  history.back();
};
function panel(heading, html) {
  $("modalTitle").textContent = heading;
  $("modalBody").innerHTML = html;
  if (!$("panel").open) $("panel").showModal();
}
function input(key, label, value = "", required = false, list = "") {
  return (
    "<label>" +
    label +
    '<input name="' +
    key +
    '" value="' +
    e(value) +
    '" ' +
    (required ? "required " : "") +
    (list ? 'list="' + list + '"' : "") +
    "></label>"
  );
}
function area(key, label, value = "", required = false) {
  return (
    "<label>" +
    label +
    '<textarea name="' +
    key +
    '" ' +
    (required ? "required" : "") +
    ">" +
    e(value) +
    "</textarea></label>"
  );
}
function select(key, label, items, val) {
  return (
    "<label>" +
    label +
    '<select name="' +
    key +
    '">' +
    items
      .map(
        ([v, t]) =>
          '<option value="' +
          e(v) +
          '" ' +
          (v === val ? "selected" : "") +
          ">" +
          e(t) +
          "</option>",
      )
      .join("") +
    "</select></label>"
  );
}
function wrap(form, body, id = "", submit = "Guardar") {
  return (
    '<form class="form" data-form="' +
    form +
    '" data-id="' +
    e(id) +
    '">' +
    body +
    '<div class="error" role="alert"></div><div class="actions"><button class="primary" type="submit">' +
    submit +
    "</button></div></form>"
  );
}
function agentForm(id) {
  const a = getAgent(id) || {};
  const machineOpts = [
    ["", "Seleccionar equipo"],
    ...s.machines.map((m) => [m.id, machineName(m)]),
  ];
  if (a.machineId && !machineOpts.some(([v]) => v === a.machineId))
    machineOpts.push([a.machineId, a.machineId]);
  const perms = ["default", "read-only", "workspace_write", "accept-edits"];
  if (a.permissionMode && !perms.includes(a.permissionMode))
    perms.push(a.permissionMode);
  panel(
    a.id ? "Editar empleado" : "Nuevo empleado",
    wrap(
      "agent",
      input("name", "Nombre", a.name, true) +
        '<div class="cols">' +
        input("role", "Profesión o rol", a.role, true) +
        input("area", "Área", a.area, true) +
        "</div>" +
        input(
          "skills",
          "Habilidades",
          Array.isArray(a.skills) ? a.skills.join(", ") : a.skills,
        ) +
        area("instructions", "Instrucciones base", a.instructions) +
        '<div class="cols">' +
        select("machineId", "Equipo", machineOpts, a.machineId) +
        select(
          "provider",
          "Motor",
          [
            ["codex", "Codex"],
            ["claude", "Claude Code"],
            ["gemini", "Gemini CLI"],
          ],
          a.provider || "codex",
        ) +
        "</div>" +
        input("directory", "Carpeta de trabajo en ese equipo", a.directory) +
        input("profileId", "Perfil de Happier (ID opcional)", a.profileId) +
        '<div class="cols">' +
        input("model", "ID del modelo (vacío = predeterminado)", a.model) +
        input("effort", "Esfuerzo admitido por el modelo", a.effort) +
        "</div>" +
        select(
          "permissionMode",
          "Modo de permisos",
          perms.map((p) => [p, p]),
          a.permissionMode || "default",
        ) +
        '<label class="check"><input type="checkbox" name="canDelegate" ' +
        (a.canDelegate ? "checked" : "") +
        "> Puede crear empleados y delegarles trabajo</label><fieldset><legend>Documentos visibles</legend>" +
        (s.docs
          .map(
            (d) =>
              '<label class="check"><input name="docIds" type="checkbox" value="' +
              e(d.id) +
              '" ' +
              (a.docIds?.includes(d.id) ? "checked" : "") +
              ">" +
              e([d.path, d.title].filter(Boolean).join(" / ")) +
              "</label>",
          )
          .join("") ||
          '<span class="meta">Añade documentos desde Biblioteca.</span>') +
        '</fieldset><p>El rol, las instrucciones y los documentos se usan en el siguiente encargo. Los cambios de ejecución se aplican en una sesión nueva. Si guardas solo la ficha, Distrito la creará al enviar la siguiente tarea que requiera esos cambios.</p><label class="check"><input type="checkbox" name="launchNow" ' +
        (a.id ? "" : "checked") +
        "> Crear y vincular una sesión nueva al guardar</label>",
      id,
    ),
  );
}
function profile(id) {
  const a = getAgent(id);
  if (!a) return;
  const notes = s.notes.filter((n) => n.agentId === id);
  panel(
    a.name,
    '<div class="box">' +
      identity(a) +
      "<p>" +
      tag(a.provider) +
      " " +
      tag(a.status || "Disponible") +
      '</p><p class="preserve">' +
      e(a.instructions) +
      '</p><p class="meta">Equipo · ' +
      e(
        machineName(
          s.machines.find((m) => m.id === a.machineId) || { id: a.machineId },
        ) || "Sin asignar",
      ) +
      '</p><div class="actions">' +
      btn("agent", "Editar ficha", id) +
      btn("removeEmployee","Eliminar empleado",id) +
      btn("context", "Ver contexto", id) +
      (a.sessionId ? btn("introduce", "Enviar contexto", id) : "") +
      btn(
        "launch",
        a.sessionId ? "Nueva sesión" : "Crear sesión",
        id,
        "primary",
      ) +
      (a.needsSession
        ? "<p>Configuración pendiente de aplicar en una sesión nueva.</p>"
        : "") +
      (a.sessionId
        ? "<p>Sesión vinculada · " +
          e(
            s.sessions.find((x) => x.id === a.sessionId)?.title || a.sessionId,
          ) +
          "</p>"
        : "") +
      btn("bind", a.sessionId ? "Cambiar sesión" : "Vincular sesión", id) +
      (a.sessionId ? happier : "") +
      '</div><h3 class="section-gap">Tareas asignadas</h3>' +
      (s.tasks
        .filter((t) => t.agentId === id)
        .map((t) => btn("showtask", e(t.title), t.id, "textbtn"))
        .join("") || '<p class="muted">Sin tareas asignadas.</p>') +
      '<h3 class="section-gap">Memorias</h3>' +
      (notes
        .map(
          (n) =>
            '<p class="detail preserve"><time class="meta">' +
            e(stamp(n.time)) +
            "</time><br>" +
            e(n.body) +
            "</p>",
        )
        .join("") || '<p class="muted">Aún no tiene memorias.</p>') +
      "</div>" +
      wrap(
        "note",
        area("body", "Nuevo resumen de trabajo", "", true),
        id,
        "Guardar memoria",
      ),
  );
}
function taskForm(id) {
  const t = getTask(id) || {};
  panel(
    id ? "Editar tarea" : "Nueva tarea",
    wrap(
      "task",
      input("title", "Título", t.title, true) +
        select(
          "agentId",
          "Empleado",
          [["", "Elegir empleado"], ...s.agents.map((a) => [a.id, a.name])],
          t.agentId,
        ) +
        area("body", "Encargo y criterios de entrega", t.body, true)+
        '<label>Programar envío único · hora de Colombia<input type="datetime-local" name="schedule" value="'+e(t.schedule||"")+'"></label><p>Al guardar con fecha, Distrito enviará la tarea automáticamente. Espera hasta cinco minutos si el equipo o empleado está ocupado. Deja la fecha vacía para envío manual.</p>',
      id,
    ),
  );
}
function taskEvidence(t) {
  const summaries = s.notes.filter((n) => n.taskId === t.id);
  const related = s.tasks.filter(
    (x) => x.parentId === t.id || x.id === t.parentId,
  );
  const results = summaries
    .map((n) => '<p class="detail preserve">' + e(n.body) + "</p>")
    .join("");
  const links = related
    .map((x) =>
      btn("showtask", e(x.title) + " · " + e(x.status), x.id, "textbtn"),
    )
    .join("");
  return (
    (results ? "<h3>Resultado registrado</h3>" + results : "") +
    (links ? "<h3>Delegación</h3>" + links : "")
  );
}
function showTask(id) {
  const t = getTask(id);
  panel(
    t.title,
    '<div class="box">' +
      tag(t.status) +
      '<p class="meta">Asignada a ' +
      e(who(t.agentId)) +
      '</p><p class="preserve">' +
      e(t.body) +
      "</p>" +
      taskEvidence(t) +
      '<p>'+taskTiming(t)+'</p>'+
      (t.status === "revisar"
        ? "<p>Comprueba en Happier si llegó el encargo antes de reintentarlo.</p>" +
          btn("dispatch", "Reintentar envío", id, "primary")
        : "") +
      '<div class="actions">' +
      (t.status === "pendiente"
        ? btn("task", "Editar", id) +
          btn("dispatch", t.schedule?"Enviar ahora":"Enviar al agente", id, "primary")
        : "") +
      (["enviada", "revisar"].includes(t.status)
        ? btn("complete", "Marcar completada", id)
        : "") +
      "</div></div>",
  );
}
function docForm(id) {
  const d = getDoc(id) || {};
  panel(
    id ? "Editar documento" : "Nuevo documento",
    wrap(
      "doc",
      select(
        "folderId",
        "Carpeta",
        folderOptions(),
        d.folderId ?? (d.id ? "" : currentFolder),
      ) +
        input("title", "Título", d.title, true) +
        '<label>Importar un archivo de texto<input id="docFile" type="file" accept=".txt,.md,.csv,.json,.yaml,.yml,.log,text/plain,text/markdown"></label>' +
        area("body", "Texto disponible para agentes", d.body, !d.filename),
      id,
    ),
  );
}
function showDoc(id) {
  const d = getDoc(id);
  panel(
    d.title,
    '<div class="box"><p class="preserve">' +
      e(d.body) +
      "</p>" +
      (d.filename
        ? '<a class="button" href="/api/download/' +
          e(d.id) +
          '">Descargar original</a><p>Los agentes consultan el texto de la ficha. Para documentos sin texto importado, añade un resumen o transcripción.</p>'
        : "") +
      btn("doc", "Editar o mover", id) +
      "</div>",
  );
}
function bind(id) {
  const a = getAgent(id);
  panel(
    "Vincular sesión",
    wrap(
      "bind",
      "<p>Una sesión existente conserva su modelo, carpeta y permisos de Happier. La configuración de la ficha se aplica al crear sesiones nuevas.</p>" +
        select(
          "sessionId",
          "Sesión de Happier",
          [
            ["", "Sin sesión vinculada"],
            ...s.sessions.map((x) => [
              x.id,
              sessionName(x) + " · " + x.id.slice(0, 8),
            ]),
          ],
          a.sessionId,
        ),
      id,
      "Vincular",
    ),
  );
}
async function change(path, data) {
  await api(path, data);
  await load(true);
}
async function refresh() {
  if (refreshing) return;
  refreshing = true;
  $("refresh").disabled = true;
  try {
    await change("refresh", {});
    notice("Consulta de Happier actualizada");
  } catch (err) {
    notice(err.message);
  } finally {
    refreshing = false;
    $("refresh").disabled = false;
  }
}
document.addEventListener("click", async (ev) => {
  const b = ev.target.closest("[data-act]");
  if (!b) return;
  const { act, id } = b.dataset;
  if (act === "upload") {
    uploadFiles();
    return;
  }
  if (act === "nav" || act === "openFolder") {
    remember();
    if (act === "nav") page = id;
    else currentFolder = id;
    history.pushState({ page, currentFolder, stack: [] }, "");
    render();
    return;
  }
  if (Object.hasOwn(screens, act)) {
    visit(act, id);
    return;
  }
  b.disabled = true;
  try {
    if(act==="removeEmployee"){
      const name=getAgent(id)?.name;
      if(!name || !window.confirm("¿Eliminar a "+name+" de Distrito? Se conservarán las tareas y memorias históricas. Su sesión de Happier seguirá disponible por separado."))return;
      await change(act,{id});
      history.go(-stack.length);
      notice("Empleado eliminado");
      return;
    }
    await change(act === "read" ? "inbox" : act, { id });
    if (act === "launch" || act === "introduce") {
      if (stack.at(-1)?.act === "profile") profile(id);
      else visit("profile", id);
    } else if (act !== "read") showTask(id);
    notice("Cambio guardado");
  } catch (err) {
    notice(err.message);
    if ($("panel").open) {
      const msg = document.createElement("p");
      msg.className = "error box";
      msg.textContent = err.message;
      $("modalBody").append(msg);
    }
  } finally {
    b.disabled = false;
  }
});
document.addEventListener("submit", async (ev) => {
  ev.preventDefault();
  const form = ev.target,
    kind = form.dataset.form,
    id = form.dataset.id,
    fd = new FormData(form),
    data = Object.fromEntries(fd);
  if (id) data.id = id;
  if (kind === "agent") {
    data.canDelegate = fd.has("canDelegate");
    data.docIds = fd.getAll("docIds");
  }
  if (kind === "note") {
    delete data.id;
    data.agentId = id;
  }
  if (kind === "task" && !data.agentId) {
    form.querySelector(".error").textContent =
      "Selecciona el empleado que recibirá la tarea.";
    return;
  }
  const submit = form.querySelector("[type=submit]");
  submit.disabled = true;
  try {
    if (kind === "agent") {
      const saved = await api(kind, data);
      form.dataset.id = saved.id;
      await load(true);
      if (fd.has("launchNow")) {
        try {
          await change("launch", { id: saved.id });
        } catch (err) {
          throw Error("Ficha guardada. " + err.message);
        }
      }
      form.dataset.saved = "true";
      drafts.delete(stack.at(-1)?.key);
      if (stack.at(-2)?.act === "profile" && stack.at(-2).id === saved.id)
        history.back();
      else visit("profile", saved.id, true);
      notice(
        fd.has("launchNow") ? "Sesión creada y vinculada" : "Ficha guardada",
      );
      return;
    }
    await change(kind, data);
    form.dataset.saved = "true";
    drafts.delete(stack.at(-1)?.key);
    if (kind === "company") return notice("Guardado");
    if (kind === "note") profile(id);
    else history.back();
    notice("Guardado");
  } catch (err) {
    form.querySelector(".error").textContent = err.message;
  } finally {
    submit.disabled = false;
  }
});
$("close").onclick = () => history.go(-stack.length);
$("refresh").onclick = refresh;
$("refresh").innerHTML = icon("refresh") + "Actualizar";
load(true).catch((err) => {
  $("content").textContent = "No se pudo cargar la oficina. " + err.message;
});
setInterval(() => {
  if (!document.hidden)
    load().catch((err) => {
      $("connection").textContent = "Servidor local desconectado";
      $("lamp").classList.remove("ok");
    });
}, 8000);

document.addEventListener("change", async (ev) => {
  if (ev.target.id !== "docFile") return;
  const file = ev.target.files[0],
    form = ev.target.closest("form");
  if (!file) return;
  try {
    if (file.size > 64000)
      throw Error("El documento supera el límite de 16.000 caracteres.");
    const text = await file.text();
    if (text.includes("\0") || text.length > 16000)
      throw Error("Selecciona texto con hasta 16.000 caracteres.");
    form.elements.body.value = text;
    if (!form.elements.title.value) form.elements.title.value = file.name;
    form.querySelector(".error").textContent = "";
  } catch (err) {
    form.querySelector(".error").textContent = err.message;
  }
});
