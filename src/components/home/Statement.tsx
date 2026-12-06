import { profile } from '../../data/profile';

const TEXT = `At ${profile.company.split(' ')[0]} I build the real-time interfaces engineers use to configure industrial devices. After hours I build tools for developers.`;

/** One sentence that lights up word by word as you scroll. Without motion it is simply lit. */
export default function Statement() {
  const words = TEXT.split(' ');
  return (
    <section className="statement" aria-label="About">
      <p className="reveal-text">
        {words.map((word, i) => (
          <span className="w" key={i}>
            {word}
            {i < words.length - 1 ? ' ' : ''}
          </span>
        ))}
      </p>
    </section>
  );
}
