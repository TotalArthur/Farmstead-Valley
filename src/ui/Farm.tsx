'use client';
import { VERSION } from '@/client/ui';
import dynamic from 'next/dynamic';
import { useEffect } from 'react';

const Game = dynamic(() => import('./Game'), { ssr: false });

export default function Farm() {
  useEffect(() => {
    if (process.env.NODE_ENV === 'production' && 'serviceWorker' in navigator) navigator.serviceWorker.register(`/sw.js?v=${VERSION}`).catch(() => { /* still playable without it */ });
  }, []);
  return <Game />;
}
