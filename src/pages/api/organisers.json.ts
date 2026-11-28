import type { APIRoute } from 'astro';
import { feedJson, publicOrganisers } from '../../lib/feed';
import { loadSnapshot } from '../../lib/snapshot';

export const GET: APIRoute = () => {
  return feedJson(publicOrganisers(loadSnapshot()));
};
