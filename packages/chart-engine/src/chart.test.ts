// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { Chart, type CrosshairEvent } from './index';
import { createRecordingContext, makeBars } from './testing/helpers';

let container: HTMLDivElement;
let rec: ReturnType<typeof createRecordingContext>;

beforeEach(() => {
  rec = createRecordingContext();
  vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockImplementation(
    () => rec.ctx as unknown as RenderingContext,
  );
  container = document.createElement('div');
  document.body.appendChild(container);
  // jsdom has no layout engine: report a fixed size.
  vi.spyOn(container, 'getBoundingClientRect').mockReturnValue({
    x: 0,
    y: 0,
    left: 0,
    top: 0,
    right: 800,
    bottom: 500,
    width: 800,
    height: 500,
    toJSON: () => ({}),
  });
  Object.defineProperty(container, 'clientWidth', { value: 800, configurable: true });
  Object.defineProperty(container, 'clientHeight', { value: 500, configurable: true });
});

afterEach(() => {
  vi.restoreAllMocks();
  document.body.innerHTML = '';
});

function setup(n = 300) {
  const chart = new Chart(container, { timeframe: '15m' });
  chart.setData(makeBars(n), { resetView: true });
  const canvas = container.querySelector('canvas')!;
  vi.spyOn(canvas, 'getBoundingClientRect').mockReturnValue(container.getBoundingClientRect());
  return { chart, canvas };
}

/** jsdom's MouseEvent drops pointer-specific fields, so attach them explicitly. */
const pointer = (type: string, init: Record<string, number | string | boolean> = {}) => {
  const { pointerId = 1, pointerType = 'mouse', ...mouse } = init;
  const e = new MouseEvent(type, { bubbles: true, cancelable: true, ...mouse });
  Object.defineProperty(e, 'pointerId', { value: pointerId });
  Object.defineProperty(e, 'pointerType', { value: pointerType });
  return e as PointerEvent;
};

describe('Chart', () => {
  it('mounts an accessible, focusable canvas and draws on demand', () => {
    const { chart, canvas } = setup();
    expect(canvas.tabIndex).toBe(0);
    expect(canvas.getAttribute('role')).toBe('application');
    expect(canvas.getAttribute('aria-description')).toContain('300 bars');
    chart.renderNow();
    expect(rec.count('fillRect')).toBeGreaterThan(50);
  });

  it('shows the latest ~120 bars initially', () => {
    const { chart } = setup(1000);
    const r = chart.timeScale.visibleRange(0)!;
    expect(r.to).toBe(999);
    expect(r.to - r.from).toBeGreaterThan(100);
    expect(r.to - r.from).toBeLessThan(130);
  });

  it('serialises and restores view state, rejecting invalid payloads', () => {
    const { chart } = setup();
    chart.setOptions({ seriesType: 'line', scaleMode: 'log' });
    chart.zoomAt(400, 1.5);
    const state = chart.getViewState();
    expect(state).toMatchObject({ version: 1, seriesType: 'line', scaleMode: 'log' });

    const other = new Chart(document.createElement('div'));
    other.setData(makeBars(300));
    expect(other.setViewState(JSON.parse(JSON.stringify(state)))).toBe(true);
    expect(other.getViewState()).toEqual(state);
    expect(other.setViewState({ version: 9 })).toBe(false);
    expect(other.getViewState()).toEqual(state);
  });

  it('emits crosshair events with the snapped bar and hides on leave', () => {
    const { chart, canvas } = setup();
    const events: CrosshairEvent[] = [];
    chart.on('crosshair', (e) => events.push(e));
    canvas.dispatchEvent(
      pointer('pointermove', { clientX: 400, clientY: 100, pointerType: 'mouse' }),
    );
    const last = events.at(-1)!;
    expect(last.index).not.toBeNull();
    expect(last.bar).toBe(chart.getData()[last.index!]);
    expect(last.price).toBeGreaterThan(0);
    canvas.dispatchEvent(pointer('pointerleave', { pointerType: 'mouse' }));
    expect(events.at(-1)!.index).toBeNull();
  });

  it('pans by dragging', () => {
    const { chart, canvas } = setup();
    const before = chart.timeScale.rightOffset;
    canvas.dispatchEvent(
      pointer('pointerdown', { clientX: 300, clientY: 200, pointerId: 1, pointerType: 'mouse' }),
    );
    canvas.dispatchEvent(
      pointer('pointermove', { clientX: 380, clientY: 200, pointerId: 1, pointerType: 'mouse' }),
    );
    canvas.dispatchEvent(pointer('pointerup', { pointerId: 1, pointerType: 'mouse' }));
    expect(chart.timeScale.rightOffset).toBeLessThan(before);
  });

  it('does not start a pan from the price axis', () => {
    const { chart, canvas } = setup();
    const before = chart.timeScale.rightOffset;
    canvas.dispatchEvent(
      pointer('pointerdown', { clientX: 780, clientY: 200, pointerId: 1, pointerType: 'mouse' }),
    );
    canvas.dispatchEvent(
      pointer('pointermove', { clientX: 700, clientY: 200, pointerId: 1, pointerType: 'mouse' }),
    );
    expect(chart.timeScale.rightOffset).toBe(before);
  });

  it('zooms with the wheel around the pointer and prevents page scroll', () => {
    const { chart, canvas } = setup();
    const before = chart.timeScale.barSpacing;
    const e = new WheelEvent('wheel', {
      deltaY: -200,
      clientX: 400,
      clientY: 200,
      bubbles: true,
      cancelable: true,
    });
    canvas.dispatchEvent(e);
    expect(e.defaultPrevented).toBe(true);
    expect(chart.timeScale.barSpacing).toBeGreaterThan(before);
  });

  it('pinch-zooms with two pointers', () => {
    const { chart, canvas } = setup();
    const before = chart.timeScale.barSpacing;
    canvas.dispatchEvent(
      pointer('pointerdown', { clientX: 300, clientY: 200, pointerId: 1, pointerType: 'touch' }),
    );
    canvas.dispatchEvent(
      pointer('pointerdown', { clientX: 400, clientY: 200, pointerId: 2, pointerType: 'touch' }),
    );
    canvas.dispatchEvent(
      pointer('pointermove', { clientX: 200, clientY: 200, pointerId: 1, pointerType: 'touch' }),
    );
    canvas.dispatchEvent(
      pointer('pointermove', { clientX: 500, clientY: 200, pointerId: 2, pointerType: 'touch' }),
    );
    expect(chart.timeScale.barSpacing).toBeGreaterThan(before);
  });

  it('supports the keyboard: pan, zoom, crosshair stepping, Home/End, Escape', () => {
    const { chart, canvas } = setup();
    const key = (k: string, init: KeyboardEventInit = {}) =>
      canvas.dispatchEvent(
        new KeyboardEvent('keydown', { key: k, bubbles: true, cancelable: true, ...init }),
      );

    const off0 = chart.timeScale.rightOffset;
    key('ArrowLeft');
    expect(chart.timeScale.rightOffset).toBe(off0 - 1);
    key('ArrowRight', { shiftKey: true });
    expect(chart.timeScale.rightOffset).toBe(off0 + 9);

    const spacing = chart.timeScale.barSpacing;
    key('+');
    expect(chart.timeScale.barSpacing).toBeGreaterThan(spacing);
    key('-');

    const events: CrosshairEvent[] = [];
    chart.on('crosshair', (e) => events.push(e));
    key('ArrowLeft', { altKey: true });
    expect(events.at(-1)!.index).toBe(298); // from latest (299) one step back
    key('ArrowLeft', { altKey: true, shiftKey: true });
    expect(events.at(-1)!.index).toBe(288);
    key('Escape');
    expect(events.at(-1)!.index).toBeNull();

    key('Home');
    expect(chart.timeScale.visibleRange(0)!.from).toBe(0);
    key('End');
    expect(chart.timeScale.visibleRange(0)!.to).toBe(299);
  });

  it('scrolls the viewport to keep a keyboard crosshair visible', () => {
    const { chart, canvas } = setup(1000);
    for (let i = 0; i < 200; i++) {
      canvas.dispatchEvent(
        new KeyboardEvent('keydown', { key: 'ArrowLeft', altKey: true, bubbles: true }),
      );
    }
    const range = chart.timeScale.visibleRange(0)!;
    expect(range.from).toBeLessThanOrEqual(799);
    expect(range.to).toBeGreaterThanOrEqual(799);
  });

  it('survives empty data', () => {
    const chart = new Chart(container);
    chart.setData([]);
    expect(() => chart.renderNow()).not.toThrow();
    chart.pointerMove(100, 100);
    chart.moveCrosshairBy(1);
    expect(chart.getViewState().version).toBe(1);
  });

  it('removes the canvas and listeners on destroy', () => {
    const { chart } = setup();
    chart.destroy();
    expect(container.querySelector('canvas')).toBeNull();
  });
});
