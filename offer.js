// 03 Oferta (docs/sekcje/03-oferta.md): every card opens with a looping night scheme (SVG, Web Animations).
// One small engine for all scenes. Each scene loops (data-loop, ms); elements describe themselves with data attributes:
//   pulse  a warm segment runs along the path (speed SPEED); its arrival is a time other elements can wait for
//   on     fades in (to data-to) and stays until the scene goes dark
//   draw   a line draws itself (needs pathLength="1")
//   blink  flashes with data-period until the scene goes dark
//   flash  lightning: two quick flashes
//   move   moves through points "x,y@ms;…"
//   sweep  slow back-and-forth rotation (independent of the loop)
// Timing: data-start (ms in the loop) or data-after (id of an earlier event) + data-delay.
// A scene starts when the page cable reaches its card (.is-lit from cable.js; without the cable: at once) and only
// runs while on screen, so the cards light up in the order the cable reaches them.
// Without JS or with reduced motion every scene stays a still picture in its lit state (that is the markup).
(() => {
  const calm = matchMedia("(prefers-reduced-motion: reduce)");
  if (calm.matches) return;
  // switched to reduced motion while the page is open (review 03): every animation is removed, so each scene
  // shows its lit markup state; the scenes stay still until a reload
  const all = [];
  calm.addEventListener("change", (e) => { if (e.matches) all.splice(0).forEach((a) => a.cancel()); });
  const SPEED = 0.42;                       // px per ms
  const hasCable = () => document.documentElement.classList.contains("has-cable");

  document.querySelectorAll(".card__scene").forEach((svg) => {
    const T = +svg.dataset.loop || 8000, OFF = T - 1400, DARK = T - 500;
    const at = (ms) => Math.min(1, Math.max(0, ms / T));
    const anims = [];
    const run = (el, frames, opts) => {
      const a = el.animate(frames, { duration: T, iterations: Infinity, fill: "both", ...opts });
      a.pause();                            // every scene waits dark at the start of its loop
      anims.push(a);
      all.push(a);
    };
    const ends = {};
    const todo = new Set(svg.querySelectorAll("[data-anim]"));
    const startOf = (el) => {
      const d = el.dataset;
      if (d.start) return +d.start;
      if (d.after && d.after in ends) return ends[d.after] + (+d.delay || 0);
      return null;
    };
    // resolve times in passes (an element may wait for one later in the markup)
    for (let pass = 0; pass < 6 && todo.size; pass++) {
      todo.forEach((el) => {
        const s = startOf(el);
        if (s === null && !["sweep", "move"].includes(el.dataset.anim)) return;
        todo.delete(el);
        const d = el.dataset, kind = d.anim;
        if (kind === "pulse") {
          const L = el.getTotalLength(), seg = +d.seg || 46, arrive = s + L / SPEED;
          if (el.id) ends[el.id] = arrive;
          el.style.strokeDasharray = `${seg} ${L + seg}`;
          run(el, [
            { offset: 0, strokeDashoffset: seg, opacity: 0 },
            { offset: at(s), strokeDashoffset: seg, opacity: 1 },
            { offset: at(arrive), strokeDashoffset: seg - L, opacity: 1 },
            { offset: at(arrive + 120), strokeDashoffset: -L, opacity: 0 },
            { offset: 1, strokeDashoffset: -L, opacity: 0 },
          ]);
        } else if (kind === "on") {
          const to = d.to ? +d.to : 1, dur = +d.dur || 300;
          if (el.id) ends[el.id] = s;
          run(el, [
            { offset: 0, opacity: 0 }, { offset: at(s), opacity: 0 }, { offset: at(s + dur), opacity: to },
            { offset: at(OFF), opacity: to }, { offset: at(DARK), opacity: 0 }, { offset: 1, opacity: 0 },
          ]);
        } else if (kind === "draw") {
          const dur = +d.dur || 700, op = +getComputedStyle(el).opacity || 1;
          if (el.id) ends[el.id] = s + dur;
          el.style.strokeDasharray = "1 1";
          run(el, [
            // fully hidden until it starts drawing: with non-scaling strokes the dash pattern can leak short ticks
            { offset: 0, strokeDashoffset: 1, opacity: 0 }, { offset: at(s), strokeDashoffset: 1, opacity: 0 },
            { offset: at(s + 20), strokeDashoffset: 1 - 20 / dur, opacity: op },
            { offset: at(s + dur), strokeDashoffset: 0, opacity: op },
            { offset: at(OFF), strokeDashoffset: 0, opacity: op }, { offset: at(DARK), strokeDashoffset: 0, opacity: 0 },
            { offset: 1, strokeDashoffset: 1, opacity: 0 },
          ]);
        } else if (kind === "blink") {
          const p = +d.period || 500, f = [{ offset: 0, opacity: 0 }, { offset: at(s), opacity: 0 }];
          for (let t = s, on = true; t + p / 2 < OFF; t += p / 2, on = !on) f.push({ offset: at(t + 60), opacity: on ? 1 : 0.12 });
          f.push({ offset: at(OFF), opacity: 0 }, { offset: 1, opacity: 0 });
          if (el.id) ends[el.id] = s;
          run(el, f);
        } else if (kind === "flash") {
          if (el.id) ends[el.id] = s + 180;
          run(el, [
            { offset: 0, opacity: 0 }, { offset: at(s), opacity: 0 }, { offset: at(s + 40), opacity: 1 },
            { offset: at(s + 110), opacity: 0.15 }, { offset: at(s + 170), opacity: 1 }, { offset: at(s + 420), opacity: 0 },
            { offset: 1, opacity: 0 },
          ]);
        } else if (kind === "move") {
          const pts = d.path.split(";").map((p) => {
            const [xy, t] = p.split("@");
            const [x, y] = xy.split(",").map(Number);
            return { x, y, t: +t };
          });
          const tr = (p) => `translate(${p.x}px, ${p.y}px)`;
          const last = pts[pts.length - 1];
          const f = [{ offset: 0, transform: tr(pts[0]), opacity: 0 },
                     { offset: at(Math.max(0, pts[0].t - 300)), transform: tr(pts[0]), opacity: 0 }];
          pts.forEach((p) => f.push({ offset: at(p.t), transform: tr(p), opacity: 1 }));
          f.push({ offset: at(OFF), transform: tr(last), opacity: 1 }, { offset: at(DARK), transform: tr(last), opacity: 0 },
                 { offset: 1, transform: tr(pts[0]), opacity: 0 });
          if (el.id) ends[el.id] = last.t;
          run(el, f);
        } else if (kind === "sweep") {
          el.style.transformOrigin = d.origin;
          const g = +d.deg || 6;
          run(el, [{ transform: `rotate(${-g}deg)` }, { transform: `rotate(${g}deg)` }],
              { duration: 5200, direction: "alternate", easing: "ease-in-out" });
        }
      });
    }

    // start once the cable has brought power to the card; after that it only pauses off screen
    const card = svg.closest(".offer-card") || svg;
    let started = false, visible = false;
    const sync = () => {
      if (!started && (!hasCable() || card.classList.contains("is-lit"))) {
        started = true;
      }
      if (calm.matches) return;
      anims.forEach((a) => (started && visible ? a.play() : a.pause()));
    };
    new IntersectionObserver(([e]) => { visible = e.isIntersecting; sync(); }).observe(svg);
    new MutationObserver(sync).observe(card, { attributes: true, attributeFilter: ["class"] });
  });
})();
