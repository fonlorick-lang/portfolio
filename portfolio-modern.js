(() => {
  if (!("IntersectionObserver" in window) || matchMedia("(prefers-reduced-motion: reduce)").matches) return;

  const observer = new IntersectionObserver(entries => {
    for (const entry of entries) {
      if (!entry.isIntersecting) continue;
      entry.target.classList.remove("pf-pending");
      observer.unobserve(entry.target);
    }
  }, { rootMargin: "0px 0px -24px 0px" });

  for (const heading of document.querySelectorAll("main > .section .section-title-wrap, main > .section .section-intro, .skills-grid")) {
    if (heading.getBoundingClientRect().top < innerHeight) continue;
    heading.classList.add("pf-animate", "pf-pending");
    observer.observe(heading);
  }
})();
(() => {
  const carousel = document.querySelector("[data-pf-carousel]");
  if (!carousel) return;

  const viewport = carousel.querySelector(".pf-gallery-window");
  const track = carousel.querySelector(".pf-featured");
  const originals = Array.from(track.children);
  const motion = matchMedia("(prefers-reduced-motion: reduce)");
  const speed = 19;
  let previousTime = null;
  let position = viewport.scrollLeft;
  let visible = true;
  let touching = false;
  let period = 0;
  let mouseDrag = null;
  let suppressClick = false;

  const copies = originals.map(tile => {
    const copy = tile.cloneNode(true);
    copy.dataset.pfCopy = "";
    copy.tabIndex = -1;
    copy.setAttribute("aria-hidden", "true");
    track.append(copy);
    return copy;
  });

  function resize() {
    period = copies[0].getBoundingClientRect().left - originals[0].getBoundingClientRect().left;
  }

  function updateMotion() {
    for (const copy of copies) copy.hidden = motion.matches;
    position = viewport.scrollLeft;
    previousTime = null;
    resize();
  }

  updateMotion();
  motion.addEventListener("change", updateMotion);
  if ("ResizeObserver" in window) {
    new ResizeObserver(resize).observe(viewport);
  }
  if ("IntersectionObserver" in window) {
    new IntersectionObserver(([entry]) => { visible = entry.isIntersecting; }).observe(viewport);
  }

  viewport.addEventListener("touchstart", () => { touching = true; }, { passive: true });
  const endTouch = () => { touching = false; };
  viewport.addEventListener("touchend", endTouch, { passive: true });
  viewport.addEventListener("touchcancel", endTouch, { passive: true });


  function moveTo(next) {
    const max = viewport.scrollWidth - viewport.clientWidth;
    position = !motion.matches && period > 0
      ? ((next % period) + period) % period
      : Math.max(0, Math.min(max, next));
    viewport.scrollLeft = position;
  }

  viewport.addEventListener("pointerdown", event => {
    if (event.pointerType !== "mouse" || event.button !== 0 || !event.isPrimary) return;
    suppressClick = false;
    mouseDrag = { id: event.pointerId, x: event.clientX, start: viewport.scrollLeft, moved: false };
  });

  window.addEventListener("pointermove", event => {
    if (!mouseDrag || event.pointerId !== mouseDrag.id) return;
    const dx = event.clientX - mouseDrag.x;
    if (!mouseDrag.moved && Math.abs(dx) < 6) return;
    if (!mouseDrag.moved) {
      mouseDrag.moved = true;
      viewport.classList.add("pf-is-dragging");
      viewport.setPointerCapture(event.pointerId);
    }
    event.preventDefault();
    moveTo(mouseDrag.start - dx);
  }, { passive: false });

  function endDrag(event) {
    if (!mouseDrag || (event.type !== "blur" && event.pointerId !== mouseDrag.id)) return;
    if (mouseDrag.moved) {
      suppressClick = true;
      setTimeout(() => { suppressClick = false; }, 250);
    }
    mouseDrag = null;
    viewport.classList.remove("pf-is-dragging");
    previousTime = null;
  }

  window.addEventListener("pointerup", endDrag);
  window.addEventListener("pointercancel", endDrag);
  window.addEventListener("blur", endDrag);
  viewport.addEventListener("lostpointercapture", endDrag);
  viewport.addEventListener("dragstart", event => event.preventDefault());
  viewport.addEventListener("click", event => {
    if (!suppressClick) return;
    suppressClick = false;
    event.preventDefault();
    event.stopPropagation();
  }, true);
  viewport.addEventListener("wheel", event => {
    if (!event.shiftKey || event.ctrlKey) return;
    const delta = event.deltaX || event.deltaY;
    if (!delta) return;
    event.preventDefault();
    const scale = event.deltaMode === 1 ? 16 : event.deltaMode === 2 ? viewport.clientWidth : 1;
    moveTo(viewport.scrollLeft + delta * scale);
  }, { passive: false });

  function advance(time) {
    const elapsed = previousTime === null ? 0 : Math.min(time - previousTime, 50);
    previousTime = time;
    const element = document.activeElement;
    const keyboardFocus = viewport.contains(element) && element.matches(":focus-visible");
    const actual = viewport.scrollLeft;
    if (Math.abs(actual - position) > 2) position = actual;
    if (!motion.matches && visible && !touching && !mouseDrag && !keyboardFocus && !document.hidden && period > 0) {
      position = (position + elapsed * speed / 1000) % period;
      viewport.scrollLeft = position;
    }
    requestAnimationFrame(advance);
  }

  requestAnimationFrame(advance);
})();

(() => {
  const images = document.querySelectorAll("img.pf-zoomable");
  if (!images.length) return;
  const overlay = document.createElement("span");
  overlay.setAttribute("aria-hidden", "true");
  let active = null;
  let clipping = [];
  let tick = 0;
  let until = 0;

  function draw(time) {
    tick = 0;
    if (!active) return;
    const rect = active.getBoundingClientRect();
    let top = Math.max(0, -rect.top);
    let right = Math.max(0, rect.right - innerWidth);
    let bottom = Math.max(0, rect.bottom - innerHeight);
    let left = Math.max(0, -rect.left);
    for (const [ancestor, clipX, clipY] of clipping) {
      const area = ancestor.getBoundingClientRect();
      if (clipX) { left = Math.max(left, area.left - rect.left); right = Math.max(right, rect.right - area.right); }
      if (clipY) { top = Math.max(top, area.top - rect.top); bottom = Math.max(bottom, rect.bottom - area.bottom); }
    }
    overlay.style.width = rect.width + "px";
    overlay.style.height = rect.height + "px";
    overlay.style.transform = "translate(" + rect.left + "px," + rect.top + "px)";
    overlay.style.clipPath = "inset(" + [top, right, bottom, left].map(value=>value+"px").join(" ") + ")";
    if (time < until) queue();
  }

  function queue() {
    if (active && !tick) tick = requestAnimationFrame(draw);
  }

  function show(img) {
    if (active === img || document.getElementById("lightbox")?.classList.contains("open")) return;
    active = img;
    if (tick) cancelAnimationFrame(tick);
    tick = 0;
    overlay.remove();
    overlay.className = "pf-image-glow";
    overlay.dataset.variant = img.closest(".web-case-screen, .certificate-preview") ? "screen"
      : img.closest(".infographic-gallery, .ai-generated-gallery, #ai, #print, #promo") ? "art" : "photo";
    overlay.style.borderRadius = getComputedStyle(img).borderRadius;
    clipping = [];
    for (let parent = img.parentElement; parent && parent !== document.body; parent = parent.parentElement) {
      const style = getComputedStyle(parent);
      const clipX = style.overflowX !== "visible", clipY = style.overflowY !== "visible";
      if (clipX || clipY) clipping.push([parent, clipX, clipY]);
    }
    document.body.append(overlay);
    until = performance.now() + 1080;
    draw(performance.now());
  }

  function hide(img) {
    if (active !== img) return;
    active = null;
    if (tick) cancelAnimationFrame(tick);
    tick = 0;
    overlay.remove();
  }

  for (const img of images) {
    img.addEventListener("pointerenter", event => { if (event.pointerType === "mouse") show(img); });
    img.addEventListener("pointerleave", () => { if (!img.matches(":focus-visible")) hide(img); });
    img.addEventListener("focus", () => { if (img.matches(":focus-visible")) show(img); });
    img.addEventListener("blur", () => hide(img));
    img.addEventListener("click", () => hide(img));
    img.addEventListener("keydown", event => { if (event.key === "Enter" || event.key === " ") hide(img); });
  }
  window.addEventListener("scroll", queue, { passive: true, capture: true });
  window.addEventListener("resize", queue, { passive: true });
})();
