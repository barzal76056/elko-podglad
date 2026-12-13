// ELKO-TECH · hero: light under the cursor.
// Mouse only and without prefers-reduced-motion. Without JS (and on phones) the light stays
// at the pole's base, like a street lamp outside the frame: default --lx/--ly in CSS.
(() => {
  const hero = document.querySelector(".hero");
  const stage = hero?.querySelector(".hero__stage");
  if (!hero || !stage) return;

  const fine = matchMedia("(hover: hover) and (pointer: fine)");
  const calm = matchMedia("(prefers-reduced-motion: reduce)");
  if (!fine.matches || calm.matches) return;

  const HOME = { x: 45, y: 104, r: 1 };   // pole base, in percent of the photo
  const EASE = 0.11;                        // motion smoothing (as on Konk)
  const cur = { ...HOME };
  const target = { ...HOME };
  let raf = 0;
  let visible = true;

  const apply = () => {
    stage.style.setProperty("--lx", cur.x.toFixed(2) + "%");
    stage.style.setProperty("--ly", cur.y.toFixed(2) + "%");
    stage.style.setProperty("--lr", cur.r.toFixed(3));
  };

  const tick = () => {
    cur.x += (target.x - cur.x) * EASE;
    cur.y += (target.y - cur.y) * EASE;
    cur.r += (target.r - cur.r) * EASE;
    apply();
    const settled = Math.abs(target.x - cur.x) < 0.05 && Math.abs(target.y - cur.y) < 0.05 && Math.abs(target.r - cur.r) < 0.002;
    raf = settled || !visible ? 0 : requestAnimationFrame(tick);
  };
  const wake = () => { if (!raf && visible) raf = requestAnimationFrame(tick); };

  hero.addEventListener("pointermove", (e) => {
    const box = stage.getBoundingClientRect();
    target.x = ((e.clientX - box.left) / box.width) * 100;
    target.y = ((e.clientY - box.top) / box.height) * 100;
    target.r = 0.8;   // under the cursor the circle is a bit narrower than the "street lamp" at the base
    wake();
  }, { passive: true });

  hero.addEventListener("pointerleave", () => {
    Object.assign(target, HOME);
    wake();
  });

  new IntersectionObserver(([entry]) => {
    visible = entry.isIntersecting;
    if (visible) wake();
  }).observe(hero);
})();
