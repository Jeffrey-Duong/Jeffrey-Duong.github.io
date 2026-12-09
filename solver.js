/* =====================================================================
   JEFFREY DUONG · ePORTFOLIO · solver.js  (FEM Solver page only)
   ---------------------------------------------------------------------
   Part 1: the engine. A straight port of my MATLAB "2D Truss + Frame
           FEM solver" (assets/docs/fem_solver.m). Same DOF numbering,
           same element matrices, same inclined-support trick, same
           sign conventions. Units: kN, m, kN·m, kPa.
   Part 2: the interactive editor (draw, drag, pull, break things).
   ✏️  Presets, materials and sections are near the top of Part 2.
   ===================================================================== */

/* =====================================================================
   PART 1 · ENGINE
   nodes: [{ x, y, sup: {fx, fy, fr, alpha} | null, load: {fx, fy, mz} | null }]
   elems: [{ a, b, frame: bool, EA, EI }]        (a, b = node indices)
   ===================================================================== */
function femSolve(nodes, elems) {
  const nn = nodes.length, ne = elems.length;

  // DOF numbering: frame nodes get 3 DOFs (u, v, rot); truss-only nodes get 2
  const hasRot = new Array(nn).fill(false);
  for (const e of elems) if (e.frame) { hasRot[e.a] = true; hasRot[e.b] = true; }
  const first = []; let ndof = 0;
  for (let i = 0; i < nn; i++) { first.push(ndof); ndof += hasRot[i] ? 3 : 2; }
  const dofNode = [], dofType = [];
  for (let i = 0; i < nn; i++) for (let j = 0; j < (hasRot[i] ? 3 : 2); j++) { dofNode.push(i); dofType.push(j); }

  // Assemble global stiffness matrix
  const K = new Float64Array(ndof * ndof), F = new Float64Array(ndof);
  const store = [];
  for (const e of elems) {
    const p1 = nodes[e.a], p2 = nodes[e.b];
    const dx = p2.x - p1.x, dy = p2.y - p1.y, L = Math.hypot(dx, dy), c = dx / L, s = dy / L;
    let k, T, dofs;
    if (e.frame) {
      const EA = e.EA, EI = e.EI, L2 = L * L, L3 = L2 * L;
      k = [[ EA / L, 0, 0, -EA / L, 0, 0],
           [0, 12 * EI / L3, 6 * EI / L2, 0, -12 * EI / L3, 6 * EI / L2],
           [0, 6 * EI / L2, 4 * EI / L, 0, -6 * EI / L2, 2 * EI / L],
           [-EA / L, 0, 0, EA / L, 0, 0],
           [0, -12 * EI / L3, -6 * EI / L2, 0, 12 * EI / L3, -6 * EI / L2],
           [0, 6 * EI / L2, 2 * EI / L, 0, -6 * EI / L2, 4 * EI / L]];
      T = [[c, s, 0, 0, 0, 0], [-s, c, 0, 0, 0, 0], [0, 0, 1, 0, 0, 0],
           [0, 0, 0, c, s, 0], [0, 0, 0, -s, c, 0], [0, 0, 0, 0, 0, 1]];
      dofs = [first[e.a], first[e.a] + 1, first[e.a] + 2, first[e.b], first[e.b] + 1, first[e.b] + 2];
    } else {
      k = [[e.EA / L, -e.EA / L], [-e.EA / L, e.EA / L]];
      T = [[c, s, 0, 0], [0, 0, c, s]];
      dofs = [first[e.a], first[e.a] + 1, first[e.b], first[e.b] + 1];
    }
    const kg = matMul(transpose(T), matMul(k, T));       // T' * k * T
    for (let i = 0; i < dofs.length; i++) for (let j = 0; j < dofs.length; j++) K[dofs[i] * ndof + dofs[j]] += kg[i][j];
    store.push({ k, T, dofs, L, c, s, dx, dy });
  }

  // Load vector (moments only count at nodes that have a rotation DOF, as in MATLAB)
  nodes.forEach((n, i) => {
    if (!n.load) return;
    F[first[i]] += n.load.fx || 0; F[first[i] + 1] += n.load.fy || 0;
    if (hasRot[i]) F[first[i] + 2] += n.load.mz || 0;
  });

  // Supports: rotate that node's (u, v) by alpha, then fix along the rotated axes
  const fixed = new Array(ndof).fill(false), rot = [];
  nodes.forEach((n, i) => {
    if (!n.sup) return;
    const a = (n.sup.alpha || 0) * Math.PI / 180, d0 = first[i];
    rot.push({ d0, ca: Math.cos(a), sa: Math.sin(a) });
    fixed[d0] = fixed[d0] || !!n.sup.fx;
    fixed[d0 + 1] = fixed[d0 + 1] || !!n.sup.fy;
    if (hasRot[i]) fixed[d0 + 2] = fixed[d0 + 2] || !!n.sup.fr;
  });
  // Kt = Tg*K*Tg', Ft = Tg*F  (Tg is identity except 2x2 blocks, so rotate rows then columns)
  const Kt = K.slice(), Ft = F.slice();
  for (const { d0, ca, sa } of rot) {
    for (let j = 0; j < ndof; j++) {                     // rows
      const r0 = Kt[d0 * ndof + j], r1 = Kt[(d0 + 1) * ndof + j];
      Kt[d0 * ndof + j] = ca * r0 + sa * r1; Kt[(d0 + 1) * ndof + j] = -sa * r0 + ca * r1;
    }
    for (let i = 0; i < ndof; i++) {                     // columns
      const c0 = Kt[i * ndof + d0], c1 = Kt[i * ndof + d0 + 1];
      Kt[i * ndof + d0] = ca * c0 + sa * c1; Kt[i * ndof + d0 + 1] = -sa * c0 + ca * c1;
    }
    const f0 = Ft[d0], f1 = Ft[d0 + 1];
    Ft[d0] = ca * f0 + sa * f1; Ft[d0 + 1] = -sa * f0 + ca * f1;
  }
  const toGlobal = (vt) => {                             // d = Tg' * dt
    const v = vt.slice();
    for (const { d0, ca, sa } of rot) { const a = vt[d0], b = vt[d0 + 1]; v[d0] = ca * a - sa * b; v[d0 + 1] = sa * a + ca * b; }
    return v;
  };

  const free = []; for (let i = 0; i < ndof; i++) if (!fixed[i]) free.push(i);
  const nf = free.length;
  const Kff = new Float64Array(nf * nf);
  for (let i = 0; i < nf; i++) for (let j = 0; j < nf; j++) Kff[i * nf + j] = Kt[free[i] * ndof + free[j]];

  // Solve with LDL' (K is symmetric). A zero pivot = a mechanism (MATLAB's rcond warning),
  // and the factors already in hand give us the shape it wobbles in.
  const ldl = ldlSolve(Kff, nf, free.map(i => Ft[i]));
  const base = { nn, ne, ndof, hasRot, first, dofNode, dofType, fixed, store };
  if (!ldl.ok) {
    const mt = new Float64Array(ndof);
    ldl.mode.forEach((v, i) => { mt[free[i]] = v; });
    const mode = toGlobal(mt);
    let big = 0, node = dofNode[free[ldl.pivot]];
    for (let i = 0; i < nn; i++) {
      const m = Math.hypot(mode[first[i]], mode[first[i] + 1]);
      if (m > big) { big = m; node = i; }
    }
    if (big > 0) for (let i = 0; i < ndof; i++) mode[i] /= big;
    return { ...base, ok: false, mode, badNode: node, badDof: free[ldl.pivot] };
  }

  const dt = new Float64Array(ndof);
  ldl.x.forEach((v, i) => { dt[free[i]] = v; });
  const Rt = new Float64Array(ndof);                    // Rt = Kt*dt - Ft
  for (let i = 0; i < ndof; i++) { let s = -Ft[i]; for (let j = 0; j < ndof; j++) s += Kt[i * ndof + j] * dt[j]; Rt[i] = s; }
  const d = toGlobal(dt);

  // Member forces: f = k * T * d_e  (local axes, forces on the element ends)
  const members = elems.map((e, i) => {
    const st = store[i], de = st.dofs.map(q => d[q]);
    const f = matVec(st.k, matVec(st.T, de));
    return e.frame
      ? { f, N: f[3], V1: f[1], M1: f[2], V2: f[4], M2: f[5] }   // N > 0 = tension
      : { f, N: f[1] };                                          // N > 0 = tension
  });

  // Reactions: along the support axes (like MATLAB) and in global axes (for arrows)
  const reactions = [];
  nodes.forEach((n, i) => {
    if (!n.sup) return;
    const d0 = first[i], r = rot.find(q => q.d0 === d0);
    const r0 = fixed[d0] ? Rt[d0] : 0, r1 = fixed[d0 + 1] ? Rt[d0 + 1] : 0;
    const m = hasRot[i] && fixed[d0 + 2] ? Rt[d0 + 2] : 0;
    reactions.push({ node: i, r0, r1, m, gx: r.ca * r0 - r.sa * r1, gy: r.sa * r0 + r.ca * r1,
      comps: [0, 1, 2].filter(j => (j < 2 || hasRot[i]) && fixed[d0 + j]).map(j => ({ name: ["Rx", "Ry", "M"][j], value: Rt[d0 + j] })) });
  });
  return { ...base, ok: true, d, Rt, members, reactions };
}

function ldlSolve(A0, n, b) {
  const A = A0.slice(), D = new Float64Array(n);
  let maxDiag = 0; for (let i = 0; i < n; i++) maxDiag = Math.max(maxDiag, Math.abs(A0[i * n + i]));
  for (let j = 0; j < n; j++) {
    let dj = A[j * n + j];
    for (let k = 0; k < j; k++) dj -= A[j * n + k] * A[j * n + k] * D[k];
    const tol = Math.max(1e-9 * Math.abs(A0[j * n + j]), 1e-11 * maxDiag, 1e-300);
    if (!(dj > tol)) {
      // Mechanism: x_j = 1, the earlier DOFs follow from K11 x1 = -k12, the rest stay 0
      const rhs = []; for (let i = 0; i < j; i++) rhs.push(-A0[i * n + j]);
      const x1 = ldlBack(A, D, n, j, rhs), mode = new Array(n).fill(0);
      x1.forEach((v, i) => { mode[i] = v; }); mode[j] = 1;
      return { ok: false, pivot: j, mode };
    }
    D[j] = dj;
    for (let i = j + 1; i < n; i++) {
      let v = A[i * n + j];
      for (let k = 0; k < j; k++) v -= A[i * n + k] * A[j * n + k] * D[k];
      A[i * n + j] = v / dj;
    }
  }
  return { ok: true, x: ldlBack(A, D, n, n, b) };
}
function ldlBack(A, D, n, m, b) {                        // solve (L D L') x = b using the first m rows
  const y = b.slice(0, m);
  for (let i = 0; i < m; i++) for (let k = 0; k < i; k++) y[i] -= A[i * n + k] * y[k];
  for (let i = 0; i < m; i++) y[i] /= D[i];
  for (let i = m - 1; i >= 0; i--) for (let k = i + 1; k < m; k++) y[i] -= A[k * n + i] * y[k];
  return y;
}
function matMul(A, B) { return A.map(r => B[0].map((_, j) => r.reduce((s, v, k) => s + v * B[k][j], 0))); }
function matVec(A, x) { return A.map(r => r.reduce((s, v, k) => s + v * x[k], 0)); }
function transpose(A) { return A[0].map((_, j) => A.map(r => r[j])); }

// Deformed shape of one member in global coords (frames use the same Hermite curve as the MATLAB plot)
function memberShape(p1, st, de, frame, scale, steps = 20) {
  if (!frame) return [[p1.x + scale * de[0], p1.y + scale * de[1]], [p1.x + st.dx + scale * de[2], p1.y + st.dy + scale * de[3]]];
  const dl = matVec(st.T, de), L = st.L, pts = [];
  for (let i = 0; i <= steps; i++) {
    const xi = i / steps;
    const u = (1 - xi) * dl[0] + xi * dl[3];
    const v = (1 - 3 * xi * xi + 2 * xi ** 3) * dl[1] + L * (xi - 2 * xi * xi + xi ** 3) * dl[2]
            + (3 * xi * xi - 2 * xi ** 3) * dl[4] + L * (-xi * xi + xi ** 3) * dl[5];
    pts.push([p1.x + xi * st.dx + scale * (st.c * u - st.s * v), p1.y + xi * st.dy + scale * (st.s * u + st.c * v)]);
  }
  return pts;
}

if (typeof module !== "undefined") module.exports = { femSolve, memberShape };

/* =====================================================================
   PART 2 · INTERACTIVE EDITOR
   ===================================================================== */
if (typeof document !== "undefined") (function () {
  "use strict";
  const JD = window.JD || {};
  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => [...r.querySelectorAll(s)];
  const store = JD.store || { get: () => null, set: () => {} };
  const reduced = () => (JD.prefersReducedMotion ? JD.prefersReducedMotion() : matchMedia("(prefers-reduced-motion: reduce)").matches);

  // ✏️ Materials and sections (rounded, "good enough to play with" numbers)
  const MATERIALS = {
    steel:     { label: "Steel",     E: 200e6, fy: 350e3, rho: 7850 },   // kPa, kPa, kg/m³
    aluminium: { label: "Aluminium", E: 69e6,  fy: 240e3, rho: 2700 },
    timber:    { label: "Timber",    E: 11e6,  fy: 20e3,  rho: 500 },
  };
  const SECTIONS = {                                                     // square tubes, approx.
    S: { label: "Light tube (51 mm)",  A: 8.4e-4,  I: 27e-8,   Z: 10.7e-6 },
    M: { label: "Medium tube (102 mm)", A: 22.6e-4, I: 335e-8,  Z: 66e-6 },
    L: { label: "Heavy tube (152 mm)", A: 50.5e-4, I: 1650e-8, Z: 217e-6 },
  };
  const SNAP = 0.5;          // m
  const PX_PER_KN = 1.1;     // load arrow length while dragging
  const G = 9.81;

  // ✏️ Presets. Coordinates in m, loads in kN (y up, so -50 = 50 kN down).
  const P = (x, y, extra = {}) => ({ x, y, ...extra });
  const pin = (alpha = 0) => ({ kind: "pin", alpha }), roller = (alpha = 0) => ({ kind: "roller", alpha }), fixd = () => ({ kind: "fixed", alpha: 0 });
  const PRESETS = {
    bridge: {
      label: "Warren truss bridge", tip: "A classic. Pull on the deck and watch the top chord turn red (squeezed) while the bottom chord turns blue (stretched).",
      nodes: [P(0, 0, { support: pin() }), P(3, 0, { load: { fx: 0, fy: -60, mz: 0 } }), P(6, 0, { load: { fx: 0, fy: -60, mz: 0 } }), P(9, 0, { load: { fx: 0, fy: -60, mz: 0 } }), P(12, 0, { support: roller() }),
              P(1.5, 2.5), P(4.5, 2.5), P(7.5, 2.5), P(10.5, 2.5)],
      members: [[0, 1], [1, 2], [2, 3], [3, 4], [5, 6], [6, 7], [7, 8], [0, 5], [5, 1], [1, 6], [6, 2], [2, 7], [7, 3], [3, 8], [8, 4]].map(([a, b]) => ({ a, b, type: "truss", mat: "steel", sec: "M" })),
    },
    portal: {
      label: "Portal frame", tip: "Rigid joints, so the members bend. Drag the top corners around, or push sideways with the Load tool.",
      nodes: [P(0, 0, { support: fixd() }), P(0, 4, { load: { fx: 10, fy: 0, mz: 0 } }), P(3, 4, { load: { fx: 0, fy: -40, mz: 0 } }), P(6, 4), P(6, 0, { support: fixd() })],
      members: [[0, 1], [1, 2], [2, 3], [3, 4]].map(([a, b]) => ({ a, b, type: "frame", mat: "steel", sec: "L" })),
    },
    crane: {
      label: "Cantilever with a tie", tip: "A bending beam held up by a cable-like truss member. Try deleting the tie (Erase tool) and see how much more it sags.",
      nodes: [P(0, 0, { support: fixd() }), P(3, 0), P(6, 0, { load: { fx: 0, fy: -30, mz: 0 } }), P(0, 3, { support: pin() })],
      members: [{ a: 0, b: 1, type: "frame", mat: "steel", sec: "M" }, { a: 1, b: 2, type: "frame", mat: "steel", sec: "M" }, { a: 3, b: 2, type: "truss", mat: "steel", sec: "S" }],
    },
    matlab: {
      label: "MATLAB test case", tip: "The input block from my original MATLAB script (roller on flat ground). Its numbers are checked against the reference output below.",
      nodes: [P(0, 0, { support: { kind: "fixed", alpha: 0 } }), P(4, 0), P(8, 0, { support: roller(0) }), P(0, 4, { load: { fx: 0, fy: -140, mz: -40 } }), P(4, 4, { load: { fx: 0, fy: -180, mz: 40 } })],
      members: [[0, 1, 2], [1, 2, 2], [0, 4, 2], [1, 4, 2], [4, 2, 2], [3, 4, 1], [0, 3, 2]].map(([a, b, t]) => ({ a, b, type: t === 1 ? "frame" : "truss", mat: "custom", EA: 4e8, EI: t === 1 ? 1e7 : 0 })),
    },
    wobbly: {
      label: "Wobbly box", tip: "This one is a mechanism: it can fold over without stretching anything. Add one diagonal (Member tool) to fix it.",
      nodes: [P(0, 0, { support: pin() }), P(4, 0, { support: roller() }), P(4, 4), P(0, 4, { load: { fx: 20, fy: 0, mz: 0 } })],
      members: [[0, 1], [1, 2], [2, 3], [3, 0]].map(([a, b]) => ({ a, b, type: "truss", mat: "steel", sec: "M" })),
    },
    challenge: {
      label: "Bridge challenge", challenge: true,
      tip: "Span the 12 m gap and carry three 40 kN loads. Grey nodes are locked. Your score is how many times its own weight the bridge holds before something fails. Light members score better, until they buckle.",
      nodes: [P(0, 0, { support: pin(), locked: true }), P(3, 0, { locked: true, load: { fx: 0, fy: -40, mz: 0 } }), P(6, 0, { locked: true, load: { fx: 0, fy: -40, mz: 0 } }), P(9, 0, { locked: true, load: { fx: 0, fy: -40, mz: 0 } }), P(12, 0, { support: roller(), locked: true })],
      members: [[0, 1], [1, 2], [2, 3], [3, 4]].map(([a, b]) => ({ a, b, type: "truss", mat: "steel", sec: "S" })),
    },
    blank: { label: "Blank canvas", tip: "Node tool to place points, Member tool to connect them, Support tool to hold it down, Load tool to pull.", nodes: [], members: [] },
  };

  const SUP_SPEC = { pin: { fx: 1, fy: 1, fr: 0 }, roller: { fx: 0, fy: 1, fr: 0 }, fixed: { fx: 1, fy: 1, fr: 1 } };
  const TOOLS = [
    { id: "move", key: "1", label: "Move", tip: "Drag nodes around (the solver re-runs as you drag). Drag empty space to pan. Click a member or node to inspect it." },
    { id: "node", key: "2", label: "Node", tip: "Click anywhere to drop a node. It snaps to a 0.5 m grid." },
    { id: "member", key: "3", label: "Member", tip: "Drag from one node to another. Let go on empty space to make a new node there." },
    { id: "support", key: "4", label: "Support", tip: "Click a node to cycle: pin, roller, fixed, none. Set the roller angle in the panel." },
    { id: "load", key: "5", label: "Load", tip: "Drag out from a node to pull on it. Longer drag = bigger force. Fine-tune in the panel." },
    { id: "erase", key: "6", label: "Erase", tip: "Click a node or member to delete it. Grey (locked) nodes stay." },
  ];
  const TOOL_ICONS = {
    move: '<path d="M12 3v18M3 12h18M12 3l-3 3M12 3l3 3M12 21l-3-3M12 21l3-3M3 12l3-3M3 12l3 3M21 12l-3-3M21 12l-3 3"/>',
    node: '<circle cx="12" cy="12" r="5"/><path d="M12 2v3M12 19v3M2 12h3M19 12h3"/>',
    member: '<circle cx="5" cy="19" r="2.5"/><circle cx="19" cy="5" r="2.5"/><path d="M7 17 17 7"/>',
    support: '<path d="M12 5 5 16h14z"/><path d="M3 20h18"/>',
    load: '<path d="M12 3v15M6 12l6 6 6-6"/>',
    erase: '<path d="M6 6l12 12M18 6 6 18"/>',
  };

  // ---------------------------------------------------------------- state
  let model = { nodes: [], members: [], challenge: false, preset: "bridge" };
  let nextId = 1;
  let tool = "move", selected = null;                  // selected = {kind:'node'|'member', id}
  let result = null, solveInput = null;
  const view = { k: 40, x0: -2, y0: 6, W: 800, H: 500 };
  const opts = { deformed: true, wiggle: false, numbers: true, reactions: true, color: "force", exag: 1, loadMult: 1 };
  const defaults = { type: "truss", mat: "steel", sec: "M" };
  let drag = null, hover = null, snapHover = null, undoStack = [], redoStack = [], anim = null, test = null;

  const root = $("#fem-app"); if (!root) return;
  const svg = $("#fem-svg"), layer = $("#fem-layer"), stage = $("#fem-stage");
  const statusEl = $("#fem-status"), statsEl = $("#fem-stats"), inspEl = $("#fem-inspector"), tipEl = $("#fem-tip"), tooltip = $("#fem-tooltip"), live = $("#fem-live");

  const byId = (arr, id) => arr.find(o => o.id === id);
  const nodeIndex = (id) => model.nodes.findIndex(n => n.id === id);
  const fmt = (v, dp = 1) => { if (!isFinite(v)) return "—"; const r = Math.abs(v) < 0.5 * 10 ** -dp ? 0 : v; return r.toLocaleString("en-CA", { minimumFractionDigits: dp, maximumFractionDigits: dp }); };
  const esc = (s) => String(s).replace(/[&<>"]/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
  // Snap to whatever grid is drawn, so points always land on visible grid crossings
  const gridStep = () => (view.k >= 40 ? SNAP : view.k >= 20 ? 1 : view.k >= 9 ? 2 : 5);
  const snap = (v) => { const g = gridStep(); return Math.round(v / g) * g; };
  const say = (msg) => { live.textContent = ""; requestAnimationFrame(() => { live.textContent = msg; }); };

  function props(m) {
    if (m.mat === "custom") return { EA: m.EA, EI: m.EI || 0, custom: true };
    const mt = MATERIALS[m.mat], sc = SECTIONS[m.sec];
    return { EA: mt.E * sc.A, EI: mt.E * sc.I, E: mt.E, A: sc.A, I: sc.I, Z: sc.Z, fy: mt.fy, rho: mt.rho };
  }

  // ---------------------------------------------------------------- model helpers
  function loadPreset(key, { record = true } = {}) {
    const p = PRESETS[key]; if (!p) return;
    if (record) pushUndo();
    nextId = 1;
    const ids = p.nodes.map(() => nextId++);
    model = {
      preset: key, challenge: !!p.challenge,
      nodes: p.nodes.map((n, i) => ({ id: ids[i], x: n.x, y: n.y, support: n.support ? { ...n.support } : null, load: n.load ? { ...n.load } : null, locked: !!n.locked })),
      members: p.members.map(m => ({ ...m, id: nextId++, a: ids[m.a], b: ids[m.b] })),
    };
    selected = null; stopTest(false);
    $("#fem-preset").value = key;
    tipEl.textContent = p.tip;
    root.classList.toggle("is-challenge", model.challenge);
    fit(); change(false);
  }
  function snapshot() { return JSON.stringify({ model, nextId }); }
  function restore(s) { stopTest(false); const o = JSON.parse(s); model = o.model; nextId = o.nextId; selected = null; $("#fem-preset").value = model.preset in PRESETS ? model.preset : "blank"; root.classList.toggle("is-challenge", !!model.challenge); change(false); }
  function pushUndo() { undoStack.push(snapshot()); if (undoStack.length > 80) undoStack.shift(); redoStack = []; updateUndoButtons(); }
  function undo() { if (!undoStack.length) return; redoStack.push(snapshot()); restore(undoStack.pop()); updateUndoButtons(); }
  function redo() { if (!redoStack.length) return; undoStack.push(snapshot()); restore(redoStack.pop()); updateUndoButtons(); }
  function updateUndoButtons() { $("#fem-undo").disabled = !undoStack.length; $("#fem-redo").disabled = !redoStack.length; }

  function addNode(x, y) {
    const hit = model.nodes.find(n => Math.abs(n.x - x) < 1e-9 && Math.abs(n.y - y) < 1e-9);
    if (hit) return hit;
    const n = { id: nextId++, x, y, support: null, load: null, locked: false };
    model.nodes.push(n); return n;
  }
  function addMember(a, b) {
    if (a === b) return null;
    if (model.members.some(m => (m.a === a && m.b === b) || (m.a === b && m.b === a))) return null;
    const m = { id: nextId++, a, b, type: defaults.type, mat: defaults.mat, sec: defaults.sec };
    model.members.push(m); return m;
  }
  function removeNode(id) {
    const n = byId(model.nodes, id); if (!n || n.locked) return false;
    model.nodes = model.nodes.filter(q => q.id !== id);
    model.members = model.members.filter(m => m.a !== id && m.b !== id);
    return true;
  }
  function removeMember(id) { model.members = model.members.filter(m => m.id !== id); return true; }

  // ---------------------------------------------------------------- solving
  function buildInput(mult = opts.loadMult) {
    const idx = new Map(model.nodes.map((n, i) => [n.id, i]));
    const nodes = model.nodes.map(n => ({
      x: n.x, y: n.y,
      sup: n.support ? { ...SUP_SPEC[n.support.kind], alpha: n.support.alpha || 0 } : null,
      load: n.load ? { fx: n.load.fx * mult, fy: n.load.fy * mult, mz: n.load.mz * mult } : null,
    }));
    const elems = model.members.map(m => ({ a: idx.get(m.a), b: idx.get(m.b), frame: m.type === "frame", ...props(m) }));
    return { nodes, elems };
  }
  function solve() {
    result = null; solveInput = null;
    if (!model.nodes.length) return;
    const lonely = model.nodes.findIndex(n => !model.members.some(m => m.a === n.id || m.b === n.id));
    if (!model.members.length || lonely >= 0) { result = { ok: false, reason: "lonely", badNode: Math.max(lonely, 0) }; return; }
    if (!model.nodes.some(n => n.support)) { result = { ok: false, reason: "nosupport" }; return; }
    solveInput = buildInput();
    result = femSolve(solveInput.nodes, solveInput.elems);
    if (result.ok) analyse(result);
  }
  // Capacity check (simplified): yield = |N|/A + |M|max/Z, buckling = Euler with K = 1
  function analyse(r) {
    let worst = null, mass = 0, massKnown = true;
    model.members.forEach((m, i) => {
      const p = props(m), res = r.members[i], L = r.store[i].L;
      res.L = L;
      if (p.custom) { massKnown = false; res.util = null; return; }
      mass += p.rho * p.A * L;
      const Mmax = m.type === "frame" ? Math.max(Math.abs(res.M1), Math.abs(res.M2)) : 0;
      const uy = (Math.abs(res.N) / p.A + Mmax / p.Z) / p.fy;
      const ub = res.N < 0 ? -res.N / (Math.PI ** 2 * p.E * p.I / (L * L)) : 0;
      res.util = Math.max(uy, ub); res.fail = ub > uy ? "buckle" : (Mmax > 0 && Mmax / p.Z > Math.abs(res.N) / p.A ? "bend" : "yield");
      if (!worst || res.util > worst.util) worst = { i, util: res.util, fail: res.fail };
    });
    r.mass = massKnown ? mass : null; r.worst = worst;
    let maxT = 0, maxD = 0, totalLoad = 0;
    r.members.forEach(m => { maxT = Math.max(maxT, Math.abs(m.N)); });
    model.nodes.forEach((n, i) => {
      maxD = Math.max(maxD, Math.hypot(r.d[r.first[i]], r.d[r.first[i] + 1]));
      if (n.load) totalLoad += Math.hypot(n.load.fx, n.load.fy) * opts.loadMult;
    });
    r.maxAbsN = maxT; r.maxD = maxD; r.totalLoad = totalLoad;
  }

  // ---------------------------------------------------------------- view
  function resize() {
    const rect = stage.getBoundingClientRect();
    view.W = Math.max(200, rect.width); view.H = Math.max(200, rect.height);
    svg.setAttribute("viewBox", `0 0 ${view.W} ${view.H}`);
  }
  function fit() {
    resize();
    const xs = model.nodes.map(n => n.x), ys = model.nodes.map(n => n.y);
    if (!xs.length) { xs.push(0, 10); ys.push(0, 6); }
    const minX = Math.min(...xs), maxX = Math.max(...xs), minY = Math.min(...ys), maxY = Math.max(...ys);
    const w = Math.max(maxX - minX, 4), h = Math.max(maxY - minY, 3);
    const padL = 70, padR = 70, padT = 90, padB = view.W < 600 ? 120 : 140;    // room for legend, loads, reactions, tip
    view.k = Math.min((view.W - padL - padR) / w, (view.H - padT - padB) / h, 110);
    view.x0 = (minX + maxX) / 2 - (padL + (view.W - padL - padR) / 2) / view.k;
    view.y0 = (minY + maxY) / 2 + (padT + (view.H - padT - padB) / 2) / view.k;
  }
  function zoom(f, cx = view.W / 2, cy = view.H / 2) {
    const wx = view.x0 + cx / view.k, wy = view.y0 - cy / view.k;
    view.k = Math.min(400, Math.max(6, view.k * f));
    view.x0 = wx - cx / view.k; view.y0 = wy + cy / view.k; render();
  }
  const sx = (x) => (x - view.x0) * view.k, sy = (y) => (view.y0 - y) * view.k;
  const toWorld = (px, py) => ({ x: view.x0 + px / view.k, y: view.y0 - py / view.k });
  function pointer(e) {
    const r = svg.getBoundingClientRect();
    return { px: (e.clientX - r.left) * view.W / r.width, py: (e.clientY - r.top) * view.H / r.height };
  }
  function hitTest(px, py) {
    let best = null, bd = drag && drag.type === "member" ? 20 : 14;   // easier to land on a node when connecting
    for (const n of model.nodes) { const d = Math.hypot(sx(n.x) - px, sy(n.y) - py); if (d < bd) { bd = d; best = { kind: "node", id: n.id }; } }
    if (best) return best;
    bd = 9;
    for (const m of model.members) {
      const a = byId(model.nodes, m.a), b = byId(model.nodes, m.b); if (!a || !b) continue;
      const d = segDist(px, py, sx(a.x), sy(a.y), sx(b.x), sy(b.y));
      if (d < bd) { bd = d; best = { kind: "member", id: m.id }; }
    }
    return best;
  }
  function segDist(px, py, x1, y1, x2, y2) {
    const dx = x2 - x1, dy = y2 - y1, L2 = dx * dx + dy * dy;
    const t = L2 ? Math.max(0, Math.min(1, ((px - x1) * dx + (py - y1) * dy) / L2)) : 0;
    return Math.hypot(px - (x1 + t * dx), py - (y1 + t * dy));
  }

  // ---------------------------------------------------------------- rendering
  const css = (v) => getComputedStyle(document.documentElement).getPropertyValue(v).trim();
  function utilColor(u) {
    if (u == null) return "var(--fem-neutral)";
    const t = Math.max(0, Math.min(1, u));
    const hue = 140 - 140 * t;                      // green → red
    return u > 1 ? "#D23B2F" : `hsl(${hue} 62% ${46 - 6 * t}%)`;
  }
  function deformScale() {
    if (!result || !result.ok) return 0;
    const span = spanOf();
    const base = result.maxD > 0 ? 0.1 * span / result.maxD : 1;   // same rule as the MATLAB plot
    return base * opts.exag;
  }
  function spanOf() {
    const xs = model.nodes.map(n => n.x), ys = model.nodes.map(n => n.y);
    return Math.max(Math.max(...xs) - Math.min(...xs), Math.max(...ys) - Math.min(...ys), 1);
  }

  function render(t = performance.now()) {
    if (!layer) return;
    const out = [];
    // grid
    const step = gridStep(), major = step < 1 ? 1 : step * 5;
    const wx0 = Math.floor(view.x0 / step) * step, wx1 = view.x0 + view.W / view.k;
    const wy1 = Math.ceil(view.y0 / step) * step, wy0 = view.y0 - view.H / view.k;
    let g = "", gm = "";
    const isMajor = (v) => Math.abs(v / major - Math.round(v / major)) < 1e-6;
    for (let x = wx0; x <= wx1; x += step) { const seg = `M${sx(x).toFixed(1)} 0V${view.H}`; isMajor(x) ? gm += seg : g += seg; }
    for (let y = wy1; y >= wy0; y -= step) { const seg = `M0 ${sy(y).toFixed(1)}H${view.W}`; isMajor(y) ? gm += seg : g += seg; }
    out.push(`<path class="fem-grid" d="${g}"/><path class="fem-grid fem-grid-major" d="${gm}"/>`);
    out.push(`<path class="fem-axis" d="M${sx(0)} 0V${view.H}M0 ${sy(0)}H${view.W}"/>`);
    out.push(`<text class="fem-scale" x="12" y="${view.H - 12}">grid ${step} m · points snap to it (hold Alt for free placement)</text>`);
    // where a click would land
    if (snapHover && !drag && (tool === "node" || tool === "member")) out.push(`<circle class="fem-ghost-node" cx="${sx(snapHover.x)}" cy="${sy(snapHover.y)}" r="5"/>`);

    const ok = result && result.ok;
    let scale = 0, wobble = 0;
    if (ok && opts.deformed) {
      scale = deformScale();
      if (opts.wiggle && !reduced()) scale *= Math.sin(t / 260);
      if (test) scale = deformScale() * 1.5 * test.shown / test.target;   // grows to 1.5× the normal view at failure
    }
    if (result && !result.ok && result.mode && !reduced()) wobble = Math.sin(t / 520) * 0.035 * spanOf();   // gentle sway, just enough to see the free motion

    const nodePos = (i) => {
      const n = model.nodes[i];
      if (ok && scale) return [n.x + scale * result.d[result.first[i]], n.y + scale * result.d[result.first[i] + 1]];
      if (wobble && result.first) return [n.x + wobble * result.mode[result.first[i]], n.y + wobble * result.mode[result.first[i] + 1]];
      return [n.x, n.y];
    };

    // members
    const maxN = ok ? Math.max(result.maxAbsN, 1e-9) : 1;
    model.members.forEach((m, i) => {
      const ia = nodeIndex(m.a), ib = nodeIndex(m.b); if (ia < 0 || ib < 0) return;
      const a = model.nodes[ia], b = model.nodes[ib];
      const isSel = selected && selected.kind === "member" && selected.id === m.id;
      const isHover = hover && hover.kind === "member" && hover.id === m.id;
      let pts;
      if (ok && scale && result.store[i]) {
        const de = result.store[i].dofs.map(q => result.d[q]);
        pts = memberShape(a, result.store[i], de, m.type === "frame", scale, m.type === "frame" ? 16 : 1);
        out.push(`<line class="fem-ghost" x1="${sx(a.x)}" y1="${sy(a.y)}" x2="${sx(b.x)}" y2="${sy(b.y)}"/>`);
      } else {
        const pa = nodePos(ia), pb = nodePos(ib); pts = [pa, pb];
      }
      let color = "var(--fem-neutral)", w = 4, cls = "";
      if (ok) {
        const r = result.members[i];
        const shownN = test ? r.N * test.shown / Math.max(opts.loadMult, 1e-9) : r.N;
        if (opts.color === "util" || test) {
          const u = r.util == null ? null : r.util * (test ? test.shown / Math.max(opts.loadMult, 1e-9) : 1);
          color = utilColor(u); w = 5;
          if (u != null && u > 1) cls = " is-over";
        } else if (Math.abs(r.N) > 1e-6 * maxN + 1e-9) {
          color = r.N > 0 ? "var(--tension)" : "var(--compression)";
          w = 3 + 6 * Math.min(1, Math.abs(shownN) / maxN);
        }
        if (test && test.phase === "broken" && test.member === i) cls += " is-broken";
      } else if (result && result.reason !== "nosupport" && result.mode) color = "var(--fem-warn)";
      const d = "M" + pts.map(p => `${sx(p[0]).toFixed(1)} ${sy(p[1]).toFixed(1)}`).join("L");
      if (test && test.phase === "broken" && test.member === i) {
        // snapped member: two stubs with a gap
        const [p0, p1] = [pts[0], pts[pts.length - 1]];
        const mx = (p0[0] + p1[0]) / 2, my = (p0[1] + p1[1]) / 2, gx = (p1[0] - p0[0]) * 0.08, gy = (p1[1] - p0[1]) * 0.08;
        out.push(`<path class="fem-member is-broken" stroke="#D23B2F" stroke-width="5" d="M${sx(p0[0])} ${sy(p0[1])}L${sx(mx - gx)} ${sy(my - gy) + 6}M${sx(mx + gx)} ${sy(my + gy) + 6}L${sx(p1[0])} ${sy(p1[1])}"/>`);
        out.push(`<text class="fem-boom" x="${sx(mx)}" y="${sy(my) - 14}">${test.fail === "buckle" ? "buckled!" : "snap!"}</text>`);
      } else {
        if (isSel || isHover) out.push(`<path class="fem-halo" d="${d}"/>`);
        out.push(`<path class="fem-member${cls}" stroke="${color}" stroke-width="${w.toFixed(1)}" d="${d}"/>`);
        if (m.type === "truss") {
          const p0 = pts[0], p1 = pts[pts.length - 1];
          out.push(`<circle class="fem-hinge" cx="${sx(p0[0])}" cy="${sy(p0[1])}" r="3"/><circle class="fem-hinge" cx="${sx(p1[0])}" cy="${sy(p1[1])}" r="3"/>`);
        }
      }
      if (opts.numbers && ok) {
        const r = result.members[i], mid = pts[Math.floor(pts.length / 2)] || pts[0];
        const mx = pts.length === 2 ? (pts[0][0] + pts[1][0]) / 2 : mid[0], my = pts.length === 2 ? (pts[0][1] + pts[1][1]) / 2 : mid[1];
        const shown = test ? r.N * test.shown / Math.max(opts.loadMult, 1e-9) : r.N;
        const label = (opts.color === "util" || test) && r.util != null
          ? `${Math.round(r.util * (test ? test.shown / Math.max(opts.loadMult, 1e-9) : 1) * 100)}%`
          : `${fmt(shown, Math.abs(shown) < 10 ? 1 : 0)}`;
        out.push(`<text class="fem-label" x="${sx(mx)}" y="${sy(my) - 7}">${label}</text>`);
      }
    });

    // rubber band
    if (drag && drag.type === "member") {
      const a = byId(model.nodes, drag.from);
      out.push(`<line class="fem-rubber" x1="${sx(a.x)}" y1="${sy(a.y)}" x2="${drag.px}" y2="${drag.py}"/>`);
      const s = toWorld(drag.px, drag.py), target = hitTest(drag.px, drag.py);
      if (!target || target.kind !== "node") out.push(`<circle class="fem-ghost-node" cx="${sx(snap(s.x))}" cy="${sy(snap(s.y))}" r="6"/>`);
    }

    // supports
    model.nodes.forEach((n, i) => {
      if (!n.support) return;
      const [x, y] = nodePos(i);
      out.push(supportSVG(n.support, sx(x), sy(y)));
    });
    // reactions
    if (ok && opts.reactions && !test) {
      const maxR = Math.max(...result.reactions.map(r => Math.hypot(r.gx, r.gy)), 1e-9);
      result.reactions.forEach(r => {
        const n = model.nodes[r.node], mag = Math.hypot(r.gx, r.gy);
        if (mag > 1e-6 * maxR + 1e-9) {
          const len = 30 + 40 * mag / maxR, ux = r.gx / mag, uy = r.gy / mag;
          const x2 = sx(n.x) - ux * 14, y2 = sy(n.y) + uy * 14 + (Math.abs(uy) > 0.5 && uy > 0 ? 26 : 0);
          const x1 = x2 - ux * len, y1 = y2 + uy * len;
          out.push(arrow(x1, y1, x2, y2, "fem-react"));
          out.push(`<text class="fem-label fem-react-label" x="${x1 - ux * 6}" y="${y1 + uy * 6 + 4}">${fmt(mag, mag < 10 ? 1 : 0)} kN</text>`);
        }
        if (Math.abs(r.m) > 1e-6) out.push(momentSVG(sx(n.x), sy(n.y), r.m, 26, "fem-react", `${fmt(Math.abs(r.m), 1)} kN·m`));
      });
    }
    // loads
    model.nodes.forEach((n, i) => {
      if (!n.load) return;
      const x = sx(n.x), y = sy(n.y), mult = opts.loadMult * (test ? test.shown / Math.max(opts.loadMult, 1e-9) : 1);
      const fx = n.load.fx * mult, fy = n.load.fy * mult, mag = Math.hypot(fx, fy);
      if (mag > 1e-9) {
        const len = Math.max(24, Math.min(170, Math.hypot(n.load.fx, n.load.fy) * PX_PER_KN)), ux = fx / mag, uy = fy / mag;
        out.push(arrow(x + ux * 8, y - uy * 8, x + ux * len, y - uy * len, "fem-load"));
        out.push(`<text class="fem-label fem-load-label" x="${x + ux * (len + 14)}" y="${y - uy * (len + 14) + 4}">${fmt(mag, mag < 10 ? 1 : 0)} kN</text>`);
      }
      if (Math.abs(n.load.mz) > 1e-9) out.push(momentSVG(x, y, n.load.mz * mult, 20, "fem-load", `${fmt(Math.abs(n.load.mz * mult), 0)} kN·m`));
    });
    if (drag && drag.type === "load") {
      const n = byId(model.nodes, drag.node);
      out.push(arrow(sx(n.x), sy(n.y), drag.px, drag.py, "fem-load is-drafting"));
      out.push(`<text class="fem-label fem-load-label" x="${drag.px + 10}" y="${drag.py - 10}">${fmt(Math.hypot(drag.fx, drag.fy), 0)} kN</text>`);
    }

    // nodes
    model.nodes.forEach((n, i) => {
      const isSel = selected && selected.kind === "node" && selected.id === n.id;
      const isBad = result && !result.ok && result.badNode === i;
      const [dx, dy] = nodePos(i);
      if (ok && scale) out.push(`<circle class="fem-dnode" cx="${sx(dx)}" cy="${sy(dy)}" r="3"/>`);
      const cx = ok && scale ? sx(n.x) : sx(dx), cy = ok && scale ? sy(n.y) : sy(dy);
      out.push(`<circle class="fem-node${n.locked ? " is-locked" : ""}${isSel ? " is-selected" : ""}${isBad ? " is-bad" : ""}${hover && hover.kind === "node" && hover.id === n.id ? " is-hover" : ""}" cx="${cx}" cy="${cy}" r="${isSel ? 7 : 6}"/>`);
      if (opts.numbers) out.push(`<text class="fem-nodenum" x="${cx + 9}" y="${cy - 9}">${i + 1}</text>`);
    });

    layer.innerHTML = out.join("");
  }
  function arrow(x1, y1, x2, y2, cls) {
    const a = Math.atan2(y2 - y1, x2 - x1), h = 9;
    const p1 = `${x2 - h * Math.cos(a - 0.45)} ${y2 - h * Math.sin(a - 0.45)}`, p2 = `${x2 - h * Math.cos(a + 0.45)} ${y2 - h * Math.sin(a + 0.45)}`;
    return `<g class="${cls}"><line x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}"/><path d="M${x2} ${y2}L${p1}L${p2}Z"/></g>`;
  }
  function momentSVG(x, y, m, r, cls, label) {
    // CCW positive (y up in the model, y down on screen)
    const ccw = m > 0, a0 = -0.6, a1 = Math.PI * 1.25;
    const pt = (a) => [x + r * Math.cos(a), y - r * Math.sin(a)];
    const [x0, y0] = pt(ccw ? a0 : a1), [xe, ye] = pt(ccw ? a1 : a0);
    const tang = ccw ? a1 + Math.PI / 2 : a0 - Math.PI / 2;
    const tx = Math.cos(tang), ty = -Math.sin(tang), h = 8;
    const head = `M${xe + tx * 2} ${ye + ty * 2}L${xe - tx * h + ty * 4} ${ye - ty * h - tx * 4}L${xe - tx * h - ty * 4} ${ye - ty * h + tx * 4}Z`;
    return `<g class="${cls} fem-moment"><path fill="none" d="M${x0} ${y0}A${r} ${r} 0 1 ${ccw ? 0 : 1} ${xe} ${ye}"/><path d="${head}"/><text class="fem-label" x="${x + r + 8}" y="${y - r}">${label}</text></g>`;
  }
  function supportSVG(s, x, y) {
    const rot = -(s.alpha || 0);
    let body;
    if (s.kind === "fixed") body = `<rect x="-14" y="6" width="28" height="7" class="fem-sup"/><path class="fem-hatch" d="M-12 13l-5 6M-5 13l-5 6M2 13l-5 6M9 13l-5 6M16 13l-5 6"/><path class="fem-sup-line" d="M0 0V6"/>`;
    else if (s.kind === "pin") body = `<path class="fem-sup" d="M0 0L-11 16H11Z"/><path class="fem-hatch" d="M-15 16H15M-11 16l-5 6M-4 16l-5 6M3 16l-5 6M10 16l-5 6"/>`;
    else body = `<path class="fem-sup" d="M0 0L-11 14H11Z"/><circle class="fem-sup" cx="-6" cy="18" r="3.5"/><circle class="fem-sup" cx="6" cy="18" r="3.5"/><path class="fem-hatch" d="M-15 22H15"/>`;
    return `<g transform="translate(${x} ${y}) rotate(${rot})">${body}</g>`;
  }

  // ---------------------------------------------------------------- panel / status
  function updatePanel() {
    // status
    let cls = "is-ok", title = "", msg = "";
    if (!model.nodes.length) { cls = "is-idle"; title = "Empty canvas"; msg = "Pick a preset or start drawing with the Node tool."; }
    else if (!result || !result.ok) {
      cls = "is-bad";
      if (result && result.reason === "nosupport") { title = "It floats away"; msg = "Nothing holds it down. Use the Support tool on a node or two."; }
      else if (result && result.reason === "lonely") { title = "Loose node"; msg = model.members.length ? `Node ${result.badNode + 1} isn't connected to anything. Join it up or erase it.` : "Connect your nodes with the Member tool."; }
      else { title = "It wobbles!"; msg = `Node ${result.badNode + 1} can move without stretching or bending anything (that's the motion you see). Add a diagonal, make a joint rigid (frame member), or add a support.`; }
    } else {
      const w = result.worst;
      if (w && w.util > 1) { cls = "is-warn"; title = "Overloaded"; msg = `Member ${w.i + 1} is at ${Math.round(w.util * 100)}% of capacity and would ${w.fail === "buckle" ? "buckle" : "yield"}. Beef it up or lighten the load.`; }
      else { title = "Stable"; msg = w ? `Safe. The busiest member (${w.i + 1}) is at ${Math.round(w.util * 100)}% of capacity.` : "Solved. These members use custom EA and EI values (like the MATLAB input), so there's no capacity check."; }
    }
    statusEl.className = "fem-status " + cls;
    statusEl.innerHTML = `<strong>${title}</strong><span>${msg}</span>`;

    // stats
    if (result && result.ok) {
      let tMax = 0, cMax = 0; result.members.forEach(m => { tMax = Math.max(tMax, m.N); cMax = Math.min(cMax, m.N); });
      const ratio = scoreRatio();
      statsEl.innerHTML = [
        ["Max deflection", `${fmt(result.maxD * 1000, result.maxD * 1000 < 10 ? 2 : 1)} mm`],
        ["Max tension", `${fmt(tMax, 1)} kN`],
        ["Max compression", `${fmt(-cMax, 1)} kN`],
        ["Mass", result.mass == null ? "—" : `${fmt(result.mass, 0)} kg`],
        ["Load test", result.worst ? `fails at ×${fmt(1 / result.worst.util, 2)}` : "—"],
        ["Holds", ratio ? `${fmt(ratio, 0)}× own weight` : "—"],
      ].map(([k, v]) => `<div><dt>${k}</dt><dd>${v}</dd></div>`).join("");
    } else statsEl.innerHTML = `<div><dt>Nodes</dt><dd>${model.nodes.length}</dd></div><div><dt>Members</dt><dd>${model.members.length}</dd></div>`;

    renderInspector();
    renderChallenge();
    renderTables();
    $("#fem-exag-out").textContent = result && result.ok ? `×${fmt(deformScale(), deformScale() < 10 ? 1 : 0)}` : "—";
  }
  function scoreRatio() {
    if (!result || !result.ok || !result.worst || !result.mass) return null;
    return (result.totalLoad / result.worst.util) / (result.mass * G / 1000);
  }
  function renderChallenge() {
    const box = $("#fem-challenge"); if (!box) return;
    box.hidden = !model.challenge;
    if (!model.challenge) return;
    const ratio = scoreRatio();
    let best = parseFloat(store.get("jd-fem-best") || "0") || 0;
    if (ratio && ratio > best && !drag) { best = ratio; store.set("jd-fem-best", String(best)); }
    box.innerHTML = `<h3>Bridge challenge</h3><p>Score = how many times its own weight it carries before the first member fails.</p>
      <div class="fem-score"><div><span>Now</span><strong>${ratio ? fmt(ratio, 0) + "×" : "—"}</strong></div><div><span>Your best</span><strong>${best ? fmt(best, 0) + "×" : "—"}</strong></div></div>`;
  }

  function renderInspector() {
    const sel = selected && (selected.kind === "node" ? byId(model.nodes, selected.id) : byId(model.members, selected.id));
    if (!sel) {
      inspEl.innerHTML = `<h3>New members</h3>
        <label>Type <select data-def="type"><option value="truss">Truss (pinned ends, axial only)</option><option value="frame">Frame (rigid ends, bends)</option></select></label>
        <label>Material <select data-def="mat">${Object.entries(MATERIALS).map(([k, v]) => `<option value="${k}">${v.label}</option>`).join("")}</select></label>
        <label>Section <select data-def="sec">${Object.entries(SECTIONS).map(([k, v]) => `<option value="${k}">${v.label}</option>`).join("")}</select></label>
        <p class="fem-hint">Click a node or member (Move tool) to edit it.</p>`;
      $$("[data-def]", inspEl).forEach(s => { s.value = defaults[s.dataset.def]; s.addEventListener("change", () => { defaults[s.dataset.def] = s.value; }); });
      return;
    }
    if (selected.kind === "node") {
      const n = sel, i = nodeIndex(n.id), s = n.support, l = n.load || { fx: 0, fy: 0, mz: 0 };
      const lockSL = n.locked || model.challenge ? "disabled" : "";
      const hasFrame = model.members.some(m => m.type === "frame" && (m.a === n.id || m.b === n.id));
      let disp = "";
      if (result && result.ok) {
        const f = result.first[i];
        disp = `<p class="fem-readout">Moves ${fmt(result.d[f] * 1000, 3)} mm across, ${fmt(result.d[f + 1] * 1000, 3)} mm up${result.hasRot[i] ? `, turns ${fmt(result.d[f + 2] * 1000, 3)} mrad` : ""}.</p>`;
      }
      inspEl.innerHTML = `<h3>Node ${i + 1}${n.locked ? ' <span class="fem-tag">locked</span>' : ""}</h3>
        <div class="fem-row"><label>x (m)<input type="number" step="0.5" data-n="x" value="${n.x}" ${n.locked ? "disabled" : ""}></label><label>y (m)<input type="number" step="0.5" data-n="y" value="${n.y}" ${n.locked ? "disabled" : ""}></label></div>
        <label>Support <select data-n="support" ${lockSL}><option value="">None</option><option value="pin">Pin (holds x and y)</option><option value="roller">Roller (holds one direction)</option><option value="fixed">Fixed (holds x, y and rotation)</option></select></label>
        ${s && (s.kind === "roller" || s.alpha) ? `<label>Support angle <output>${s.alpha || 0}°</output><input type="range" min="-90" max="90" step="15" data-n="alpha" value="${s.alpha || 0}" ${lockSL}></label>` : ""}
        ${s && s.kind === "fixed" && !hasFrame ? `<p class="fem-hint">Only truss members meet here, so there's no rotation to fix. It acts like a pin (same as the MATLAB version).</p>` : ""}
        <div class="fem-row fem-row-3"><label>Fx (kN)<input type="number" step="5" data-n="fx" value="${l.fx}" ${lockSL}></label><label>Fy (kN)<input type="number" step="5" data-n="fy" value="${l.fy}" ${lockSL}></label><label>Mz (kN·m)<input type="number" step="5" data-n="mz" value="${l.mz}" ${lockSL}></label></div>
        ${l.mz && !hasFrame ? `<p class="fem-hint">A moment on a truss-only node is ignored (pins can't take it).</p>` : ""}
        ${disp}
        <div class="btn-row"><button class="btn btn-sm" data-act="deselect">Done</button>${n.locked ? "" : '<button class="btn btn-sm" data-act="delete">Delete node</button>'}</div>`;
      const sup = $('[data-n="support"]', inspEl); sup.value = s ? s.kind : "";
    } else {
      const m = sel, i = model.members.indexOf(m), p = props(m);
      let out = "";
      if (result && result.ok) {
        const r = result.members[i];
        out = `<p class="fem-readout"><strong class="${r.N > 1e-9 ? "is-t" : r.N < -1e-9 ? "is-c" : ""}">${fmt(Math.abs(r.N), 2)} kN ${r.N > 1e-9 ? "tension (stretched)" : r.N < -1e-9 ? "compression (squeezed)" : ""}</strong>`
          + (m.type === "frame" ? `<br>End moments ${fmt(r.M1, 2)} / ${fmt(r.M2, 2)} kN·m, shear ${fmt(r.V1, 2)} kN` : "")
          + (r.util != null ? `<br>${Math.round(r.util * 100)}% of capacity (${r.fail === "buckle" ? "buckling" : r.fail === "bend" ? "bending" : "yielding"} governs)` : "") + `<br>Length ${fmt(r.L, 2)} m</p>`;
      }
      inspEl.innerHTML = `<h3>Member ${i + 1}</h3>
        <label>Type <select data-m="type"><option value="truss">Truss (pinned ends, axial only)</option><option value="frame">Frame (rigid ends, bends)</option></select></label>
        ${m.mat === "custom" ? `<div class="fem-row"><label>EA (kN)<input type="number" data-m="EA" value="${m.EA}"></label><label>EI (kN·m²)<input type="number" data-m="EI" value="${m.EI}"></label></div><p class="fem-hint">Custom stiffness from the MATLAB input, so no capacity check.</p><button class="btn btn-sm" data-act="realmat">Use a real material</button>`
          : `<label>Material <select data-m="mat">${Object.entries(MATERIALS).map(([k, v]) => `<option value="${k}">${v.label}</option>`).join("")}</select></label>
             <label>Section <select data-m="sec">${Object.entries(SECTIONS).map(([k, v]) => `<option value="${k}">${v.label}</option>`).join("")}</select></label>
             <p class="fem-hint">EA = ${fmt(p.EA / 1000, 0)} MN, EI = ${fmt(p.EI, 0)} kN·m²</p>`}
        ${out}
        <div class="btn-row"><button class="btn btn-sm" data-act="deselect">Done</button><button class="btn btn-sm" data-act="delete">Delete member</button></div>`;
      $('[data-m="type"]', inspEl).value = m.type;
      if (m.mat !== "custom") { $('[data-m="mat"]', inspEl).value = m.mat; $('[data-m="sec"]', inspEl).value = m.sec; }
    }
  }
  inspEl.addEventListener("change", (e) => {
    const t = e.target, sel = selected && (selected.kind === "node" ? byId(model.nodes, selected.id) : byId(model.members, selected.id));
    if (!sel) return;
    if (t.dataset.n) {
      const k = t.dataset.n; pushUndo();
      if (k === "x" || k === "y") { const v = parseFloat(t.value); if (isFinite(v)) sel[k] = v; }
      else if (k === "support") sel.support = t.value ? { kind: t.value, alpha: sel.support ? sel.support.alpha || 0 : 0 } : null;
      else if (k === "alpha") { if (sel.support) sel.support.alpha = parseFloat(t.value) || 0; }
      else { const v = parseFloat(t.value) || 0; sel.load = { ...(sel.load || { fx: 0, fy: 0, mz: 0 }), [k]: v }; if (!sel.load.fx && !sel.load.fy && !sel.load.mz) sel.load = null; }
      change();
    } else if (t.dataset.m) {
      const k = t.dataset.m; pushUndo();
      sel[k] = k === "EA" || k === "EI" ? Math.max(0, parseFloat(t.value) || 0) : t.value;
      change();
    }
  });
  inspEl.addEventListener("input", (e) => {
    if (e.target.dataset.n === "alpha") {
      const sel = byId(model.nodes, selected.id); if (!sel || !sel.support) return;
      sel.support.alpha = parseFloat(e.target.value) || 0;
      e.target.previousElementSibling.textContent = sel.support.alpha + "°";
      solve(); render(); updateStatsOnly();
    }
  });
  inspEl.addEventListener("click", (e) => {
    const act = e.target.closest("[data-act]")?.dataset.act; if (!act) return;
    if (act === "deselect") { selected = null; change(false); }
    if (act === "delete") deleteSelected();
    if (act === "realmat") { const m = byId(model.members, selected.id); pushUndo(); m.mat = "steel"; m.sec = "M"; change(); }
  });
  function updateStatsOnly() { const keep = inspEl.innerHTML; updatePanel(); if (document.activeElement && inspEl.contains(document.activeElement)) inspEl.innerHTML = keep; }
  function deleteSelected() {
    if (!selected) return;
    pushUndo();
    const ok = selected.kind === "node" ? removeNode(selected.id) : removeMember(selected.id);
    if (!ok) { undoStack.pop(); updateUndoButtons(); return; }
    selected = null; change();
  }

  // ---------------------------------------------------------------- tables & exports
  function renderTables() {
    const host = $("#fem-tables"); if (!host) return;
    if (!result || !result.ok) { host.innerHTML = `<p class="fem-hint">Results appear here once the structure is stable.</p>`; return; }
    const r = result;
    const disp = model.nodes.map((n, i) => { const f = r.first[i]; return `<tr><td>${i + 1}</td><td>${fmt(r.d[f] * 1000, 4)}</td><td>${fmt(r.d[f + 1] * 1000, 4)}</td><td>${r.hasRot[i] ? fmt(r.d[f + 2] * 1000, 4) : "—"}</td></tr>`; }).join("");
    const reac = r.reactions.flatMap(q => q.comps.map(c => `<tr><td>${q.node + 1}</td><td>${c.name}${model.nodes[q.node].support.alpha ? ` <small>(axes at ${model.nodes[q.node].support.alpha}°)</small>` : ""}</td><td>${fmt(c.value, 2)}</td></tr>`)).join("");
    const mem = model.members.map((m, i) => { const q = r.members[i]; return `<tr><td>${i + 1}</td><td>${nodeIndex(m.a) + 1}–${nodeIndex(m.b) + 1}</td><td>${m.type}</td><td class="${q.N > 1e-9 ? "is-t" : q.N < -1e-9 ? "is-c" : ""}">${fmt(q.N, 2)}</td><td>${m.type === "frame" ? fmt(q.M1, 2) + " / " + fmt(q.M2, 2) : "—"}</td><td>${q.util == null ? "—" : Math.round(q.util * 100) + "%"}</td></tr>`; }).join("");
    host.innerHTML = `
      <div class="fem-table-wrap"><table><caption>Node displacements</caption><thead><tr><th>Node</th><th>u (mm)</th><th>v (mm)</th><th>rot (mrad)</th></tr></thead><tbody>${disp}</tbody></table></div>
      <div class="fem-table-wrap"><table><caption>Support reactions (kN, kN·m)</caption><thead><tr><th>Node</th><th>Comp.</th><th>Value</th></tr></thead><tbody>${reac}</tbody></table></div>
      <div class="fem-table-wrap"><table><caption>Member forces (+ = tension)</caption><thead><tr><th>#</th><th>Nodes</th><th>Type</th><th>N (kN)</th><th>M ends (kN·m)</th><th>Capacity</th></tr></thead><tbody>${mem}</tbody></table></div>`;
  }
  function matlabInput() {
    const idx = (id) => nodeIndex(id) + 1, num = (v) => (Math.abs(v) >= 1e5 ? v.toExponential(3).replace("e+", "E") : String(+v.toFixed(4)));
    const nodes = model.nodes.map((n, i) => `${num(n.x)} ${num(n.y)}${i === model.nodes.length - 1 ? "];" : ";"}   % ${i + 1}`).join("\n         ");
    const elems = model.members.map((m, i) => { const p = props(m); return `${idx(m.a)} ${idx(m.b)} ${m.type === "frame" ? 1 : 2} ${num(p.EA)} ${m.type === "frame" ? num(p.EI) : 0}${i === model.members.length - 1 ? "];" : ";"}   % ${i + 1}`; }).join("\n         ");
    const sups = model.nodes.map((n, i) => n.support ? `${i + 1} ${SUP_SPEC[n.support.kind].fx} ${SUP_SPEC[n.support.kind].fy} ${SUP_SPEC[n.support.kind].fr} ${n.support.alpha || 0}` : null).filter(Boolean);
    const lds = model.nodes.map((n, i) => n.load ? `${i + 1} ${num(n.load.fx * opts.loadMult)} ${num(n.load.fy * opts.loadMult)} ${num(n.load.mz * opts.loadMult)}` : null).filter(Boolean);
    return `%% ===================== INPUT DATA (from jeffrey-duong.github.io/solver.html) =====================
% Units: kN, m. EA in kN, EI in kN*m^2.
nodes = [${nodes || "];"}

elems = [${elems || "];"}

supports = [${sups.join(";\n            ") || ""}];

loads = [${lds.join(";\n         ") || ""}];
%% =================== END OF INPUT DATA ==================================`;
  }
  function matlabConsole(r = result) {
    if (!r || !r.ok) return "Structure is unstable (MATLAB would warn: rcond < 1e-12).";
    const e = (v) => { const s = v.toExponential(6).replace(/e([+-])(\d)$/, "e$10$2"); return s.padStart(12); };
    const f4 = (v, w) => (Math.abs(v) < 5e-5 ? 0 : v).toFixed(4).padStart(w);   // no "-0.0000"
    const out = ["=== NODAL DISPLACEMENTS (global axes) ==="];
    for (let i = 0; i < r.nn; i++) { const f = r.first[i]; out.push(r.hasRot[i] ? `Node ${i + 1}:  u = ${e(r.d[f])}  v = ${e(r.d[f + 1])}  rot = ${e(r.d[f + 2])}` : `Node ${i + 1}:  u = ${e(r.d[f])}  v = ${e(r.d[f + 1])}`); }
    out.push("", "=== SUPPORT REACTIONS (along support axes) ===");
    r.reactions.forEach(q => q.comps.forEach(c => out.push(`Node ${q.node + 1}:  ${c.name} = ${f4(c.value, 12)}`)));
    out.push("", "=== MEMBER FORCES (local axes, forces on the element ends) ===");
    r.members.forEach((m, i) => out.push(m.V1 !== undefined
      ? `Element ${i + 1} (frame): N1=${f4(m.f[0], 10)} V1=${f4(m.f[1], 10)} M1=${f4(m.f[2], 10)} | N2=${f4(m.f[3], 10)} V2=${f4(m.f[4], 10)} M2=${f4(m.f[5], 10)}`
      : `Element ${i + 1} (truss): N = ${f4(m.N, 10)} (${m.N >= 0 ? "tension" : "compression"})`));
    return out.join("\n");
  }
  function toCSV() {
    if (!result || !result.ok) return "";
    const rows = [["member", "node_a", "node_b", "type", "N_kN", "M1_kNm", "M2_kNm", "utilization"]];
    model.members.forEach((m, i) => { const q = result.members[i]; rows.push([i + 1, nodeIndex(m.a) + 1, nodeIndex(m.b) + 1, m.type, q.N.toFixed(4), q.M1?.toFixed(4) ?? "", q.M2?.toFixed(4) ?? "", q.util == null ? "" : q.util.toFixed(4)]); });
    return rows.map(r => r.join(",")).join("\n");
  }
  async function copyText(text, btn, done = "Copied!") {
    try { await navigator.clipboard.writeText(text); flash(btn, done); }
    catch { const ta = $("#fem-export-text"); ta.hidden = false; ta.value = text; ta.select(); flash(btn, "Select + copy below"); }
  }
  function flash(btn, msg) { if (!btn) return; const old = btn.dataset.label || btn.textContent; btn.dataset.label = old; btn.textContent = msg; setTimeout(() => { btn.textContent = old; }, 1600); }
  function shareLink() {
    const compact = { p: model.preset, c: model.challenge ? 1 : 0, n: model.nodes.map(n => [n.x, n.y, n.support ? [n.support.kind[0], n.support.alpha || 0] : 0, n.load ? [n.load.fx, n.load.fy, n.load.mz] : 0, n.locked ? 1 : 0]),
      m: model.members.map(m => [nodeIndex(m.a), nodeIndex(m.b), m.type[0], m.mat, m.sec || 0, m.EA || 0, m.EI || 0]) };
    const b64 = btoa(unescape(encodeURIComponent(JSON.stringify(compact))));
    return location.href.split("#")[0] + "#s=" + b64;
  }
  function loadFromHash() {
    const m = location.hash.match(/#s=([A-Za-z0-9+/=]+)/); if (!m) return false;
    try {
      const o = JSON.parse(decodeURIComponent(escape(atob(m[1]))));
      const kinds = { p: "pin", r: "roller", f: "fixed" };
      nextId = 1;
      const nodes = o.n.map(q => ({ id: nextId++, x: +q[0], y: +q[1], support: q[2] ? { kind: kinds[q[2][0]] || "pin", alpha: +q[2][1] || 0 } : null, load: q[3] ? { fx: +q[3][0], fy: +q[3][1], mz: +q[3][2] } : null, locked: !!q[4] }));
      const members = o.m.filter(q => nodes[q[0]] && nodes[q[1]]).map(q => ({ id: nextId++, a: nodes[q[0]].id, b: nodes[q[1]].id, type: q[2] === "f" ? "frame" : "truss", mat: q[3] in MATERIALS || q[3] === "custom" ? q[3] : "steel", sec: q[4] in SECTIONS ? q[4] : "M", EA: +q[5] || undefined, EI: +q[6] || 0 }));
      model = { preset: o.p in PRESETS ? o.p : "blank", challenge: !!o.c, nodes, members };
      $("#fem-preset").value = model.preset; tipEl.textContent = "Loaded from a shared link.";
      root.classList.toggle("is-challenge", model.challenge);
      fit(); change(false); return true;
    } catch { return false; }
  }

  // ---------------------------------------------------------------- load test
  function startTest() {
    if (!result || !result.ok || !result.worst) { say("Load test needs a stable structure made of real materials."); flash($("#fem-test"), result && result.ok ? "Needs real materials" : "Make it stable first"); return; }
    stopTest(false);
    const target = opts.loadMult / result.worst.util;
    test = { phase: "ramp", t0: performance.now(), dur: reduced() ? 1 : 2600, target, shown: 0, member: result.worst.i, fail: result.worst.fail };
    root.classList.add("is-testing");
    kick();
  }
  function stopTest(rerender = true) {
    test = null; root.classList.remove("is-testing", "is-shaking");
    $("#fem-result-pop").hidden = true;
    if (rerender) render();
  }
  function finishTest() {
    test.phase = "broken"; test.shown = test.target;
    root.classList.add("is-shaking"); setTimeout(() => root.classList.remove("is-shaking"), 500);
    const pop = $("#fem-result-pop"), ratio = scoreRatio();
    const total = result.totalLoad / result.worst.util;
    pop.innerHTML = `<strong>${test.fail === "buckle" ? "Buckled!" : "Snapped!"}</strong>
      <span>It held <b>×${fmt(test.target, 2)}</b> your loads (${fmt(total, 0)} kN in total) before member ${test.member + 1} ${test.fail === "buckle" ? "buckled" : "gave way"}.${ratio ? ` That's ${fmt(ratio, 0)}× its own weight.` : ""}</span>
      <button class="btn btn-sm" type="button" id="fem-rebuild">Rebuild</button>`;
    pop.hidden = false;
    $("#fem-rebuild").addEventListener("click", () => stopTest());
    say(`Load test: failed at ${fmt(test.target, 2)} times the loads, member ${test.member + 1}.`);
  }

  // ---------------------------------------------------------------- animation loop
  function needsAnim() { return !!test && test.phase === "ramp" || (opts.wiggle && result && result.ok && !reduced()) || (result && !result.ok && result.mode && !reduced()); }
  function kick() { if (!anim) anim = requestAnimationFrame(loop); }
  function loop(t) {
    anim = null;
    if (test && test.phase === "ramp") {
      const p = Math.min(1, (t - test.t0) / test.dur), ease = p * p * (3 - 2 * p);
      test.shown = test.target * ease;
      if (p >= 1) finishTest();
    }
    render(t);
    if (needsAnim()) kick();
  }

  // ---------------------------------------------------------------- change pipeline
  function change(record = true) {
    if (record) { model.preset = model.preset; }
    solve(); render(); updatePanel(); writeHashSoon();
    if (needsAnim()) kick();
  }
  let hashTimer = null;
  function writeHashSoon() {
    clearTimeout(hashTimer);
    hashTimer = setTimeout(() => { try { history.replaceState(null, "", shareLink()); } catch {} }, 400);
  }

  // ---------------------------------------------------------------- pointer input
  svg.addEventListener("pointerdown", (e) => {
    if (e.button !== 0) return;
    if (test) stopTest();
    const { px, py } = pointer(e), hit = hitTest(px, py), w = toWorld(px, py);
    svg.setPointerCapture(e.pointerId);
    hideTip();
    if (tool === "move" || (tool === "node" && hit && hit.kind === "node")) {
      if (hit && hit.kind === "node") {
        selected = hit; const n = byId(model.nodes, hit.id);
        drag = { type: "node", id: hit.id, sx: px, sy: py, ox: n.x, oy: n.y, moved: false, locked: n.locked, before: snapshot() };
      } else if (hit && hit.kind === "member") { selected = hit; drag = null; }
      else { drag = { type: "pan", sx: px, sy: py, x0: view.x0, y0: view.y0, moved: false }; }
      render(); updatePanel(); return;
    }
    if (tool === "node") {
      if (hit && hit.kind === "member") { selected = hit; render(); updatePanel(); return; }
      pushUndo(); const n = addNode(snap(w.x), snap(w.y)); selected = { kind: "node", id: n.id }; change(); return;
    }
    if (tool === "member") {
      if (hit && hit.kind === "node") { drag = { type: "member", from: hit.id, px, py }; render(); return; }
      if (hit && hit.kind === "member") { selected = hit; render(); updatePanel(); return; }
      // start from empty space: make a node there first
      pushUndo(); const n = addNode(snap(w.x), snap(w.y)); drag = { type: "member", from: n.id, px, py, created: true }; change(false); return;
    }
    if (tool === "support" && hit && hit.kind === "node") {
      const n = byId(model.nodes, hit.id); if (n.locked || model.challenge) { flashTip("Supports are fixed in the challenge. Build with members!"); return; }
      pushUndo();
      const order = [null, "pin", "roller", "fixed"], cur = order.indexOf(n.support ? n.support.kind : null);
      const next = order[(cur + 1) % order.length];
      n.support = next ? { kind: next, alpha: n.support ? n.support.alpha || 0 : 0 } : null;
      selected = hit; change(); say(next ? `Node ${nodeIndex(n.id) + 1}: ${next} support` : `Node ${nodeIndex(n.id) + 1}: support removed`); return;
    }
    if (tool === "load" && hit && hit.kind === "node") {
      const n = byId(model.nodes, hit.id); if (n.locked || model.challenge) { flashTip("Challenge loads are fixed. Build something that carries them!"); return; }
      drag = { type: "load", node: hit.id, sx: px, sy: py, px, py, fx: 0, fy: 0, moved: false }; render(); return;
    }
    if (tool === "erase" && hit) {
      pushUndo();
      const ok = hit.kind === "node" ? removeNode(hit.id) : removeMember(hit.id);
      if (!ok) { undoStack.pop(); updateUndoButtons(); flashTip("Locked nodes can't be erased."); return; }
      if (selected && selected.id === hit.id) selected = null;
      change(); return;
    }
  });
  svg.addEventListener("pointermove", (e) => {
    const { px, py } = pointer(e);
    if (!drag) {
      const h = hitTest(px, py);
      const w = toWorld(px, py), sh = (tool === "node" || tool === "member") && !(h && h.kind === "node") ? { x: snap(w.x), y: snap(w.y) } : null;
      const moved = (sh && sh.x) !== (snapHover && snapHover.x) || (sh && sh.y) !== (snapHover && snapHover.y);
      snapHover = sh;
      if ((h && h.id) !== (hover && hover.id) || moved) { hover = h; render(); }
      showTip(h, e); return;
    }
    if (drag.type === "pan") {
      if (Math.hypot(px - drag.sx, py - drag.sy) > 3) drag.moved = true;
      view.x0 = drag.x0 - (px - drag.sx) / view.k; view.y0 = drag.y0 + (py - drag.sy) / view.k; render(); return;
    }
    if (drag.type === "node") {
      if (drag.locked) return;
      if (!drag.moved && Math.hypot(px - drag.sx, py - drag.sy) < 4) return;
      drag.moved = true;
      const n = byId(model.nodes, drag.id), w = toWorld(px, py);
      const nx = e.altKey ? Math.round(w.x * 100) / 100 : snap(w.x), ny = e.altKey ? Math.round(w.y * 100) / 100 : snap(w.y);
      if (model.nodes.some(q => q.id !== n.id && q.x === nx && q.y === ny)) return;
      if (n.x !== nx || n.y !== ny) { n.x = nx; n.y = ny; solve(); render(); updatePanel(); }
      return;
    }
    if (drag.type === "member") { drag.px = px; drag.py = py; render(); return; }
    if (drag.type === "load") {
      const n = byId(model.nodes, drag.node);
      let dx = (px - sx(n.x)) / PX_PER_KN, dy = -(py - sy(n.y)) / PX_PER_KN;
      let mag = Math.hypot(dx, dy), ang = Math.atan2(dy, dx);
      ang = Math.round(ang / (Math.PI / 12)) * (Math.PI / 12);     // 15° steps
      mag = Math.round(mag / 5) * 5;
      drag.fx = +(mag * Math.cos(ang)).toFixed(2); drag.fy = +(mag * Math.sin(ang)).toFixed(2);
      drag.px = sx(n.x) + drag.fx * PX_PER_KN; drag.py = sy(n.y) - drag.fy * PX_PER_KN;
      if (Math.hypot(px - drag.sx, py - drag.sy) > 6) drag.moved = true;
      render();
    }
  });
  const endDrag = (e) => {
    if (!drag) return;
    const d = drag; drag = null;
    if (d.type === "node") {
      if (d.moved) { undoStack.push(d.before); if (undoStack.length > 80) undoStack.shift(); redoStack = []; updateUndoButtons(); change(false); }
      return;
    }
    if (d.type === "pan") { if (!d.moved) { selected = null; render(); updatePanel(); } return; }
    if (d.type === "member") {
      const { px, py } = pointer(e), hit = hitTest(px, py);
      let target = hit && hit.kind === "node" ? hit.id : null;
      if (!target) {
        const w = toWorld(px, py), from = byId(model.nodes, d.from);
        if (Math.hypot(px - sx(from.x), py - sy(from.y)) < 10) { if (d.created) change(false); else render(); return; }
        if (!d.created) pushUndo();
        target = addNode(snap(w.x), snap(w.y)).id;
      } else if (!d.created) pushUndo();
      const m = addMember(d.from, target);
      if (m) { selected = { kind: "member", id: m.id }; say(`Member ${model.members.length} added`); }
      change(false); return;
    }
    if (d.type === "load") {
      if (!d.moved) { selected = { kind: "node", id: d.node }; render(); updatePanel(); return; }
      const n = byId(model.nodes, d.node);
      pushUndo();
      const mz = n.load ? n.load.mz : 0;
      n.load = d.fx || d.fy || mz ? { fx: d.fx, fy: d.fy, mz } : null;
      selected = { kind: "node", id: n.id }; change(); return;
    }
  };
  svg.addEventListener("pointerup", endDrag);
  svg.addEventListener("pointercancel", () => { drag = null; render(); });
  svg.addEventListener("pointerleave", () => { if (!drag) { hover = null; snapHover = null; hideTip(); render(); } });
  svg.addEventListener("wheel", (e) => {
    if (!(e.ctrlKey || e.metaKey)) return;     // plain wheel scrolls the page
    e.preventDefault(); const { px, py } = pointer(e); zoom(Math.exp(-e.deltaY * 0.0025), px, py);
  }, { passive: false });

  function showTip(h, e) {
    if (!h || !result || !result.ok) { hideTip(); return; }
    let html = "";
    if (h.kind === "member") {
      const i = model.members.findIndex(m => m.id === h.id), r = result.members[i], m = model.members[i];
      html = `<strong>Member ${i + 1}</strong> · ${m.type}<br>${fmt(Math.abs(r.N), 1)} kN ${r.N > 1e-9 ? "tension" : r.N < -1e-9 ? "compression" : ""}`
        + (m.type === "frame" ? `<br>M: ${fmt(r.M1, 1)} / ${fmt(r.M2, 1)} kN·m` : "") + (r.util != null ? `<br>${Math.round(r.util * 100)}% of capacity` : "");
    } else {
      const i = nodeIndex(h.id), f = result.first[i];
      html = `<strong>Node ${i + 1}</strong><br>moves ${fmt(Math.hypot(result.d[f], result.d[f + 1]) * 1000, 2)} mm`;
    }
    const r = stage.getBoundingClientRect();
    tooltip.innerHTML = html; tooltip.hidden = false;
    tooltip.style.left = Math.min(e.clientX - r.left + 14, r.width - 180) + "px";
    tooltip.style.top = (e.clientY - r.top + 14) + "px";
  }
  function hideTip() { tooltip.hidden = true; }
  let tipTimer = null;
  function flashTip(msg) { tipEl.textContent = msg; tipEl.classList.add("is-flash"); clearTimeout(tipTimer); tipTimer = setTimeout(() => { tipEl.classList.remove("is-flash"); setTool(tool); }, 2200); }

  // ---------------------------------------------------------------- toolbar
  function setTool(id) {
    tool = id;
    $$("[data-tool]", root).forEach(b => b.setAttribute("aria-pressed", String(b.dataset.tool === id)));
    stage.dataset.tool = id;
    const t = TOOLS.find(q => q.id === id);
    tipEl.textContent = t.tip;
  }
  $("#fem-tools").innerHTML = TOOLS.map(t => `<button type="button" class="fem-tool" data-tool="${t.id}" aria-pressed="false" title="${t.label} (${t.key})"><svg viewBox="0 0 24 24" aria-hidden="true">${TOOL_ICONS[t.id]}</svg><span>${t.label}</span><kbd>${t.key}</kbd></button>`).join("");
  $("#fem-tools").addEventListener("click", (e) => { const b = e.target.closest("[data-tool]"); if (b) setTool(b.dataset.tool); });
  $("#fem-preset").innerHTML = Object.entries(PRESETS).map(([k, p]) => `<option value="${k}">${p.label}</option>`).join("");
  $("#fem-preset").addEventListener("change", (e) => loadPreset(e.target.value));
  $("#fem-undo").addEventListener("click", undo);
  $("#fem-redo").addEventListener("click", redo);
  $("#fem-fit").addEventListener("click", () => { fit(); render(); });
  $("#fem-zoom-in").addEventListener("click", () => zoom(1.25));
  $("#fem-zoom-out").addEventListener("click", () => zoom(0.8));
  $("#fem-test").addEventListener("click", startTest);
  $$("[data-opt]", root).forEach(inp => {
    const k = inp.dataset.opt;
    if (inp.type === "checkbox") inp.checked = !!opts[k]; else inp.value = opts[k];
    inp.addEventListener(inp.type === "range" ? "input" : "change", () => {
      opts[k] = inp.type === "checkbox" ? inp.checked : inp.type === "range" ? parseFloat(inp.value) : inp.value;
      if (k === "loadMult") { $("#fem-mult-out").textContent = `×${fmt(opts.loadMult, 2)}`; solve(); }
      if (test) stopTest(false);
      render(); updatePanel();
      if (needsAnim()) kick();
    });
  });
  if (reduced()) { const wig = $('[data-opt="wiggle"]'); if (wig) { wig.disabled = true; wig.closest("label").title = "Off because your system asks for reduced motion"; } }
  $("#fem-copy-link").addEventListener("click", (e) => copyText(shareLink(), e.currentTarget, "Link copied!"));
  $("#fem-copy-matlab").addEventListener("click", (e) => copyText(matlabInput(), e.currentTarget, "MATLAB input copied!"));
  $("#fem-copy-csv").addEventListener("click", (e) => { const c = toCSV(); if (!c) { flash(e.currentTarget, "Nothing to copy yet"); return; } copyText(c, e.currentTarget, "CSV copied!"); });
  $("#fem-show-console").addEventListener("click", () => { const ta = $("#fem-export-text"); ta.hidden = false; ta.value = matlabConsole(); });

  document.addEventListener("keydown", (e) => {
    const t = e.target;
    if (t.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(t.tagName)) return;
    if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "z") { if (!root.contains(t) && t !== document.body) return; e.preventDefault(); e.shiftKey ? redo() : undo(); return; }
    if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "y") { e.preventDefault(); redo(); return; }
    if (e.ctrlKey || e.metaKey || e.altKey) return;
    const tl = TOOLS.find(q => q.key === e.key);
    if (tl && (root.contains(t) || t === document.body)) { setTool(tl.id); return; }
    if ((e.key === "Delete" || e.key === "Backspace") && selected && (root.contains(t) || t === document.body)) { e.preventDefault(); deleteSelected(); return; }
    if (e.key === "Escape" && (selected || test)) { selected = null; stopTest(false); render(); updatePanel(); return; }
    if (selected && selected.kind === "node" && /^Arrow/.test(e.key) && root.contains(t)) {
      const n = byId(model.nodes, selected.id); if (n.locked) return;
      e.preventDefault(); pushUndo();
      const s = e.shiftKey ? 0.1 : SNAP;
      if (e.key === "ArrowLeft") n.x = +(n.x - s).toFixed(3); if (e.key === "ArrowRight") n.x = +(n.x + s).toFixed(3);
      if (e.key === "ArrowUp") n.y = +(n.y + s).toFixed(3); if (e.key === "ArrowDown") n.y = +(n.y - s).toFixed(3);
      change();
    }
  });

  new ResizeObserver(() => { const k = view.k, cx = view.x0 + view.W / 2 / k, cy = view.y0 - view.H / 2 / k; resize(); view.x0 = cx - view.W / 2 / k; view.y0 = cy + view.H / 2 / k; render(); }).observe(stage);

  // ---------------------------------------------------------------- verification against the MATLAB reference
  async function verify() {
    const box = $("#fem-verify"); if (!box) return;
    try {
      const ref = await (await fetch("assets/data/solver-reference.json")).json();
      const p = PRESETS.matlab;
      const nodes = p.nodes.map(n => ({ x: n.x, y: n.y, sup: n.support ? { ...SUP_SPEC[n.support.kind], alpha: n.support.alpha } : null, load: n.load || null }));
      const elems = p.members.map(m => ({ a: m.a, b: m.b, frame: m.type === "frame", EA: m.EA, EI: m.EI }));
      const r = femSolve(nodes, elems);
      if (!r.ok) throw new Error("unstable");
      let worst = 0;
      const cmp = (a, b, scale) => { worst = Math.max(worst, Math.abs(a - b) / scale); };
      const dScale = Math.max(...ref.displacements.flatMap(q => [Math.abs(q.u), Math.abs(q.v), Math.abs(q.rot || 0)]));
      ref.displacements.forEach((q, i) => { const f = r.first[i]; cmp(r.d[f], q.u, dScale); cmp(r.d[f + 1], q.v, dScale); if (q.rot !== undefined) cmp(r.d[f + 2], q.rot, dScale); });
      const fScale = Math.max(...ref.members.flatMap(m => m.f ? m.f.map(Math.abs) : [Math.abs(m.N)]));
      ref.members.forEach((m, i) => { if (m.f) m.f.forEach((v, j) => cmp(r.members[i].f[j], v, fScale)); else cmp(r.members[i].N, m.N, fScale); });
      const reacts = r.reactions.flatMap(q => q.comps.map(c => c.value));
      ref.reactions.forEach((q, i) => cmp(reacts[i], q.value, fScale));
      const pass = worst < 1e-9;
      box.querySelector("[data-verify-result]").innerHTML = pass
        ? `<span class="fem-pass">✓ Match</span> Largest relative difference: ${worst.toExponential(1)} across every displacement, reaction and member force.`
        : `<span class="fem-fail">✗ Mismatch</span> Largest relative difference ${worst.toExponential(2)}.`;
      box.querySelector("[data-verify-js]").textContent = matlabConsole(r);
      box.querySelector("[data-verify-ref]").textContent = ref.console.join("\n");
    } catch (err) {
      box.querySelector("[data-verify-result]").textContent = "Couldn't load the reference file (open the site through a local server, not straight from disk).";
    }
  }

  // ---------------------------------------------------------------- boot
  setTool("move");
  updateUndoButtons();
  $("#fem-mult-out").textContent = `×${fmt(opts.loadMult, 2)}`;
  if (!loadFromHash()) loadPreset(new URLSearchParams(location.search).get("preset") in PRESETS ? new URLSearchParams(location.search).get("preset") : "bridge", { record: false });
  $$("[data-preset-link]").forEach(a => a.addEventListener("click", (e) => { e.preventDefault(); loadPreset(a.dataset.presetLink); root.scrollIntoView({ behavior: reduced() ? "auto" : "smooth", block: "start" }); }));
  $$("[data-matlab-link]").forEach(a => { const u = JD.CONFIG && JD.CONFIG.links && JD.CONFIG.links.matlabSource; if (u) a.href = u; });
  verify();
  window.FEM = { toClient: (x, y) => { const r = svg.getBoundingClientRect(); return [r.left + sx(x) * r.width / view.W, r.top + sy(y) * r.height / view.H]; }, femSolve, model: () => model, result: () => result, loadPreset, matlabInput, matlabConsole };
})();
