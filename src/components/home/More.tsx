import { STATUS_LABEL, projects } from '../../data/projects';
import { REEL_SLUGS } from './reel-data';

/** Everything else, as a list you can scan: name, stack and status. */
export default function More() {
  const rest = projects.filter((p) => !REEL_SLUGS.includes(p.slug));
  return (
    <section className="more" id="more" aria-labelledby="more-title">
      <header className="more-head">
        <h2 id="more-title">{rest.length} more projects.</h2>
        <p>Terminal tools, browser extensions, macOS apps and a few experiments I archived on purpose.</p>
      </header>
      <ul className="rows">
        {rest.map((p) => (
          <li key={p.slug}>
            <a href={`/projects/${p.slug}`} data-link>
              <b>{p.title}</b>
              <span className="rows-stack">{p.stack.slice(0, 3).join(', ')}</span>
              <span className={`pill ${p.status}`}>{STATUS_LABEL[p.status]}</span>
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
