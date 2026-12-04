export const DEFAULT_BRANDING = {
  houseName: 'The Aerie',
  dailyTitle: 'The Daily Aerie',
  coinName: 'Aerie Koin',
  postName: 'Swan Post',
  postBird: 'swan',
} as const;

export type PostBird = 'swan' | 'owl';

export type HouseBranding = {
  houseName: string;
  dailyTitle: string;
  coinName: string;
  postName: string;
  postBird: PostBird;
};
