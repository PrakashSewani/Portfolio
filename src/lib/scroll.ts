import { useEffect, type RefObject } from 'react';
import { gsap } from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { prefersReducedMotion } from './router';

gsap.registerPlugin(ScrollTrigger);

/**
 * The home page's scroll, Daylight version. Calmer than the dark version: two pinned scenes (the
 * hero's exploded view and the platform build), everything else scrubbed as it passes. The markup
 * and stylesheet alone are the finished frame, so with reduced motion everything is visible.
 */
export function useHomeScroll(rootRef: RefObject<HTMLElement | null>) {
  useEffect(() => {
    const root = rootRef.current;
    if (!root || prefersReducedMotion()) return;
    root.classList.add('is-animated');
    const q = <E extends Element = HTMLElement>(sel: string) => root.querySelector(sel) as E;
    const qa = <E extends Element = HTMLElement>(sel: string) => Array.from(root.querySelectorAll<E>(sel));

    const ctx = gsap.context(() => {
      const mm = gsap.matchMedia();

      /* 1. On load the name rises and the planes drop into a tight stack. Scrolling pulls the stack
            apart into an exploded view, one labelled layer at a time. */
      gsap.from('.hero-name .line > span', { yPercent: 110, duration: 1.1, ease: 'power4.out', stagger: 0.1, delay: 0.1 });
      gsap.from('.hero-open, .hero-sub, .hero-meta', { opacity: 0, y: 16, duration: 0.9, ease: 'power3.out', stagger: 0.08, delay: 0.5 });
      mm.add('(min-width: 901px)', () => {
        const planes = qa('.plane');
        const last = planes.length - 1;
        // Collapsed: every plane slides down toward the bottom one, leaving a tight stack.
        gsap.set(planes, { yPercent: (i: number) => (last - i) * 70 });
        gsap.set('.plane-label', { opacity: 0, x: -12 });
        gsap.from(planes, { y: -60, opacity: 0, duration: 0.9, ease: 'power3.out', stagger: 0.08, delay: 0.3 });
        const tl = gsap.timeline({ scrollTrigger: { trigger: '.hero', start: 'top top', end: '+=90%', scrub: 1, pin: true } });
        tl.to(planes, { yPercent: 0, duration: 1, ease: 'power2.inOut', stagger: 0.05 }, 0).to(
          '.plane-label',
          { opacity: 1, x: 0, duration: 0.4, stagger: 0.1 },
          0.45,
        );
      });

      /* 2. A highlighter runs along the sentence as it crosses the middle of the screen. */
      gsap.fromTo(
        '.mark-text .w',
        { backgroundSize: '0% 0.36em' },
        {
          backgroundSize: '100% 0.36em',
          ease: 'none',
          stagger: 0.12,
          scrollTrigger: { trigger: '.mark-text', start: 'top 75%', end: 'bottom 45%', scrub: true },
        },
      );

      /* 3. The window lands flat on the sheet, then the config builds the panel and the panel
            becomes eight devices. */
      mm.add('(min-width: 901px)', () => {
        const stage = q('.stage');
        stage.classList.add('anim');
        gsap.fromTo(
          '.stage',
          { rotateX: 24, y: 80, scale: 0.9, transformOrigin: '50% 100%' },
          { rotateX: 0, y: 0, scale: 1, ease: 'none', scrollTrigger: { trigger: '.platform', start: 'top bottom', end: 'top top', scrub: true } },
        );
        gsap.set('.cl', { opacity: 0.22 });
        gsap.set('.ui .prow', { opacity: 0.1, y: 12 });
        gsap.set('.tile-d', { opacity: 0, scale: 0.5, y: 20 });
        gsap.set('.platform-result', { opacity: 0, y: 30 });
        gsap.set('.steps li', { opacity: 0.3 });
        const tl = gsap.timeline({ scrollTrigger: { trigger: '.platform', start: 'top top', end: '+=240%', scrub: 1, pin: true } });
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

      /* 4. Each bar grows to its value while its number counts up beside it. */
      qa('.bars li').forEach((row) => {
        const bar = row.querySelector<HTMLElement>('.bar i');
        const el = row.querySelector<HTMLElement>('[data-count]');
        if (!bar || !el) return;
        const from = Number(el.dataset.from ?? 0);
        const to = Number(el.dataset.count);
        const counter = { v: from };
        const tl = gsap.timeline({ scrollTrigger: { trigger: row, start: 'top 85%', end: 'top 45%', scrub: true } });
        tl.fromTo(bar, { scaleX: from / 100 }, { scaleX: to / 100, ease: 'none' }, 0).to(
          counter,
          { v: to, ease: 'none', onUpdate: () => (el.textContent = String(Math.round(counter.v))) },
          0,
        );
      });

      /* 5. The cards stack with CSS; as the next card slides over, the one beneath steps back. */
      mm.add('(min-width: 901px)', () => {
        const cards = qa('.card');
        cards.forEach((card, i) => {
          const next = cards[i + 1];
          if (!next) return;
          gsap.to(card, {
            scale: 0.94,
            filter: 'brightness(0.94)',
            ease: 'none',
            scrollTrigger: { trigger: next, start: 'top bottom', end: 'top 20%', scrub: true },
          });
        });
      });

      /* 6. The list rows slide in, one after another. */
      gsap.from('.rows li', {
        opacity: 0,
        x: -40,
        stagger: 0.05,
        ease: 'none',
        scrollTrigger: { trigger: '.rows', start: 'top 85%', end: 'bottom 75%', scrub: true },
      });

      /* 7. The email rises and its underline draws itself. */
      gsap.from('.contact-mail', { y: 60, opacity: 0, ease: 'none', scrollTrigger: { trigger: '.contact', start: 'top 85%', end: 'top 40%', scrub: true } });
      gsap.from('.contact-mail i', { scaleX: 0, ease: 'none', scrollTrigger: { trigger: '.contact', start: 'top 70%', end: 'top 25%', scrub: true } });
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
