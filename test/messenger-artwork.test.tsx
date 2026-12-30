import { describe, expect, test } from 'bun:test';
import { renderToStaticMarkup } from 'react-dom/server';

import {
  MESSENGER_CHOICES,
  messengerLabel,
} from '../branding.ts';

import {
  MessengerArtwork,
} from '../client/src/MessengerArtwork.tsx';

const portraits = [1, 2, 3, 4] as const;

describe('Aerie messenger artwork', () => {

  for (const animal of MESSENGER_CHOICES) {

    test(`${messengerLabel(animal)} has four valid portraits`, () => {
      const drawings = portraits.map(portrait =>
        renderToStaticMarkup(
          <MessengerArtwork
            animal={animal}
            portrait={portrait}
          />
        )
      );

      for (const drawing of drawings) {
        expect(drawing).toContain('<svg');
        expect(drawing).toContain('</svg>');
        expect(drawing).toContain('aria-hidden="true"');
        expect(drawing).not.toContain('undefined');
      }

      expect(new Set(drawings).size).toBe(4);
    });

    test(`${messengerLabel(animal)} has delivery artwork`, () => {
      const drawing = renderToStaticMarkup(
        <MessengerArtwork
          animal={animal}
          delivery
          className="ow-fly"
        />
      );

      expect(drawing).toContain('<svg');
      expect(drawing).toContain('ow-fly');
      expect(drawing).toContain('aria-hidden="true"');
    });
  }
});
