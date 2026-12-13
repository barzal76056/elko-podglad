/* 08 Kontakt: the office map (gen_office_map.py) is framed at a fixed scale in metres per pixel, so a wider screen
   shows more of the city instead of shrinking the streets. The office sits at 62% of the width on wide screens
   (the page cable comes in from the left margin), in the middle on narrow ones. --u = map units per CSS px for
   markers and labels. Runs before cable.js, which aims the end of the page cable at the pin. */
(() => {
  const fig = document.querySelector(".office-map");
  const svg = fig && fig.querySelector("svg");
  if (!svg) return;
  const HW = +svg.dataset.halfW, HH = +svg.dataset.halfH;
  function fit() {
    const w = fig.clientWidth, h = fig.clientHeight;
    if (!w || !h) return;
    let mpp = w < 600 ? 1.5 : 1.35;                           // metres per CSS pixel
    mpp = Math.min(mpp, (2 * HW) / w, (2 * HH) / h);       // never past the edge of the data
    const vw = w * mpp, vh = h * mpp;
    const share = w >= 1024 ? 0.62 : 0.5;
    const x = Math.max(-HW, Math.min(HW - vw, -vw * share));
    const y = Math.max(-HH, Math.min(HH - vh, -vh * 0.5));
    svg.setAttribute("viewBox", `${x.toFixed(1)} ${y.toFixed(1)} ${vw.toFixed(1)} ${vh.toFixed(1)}`);
    fig.style.setProperty("--u", mpp);
  }
  fit();
  addEventListener("resize", fit);
})();
