// Cable laid while scrolling (docs/sekcje/02-w-skrocie.md, p. 1).
// One SVG path over <main>: enters from the screen edge at the stats bus, runs through the stat nodes
// (straight row, "S" on 2×2, straight down on phones), then down the left margin to every section heading node.
// The drawn length follows a line at 62% of the screen; the head moves with a speed limit, so long horizontal
// runs unroll instead of jumping. Nodes light when the head reaches them. Day/night colours via masks.
(() => {
  const main = document.querySelector("main");
  const stats = document.querySelector(".stats");
  if (!main || !stats) return;
  const reduce = matchMedia("(prefers-reduced-motion: reduce)");
  const NS = "http://www.w3.org/2000/svg";
  const R = 10;            // corner radius
  const LINE = 0.62;       // the head follows this line (share of screen height)
  const SPEED = 1700;      // max head speed, px/s

  document.documentElement.classList.add("has-cable");

  const el = (name, attrs = {}, parent) => {
    const n = document.createElementNS(NS, name);
    for (const k in attrs) n.setAttribute(k, attrs[k]);
    if (parent) parent.appendChild(n);
    return n;
  };
  const svg = el("svg", { class: "cable", "aria-hidden": "true", focusable: "false" });
  const defs = el("defs", {}, svg);
  const maskNight = el("mask", { id: "cable-night", maskUnits: "userSpaceOnUse" }, defs);
  const maskDay = el("mask", { id: "cable-day", maskUnits: "userSpaceOnUse" }, defs);
  const layers = ["night", "day"].map((t) => {
    const g = el("g", { mask: `url(#cable-${t})` }, svg);
    return {
      laid: el("path", { class: `cable__laid--${t}` }, g),
      head: el("circle", { class: `cable__head--${t}`, r: 3.5 }, g),
    };
  });
  main.prepend(svg);

  // Riding head (Bartek 13.12: the dot bobbed up and down while scrolling the map list). The page is scrolled by the
  // compositor, the head in the page SVG is moved by the script a frame later, so on every wheel step it rode up with
  // the page and snapped back. While the head simply follows the line down a straight vertical stretch, its place on
  // the screen is fixed (62% of the height), so it is drawn in a fixed layer instead and scrolling cannot move it.
  const rider = el("svg", { class: "cable-rider", "aria-hidden": "true", focusable: "false" });
  // the visible part of the stretch is drawn here too (Bartek 13.12: on fast scrolling the dot ran ahead of the line):
  // the dot and the line above it both sit on the screen, the page line ends above the screen edge, under the bar
  const riders = ["night", "day"].map((t) => ({
    line: el("path", { class: `cable__laid--${t}` }, rider),
    dot: el("circle", { class: `cable__head--${t}`, r: 3.5 }, rider),
  }));
  document.body.appendChild(rider);
  let dayBands = [];

  let pts = [], cum = [], real = [], nodes = [], total = 0, current = 0, target = 0, last = 0, raf = 0;
  let aimed = { y: 0, pin: null };

  // corner-rounded path through the points
  function pathD(p) {
    let d = `M${p[0].x},${p[0].y}`;
    for (let i = 1; i < p.length - 1; i++) {
      const a = p[i - 1], b = p[i], c = p[i + 1];
      const l1 = Math.hypot(b.x - a.x, b.y - a.y), l2 = Math.hypot(c.x - b.x, c.y - b.y);
      const r = Math.min(R, l1 / 2, l2 / 2);
      if (!r) { d += `L${b.x},${b.y}`; continue; }
      d += `L${b.x - ((b.x - a.x) / l1) * r},${b.y - ((b.y - a.y) / l1) * r}`;
      d += `Q${b.x},${b.y} ${b.x + ((c.x - b.x) / l2) * r},${b.y + ((c.y - b.y) / l2) * r}`;
    }
    const z = p[p.length - 1];
    return d + `L${z.x},${z.y}`;
  }

  function build() {
    const box = main.getBoundingClientRect();
    const W = main.clientWidth, H = main.offsetHeight; // offsetHeight: scrollHeight would include this svg and never shrink
    const at = (n) => {
      const r = n.getBoundingClientRect();
      // whole pixels: a 1.5 px line on an integer x is painted the same as the CSS stretch of a parked list
      return { x: Math.round(r.left + r.width / 2 - box.left), y: Math.round(r.top + r.height / 2 - box.top) };
    };
    const top = (n) => n.getBoundingClientRect().top - box.top;

    const statNodes = [...stats.querySelectorAll(".stat > .node")].map((n) => ({ n, owner: n.parentElement, ...at(n) }));
    const heads = [...main.querySelectorAll(".section__eyebrow .node")].map((n) => ({ n, owner: n.closest(".section"), ...at(n) }));
    if (!statNodes.length || !heads.length) return;
    const spineX = heads[0].x;
    const rightX = W - spineX;

    pts = [];
    nodes = [];
    const push = (x, y, node) => { pts.push({ x, y }); if (node) nodes.push({ ...node, idx: pts.length - 1 }); };

    // rows of stat nodes (same y)
    const rows = [];
    statNodes.forEach((s) => {
      const row = rows.find((r) => Math.abs(r[0].y - s.y) < 6);
      row ? row.push(s) : rows.push([s]);
    });
    if (rows.length === statNodes.length) {
      // phones: one node per row, straight down the margin
      push(spineX, top(stats));
      statNodes.forEach((s) => push(spineX, s.y, s));
    } else {
      rows.forEach((row, i) => {
        const ltr = i % 2 === 0;
        row.sort((a, b) => (ltr ? a.x - b.x : b.x - a.x));
        if (i === 0) push(0, row[0].y);                       // enters from the screen edge
        else push(pts[pts.length - 1].x, row[0].y);
        row.forEach((s) => push(s.x, s.y, s));
        push(ltr ? rightX : spineX, row[0].y);
      });
    }
    // down to the section headings; when not already in the margin, drop in the empty top padding of the section
    heads.forEach((h) => {
      const p = pts[pts.length - 1];
      if (Math.abs(p.x - h.x) > 1) {
        const ch = Math.round(top(h.owner) + Math.min(48, (h.y - top(h.owner)) / 3));
        push(p.x, ch);
        push(h.x, ch);
      }
      push(h.x, h.y, h);
      // Realizacje: the cable crosses under the featured project to the right margin and runs down that side
      // (Bartek 12.12: symmetry); it meets the next heading through the top padding of the next section
      const turn = h.owner.querySelector(".cable-turn");
      if (turn) {
        const holder = turn.parentElement, above = holder.previousElementSibling;
        const t = { n: turn, owner: holder, ...at(turn) };
        const cross = Math.round(((above ? above.getBoundingClientRect().bottom : holder.getBoundingClientRect().top - 48) +
          holder.getBoundingClientRect().top) / 2 - box.top);
        push(h.x, cross);
        push(t.x, cross);
        push(t.x, t.y, t);
        return;
      }
      // Kontakt: the page cable ends in the office pin on the map (down the margin, then across to the pin)
      const end = h.owner.querySelector("[data-cable-end]");
      if (end) {
        const core = end.querySelector(".office-map__core");
        if (core) {
          const c = at(core);
          push(h.x, c.y);
          push(c.x, c.y, { n: core, owner: end, ...c });
        }
        return;
      }
      // O nas (Bartek 13.12: "a snake between the tiles"): along the gap above each row of tiles through their nodes,
      // to the opposite margin, down to the next row and back the other way. One column = one tile per row, so the
      // cable crosses the gap above every tile. Then it runs along the suppliers' belt like a rail.
      const certs = h.owner.querySelector(".certs");
      if (certs) {
        const rowsC = [];
        [...certs.querySelectorAll(".cert__node")].map((n) => ({ n, owner: n.parentElement, ...at(n) })).forEach((t) => {
          const row = rowsC.find((r) => Math.abs(r[0].y - t.y) < 6);
          row ? row.push(t) : rowsC.push([t]);
        });
        rowsC.sort((a, b) => a[0].y - b[0].y).forEach((row) => {
          const p = pts[pts.length - 1];
          const ltr = Math.abs(p.x - spineX) < 2;
          row.sort((a, b) => (ltr ? a.x - b.x : b.x - a.x));
          push(p.x, row[0].y);
          row.forEach((t) => push(t.x, t.y, t));
          push(ltr ? rightX : spineX, row[0].y);
        });
        const bus = h.owner.querySelector("[data-cable-bus]");
        if (bus) {
          const p = pts[pts.length - 1];
          const y = Math.round(bus.getBoundingClientRect().bottom - box.top - 6);
          push(p.x, y);
          push(Math.abs(p.x - spineX) < 2 ? rightX : spineX, y);
        }
        return;
      }
      // Oferta: the cable leaves the margin in the gap above the cards, runs down between the two columns through
      // the card nodes and returns to the margin in the gap under them (one column: the nodes are in the margin)
      const list = h.owner.querySelector(".offer__cards");
      if (!list) return;
      const cardNodes = [...list.querySelectorAll(".offer-card__node")]
        .map((n) => ({ n, owner: n.parentElement, ...at(n) })).sort((a, b) => a.y - b.y);
      if (!cardNodes.length) return;
      const lr = list.getBoundingClientRect();
      const above = Math.round(lr.top - box.top - parseFloat(getComputedStyle(list).marginTop) / 2);
      const after = list.nextElementSibling;
      const below = Math.round(after ? (lr.bottom - box.top + after.getBoundingClientRect().top - box.top) / 2 : lr.bottom - box.top + 24);
      const gx = cardNodes[0].x;
      if (Math.abs(gx - h.x) > 1) { push(h.x, above); push(gx, above); }
      cardNodes.forEach((c) => push(c.x, c.y, c));
      if (Math.abs(gx - h.x) > 1) { push(gx, below); push(h.x, below); }
    });

    // cumulative lengths (straight segments; corner rounding is a few px and does not matter here)
    cum = [0];
    for (let i = 1; i < pts.length; i++) cum[i] = cum[i - 1] + Math.hypot(pts[i].x - pts[i - 1].x, pts[i].y - pts[i - 1].y);
    // real drawn length up to every point (the rounded corners make the path a little shorter than the straight sum;
    // a single scale factor spread that error along the long straight runs and the head crept by several px
    // while scrolling, Bartek 13.12). A prefix that ends at point i rounds all earlier corners exactly as the full path.
    const probe = layers[0].laid;
    real = [0];
    for (let i = 1; i < pts.length; i++) { probe.setAttribute("d", pathD(pts.slice(0, i + 1))); real[i] = probe.getTotalLength(); }
    const d = pathD(pts);
    layers.forEach((l) => l.laid.setAttribute("d", d));
    total = layers[0].laid.getTotalLength();
    nodes.forEach((n) => (n.len = Math.min(total, real[n.idx]) - 2));

    svg.setAttribute("viewBox", `0 0 ${W} ${H}`);
    svg.style.height = H + "px";
    // masks: day sections show the day layer, everything else the night layer
    [maskNight, maskDay].forEach((m) => { m.replaceChildren(); ["x", "y"].forEach((k) => m.setAttribute(k, 0)); m.setAttribute("width", W); m.setAttribute("height", H); });
    el("rect", { width: W, height: H, fill: "#fff" }, maskNight);
    el("rect", { width: W, height: H, fill: "#000" }, maskDay);
    dayBands = [];
    main.querySelectorAll(".section--day").forEach((s) => {
      const y = top(s), h = s.offsetHeight;
      dayBands.push([y, y + h]);
      el("rect", { x: 0, y, width: W, height: h, fill: "#000" }, maskNight);
      el("rect", { x: 0, y, width: W, height: h, fill: "#fff" }, maskDay);
    });
    layers.forEach((l) => { l.laid.style.strokeDasharray = `${total} ${total}`; });

    park(null);
    aimed = aim();
    target = lengthAtY(aimed.y);
    current = reduce.matches ? total : Math.min(current, target) || target;
    render();
  }

  // Where the head should be (y in <main>). Normally the line at 62% of the screen. Inside a pinned list
  // ([data-cable-pin], 06a; Bartek 12.12) the cable ends on the node of the LAST item and waits there, plain grey
  // (no head), while the steps light the nodes; once the line passes the end of the list's container
  // the cable runs on smoothly to the next section.
  function aim() {
    const boxTop = main.getBoundingClientRect().top;
    let y = innerHeight * LINE - boxTop, pin = null, from = 0;
    // end of the page: whatever lies below the line could never be reached (the contact map with the office pin),
    // so over the last stretch of scrolling the line slides smoothly from 62% down to the bottom of the screen
    const rest = document.documentElement.scrollHeight - (scrollY + innerHeight);
    const tail = innerHeight * (1 - LINE);
    const onLine = rest >= tail;
    if (!onLine) y += tail - Math.max(0, rest);
    main.querySelectorAll("[data-cable-pin]").forEach((list) => {
      if (!list.offsetParent) return;                 // hidden (phones): the normal line applies
      const area = list.parentElement.getBoundingClientRect();
      if (y < area.top - boxTop || y > area.bottom - boxTop) return;
      const n = [...list.querySelectorAll(".node")].pop();
      if (!n) return;
      const stop = n.getBoundingClientRect().top - boxTop;   // top edge of the ring, not its centre
      // the CSS stretch starts `top` (the sticky offset) above the list: on the page while the list is not pinned yet,
      // at the very top of the screen (under the header) once it is; the SVG ends exactly there, no double line
      if (y > stop) { y = stop; pin = list; from = list.getBoundingClientRect().top - parseFloat(getComputedStyle(list).top) - boxTop; }
    });
    return { y, pin, from, onLine };
  }

  // Parked: the SVG is part of the page and the list is pinned to the screen, so an SVG end next to the list would
  // always trail it by a frame and wobble. While waiting, the pinned list draws the stretch from the top of the screen
  // to the last ring itself (CSS line, same colour) and the SVG ends where that stretch begins: a fixed point on the
  // page before the list is pinned, under the header after, so no visible end has to follow the scroll.
  let parked = null;
  function park(list) {
    if (parked === list) return;
    parked?.classList.remove("is-parked");
    parked = list;
    list?.classList.add("is-parked");
  }

  // New aim after a scroll. A plain vertical move (the page scrolled, the head stays on the same straight stretch
  // or the same pinned node) shifts the head by the same amount at once, so it does not bob up and down with every
  // wheel step; turns into horizontal runs and jumps to another node keep the speed-limited movement.
  function retarget() {
    const next = aim();
    if (parked && next.pin === parked) { target = current = lengthAtY(next.from); aimed = next; return; }
    if (parked) { park(null); current = lengthAtY(aimed.y); target = current; }   // leaving: start from the ring
    const t = lengthAtY(next.y);
    const dy = next.y - aimed.y;
    if (next.pin === aimed.pin && Math.abs(t - target - dy) <= Math.max(1, Math.abs(dy) * 0.03)) current += t - target;
    target = t;
    aimed = next;
    if (next.pin && Math.abs(t - current) < 2) { park(next.pin); target = current = lengthAtY(next.from); }
  }

  // drawn length when the line is at height y (path only goes down or sideways)
  function lengthAtY(y) {
    if (!pts.length || y <= pts[0].y) return 0;
    for (let i = 1; i < pts.length; i++) {
      if (pts[i].y > y) {
        const a = pts[i - 1], b = pts[i];
        const part = (y - a.y) / (b.y - a.y);
        // counted back from point i: exact on the straight part of the segment
        return Math.max(0, Math.min(total, real[i] - (cum[i] - cum[i - 1]) * (1 - part)));
      }
    }
    return total;
  }

  function render() {
    const off = Math.max(0, total - current);
    const p = layers[0].laid.getPointAtLength(Math.max(0, current));
    const showHead = !reduce.matches && !parked && current > 2 && current < total - 2;
    // Riding: settled on the line, no pinned list, on the straight part of a vertical stretch, one colour (day/night)
    // along the visible part. The page line then ends just past the corner (or node) that starts the stretch, or under
    // the bar when that corner has left the screen, and the rest down to the head is drawn in the fixed layer.
    let ride = null;
    if (showHead && aimed.onLine && !aimed.pin && Math.abs(target - current) < 1) {
      let i = 1;
      while (i < pts.length - 1 && real[i] < current) i++;
      const a = pts[i - 1], b = pts[i];
      const box = svg.getBoundingClientRect();
      const cut = real[i - 1] + R;
      if (a.x === b.x && current > cut + 2 && current < real[i] - R - 2) {
        const cy = layers[0].laid.getPointAtLength(cut).y;              // page y where the page line ends
        const fromY = Math.max(cy, -box.top - 20);                     // fixed line starts there or above the screen
        const day = dayBands.some(([t, btm]) => p.y >= t && p.y < btm);
        const split = dayBands.some(([t, btm]) => (t > fromY && t < p.y) || (btm > fromY && btm < p.y));
        if (!split) ride = { x: p.x + box.left, y: Math.round((p.y + box.top) * 2) / 2, day, cut, from: cy + box.top };
      }
    }
    layers.forEach((l) => {
      l.laid.style.strokeDashoffset = ride ? Math.max(0, total - ride.cut) : off;
      l.head.setAttribute("cx", p.x);
      l.head.setAttribute("cy", p.y);
      l.head.style.display = showHead && !ride ? "" : "none";
    });
    rider.style.display = ride ? "" : "none";
    if (ride) {
      riders.forEach((r, i) => {
        const on = (i === 1) === ride.day;
        r.line.style.display = r.dot.style.display = on ? "" : "none";
        if (!on) return;
        r.line.setAttribute("d", `M${ride.x},${Math.max(-20, ride.from)}V${ride.y}`);
        r.dot.setAttribute("cx", ride.x);
        r.dot.setAttribute("cy", ride.y);
      });
    }
    nodes.forEach((n) => n.owner.classList.toggle("is-lit", current >= n.len));
    const lastStat = [...stats.querySelectorAll(".stat")].pop();
    stats.classList.toggle("is-lit", !!lastStat && lastStat.classList.contains("is-lit"));
  }

  function tick(t) {
    const dt = Math.min(0.05, (t - last) / 1000 || 0.016);
    last = t;
    retarget();
    current = Math.min(total, Math.max(0, current));
    const diff = target - current;
    const step = Math.sign(diff) * Math.min(Math.abs(diff), Math.max(SPEED * dt, Math.abs(diff) * 0.08));
    current += step;
    if (!parked && aimed.pin && Math.abs(target - current) < 2) { park(aimed.pin); target = current = lengthAtY(aimed.from); }
    render();
    raf = Math.abs(target - current) > 0.5 ? requestAnimationFrame(tick) : 0;
  }

  function onScroll() {
    if (reduce.matches) return;
    if (!raf) { last = performance.now(); raf = requestAnimationFrame(tick); }
  }

  addEventListener("scroll", onScroll, { passive: true });  new ResizeObserver(() => build()).observe(main);
  document.fonts?.ready.then(build);
  addEventListener("load", build);
  reduce.addEventListener?.("change", build);
  build();
})();
