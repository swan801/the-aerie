import type { PostBird } from '../../branding.ts';
import { Swan } from './Swan.tsx';
import { MessengerAnimal } from './MessengerAnimal.tsx';
import { OwlPortrait, FlyingOwl } from './OwlArtwork.tsx';
import type { Owl } from './api.ts';

type Props = {
  animal: PostBird;
  portrait?: Owl['portrait'];
  className?: string;
  delivery?: boolean;
};

export function MessengerArtwork({
  animal,
  portrait = 1,
  className,
  delivery = false,
}: Props) {
  if (animal === 'swan') {
    return <Swan
      portrait={portrait}
      className={className}
    />;
  }

  if (animal === 'owl') {
    if (delivery) return <FlyingOwl />;

    return (
      <span className={className} aria-hidden="true">
        <OwlPortrait portrait={portrait} />
      </span>
    );
  }

  return (
    <MessengerAnimal
      animal={animal}
      portrait={portrait}
      className={className}
    />
  );
}
