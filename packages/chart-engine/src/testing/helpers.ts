import type { Bar } from '@tickmark/domain';

export interface RecordedCall {
  op: string;
  args: unknown[];
}

/** A CanvasRenderingContext2D stand-in that records every call and property assignment. */
export function createRecordingContext() {
  const calls: RecordedCall[] = [];
  const props: Record<string, unknown> = {};
  const gradient = { addColorStop: () => undefined };
  const target = {
    measureText: (text: string) => ({ width: text.length * 6 }),
    createLinearGradient: () => gradient,
  } as Record<string, unknown>;
  const ctx = new Proxy(target, {
    get(_t, key: string) {
      if (key in target) return target[key];
      if (key in props) return props[key];
      return (...args: unknown[]) => {
        calls.push({ op: key, args });
      };
    },
    set(_t, key: string, value) {
      props[key] = value;
      calls.push({ op: `set:${key}`, args: [value] });
      return true;
    },
  }) as unknown as CanvasRenderingContext2D;
  return {
    ctx,
    calls,
    count: (op: string) => calls.filter((c) => c.op === op).length,
    texts: () => calls.filter((c) => c.op === 'fillText').map((c) => String(c.args[0])),
  };
}

/** Deterministic rising/falling bars at 15-minute spacing on one trading day. */
export function makeBars(
  n: number,
  start = Date.UTC(2026, 10, 27, 3, 45),
  stepMs = 900_000,
): Bar[] {
  const bars: Bar[] = [];
  let price = 1000;
  for (let i = 0; i < n; i++) {
    const o = price;
    const c = price + (i % 3 === 0 ? -4 : 5);
    bars.push({
      t: start + i * stepMs,
      o,
      h: Math.max(o, c) + 2,
      l: Math.min(o, c) - 2,
      c,
      v: 1000 + i * 10,
    });
    price = c;
  }
  return bars;
}
