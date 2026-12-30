export const DEFAULT_BRANDING = {
  houseName: 'The Aerie',
  dailyTitle: 'The Daily Aerie',
  coinName: 'Aerie Koin',
  postName: 'Swan Post',
  postBird: 'swan',
} as const;

/**
 * Messenger animals shared by the server and client.
 * PostBird remains the compatibility type name.
 */
export const MESSENGER_ANIMALS = {
  swan:     { label: 'Swan',     article: 'A' },
  owl:      { label: 'Owl',      article: 'An' },
  eagle:    { label: 'Eagle',    article: 'An' },
  raven:    { label: 'Raven',    article: 'A' },
  dove:     { label: 'Dove',     article: 'A' },
  fox:      { label: 'Fox',      article: 'A' },
  rabbit:   { label: 'Rabbit',   article: 'A' },
  dragon:   { label: 'Dragon',   article: 'A' },
  frog:     { label: 'Frog',     article: 'A' },
  axolotl:  { label: 'Axolotl',  article: 'An' },
} as const;

export type PostBird = keyof typeof MESSENGER_ANIMALS;

export const MESSENGER_CHOICES =
  Object.keys(MESSENGER_ANIMALS) as PostBird[];

export function isPostBird(value: unknown): value is PostBird {
  return typeof value === 'string' &&
    Object.prototype.hasOwnProperty.call(
      MESSENGER_ANIMALS, value
    );
}

export function messengerLabel(animal: PostBird): string {
  return MESSENGER_ANIMALS[animal].label;
}

export function messengerWords(animal: PostBird): string {
  const entry = MESSENGER_ANIMALS[animal];
  return `${entry.article} ${entry.label.toLowerCase()}`;
}


export type HouseBranding = {
  houseName: string;
  dailyTitle: string;
  coinName: string;
  postName: string;
  postBird: PostBird;
};
