import { useEffect, type RefObject } from 'react';
import { gsap } from 'gsap';
import { prefersReducedMotion } from './router';

/**
 * A looping demo inside one project visual. `build` gets the visual's root element and returns a
 * paused, repeating timeline; it plays only while the visual is on screen. With reduced motion the
 * loop never starts, and the markup's own state (the finished frame) is what people see.
 */
export function useLoop<T extends Element>(ref: RefObject<T | null>, build: (root: T) => gsap.core.Timeline | null) {
  useEffect(() => {
    const root = ref.current;
    if (!root || prefersReducedMotion() || !('IntersectionObserver' in window)) return;
    let tl: gsap.core.Timeline | null = null;
    const ctx = gsap.context(() => {
      tl = build(root);
    }, root);
    const io = new IntersectionObserver(
      (entries) => entries.forEach((e) => (e.isIntersecting ? tl?.play() : tl?.pause())),
      { threshold: 0.15 },
    );
    io.observe(root);
    return () => {
      io.disconnect();
      ctx.revert();
    };
    // `build` is a module-level function in every caller.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ref]);
}

/** Move an SVG element along a path in the same SVG, forwards or back. */
export function along(root: Element, id: string, reverse = false) {
  const path = root.querySelector(id) as SVGPathElement;
  return { path, align: path, alignOrigin: [0.5, 0.5] as [number, number], start: reverse ? 1 : 0, end: reverse ? 0 : 1 };
}
