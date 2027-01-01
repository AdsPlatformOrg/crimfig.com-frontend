/** How long the glide takes. Raise it if it feels too fast. */
const GLIDE_MS = 1000;
/** How long the page must be still first. */
const PAUSE_MS = 150;
/** How close a section must be, as a share of the screen height. Lower it if the glide happens too often. */
const REACH = 0.2;

/**
 * On phones, when a swipe stops just short of a section, glides there slowly (PLAN-0229).
 * It only continues the way the visitor was going, and any touch, wheel or key stops it at once.
 * Returns a function that turns it off.
 */
export function startScrollSettle(main: HTMLElement): () => void {
  const phone = window.matchMedia('(max-width: 47.99rem)');
  const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
  let touching = false;
  let swiped = false;
  let goingDown = true;
  let startY = window.scrollY;
  let lastY = startY;
  let timer = 0;
  let frame = 0;

  const stop = () => {
    window.clearTimeout(timer);
    window.cancelAnimationFrame(frame);
    frame = 0;
  };

  /** The nearest section start in the direction of travel, just under the sticky menu. */
  const findTarget = (): number | null => {
    const y = window.scrollY;
    const reach = window.innerHeight * REACH;
    const end = document.documentElement.scrollHeight - window.innerHeight;
    const menuHeight = document.querySelector<HTMLElement>('.cf-site-header')?.offsetHeight ?? 0;
    const starts = Array.from(main.querySelectorAll(':scope > section'), (section, index) =>
      index === 0 ? 0 : section.getBoundingClientRect().top + y - menuHeight);
    let best: number | null = null;
    for (const start of starts) {
      const distance = goingDown ? start - y : y - start;
      if (distance > 2 && distance <= reach && start <= end && (best === null || distance < Math.abs(best - y))) best = start;
    }
    return best;
  };

  const glide = (to: number) => {
    const from = window.scrollY;
    let began: number | null = null;
    let expected = from;
    const step = (now: number) => {
      began ??= now;
      // Something else moved the page, such as a link.
      if (Math.abs(window.scrollY - expected) > 3) return stop();
      const progress = Math.min((now - began) / GLIDE_MS, 1);
      expected = from + (to - from) * (1 - Math.cos(Math.PI * progress)) / 2;
      window.scrollTo({ top: expected, behavior: 'instant' });
      if (progress < 1) frame = window.requestAnimationFrame(step);
      else stop();
    };
    frame = window.requestAnimationFrame(step);
  };

  const settle = () => {
    if (!swiped || touching) return;
    swiped = false;
    // A swipe inside the cookie popup or menu leaves the page where it was.
    if (Math.abs(window.scrollY - startY) <= 2) return;
    if (!phone.matches || reducedMotion.matches) return;
    if ((window.visualViewport?.scale ?? 1) > 1.05) return;
    if (document.querySelector('.cf-site-header [aria-expanded="true"]')) return;
    const target = findTarget();
    if (target !== null) glide(target);
  };

  const wait = () => {
    window.clearTimeout(timer);
    timer = window.setTimeout(settle, PAUSE_MS);
  };
  const touched = () => {
    stop();
    touching = true;
    swiped = false;
    startY = lastY = window.scrollY;
  };
  const moved = () => { swiped = true; };
  const released = (event: TouchEvent) => {
    touching = event.touches.length > 0;
    if (swiped && !touching) wait();
  };
  const scrolled = () => {
    const y = window.scrollY;
    if (!frame && y !== lastY) goingDown = y > lastY;
    lastY = y;
    if (swiped && !touching) wait();
  };

  const passive = { passive: true };
  window.addEventListener('touchstart', touched, passive);
  window.addEventListener('touchmove', moved, passive);
  window.addEventListener('touchend', released, passive);
  window.addEventListener('touchcancel', released, passive);
  window.addEventListener('wheel', stop, passive);
  window.addEventListener('keydown', stop);
  window.addEventListener('pagehide', stop);
  window.addEventListener('scroll', scrolled, passive);
  return () => {
    stop();
    window.removeEventListener('touchstart', touched);
    window.removeEventListener('touchmove', moved);
    window.removeEventListener('touchend', released);
    window.removeEventListener('touchcancel', released);
    window.removeEventListener('wheel', stop);
    window.removeEventListener('keydown', stop);
    window.removeEventListener('pagehide', stop);
    window.removeEventListener('scroll', scrolled);
  };
}
