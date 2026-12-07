import type { APIRoute } from 'astro';
import { city } from '../../lib/city';
import { feedJson, upcomingEvents } from '../../lib/feed';
import { loadSnapshot } from '../../lib/snapshot';

export const GET: APIRoute = () => {
  return feedJson(upcomingEvents(loadSnapshot(), city.timezone));
};
