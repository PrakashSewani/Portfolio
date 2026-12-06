import { useEffect, useState, type ReactNode } from 'react';
import { prefersReducedMotion } from '../../lib/router';

/** [group, line] of an illustrative config: each group lights up with the panel rows it produces. */
const CODE: Array<[number, ReactNode]> = [
  [0, '{'],
  [0, <>{'  '}<K>"type"</K>: <S>"$device"</S>,</>],
  [1, <>{'  '}<K>"sections"</K>: [{'{'}</>],
  [1, <>{'    '}<K>"label"</K>: <S>"Setpoints"</S>,</>],
  [1, <>{'    '}<K>"fields"</K>: [</>],
  [1, <>{'      '}{'{'} <K>"key"</K>: <S>"target"</S>,</>],
  [1, <>{'        '}<K>"kind"</K>: <S>"number"</S> {'}'},</>],
  [2, <>{'      '}{'{'} <K>"key"</K>: <S>"mode"</S>,</>],
  [2, <>{'        '}<K>"kind"</K>: <S>"select"</S> {'}'},</>],
  [3, <>{'      '}{'{'} <K>"key"</K>: <S>"enabled"</S>,</>],
  [3, <>{'        '}<K>"kind"</K>: <S>"toggle"</S> {'}'}</>],
  [3, '    ]'],
  [4, <>{'  '}{'}'}, {'{'}</>],
  [4, <>{'    '}<K>"label"</K>: <S>"Live readings"</S>,</>],
  [4, <>{'    '}<K>"subscribe"</K>: <S>true</S></>],
  [4, <>{'  '}{'}'}]</>],
  [4, '}'],
];

function K({ children }: { children: ReactNode }) {
  return <span className="k">{children}</span>;
}
function S({ children }: { children: ReactNode }) {
  return <span className="s">{children}</span>;
}

function useLiveReading() {
  const [value, setValue] = useState(21.48);
  useEffect(() => {
    const id = window.setInterval(() => setValue(21.5 + (Math.random() - 0.5) * 0.14), prefersReducedMotion() ? 3000 : 700);
    return () => window.clearInterval(id);
  }, []);
  return value.toFixed(2);
}

/** The day job: one config model drives the property panel for every device type. */
export default function Platform() {
  const live = useLiveReading();
  return (
    <section className="platform chapter-cobalt wipe" id="work" aria-labelledby="platform-title">
      <div className="platform-inner">
        <div className="platform-copy">
          <h2 id="platform-title">
            One config.
            <br />
            Every device.
          </h2>
          <ol className="steps">
            <li>Describe the device once, in config.</li>
            <li>The panel builds itself and goes live.</li>
            <li>The same panel serves eight device types.</li>
          </ol>
          <p>
            I designed a config-driven property panel, shipped as a micro-frontend, for <strong>eight device types</strong>. It reads one
            device-agnostic GraphQL model, so a new device is a new config, not new UI code. Live values stream in over GraphQL
            subscriptions in under a second.
          </p>
          <p className="platform-result">
            <span>About 90%</span> less time to add a new device type.
          </p>
        </div>
        <div className="stage">
          <div className="win-bar" aria-hidden="true">
            <i />
            <i />
            <i />
            <span className="win-tab">device.config.json</span>
            <svg className="win-arrow" viewBox="0 0 16 16">
              <path d="M3 8h9M8.5 4.5 12 8l-3.5 3.5" />
            </svg>
            <span className="win-tab">Property panel</span>
          </div>
          <div className="win-body">
            <figure className="code" aria-label="Illustrative config shape">
              <pre>
                {CODE.map(([g, line], i) => (
                  <span className="cl" data-g={g} key={i}>
                    {line}
                  </span>
                ))}
              </pre>
              <figcaption>Illustration, not the real schema</figcaption>
            </figure>
            <div className="ui">
              <div className="panel">
                <div className="prow p-head" data-g="1">
                  <span>Setpoints</span>
                  <small>from config</small>
                </div>
                <div className="prow" data-g="1">
                  <span>Target</span>
                  <span className="field">
                    21.5 <em>°C</em>
                  </span>
                </div>
                <div className="prow" data-g="2">
                  <span>Mode</span>
                  <span className="field sel">Auto</span>
                </div>
                <div className="prow" data-g="3">
                  <span>Enabled</span>
                  <span className="toggle" role="img" aria-label="On" />
                </div>
                <div className="prow p-head" data-g="4">
                  <span>Live readings</span>
                  <span className="live">
                    <i />
                    Live
                  </span>
                </div>
                <div className="prow" data-g="4">
                  <span>Current</span>
                  <span className="field">
                    {live} <em>°C</em>
                  </span>
                </div>
              </div>
            </div>
            <div className="tiles" role="img" aria-label="The same panel serving eight device types">
              {Array.from({ length: 8 }, (_, k) => (
                <div className="tile-d" key={k}>
                  <i />
                  <i />
                  <i />
                  <i />
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
