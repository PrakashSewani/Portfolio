import { useLayoutEffect, useRef, type ReactNode } from 'react';
import { gsap } from 'gsap';
import { useLoop } from '../../lib/loop';

/** Tailwind v3 output for the classes in the snippet; `|` separates declarations. */
const CSS: Record<string, string> = {
  flex: 'display: flex;',
  'items-center': 'align-items: center;',
  'gap-4': 'gap: 1rem; /* 16px */',
  'p-6': 'padding: 1.5rem; /* 24px */',
  'rounded-xl': 'border-radius: 0.75rem; /* 12px */',
  'text-lg': 'font-size: 1.125rem; /* 18px */|line-height: 1.75rem; /* 28px */',
  'font-semibold': 'font-weight: 600;',
};
const TOUR = ['flex', 'gap-4', 'p-6', 'text-lg', 'rounded-xl'];
const FIRST = 'gap-4';

const esc = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
function cardHTML(name: string) {
  const body = CSS[name]
    .split('|')
    .map((line) => `  ${esc(line).replace(/\/\*.*\*\//, (m) => `<span class="c">${m}</span>`)}`)
    .join('\n');
  return `<span class="hd">Class-Spy</span><span class="s">.${esc(name)}</span> {\n${body}\n}`;
}

function place(card: HTMLElement, tok: HTMLElement) {
  card.innerHTML = cardHTML(tok.dataset.n ?? '');
  card.style.left = `${Math.max(0, tok.offsetLeft - 10)}px`;
  card.style.top = `${tok.offsetTop + tok.offsetHeight + 6}px`;
}

/** The cursor hovers one utility after another, and the card shows the CSS each one produces. */
function build(box: HTMLDivElement) {
  const cur = box.querySelector('.cursor') as SVGSVGElement;
  const card = box.querySelector('.hcard') as HTMLElement;
  const toks = TOUR.map((n) => box.querySelector(`.tok[data-n="${n}"]`) as HTMLElement);
  box.querySelectorAll('.tok').forEach((t) => t.classList.remove('on'));
  gsap.set(card, { opacity: 0 });
  gsap.set(cur, { opacity: 0, x: toks[0].offsetLeft + 60, y: toks[0].offsetTop + 90 });
  const tl = gsap.timeline({ repeat: -1, paused: true });
  tl.to(cur, { opacity: 1, duration: 0.3 });
  for (const t of toks) {
    tl.to(cur, { x: () => t.offsetLeft + t.offsetWidth * 0.45, y: () => t.offsetTop + t.offsetHeight * 0.55, duration: 0.75, ease: 'power2.inOut' })
      .call(() => {
        place(card, t);
        t.classList.add('on');
      })
      .fromTo(card, { opacity: 0, y: 6 }, { opacity: 1, y: 0, duration: 0.22 }, '+=0.12')
      .to({}, { duration: 1.3 })
      .to(card, { opacity: 0, duration: 0.18 })
      .call(() => t.classList.remove('on'));
  }
  tl.to(cur, { opacity: 0, duration: 0.3 });
  return tl;
}

const T = ({ n }: { n: string }) => (
  <span className={n === FIRST ? 'tok on' : 'tok'} data-n={n}>
    {n}
  </span>
);
const P = ({ children }: { children: ReactNode }) => <span className="t">{children}</span>;
const K = ({ children }: { children: ReactNode }) => <span className="a">{children}</span>;
const S = ({ children }: { children: ReactNode }) => <span className="s">{children}</span>;

export default function SpyVisual() {
  const ref = useRef<HTMLDivElement>(null);
  // The finished frame: the card under gap-4, measured once the fonts have settled.
  useLayoutEffect(() => {
    const box = ref.current;
    if (!box) return;
    const show = () => place(box.querySelector('.hcard') as HTMLElement, box.querySelector(`.tok[data-n="${FIRST}"]`) as HTMLElement);
    show();
    void document.fonts?.ready.then(show);
  }, []);
  useLoop(ref, build);

  return (
    <div ref={ref} className="vis-editor" aria-hidden="true">
      <div className="ed-bar">
        <i />
        <i />
        <i />
        <span className="tab on">Card.tsx</span>
        <span className="tab">index.css</span>
      </div>
      <div className="ed-body">
        <div className="ed-gutter">{'1\n2\n3\n4\n5\n6\n7\n8'}</div>
        <div className="ed-code">
          <K>export function</K> Card() {'{'}
          {'\n  '}
          <K>return</K> ({'\n    '}
          <P>&lt;</P>
          <K>div</K> className=
          <S>
            "<T n="flex" /> <T n="items-center" /> <T n="gap-4" /> <T n="p-6" /> <T n="rounded-xl" />"
          </S>
          <P>&gt;</P>
          {'\n      '}
          <P>&lt;</P>
          <K>Avatar</K> <P>/&gt;</P>
          {'\n      '}
          <P>&lt;</P>
          <K>h3</K> className=
          <S>
            "<T n="text-lg" /> <T n="font-semibold" />"
          </S>
          <P>&gt;</P>Prakash<P>&lt;/</P>
          <K>h3</K>
          <P>&gt;</P>
          {'\n    '}
          <P>&lt;/</P>
          <K>div</K>
          <P>&gt;</P>
          {'\n  );\n}'}
          <svg className="cursor" viewBox="0 0 18 18">
            <path d="M2 1 L2 15 L6 11 L9 17 L11 16 L8 10 L14 10 Z" fill="#fff" stroke="#000" strokeWidth="1" />
          </svg>
          <div className="hcard" />
        </div>
      </div>
      <div className="ed-status">
        <span>Class-Spy</span>
        <span>TypeScript React</span>
      </div>
    </div>
  );
}
