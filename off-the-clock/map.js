// Interactive ride map: pan by dragging, zoom with buttons, double-click,
// ctrl/⌘ + scroll, trackpad pinch or two-finger pinch on touch screens.
// Clicking a place (or a ride-log row) opens a details window with photos.

// Photos per place, shown in the details window. Paths are relative to this page.
// Photos are square crops; `pos` is the focal point kept in view when a phone
// shows them in a wider strip, e.g. { src, alt, pos: "50% 70%" }.
const PHOTOS = {
  "cluj-napoca": [
    { src: "photos/cluj-napoca-1.jpg", alt: "Ornate old-town façades in Cluj-Napoca framing the dome of the Orthodox cathedral", pos: "50% 60%" },
  ],
  tarnita: [
    { src: "photos/tarnita-1.jpg", alt: "Blue Yamaha MT-07 parked in front of a rock face on the road to Tarnița", pos: "50% 65%" },
  ],
  belis: [
    { src: "photos/belis-1.jpg", alt: "The MT-07 parked on gravel with two adventure bikes near Beliș, pine trees behind", pos: "50% 45%" },
  ],
  rimetea: [
    { src: "photos/rimetea-1.jpg", alt: "The MT-07 and a friend's adventure bike stopped on a paved lot near Rimetea, green hills behind", pos: "50% 40%" },
  ],
  rohia: [
    { src: "photos/rohia-1.jpg", alt: "Rohia monastery's churches and copper roofs among green hills under low cloud", pos: "50% 40%" },
  ],
  "turda-gorge": [
    { src: "photos/turda-gorge-1.jpg", alt: "The MT-07 parked on a paved square near Turda Gorge, green fields behind", pos: "50% 55%" },
  ],
  "sipote-waterfall": [
    { src: "photos/sipote-waterfall-1.jpg", alt: "Șipote Waterfall: water spilling over mossy orange travertine in the forest", pos: "50% 55%" },
  ],
};

(() => {
  const svg = document.querySelector(".rmap");
  if (!svg) return;
  const win = svg.closest(".rmap-win");
  const stage = win.querySelector(".rm-stage");
  const readout = win.querySelector(".rm-read");
  const hint = win.querySelector(".rm-hint");
  const pattern = svg.querySelector("#dots");
  const dot = pattern.querySelector("circle");
  const scaled = [...svg.querySelectorAll(".k")];
  const places = new Map([...svg.querySelectorAll(".place")].map((g) => [g.dataset.slug, g]));
  const reduced = matchMedia("(prefers-reduced-motion: reduce)").matches;

  // Same projection the map was generated with (map units; 1° lat = 100).
  const C = Math.cos((46 * Math.PI) / 180);
  const toLonLat = (x, y) => [x / (C * 100) + 20, 48.5 - y / 100];
  const HOME = { x0: 163, y0: 75, x1: 330, y1: 245 };   // north-west Transylvania
  const ALL = { x0: 10, y0: 15, x1: 690, y1: 495 };     // all of Romania

  let cx = 0, cy = 0, upp = 1, homeUpp = 1, allUpp = 1;
  const W = () => svg.clientWidth || 1, H = () => svg.clientHeight || 1;
  const fitUpp = (b) => Math.max((b.x1 - b.x0) / W(), (b.y1 - b.y0) / H());
  const clampUpp = (u) => Math.min(Math.max(u, homeUpp / 8), allUpp * 1.1);

  function apply() {
    upp = clampUpp(upp);
    cx = Math.min(Math.max(cx, ALL.x0), ALL.x1);
    cy = Math.min(Math.max(cy, ALL.y0), ALL.y1);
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
    positionPop();
  }

  function reset(b) {
    homeUpp = fitUpp(HOME);
    allUpp = fitUpp(ALL);
    upp = fitUpp(b);
    cx = (b.x0 + b.x1) / 2;
    cy = (b.y0 + b.y1) / 2;
    apply();
  }

  // zoom by factor f keeping the point under (px, py) fixed
  function zoomAt(f, px = W() / 2, py = H() / 2) {
    const mx = cx + (px - W() / 2) * upp, my = cy + (py - H() / 2) * upp;
    const next = clampUpp(upp * f);
    if (next === upp) return;
    upp = next;
    cx = mx - (px - W() / 2) * upp;
    cy = my - (py - H() / 2) * upp;
    apply();
  }

  const local = (e) => {
    const r = svg.getBoundingClientRect();
    return [e.clientX - r.left, e.clientY - r.top];
  };
  const toScreen = (x, y) => [(x - cx) / upp + W() / 2, (y - cy) / upp + H() / 2];

  function showCoords(px, py) {
    const [lon, lat] = toLonLat(cx + (px - W() / 2) * upp, cy + (py - H() / 2) * upp);
    readout.textContent = `${lat.toFixed(3)}°N ${lon.toFixed(3)}°E`;
  }

  // ---------------------------------------------------------------- details window
  const pop = win.querySelector(".rm-pop");
  const photoBox = pop.querySelector(".rm-pop-photo");
  const nav = pop.querySelector(".rm-pop-nav");
  let current = null, photoIdx = 0;

  function renderPhoto() {
    const list = PHOTOS[current.dataset.slug] || [];
    photoBox.replaceChildren();
    if (!list.length) {
      const p = document.createElement("p");
      p.className = "empty";
      p.textContent = "[ photo coming soon ]";
      photoBox.append(p);
    } else {
      const ph = list[photoIdx];
      const img = new Image();
      img.src = ph.src;
      img.alt = ph.alt || current.dataset.name;
      img.decoding = "async";
      if (ph.pos) img.style.objectPosition = ph.pos;
      photoBox.append(img);
    }
    nav.hidden = list.length < 2;
    pop.querySelector(".rm-pop-count").textContent = `${photoIdx + 1}/${list.length}`;
    const file = list.length ? list[photoIdx].src.split("/").pop() : `${current.dataset.slug}.jpg`;
    pop.querySelector(".rm-pop-title").textContent = `~/rides/${file}`;
  }

  function positionPop() {
    if (!current || pop.hidden) return;
    const sheet = W() < 560;
    pop.classList.toggle("sheet", sheet);
    if (sheet) return;
    const [mx, my] = toScreen(+current.dataset.x, +current.dataset.y);
    const pw = pop.offsetWidth, ph = pop.offsetHeight, gap = 18;
    // open on the side opposite the place's label, so the label stays readable
    const labelRight = current.querySelector("text")?.getAttribute("text-anchor") === "start";
    const leftSide = mx - gap - pw, rightSide = mx + gap;
    let left = labelRight ? leftSide : rightSide;
    if (left < 8) left = rightSide;
    else if (left + pw > W() - 8) left = leftSide;
    left = Math.min(Math.max(left, 8), W() - pw - 8);
    const top = Math.min(Math.max(my - ph / 2, 8), H() - ph - 8);
    pop.style.left = `${left}px`;
    pop.style.top = `${top}px`;
  }

  function openPlace(slug, { center = false } = {}) {
    const g = places.get(slug);
    if (!g) return;
    current?.classList.remove("active");
    current = g;
    g.classList.add("active");
    photoIdx = 0;
    pop.querySelector(".pp-name").textContent = g.dataset.name;
    pop.querySelector(".pp-county").textContent = g.dataset.county;
    const hq = g.dataset.season === "hq";
    pop.querySelector(".pp-season-dt").textContent = hq ? "hq" : "season";
    pop.querySelector(".pp-season").textContent = hq ? "where I'm based" : g.dataset.season;
    readout.textContent = g.dataset.info;
    renderPhoto();
    pop.hidden = false;
    if (center || W() < 560) {
      if (center) upp = Math.min(upp, homeUpp);
      cx = +g.dataset.x;
      cy = +g.dataset.y;
      // on phones the window covers the lower part of the map: centre the place
      // in the strip that stays visible above it
      if (W() < 560) {
        const target = Math.max((H() - pop.offsetHeight - 8) / 2, 28);
        cy += (H() / 2 - target) * upp;
      }
    }
    apply();
  }

  function closePlace() {
    if (!current) return;
    current.classList.remove("active");
    current = null;
    pop.hidden = true;
  }

  pop.querySelector(".rm-pop-x").addEventListener("click", closePlace);
  nav.addEventListener("click", (e) => {
    const d = +e.target.closest("button")?.dataset.d;
    if (!d || !current) return;
    const n = (PHOTOS[current.dataset.slug] || []).length;
    photoIdx = (photoIdx + d + n) % n;
    renderPhoto();
  });
  document.addEventListener("keydown", (e) => { if (e.key === "Escape") closePlace(); });

  for (const btn of document.querySelectorAll(".log-row")) {
    btn.addEventListener("click", () => {
      openPlace(btn.dataset.slug, { center: true });
      win.scrollIntoView({ behavior: reduced ? "auto" : "smooth", block: "center" });
    });
  }

  // ---------------------------------------------------------------- pointers
  const pts = new Map();
  let pinch = null, moved = false, downOn = null;
  svg.addEventListener("pointerdown", (e) => {
    pts.set(e.pointerId, local(e));
    moved = false;
    downOn = e.target.closest(".place");
    if (pts.size === 2) {
      const [a, b] = [...pts.values()];
      pinch = { d: Math.hypot(a[0] - b[0], a[1] - b[1]) };
    }
  });
  svg.addEventListener("pointermove", (e) => {
    const p = local(e);
    if (!pts.has(e.pointerId)) {
      if (e.pointerType !== "mouse") return;
      const place = e.target.closest(".place");
      if (place) readout.textContent = place.dataset.info;
      else if (!current) showCoords(...p);
      return;
    }
    const prev = pts.get(e.pointerId);
    pts.set(e.pointerId, p);
    if (pts.size === 1) {
      const dx = p[0] - prev[0], dy = p[1] - prev[1];
      if (!moved && Math.abs(dx) + Math.abs(dy) < 3) { pts.set(e.pointerId, prev); return; }
      if (!moved) { moved = true; svg.setPointerCapture(e.pointerId); svg.classList.add("grabbing"); }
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
    const wasTap = pts.size === 1 && !moved && e.type === "pointerup";
    pts.delete(e.pointerId);
    if (pts.size < 2) pinch = null;
    if (!pts.size) svg.classList.remove("grabbing");
    if (wasTap) {
      if (downOn) openPlace(downOn.dataset.slug);
      else closePlace();
    }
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

  // ---------------------------------------------------------------- buttons and keyboard
  win.querySelector(".rm-ctrl").addEventListener("click", (e) => {
    const act = e.target.closest("button")?.dataset.act;
    if (act === "in") zoomAt(0.6);
    else if (act === "out") zoomAt(1 / 0.6);
    else if (act === "home") reset(HOME);
    else if (act === "all") reset(ALL);
  });
  svg.addEventListener("keydown", (e) => {
    const place = e.target.closest?.(".place");
    if (place && (e.key === "Enter" || e.key === " ")) { e.preventDefault(); openPlace(place.dataset.slug); return; }
    const k = { "+": () => zoomAt(0.6), "=": () => zoomAt(0.6), "-": () => zoomAt(1 / 0.6),
      ArrowLeft: () => { cx -= 40 * upp; apply(); }, ArrowRight: () => { cx += 40 * upp; apply(); },
      ArrowUp: () => { cy -= 40 * upp; apply(); }, ArrowDown: () => { cy += 40 * upp; apply(); } }[e.key];
    if (k) { e.preventDefault(); k(); }
  });

  let touched = false;
  const mark = () => { touched = true; };
  ["pointerdown", "wheel", "keydown"].forEach((t) => svg.addEventListener(t, mark, { once: true }));
  win.querySelector(".rm-ctrl").addEventListener("click", mark, { once: true });
  document.querySelectorAll(".log-row").forEach((b) => b.addEventListener("click", mark, { once: true }));
  new ResizeObserver(() => { if (!touched) reset(HOME); else apply(); }).observe(svg);
  reset(HOME);
  win.classList.add("live");
})();
