const ROWS = [
  ['Real-time interfaces', 'Industrial devices', 'Micro-frontends'],
  ['Tools for developers', 'VS Code extensions', 'Self-hosted AI tools'],
];
const TEXT = 'I build the real-time interfaces engineers use to configure industrial devices. After hours, I build tools for developers.';

/** Two rows of big words sliding past in opposite directions, then the sentence they come from. */
export default function Statement() {
  return (
    <section className="statement chapter-night" aria-label="About">
      <div className="marquee" aria-hidden="true">
        {ROWS.map((row, r) => (
          <p className={`mq mq-${r}`} key={r}>
            {[...row, ...row].map((phrase, i) => (
              <span key={i}>{phrase}</span>
            ))}
          </p>
        ))}
      </div>
      <p className="statement-text">{TEXT}</p>
    </section>
  );
}
