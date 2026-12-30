import { useEffect, useRef, useState } from 'react';
import type { FormEvent } from 'react';
import { api, type HouseBranding } from '../api.ts';
import {
  MESSENGER_CHOICES,
  isPostBird,
  messengerLabel,
  messengerWords,
} from '../../../branding.ts';
import { MessengerArtwork } from '../MessengerArtwork.tsx';
import './household-settings.css';

export function HouseholdSettings() {
  const [settings, setSettings] =
    useState<HouseBranding | null>(null);

  const [saved, setSaved] =
    useState<HouseBranding | null>(null);

  const [pending, setPending] = useState(false);
  const [notice, setNotice] = useState('');
  const [failed, setFailed] = useState(false);

  const saving = useRef(false);

  useEffect(() => {
    let active = true;

    api.adminHouseholdSettings()
      .then(result => {
        if (!active) return;
        setSettings(result);
        setSaved(result);
      })
      .catch(error => {
        if (!active) return;
        setFailed(true);
        setNotice(
          error instanceof Error
            ? error.message
            : 'Unable to load settings.'
        );
      });

    return () => { active = false; };
  }, []);

  function change<K extends keyof HouseBranding>(
    key: K,
    value: HouseBranding[K],
  ) {
    setSettings(current =>
      current ? { ...current, [key]: value } : current
    );
    setNotice('');
  }

  async function save(event: FormEvent) {
    event.preventDefault();

    if (!settings || saving.current) return;

    saving.current = true;
    setPending(true);
    setNotice('');
    setFailed(false);

    try {
      const result =
        await api.adminSaveHouseholdSettings(settings);

      setSettings(result);
      setSaved(result);

      setNotice(
        'Settings saved successfully. ' +
        'Refresh the portal and kitchen wall to see changes.'
      );
    } catch (error) {
      setFailed(true);
      setNotice(
        error instanceof Error
          ? error.message
          : 'Unable to save settings.'
      );
    } finally {
      saving.current = false;
      setPending(false);
    }
  }

  const dirty =
    JSON.stringify(settings) !== JSON.stringify(saved);

  return (
    <section className="ad-section aerie-household">
      <div className="ad-section-head">
        <div>
          <p className="label">Administrator configuration</p>
          <h1>Household Settings</h1>
          <p>Make this household your own.</p>
        </div>
      </div>

      {notice && (
        <p className="ad-notice"
           role={failed ? 'alert' : 'status'}>
          {notice}
        </p>
      )}

      {!settings && !failed && (
        <p>Loading household settings...</p>
      )}

      {settings && (
        <form onSubmit={save}>

          <section className="card ad-card">
            <h2>1. Household Identity</h2>

            <div className="aerie-settings-grid">

              <label>
                Household Name
                <input
                  value={settings.houseName}
                  maxLength={80}
                  required
                  disabled={pending}
                  onChange={e =>
                    change('houseName', e.target.value)}
                />
              </label>

              <label>
                Newspaper Name
                <input
                  value={settings.dailyTitle}
                  maxLength={80}
                  required
                  disabled={pending}
                  onChange={e =>
                    change('dailyTitle', e.target.value)}
                />
              </label>

              <label>
                Reward Currency
                <input
                  value={settings.coinName}
                  maxLength={80}
                  required
                  disabled={pending}
                  onChange={e =>
                    change('coinName', e.target.value)}
                />
              </label>

            </div>
          </section>

          <section className="card ad-card">
            <h2>2. Messaging</h2>

            <div className="aerie-settings-grid">

              <label>
                Messaging Service Name
                <input
                  value={settings.postName}
                  maxLength={80}
                  required
                  disabled={pending}
                  onChange={e =>
                    change('postName', e.target.value)}
                />
              </label>

              <label>
                Default Messenger Animal
                <select
                  value={settings.postBird}
                  disabled={pending}
                  onChange={e => {
                    const animal = e.target.value;
                    if (isPostBird(animal)) {
                      change('postBird', animal);
                    }
                  }}
                >
                  {MESSENGER_CHOICES.map(animal => (
                    <option key={animal} value={animal}>
                      {messengerLabel(animal)}
                    </option>
                  ))}
                </select>
              </label>

            </div>

            <div className="aerie-settings-preview">
              <div className="aerie-messenger">
                <MessengerArtwork animal={settings.postBird} />
              </div>
              <h2>{settings.postName}</h2>
              <p>{messengerWords(settings.postBird)} is on its way to you…</p>
            </div>

            <p>
              Changing the messenger does not delete
              existing messages.
            </p>
          </section>

          <section className="card ad-card">
            <h2>3. Live Branding Preview</h2>

            <div className="aerie-settings-preview">
              <h1>{settings.houseName}</h1>
              <h3>{settings.dailyTitle}</h3>
              <p>Balance: 25 {settings.coinName}</p>
            </div>
          </section>

          <div className="ad-actions">

            <button
              type="submit"
              className="cta"
              disabled={pending || !dirty}
            >
              {pending ? 'Saving...' : 'Save Household Settings'}
            </button>

            <button
              type="button"
              className="cta quiet"
              disabled={pending || !dirty}
              onClick={() => {
                setSettings(saved);
                setNotice('');
              }}
            >
              Discard Changes
            </button>

          </div>

        </form>
      )}
    </section>
  );
}
