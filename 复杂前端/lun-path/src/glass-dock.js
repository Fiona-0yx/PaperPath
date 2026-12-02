const clamp = (n, min, max) => Math.max(min, Math.min(n, max));
const smooth = n => n * n * (3 - 2 * n);

export function mountGlassDock(dock) {
  const motion = matchMedia('(hover: hover) and (pointer: fine) and (prefers-reduced-motion: no-preference)');
  const items = [...dock.querySelectorAll('a')];
  const rim = [dock, ...items].map(el => ({ el, target: 2.4 }));
  let frame = 0;

  function update(x, y, focused) {
    cancelAnimationFrame(frame);
    frame = requestAnimationFrame(() => {
      const bar = dock.getBoundingClientRect();
      const hasPointer = x !== null;
      const nearby = hasPointer && x >= bar.left - 24 && x <= bar.right + 24 &&
        y >= bar.top - 20 && y <= bar.bottom + 22;
      const focusIndex = items.indexOf(focused);
      const bounds = rim.map(({ el }) => el.getBoundingClientRect());
      items.forEach((el, i) => {
        // Read the fixed grid slots so the enlarged pills never chase a still pointer.
        const center = bar.left + el.offsetLeft + el.offsetWidth / 2;
        const proximity = nearby
          ? smooth(clamp(1 - Math.abs(x - center) / (el.offsetWidth * 1.2), 0, 1))
          : i === focusIndex ? 1 : focusIndex >= 0 && Math.abs(i - focusIndex) === 1 ? .24 : 0;
        el.style.setProperty('--dock-weight', proximity.toFixed(3));
        el.dataset.near = String(proximity > .08);
      });
      rim.forEach((state, i) => {
        const { el } = state;
        const rect = bounds[i];
        const distance = hasPointer ? Math.hypot(
          Math.max(rect.left - x, 0, x - rect.right),
          Math.max(rect.top - y, 0, y - rect.bottom),
        ) : Infinity;
        if (hasPointer) {
          const cx = rect.left + rect.width / 2;
          const cy = rect.top + rect.height / 2;
          const angle = distance === 0
            ? 2.4 + (x - cx) / rect.width * .6 + (cy - y) / rect.height * .3
            : Math.atan2(cy - y, x - cx);
          const delta = angle - state.target;
          state.target += Math.atan2(Math.sin(delta), Math.cos(delta));
        }
        const glow = focused && (el === focused || el === dock)
          ? .9 : smooth(clamp(1 - distance / (i ? 110 : 155), 0, 1)) * .92;
        el.style.setProperty('--spec-angle', state.target + 'rad');
        el.style.setProperty('--spec-bright', Math.max(.18, glow).toFixed(3));
      });
    });
  }

  function keyboardFocus() {
    const active = document.activeElement;
    return items.includes(active) && active.matches(':focus-visible') ? active : null;
  }

  const header = dock.parentElement;
  header.addEventListener('pointermove', event => {
    if (motion.matches && event.pointerType === 'mouse') update(event.clientX, event.clientY);
  }, { passive: true });
  header.addEventListener('pointerleave', () => update(null, null, keyboardFocus()));
  dock.addEventListener('focusin', () => update(null, null, motion.matches ? keyboardFocus() : null));
  dock.addEventListener('focusout', () => update(null, null));
}
