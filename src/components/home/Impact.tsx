const STATS = [
  { to: 90, from: 0, label: 'faster', text: 'to integrate a new device type.' },
  { to: 85, from: 10, label: 'test coverage', text: 'up from 10%, with Jest and React Testing Library.' },
  { to: 86, from: 0, label: 'lower DQI', text: 'in three months, from 675 down to 91.' },
];

/** The outcomes from the current role, each as a number and a bar drawn to scale. */
export default function Impact() {
  return (
    <section className="impact" id="impact" aria-labelledby="impact-title">
      <div className="impact-inner">
        <h2 id="impact-title">What changed while I led the team.</h2>
        <ul className="bars">
          {STATS.map((s) => (
            <li key={s.label} style={{ ['--to' as string]: s.to / 100, ['--from' as string]: s.from / 100 }}>
              <p className="num">
                <span data-count={s.to} data-from={s.from}>
                  {s.to}
                </span>
                %<small>{s.label}</small>
              </p>
              <div className="bar" aria-hidden="true">
                <i />
              </div>
              <p className="bar-text">{s.text}</p>
            </li>
          ))}
        </ul>
        <p className="impact-foot">
          I lead a team of four. The platform runs as 8+ production micro-frontends that talk over events, with GraphQL subscriptions
          over WebSockets keeping every screen current.
        </p>
      </div>
    </section>
  );
}
