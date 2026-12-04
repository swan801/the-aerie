import { useEffect, useState, type FormEvent } from 'react';
import { api } from '../api.ts';

type Connection = Awaited<ReturnType<typeof api.immichConnection>>;

export function ImmichSetup() {
  const [connection, setConnection] = useState<Connection | null>(null);
  const [source, setSource] = useState<'off' | 'own'>('off');
  const [url, setUrl] = useState('');
  const [key, setKey] = useState('');
  const [tested, setTested] = useState(false);
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState('');

  useEffect(() => {
    let active = true;
    api.immichConnection().then((current) => {
      if (!active) return;
      setConnection(current);
      setSource(current.mode === 'off' ? 'off' : 'own');
      setUrl(current.url ?? '');
    }).catch(() => { if (active) setNotice('Photo settings could not be loaded.'); });
    return () => { active = false; };
  }, []);

  const details = { mode: 'own' as const, url, key };

  function changed() {
    setTested(false);
    setNotice('');
  }

  async function test(form: HTMLFormElement | null) {
    if (!form?.reportValidity() || busy) return;
    setBusy(true);
    setTested(false);
    setNotice('Checking Immich…');
    try {
      await api.testImmichConnection(details);
      setTested(true);
      setNotice('Connection confirmed. You can save this choice.');
    } catch (error) {
      setNotice(error instanceof Error ? error.message : 'Immich could not be reached.');
    } finally {
      setBusy(false);
    }
  }

  async function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy || (source === 'own' && !tested)) return;
    setBusy(true);
    try {
      const saved = await api.saveImmichConnection(source === 'off' ? { mode: 'off' } : details);
      setConnection(saved);
      setKey('');
      setTested(false);
      setNotice(saved.mode === 'off' ? 'Photos are off.' : 'Immich connection saved. The first sync has started.');
    } catch (error) {
      setTested(false);
      setNotice(error instanceof Error ? error.message : 'Photo settings could not be saved.');
    } finally {
      setBusy(false);
    }
  }

  return (
    <details className="card pv-connection">
      <summary>Household photos</summary>
      {connection ? (
        <form onSubmit={(event) => void save(event)}>
          <p>{connection.mode === 'off' ? 'No Immich server is saved.' : 'Immich is configured for this household.'}</p>
          <fieldset disabled={busy}>
            <legend>Photo source</legend>
            <label><input type="radio" name="photo-source" checked={source === 'off'}
              onChange={() => { setSource('off'); setKey(''); changed(); }} /> Skip photos</label>
            <label><input type="radio" name="photo-source" checked={source === 'own'}
              onChange={() => { setSource('own'); changed(); }} /> Connect your own Immich server</label>
            {source === 'own' ? (
              <>
                <label>Server URL <input type="url" value={url} required
                  placeholder="https://photos.example.com" onChange={(event) => { setUrl(event.target.value); changed(); }} /></label>
                <label>Read-only API key <input type="password" value={key} required autoComplete="off"
                  onChange={(event) => { setKey(event.target.value); changed(); }} /></label>
                <button type="button" className="cal-keeper-action" onClick={(event) => void test(event.currentTarget.form)}>Test connection</button>
              </>
            ) : null}
            <button className="cal-keeper-action" disabled={source === 'own' && !tested}>Save choice</button>
          </fieldset>
        </form>
      ) : !notice ? <p>Loading photo settings…</p> : null}
      {notice ? <p role="status">{notice}</p> : null}
    </details>
  );
}
