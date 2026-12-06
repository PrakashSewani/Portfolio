import { useRef } from 'react';
import { gsap } from 'gsap';
import { useLoop } from '../../lib/loop';
import WinBar from './WinBar';

const STEPS: Array<[string, string]> = [
  ['API key', 'NexusRelay key'],
  ['Organization policy', 'budget, models'],
  ['Rate limit', 'Redis'],
  ['Record attempt', 'PostgreSQL'],
  ['Route', 'eligible provider'],
];
const PROVIDERS = ['OpenAI', 'Anthropic', 'Ollama'];
/** Illustrative gateway aliases and the provider each one resolves to. */
const REQUESTS: Array<[string, number]> = [
  ['chat', 1],
  ['fast', 0],
  ['local', 2],
];

/** Requests pass the gateway's checks and route to a provider; then Redis drops and it fails closed. */
function build(root: HTMLDivElement) {
  const steps = Array.from(root.querySelectorAll<HTMLElement>('.nx-steps li'));
  const provs = Array.from(root.querySelectorAll<HTMLElement>('.nx-prov li'));
  const alias = root.querySelector('.nx-alias') as HTMLElement;
  const code = root.querySelector('.nx-code') as HTMLElement;
  const resp = root.querySelector('.nx-resp') as HTMLElement;
  const respRow = root.querySelector('.nx-response') as HTMLElement;
  const redis = root.querySelector('.nx-redis') as HTMLElement;
  const redisNote = root.querySelector('.nx-redis small') as HTMLElement;
  const state = root.querySelector('.nx-state') as HTMLElement;

  const tl = gsap.timeline({ repeat: -1, paused: true });
  const wait = (s: number) => tl.to({}, { duration: s });
  const reset = () => {
    steps.forEach((li) => li.classList.remove('done', 'fail', 'off'));
    provs.forEach((li) => li.classList.remove('on'));
    respRow.classList.remove('ok', 'bad');
    code.textContent = '';
    resp.textContent = 'waiting';
  };

  for (const [name, p] of REQUESTS) {
    tl.call(() => {
      reset();
      alias.textContent = name;
      state.textContent = 'Routing';
      state.className = 'nx-state ok';
    });
    tl.fromTo(alias, { opacity: 0 }, { opacity: 1, duration: 0.25 });
    steps.forEach((li) => {
      wait(0.22);
      tl.call(() => li.classList.add('done'));
    });
    wait(0.2);
    tl.call(() => {
      provs[p].classList.add('on');
      respRow.classList.add('ok');
      code.textContent = '200';
      resp.textContent = `via ${PROVIDERS[p]}`;
    });
    wait(1.3);
  }

  tl.call(() => {
    reset();
    alias.textContent = 'chat';
    redis.classList.add('down');
    redisNote.textContent = 'unreachable';
    state.textContent = 'Failing closed';
    state.className = 'nx-state bad';
  });
  wait(0.6);
  tl.call(() => steps[0].classList.add('done'));
  wait(0.22);
  tl.call(() => steps[1].classList.add('done'));
  wait(0.3);
  tl.call(() => {
    steps[2].classList.add('fail');
    steps.slice(3).forEach((li) => li.classList.add('off'));
    respRow.classList.add('bad');
    code.textContent = '503';
    resp.textContent = 'refused, nothing sent';
  });
  wait(2.4);
  tl.call(() => {
    redis.classList.remove('down');
    redisNote.textContent = 'disposable';
  });
  wait(0.4);
  return tl;
}

export default function NexusVisual() {
  const ref = useRef<HTMLDivElement>(null);
  useLoop(ref, build);
  return (
    <div ref={ref} className="app nx" aria-hidden="true">
      <WinBar tabs={['Gateway console']} right="self-hosted" />
      <div className="app-body app-split">
        <div className="app-pane">
          <p className="nx-req">
            <b>POST</b> /v1/chat/completions
          </p>
          <p className="nx-sub">
            model: "<span className="nx-alias">chat</span>"
          </p>
          <ol className="nx-steps">
            {STEPS.map(([label, note]) => (
              <li className="done" key={label}>
                <span className="tick" />
                {label}
                <small>{note}</small>
              </li>
            ))}
          </ol>
          <p className="nx-response ok">
            <b className="nx-code">200</b> <span className="nx-resp">via Anthropic</span>
          </p>
        </div>
        <div className="app-pane app-side">
          <h4>Providers</h4>
          <ul className="nx-prov app-rows">
            {PROVIDERS.map((p, k) => (
              <li className={k === 1 ? 'on' : undefined} key={p}>
                <i className="dot" />
                {p}
                <span className="bar" />
              </li>
            ))}
          </ul>
          <h4>State</h4>
          <ul className="app-rows">
            <li>
              <i className="dot" />
              PostgreSQL
              <small>durable</small>
            </li>
            <li className="nx-redis">
              <i className="dot" />
              Redis
              <small>disposable</small>
            </li>
          </ul>
        </div>
      </div>
      <div className="app-status">
        <span className="nx-state ok">Routing</span>
        <span>OpenAI-compatible API</span>
      </div>
    </div>
  );
}
