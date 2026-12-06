import { useRef } from 'react';
import { gsap } from 'gsap';
import { along, useLoop } from '../../lib/loop';

const DIFF: Array<[number, 'add' | 'del' | 'ctx']> = [
  [72, 'ctx'], [88, 'add'], [60, 'add'], [80, 'del'], [94, 'add'], [50, 'ctx'], [84, 'add'], [66, 'del'], [76, 'ctx'],
];
const REVIEWERS = ['Security', 'Correctness', 'Style'];
const COMMENTS: Array<[number, number]> = [[64, 42], [56, 48], [62, 36]];

/** A pull request fans out to three reviewers inside one Worker, and comes back as one review. */
function build(s: SVGSVGElement) {
  const qa = (sel: string) => Array.from(s.querySelectorAll(sel));
  const rows = qa('.jf-diff rect');
  const bars = qa('.jf-bar');
  const oks = qa('.jf-ok');
  const comments = qa('.jf-cm');
  const posted = s.querySelector('.jf-posted');
  const pk = qa('.jf-p');
  const coordinator = s.querySelector('.jf-do rect');
  gsap.set(rows, { opacity: 0, x: -10 });
  gsap.set(bars, { attr: { width: 0 } });
  gsap.set(oks, { opacity: 0 });
  gsap.set(comments, { opacity: 0, x: 10 });
  gsap.set(posted, { opacity: 0 });
  gsap.set(pk, { opacity: 0 });
  const tl = gsap.timeline({ repeat: -1, paused: true, defaults: { ease: 'power1.inOut' } });
  tl.to(rows, { opacity: 1, x: 0, stagger: 0.07, duration: 0.25 })
    .to(coordinator, { fill: '#164a7d', duration: 0.2, yoyo: true, repeat: 1 })
    .set(pk, { opacity: 1 });
  pk.forEach((d, i) => tl.to(d, { duration: 0.6, motionPath: along(s, `#jfa${i + 1}`) }, i ? '<' : '>'));
  tl.set(pk, { opacity: 0 }).addLabel('review');
  [1.6, 2.3, 1.1].forEach((d, i) => {
    tl.to(bars[i], { attr: { width: 110 }, duration: d, ease: 'none' }, 'review').to(oks[i], { opacity: 1, duration: 0.2 }, `review+=${d}`);
  });
  tl.set(pk, { opacity: 1 }, 'review+=2.4');
  pk.forEach((d, i) => tl.to(d, { duration: 0.5, motionPath: along(s, `#jfb${i + 1}`) }, i ? '<' : 'review+=2.4'));
  tl.set(pk, { opacity: 0 })
    .to(comments, { opacity: 1, x: 0, stagger: 0.22, duration: 0.35 })
    .to(posted, { opacity: 1, duration: 0.3 })
    .to({}, { duration: 1.8 });
  return tl;
}

export default function JuryVisual() {
  const ref = useRef<SVGSVGElement>(null);
  useLoop(ref, build);
  return (
    <svg ref={ref} viewBox="0 0 480 330" className="vis-svg jf" aria-hidden="true">
      <defs>
        <path id="jfa1" d="M130,180 C152,180 148,120 170,120" />
        <path id="jfa2" d="M130,180 L170,180" />
        <path id="jfa3" d="M130,180 C152,180 148,240 170,240" />
        <path id="jfb1" d="M330,120 C348,120 344,180 362,180" />
        <path id="jfb2" d="M330,180 L362,180" />
        <path id="jfb3" d="M330,240 C348,240 344,180 362,180" />
      </defs>
      <rect x="150" y="8" width="200" height="314" rx="20" className="frame" />
      <text className="l sm dim" x="164" y="24">Your Cloudflare account</text>
      {['#jfa1', '#jfa2', '#jfa3', '#jfb1', '#jfb2', '#jfb3'].map((h) => (
        <use key={h} href={h} className="wire" />
      ))}
      <g className="node pane"><rect x="12" y="92" width="118" height="176" rx="14" /></g>
      <text className="l ttl" x="24" y="112">Pull request</text>
      <g className="jf-diff">
        {DIFF.map(([w, kind], k) => (
          <rect key={k} x="24" y={128 + k * 15} width={w} height="6" rx="3" className={kind} />
        ))}
      </g>
      <g className="node hub jf-do">
        <rect x="170" y="36" width="160" height="40" rx="12" />
        <text x="250" y="56">Durable Object</text>
      </g>
      {REVIEWERS.map((name, k) => {
        const y = 96 + k * 60;
        return (
          <g className="node" key={name}>
            <rect x="170" y={y} width="160" height="48" rx="12" />
            <text className="l" x="184" y={y + 17}>{name}</text>
            <rect x="184" y={y + 30} width="110" height="4" rx="2" className="track" />
            <rect x="184" y={y + 30} width="110" height="4" rx="2" className="fillb jf-bar" />
            <path className="jf-ok" d={`M306,${y + 22} l4,4 l8,-9`} />
          </g>
        );
      })}
      <g className="node lock">
        <rect x="182" y="282" width="136" height="26" rx="13" />
        <path d="M200,294 v-3 a4,4 0 0 1 8,0 v3 M198,294 h12 v8 h-12 z" className="lockic" />
        <text className="sm" x="258" y="296">AES-256-GCM keys</text>
      </g>
      <g className="node pane"><rect x="362" y="92" width="106" height="176" rx="14" /></g>
      <text className="l ttl" x="374" y="112">Review</text>
      {COMMENTS.map(([a, b], k) => {
        const y = 136 + k * 32;
        return (
          <g className="jf-cm" key={k}>
            <circle cx="380" cy={y} r="4" className="pkt" />
            <rect x="390" y={y - 5} width={a} height="5" rx="2.5" className="ctx2" />
            <rect x="390" y={y + 4} width={b} height="5" rx="2.5" className="ctx" />
          </g>
        );
      })}
      <text className="l sm ok jf-posted" x="374" y="250">Posted to the PR</text>
      {[0, 1, 2].map((k) => (
        <circle key={k} className="pkt jf-p" r="4" cx="0" cy="0" opacity="0" />
      ))}
    </svg>
  );
}
