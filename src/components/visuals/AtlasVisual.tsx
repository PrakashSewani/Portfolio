import { useRef } from 'react';
import { gsap } from 'gsap';
import { useLoop } from '../../lib/loop';

const NODES: Array<[number, number]> = [[172, 62], [234, 40], [302, 64], [320, 134], [304, 214], [238, 254], [172, 228], [160, 140]];
const ORBIT: Array<[number, number]> = [0, 1, 2, 3, 4, 5].map((k) => [240 + 52 * Math.cos((k * Math.PI) / 3), 150 + 52 * Math.sin((k * Math.PI) / 3)]);
const EDGES: Array<[number, number, number, number]> = [
  ...NODES.flatMap(([x, y], i): Array<[number, number, number, number]> => {
    const [nx, ny] = NODES[(i + 1) % NODES.length];
    return [[240, 150, x, y], [x, y, nx, ny]];
  }),
  [172, 62, 304, 214],
  [302, 64, 172, 228],
];
const TREE = [0, 1, 1, 2, 2, 1, 2, 2, 1, 0, 1, 1];
const TREE_W = [52, 44, 60, 36, 48, 40, 56, 30, 50, 46, 38, 54];
const FINDINGS: Array<[string, number, number]> = [
  ['#ff453a', 78, 50], ['#ff9f0a', 64, 40], ['#2997ff', 72, 56], ['#ff9f0a', 58, 34], ['#2997ff', 80, 46], ['#30d158', 66, 52],
];
const STEPS = ['Clone', 'Parse', 'Index', 'Audit'];

/** Clone, parse and index the repository once, then send six specialists through the graph. */
function build(s: SVGSVGElement) {
  const qa = (sel: string) => Array.from(s.querySelectorAll(sel));
  const rows = qa('.ca-tree g');
  const scan = s.querySelector('.ca-scan');
  const edges = qa('.ca-e');
  const nodes = qa('.ca-n');
  const agents = qa('.ca-a');
  const finds = qa('.ca-finds g');
  const steps = qa('.ca-step');
  const step = (i: number) => () => steps.forEach((t, k) => t.classList.toggle('on', k === i));
  gsap.set(rows, { opacity: 0 });
  gsap.set(scan, { opacity: 0, attr: { y: 53 } });
  gsap.set(edges, { strokeDasharray: 1, strokeDashoffset: 1 });
  gsap.set(nodes, { scale: 0, transformOrigin: '50% 50%' });
  gsap.set(agents, { attr: { cx: 240, cy: 150 }, opacity: 0 });
  gsap.set(finds, { opacity: 0, x: 10 });
  const tl = gsap.timeline({ repeat: -1, paused: true, defaults: { ease: 'power2.inOut' } });
  tl.call(step(0))
    .to(rows, { opacity: 1, stagger: 0.05, duration: 0.2 })
    .call(step(1))
    .set(scan, { opacity: 1 })
    .to(scan, { attr: { y: 53 + 11 * 19 }, duration: 1.4, ease: 'none' })
    .set(scan, { opacity: 0 })
    .call(step(2))
    .to(nodes, { scale: 1, stagger: 0.07, duration: 0.35, ease: 'back.out(2)' })
    .to(edges, { strokeDashoffset: 0, stagger: 0.03, duration: 0.35 }, '<0.1')
    .call(step(3));
  agents.forEach((a, i) => tl.to(a, { opacity: 1, attr: { cx: ORBIT[i][0], cy: ORBIT[i][1] }, duration: 0.45 }, i ? '<0.05' : '>'));
  for (const round of [0, 1]) {
    tl.addLabel(`r${round}`);
    agents.forEach((a, i) => {
      const n = (i + round * 3) % NODES.length;
      tl.to(a, { attr: { cx: NODES[n][0], cy: NODES[n][1] }, duration: 0.6 }, `r${round}+=${i * 0.06}`)
        .to(nodes[n], { fill: '#2997ff', duration: 0.15 }, '>')
        .to(a, { attr: { cx: ORBIT[i][0], cy: ORBIT[i][1] }, duration: 0.6 }, '>+0.25');
    });
    tl.to(finds.slice(round * 3, round * 3 + 3), { opacity: 1, x: 0, stagger: 0.2, duration: 0.3 }, `r${round}+=0.9`);
  }
  tl.to({}, { duration: 1.6 });
  return tl;
}

export default function AtlasVisual() {
  const ref = useRef<SVGSVGElement>(null);
  useLoop(ref, build);
  return (
    <svg ref={ref} viewBox="0 0 480 330" className="vis-svg ca" aria-hidden="true">
      <g className="node pane"><rect x="12" y="16" width="118" height="298" rx="14" /></g>
      <text className="l ttl" x="24" y="38">Repository</text>
      <rect className="ca-scan" x="18" y="53" width="106" height="14" rx="4" opacity="0" />
      <g className="ca-tree">
        {TREE.map((n, k) => {
          const y = 60 + k * 19;
          const x = 24 + n * 10;
          const folder = (TREE[k + 1] ?? 0) > n;
          return (
            <g key={k}>
              <rect x={x} y={y - 3} width="6" height="6" rx="1.5" className={folder ? 'g' : undefined} />
              <rect x={x + 10} y={y - 2.5} width={Math.min(TREE_W[k], 114 - x)} height="5" rx="2.5" />
            </g>
          );
        })}
      </g>
      <g>
        {EDGES.map(([x1, y1, x2, y2], k) => (
          <line key={k} className="ca-e" pathLength={1} x1={x1} y1={y1} x2={x2} y2={y2} />
        ))}
      </g>
      <g>
        {NODES.map(([cx, cy], k) => (
          <circle key={k} className="ca-n" cx={cx} cy={cy} r="6" />
        ))}
      </g>
      <g className="node hub">
        <circle cx="240" cy="150" r="27" />
        <text className="sm" x="240" y="150">Planner</text>
      </g>
      <g>
        {ORBIT.map(([cx, cy], k) => (
          <circle key={k} className="ca-a" cx={cx.toFixed(1)} cy={cy.toFixed(1)} r="5" />
        ))}
      </g>
      {STEPS.map((label, k) => (
        <text key={label} className={k === 3 ? 'sm ca-step on' : 'sm ca-step'} x={168 + k * 47} y="300">{label}</text>
      ))}
      <g className="node pane"><rect x="350" y="16" width="118" height="298" rx="14" /></g>
      <text className="l ttl" x="362" y="38">Findings</text>
      <circle cx="452" cy="35" r="3.5" className="live-dot" />
      <text className="l sm dim" x="362" y="56">streamed over SSE</text>
      <g className="ca-finds">
        {FINDINGS.map(([colour, a, b], k) => {
          const y = 84 + k * 36;
          return (
            <g key={k}>
              <circle cx="366" cy={y} r="4" fill={colour} />
              <rect x="376" y={y - 7} width={a} height="5" rx="2.5" className="ctx2" />
              <rect x="376" y={y + 3} width={b} height="5" rx="2.5" className="ctx" />
            </g>
          );
        })}
      </g>
    </svg>
  );
}
