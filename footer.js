// Footer (shared partial on every page): current year, and the plate's pulse once the plate is on screen.
// Moved out of an inline <script> so the site can run under a CSP without 'unsafe-inline' (review 09).
(() => {
  document.querySelectorAll(".footer__year").forEach((el) => { el.textContent = new Date().getFullYear(); });
  // the pulse rect is normalised to length 1 (dash values in sections.css). Set here, not in the markup:
  // the HTML validator still rejects pathLength on <rect>, although SVG 2 allows it on every shape.
  document.querySelectorAll(".plate__pulse rect").forEach((r) => r.setAttribute("pathLength", "1"));
  if (!("IntersectionObserver" in window)) return;
  const io = new IntersectionObserver((es) => es.forEach((e) => {
    if (e.isIntersecting) { e.target.classList.add("is-on"); io.unobserve(e.target); }
  }), { threshold: 0.6 });
  document.querySelectorAll(".plate").forEach((p) => io.observe(p));
})();
