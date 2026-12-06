import { profile } from '../../data/profile';

/** The name, as wide as the screen. Scrolling squeezes it narrow and pulls the two words apart. */
export default function Hero() {
  const [first, ...rest] = profile.name.split(' ');
  return (
    <section className="hero chapter-night" id="top" aria-labelledby="hero-name">
      <h1 className="hero-name" id="hero-name">
        <span className="hn hn-1">{first}</span> <span className="hn hn-2">{rest.join(' ')}</span>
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
