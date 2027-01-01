import { useEffect, useRef, useSyncExternalStore, type RefObject } from 'react';

const reduced = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches;

let paused = false;
const listeners = new Set<() => void>();
const subscribe = (fn: () => void) => {
  listeners.add(fn);
  return () => listeners.delete(fn);
};

/** One switch for every self-running demo on the page. It starts off for people who ask for less motion. */
export function useMotion(): [boolean, () => void] {
  const on = useSyncExternalStore(subscribe, () => !paused, () => true);
  return [
    on,
    () => {
      paused = !paused;
      listeners.forEach((fn) => fn());
    },
  ];
}
if (typeof window !== 'undefined') paused = reduced();

/** Calls `frame` with the elapsed milliseconds while the element is on screen and `active` is true. */
export function useLoop(ref: RefObject<Element | null>, frame: (dt: number) => void, active = true) {
  const latest = useRef(frame);
  useEffect(() => {
    latest.current = frame;
  });
  useEffect(() => {
    if (!active || !ref.current) return;
    let id = 0;
    let last = 0;
    const loop = (now: number) => {
      latest.current(last ? Math.min(now - last, 50) : 16);
      last = now;
      id = requestAnimationFrame(loop);
    };
    const seen = new IntersectionObserver(([entry]) => {
      cancelAnimationFrame(id);
      last = 0;
      if (entry.isIntersecting) id = requestAnimationFrame(loop);
    });
    seen.observe(ref.current);
    return () => {
      seen.disconnect();
      cancelAnimationFrame(id);
    };
  }, [ref, active]);
}

/** Sizes a canvas to its box in device pixels and redraws when the box changes. */
export function useCanvasSize(ref: RefObject<HTMLCanvasElement | null>, draw: () => void) {
  const latest = useRef(draw);
  useEffect(() => {
    latest.current = draw;
  });
  useEffect(() => {
    const canvas = ref.current!;
    const fit = new ResizeObserver(() => {
      const scale = Math.min(window.devicePixelRatio, 2);
      canvas.width = Math.round(canvas.clientWidth * scale);
      canvas.height = Math.round(canvas.clientHeight * scale);
      latest.current();
    });
    fit.observe(canvas);
    return () => fit.disconnect();
  }, [ref]);
}
