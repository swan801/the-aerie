import { useEffect, useRef, useState } from 'react';

import {
  MESSENGER_CHOICES,
  messengerLabel,
  messengerWords,
  type PostBird,
} from '../../../branding.ts';

import {
  api,
  type MessengerPreference,
  type Owl,
} from '../api.ts';

import { MessengerArtwork } from '../MessengerArtwork.tsx';

export function MyMessenger({
  portrait = 1,
  onPreference,
}: {
  portrait?: Owl['portrait'];
  onPreference?: (settings: MessengerPreference) => void;
}) {
  const [settings, setSettings] =
    useState<MessengerPreference | null>(null);

  const [choice, setChoice] =
    useState<PostBird | null>(null);

  const [saving, setSaving] = useState(false);
  const [notice, setNotice] = useState('');
  const [error, setError] = useState('');
  const [attempt, setAttempt] = useState(0);

  const mounted = useRef(false);
  const pending = useRef(false);

  useEffect(() => {
    mounted.current = true;

    return () => {
      mounted.current = false;
    };
  }, []);

  useEffect(() => {
    let current = true;

    setError('');

    api.myMessenger()
      .then(result => {
        if (!current) return;
        setSettings(result);
        setChoice(result.preference);
        onPreference?.(result);
      })
      .catch((failure: unknown) => {
        if (!current) return;
        setError(
          failure instanceof Error
            ? failure.message
            : 'Could not load your messenger.'
        );
      });

    return () => {
      current = false;
    };
  }, [attempt, onPreference]);

  function select(animal: PostBird | null) {
    if (pending.current) return;

    setChoice(animal);
    setNotice('');
    setError('');
  }

  async function save() {
    if (
      pending.current ||
      !settings ||
      choice === settings.preference
    ) return;

    pending.current = true;
    setSaving(true);
    setError('');
    setNotice('');

    try {
      const result = await api.saveMyMessenger(choice);

      if (!mounted.current) return;

      setSettings(result);
      setChoice(result.preference);
      onPreference?.(result);
      setNotice('Your messenger preference has been saved.');
    } catch (failure: unknown) {
      if (!mounted.current) return;

      setError(
        failure instanceof Error
          ? failure.message
          : 'Could not save your messenger.'
      );
    } finally {
      pending.current = false;

      if (mounted.current) setSaving(false);
    }
  }

  const effective = settings
    ? choice ?? settings.householdDefault
    : null;

  const dirty = settings !== null &&
    choice !== settings.preference;

  return (
    <section
      className="card fc-profile-card aerie-my-messenger"
      aria-labelledby="my-messenger-title"
    >
      <h2 id="my-messenger-title">My Messenger</h2>

      <p className="aerie-messenger-description">
        Choose the messenger that delivers your letters.
      </p>

      {!settings ? (
        <div aria-live="polite">
          {error ? (
            <>
              <p role="alert">{error}</p>
              <button
                type="button"
                className="cta quiet"
                onClick={() => setAttempt(n => n + 1)}
              >
                Try Again
              </button>
            </>
          ) : (
            <p>Loading your messenger...</p>
          )}
        </div>
      ) : (
        <>
          <fieldset
            className="aerie-messenger-options"
            disabled={saving}
          >
            <legend>Choose your messenger</legend>

            <label className="aerie-messenger-default">
              <input
                type="radio"
                name="my-messenger"
                checked={choice === null}
                onChange={() => select(null)}
              />

              <span className="aerie-messenger-art">
                <MessengerArtwork
                  animal={settings.householdDefault}
                  portrait={portrait}
                />
              </span>

              <span>
                <strong>Use Household Default</strong>
                <span className="aerie-messenger-detail">
                  Currently {messengerLabel(settings.householdDefault)}
                </span>
              </span>
            </label>

            <div className="aerie-messenger-grid">
              {MESSENGER_CHOICES.map(animal => (
                <label
                  className="aerie-messenger-choice"
                  key={animal}
                >
                  <input
                    type="radio"
                    name="my-messenger"
                    checked={choice === animal}
                    onChange={() => select(animal)}
                  />

                  <span className="aerie-messenger-art">
                    <MessengerArtwork
                      animal={animal}
                      portrait={portrait}
                    />
                  </span>

                  <span>{messengerLabel(animal)}</span>
                </label>
              ))}
            </div>
          </fieldset>

          {effective && (
            <div className="aerie-messenger-personal-preview">
              <p>Your messenger preview</p>

              <div className="aerie-messenger-preview-art">
                <MessengerArtwork
                  animal={effective}
                  portrait={portrait}
                />
              </div>

              <strong>{messengerLabel(effective)}</strong>

              <p>
                {messengerWords(effective)} is on its way to you...
              </p>
            </div>
          )}

          <button
            className="cta"
            type="button"
            disabled={saving || !dirty}
            onClick={() => void save()}
          >
            {saving ? 'Saving...' : 'Save My Messenger'}
          </button>

          <div
            className="aerie-messenger-status"
            aria-live="polite"
          >
            {error ? (
              <p role="alert">{error}</p>
            ) : notice ? (
              <p className="aerie-messenger-saved">
                <span aria-hidden="true">✓</span> {notice}
              </p>
            ) : dirty ? (
              <p>Unsaved changes</p>
            ) : (
              <p>Your preference is saved.</p>
            )}
          </div>
        </>
      )}
    </section>
  );
}
