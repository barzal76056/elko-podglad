// 05 Realizacje (docs/sekcje/05-realizacje.md): photos unveil from the bottom when they enter the screen (only when
// motion is allowed) and open large in a native <dialog> (arrows, swipe, Esc). Without JS a click opens the image file.
(() => {
  const section = document.querySelector(".works");
  if (!section) return;
  const links = [...section.querySelectorAll(".work__link")];
  const box = section.querySelector(".lightbox");
  // created here, not in the markup: an <img> without a source is invalid HTML (review 05)
  const img = Object.assign(document.createElement("img"), { className: "lightbox__img", alt: "", decoding: "async" });
  box.querySelector(".lightbox__figure").prepend(img);
  const count = box.querySelector(".lightbox__count");
  const text = box.querySelector(".lightbox__text");
  const pad = (n) => String(n).padStart(2, "0");
  let current = 0;

  // caption: the tile caption, or the featured title
  const captionOf = (a) => {
    const cap = a.parentElement.querySelector(".work__cap");
    if (cap) return [...cap.children].map((c) => c.textContent).join(" · ");
    return section.querySelector(".feature__title").textContent;
  };

  function show(i) {
    current = (i + links.length) % links.length;
    const a = links[current];
    img.alt = a.querySelector("img").alt;
    img.width = +a.dataset.w;               // size first, so the dialog keeps the photo's proportions while it loads
    img.height = +a.dataset.h;
    img.src = a.dataset.full;
    count.textContent = `${pad(current + 1)} / ${pad(links.length)}`;
    text.textContent = captionOf(a);
    img.style.animation = "none"; img.offsetWidth; img.style.animation = "";
    // warm up the neighbours
    [1, -1].forEach((d) => { new Image().src = links[(current + d + links.length) % links.length].dataset.full; });
  }

  if (box.showModal) {
    links.forEach((a, i) => a.addEventListener("click", (e) => {
      e.preventDefault();
      show(i);
      box.showModal();
      document.documentElement.classList.add("is-locked");
    }));
    box.addEventListener("close", () => {
      document.documentElement.classList.remove("is-locked");
      links[current].focus({ preventScroll: true });
    });
    box.querySelector(".lightbox__close").addEventListener("click", () => box.close());
    box.querySelector(".lightbox__prev").addEventListener("click", () => show(current - 1));
    box.querySelector(".lightbox__next").addEventListener("click", () => show(current + 1));
    box.addEventListener("keydown", (e) => {
      if (e.key === "ArrowLeft") show(current - 1);
      if (e.key === "ArrowRight") show(current + 1);
    });
    // a click on the empty dark area closes; a swipe changes the photo
    box.addEventListener("click", (e) => { if (e.target === box) box.close(); });
    let x0 = null;
    box.addEventListener("pointerdown", (e) => { x0 = e.clientX; });
    box.addEventListener("pointerup", (e) => {
      if (x0 === null || e.pointerType === "mouse") return;
      const dx = e.clientX - x0;
      if (Math.abs(dx) > 50) show(current + (dx < 0 ? 1 : -1));
      x0 = null;
    });
  }

  // even columns: photos dealt so that all columns end as level as possible (heights from width/height attributes)
  const grid = section.querySelector(".works__grid");
  const tiles = [...grid.querySelectorAll(".work")];
  let cols = 0;
  function deal(force) {
    const n = innerWidth >= 1200 ? 4 : innerWidth >= 900 ? 3 : 2;
    if (n === cols && !force) return;
    const fresh = n !== cols;
    cols = n;
    const boxes = Array.from({ length: n }, () => Object.assign(document.createElement("div"), { className: "works__col" }));
    boxes.forEach((b) => b.setAttribute("role", "none"));
    // heights in column widths (photo ratio + caption/gap); try many orders and keep the most even split
    // caption height measured in the current layout (narrow columns wrap captions to more lines)
    // ratio from the width/height attributes (not the rendered size of a photo that may not have loaded yet);
    // the space under a tile is read from CSS (22 or 28 px); colW guards against a hidden, zero-width grid
    const colW = tiles[0].offsetWidth || 1;
    const below = parseFloat(getComputedStyle(tiles[0]).marginBottom) || 0;
    const h = tiles.map((t) => {
      const im = t.querySelector("img");
      const ratio = (+im.getAttribute("height") || 1) / (+im.getAttribute("width") || 1);
      return ratio + (t.querySelector(".work__cap").offsetHeight + below) / colW;
    });
    let seed = 7;
    const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
    let best = null, bestSpread = Infinity;
    for (let run = 0; run < 400; run++) {
      const order = tiles.map((_, i) => i);
      if (run) for (let i = order.length - 1; i > 0; i--) { const k = Math.floor(rnd() * (i + 1)); [order[i], order[k]] = [order[k], order[i]]; }
      const heights = Array(n).fill(0), cols = Array.from({ length: n }, () => []);
      order.forEach((i) => { const k = heights.indexOf(Math.min(...heights)); cols[k].push(i); heights[k] += h[i]; });
      const spread = Math.max(...heights) - Math.min(...heights);
      if (spread < bestSpread) { bestSpread = spread; best = cols; }
    }
    best.forEach((list, k) => list.forEach((i) => boxes[k].append(tiles[i])));
    grid.replaceChildren(...boxes);
    grid.classList.add("is-dealt");
    if (fresh) deal(true);                          // second pass with captions measured at the new column width
  }
  deal();
  addEventListener("resize", () => deal());

  // unveil
  if (matchMedia("(prefers-reduced-motion: reduce)").matches || !("IntersectionObserver" in window)) return;
  section.classList.add("is-live");
  const targets = [section.querySelector(".feature__img"), ...section.querySelectorAll(".works__grid .work")];
  const io = new IntersectionObserver((entries) => {
    entries.filter((e) => e.isIntersecting).forEach((e, k) => {
      e.target.style.setProperty("--delay", `${k * 0.1}s`);
      e.target.classList.add("is-in");
      io.unobserve(e.target);
    });
  }, { rootMargin: "0px 0px -8% 0px" });
  targets.forEach((t) => io.observe(t));
})();
