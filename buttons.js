// ELKO-TECH · buttons: the frame is a circuit; current enters where the mouse came in.
// Two pulses start at the entry point, run around the frame in opposite directions and meet on the far side.
// Mouse devices only; without JS or with reduced motion a plain frame remains.
(() => {
  const NS = "http://www.w3.org/2000/svg";
  const buttons = [...document.querySelectorAll("[data-spark]")];
  if (!buttons.length) return;

  const calm = matchMedia("(prefers-reduced-motion: reduce)");
  const mouse = matchMedia("(hover: hover) and (pointer: fine)");
  const INSET = 0.75;       // line centred in the 1.5 px frame so clip-path does not cut it
  const TAIL = [            // pulse with a tail: [length, lag (fraction of perimeter), opacity]
    [0.05, 0, 1],
    [0.05, 0.035, 0.45],
    [0.05, 0.07, 0.18],
  ];

  // Button outline with the cut top-right corner (cut from CSS)
  const outline = (w, h, c) => {
    const i = INSET;
    return [[i, i], [w - c, i], [w - i, c], [w - i, h - i], [i, h - i]];
  };

  // Closest outline point to the cursor → position 0–1 along the path
  const paramAt = (pts, x, y) => {
    let total = 0, best = { d: Infinity, at: 0 };
    const segs = pts.map((p, k) => {
      const q = pts[(k + 1) % pts.length];
      const len = Math.hypot(q[0] - p[0], q[1] - p[1]);
      const seg = { p, q, len, start: total };
      total += len;
      return seg;
    });
    for (const s of segs) {
      const dx = s.q[0] - s.p[0], dy = s.q[1] - s.p[1];
      const t = Math.max(0, Math.min(1, ((x - s.p[0]) * dx + (y - s.p[1]) * dy) / (s.len * s.len)));
      const d = Math.hypot(s.p[0] + dx * t - x, s.p[1] + dy * t - y);
      if (d < best.d) best = { d, at: s.start + s.len * t };
    }
    return best.at / total;
  };

  for (const btn of buttons) {
    const svg = document.createElementNS(NS, "svg");
    svg.setAttribute("class", "spark");
    svg.setAttribute("aria-hidden", "true");
    const base = document.createElementNS(NS, "path");
    base.setAttribute("class", "spark__line");
    base.setAttribute("pathLength", "1");
    svg.append(base);
    // two pulses (clockwise and counter-clockwise), each with a tail
    const pulses = [1, -1].flatMap((dir) =>
      TAIL.map(([len, lag, op]) => {
        const p = document.createElementNS(NS, "path");
        p.setAttribute("class", "spark__pulse");
        p.setAttribute("pathLength", "1");
        p.style.strokeDasharray = `${len} ${1 - len}`;
        p.style.opacity = "0";
        svg.append(p);
        return { p, dir, len, lag, op };
      })
    );
    btn.prepend(svg);
    btn.classList.add("has-spark");

    let pts = [];
    const layout = () => {
      const w = btn.offsetWidth, h = btn.offsetHeight;
      const c = parseFloat(getComputedStyle(btn).getPropertyValue("--cut")) || 12;
      pts = outline(w, h, c);
      svg.setAttribute("viewBox", `0 0 ${w} ${h}`);
      const d = "M" + pts.map((p) => p.join(" ")).join(" L") + " Z";
      base.setAttribute("d", d);
      pulses.forEach(({ p }) => p.setAttribute("d", d));
    };
    new ResizeObserver(layout).observe(btn);
    layout();

    const fire = (at) => {
      if (calm.matches) return;
      for (const { p, dir, len, lag, op } of pulses) {
        // the dash starts at `at`; move it half the perimeter in direction `dir`
        const start = -(at - len / 2) + dir * lag;
        const end = start - dir * 0.5;
        p.getAnimations().forEach((a) => a.cancel());
        p.animate(
          [
            { strokeDashoffset: start, opacity: 0 },
            { opacity: op, offset: 0.12 },
            { opacity: op, offset: 0.8 },
            { strokeDashoffset: end, opacity: 0 },
          ],
          { duration: 650, easing: "cubic-bezier(.3, .6, .4, 1)", fill: "both" }
        );
      }
    };

    btn.addEventListener("pointerenter", (e) => {
      if (!mouse.matches) return;
      const r = btn.getBoundingClientRect();
      fire(paramAt(pts, e.clientX - r.left, e.clientY - r.top));
    });
    btn.addEventListener("focus", () => { if (btn.matches(":focus-visible")) fire(paramAt(pts, 0, btn.offsetHeight / 2)); });
  }
})();
