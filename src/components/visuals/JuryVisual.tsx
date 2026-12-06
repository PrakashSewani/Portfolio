import { useRef } from 'react';
import { gsap } from 'gsap';
import { useLoop } from '../../lib/loop';
import WinBar from './WinBar';

/** An illustrative diff; `+` added, `-` removed, ` ` context. */
const DIFF: Array<[' ' | '+' | '-', string]> = [
  [' ', 'export async function onPullRequest(event) {'],
  ['-', '  const diff = await fetchDiff(event)'],
  ['+', '  const diff = await fetchDiff(event, { retry: 2 })'],
  ['+', '  const run = env.REVIEWS.get(runId(event))'],
  [' ', '  return run.start(diff)'],
  [' ', '}'],
];
/** Three of the configured reviewers, each with its own instructions and model. */
const REVIEWERS: Array<[string, string]> = [
  ['security', 'model A'],
  ['correctness', 'model B'],
  ['style', 'model C'],
];

/** A webhook starts the run, three reviewers work in parallel, one review lands on the PR. */
function build(root: HTMLDivElement) {
  const rows = Array.from(root.querySelectorAll<HTMLElement>('.jf-rev li'));
  const bars = rows.map((r) => r.querySelector('.bar i') as HTMLElement);
  const notes = rows.map((r) => r.querySelector('small') as HTMLElement);
  const comment = root.querySelector('.jf-comment') as HTMLElement;
  const hook = root.querySelector('.jf-hook') as HTMLElement;
  const state = root.querySelector('.jf-state') as HTMLElement;

  const tl = gsap.timeline({ repeat: -1, paused: true });
  const wait = (s: number) => tl.to({}, { duration: s });
  tl.call(() => {
    rows.forEach((r, k) => {
      r.classList.remove('done', 'busy');
      notes[k].textContent = 'queued';
    });
    hook.classList.remove('on');
    state.textContent = 'Waiting for a pull request';
    state.className = 'jf-state';
  });
  tl.set(bars, { scaleX: 0 }).set(comment, { opacity: 0, height: 0, marginTop: 0 });
  wait(0.6);
  tl.call(() => {
    hook.classList.add('on');
    state.textContent = 'Durable Object coordinating the run';
    rows.forEach((r, k) => {
      r.classList.add('busy');
      notes[k].textContent = 'reviewing';
    });
  });
  const t0 = tl.duration() + 0.2;
  const took = [1.6, 2.1, 1.2];
  took.forEach((d, k) => {
    tl.to(bars[k], { scaleX: 1, duration: d, ease: 'power1.inOut' }, t0 + k * 0.1);
    tl.call(
      () => {
        rows[k].classList.replace('busy', 'done');
        notes[k].textContent = 'done';
      },
      undefined,
      t0 + k * 0.1 + d,
    );
  });
  tl.to(comment, { opacity: 1, height: 'auto', marginTop: 6, duration: 0.4, ease: 'power2.out' }, '>0.2');
  tl.call(() => {
    state.textContent = 'Posted 1 consolidated review';
    state.className = 'jf-state ok';
  });
  wait(2.6);
  return tl;
}

export default function JuryVisual() {
  const ref = useRef<HTMLDivElement>(null);
  useLoop(ref, build);
  return (
    <div ref={ref} className="app jf" aria-hidden="true">
      <WinBar tabs={['Pull request', 'Files changed']} right="GitHub" />
      <div className="app-body app-split">
        <div className="app-pane jf-diff">
          <p className="jf-file">src/webhook.ts</p>
          <pre>
            {DIFF.map(([k, line], i) => (
              <span className={k === '+' ? 'ln add' : k === '-' ? 'ln del' : 'ln'} key={i}>
                <b>{k}</b>
                {line}
                {i === 2 && (
                  <span className="jf-comment">
                    <em>correctness</em> What happens when the retry fails too?
                  </span>
                )}
              </span>
            ))}
          </pre>
        </div>
        <div className="app-pane app-side">
          <p className="jf-hook on">
            <i className="dot" />
            Started by GitHub webhook
          </p>
          <h4>Reviewers</h4>
          <ul className="jf-rev app-rows">
            {REVIEWERS.map(([name, model]) => (
              <li className="done" key={name}>
                <span className="tick" />
                <span className="jf-name">
                  {name}
                  <em>{model}</em>
                </span>
                <small>done</small>
                <span className="bar">
                  <i />
                </span>
              </li>
            ))}
          </ul>
          <p className="jf-keys">Keys encrypted with AES-256-GCM</p>
        </div>
      </div>
      <div className="app-status">
        <span className="jf-state ok">Posted 1 consolidated review</span>
        <span>Your Cloudflare account</span>
      </div>
    </div>
  );
}
