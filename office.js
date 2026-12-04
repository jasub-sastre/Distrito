/* Isometric floor plan. Coordinates are in floor tiles; z is height in tiles. */
const tileX = 35,
  tileY = 17,
  tileZ = 33;
const project = (x, y, z = 0) => [(x - y) * tileX, (x + y) * tileY - z * tileZ];
const palettes = [
  ["#a5c9bd", "#609687", "#326b68"],
  ["#b9acd5", "#897ca6", "#665476"],
  ["#e8b68d", "#c1815d", "#956346"],
  ["#a6bddb", "#708caa", "#526b89"],
];

function layout(agents) {
  const areas = new Map();
  for (const agent of agents) {
    const area = String(agent.area || "Equipo").trim() || "Equipo";
    if (!areas.has(area)) areas.set(area, []);
    areas.get(area).push(agent);
  }
  const rooms = [];
  for (const [area, people] of areas) {
    for (let n = 0; n < people.length; n += 2)
      rooms.push({ area, people: people.slice(n, n + 2) });
  }
  while (rooms.length < 3) rooms.push({ area: "", people: [] });
  rooms.push({ lounge: true });
  const columns = Math.ceil(Math.sqrt(rooms.length));
  return { rooms, columns, rows: Math.ceil(rooms.length / columns) };
}

function painter(ctx) {
  const poly = (pts, fill, outline) => {
    ctx.beginPath();
    pts.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)));
    ctx.closePath();
    ctx.fillStyle = fill;
    ctx.fill();
    if (outline) {
      ctx.strokeStyle = outline;
      ctx.lineWidth = 0.8;
      ctx.stroke();
    }
  };
  const face = (pts, fill, outline) =>
    poly(
      pts.map((p) => project(...p)),
      fill,
      outline,
    );
  const block = (x, y, z, w, d, h, top, left, right) => {
    face(
      [
        [x, y + d, z],
        [x + w, y + d, z],
        [x + w, y + d, z + h],
        [x, y + d, z + h],
      ],
      left,
    );
    face(
      [
        [x + w, y, z],
        [x + w, y + d, z],
        [x + w, y + d, z + h],
        [x + w, y, z + h],
      ],
      right,
    );
    face(
      [
        [x, y, z + h],
        [x + w, y, z + h],
        [x + w, y + d, z + h],
        [x, y + d, z + h],
      ],
      top,
    );
  };
  const line = (a, b, color, width = 1) => {
    const p = project(...a),
      q = project(...b);
    ctx.beginPath();
    ctx.moveTo(...p);
    ctx.lineTo(...q);
    ctx.strokeStyle = color;
    ctx.lineWidth = width;
    ctx.stroke();
  };
  function shadow(x, y, w, d) {
    face(
      [
        [x, y, 0.012],
        [x + w, y, 0.012],
        [x + w, y + d, 0.012],
        [x, y + d, 0.012],
      ],
      "#253e4830",
    );
  }
  function plant(x, y, z = 0, size = 1) {
    const s = size;
    block(
      x - 0.23 * s,
      y - 0.23 * s,
      z,
      0.46 * s,
      0.46 * s,
      0.4 * s,
      "#d6c4ab",
      "#b6a48b",
      "#8d7e71",
    );
    block(
      x - 0.27 * s,
      y - 0.27 * s,
      z + 0.36 * s,
      0.54 * s,
      0.54 * s,
      0.12 * s,
      "#e4d3b8",
      "#cfbea2",
      "#a99c86",
    );
    block(
      x - 0.18 * s,
      y - 0.18 * s,
      z + 0.48 * s,
      0.36 * s,
      0.36 * s,
      0.035 * s,
      "#53563e",
      "#53563e",
      "#53563e",
    );
    const [cx, cy] = project(x, y, z + 0.45 * s);
    const leaves = [
      [-9, -18],
      [-13, -7],
      [-2, -26],
      [10, -22],
      [14, -10],
      [3, -16],
      [-5, -13],
    ];
    leaves.forEach(([ex, ey], i) => {
      const ex1 = ex * s,
        ey1 = ey * s;
      poly(
        [
          [cx, cy],
          [cx + ex1 * 0.6 - 3 * s, cy + ey1 * 0.5],
          [cx + ex1, cy + ey1],
          [cx + ex1 * 0.65 + 3 * s, cy + ey1 * 0.55],
        ],
        [
          "#55816e",
          "#73a98a",
          "#688e6e",
          "#407e72",
          "#82a988",
          "#4d8b7a",
          "#92b68e",
        ][i],
      );
    });
  }
  function desk(x, y, palette, occupied) {
    shadow(x + 0.08, y + 0.18, 1.72, 1.04);
    for (const [lx, ly] of [
      [0, 0],
      [1.42, 0],
      [0, 0.68],
      [1.42, 0.68],
    ])
      block(
        x + lx + 0.1,
        y + ly + 0.1,
        0,
        0.1,
        0.1,
        0.78,
        "#78695e",
        "#776b61",
        "#5d5855",
      );
    block(x, y, 0.78, 1.75, 1, 0.13, "#e0b990", "#cb9c76", "#ad8268");
    for (let i = 1; i < 4; i++)
      line(
        [x + 0.04, y + i * 0.22, 0.916],
        [x + 1.7, y + i * 0.22, 0.916],
        "#d5aa81",
        0.65,
      );
    block(
      x + 0.59,
      y + 0.36,
      0.92,
      0.38,
      0.2,
      0.04,
      "#7a8588",
      "#606e74",
      "#485761",
    );
    block(
      x + 0.73,
      y + 0.39,
      0.96,
      0.09,
      0.09,
      0.15,
      "#9aa6a2",
      "#718587",
      "#536b70",
    );
    block(
      x + 0.23,
      y + 0.31,
      1.08,
      1.12,
      0.09,
      0.61,
      "#546571",
      "#314450",
      "#283640",
    );
    const yy = y + 0.405;
    face(
      [
        [x + 0.28, yy, 1.14],
        [x + 1.29, yy, 1.14],
        [x + 1.29, yy, 1.63],
        [x + 0.28, yy, 1.63],
      ],
      "#203945",
    );
    for (const [n, len] of occupied
      ? [
          [0, 0.62],
          [1, 0.36],
          [2, 0.49],
          [3, 0.26],
        ]
      : [])
      line(
        [x + 0.38, yy, 1.55 - n * 0.085],
        [x + 0.38 + len, yy, 1.55 - n * 0.085],
        n % 2 ? "#9abdc4" : palette[0],
        1.2,
      );
    block(
      x + 0.33,
      y + 0.65,
      0.92,
      0.75,
      0.22,
      0.035,
      "#525f68",
      "#535e67",
      "#45525e",
    );
    block(
      x + 1.24,
      y + 0.68,
      0.92,
      0.11,
      0.15,
      0.04,
      "#718181",
      "#5d6c72",
      "#4e6064",
    );
    block(
      x + 1.5,
      y + 0.19,
      0.92,
      0.13,
      0.13,
      0.15,
      palette[0],
      palette[1],
      palette[2],
    );
  }
  function chair(x, y, p) {
    block(
      x + 0.22,
      y + 0.22,
      0.03,
      0.28,
      0.28,
      0.4,
      "#637479",
      "#50626b",
      "#43505b",
    );
    block(x, y, 0.43, 0.72, 0.62, 0.14, p[0], p[1], p[2]);
    block(x, y + 0.54, 0.5, 0.72, 0.1, 0.42, p[0], p[1], p[2]);
  }
  function avatar(x, y, person, p, index) {
    const code = Array.from(String(person.id)).reduce(
      (v, c) => (v * 31 + c.codePointAt(0)) >>> 0,
      0,
    );
    const skin = ["#c58d6e", "#e8b99a", "#936854", "#d5a380"][code % 4];
    const hair = ["#373b45", "#6b554e", "#544555", "#a27758"][code % 4];
    block(x + 0.12, y + 0.03, 0.54, 0.48, 0.39, 0.58, p[0], p[1], p[2]);
    block(x + 0.2, y + 0.06, 1.11, 0.34, 0.32, 0.35, skin, skin, skin);
    block(x + 0.16, y + 0.04, 1.39, 0.42, 0.38, 0.14, hair, hair, hair);
    block(x + 0.16, y + 0.31, 1.23, 0.42, 0.11, 0.18, hair, hair, hair);
    block(x + 0.03, y - 0.08, 0.88, 0.15, 0.29, 0.15, p[0], p[1], p[2]);
    block(x + 0.53, y - 0.07, 0.88, 0.15, 0.28, 0.15, p[0], p[1], p[2]);
    return { person, p, index, at: project(x + 0.35, y + 0.2, 1.65) };
  }
  function lounge(x, y) {
    shadow(x + 0.5, y + 0.6, 3.4, 2.7);
    block(
      x + 0.5,
      y + 0.65,
      0.005,
      3.4,
      2.7,
      0.02,
      "#adbcad",
      "#9cae9f",
      "#9cae9f",
    );
    for (let i = 0; i < 7; i++)
      line(
        [x + 0.6, y + 0.83 + i * 0.34, 0.03],
        [x + 3.8, y + 0.83 + i * 0.34, 0.03],
        "#c5cec0",
        1.4,
      );
    block(
      x + 0.65,
      y + 0.8,
      0.1,
      2.4,
      0.96,
      0.44,
      "#b4c7bd",
      "#92ada0",
      "#77998c",
    );
    block(
      x + 0.62,
      y + 0.74,
      0.48,
      2.44,
      0.27,
      0.48,
      "#c6d6cb",
      "#a4c1b1",
      "#8ca99b",
    );
    for (let i = 0; i < 2; i++)
      block(
        x + 0.8 + i * 1.04,
        y + 1.02,
        0.52,
        1,
        0.59,
        0.13,
        "#c9d7c9",
        "#acbfaf",
        "#98ae9e",
      );
    for (const off of [0, 2.3])
      block(
        x + 0.56 + off,
        y + 0.82,
        0.44,
        0.23,
        0.91,
        0.32,
        "#becfc0",
        "#a5bdab",
        "#8da497",
      );
    block(
      x + 1.35,
      y + 2.05,
      0.05,
      0.93,
      0.53,
      0.32,
      "#836e61",
      "#806e62",
      "#695c56",
    );
    block(
      x + 1.1,
      y + 1.9,
      0.37,
      1.42,
      0.83,
      0.12,
      "#d6b38b",
      "#bd976f",
      "#ac8067",
    );
    block(
      x + 1.29,
      y + 2.11,
      0.5,
      0.42,
      0.26,
      0.06,
      "#6d9394",
      "#4f757a",
      "#45696e",
    );
    plant(x + 3.56, y + 1.18, 0, 0.8);
  }
  return { face, block, line, plant, desk, chair, avatar, lounge };
}

/** Draw a selectable floor plan; returns a function which detaches all listeners. */
export function drawOffice(canvas, agents = [], onSelect = () => {}) {
  const ctx = canvas.getContext("2d");
  if (!ctx) return () => {};
  const { rooms, columns, rows } = layout(agents);
  const size = 4.7,
    w = columns * size,
    h = rows * size;
  const { face, block, line, plant, desk, chair, avatar, lounge } =
    painter(ctx);
  let targets = [],
    hover = null,
    focus = 0,
    disposed = false;
  canvas.tabIndex = 0;
  canvas.setAttribute("role", "group");
  function render() {
    if (disposed) return;
    const cw = canvas.clientWidth,
      ch = canvas.clientHeight;
    if (!cw || !ch) return;
    const dpi = Math.min(devicePixelRatio || 1, 2);
    const pw = Math.round(cw * dpi),
      ph = Math.round(ch * dpi);
    if (canvas.width !== pw || canvas.height !== ph) {
      canvas.width = pw;
      canvas.height = ph;
    }
    ctx.setTransform(dpi, 0, 0, dpi, 0, 0);
    ctx.clearRect(0, 0, cw, ch);
    const scale = Math.min(
      (cw - 24) / ((w + h) * tileX + 36),
      (ch - 20) / ((w + h) * tileY + 105),
    );
    if (scale <= 0) return;
    const ox = cw / 2 + ((h - w) * tileX * scale) / 2,
      oy = (ch - ((w + h) * tileY + 14) * scale) / 2 + 36 * scale;
    ctx.translate(ox, oy);
    ctx.scale(scale, scale);
    const plate = [
      [0, 0, 0],
      [w, 0, 0],
      [w, h, 0],
      [0, h, 0],
    ];
    face(
      plate.map(([x, y]) => [x + 0.16, y + 0.18, -0.27]),
      "#13273638",
    );
    block(0, 0, -0.36, w, h, 0.36, "#dfd9cf", "#586575", "#394c60");
    // Tile seams remain subtle beneath each department's furniture.
    for (let x = 0; x < w; x += size / 4)
      line([x, 0, 0.01], [x, h, 0.01], "#c8c3b9", 0.65);
    for (let y = 0; y < h; y += size / 4)
      line([0, y, 0.01], [w, y, 0.01], "#c8c3b9", 0.65);
    block(-0.13, 0, 0, 0.13, h, 1.85, "#bdd3d0", "#a3bbb8", "#91abae");
    block(0, -0.13, 0, w, 0.13, 1.85, "#d8e4da", "#d1dfd4", "#9ab4ae");
    for (let x = 0.4; x < w - 1; x += 1.9) {
      block(x, 0.001, 0.85, 1.5, 0.05, 0.81, "#7c949d", "#7f999f", "#6e8d94");
      face(
        [
          [x + 0.06, 0.056, 0.91],
          [x + 1.44, 0.056, 0.91],
          [x + 1.44, 0.056, 1.59],
          [x + 0.06, 0.056, 1.59],
        ],
        "#b5d6dd",
      );
      line([x + 0.78, 0.06, 0.91], [x + 0.78, 0.06, 1.59], "#79979e", 1.8);
      line([x + 0.18, 0.06, 0.98], [x + 0.5, 0.06, 1.5], "#d2e7e6", 1.8);
    }
    for (let y = 0.23; y < h - 0.9; y += size) {
      block(
        0.01,
        y + 0.17,
        0.72,
        0.12,
        1.43,
        0.1,
        "#d3af85",
        "#9e846c",
        "#ba987a",
      );
      for (let i = 0; i < 6; i++)
        block(
          0.03,
          y + 0.3 + i * 0.17,
          0.82,
          0.11,
          0.11,
          0.26 + (i % 3) * 0.07,
          ["#d2ac82", "#749c90", "#788ca1"][i % 3],
          "#8c958c",
          ["#b88866", "#6b8c82", "#6b8096"][i % 3],
        );
    }
    const sprites = [],
      labels = [];
    rooms.forEach((room, i) => {
      const x = (i % columns) * size,
        y = Math.floor(i / columns) * size,
        p = palettes[i % palettes.length];
      if (room.lounge) {
        sprites.push({ depth: x + y + 3, draw: () => lounge(x, y) });
        return;
      }
      face(
        [
          [x + 0.25, y + 0.3, 0.02],
          [x + 4.4, y + 0.3, 0.02],
          [x + 4.4, y + 3.55, 0.02],
          [x + 0.25, y + 3.55, 0.02],
        ],
        p[0] + "58",
      );
      for (let k = 0; k < 2; k++) {
        const dx = x + 0.3 + k * 2.04,
          dy = y + 1.1;
        sprites.push({
          depth: dx + dy + 1.2,
          draw: () => desk(dx, dy, p, Boolean(room.people[k])),
        });
        sprites.push({
          depth: dx + dy + 2.16,
          draw: () => {
            chair(dx + 0.38, dy + 1.14, p);
            if (room.people[k])
              labels.push(avatar(dx + 0.38, dy + 1.11, room.people[k], p, i));
          },
        });
      }
      sprites.push({
        depth: x + y + 0.85,
        draw: () => plant(x + 0.45, y + 0.4, 0, 0.78),
      });
      if (room.area) {
        const [ax, ay] = project(x + 2.28, y + 3.96, 0.04);
        ctx.save();
        ctx.translate(ax, ay);
        ctx.transform(1, 0.48, -0.35, 0.8, 0, 0);
        ctx.fillStyle = "#44535c";
        ctx.font = "bold 11px system-ui";
        ctx.textAlign = "center";
        ctx.fillText(room.area.toLocaleUpperCase(), 0, 0, 113);
        ctx.restore();
      }
    });
    sprites.sort((a, b) => a.depth - b.depth).forEach((s) => s.draw());
    ctx.setTransform(dpi, 0, 0, dpi, 0, 0);
    targets = labels.map(({ person, at, p }) => {
      const x = ox + at[0] * scale,
        y = oy + at[1] * scale;
      const active =
        hover === person.id ||
        (document.activeElement === canvas && agents[focus]?.id === person.id);
      const label = String(person.name || "Agente"),
        state = String(person.status || "");
      const text = active && state ? label + " · " + state : label;
      const attention =
        /atención|permiso|apr[ou]b|pendiente|blocked|bloque|espera|waiting|cola|queued/i.test(
          state,
        );
      const offline = /desconect|offline|error|fall/i.test(state);
      const mark = offline ? "×" : attention ? "!" : "";
      ctx.font = "600 12px system-ui";
      const bw = Math.min(
        cw - 12,
        ctx.measureText(text).width + 15 + (mark ? 14 : 0),
      );
      const left = Math.max(6, Math.min(cw - bw - 6, x - bw / 2)),
        top = y - 22;
      ctx.fillStyle = active ? "#183b40" : "#fcfcf5";
      ctx.strokeStyle = active ? "#8cc8b2" : p[1];
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.roundRect(left, top, bw, 19, 5);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = active ? "#fff" : "#223b3c";
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      if (mark) {
        ctx.fillStyle = offline ? "#82434b" : "#8a5712";
        ctx.beginPath();
        ctx.arc(left + 10, top + 9.5, 6.4, 0, 2 * Math.PI);
        ctx.fill();
        ctx.fillStyle = "white";
        ctx.fillText(mark, left + 10, top + 9.5);
      }
      ctx.fillStyle = active ? "#fff" : "#223b3c";
      ctx.fillText(
        text,
        left + bw / 2 + (mark ? 7 : 0),
        top + 9.5,
        bw - (mark ? 22 : 8),
      );
      return {
        id: person.id,
        left: Math.min(left, x - 12 * scale),
        right: Math.max(left + bw, x + 12 * scale),
        top,
        bottom: y + 40 * scale,
      };
    });
    canvas.setAttribute(
      "aria-label",
      agents.length
        ? "Oficina. Usa las flechas para elegir y Enter para abrir. " +
            agents[focus]?.name
        : "Oficina sin agentes",
    );
  }
  const hit = (e) => {
    const r = canvas.getBoundingClientRect(),
      x = e.clientX - r.left,
      y = e.clientY - r.top;
    return targets.findLast(
      (t) => x >= t.left && x <= t.right && y >= t.top && y <= t.bottom,
    );
  };
  function move(e) {
    const id = hit(e)?.id ?? null;
    if (id !== hover) {
      hover = id;
      canvas.style.cursor = id ? "pointer" : "";
      render();
    }
  }
  function leave() {
    hover = null;
    canvas.style.cursor = "";
    render();
  }
  function click(e) {
    const t = hit(e);
    if (t) onSelect(t.id);
  }
  function key(e) {
    if (!agents.length) return;
    if (e.key === "Enter" || e.key === " ") {
      e.preventDefault();
      onSelect(agents[focus].id);
      return;
    }
    const d = { ArrowRight: 1, ArrowDown: 1, ArrowUp: -1, ArrowLeft: -1 }[
      e.key
    ];
    if (d) {
      e.preventDefault();
      focus = (focus + d + agents.length) % agents.length;
      render();
    }
  }
  const events = {
    pointermove: move,
    pointerleave: leave,
    click,
    keydown: key,
    focus: render,
    blur: render,
  };
  for (const [name, fn] of Object.entries(events))
    canvas.addEventListener(name, fn);
  const observer = new ResizeObserver(render);
  observer.observe(canvas);
  render();
  return () => {
    disposed = true;
    observer.disconnect();
    canvas.style.cursor = "";
    for (const [name, fn] of Object.entries(events))
      canvas.removeEventListener(name, fn);
  };
}
