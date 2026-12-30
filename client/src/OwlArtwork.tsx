import type { ReactNode } from 'react';
import type { Owl } from './api.ts';

export function OwlPortrait({ portrait }: { portrait: Owl['portrait'] }) {
  let drawing: ReactNode;

  if (portrait === 1) {
    drawing = (
      <>
        <path d="M16 34 q0 -22 16 -22 q16 0 16 22 q0 20 -16 20 q-16 0 -16 -20 z" />
        <path d="M32 19 q9 -2 11 7 q2 10 -11 17 q-13 -7 -11 -17 q2 -9 11 -7 z" />
        <circle cx="26" cy="30" r="1.7" fill="currentColor" stroke="none" />
        <circle cx="38" cy="30" r="1.7" fill="currentColor" stroke="none" />
        <path d="M32 33 l-1.8 3.4 h3.6 z" />
        <path d="M27 50 q2.5 2.4 5 0 M32 50 q2.5 2.4 5 0" />
      </>
    );
  } else if (portrait === 2) {
    drawing = (
      <>
        <path d="M15 35 q0 -23 17 -23 q17 0 17 23 q0 19 -17 19 q-17 0 -17 -19 z" />
        <circle cx="25" cy="29" r="6.5" />
        <circle cx="39" cy="29" r="6.5" />
        <circle cx="25" cy="29" r="1.6" fill="currentColor" stroke="none" />
        <circle cx="39" cy="29" r="1.6" fill="currentColor" stroke="none" />
        <path d="M32 33 l-2.6 4.4 h5.2 z" />
        <path d="M24 45 q3 3 6 0 M34 45 q3 3 6 0" />
        <path d="M27 54 v4 M37 54 v4" />
      </>
    );
  } else if (portrait === 3) {
    drawing = (
      <>
        <path d="M17 35 q-2 -21 15 -23 q17 2 15 23 q2 17 -15 19 q-17 -2 -15 -19 z" />
        <path d="M21 15 l-4 -8 9 5 z M43 15 l4 -8 -9 5 z" />
        <path d="M19 25 l10 -3 M45 25 l-10 -3" />
        <circle cx="25" cy="31" r="5.5" />
        <circle cx="39" cy="31" r="5.5" />
        <circle cx="25" cy="31" r="1.5" fill="currentColor" stroke="none" />
        <circle cx="39" cy="31" r="1.5" fill="currentColor" stroke="none" />
        <path d="M32 34 l-2.4 4 h4.8 z" />
        <path d="M25 45 q3 3 6 0 M33 45 q3 3 6 0" />
      </>
    );
  } else {
    drawing = (
      <>
        <path d="M15 35 q0 -23 17 -23 q17 0 17 23 q0 19 -17 19 q-17 0 -17 -19 z" />
        <path d="M21 29 q3.5 3.5 7 0 M36 29 q3.5 3.5 7 0" />
        <path d="M32 33 l-2.4 4.2 h4.8 z" />
        <path d="M23 44 q3 3 6 0 M33 44 q3 3 6 0" />
        <path d="M27 54 v4 M37 54 v4" />
      </>
    );
  }

  return (
    <>
      <svg
        viewBox="0 0 64 64"
        fill="none"
        stroke="currentColor"
        strokeWidth="2.2"
        strokeLinecap="round"
        strokeLinejoin="round"
        aria-hidden="true"
      >
        {drawing}
      </svg>
    </>
  );
}

export function FlyingOwl() {
  return (
    <>
    <svg
      className="ow-fly"
      viewBox="0 0 88 44"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <ellipse cx="46" cy="23" rx="13" ry="7.5" />
      <circle cx="62" cy="16" r="6.2" />
      <path d="M58 11 l-1.5 -4.5 4 2 z M65 10.5 l3 -3.8 .5 4.4 z" />
      <circle cx="63" cy="15" r="2.1" />
      <circle cx="63" cy="15" r="1" fill="currentColor" stroke="none" />
      <path d="M68.5 17.5 l4 1.2 -4 1.6" />
      <path d="M44 17 q-8 -13 -24 -11 q11 5 16 13" />
      <path d="M40 29 q-9 7 -19 7 q9 2 17 -2" />
      <rect x="50" y="30" width="11" height="8" rx="1" />
      <path d="M50 30 l5.5 4 5.5 -4" />
    </svg>
    </>
  );
}
