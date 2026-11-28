import type { APIRoute } from 'astro';
import { feedJson, publicVenues } from '../../lib/feed';
import { loadSnapshot } from '../../lib/snapshot';

export const GET: APIRoute = () => {
  return feedJson(publicVenues(loadSnapshot()));
};
