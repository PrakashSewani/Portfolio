import type { ReactNode } from 'react';
import { STATUS_LABEL, bySlug } from '../../data/projects';
import AtlasVisual from '../visuals/AtlasVisual';
import JuryVisual from '../visuals/JuryVisual';
import NexusVisual from '../visuals/NexusVisual';
import SpyVisual from '../visuals/SpyVisual';

/** The four projects shown first, each with the one design decision that makes it worth a look. */
const REEL: Array<{ slug: string; lede: string; why: ReactNode; stack: string; Visual: () => ReactNode }> = [
  {
    slug: 'nexusrelay',
    lede: 'One OpenAI-compatible API in front of several model providers.',
    why: (
      <>
        Keys, budgets and routing in one gateway. <b>It fails closed:</b> if Redis goes down, finite rate limits stop; if PostgreSQL goes
        down, untracked dispatch stops.
      </>
    ),
    stack: 'Go, PostgreSQL, Redis',
    Visual: NexusVisual,
  },
  {
    slug: 'jury-forge',
    lede: 'A self-hosted AI code-review team for GitHub, on your own Cloudflare account.',
    why: (
      <>
        <b>One Worker.</b> A Durable Object coordinates a security, a correctness and a style reviewer, and your keys stay encrypted with
        AES-256-GCM.
      </>
    ),
    stack: 'TypeScript, Astro, Cloudflare Workers',
    Visual: JuryVisual,
  },
  {
    slug: 'codeatlas-ai',
    lede: 'Audits an unfamiliar repository with a planner and six specialist agents.',
    why: (
      <>
        <b>Index once, share everywhere.</b> It clones, parses and indexes the repo into one knowledge graph that every agent reads, and
        streams findings over SSE. Built for the Gemma 4 hackathon on Cerebras.
      </>
    ),
    stack: 'TypeScript, Python, Cerebras',
    Visual: AtlasVisual,
  },
  {
    slug: 'class-spy',
    lede: 'Hover a utility class in VS Code to see the CSS it produces.',
    why: (
      <>
        <b>The hover card is the product.</b> It covers 50+ Tailwind utilities, so there is nothing to open and nothing to configure.
        Published on the VS Code Marketplace.
      </>
    ),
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
            <p>Four I'd show first. Each one taught me something I now use at work.</p>
          </div>
        </div>
        {REEL.map(({ slug, lede, why, stack, Visual }) => {
          const project = bySlug.get(slug);
          if (!project) return null;
          return (
            <article className="hp" key={slug}>
              <div className="ptext">
                <h3>{project.title}</h3>
                <p className="lede">{lede}</p>
                <p className="why">{why}</p>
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
    </section>
  );
}
