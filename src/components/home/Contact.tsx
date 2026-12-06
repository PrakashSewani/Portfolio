import { profile } from '../../data/profile';

/** The ending: the email, big enough to read from across the room. */
export default function Contact() {
  return (
    <section className="contact" id="contact" aria-labelledby="contact-title">
      <div className="contact-glow" aria-hidden="true" />
      <div className="contact-in">
        <h2 className="contact-lead" id="contact-title">
          The fastest way to reach me is email.
        </h2>
        <a className="contact-mail silver" href={`mailto:${profile.email}`}>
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
        <p className="contact-foot">{profile.city}, near Mumbai. Computer Science, University of Mumbai.</p>
      </div>
    </section>
  );
}
