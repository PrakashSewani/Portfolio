import type { ReactNode } from 'react';

import AtlasVisual from '../visuals/AtlasVisual';
import JuryVisual from '../visuals/JuryVisual';
import NexusVisual from '../visuals/NexusVisual';
import SpyVisual from '../visuals/SpyVisual';

/**
 * The four projects shown first. The lede and stack are curated here; what I owned and the decisions
 * shown come straight from each project's content file, picked by index.
 */
export const REEL: Array<{ slug: string; lede: string; pick: [number, number]; stack: string; Visual: () => ReactNode }> = [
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
