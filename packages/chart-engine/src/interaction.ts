import type { Chart } from './chart';

/** Narrow surface the controller needs; keeps it testable without a real Chart. */
export type InteractionTarget = Pick<
  Chart,
  | 'panBy'
  | 'zoomAt'
  | 'scrollByBars'
  | 'showLast'
  | 'scrollToStart'
  | 'scrollToEnd'
  | 'pointerMove'
  | 'pointerLeave'
  | 'moveCrosshairBy'
  | 'plotWidth'
>;

const ZOOM_STEP = 1.15;

/**
 * Pointer (mouse / touch / pen), wheel and keyboard handling.
 *   drag            pan                         wheel / pinch    zoom at pointer
 *   shift+wheel     pan                         double-click     reset view
 *   ← →  (⇧ ×10)    pan                         + −              zoom
 *   Alt+← → (⇧ ×10) move crosshair              Home / End       oldest / latest
 *   Esc             hide crosshair
 * Returns a detach function.
 */
export function attachInteraction(el: HTMLElement, target: InteractionTarget): () => void {
  const pointers = new Map<number, { x: number; y: number }>();
  let dragging = false;
  let pinchDistance = 0;

  const local = (e: { clientX: number; clientY: number }) => {
    const r = el.getBoundingClientRect();
    return { x: e.clientX - r.left, y: e.clientY - r.top };
  };

  const onPointerDown = (e: PointerEvent) => {
    const p = local(e);
    pointers.set(e.pointerId, p);
    el.setPointerCapture?.(e.pointerId);
    if (pointers.size === 1 && p.x <= target.plotWidth) dragging = true;
    if (pointers.size === 2) {
      dragging = false;
      pinchDistance = distance(pointers);
      target.pointerLeave();
    }
    if (e.pointerType !== 'mouse' && pointers.size === 1) target.pointerMove(p.x, p.y);
  };

  const onPointerMove = (e: PointerEvent) => {
    const p = local(e);
    const prev = pointers.get(e.pointerId);
    if (prev) pointers.set(e.pointerId, p);

    if (pointers.size === 2) {
      const d = distance(pointers);
      if (pinchDistance > 0 && d > 0) {
        const mid = midpoint(pointers);
        target.zoomAt(mid.x, d / pinchDistance);
      }
      pinchDistance = d;
      return;
    }
    if (dragging && prev) {
      target.panBy(p.x - prev.x);
      return;
    }
    if (e.pointerType === 'mouse' || !prev) target.pointerMove(p.x, p.y);
  };

  const onPointerUp = (e: PointerEvent) => {
    pointers.delete(e.pointerId);
    el.releasePointerCapture?.(e.pointerId);
    if (pointers.size < 2) pinchDistance = 0;
    if (pointers.size === 0) dragging = false;
    // After a pinch, one finger may remain; do not let it jump-pan from a stale baseline.
    if (pointers.size === 1) dragging = false;
  };

  const onPointerLeave = (e: PointerEvent) => {
    if (e.pointerType === 'mouse' && !dragging) target.pointerLeave();
  };

  const onWheel = (e: WheelEvent) => {
    e.preventDefault();
    const scale = e.deltaMode === 1 ? 16 : e.deltaMode === 2 ? 400 : 1;
    const dx = e.deltaX * scale;
    const dy = e.deltaY * scale;
    if (e.shiftKey || Math.abs(dx) > Math.abs(dy)) {
      target.panBy(-(e.shiftKey && dx === 0 ? dy : dx));
      return;
    }
    const k = e.ctrlKey ? 0.01 : 0.0015;
    target.zoomAt(local(e).x, Math.exp(-dy * k));
  };

  const onDoubleClick = () => target.showLast();

  const onKeyDown = (e: KeyboardEvent) => {
    const n = e.shiftKey ? 10 : 1;
    const centre = target.plotWidth / 2;
    switch (e.key) {
      case 'ArrowLeft':
      case 'ArrowRight': {
        const dir = e.key === 'ArrowLeft' ? -1 : 1;
        if (e.altKey) target.moveCrosshairBy(dir * n);
        else target.scrollByBars(-dir * n);
        break;
      }
      case '+':
      case '=':
        target.zoomAt(centre, ZOOM_STEP);
        break;
      case '-':
      case '_':
        target.zoomAt(centre, 1 / ZOOM_STEP);
        break;
      case 'Home':
        target.scrollToStart();
        break;
      case 'End':
        target.scrollToEnd();
        break;
      case 'Escape':
        target.pointerLeave();
        break;
      default:
        return;
    }
    e.preventDefault();
  };

  el.addEventListener('pointerdown', onPointerDown);
  el.addEventListener('pointermove', onPointerMove);
  el.addEventListener('pointerup', onPointerUp);
  el.addEventListener('pointercancel', onPointerUp);
  el.addEventListener('pointerleave', onPointerLeave);
  el.addEventListener('wheel', onWheel, { passive: false });
  el.addEventListener('dblclick', onDoubleClick);
  el.addEventListener('keydown', onKeyDown);

  return () => {
    el.removeEventListener('pointerdown', onPointerDown);
    el.removeEventListener('pointermove', onPointerMove);
    el.removeEventListener('pointerup', onPointerUp);
    el.removeEventListener('pointercancel', onPointerUp);
    el.removeEventListener('pointerleave', onPointerLeave);
    el.removeEventListener('wheel', onWheel);
    el.removeEventListener('dblclick', onDoubleClick);
    el.removeEventListener('keydown', onKeyDown);
  };
}

function distance(pointers: Map<number, { x: number; y: number }>): number {
  const [a, b] = [...pointers.values()];
  return a && b ? Math.hypot(a.x - b.x, a.y - b.y) : 0;
}

function midpoint(pointers: Map<number, { x: number; y: number }>): { x: number; y: number } {
  const [a, b] = [...pointers.values()];
  return a && b ? { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 } : { x: 0, y: 0 };
}
