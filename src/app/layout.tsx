import type { Metadata, Viewport } from 'next';
import type { ReactNode } from 'react';
import '@fontsource/lilita-one';
import '@fontsource-variable/baloo-2';
import './globals.css';

export const metadata: Metadata = {
  title: 'Farmstead Valley',
  description: 'Grow crops, look after animals, bake, and fill truck orders on your own island farm.',
  authors: [{ name: 'AWD Labs' }], creator: 'AWD Labs', publisher: 'AWD Labs',
  manifest: '/manifest.webmanifest',
  icons: { icon: '/icon-192.png', apple: '/icon-192.png' },
  appleWebApp: { capable: true, title: 'Farmstead Valley', statusBarStyle: 'black-translucent' },
};
export const viewport: Viewport = { width: 'device-width', initialScale: 1, viewportFit: 'cover', themeColor: '#00c49a' };

export default function Layout({ children }: { children: ReactNode }) {
  return <html lang="en-GB"><body>{children}</body></html>;
}
