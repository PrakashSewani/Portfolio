import { profile } from '../../data/profile';

/** The name, what I do, and how to reach me: everything a visitor needs before the first scroll. */
export default function Hero() {
  const [first, ...rest] = profile.name.split(' ');
  return (
    <section className="hero" id="top" aria-labelledby="hero-name">
      <div className="hero-glow" aria-hidden="true" />
      <div className="hero-inner">
        <h1 className="hero-name" id="hero-name">
          <span className="line">
            <span className="silver">{first}</span>
          </span>{' '}
          <span className="line">
            <span className="silver">{rest.join(' ')}</span>
          </span>
        </h1>
        <div className="hero-fade">
          <p className="hero-sub">{profile.role}. I build real-time interfaces and tools for developers.</p>
          <p className="hero-meta">
            <span className="hero-open">
              <i aria-hidden="true" />
              {profile.availability}
            </span>
            <a href={`mailto:${profile.email}`}>{profile.email}</a>
            <span>{profile.city}, near Mumbai</span>
          </p>
        </div>
      </div>
      <div className="scroll-cue" aria-hidden="true" />
    </section>
  );
}
