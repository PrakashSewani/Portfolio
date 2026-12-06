import type { ReactNode } from 'react';
import { STATUS_LABEL, bySlug } from '../../data/projects';
import AtlasVisual from '../visuals/AtlasVisual';
import JuryVisual from '../visuals/JuryVisual';
import NexusVisual from '../visuals/NexusVisual';
import SpyVisual from '../visuals/SpyVisual';

/**
 * The four projects shown first. The lede and stack are curated here; what I owned and the decisions
 * shown come straight from each project's content file, picked by index.
 */
const REEL: Array<{ slug: string; lede: string; pick: [number, number]; stack: string; Visual: () => ReactNode }> = [
  {
    slug: 'nexusrelay',
    lede: 'One OpenAI-compatible API in front of several model providers.',
    pick: [4, 3],
    stack: 'Go, PostgreSQL, Redis',
    Visual: NexusVisual,
  },
  {
    slug: 'jury-forge',
    lede: 'A self-hosted AI code-review team for GitHub, on your own Cloudflare account.',
    pick: [0, 2],
    stack: 'TypeScript, Astro, Cloudflare Workers',
    Visual: JuryVisual,
  },
  {
    slug: 'codeatlas-ai',
    lede: 'Audits an unfamiliar repository with a planner and six specialist agents.',
    pick: [0, 2],
    stack: 'TypeScript, Python, Cerebras',
    Visual: AtlasVisual,
  },
  {
    slug: 'class-spy',
    lede: 'Hover a utility class in VS Code to see the CSS it produces.',
    pick: [0, 2],
    stack: 'TypeScript, VS Code API',
    Visual: SpyVisual,
  },
];

export const REEL_SLUGS = REEL.map((r) => r.slug);

/** Scrolling down moves this row sideways. Without motion it is a plain column of projects. */
export default function Reel() {
  return (
    <section className="reel" id="projects" aria-labelledby="reel-title">
      <div className="h-track">
        <div className="hp hp-intro">
          <div>
            <h2 className="silver" id="reel-title">
              After hours, I build tools.
            </h2>
            <p>Four I'd show first, with what I owned and the calls I made while building each.</p>
          </div>
        </div>
        {REEL.map(({ slug, lede, pick, stack, Visual }) => {
          const project = bySlug.get(slug);
          if (!project) return null;
          return (
            <article className="hp" key={slug}>
              <div className="ptext">
                <h3>{project.title}</h3>
                <p className="lede">{lede}</p>
                {project.ownership && <p className="own">{project.ownership}</p>}
                {project.decisions && (
                  <ul className="dec" aria-label="Decisions I made">
                    {pick.map((k) => project.decisions?.[k]).filter(Boolean).map((d) => (
                      <li key={d}>{d}</li>
                    ))}
                  </ul>
                )}
                <div className="meta">
                  <span className={`pill ${project.status}`}>{STATUS_LABEL[project.status]}</span>
                  <span>{stack}</span>
                </div>
                <a className="case-link" href={`/projects/${slug}`} data-link>
                  Read how it works
                </a>
              </div>
              <div className={slug === 'class-spy' ? 'vis vis-code' : 'vis'}>
                <Visual />
              </div>
            </article>
          );
        })}
      </div>
      <div className="reel-progress" aria-hidden="true">
        {REEL.map(({ slug }) => (
          <span key={slug}>
            <i />
            <b>{bySlug.get(slug)?.title}</b>
          </span>
        ))}
      </div>
    </section>
  );
}
