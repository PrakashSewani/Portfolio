import { profile } from '../../data/profile';

const letters = (word: string) =>
  [...word].map((c, i) => (
    <span className="hl" key={i}>
      {c}
    </span>
  ));

/**
 * The name, as wide as the screen, set letter by letter so each letter's width can move on its own:
 * they arrive narrow and stretch out, pinch in around the pointer, and squeeze together on scroll.
 */
export default function Hero() {
  const [first, ...rest] = profile.name.split(' ');
  return (
    <section className="hero chapter-night" id="top" aria-labelledby="hero-name">
      <h1 className="hero-name" id="hero-name">
        <span className="visually-hidden">{profile.name}</span>
        <span className="hn hn-1" aria-hidden="true">
          {letters(first)}
        </span>{' '}
        <span className="hn hn-2" aria-hidden="true">
          {letters(rest.join(' '))}
        </span>
      </h1>
      <div className="hero-foot">
        <p className="hero-open">
          <i aria-hidden="true" />
          {profile.availability}
        </p>
        <p className="hero-sub">{profile.role}. I build the real-time interfaces engineers use to configure industrial devices.</p>
        <p className="hero-meta">
          <a href={`mailto:${profile.email}`}>{profile.email}</a>
          <span>{profile.city}, near Mumbai</span>
        </p>
      </div>
    </section>
  );
}
