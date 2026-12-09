"use strict";
const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];
const NS = "http://www.w3.org/2000/svg";
function el(tag, attrs = {}, parent) {
  const e = document.createElementNS(NS, tag);
  for (const k in attrs) e.setAttribute(k, attrs[k]);
  if (parent) parent.appendChild(e);
  return e;
}
function text(parent, x, y, s, attrs = {}) {
  const t = el("text", Object.assign({ x, y, "font-size": 12, fill: "#1d1b20", "font-family": "Noto Sans, sans-serif" }, attrs), parent);
  t.textContent = s;
  return t;
}
const C = { dark: "#0D3B66", wheel: "#1565C0", team: "#E65100", ok: "#2E7D32", bad: "#C62828", grey: "#9e9e9e", deck: "#cfe3f7" };
const D2R = Math.PI / 180, R2D = 180 / Math.PI;

function tex(s, display = false) {
  try { return katex.renderToString(s, { throwOnError: false, displayMode: display }); } catch (e) { return s; }
}
function renderMath() {
  $$(".m").forEach(n => { n.innerHTML = tex(n.textContent); });
  $$(".mm").forEach(n => { n.innerHTML = tex(n.textContent, true); });
}
function segment(id, cb) {
  const box = $(id);
  $$("button", box).forEach(b => b.onclick = () => { $$("button", box).forEach(x => x.classList.remove("on")); b.classList.add("on"); cb(b.dataset.v); });
  return () => $("button.on", box).dataset.v;
}

/* ---------- paper constants ---------- */
const P = { g: 9.81, mw: 13.2, Mt: 9.8, a: 0.4, ts0: 0.117, Jr: 0.018, wmax: 28, I: 0.40, eta: 0.9 };
P.hmax = P.Jr * P.wmax;
const tauS = N => P.ts0 * N / (P.mw * P.g);
const dDelta = (dh, tk, tmax) => dh * dh * (tmax - tk) / (2 * P.I * tmax * tk);

/* ---------- 1. mechanism selector ---------- */
const MECH = {
  "side-0": [2, 0, "differential drive", "Both fixed wheels share one axle: the team turns while it drives, about an ICR on the axle line. It is also one inverted pendulum in pitch (Section 3)."],
  "side-1": null, "side-2": null,
  "fore-0": [1, 0, "straight line only", "Parallel, noncollinear axles admit no common ICR: the team can only drive straight. Unloaded rigid and pitch-hinge pairs left the path at the first corner."],
  "fore-1": [1, 1, "bicycle", "One steered joint places the ICR where the two axle lines cross."],
  "fore-2": [1, 2, "dual-steering (two-steer)", "Two steered joints can place the ICR anywhere. Each loaded joint steers only by reaction-wheel pulses, so the team steers at rest, locks, then drives the arc."],
  "one-0": [2, 0, "balancing unicycle", "A single x-wheel: it drives by leaning (sliding mass) and yaws by friction-gated reaction-wheel pulses."],
};
function buildMech() {
  const getL = segment("#mLayout", drawMech), getJ = segment("#mJoints", drawMech);
  function drawMech() {
    const L = getL(), J = getJ();
    let key = `${L}-${J}`;
    let note = "";
    if (L === "one") { key = "one-0"; note = "(joint state does not apply to one wheel)"; }
    if (L === "side" && J !== "0") { key = "side-0"; note = "The differential team drives with both joints locked; free joints are not used side by side."; }
    const [dm, ds, name, msg] = MECH[key];
    $("#kDm").textContent = dm; $("#kDs").textContent = ds; $("#kDM").textContent = dm + ds; $("#kName").textContent = name;
    $("#mMsg").innerHTML = msg + (note ? `<br><i>${note}</i>` : "");
    $("#mMsg").className = "msg " + (key === "fore-0" ? "bad" : "ok");
    const s = $("#mSvg"); s.innerHTML = "";
    const cx = 210, cy = 150, sc = 150; // 1 m = 150 px
    const wheel = (x, y, ang, steered) => {
      const g = el("g", { transform: `translate(${x},${y}) rotate(${ang})` }, s);
      el("rect", { x: -26, y: -9, width: 52, height: 18, rx: 6, fill: C.wheel }, g);
      el("line", { x1: -26, y1: 0, x2: 26, y2: 0, stroke: "#fff", "stroke-width": 1.5 }, g);
      if (steered) el("circle", { r: 13, fill: "none", stroke: C.team, "stroke-width": 2, "stroke-dasharray": "3 3" }, g);
    };
    const axle = (x, y, ang, col) => { const r = 400, c = Math.cos((ang + 90) * D2R), sn = Math.sin((ang + 90) * D2R); el("line", { x1: x - r * c, y1: y - r * sn, x2: x + r * c, y2: y + r * sn, stroke: col, "stroke-width": 1, "stroke-dasharray": "4 4" }, s); };
    if (L !== "one") el("rect", { x: cx - 120, y: cy - 68, width: 240, height: 136, rx: 6, fill: C.deck, stroke: C.dark, "stroke-width": 1.5, opacity: 0.8 }, s);
    // travel direction: +x to the right
    if (L === "one") {
      wheel(cx, cy, 0, false); axle(cx, cy, 0, C.grey);
      text(s, cx, cy + 50, "drives by leaning, yaws by pulses", { "text-anchor": "middle", fill: "#555" });
    } else if (L === "side" || (L === "side")) {
      const y1 = cy - P.a * sc * 0.5, y2 = cy + P.a * sc * 0.5;
      axle(cx, cy, 0, C.grey); wheel(cx, y1, 0, false); wheel(cx, y2, 0, false);
      // ICR on axle line
      const icr = [cx, cy - 110]; el("circle", { cx: icr[0], cy: icr[1], r: 5, fill: C.team }, s);
      text(s, icr[0] + 8, icr[1] + 4, "ICR on the axle line", { fill: C.team });
      el("path", { d: `M ${cx + 130} ${cy} A 150 150 0 0 0 ${cx + 60} ${cy - 120}`, fill: "none", stroke: C.ok, "stroke-width": 2.5, "marker-end": "url(#ar)" }, s);
    } else {
      const x1 = cx + P.a * sc * 0.5, x2 = cx - P.a * sc * 0.5;
      if (J === "0") {
        axle(x1, cy, 0, C.grey); axle(x2, cy, 0, C.grey); wheel(x1, cy, 0, false); wheel(x2, cy, 0, false);
        el("line", { x1: cx + 120, y1: cy, x2: cx + 190, y2: cy, stroke: C.ok, "stroke-width": 2.5, "marker-end": "url(#ar)" }, s);
        text(s, cx, cy + 95, "parallel axles: no ICR, straight only", { "text-anchor": "middle", fill: C.bad });
      } else {
        const Rt = 1.0, d = Math.atan(P.a / Rt) * R2D; // 21.8 deg
        const a1 = -d, a2 = J === "2" ? d : 0;
        const icrY = cy - (J === "2" ? Rt : 2 * P.a / Math.tan(d * D2R) / 1) * sc * 0.5;
        axle(x1, cy, a1, C.grey); axle(x2, cy, a2, C.grey); wheel(x1, cy, a1, true); if (J === "2") wheel(x2, cy, a2, true); else wheel(x2, cy, 0, false);
        const icrX = J === "2" ? cx : x2;
        el("circle", { cx: icrX, cy: icrY, r: 5, fill: C.team }, s);
        text(s, icrX + 8, icrY + 4, J === "2" ? `ICR (δ = ±${d.toFixed(1)}°)` : "ICR", { fill: C.team });
        el("path", { d: `M ${cx + 130} ${cy} A 150 150 0 0 0 ${cx + 60} ${cy - 120}`, fill: "none", stroke: C.ok, "stroke-width": 2.5, "marker-end": "url(#ar)" }, s);
      }
    }
    const defs = el("defs", {}, s); const m = el("marker", { id: "ar", viewBox: "0 0 10 10", refX: 8, refY: 5, markerWidth: 6, markerHeight: 6, orient: "auto-start-reverse" }, defs);
    el("path", { d: "M0,0 L10,5 L0,10 z", fill: C.ok }, m);
    text(s, 8, 292, "top view · travel to the right · blue: wheels · orange ring: steered joint", { "font-size": 10.5, fill: "#777" });
  }
  drawMech();
}

/* ---------- 2. load distribution and steering ---------- */
function buildLoad() {
  ["mb", "off", "tm"].forEach(id => $("#" + id).addEventListener("input", drawLoad));
  $$("#load .presets button").forEach(b => b.onclick = () => { const [mb, off, tm] = b.dataset.p.split(",").map(Number); $("#mb").value = mb; $("#off").value = off; $("#tm").value = tm; drawLoad(); });
  drawLoad();
}
function drawLoad() {
  const Mb = +$("#mb").value, off = +$("#off").value, tmax = +$("#tm").value;
  $("#oMb").textContent = Mb.toFixed(1) + " kg"; $("#oOff").textContent = off.toFixed(2) + " m"; $("#oTm").textContent = tmax.toFixed(3) + " N·m";
  const Mp = P.Mt + Mb, c = Mb * off / Mp, r1 = P.a, r2 = -P.a;
  const N1 = P.mw * P.g + Mp * P.g * (c - r2) / (r1 - r2), N2 = (2 * P.mw + Mp) * P.g - N1;
  const W = [[N1, "front"], [N2, "rear"]].map(([N, lab]) => {
    const ts = tauS(N), can = ts < tmax, env = ts < P.eta * tmax;
    const cap = can ? dDelta(P.hmax, ts, tmax) * R2D : 0;
    return { N, lab, ts, can, env, cap };
  });
  const s = $("#lSvg"); s.innerHTML = "";
  // deck + box
  el("rect", { x: 60, y: 60, width: 300, height: 12, fill: C.deck, stroke: C.dark }, s);
  const bx = 210 + off * 300 / 0.8 * 0.95;
  const bw = 30 + Math.min(70, Mb * 0.7);
  el("rect", { x: bx - bw / 2, y: 60 - Math.min(48, 14 + Mb * 0.3), width: bw, height: Math.min(48, 14 + Mb * 0.3), fill: "#E3A04F", stroke: "#8a5a1e" }, s);
  text(s, bx, 55 - Math.min(48, 14 + Mb * 0.3), `${Mb.toFixed(0)} kg`, { "text-anchor": "middle", "font-size": 11 });
  const wx = [210 + 0.4 * 300 / 0.8 * 0.95, 210 - 0.4 * 300 / 0.8 * 0.95];
  const Nmax = 900;
  W.forEach((w, i) => {
    const x = wx[i];
    el("circle", { cx: x, cy: 86, r: 13, fill: C.wheel }, s);
    const h = Math.min(90, w.N / Nmax * 90);
    el("rect", { x: x - 10, y: 104, width: 20, height: h, fill: w.env ? C.ok : (w.can ? "#F9A825" : C.bad) }, s);
    text(s, x, 104 + h + 13, `N = ${w.N.toFixed(0)} N`, { "text-anchor": "middle", "font-size": 11.5 });
    text(s, x, 22 + 0, `${w.lab}: τs = ${w.ts.toFixed(3)}`, { "text-anchor": "middle", "font-size": 11.5, fill: w.can ? C.dark : C.bad });
  });
  text(s, 210, 205, "lever rule along the dock line (fore–aft docks at ±0.4 m)", { "text-anchor": "middle", "font-size": 10.5, fill: "#777" });
  const MpMax1 = 2 * P.mw * (tmax / P.ts0 - 1), MpMax9 = 2 * P.mw * (P.eta * tmax / P.ts0 - 1);
  const allEnv = W.every(w => w.env), allCan = W.every(w => w.can);
  const m = $("#lMsg");
  m.className = "msg " + (allEnv ? "ok" : allCan ? "" : "bad");
  m.innerHTML = W.map(w => `<b>${w.lab}</b>: ${w.can ? `steerable; one full pulse from an empty flywheel turns at least <b>${w.cap.toFixed(1)}°</b> (Prop. 2)` : `<b>cannot steer</b>: τ<sub>s</sub> ≥ τ<sub>max</sub>, no pulse moves it (Prop. 3)`}`).join("<br>") +
    `<br>Envelope (τ<sub>s</sub> &lt; 0.9 τ<sub>max</sub> on both wheels): <b>${allEnv ? "dual-steering feasible" : "dual-steering rejected"}</b>; the differential layout needs no steering.` +
    `<br>Corollary 2, centered payload: largest steerable box ${Math.max(0, MpMax1 - P.Mt).toFixed(1)} kg (η = 1), ${Math.max(0, MpMax9 - P.Mt).toFixed(1)} kg (η = 0.9).`;
}

/* ---------- 3. differential pitch stability ---------- */
const PITCH = { nom: { S: 139, chi: 1.62, Je: 7.1, lab: "29.8 kg trolley and box" }, pipe: { S: 239, chi: 1.82, Je: null, lab: "60 kg pipe (62.8 kg with saddles)" } };
function buildPitch() {
  const getC = segment("#pCase", drawPitch), getG = segment("#pGain", drawPitch);
  $("#est").addEventListener("input", drawPitch);
  $$("#pitch .presets button").forEach(b => b.onclick = () => { $("#est").value = b.dataset.e; $$("#pGain button").forEach(x => x.classList.toggle("on", x.dataset.v === "sched")); drawPitch(); });
  function drawPitch() {
    const c = PITCH[getC()], g = getG(), est = +$("#est").value;
    $("#oEst").textContent = est.toFixed(2);
    const Shat = est * c.S;
    const Kp = g === "stock" ? 40 : Math.max(40, 1.25 * Shat), Kd = g === "stock" ? 4.5 : Math.max(4.5, 0.14 * Kp);
    const lhs = 2 * Kp * (1 + c.chi), k = lhs - c.S, stable = k > 0 && Kd > 0;
    const bound = 2.5 * (1 + c.chi) * Shat;
    const s = $("#pSvg"); s.innerHTML = "";
    const X = v => 20 + v / 1200 * 380;
    [["restoring 2Kₚ(1+χ)", lhs, stable ? C.ok : C.bad, 40], ["gravity Σmgh", c.S, C.team, 90]].forEach(([lab, v, col, y]) => {
      text(s, 20, y - 6, lab, { "font-size": 12 });
      el("rect", { x: X(0), y, width: Math.max(1, X(Math.min(v, 1200)) - X(0)), height: 18, fill: col, rx: 3 }, s);
      text(s, X(Math.min(v, 1200)) + 5, y + 13, v.toFixed(0) + " N·m/rad", { "font-size": 11 });
    });
    text(s, 20, 140, `Kₚ = ${Kp.toFixed(0)} N·m/rad, K_d = ${Kd.toFixed(1)} N·m·s/rad`, { "font-size": 12 });
    if (c.Je) {
      const wn = k > 0 ? Math.sqrt(k / c.Je) : NaN, zeta = k > 0 ? 2 * (1 + c.chi) * Kd / (2 * Math.sqrt(c.Je * k)) : NaN;
      text(s, 20, 162, k > 0 ? `natural frequency ${wn.toFixed(1)} rad/s, damping ratio ${zeta.toFixed(2)} (J_e = ${c.Je} kg·m²)` : "no positive pitch stiffness: the pendulum falls", { "font-size": 12, fill: k > 0 ? "#333" : C.bad });
    } else text(s, 20, 162, "J_e not reported for the pipe; condition only", { "font-size": 12, fill: "#777" });
    const m = $("#pMsg");
    m.className = "msg " + (stable ? "ok" : "bad");
    m.innerHTML = `${c.lab}: Σmgh = ${c.S} N·m/rad, χ = ${c.chi}. ` + (stable ? `<b>Locally stable</b> (Prop. 1), margin ${k.toFixed(0)} N·m/rad.` : `<b>Unstable</b>: 2Kₚ(1+χ) = ${lhs.toFixed(0)} &lt; Σmgh.`) +
      (g === "sched" ? `<br>Corollary 1: gains scheduled from this estimate stay stable for any true stiffness below 2.5(1+χ)·estimate = ${bound.toFixed(0)} N·m/rad${est < 1 ? ` (true value ${c.S})` : ""}.` : "<br>Stock gains are tuned for one wheel and a rider.");
  }
  drawPitch();
}

/* ---------- 4. barrier synchronization ---------- */
function buildBarrier() {
  const lanes = $("#lanes");
  lanes.innerHTML = `<span>wheel 1</span><div class="lane" id="ln1"></div><span>wheel 2</span><div class="lane" id="ln2"></div>`;
  let timer = null;
  function plan() {
    // approach times sampled in the reported docking window (18.6-26.2 s), 0.1-6.6 s apart
    const tA = 18.6 + Math.random() * (26.2 - 6.6 - 18.6) + 0.0;
    const gap = 0.1 + Math.random() * 6.5;
    const first = Math.random() < 0.5 ? 1 : 2;
    const t1 = first === 1 ? tA : tA + gap, t2 = first === 1 ? tA + gap : tA;
    const B1 = Math.max(t1, t2), lift = B1 + 4, carry = lift + 23, down = carry + 3;
    const ex1 = down + 5 + Math.random() * 2, ex2 = down + 5 + Math.random() * 2;
    return { t1, t2, B1, lift, carry, down, ex1, ex2, T: Math.max(ex1, ex2) + 1, first, gap };
  }
  function render(p, t) {
    const pct = v => (Math.min(v, t) / p.T * 100);
    [[1, p.t1, p.ex1], [2, p.t2, p.ex2]].forEach(([i, ta, ex]) => {
      const ln = $("#ln" + i); ln.innerHTML = "";
      const seg = (a, b, col, lab) => { if (t <= a) return; const d = document.createElement("i"); d.style.left = (a / p.T * 100) + "%"; d.style.width = (pct(b) - a / p.T * 100) + "%"; d.style.background = col; ln.appendChild(d); if (lab && (pct(b) - a / p.T * 100) > 12) { const e = document.createElement("em"); e.style.left = `calc(${a / p.T * 100}% + 6px)`; e.textContent = lab; ln.appendChild(e); } };
      seg(0, ta, C.wheel, "approach alone");
      seg(ta, p.B1, "#bdbdbd", "");
      seg(p.B1, p.down, C.team, "lift · carry · set down together");
      seg(p.down, ex, C.wheel, "leave");
      [p.B1, p.down].forEach(b => { if (t >= b) { const d = document.createElement("div"); d.className = "bar"; d.style.left = (b / p.T * 100) + "%"; ln.appendChild(d); } });
    });
    $("#bTime").textContent = `t = ${Math.min(t, p.T).toFixed(1)} s`;
    const m = $("#bMsg");
    if (t < Math.min(p.t1, p.t2)) m.innerHTML = "Each wheel drives to its own dock through a staging point.";
    else if (t < p.B1) m.innerHTML = `Wheel ${p.first} is docked and <b>waits at the barrier</b> (grey): nothing is lifted until both wheels are under their saddles.`;
    else if (t < p.down) m.innerHTML = `Both docked after a ${p.gap.toFixed(1)} s gap: they lower, latch, lock, schedule the gains, lift, and carry as one vehicle.`;
    else m.innerHTML = "Payload on its casters and both latches open: the stock gains return and each wheel reverses out alone.";
  }
  $("#bPlay").onclick = () => {
    clearInterval(timer);
    const p = plan(); let t = 0;
    timer = setInterval(() => { t += 0.5; render(p, t); if (t >= p.T) clearInterval(timer); }, 40);
  };
  const p0 = plan(); render(p0, p0.T);
  $("#bMsg").innerHTML = "Press play: approach times are sampled in the reported range (docks reached 0.1–6.6 s apart); the later phases are illustrative.";
}

/* ---------- video tabs ---------- */
function videoTabs(tabId, vidId, capId, items) {
  const box = $(tabId);
  items.forEach((it, i) => {
    const b = document.createElement("button");
    b.textContent = it.label;
    b.onclick = () => { $$("button", box).forEach(x => x.classList.remove("on")); b.classList.add("on"); $(vidId).src = it.src; $(capId).textContent = it.cap; };
    box.appendChild(b);
    if (i === 0) b.click();
  });
}

$("#copyBib").onclick = () => { navigator.clipboard?.writeText($("#bibText").textContent); $("#copyBib").textContent = "Copied"; setTimeout(() => $("#copyBib").textContent = "Copy", 1500); };

window.addEventListener("DOMContentLoaded", () => {
  renderMath();
  buildMech(); buildLoad(); buildPitch(); buildBarrier();
  videoTabs("#mTabs", "#mVid", "#mCap", [
    { label: "Differential", src: "static/videos/side.mp4", cap: "Side by side: one inverted pendulum with payload-scheduled gains; it turns while driving (23 s carry)." },
    { label: "Dual-steering", src: "static/videos/tandem.mp4", cap: "Fore–aft: stable in pitch; it stops, steers each joint to ±21.8° with reaction-wheel pulses, locks, and drives the arc." },
    { label: "Box forward", src: "static/videos/tandem_offset.mp4", cap: "Box 0.3 m forward: tire loads 349 N and 202 N; the heavier wheel has the smaller steering capacity." },
    { label: "Joints free", src: "static/videos/tandem_free.mp4", cap: "Joints free during the arc: the reaction wheels hold the angles against tire spin (flywheel 55% instead of 38%)." },
    { label: "Resting saddle", src: "static/videos/tandem_resting.mp4", cap: "Resting instead of latched: the payload follows by friction; about 5% more energy." },
    { label: "Locked straight", src: "static/videos/tandem_locked.mp4", cap: "Both joints locked straight: full reaction-wheel torque turns the trolley 0.0°, and the team aborts and sets it down." },
  ]);
  videoTabs("#rTabs", "#rVid", "#rCap", [
    { label: "Uniform 25 kg", src: "static/videos/rod_uniform.mp4", cap: "Uniform beam: symmetric docks, 266 N per tire, delivered within 4.6 cm." },
    { label: "Fitting, COM docks", src: "static/videos/rod_fitting.mp4", cap: "12 kg end fitting: docks placed about the estimated COM keep the tire loads within 3% (328 N, 320 N)." },
    { label: "Fitting, geometric docks", src: "static/videos/rod_naive.mp4", cap: "Docks at the geometric center: 396 N and 253 N, 44% of the mean apart." },
    { label: "60 kg pipe", src: "static/videos/rod_heavy.mp4", cap: "Gains scheduled from the payload stiffness; also delivered with a quarter of the true stiffness." },
    { label: "Pipe, stock gains", src: "static/videos/rod_stock.mp4", cap: "Stock gains violate Proposition 1 (226 < 239 N·m/rad): the wheels race under the falling pipe until it tips." },
  ]);
});
