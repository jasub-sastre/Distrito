import { execFile } from "node:child_process";
import { existsSync } from "node:fs";
import { homedir } from "node:os";
import { join } from "node:path";
import { createRequire } from "node:module";
import { promisify } from "node:util";

const execute = promisify(execFile);
const relativeCli = "node_modules/@happier-dev/cli/bin/happier.mjs";
const cli =
  process.env.HAPPIER_CLI_PATH ||
  [
    join(
      homedir(),
      "Desktop/MY NORMAL STUFF/Work/Software/Happier",
      relativeCli,
    ),
    join(process.env.APPDATA || homedir(), "npm", relativeCli),
  ].find(existsSync);

function cliPath() {
  if (!cli || !existsSync(cli))
    throw new Error(
      "Configura HAPPIER_CLI_PATH con la ruta completa a happier.mjs.",
    );
  return cli;
}

function checked(data) {
  if (data?.ok === false)
    throw new Error(
      data.error?.message ||
        data.error?.code ||
        data.errorMessage ||
        data.errorCode ||
        "Happier rechazó la operación.",
    );
  if (
    data?.approvalRequestId ||
    data?.type === "approval_request_created" ||
    data?.kind === "approval_request_created"
  ) {
    throw new Error("La acción requiere aprobación en Happier.");
  }
  return data;
}

async function run(args) {
  const path = cliPath();
  let stdout;
  try {
    ({ stdout } = await execute(process.execPath, [path, ...args, "--json"], {
      windowsHide: true,
      timeout: 90_000,
      maxBuffer: 8 * 1024 * 1024,
    }));
  } catch (e) {
    // execFile's default message includes command arguments, which may contain private prompts.
    if (!e.stdout?.trim())
      throw new Error(
        e.killed
          ? "Happier agotó el tiempo de espera."
          : "No se pudo ejecutar Happier. Comprueba la CLI y la conexión.",
      );
    stdout = e.stdout;
  }
  let envelope;
  try {
    envelope = JSON.parse(stdout);
  } catch {
    throw new Error(
      "La CLI devolvió una respuesta que no se pudo interpretar.",
    );
  }
  checked(envelope);
  return checked(envelope.data);
}

// Validate positional arguments so that user input is never parsed as a CLI option.
function value(raw, label) {
  if (
    typeof raw !== "string" ||
    !raw.trim() ||
    raw.startsWith("-") ||
    raw.includes("\0")
  ) {
    throw new Error("Valor inválido para " + label);
  }
  return raw;
}

export async function listSessions() {
  const sessions = [];
  const cursors = new Set();
  let cursor;
  do {
    const args = ["session", "list", "--limit", "100"];
    if (cursor) args.push("--cursor", cursor);
    const page = await run(args);
    if (!Array.isArray(page?.sessions))
      throw new Error("Happier no devolvió una lista de sesiones.");
    for (const s of page.sessions)
      sessions.push({
        id: s.id,
        title: s.title || s.id,
        machineId: s.machineId,
        host: s.host,
        path: s.path,
        active: s.active,
        pendingCount: s.pendingCount,
        updatedAt: s.updatedAt,
        provider: s.agentId,
        permissionCount: s.pendingPermissionRequestCount,
      });
    cursor = page.hasNext && page.nextCursor;
    if (cursor && cursors.has(cursor))
      throw new Error("Happier repitió un cursor de paginación.");
    cursors.add(cursor);
  } while (cursor);
  return sessions;
}

export async function listMachines() {
  // machines.list does not require an existing session. Use the SDK bundled with the installed CLI.
  const path = cliPath();
  const require = createRequire(path);
  const { Client } = require("@modelcontextprotocol/sdk/client/index.js");
  const {
    StdioClientTransport,
  } = require("@modelcontextprotocol/sdk/client/stdio.js");
  const client = new Client({ name: "oficina-local", version: "1.0.0" });
  try {
    await client.connect(
      new StdioClientTransport({
        command: process.execPath,
        args: [path, "mcp", "serve"],
        env: process.env,
        stderr: "ignore",
      }),
    );
    const result = await client.callTool({
      name: "action_execute",
      arguments: { actionId: "machines.list", input: { limit: 100 } },
    });
    const body = JSON.parse(
      result.content.find((block) => block.type === "text")?.text || "{}",
    );
    checked(body);
    const inventory = checked(body.result || body.data || body);
    if (result.isError || !Array.isArray(inventory.items))
      throw new Error("Happier no devolvió el inventario de equipos.");
    return inventory.items.map((m) => ({
      id: m.machineId,
      name: m.label,
      online: m.daemonRunning,
    }));
  } finally {
    await client.close();
  }
}

export async function history(sessionId) {
  const data = await run([
    "session",
    "history",
    value(sessionId, "sesión"),
    "--limit",
    "100",
    "--format",
    "compact",
  ]);
  if (!Array.isArray(data.messages))
    throw new Error("Happier no devolvió el historial.");
  return data.messages.map((m) => ({
    id: m.id,
    role: m.role,
    text: m.text || "",
    time: m.createdAt,
    kind: m.kind,
  }));
}

export async function pendingRequestsCount(sessionId) {
  const data = await run(["session", "status", value(sessionId, "sesión")]);
  return data.agentState?.pendingRequestsCount ?? null;
}

export async function sendMessage(sessionId, text, localId) {
  const args = [
    "session",
    "send",
    value(sessionId, "sesión"),
    value(text, "mensaje"),
  ];
  if (localId)
    args.push("--local-id", value(localId, "identificador de mensaje"));
  const data = await run(args);
  if (!data?.localId)
    throw new Error("Happier no confirmó la recepción del mensaje.");
  return { sessionId: data.sessionId, localId: data.localId };
}

export async function spawnSession(opts) {
  const args = [
    "session",
    "create",
    "--machine-id",
    value(opts.machineId, "equipo"),
    "--path",
    value(opts.directory, "carpeta"),
    "--backend",
    value(opts.provider, "motor"),
    "--mcp-selection-json",
    JSON.stringify({ v: 1, happierToolsEnabled: opts.canDelegate === true }),
  ];
  const flags = {
    model: "--model",
    effort: "--reasoning-effort",
    permissionMode: "--permission-mode",
    title: "--title",
    prompt: "--prompt",
    attemptId: "--spawn-attempt-id",
    profileId: "--launch-profile",
  };
  for (const [key, flag] of Object.entries(flags))
    if (opts[key]) args.push(flag, value(opts[key], key));
  const data = await run(args);
  const sessionId = data.session?.id || data.session?.sessionId;
  if (!sessionId)
    throw new Error(
      "Happier no confirmó el identificador de la sesión creada. Comprueba el panel antes de reintentar.",
    );
  return { sessionId };
}

export async function respondPermission(sessionId, requestId, decision) {
  if (!["allow", "deny"].includes(decision))
    throw new Error("La decisión debe ser allow o deny.");
  value(sessionId, "sesión");
  value(requestId, "solicitud");
  const data = await run([
    "session",
    "actions",
    "execute",
    sessionId,
    "session.permission.respond",
    "--input-json",
    JSON.stringify({ sessionId, requestId, decision }),
  ]);
  return checked(data.result);
}
