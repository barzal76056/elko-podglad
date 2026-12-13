// ELKO-TECH · header and mobile menu (switchboard).
// The menu unfolds BELOW the bar with the logo and burger, so the same burger can morph into an X.
// That is why <dialog> opens non-modally (show) and we add Esc, inert background, focus and scroll lock ourselves.
(() => {
  const topbar = document.getElementById("topbar");
  const burger = topbar?.querySelector(".burger");
  const menu = document.getElementById("menu");
  if (!topbar || !burger || !menu) return;

  const calm = matchMedia("(prefers-reduced-motion: reduce)");
  const bus = menu.querySelector(".menu__bus");
  const items = [...bus.querySelectorAll("li")];
  items.forEach((li, i) => li.style.setProperty("--i", i));
  menu.style.setProperty("--n", items.length);   // the list and the contact plate time themselves from the same item count
  // everything except the bar and the menu itself (review 00: the footer sits outside main)
  const behind = [document.querySelector("main"), document.getElementById("utility"), document.querySelector(".footer")].filter(Boolean);

  const setState = (on) => {
    burger.setAttribute("aria-expanded", String(on));
    burger.setAttribute("aria-label", on ? "Zamknij menu" : "Otwórz menu");
    document.documentElement.classList.toggle("menu-open", on);
    behind.forEach((el) => (el.inert = on));       // content behind the menu is unreachable for keyboard and screen readers
  };

  const open = () => {
    menu.style.setProperty("--bar-h", topbar.offsetHeight + "px");   // the menu starts below the bar
    menu.show();
    setState(true);
    menu.focus();
    // pulse travel distance = busbar height
    const row = parseFloat(getComputedStyle(menu).getPropertyValue("--row")) || 54;
    bus.style.setProperty("--bus-h", bus.offsetHeight - row / 2 + "px");
  };

  const close = (then) => {
    if (!menu.open || menu.classList.contains("is-closing")) return;
    setState(false);                               // the X turns back into a burger while the menu folds up
    const done = () => {
      menu.classList.remove("is-closing");
      menu.close();
      items.forEach((li) => li.classList.remove("is-on"));
      then?.();
    };
    if (calm.matches) return done();
    menu.classList.add("is-closing");
    // only the menu's own fold-up counts: item animations bubble up here too
    const end = (e) => {
      if (e.target !== menu) return;
      menu.removeEventListener("animationend", end);
      done();
    };
    menu.addEventListener("animationend", end);
  };

  burger.addEventListener("click", () => (menu.open ? close() : open()));
  document.addEventListener("keydown", (e) => {
    if (e.key === "Escape" && menu.open) { close(); burger.focus(); }
  });

  // Tapping an item: the circuit "switches on" (node lights up), the menu closes, the page scrolls to the section
  bus.addEventListener("click", (e) => {
    const link = e.target.closest("a[href^='#']");
    if (!link) return;
    e.preventDefault();
    const target = document.querySelector(link.getAttribute("href"));
    link.parentElement.classList.add("is-on");
    setTimeout(() => close(() => {
      target?.scrollIntoView({ behavior: calm.matches ? "auto" : "smooth" });
      history.replaceState(null, "", link.getAttribute("href"));
      // keyboard and screen-reader users continue from the section they chose, not from the burger
      const heading = target?.querySelector("h2, h1");
      if (heading) {
        if (!heading.hasAttribute("tabindex")) heading.setAttribute("tabindex", "-1");
        heading.focus({ preventScroll: true });
      }
    }), calm.matches ? 0 : 260);
  });

  // Logo = back to the top. With the mobile menu open the page is locked, so close the menu first.
  const logo = topbar.querySelector(".topbar__logo");
  logo?.addEventListener("click", (e) => {
    e.preventDefault();
    const top = () => {
      scrollTo({ top: 0, behavior: calm.matches ? "auto" : "smooth" });
      history.replaceState(null, "", location.pathname + location.search);
    };
    menu.open ? close(top) : top();
  });

  // The mobile menu makes no sense once the screen becomes wide
  matchMedia("(min-width: 750px)").addEventListener("change", (e) => { if (e.matches && menu.open) { setState(false); menu.close(); } });

  // Header bar: transparent over the hero, solid once scrolled
  const hero = document.querySelector(".hero");
  let ticking = false;
  const solid = () => {
    // from the first scroll: the contact bar hides, the main bar smoothly gets a background and stays
    const scrolled = scrollY > 24;
    document.documentElement.classList.toggle("is-scrolled", scrolled);
    topbar.classList.toggle("is-solid", scrolled);
    ticking = false;
  };
  addEventListener("scroll", () => { if (!ticking) { ticking = true; requestAnimationFrame(solid); } }, { passive: true });
  solid();

  // Current section: lights its node in the menu (desktop and mobile)
  const links = [...document.querySelectorAll(".topbar__nav a, .menu__bus a")];
  const spy = new IntersectionObserver((entries) => {
    for (const entry of entries) {
      if (!entry.isIntersecting) continue;
      // a section lights its own link; the map also lights "Realizacje" (no map item in the desktop nav)
      const own = "#" + entry.target.id;
      const also = (entry.target.dataset.spyAlso || "").split(" ").filter(Boolean);
      links.forEach((a) => {
        const href = a.getAttribute("href");
        const desktop = a.closest(".topbar__nav");
        a.toggleAttribute("aria-current", href === own || (desktop && also.includes(href)));
      });
      links.forEach((a) => a.hasAttribute("aria-current") && a.setAttribute("aria-current", "true"));
    }
  }, { rootMargin: "-45% 0px -50% 0px" });
  document.querySelectorAll("[data-spy]").forEach((s) => spy.observe(s));
  // nothing is lit while over the hero
  if (hero) new IntersectionObserver(([e]) => {
    if (e.isIntersecting) links.forEach((a) => a.removeAttribute("aria-current"));
  }, { rootMargin: "-45% 0px -50% 0px" }).observe(hero);
})();
