import { useEffect, type RefObject } from 'react';
import { gsap } from 'gsap';
import { MotionPathPlugin } from 'gsap/MotionPathPlugin';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { prefersReducedMotion } from './router';

gsap.registerPlugin(ScrollTrigger, MotionPathPlugin);

/**
 * The home page's scroll story. Every scene is scrubbed by the scroll position, so it plays forwards
 * and backwards with the reader. The markup and stylesheet alone are the finished frame: initial
 * states are set here, so with reduced motion (or before this runs) everything is visible and in place.
 */
export function useHomeScroll(rootRef: RefObject<HTMLElement | null>) {
  useEffect(() => {
    const root = rootRef.current;
    if (!root || prefersReducedMotion()) return;
    root.classList.add('is-animated');
    const q = <E extends Element = HTMLElement>(sel: string) => root.querySelector(sel) as E;
    const qa = <E extends Element = HTMLElement>(sel: string) => Array.from(root.querySelectorAll<E>(sel));

    const ctx = gsap.context(() => {
      /* 1. One entrance on load, then the name flies past as you scroll. */
      gsap.from('.hero-name .line > span', { yPercent: 115, duration: 1.3, ease: 'power4.out', stagger: 0.12, delay: 0.15 });
      gsap.from('.hero-fade > *', { opacity: 0, y: 18, duration: 1, ease: 'power3.out', stagger: 0.12, delay: 0.75 });
      gsap.from('.hero-glow', { opacity: 0, scale: 0.6, duration: 2, ease: 'power2.out' });
      gsap
        .timeline({ scrollTrigger: { trigger: '.hero', start: 'top top', end: '+=150%', scrub: 1, pin: true } })
        .to('.hero-fade, .scroll-cue', { opacity: 0, y: -30, duration: 0.25 }, 0)
        .to('.hero-name', { scale: 9, ease: 'power2.in', duration: 1 }, 0)
        .to('.hero-name', { opacity: 0, duration: 0.25 }, 0.75)
        .to('.hero-glow', { scale: 2.6, opacity: 0, duration: 1 }, 0);

      const mm = gsap.matchMedia();

      /* The glow drifts after the pointer, slowly, so the hero feels lit rather than printed. */
      mm.add('(pointer: fine)', () => {
        const hero = q('.hero');
        gsap.set('.hero-glow', { xPercent: -50, yPercent: -50, x: 0, y: 0 });
        const xTo = gsap.quickTo('.hero-glow', 'x', { duration: 1.6, ease: 'power3.out' });
        const yTo = gsap.quickTo('.hero-glow', 'y', { duration: 1.6, ease: 'power3.out' });
        const move = (e: PointerEvent) => {
          xTo((e.clientX - window.innerWidth / 2) * 0.3);
          yTo((e.clientY - window.innerHeight / 2) * 0.3);
        };
        hero.addEventListener('pointermove', move);
        return () => hero.removeEventListener('pointermove', move);
      });

      /* 2. The sentence lights up word by word. */
      gsap.fromTo(
        '.reveal-text .w',
        { opacity: 0.12 },
        { opacity: 1, stagger: 0.1, ease: 'none', scrollTrigger: { trigger: '.statement', start: 'top top', end: '+=140%', scrub: true, pin: true } },
      );

      /* 3. The config builds the panel line by line, then the panel becomes eight devices. */
      mm.add('(min-width: 901px)', () => {
        const stage = q('.stage');
        stage.classList.add('anim');
        gsap.set('.cl', { opacity: 0.22 });
        gsap.set('.ui .prow', { opacity: 0.1, y: 12 });
        gsap.set('.tile-d', { opacity: 0, scale: 0.5, y: 20 });
        gsap.set('.platform-result', { opacity: 0, y: 30 });
        gsap.set('.steps li', { opacity: 0.3 });
        const tl = gsap.timeline({ scrollTrigger: { trigger: '.platform', start: 'top top', end: '+=280%', scrub: 1, pin: true } });
        tl.to('.cl[data-g="0"]', { opacity: 1, duration: 0.3 }).to('.steps li:nth-child(1)', { opacity: 1, duration: 0.3 }, '<');
        for (const g of [1, 2, 3, 4]) {
          if (g === 3) tl.to('.steps li:nth-child(1)', { opacity: 0.3, duration: 0.3 }).to('.steps li:nth-child(2)', { opacity: 1, duration: 0.3 }, '<');
          tl.to(`.cl[data-g="${g}"]`, { opacity: 1, duration: 0.4, stagger: 0.04 }).to(
            `.ui .prow[data-g="${g}"]`,
            { opacity: 1, y: 0, duration: 0.5, stagger: 0.12 },
            '<0.15',
          );
        }
        tl.to('.panel', { scale: 0.6, opacity: 0, duration: 0.7 }, '+=0.4')
          .to('.steps li:nth-child(2)', { opacity: 0.3, duration: 0.3 }, '<')
          .to('.steps li:nth-child(3)', { opacity: 1, duration: 0.3 }, '<')
          .to('.code', { opacity: 0.2, duration: 0.6 }, '<')
          .to('.tile-d', { opacity: 1, scale: 1, y: 0, duration: 0.7, stagger: { each: 0.07, from: 'center' } }, '<0.15')
          .to('.platform-result', { opacity: 1, y: 0, duration: 0.6 }, '-=0.2');
        return () => stage.classList.remove('anim');
      });
      mm.add('(max-width: 900px)', () => {
        gsap.from('.ui .prow', { opacity: 0, y: 20, stagger: 0.08, scrollTrigger: { trigger: '.ui', start: 'top 80%', end: 'center 50%', scrub: true } });
        gsap.from('.tile-d', { opacity: 0, scale: 0.6, stagger: 0.05, scrollTrigger: { trigger: '.tiles', start: 'top 90%', end: 'bottom 60%', scrub: true } });
      });

      /* 4. A white circle grows out of the dark, then the numbers count up. */
      gsap.fromTo(
        '.impact',
        { clipPath: 'circle(3% at 50% 75%)' },
        { clipPath: 'circle(75% at 50% 50%)', ease: 'none', scrollTrigger: { trigger: '.impact', start: 'top bottom', end: 'top top', scrub: true } },
      );
      const it = gsap.timeline({ scrollTrigger: { trigger: '.impact', start: 'top top', end: '+=130%', scrub: 1, pin: true } });
      it.from('.impact h2', { opacity: 0, y: 40, duration: 0.4 }).from('.stat', { opacity: 0, y: 70, duration: 0.6, stagger: 0.15 }, '<0.1');
      qa('[data-count]').forEach((el, i) => {
        const counter = { v: Number(el.dataset.from ?? 0) };
        el.textContent = String(counter.v);
        it.to(counter, { v: Number(el.dataset.count), duration: 0.9, ease: 'power2.out', onUpdate: () => (el.textContent = String(Math.round(counter.v))) }, 0.25 + i * 0.15);
      });
      it.from('.impact-foot', { opacity: 0, y: 30, duration: 0.4 }, '-=0.3');

      /* 5. The projects slide sideways while you scroll down. */
      const track = q('.h-track');
      const distance = () => track.scrollWidth - window.innerWidth;
      const reel = gsap.to(track, {
        x: () => -distance(),
        ease: 'none',
        scrollTrigger: {
          trigger: '.reel',
          start: 'top top',
          end: () => `+=${distance()}`,
          scrub: 1,
          pin: true,
          invalidateOnRefresh: true,
          onUpdate: (self) => showReelProgress(self.progress, self.isActive),
          onToggle: (self) => showReelProgress(self.progress, self.isActive),
        },
      });
      /* Which project you are on, in a small pill along the bottom while the reel is pinned. */
      const progressBar = q('.reel-progress');
      const marks = qa('.reel-progress > span');
      function showReelProgress(p: number, active: boolean) {
        const i = Math.round(p * marks.length) - 1;
        marks.forEach((m, k) => m.classList.toggle('on', k === i));
        progressBar.classList.toggle('show', active && i >= 0);
      }
      qa('.hp:not(.hp-intro)').forEach((panel) => {
        gsap.from(panel.querySelector('.ptext'), {
          x: 160,
          opacity: 0,
          ease: 'none',
          scrollTrigger: { trigger: panel, containerAnimation: reel, start: 'left 85%', end: 'left 35%', scrub: true },
        });
        gsap.from(panel.querySelector('.vis'), {
          scale: 0.8,
          rotateY: -18,
          opacity: 0.2,
          transformPerspective: 1200,
          ease: 'none',
          scrollTrigger: { trigger: panel, containerAnimation: reel, start: 'left 95%', end: 'left 20%', scrub: true },
        });
      });
      gsap.from('.hp-intro h2', { scale: 0.85, opacity: 0, scrollTrigger: { trigger: '.reel', start: 'top 80%', end: 'top top', scrub: true } });

      /* 6. The rest fly in from everywhere and land in a grid. */
      const rand = gsap.utils.random;
      qa('.mt').forEach((tile) => {
        gsap.from(tile, {
          x: () => rand(-700, 700),
          y: () => rand(-400, 500),
          z: () => rand(-1200, 300),
          rotationX: () => rand(-90, 90),
          rotationY: () => rand(-120, 120),
          opacity: 0,
          ease: 'power3.out',
          scrollTrigger: { trigger: '.more-grid', start: 'top 100%', end: 'center 55%', scrub: 1.2 },
        });
      });
      gsap.from('.more h2', { scale: 1.4, opacity: 0, filter: 'blur(20px)', scrollTrigger: { trigger: '.more', start: 'top 85%', end: 'top 35%', scrub: true } });

      /* 7. The email resolves out of a blur. */
      gsap.from('.contact-mail', { scale: 0.55, opacity: 0, filter: 'blur(28px)', ease: 'none', scrollTrigger: { trigger: '.contact', start: 'top 85%', end: 'center 55%', scrub: true } });
      gsap.from('.contact-glow', { opacity: 0, yPercent: 30, scrollTrigger: { trigger: '.contact', start: 'top bottom', end: 'center center', scrub: true } });
    }, root);

    const refresh = () => ScrollTrigger.refresh();
    void document.fonts?.ready.then(refresh);
    window.addEventListener('load', refresh);
    return () => {
      window.removeEventListener('load', refresh);
      ctx.revert();
      root.classList.remove('is-animated');
    };
  }, [rootRef]);
}
