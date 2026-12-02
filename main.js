(() => {
  const root = document.documentElement;
  const store = {
    get(k) { try { return localStorage.getItem(k); } catch { return null; } },
    set(k, v) { try { localStorage.setItem(k, v); } catch {} },
  };

  // Theme toggle (remembers choice; otherwise follows the OS)
  const saved = store.get("theme");
  if (saved) root.dataset.theme = saved;
  const isDark = () =>
    root.dataset.theme ? root.dataset.theme === "dark"
                       : matchMedia("(prefers-color-scheme: dark)").matches;
  document.querySelector(".theme-toggle")?.addEventListener("click", () => {
    const next = isDark() ? "light" : "dark";
    root.dataset.theme = next;
    store.set("theme", next);
  });

  document.getElementById("year").textContent = new Date().getFullYear();

  const reduced = matchMedia("(prefers-reduced-motion: reduce)").matches;

  // Typewriter for the role line
  const el = document.querySelector(".typed");
  if (el && !reduced) {
    const words = el.dataset.words.split("|");
    let w = 0, i = words[0].length, deleting = true;
    const tick = () => {
      const word = words[w];
      el.textContent = word.slice(0, i);
      let delay = deleting ? 35 : 70 + Math.random() * 60;
      if (!deleting && i === word.length) { deleting = true; delay = 2200; }
      else if (deleting && i === 0) { deleting = false; w = (w + 1) % words.length; delay = 300; }
      else i += deleting ? -1 : 1;
      setTimeout(tick, delay);
    };
    setTimeout(tick, 2600);
  }

  // Fade sections in as they scroll into view
  if (!reduced && "IntersectionObserver" in window) {
    const targets = document.querySelectorAll(".section, .stats");
    const io = new IntersectionObserver((entries) => {
      for (const e of entries) if (e.isIntersecting) { e.target.classList.add("in"); io.unobserve(e.target); }
    }, { rootMargin: "0px 0px -8% 0px" });
    targets.forEach((t) => { t.classList.add("reveal"); io.observe(t); });
  }
})();
