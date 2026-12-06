const STATS = [
  { to: 90, from: 0, text: 'faster integration of a new device type.' },
  { to: 85, from: 10, text: 'test coverage, up from 10%, with Jest and React Testing Library.' },
  { to: 86, from: 0, text: 'lower DQI in three months, from 675 down to 91.' },
];

/** The outcomes from the current role. The numbers count up on scroll; the markup holds the final values. */
export default function Impact() {
  return (
    <section className="impact" id="impact" aria-labelledby="impact-title">
      <div className="impact-inner">
        <h2 id="impact-title">What changed while I led the team.</h2>
        <div className="stats">
          {STATS.map((s) => (
            <div className="stat" key={s.text}>
              <p className="num">
                <span data-count={s.to} data-from={s.from}>
                  {s.to}
                </span>
                %
              </p>
              <p>{s.text}</p>
            </div>
          ))}
        </div>
        <p className="impact-foot">
          I lead a team of four. The platform runs as 8+ production micro-frontends that talk over events, with GraphQL subscriptions
          over WebSockets keeping every screen current.
        </p>
      </div>
    </section>
  );
}
