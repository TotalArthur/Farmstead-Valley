import type { Metadata } from 'next';
import { LEGAL } from '@/ui/Legal';

/** The same words as the panel in the game. App stores and Google ask for a public address like this one. */
export const metadata: Metadata = { title: 'Privacy Policy | Farmstead Valley' };
export default function PrivacyPage() {
  return <main className="page"><article className="legal"><h1>{LEGAL.privacy.title}</h1>{LEGAL.privacy.body}<p><a href="/">Back to the farm</a></p></article></main>;
}
