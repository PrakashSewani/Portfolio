import { LAYERS } from '../../data/layers';
import { profile } from '../../data/profile';

/** The planes of the mark, drawn as an exploded view: Machine at the bottom, Interface on top. */
function Stack() {
  const top = [...LAYERS].reverse();
  return (
    <figure className="hero-stack" aria-label="The five layers my work spans, from machine to interface">
      {top.map((layer, i) => (
        <div className="plane" key={layer.id} style={{ ['--i' as string]: i }}>
          <svg viewBox="0 0 200 80" aria-hidden="true">
            <path d="M100 4 196 40 100 76 4 40Z" />
          </svg>
          <span className="plane-label">{layer.name}</span>
        </div>
      ))}
    </figure>
  );
}

/** Name, what I build, and how to reach me, beside the layers drawn as an exploded view. */
export default function Hero() {
  const [first, ...rest] = profile.name.split(' ');
  return (
    <section className="hero" id="top" aria-labelledby="hero-name">
      <div className="hero-copy">
        <p className="hero-open">
          <i aria-hidden="true" />
          {profile.availability}
        </p>
        <h1 className="hero-name" id="hero-name">
          <span className="line">
            <span>{first}</span>
          </span>{' '}
          <span className="line">
            <span>{rest.join(' ')}</span>
          </span>
        </h1>
        <p className="hero-sub">{profile.role}. I build the real-time interfaces engineers use to configure industrial devices.</p>
        <p className="hero-meta">
          <a href={`mailto:${profile.email}`}>{profile.email}</a>
          <span>{profile.city}, near Mumbai</span>
        </p>
      </div>
      <Stack />
    </section>
  );
}
