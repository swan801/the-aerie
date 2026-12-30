import { describe, expect, test } from 'bun:test';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';

import { BrandingProvider } from '../client/src/branding-context.tsx';

import {
  koinWords,
  payWords,
  handCheck,
  answerReplyWords,
  type KoinFamily,
} from '../client/src/screens/wall-settings/koin/koin-client.ts';

import { EarnersView } from '../client/src/screens/wall-settings/koin/EarnersSection.tsx';
import { PayView } from '../client/src/screens/wall-settings/koin/PaySection.tsx';
import { GiveView } from '../client/src/screens/wall-settings/koin/GiveSection.tsx';
import { ShopView } from '../client/src/screens/wall-settings/koin/ShopSection.tsx';
import { AsksView } from '../client/src/screens/wall-settings/koin/AsksSection.tsx';

const noop = () => {};

const family: KoinFamily = {
  people: [{
    id: 'test-member',
    name: 'Test Member',
    glyph: 'T',
    earns: true,
    balance: 25,
    history: [],
  }],
  tasks: [{
    id: 'test-task',
    name: 'Make the bed',
    picture: 'bed',
    who: ['test-member'],
    mode: 'each',
    parts: ['morning'],
    pays: 5,
    needs_setting: false,
  }],
  shop: [{
    id: 'test-item',
    name: 'Board game',
    picture: 'dice',
    price: 15,
  }],
  asks: {
    waiting: [{
      seq: 1,
      user_id: 'test-member',
      name: 'Test Member',
      item_name: 'Board game',
      price: 15,
      balance: 10,
      at: '2026-12-05T14:00:00Z',
    }],
    answered_today: [],
  },
};

function render(
  node: Parameters<typeof renderToStaticMarkup>[0],
  coinName: string
) {
  return renderToStaticMarkup(
    createElement(BrandingProvider, {
      branding: { coinName },
      children: node,
    })
  );
}

describe('Administrative currency customization', () => {
  for (const coinName of ['Cygnets', 'Test Coins']) {

    test(`balance and task formatting: ${coinName}`, () => {
      expect(koinWords(25, coinName)).toBe(`25 ${coinName}`);

      expect(payWords({
        pays: 5,
        needs_setting: false,
      }, coinName)).toBe(`Pays 5 ${coinName}`);

      expect(handCheck(
        { ...family.people[0]!, earns: false },
        true, 5, 'Test reward', coinName
      )).toEqual({
        ok: false,
        why: `Test Member is not earning ${coinName}. Switch them on first.`,
      });
    });

    test(`reward eligibility: ${coinName}`, () => {
      const html = render(createElement(EarnersView, {
        family,
        saving: null,
        message: '',
        onEarns: noop,
      }), coinName);

      expect(html).toContain(`Who earns ${coinName}`);
      expect(html).toContain(`25 ${coinName}`);
    });

    test(`task payments: ${coinName}`, () => {
      const html = render(createElement(PayView, {
        family,
        picked: 'test-member',
        saving: null,
        message: '',
        actions: {
          onPick: noop,
          onEarns: noop,
          onPay: noop,
        },
      }), coinName);

      expect(html).toContain(`Pays 5 ${coinName}`);
    });

    test(`manual rewards: ${coinName}`, () => {
      const html = render(createElement(GiveView, {
        family,
        draft: {
          girl: 'test-member',
          give: true,
          amount: 5,
          reason: 'Test reward',
        },
        saving: false,
        message: '',
        actions: {
          onDraft: noop,
          onSend: noop,
        },
      }), coinName);

      expect(html).toContain(`25 ${coinName}`);
      expect(html).toContain(`30 ${coinName}`);
    });

    test(`shop prices: ${coinName}`, () => {
      const html = render(createElement(ShopView, {
        shop: family.shop,
        draft: null,
        saving: false,
        message: '',
        actions: {
          onOpen: noop,
          onDraft: noop,
          onSave: noop,
          onTakeOut: noop,
          onClose: noop,
        },
      }), coinName);

      expect(html).toContain(`15 ${coinName}`);
    });

    test(`purchase requests and refunds: ${coinName}`, () => {
      const html = render(createElement(AsksView, {
        asks: family.asks,
        saving: null,
        message: '',
        onAnswer: noop,
      }), coinName);

      expect(html).toContain(`15 ${coinName}`);
      expect(html).toContain(`10 ${coinName}`);

      expect(answerReplyWords({
        state: 'done',
        outcome: 'no',
        user_id: 'test-member',
      }, 'Board game', 'Test Member', coinName))
        .toContain(`${coinName} for Board game`);
    });
  }
});
