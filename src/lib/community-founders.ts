import founders from '../data/community-founders.json';

export interface CommunityFounder {
  name: string;
  photo: string;
  alt: string;
  instagram: string;
}

const byId = founders as Record<string, CommunityFounder>;

export function communityFounder(id: string): CommunityFounder | null {
  return byId[id] ?? null;
}
