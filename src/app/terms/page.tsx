import type { Metadata } from 'next';
import { LEGAL } from '@/ui/Legal';

/** The same words as the panel in the game. App stores and Google ask for a public address like this one. */
export const metadata: Metadata = { title: 'Terms of Use | Farmstead Valley' };
export default function TermsPage() {
  return <main className="page"><article className="legal"><h1>{LEGAL.terms.title}</h1>{LEGAL.terms.body}<p><a href="/">Back to the farm</a></p></article></main>;
}
