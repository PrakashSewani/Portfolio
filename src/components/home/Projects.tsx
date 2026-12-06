import { bySlug } from '../../data/projects';
import ProjectText from './ProjectText';
import { REEL } from './reel-data';

/** The four projects shown first, coming toward you out of the dark one at a time. */
export default function Projects() {
  return (
    <section className="projects chapter-night wipe" id="projects" aria-labelledby="projects-title">
      <header className="projects-head">
        <h2 id="projects-title">After hours, I build tools.</h2>
        <p>Four I'd show first, with what I owned and the calls I made while building each.</p>
      </header>
      <div className="deck">
        <div className="deck-ghosts" aria-hidden="true">
          {REEL.map(({ slug }) => (
            <span className="deck-ghost" key={slug}>
              {bySlug.get(slug)?.title}
            </span>
          ))}
        </div>
        <p className="deck-count" aria-hidden="true">
          <b>1</b> of {REEL.length}
        </p>
        {REEL.map(({ slug, lede, pick, stack, Visual }, i) => (
          <article className="deck-card" key={slug} style={{ ['--i' as string]: i }}>
            <ProjectText slug={slug} lede={lede} pick={pick} stack={stack} />
            <div className="vis">
              <Visual />
            </div>
          </article>
        ))}
      </div>
    </section>
  );
}
