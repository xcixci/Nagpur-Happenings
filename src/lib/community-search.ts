import copy from '../data/community-search.json';
import { city } from './city.ts';

/** Hand-written search title and summary. Facts come only from the community's own listing. */
export interface CommunitySearchCopy {
  title: string;
  summary: string;
}

const byCity = copy as Record<string, Record<string, CommunitySearchCopy>>;

export function communitySearchCopy(id: string): CommunitySearchCopy | null {
  return byCity[city.slug]?.[id] ?? null;
}
