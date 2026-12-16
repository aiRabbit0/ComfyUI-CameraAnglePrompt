// Escena 3D sencilla dibujada en canvas 2D (sin WebGL ni Three.js): orbita de la camara alrededor del sujeto,
// con tres puntos arrastrables: rotate (naranja), vertical (azul) y zoom (blanco).
const RAD = Math.PI / 180;
export const radiusFor = (zoom) => 2.6 - 0.16 * zoom; // zoom 0 lejos, 10 cerca
const ROT_TAB = 1.32; // el punto de rotate queda en un anillo exterior para no tapar a la camara

export function makeScene(w, h) {
  const yaw = -35 * RAD, pitch = 24 * RAD, D = 7;
  const cx = w / 2, cy = h * 0.55;
  const scale = Math.min(w / 6.4, h / 4.8);
  const proj = (x, y, z) => {
    const x1 = x * Math.cos(yaw) + z * Math.sin(yaw);
    const z1 = -x * Math.sin(yaw) + z * Math.cos(yaw);
    const y2 = y * Math.cos(pitch) - z1 * Math.sin(pitch);
    const z2 = y * Math.sin(pitch) + z1 * Math.cos(pitch);
    const k = D / (D - z2);
    return [cx + x1 * scale * k, cy - y2 * scale * k, k];
  };
  const P = (v) => proj(v[0], v[1], v[2]);
  const orbit = (az, el, R) => [R * Math.sin(az) * Math.cos(el), R * Math.sin(el), R * Math.cos(az) * Math.cos(el)];
  return { P, orbit, scale };
}

export function handlePositions(w, h, st) {
  const { P, orbit } = makeScene(w, h);
  const R = radiusFor(st.zoom), a = st.rotate * RAD, e = st.vertical * RAD;
  const C = orbit(a, e, R);
  return {
    rotate: P(orbit(a, 0, R * ROT_TAB)),
    vertical: P(C),
    zoom: P([C[0] * 0.5, C[1] * 0.5, C[2] * 0.5]),
  };
}

// Devuelve que punto hay bajo el mouse ("rotate" | "vertical" | "zoom" | null)
export function hitHandle(w, h, st, mx, my, radius = 14) {
  const hp = handlePositions(w, h, st);
  let best = null, bd = radius * radius;
  for (const k of ["vertical", "zoom", "rotate"]) {
    const dx = hp[k][0] - mx, dy = hp[k][1] - my, d = dx * dx + dy * dy;
    if (d < bd) { bd = d; best = k; }
  }
  return best;
}

// Valor del control que deja su punto lo mas cerca posible del mouse
export function pickValue(kind, w, h, st, mx, my) {
  const { P, orbit } = makeScene(w, h);
  const R = radiusFor(st.zoom), a = st.rotate * RAD, e = st.vertical * RAD;
  let best = null, bd = Infinity;
  const test = (val, p) => { const dx = p[0] - mx, dy = p[1] - my, d = dx * dx + dy * dy; if (d < bd) { bd = d; best = val; } };
  if (kind === "rotate") {
    for (let t = 0; t < 360; t++) test(t, P(orbit(t * RAD, 0, R * ROT_TAB)));
  } else if (kind === "vertical") {
    for (let t = -90; t <= 90; t++) test(t, P(orbit(a, t * RAD, R)));
  } else if (kind === "zoom") {
    for (let z = 0; z <= 10.0001; z += 0.5) {
      const C = orbit(a, e, radiusFor(z));
      test(z, P([C[0] * 0.5, C[1] * 0.5, C[2] * 0.5]));
    }
  }
  return best;
}

export function drawCameraScene(ctx, w, h, st) {
  const rotate = st.rotate || 0, vertical = st.vertical || 0, zoom = st.zoom == null ? 4 : st.zoom;
  const R = radiusFor(zoom), a = rotate * RAD, e = vertical * RAD;
  const { P, orbit, scale } = makeScene(w, h);

  ctx.clearRect(0, 0, w, h);
  ctx.fillStyle = "#14161c";
  ctx.fillRect(0, 0, w, h);

  const line = (p, q, color, width, dash) => {
    ctx.beginPath(); ctx.setLineDash(dash || []); ctx.strokeStyle = color; ctx.lineWidth = width || 1;
    ctx.moveTo(p[0], p[1]); ctx.lineTo(q[0], q[1]); ctx.stroke(); ctx.setLineDash([]);
  };
  const polyline = (pts, color, width, dash) => {
    ctx.beginPath(); ctx.setLineDash(dash || []); ctx.strokeStyle = color; ctx.lineWidth = width || 1;
    pts.forEach((p, i) => (i ? ctx.lineTo(p[0], p[1]) : ctx.moveTo(p[0], p[1])));
    ctx.stroke(); ctx.setLineDash([]);
  };

  // Suelo: anillo de azimut (la orbita real de la camara) y meridiano de elevacion
  const ring = [];
  for (let t = 0; t <= 360; t += 5) ring.push(P(orbit(t * RAD, 0, R)));
  polyline(ring, "#3a4152", 1.5);
  const mer = [];
  for (let t = -90; t <= 90; t += 5) mer.push(P(orbit(a, t * RAD, R)));
  polyline(mer, "#3a4152", 1.5, [4, 4]);
  // Arcos resaltados (camino corto): rotate desde el frente, vertical desde el ecuador
  const dA = rotate > 180 ? rotate - 360 : rotate;
  const arcA = [], nA = Math.max(2, Math.ceil(Math.abs(dA) / 3));
  for (let i = 0; i <= nA; i++) arcA.push(P(orbit((dA * i / nA) * RAD, 0, R)));
  polyline(arcA, "#e0a33a", 3);
  const arcE = [], nE = Math.max(2, Math.ceil(Math.abs(vertical) / 3));
  for (let i = 0; i <= nE; i++) arcE.push(P(orbit(a, (vertical * i / nE) * RAD, R)));
  polyline(arcE, "#4fb3e8", 3);

  // Etiquetas cardinales
  ctx.font = "bold 11px sans-serif"; ctx.textAlign = "center"; ctx.textBaseline = "middle";
  [["F", 0], ["R", 90], ["B", 180], ["L", 270]].forEach(([t, deg]) => {
    const p = P(orbit(deg * RAD, 0, R * 1.55));
    ctx.fillStyle = t === "F" ? "#e0a33a" : "#7d869a";
    ctx.fillText(t, p[0], p[1]);
  });

  // Sujeto: base, cuerpo, cabeza y flecha de frente
  const foot = P([0, -0.6, 0]), top = P([0, 0.5, 0]), head = P([0, 0.72, 0]);
  const disc = [];
  for (let t = 0; t <= 360; t += 15) disc.push(P([0.35 * Math.sin(t * RAD), -0.6, 0.35 * Math.cos(t * RAD)]));
  polyline(disc, "#6b7388", 1.5);
  line(foot, top, "#c9cfdc", 7 * head[2] * scale / 60);
  ctx.beginPath(); ctx.fillStyle = "#c9cfdc";
  ctx.arc(head[0], head[1], 0.2 * scale * head[2], 0, 2 * Math.PI); ctx.fill();
  const tip = P([0, -0.6, 0.8]);
  line(foot, tip, "#e0a33a", 2.5);
  ctx.beginPath(); ctx.fillStyle = "#e0a33a"; ctx.arc(tip[0], tip[1], 3.5, 0, 2 * Math.PI); ctx.fill();

  // Camara: sombra en el suelo, rayo al sujeto y cono de vision
  const C = orbit(a, e, R);
  const len = Math.hypot(C[0], C[1], C[2]) || 1;
  const d = [-C[0] / len, -C[1] / len, -C[2] / len];
  let right = [-d[2], 0, d[0]];
  let rl = Math.hypot(right[0], right[1], right[2]);
  if (rl < 1e-4) { right = [1, 0, 0]; rl = 1; }
  right = right.map((v) => v / rl);
  const up = [
    right[1] * d[2] - right[2] * d[1],
    right[2] * d[0] - right[0] * d[2],
    right[0] * d[1] - right[1] * d[0],
  ];
  const L = 0.6, hw = 0.3, hh = 0.21;
  const corner = (sx, sy) => [
    C[0] + d[0] * L + right[0] * hw * sx + up[0] * hh * sy,
    C[1] + d[1] * L + right[1] * hw * sx + up[1] * hh * sy,
    C[2] + d[2] * L + right[2] * hw * sx + up[2] * hh * sy,
  ];
  const cp = P(C), shadow = P([C[0], 0, C[2]]);
  line(cp, shadow, "#4fb3e8", 1, [3, 3]);
  ctx.beginPath(); ctx.fillStyle = "#4fb3e8"; ctx.arc(shadow[0], shadow[1], 3, 0, 2 * Math.PI); ctx.fill();
  line(cp, P([0, 0, 0]), "#e8eef9", 1, [5, 4]);
  const cs = [corner(-1, -1), corner(1, -1), corner(1, 1), corner(-1, 1)].map(P);
  ctx.beginPath(); cs.forEach((p, i) => (i ? ctx.lineTo(p[0], p[1]) : ctx.moveTo(p[0], p[1]))); ctx.closePath();
  ctx.fillStyle = "rgba(79,179,232,0.22)"; ctx.fill();
  ctx.strokeStyle = "#4fb3e8"; ctx.lineWidth = 1.5; ctx.stroke();
  cs.forEach((p) => line(cp, p, "#4fb3e8", 1.2));
  const t1 = P(corner(-0.5, 1.25)), t2 = P(corner(0.5, 1.25)), t3 = P(corner(0, 1.7));
  ctx.beginPath(); ctx.moveTo(t1[0], t1[1]); ctx.lineTo(t2[0], t2[1]); ctx.lineTo(t3[0], t3[1]); ctx.closePath();
  ctx.fillStyle = "#4fb3e8"; ctx.fill();

  // Puntos arrastrables (encima de todo)
  const hp = handlePositions(w, h, { rotate, vertical, zoom });
  line(P(orbit(a, 0, R)), hp.rotate, "#e0a33a", 1.5);
  const handle = (p, color, kind) => {
    const on = st.active === kind, hov = st.hover === kind;
    const r = on ? 10 : hov ? 9 : 7.5;
    ctx.beginPath(); ctx.arc(p[0], p[1], r + 3, 0, 2 * Math.PI);
    ctx.fillStyle = on || hov ? "rgba(255,255,255,0.18)" : "rgba(0,0,0,0.25)"; ctx.fill();
    ctx.beginPath(); ctx.arc(p[0], p[1], r, 0, 2 * Math.PI);
    ctx.fillStyle = color; ctx.fill();
    ctx.lineWidth = 2; ctx.strokeStyle = "#ffffff"; ctx.stroke();
  };
  handle(hp.rotate, "#e0a33a", "rotate");
  handle(hp.vertical, "#4fb3e8", "vertical");
  handle(hp.zoom, "#e8eef9", "zoom");

  // Textos
  ctx.textAlign = "left"; ctx.textBaseline = "top"; ctx.font = "11px sans-serif";
  ctx.fillStyle = "#e0a33a"; ctx.fillText("● Rotate " + Math.round(rotate) + "°", 8, 7);
  ctx.fillStyle = "#4fb3e8"; ctx.fillText("● Vertical " + Math.round(vertical) + "°", 8, 21);
  ctx.fillStyle = "#e8eef9"; ctx.fillText("● Zoom " + Number(zoom).toFixed(1), 8, 35);
  ctx.textAlign = "right"; ctx.textBaseline = "bottom"; ctx.fillStyle = "#6b7388";
  ctx.fillText("arrastra los puntos · o el fondo para orbitar · rueda: zoom", w - 8, h - 6);
  return hp;
}
