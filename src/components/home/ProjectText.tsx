import { STATUS_LABEL, bySlug } from '../../data/projects';

/** What a featured project is, what I owned, two decisions from its content file, and the way in. */
export default function ProjectText({ slug, lede, pick, stack }: { slug: string; lede: string; pick: [number, number]; stack: string }) {
  const project = bySlug.get(slug);
  if (!project) return null;
  return (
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
  );
}
