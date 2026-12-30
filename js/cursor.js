(() => {
  const desktop = matchMedia("(min-width: 1025px) and (hover: hover) and (pointer: fine)");
  document.body.insertAdjacentHTML("beforeend",
    '<div class="cursor-ring" id="cursorRing" aria-hidden="true">ENTER ↗</div><div class="cursor-dot" id="cursorDot" aria-hidden="true"></div>');
  const ring = document.getElementById("cursorRing");
  const dot = document.getElementById("cursorDot");
  let x, y, rx, ry, frame;

  function follow() {
    rx += (x - rx) * 0.15;
    ry += (y - ry) * 0.15;
    ring.style.translate = `${rx}px ${ry}px`;
    frame = Math.abs(x - rx) + Math.abs(y - ry) > 0.2 ? requestAnimationFrame(follow) : 0;
  }

  function hide() {
    cancelAnimationFrame(frame);
    frame = 0;
    rx = ry = undefined;
    ring.style.visibility = dot.style.visibility = "hidden";
  }

  function move(event) {
    if (event.pointerType !== "mouse" || event.target.closest("iframe")) return hide();
    x = event.clientX;
    y = event.clientY;
    rx ??= x;
    ry ??= y;
    ring.style.visibility = dot.style.visibility = "visible";
    dot.style.translate = `${x}px ${y}px`;
    if (!frame) follow();
  }

  function syncCursor() {
    hide();
    const method = desktop.matches ? "addEventListener" : "removeEventListener";
    document[method]("pointermove", move);
    document.documentElement[method]("pointerleave", hide);
    window[method]("blur", hide);
  }

  desktop.addEventListener("change", syncCursor);
  syncCursor();
})();
