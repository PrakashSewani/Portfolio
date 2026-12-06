import { projects } from '../../data/projects';
import { REEL_SLUGS } from './Reel';

/** Everything not in the reel, flying in from all sides and landing in a grid. */
export default function More() {
  const rest = projects.filter((p) => !REEL_SLUGS.includes(p.slug));
  return (
    <section className="more" id="more" aria-labelledby="more-title">
      <h2 id="more-title">{rest.length} more projects.</h2>
      <p>Terminal tools, browser extensions, macOS apps and a few experiments I archived on purpose.</p>
      <ul className="more-grid">
        {rest.map((p) => (
          <li key={p.slug}>
            <a className="mt" href={`/projects/${p.slug}`} data-link>
              <b>{p.title}</b>
              <span>{p.stack.slice(0, 2).join(', ')}</span>
            </a>
          </li>
        ))}
      </ul>
      <a className="btn" href="/projects" data-link>
        See all {projects.length} projects
      </a>
    </section>
  );
}
