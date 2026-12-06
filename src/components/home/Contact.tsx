import { profile } from '../../data/profile';

/** The ending, back in cobalt: the email widening to fill the screen. */
export default function Contact() {
  return (
    <section className="contact chapter-cobalt wipe" id="contact" aria-labelledby="contact-title">
      <p className="contact-strip" aria-hidden="true">
        {Array.from({ length: 6 }, (_, i) => (
          <span key={i}>{profile.availability}</span>
        ))}
      </p>
      <div className="contact-in">
        <h2 className="contact-lead" id="contact-title">
          {profile.availability}. The fastest way to reach me is email.
        </h2>
        <a className="contact-mail" href={`mailto:${profile.email}`}>
          {profile.email}
        </a>
        <ul className="contact-links">
          <li>
            <a href={profile.github} target="_blank" rel="noreferrer">
              GitHub
            </a>
          </li>
          <li>
            <a href={profile.linkedin} target="_blank" rel="noreferrer">
              LinkedIn
            </a>
          </li>
          <li>
            <a href={profile.resume} target="_blank" rel="noreferrer">
              Resume
            </a>
          </li>
        </ul>
        <p className="contact-foot">
          {profile.role} at {profile.company} since {profile.since}. {profile.city}, near Mumbai.
        </p>
      </div>
    </section>
  );
}
