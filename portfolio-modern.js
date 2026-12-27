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

  function advance(time) {
    const elapsed = previousTime === null ? 0 : Math.min(time - previousTime, 50);
    previousTime = time;
    const element = document.activeElement;
    const keyboardFocus = viewport.contains(element) && element.matches(":focus-visible");
    const actual = viewport.scrollLeft;
    if (Math.abs(actual - position) > 2) position = actual;
    if (!motion.matches && visible && !touching && !keyboardFocus && !document.hidden && period > 0) {
      position = (position + elapsed * speed / 1000) % period;
      viewport.scrollLeft = position;
    }
    requestAnimationFrame(advance);
  }

  requestAnimationFrame(advance);
})();
