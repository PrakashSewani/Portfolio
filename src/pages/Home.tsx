import { useRef } from 'react';
import Contact from '../components/home/Contact';
import Hero from '../components/home/Hero';
import Impact from '../components/home/Impact';
import More from '../components/home/More';
import Platform from '../components/home/Platform';
import Projects from '../components/home/Projects';
import Statement from '../components/home/Statement';
import { useHomeScroll } from '../lib/scroll';
import { SITE_TITLE, useDocumentMeta } from '../lib/meta';

const DESCRIPTION =
  'Prakash Sewani is a senior software engineer near Mumbai who builds the real-time interfaces engineers use to configure industrial devices, and developer tools after hours. Open to new roles.';

export default function Home() {
  useDocumentMeta({ title: SITE_TITLE, description: DESCRIPTION });
  const root = useRef<HTMLDivElement>(null);
  useHomeScroll(root);
  return (
    <div className="home" ref={root}>
      <div className="backdrop" aria-hidden="true" />
      <Hero />
      <Statement />
      <Platform />
      <Impact />
      <Projects />
      <More />
      <Contact />
    </div>
  );
}
