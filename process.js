// 06a Jak pracujemy (docs/sekcje/06a-jak-pracujemy.md): the active step is the block that has crossed the middle of the
// screen; on the pinned list its node and the nodes of the steps already done light up (they stand on the page cable).
// Phones: every block lights its own node when it passes the line the cable head follows (62% of the screen).
(() => {
  const section = document.querySelector(".process");
  if (!section) return;
  const steps = [...section.querySelectorAll(".step")];
  const items = [...section.querySelectorAll(".process__list li")];
  const MID = 0.5, LINE = 0.62;
  let raf = 0;
  section.classList.add("is-live");

  function update() {
    raf = 0;
    const tops = steps.map((s) => s.getBoundingClientRect().top);
    let active = -1;
    tops.forEach((t, i) => { if (t <= innerHeight * MID) active = i; });
    steps.forEach((s, i) => {
      s.classList.toggle("is-active", i === active);
      s.classList.toggle("is-lit", tops[i] <= innerHeight * LINE);
    });
    items.forEach((it, i) => {
      it.classList.toggle("is-active", i === active);
      it.classList.toggle("is-lit", i <= active);
    });  }

  addEventListener("scroll", () => { if (!raf) raf = requestAnimationFrame(update); }, { passive: true });
  addEventListener("resize", update);
  update();
})();
