import { useRef } from 'react';
import Contact from '../components/home/Contact';
import Hero from '../components/home/Hero';
import Impact from '../components/home/Impact';
import More from '../components/home/More';
import Platform from '../components/home/Platform';
import Reel from '../components/home/Reel';
import Statement from '../components/home/Statement';
import { useHomeScroll } from '../lib/scroll';
import { SITE_TITLE, useDocumentMeta } from '../lib/meta';

const DESCRIPTION =
  'Prakash Sewani is a senior software engineer near Mumbai who builds real-time interfaces for industrial software, and tools for developers.';

export default function Home() {
  useDocumentMeta({ title: SITE_TITLE, description: DESCRIPTION });
  const root = useRef<HTMLDivElement>(null);
  useHomeScroll(root);
  return (
    <div className="home" ref={root}>
      <Hero />
      <Statement />
      <Platform />
      <Impact />
      <Reel />
      <More />
      <Contact />
    </div>
  );
}
