// Interactive ride map: pan by dragging, zoom with buttons, double-click,
// ctrl/⌘ + scroll, trackpad pinch or two-finger pinch on touch screens.
(() => {
  const svg = document.querySelector(".rmap");
  if (!svg) return;
  const win = svg.closest(".rmap-win");
  const readout = win.querySelector(".rm-read");
  const hint = win.querySelector(".rm-hint");
  const pattern = svg.querySelector("#dots");
  const dot = pattern.querySelector("circle");
  const scaled = [...svg.querySelectorAll(".k")];

  // Same projection the map was generated with (map units; 1° lat = 100).
  const C = Math.cos((46 * Math.PI) / 180);
  const toLonLat = (x, y) => [x / (C * 100) + 20, 48.5 - y / 100];
  const HOME = { x0: 163, y0: 75, x1: 330, y1: 245 };   // north-west Transylvania
  const ALL = { x0: 10, y0: 15, x1: 690, y1: 495 };     // all of Romania

  let cx = 0, cy = 0, upp = 1, homeUpp = 1, allUpp = 1;
  const W = () => svg.clientWidth || 1, H = () => svg.clientHeight || 1;
  const fitUpp = (b) => Math.max((b.x1 - b.x0) / W(), (b.y1 - b.y0) / H());

  function fit(b) {
    upp = fitUpp(b);
    cx = (b.x0 + b.x1) / 2;
    cy = (b.y0 + b.y1) / 2;
  }

  function clamp() {
    upp = Math.min(Math.max(upp, homeUpp / 8), allUpp * 1.1);
    cx = Math.min(Math.max(cx, ALL.x0), ALL.x1);
    cy = Math.min(Math.max(cy, ALL.y0), ALL.y1);
  }

  function apply() {
    clamp();
    const w = W() * upp, h = H() * upp;
    svg.setAttribute("viewBox", `${cx - w / 2} ${cy - h / 2} ${w} ${h}`);
    // keep labels, markers and the dot texture the same size on screen
    for (const g of scaled) g.setAttribute("transform", `scale(${upp})`);
    const step = 7 * upp;
    pattern.setAttribute("width", step);
    pattern.setAttribute("height", step);
    dot.setAttribute("cx", step / 2);
    dot.setAttribute("cy", step / 2);
    dot.setAttribute("r", 0.9 * upp);
    svg.classList.toggle("far", upp > homeUpp * 1.7);
    svg.classList.toggle("vfar", upp > homeUpp * 2.6);
    win.querySelector(".rm-zoom").textContent = `${(homeUpp / upp).toFixed(1)}x`;
  }

  function reset(b) {
    homeUpp = fitUpp(HOME);
    allUpp = fitUpp(ALL);
    fit(b);
    apply();
  }

  // zoom by factor f keeping the point under (px, py) fixed
  function zoomAt(f, px = W() / 2, py = H() / 2) {
    const mx = cx + (px - W() / 2) * upp, my = cy + (py - H() / 2) * upp;
    const before = upp;
    upp = Math.min(Math.max(upp * f, homeUpp / 8), allUpp * 1.1);
    if (upp === before) return;
    cx = mx - (px - W() / 2) * upp;
    cy = my - (py - H() / 2) * upp;
    apply();
  }

  const local = (e) => {
    const r = svg.getBoundingClientRect();
    return [e.clientX - r.left, e.clientY - r.top];
  };

  function showCoords(px, py) {
    const [lon, lat] = toLonLat(cx + (px - W() / 2) * upp, cy + (py - H() / 2) * upp);
    readout.textContent = `${lat.toFixed(3)}°N ${lon.toFixed(3)}°E`;
  }

  // --- pointers: drag to pan, two pointers to pinch
  const pts = new Map();
  let pinch = null, moved = false;
  svg.addEventListener("pointerdown", (e) => {
    pts.set(e.pointerId, local(e));
    svg.setPointerCapture(e.pointerId);
    moved = false;
    if (pts.size === 2) {
      const [a, b] = [...pts.values()];
      pinch = { d: Math.hypot(a[0] - b[0], a[1] - b[1]) };
    }
    svg.classList.add("grabbing");
  });
  svg.addEventListener("pointermove", (e) => {
    const p = local(e);
    if (!pts.has(e.pointerId)) {
      if (e.pointerType !== "mouse") return;
      const place = e.target.closest?.(".place");
      if (place) readout.textContent = place.dataset.info; else showCoords(...p);
      return;
    }
    const prev = pts.get(e.pointerId);
    pts.set(e.pointerId, p);
    if (pts.size === 1) {
      const dx = p[0] - prev[0], dy = p[1] - prev[1];
      if (Math.abs(dx) + Math.abs(dy) > 0) moved = true;
      cx -= dx * upp; cy -= dy * upp;
      apply();
    } else if (pts.size === 2 && pinch) {
      const [a, b] = [...pts.values()];
      const d = Math.hypot(a[0] - b[0], a[1] - b[1]);
      if (d > 0) zoomAt(pinch.d / d, (a[0] + b[0]) / 2, (a[1] + b[1]) / 2);
      pinch.d = d; moved = true;
    }
  });
  const end = (e) => {
    pts.delete(e.pointerId);
    if (pts.size < 2) pinch = null;
    if (!pts.size) svg.classList.remove("grabbing");
  };
  svg.addEventListener("pointerup", end);
  svg.addEventListener("pointercancel", end);

  svg.addEventListener("dblclick", (e) => { e.preventDefault(); zoomAt(0.5, ...local(e)); });

  // plain scroll keeps scrolling the page; ctrl/⌘ + scroll (and trackpad pinch) zooms
  let hintTimer;
  svg.addEventListener("wheel", (e) => {
    if (e.ctrlKey || e.metaKey) {
      e.preventDefault();
      zoomAt(Math.exp(Math.max(-1, Math.min(1, e.deltaY * 0.01))), ...local(e));
    } else {
      hint.classList.add("on");
      clearTimeout(hintTimer);
      hintTimer = setTimeout(() => hint.classList.remove("on"), 1400);
    }
  }, { passive: false });

  // --- place markers: hover, focus or tap shows details in the status line
  for (const g of svg.querySelectorAll(".place")) {
    const info = () => { readout.textContent = g.dataset.info; };
    g.addEventListener("pointerenter", info);
    g.addEventListener("focus", info);
    g.addEventListener("click", (e) => { if (!moved) info(); });
  }

  // --- buttons and keyboard
  win.querySelector(".rm-ctrl").addEventListener("click", (e) => {
    const act = e.target.closest("button")?.dataset.act;
    if (act === "in") zoomAt(0.6);
    else if (act === "out") zoomAt(1 / 0.6);
    else if (act === "home") reset(HOME);
    else if (act === "all") reset(ALL);
  });
  svg.addEventListener("keydown", (e) => {
    const k = { "+": () => zoomAt(0.6), "=": () => zoomAt(0.6), "-": () => zoomAt(1 / 0.6),
      ArrowLeft: () => { cx -= 40 * upp; apply(); }, ArrowRight: () => { cx += 40 * upp; apply(); },
      ArrowUp: () => { cy -= 40 * upp; apply(); }, ArrowDown: () => { cy += 40 * upp; apply(); } }[e.key];
    if (k) { e.preventDefault(); k(); }
  });

  let touched = false;
  ["pointerdown", "wheel", "keydown"].forEach((t) => svg.addEventListener(t, () => { touched = true; }, { once: true }));
  new ResizeObserver(() => { if (!touched) reset(HOME); else apply(); }).observe(svg);
  reset(HOME);
  win.classList.add("live");
})();
