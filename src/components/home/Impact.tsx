const STATS = [
  { to: 90, from: 0, label: 'faster to integrate a new device type.' },
  { to: 85, from: 10, label: 'test coverage, up from 10%, with Jest and React Testing Library.' },
  { to: 86, from: 0, label: 'lower DQI in three months, from 675 down to 91.' },
];

/** The outcomes from the current role, one number per screen. Without motion they sit in a column. */
export default function Impact() {
  return (
    <section className="impact chapter-sun wipe" id="impact" aria-labelledby="impact-title">
      <h2 id="impact-title">What changed while I led the team.</h2>
      <div className="slides">
        {STATS.map((s) => (
          <div className="slide" key={s.label}>
            <p className="num">
              <span className="visually-hidden">{s.to}%</span>
              <span aria-hidden="true">
                <span data-count={s.to} data-from={s.from}>
                  {s.to}
                </span>
                %
              </span>
            </p>
            <p className="slide-label">{s.label}</p>
          </div>
        ))}
      </div>
      <p className="impact-foot">
        I lead a team of four. The platform runs as 8+ production micro-frontends that talk over events, with GraphQL subscriptions over
        WebSockets keeping every screen current.
      </p>
    </section>
  );
}
