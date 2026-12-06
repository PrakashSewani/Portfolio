import { useEffect, type RefObject } from 'react';
import { gsap } from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { prefersReducedMotion } from './router';

gsap.registerPlugin(ScrollTrigger);

const CHAPTER: Record<string, string> = {
  'chapter-night': '#070a24',
  'chapter-cobalt': '#1d2bf5',
  'chapter-sun': '#ffd23f',
};

/**
 * The home page's scroll, Chapters version. One fixed backdrop crossfades between the chapter colours;
 * Mona Sans's width axis is driven by the scroll (the name squeezes, the email widens); results and
 * projects are pinned scenes that replace one item with the next. The markup and stylesheet alone
 * are the finished frame, so with reduced motion the page is plain colour blocks.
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

      /* 0. The backdrop takes each section's chapter colour as the section reaches mid-screen. */
      const backdrop = q('.backdrop');
      qa(':scope > section').forEach((section, i, all) => {
        const key = Object.keys(CHAPTER).find((k) => section.classList.contains(k)) ?? 'chapter-night';
        const prevSection = all[i - 1];
        const prevKey = prevSection ? (Object.keys(CHAPTER).find((k) => prevSection.classList.contains(k)) ?? 'chapter-night') : key;
        if (key === prevKey) return;
        gsap.fromTo(
          backdrop,
          { backgroundColor: CHAPTER[prevKey] },
          {
            backgroundColor: CHAPTER[key],
            ease: 'none',
            immediateRender: false,
            // Measured after the pinned scenes above it have added their scroll distance.
            scrollTrigger: { trigger: section, start: 'top 75%', end: 'top 25%', scrub: true, refreshPriority: -1 },
          },
        );
      });

      /* 1. On load the name arrives at full width. Scrolling squeezes it narrow and pulls the two
            words apart, off both edges. */
      gsap.from('.hn', { yPercent: 40, opacity: 0, duration: 1.1, ease: 'power4.out', stagger: 0.12, delay: 0.1 });
      gsap.from('.hero-foot > *', { opacity: 0, y: 16, duration: 0.9, ease: 'power3.out', stagger: 0.08, delay: 0.55 });
      gsap
        .timeline({ scrollTrigger: { trigger: '.hero', start: 'top top', end: '+=120%', scrub: 1, pin: true } })
        .to('.hero-name', { '--wdth': 75, ease: 'none', duration: 1 }, 0)
        .to('.hn-1', { xPercent: -60, ease: 'power2.in', duration: 1 }, 0.25)
        .to('.hn-2', { xPercent: 60, ease: 'power2.in', duration: 1 }, 0.25)
        .to('.hero-name', { opacity: 0, duration: 0.3 }, 0.95)
        .to('.hero-foot', { opacity: 0, y: -24, duration: 0.3 }, 0.1);

      /* 2. The two rows of words slide past each other. */
      gsap.to('.mq-0', { xPercent: -35, ease: 'none', scrollTrigger: { trigger: '.statement', start: 'top bottom', end: 'bottom top', scrub: true } });
      gsap.fromTo(
        '.mq-1',
        { xPercent: -25 },
        { xPercent: 10, ease: 'none', scrollTrigger: { trigger: '.statement', start: 'top bottom', end: 'bottom top', scrub: true } },
      );
      gsap.from('.statement-text', { opacity: 0, y: 40, ease: 'none', scrollTrigger: { trigger: '.statement-text', start: 'top 90%', end: 'top 60%', scrub: true } });

      /* 3. The window opens out of a slit in the cobalt, then the config builds the panel and the
            panel becomes eight devices. */
      mm.add('(min-width: 901px)', () => {
        const stage = q('.stage');
        stage.classList.add('anim');
        gsap.fromTo(
          '.stage',
          { clipPath: 'inset(48% 10% 48% 10% round 24px)' },
          { clipPath: 'inset(0% 0% 0% 0% round 16px)', ease: 'none', scrollTrigger: { trigger: '.platform', start: 'top 80%', end: 'top top', scrub: true } },
        );
        gsap.set('.cl', { opacity: 0.22 });
        gsap.set('.ui .prow', { opacity: 0.1, y: 12 });
        gsap.set('.tile-d', { opacity: 0, scale: 0.5, y: 20 });
        gsap.set('.platform-result', { opacity: 0, y: 30 });
        gsap.set('.steps li', { opacity: 0.35 });
        const tl = gsap.timeline({ scrollTrigger: { trigger: '.platform', start: 'top top', end: '+=260%', scrub: 1, pin: true } });
        tl.to('.cl[data-g="0"]', { opacity: 1, duration: 0.3 }).to('.steps li:nth-child(1)', { opacity: 1, duration: 0.3 }, '<');
        for (const g of [1, 2, 3, 4]) {
          if (g === 3) tl.to('.steps li:nth-child(1)', { opacity: 0.35, duration: 0.3 }).to('.steps li:nth-child(2)', { opacity: 1, duration: 0.3 }, '<');
          tl.to(`.cl[data-g="${g}"]`, { opacity: 1, duration: 0.4, stagger: 0.04 }).to(
            `.ui .prow[data-g="${g}"]`,
            { opacity: 1, y: 0, duration: 0.5, stagger: 0.12 },
            '<0.15',
          );
        }
        tl.to('.panel', { scale: 0.6, opacity: 0, duration: 0.7 }, '+=0.4')
          .to('.steps li:nth-child(2)', { opacity: 0.35, duration: 0.3 }, '<')
          .to('.steps li:nth-child(3)', { opacity: 1, duration: 0.3 }, '<')
          .to('.code', { opacity: 0.2, duration: 0.6 }, '<')
          .to('.tile-d', { opacity: 1, scale: 1, y: 0, duration: 0.7, stagger: { each: 0.07, from: 'center' } }, '<0.15')
          .to('.platform-result', { opacity: 1, y: 0, duration: 0.6 }, '-=0.2');
        return () => stage.classList.remove('anim');
      });

      /* 4. One number per screen: each counts up, holds, then rolls up and out for the next. */
      const slides = qa('.slide');
      const slidesBox = q('.slides');
      slidesBox.classList.add('anim');
      gsap.set(slides.slice(1), { yPercent: 60, opacity: 0 });
      const it = gsap.timeline({ scrollTrigger: { trigger: '.impact', start: 'top top', end: `+=${slides.length * 90}%`, scrub: 1, pin: true } });
      it.from('.impact h2', { opacity: 0, y: 30, duration: 0.3 });
      slides.forEach((slide, i) => {
        const el = slide.querySelector<HTMLElement>('[data-count]');
        if (el) {
          const counter = { v: Number(el.dataset.from ?? 0) };
          if (i > 0) el.textContent = String(counter.v);
          it.to(counter, { v: Number(el.dataset.count), duration: 0.8, ease: 'power2.out', onUpdate: () => (el.textContent = String(Math.round(counter.v))) }, i === 0 ? '<' : '>');
        }
        if (i > 0) it.to(slide, { yPercent: 0, opacity: 1, duration: 0.5 }, '<');
        const next = slides[i + 1];
        if (next) it.to(slide, { yPercent: -60, opacity: 0, duration: 0.5 }, '+=0.4');
      });
      it.from('.impact-foot', { opacity: 0, y: 20, duration: 0.3 }, '+=0.1');
      const first = slides[0]?.querySelector<HTMLElement>('[data-count]');
      if (first) first.textContent = first.dataset.from ?? '0';

      /* 5. The projects come toward you out of the dark, one at a time, then pass by. */
      mm.add('(min-width: 901px)', () => {
        const deck = q('.deck');
        deck.classList.add('anim');
        const cards = qa('.deck-card');
        gsap.set(cards, { z: -1400, yPercent: -50, opacity: 0, rotateX: 8 });
        const dt = gsap.timeline({ scrollTrigger: { trigger: '.deck', start: 'top top', end: `+=${cards.length * 110}%`, scrub: 1, pin: true } });
        cards.forEach((card, i) => {
          dt.to(card, { z: 0, opacity: 1, rotateX: 0, duration: 1, ease: 'power2.out' }, i === 0 ? 0 : '>-0.35');
          if (i < cards.length - 1) dt.to(card, { z: 500, opacity: 0, duration: 0.7, ease: 'power2.in' }, '+=0.5');
        });
        return () => deck.classList.remove('anim');
      });
      gsap.from('.projects-head h2', { y: 60, opacity: 0, scrollTrigger: { trigger: '.projects', start: 'top 85%', end: 'top 35%', scrub: true } });

      /* 6. The names slide in from alternating sides. */
      qa('.names li').forEach((li, i) => {
        gsap.from(li, {
          xPercent: i % 2 ? 18 : -18,
          opacity: 0,
          ease: 'none',
          scrollTrigger: { trigger: li, start: 'top 98%', end: 'top 70%', scrub: true },
        });
      });

      /* 7. The email widens from narrow to full width as the cobalt comes back. */
      gsap.fromTo(
        '.contact-mail',
        { '--wdth': 75, opacity: 0.2 },
        { '--wdth': 125, opacity: 1, ease: 'none', scrollTrigger: { trigger: '.contact', start: 'top 85%', end: 'center 55%', scrub: true } },
      );
    }, root);

    const refresh = () => ScrollTrigger.refresh();
    void document.fonts?.ready.then(refresh);
    window.addEventListener('load', refresh);
    return () => {
      window.removeEventListener('load', refresh);
      ctx.revert();
      root.classList.remove('is-animated');
      root.querySelector('.slides')?.classList.remove('anim');
    };
  }, [rootRef]);
}
