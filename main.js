(() => {
  document.getElementById("year").textContent = new Date().getFullYear();
  const reduced = matchMedia("(prefers-reduced-motion: reduce)").matches;

  // Typewriter role line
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

  // Fade sections in on scroll
  if (!reduced && "IntersectionObserver" in window) {
    const io = new IntersectionObserver((es) => {
      for (const e of es) if (e.isIntersecting) { e.target.classList.add("in"); io.unobserve(e.target); }
    }, { rootMargin: "0px 0px -8% 0px" });
    document.querySelectorAll(".section, .stats-wrap").forEach((t) => { t.classList.add("reveal"); io.observe(t); });
  }
})();
