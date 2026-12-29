// Contact form: a soft light travels round the frame, along the cut corner too, rests, then goes again. It has the shape
// of the impulse on the office map below: brightest in the middle, fading evenly to both ends. A stroke cannot fade along
// its length, so a round light moves along the outline and a mask lets it through only where the frame line is; that is
// why it bends round the corners without a seam. Decoration only: without JS the plain frame stays. Colours: sections.css.
(() => {
  const form = document.querySelector(".enquiry");
  if (!form || !("IntersectionObserver" in window) || !Element.prototype.animate) return;
  const NS = "http://www.w3.org/2000/svg";
  const REACH = 160;        // half of the light's length in px (the map's impulse is 320 px long)
  const SPEED = 520;        // px per second
  const REST = 2600;        // ms of rest between the rounds
  const calm = matchMedia("(prefers-reduced-motion: reduce)");

  const el = (name, attrs, parent) => {
    const n = document.createElementNS(NS, name);
    for (const k in attrs) n.setAttribute(k, attrs[k]);
    if (parent) parent.append(n);
    return n;
  };
  const svg = el("svg", { class: "enquiry__pulse", "aria-hidden": "true" });
  const defs = el("defs", {}, svg);
  const fade = el("radialGradient", { id: "frame-light" }, defs);
  el("stop", { offset: 0, class: "enquiry__light-core" }, fade);
  el("stop", { offset: 1, class: "enquiry__light-end" }, fade);
  const mask = el("mask", { id: "frame-line", maskUnits: "userSpaceOnUse" }, defs);
  const line = el("path", { fill: "none", stroke: "#fff", "stroke-width": 1.5 }, mask);
  const glow = el("g", { class: "enquiry__glow" }, svg);            // the glow is added after the mask, so it spreads past the line
  const masked = el("g", { mask: "url(#frame-line)" }, glow);
  const light = el("circle", { r: REACH, fill: "url(#frame-light)" }, masked);
  light.style.opacity = "0";

  let run = null, seen = false;
  const sync = () => { if (run) seen && !calm.matches ? run.play() : run.pause(); };
  const layout = () => {
    const w = form.offsetWidth, h = form.offsetHeight, i = 0.75;
    if (!w || !h) return;
    const c = parseFloat(getComputedStyle(form).getPropertyValue("--cut")) || 12;
    const pts = [[i, i], [w - c, i], [w - i, c], [w - i, h - i], [i, h - i], [i, i]];
    svg.setAttribute("viewBox", `0 0 ${w} ${h}`);
    line.setAttribute("d", "M" + pts.slice(0, -1).map((p) => p.join(" ")).join(" L") + " Z");
    for (const [k, v] of [["x", -4], ["y", -4], ["width", w + 8], ["height", h + 8]]) mask.setAttribute(k, v);
    // even speed: every corner gets a moment proportional to the distance travelled so far
    const dist = [0];
    for (let k = 1; k < pts.length; k++) dist.push(dist[k - 1] + Math.hypot(pts[k][0] - pts[k - 1][0], pts[k][1] - pts[k - 1][1]));
    const all = dist[dist.length - 1], lap = (all / SPEED) * 1000, total = lap + REST, part = lap / total;
    const move = pts.map((p, k) => ({ transform: `translate(${p[0]}px, ${p[1]}px)`, offset: (dist[k] / all) * part }));
    move.push({ transform: move[0].transform, offset: 1 });
    const at = run ? run.effect.getComputedTiming().progress || 0 : 0;
    light.getAnimations().forEach((a) => a.cancel());
    run = light.animate(move, { duration: total, iterations: Infinity });
    const shine = light.animate(
      [{ opacity: 0 }, { opacity: 1, offset: 0.08 * part }, { opacity: 1, offset: 0.92 * part }, { opacity: 0, offset: part }, { opacity: 0 }],
      { duration: total, iterations: Infinity });
    run.currentTime = shine.currentTime = at * total;
    const move1 = run;
    run = { effect: move1.effect, play() { move1.play(); shine.play(); }, pause() { move1.pause(); shine.pause(); } };
    light.style.visibility = calm.matches ? "hidden" : "";
    sync();
  };
  form.append(svg);
  new ResizeObserver(layout).observe(form);
  layout();
  calm.addEventListener("change", layout);
  // runs only while the form is on screen
  new IntersectionObserver((es) => { seen = es[es.length - 1].isIntersecting; sync(); }, { threshold: 0.25 }).observe(form);
})();
