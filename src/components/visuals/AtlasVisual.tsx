import { useRef } from 'react';
import { gsap } from 'gsap';
import { useLoop } from '../../lib/loop';
import WinBar from './WinBar';

const STAGES = ['Clone', 'Parse', 'Index', 'Audit'];
/** An illustrative repository: [depth, name, isFolder]. */
const TREE: Array<[number, string, boolean]> = [
  [0, 'src', true],
  [1, 'api', true],
  [2, 'routes.ts', false],
  [2, 'auth.ts', false],
  [1, 'core', true],
  [2, 'graph.py', false],
  [2, 'planner.py', false],
  [0, 'tests', true],
  [0, 'README.md', false],
];
const SPECIALISTS = 6;

/** Clone, parse and index once; then the planner fans out six specialists that stream back. */
function build(root: HTMLDivElement) {
  const stages = Array.from(root.querySelectorAll<HTMLElement>('.ca-stages li'));
  const files = Array.from(root.querySelectorAll<HTMLElement>('.ca-tree li'));
  const cards = Array.from(root.querySelectorAll<HTMLElement>('.ca-card'));
  const lines = cards.map((c) => Array.from(c.querySelectorAll<HTMLElement>('.sk')));
  const pills = cards.map((c) => c.querySelector('small') as HTMLElement);
  const planner = root.querySelector('.ca-planner') as HTMLElement;
  const state = root.querySelector('.ca-state') as HTMLElement;

  const tl = gsap.timeline({ repeat: -1, paused: true });
  const wait = (s: number) => tl.to({}, { duration: s });
  const stage = (k: number) =>
    tl.call(() =>
      stages.forEach((s, j) => {
        s.classList.toggle('on', j === k);
        s.classList.toggle('past', j < k);
      }),
    );

  tl.call(() => {
    stages.forEach((s) => s.classList.remove('on', 'past'));
    files.forEach((f) => f.classList.remove('seen'));
    cards.forEach((c, k) => {
      c.classList.remove('busy', 'done');
      pills[k].textContent = 'queued';
    });
    planner.classList.remove('on');
    state.textContent = 'Cloning repository';
  });
  tl.set(lines.flat(), { scaleX: 0 });
  stage(0);
  wait(0.8);
  stage(1);
  tl.call(() => (state.textContent = 'Parsing and indexing into one knowledge graph'));
  files.forEach((f) => {
    tl.call(() => f.classList.add('seen'));
    wait(0.12);
  });
  stage(2);
  wait(0.7);
  stage(3);
  tl.call(() => {
    planner.classList.add('on');
    state.textContent = 'Streaming findings over SSE';
    cards.forEach((c, k) => {
      c.classList.add('busy');
      pills[k].textContent = 'streaming';
    });
  });
  const t0 = tl.duration();
  cards.forEach((c, k) => {
    const at = t0 + 0.2 + k * 0.18;
    tl.to(lines[k], { scaleX: 1, duration: 0.5, stagger: 0.35, ease: 'power2.out' }, at);
    tl.call(
      () => {
        c.classList.replace('busy', 'done');
        pills[k].textContent = 'JSON';
      },
      undefined,
      at + 1.3,
    );
  });
  tl.call(() => {
    stages[3].classList.replace('on', 'past');
    state.textContent = 'Audit complete';
  });
  wait(2.4);
  return tl;
}

export default function AtlasVisual() {
  const ref = useRef<HTMLDivElement>(null);
  useLoop(ref, build);
  return (
    <div ref={ref} className="app ca" aria-hidden="true">
      <WinBar tabs={['Repository audit']} right="CodeAtlas" />
      <ol className="ca-stages">
        {STAGES.map((s) => (
          <li className="past" key={s}>
            {s}
          </li>
        ))}
      </ol>
      <div className="app-body app-split ca-split">
        <div className="app-pane">
          <ul className="ca-tree">
            {TREE.map(([depth, name, folder]) => (
              <li className={folder ? 'seen dir' : 'seen'} style={{ paddingLeft: 8 + depth * 12 }} key={name}>
                {name}
              </li>
            ))}
          </ul>
        </div>
        <div className="app-pane app-side">
          <p className="ca-planner on">
            <i className="dot" />
            Planner dispatched {SPECIALISTS} specialists
          </p>
          <div className="ca-grid">
            {Array.from({ length: SPECIALISTS }, (_, k) => (
              <div className="ca-card done" key={k}>
                <p>
                  Specialist {k + 1}
                  <small>JSON</small>
                </p>
                <i className="sk" />
                <i className="sk" />
              </div>
            ))}
          </div>
        </div>
      </div>
      <div className="app-status">
        <span className="ca-state ok">Audit complete</span>
        <span>Gemma 4 31B on Cerebras</span>
      </div>
    </div>
  );
}
