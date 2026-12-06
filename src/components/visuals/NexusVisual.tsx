import { useRef } from 'react';
import { gsap } from 'gsap';
import { along, useLoop } from '../../lib/loop';

/** Requests flow App → NexusRelay → provider and back; then Redis drops and the gateway fails closed. */
function build(s: SVGSVGElement) {
  const q = <E extends Element>(sel: string) => s.querySelector(sel) as E;
  const p = q<SVGCircleElement>('.nx-p');
  const r = q<SVGCircleElement>('.nx-r');
  const chk = s.querySelectorAll('.chk');
  const bud = q('.nx-budget');
  const state = q<SVGTextElement>('.nx-state');
  const redis = q('.nx-redis rect');
  const hub = q('.nx-hub rect');
  const refused = q('.nx-refuse');
  const setState = (text: string, bad: boolean) => {
    state.textContent = text;
    state.classList.toggle('ok', !bad);
    state.classList.toggle('bad', bad);
  };
  gsap.set(chk, { fill: '#3a3a3c' });
  gsap.set(bud, { attr: { width: 60 } });
  const tl = gsap.timeline({ repeat: -1, paused: true, defaults: { ease: 'power1.inOut' } });
  tl.call(() => setState('Routing', false));
  let w = 60;
  for (const [i, j] of [[1, 2], [3, 1], [2, 3], [1, 1], [3, 2]]) {
    w += 46;
    tl.set(p, { opacity: 1, scale: 1, fill: '#2997ff' })
      .to(p, { duration: 0.55, motionPath: along(s, `#nra${i}`) })
      .to(chk, { fill: '#2997ff', duration: 0.08, stagger: 0.12 })
      .to(bud, { attr: { width: w }, duration: 0.4 }, '<')
      .to(p, { duration: 0.5, motionPath: along(s, `#nrb${j}`) })
      .set(p, { opacity: 0 })
      .fromTo(q(`.prov${j} rect`), { stroke: '#2997ff', fill: '#0b2a4a' }, { stroke: '#48484a', fill: '#1d1d1f', duration: 0.8 }, '<')
      .set(r, { opacity: 1 }, '<0.15')
      .to(r, { duration: 0.45, motionPath: along(s, `#nrb${j}`, true) }, '<')
      .to(r, { duration: 0.45, motionPath: along(s, `#nra${i}`, true) })
      .set(r, { opacity: 0 })
      .set(chk, { fill: '#3a3a3c' });
  }
  tl.to(redis, { stroke: '#ff453a', fill: '#3a1210', duration: 0.3 })
    .call(() => setState('Failing closed', true))
    .set(p, { opacity: 1, scale: 1, fill: '#2997ff' }, '+=0.3')
    .to(p, { duration: 0.55, motionPath: along(s, '#nra2') })
    .to(chk[0], { fill: '#2997ff', duration: 0.08 })
    .to(chk[1], { fill: '#ff453a', duration: 0.08 }, '+=0.12')
    .to(hub, { stroke: '#ff453a', duration: 0.2 }, '<')
    .to(p, { fill: '#ff453a', scale: 2.2, opacity: 0, duration: 0.45, transformOrigin: '50% 50%' })
    .to(refused, { opacity: 1, duration: 0.2 }, '<')
    .to({}, { duration: 1.6 })
    .to(redis, { stroke: '#48484a', fill: '#1d1d1f', duration: 0.3 })
    .to(hub, { stroke: '#2997ff', duration: 0.3 }, '<')
    .to(refused, { opacity: 0, duration: 0.3 }, '<')
    .set(chk, { fill: '#3a3a3c' })
    .call(() => setState('Routing', false))
    .to({}, { duration: 0.4 });
  return tl;
}

export default function NexusVisual() {
  const ref = useRef<SVGSVGElement>(null);
  useLoop(ref, build);
  return (
    <svg ref={ref} viewBox="0 0 480 330" className="vis-svg nx" aria-hidden="true">
      <defs>
        <path id="nra1" d="M86,87 C132,87 134,165 176,165" />
        <path id="nra2" d="M86,165 L176,165" />
        <path id="nra3" d="M86,243 C132,243 134,165 176,165" />
        <path id="nrb1" d="M304,165 C346,165 338,87 380,87" />
        <path id="nrb2" d="M304,165 L380,165" />
        <path id="nrb3" d="M304,165 C346,165 338,243 380,243" />
      </defs>
      <text className="l sm dim" x="16" y="26">Team budget</text>
      <rect x="96" y="22" width="368" height="8" rx="4" className="track" />
      <rect x="96" y="22" width="190" height="8" rx="4" className="fillb nx-budget" />
      {['#nra1', '#nra2', '#nra3', '#nrb1', '#nrb2', '#nrb3'].map((h) => (
        <use key={h} href={h} className="wire" />
      ))}
      <path className="wire dash" d="M214,252 L207,282" />
      <path className="wire dash" d="M266,252 L274,282" />
      {[['App', 70], ['CLI', 148], ['Agent', 226]].map(([label, y]) => (
        <g className="node" key={label}>
          <rect x="16" y={y} width="70" height="34" rx="10" />
          <text x="51" y={Number(y) + 17}>{label}</text>
        </g>
      ))}
      <g className="node hub nx-hub">
        <rect x="176" y="78" width="128" height="174" rx="20" />
        <text className="ttl" x="240" y="101">NexusRelay</text>
        <line className="edge" x1="190" y1="117" x2="290" y2="117" />
        {[['API key', 139], ['Rate limit', 169], ['Route', 199]].map(([label, y]) => (
          <g key={label}>
            <circle className="chk" cx="197" cy={y} r="4.5" />
            <text className="l" x="209" y={y}>{label}</text>
          </g>
        ))}
        <text className="sm nx-state ok" x="240" y="232">Routing</text>
      </g>
      <g className="node nx-redis">
        <rect x="178" y="282" width="58" height="28" rx="9" />
        <text className="sm" x="207" y="296">Redis</text>
      </g>
      <g className="node">
        <rect x="244" y="282" width="60" height="28" rx="9" />
        <text className="sm" x="274" y="296">Postgres</text>
      </g>
      {[['OpenAI', 70], ['Anthropic', 148], ['Ollama', 226]].map(([label, y], k) => (
        <g className={`node prov${k + 1}`} key={label}>
          <rect x="380" y={y} width="88" height="34" rx="10" />
          <text x="424" y={Number(y) + 17}>{label}</text>
        </g>
      ))}
      <text className="sm bad nx-refuse" x="342" y="150" opacity="0">Refused</text>
      <circle className="pkt nx-p" r="5" cx="0" cy="0" opacity="0" />
      <circle className="pkt w nx-r" r="4" cx="0" cy="0" opacity="0" />
    </svg>
  );
}
