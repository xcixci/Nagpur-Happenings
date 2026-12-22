import type { APIRoute } from 'astro';
import { city } from '../lib/city';

export const GET: APIRoute = () => {
  const icon = (name: string, size: 192 | 512, purpose: 'any' | 'maskable') => ({
    src: `/icons/${name}`,
    sizes: `${size}x${size}`,
    type: 'image/png',
    purpose,
  });
  const body = {
    id: '/',
    name: `${city.name} Happenings`,
    short_name: `${city.name} Happenings`,
    description: `Events in ${city.name}.`,
    start_url: '/?source=app',
    scope: '/',
    display: 'standalone',
    background_color: '#F9EDD2',
    theme_color: '#0E451C',
    icons: [
      icon('icon-192.png', 192, 'any'),
      icon('icon-512.png', 512, 'any'),
      icon('icon-maskable-192.png', 192, 'maskable'),
      icon('icon-maskable-512.png', 512, 'maskable'),
    ],
  };
  return new Response(`${JSON.stringify(body)}\n`, {
    headers: { 'Content-Type': 'application/manifest+json; charset=utf-8' },
  });
};
