import { useEffect, useState } from 'react';
import { api, type CalendarEventType, type CalendarLocalEvent, type Person } from '../api.ts';
import { DeskMasthead } from '../desk-head.tsx';
import '../calendar.css';

const EVENT_TYPES: { value: CalendarEventType; label: string }[] = [
  { value: 'homework', label: 'Homework' }, { value: 'school', label: 'School' },
  { value: 'family', label: 'Family' }, { value: 'appointment', label: 'Appointment' }, { value: 'doctor', label: 'Dr Appointment' },
  { value: 'birthday', label: 'Birthday' }, { value: 'other', label: 'Other' },
];

const HOUSEHOLD_PEOPLE = [
  { id: 'jswan', name: 'John Jr / Pops' }, { id: 'karen', name: 'Karen / GeeGee' },
  { id: 'jacquie', name: 'Jacquie' }, { id: 'ellie', name: 'Ellie' }, { id: 'konner', name: 'Konner' },
];

function dateTimeFor(date: string, hourOffset = 0): string {
  const now = new Date();
  const hours = (now.getHours() + hourOffset) % 24;
  const pad = (value: number) => String(value).padStart(2, '0');
  return `${date}T${pad(hours)}:${pad(now.getMinutes())}`;
}

export function CalendarEventEditor({ me, go, eventId, initialDate = '' }: { me: Person; go: (href: string) => void; eventId?: string; initialDate?: string }) {
  const [title, setTitle] = useState('');
  const [date, setDate] = useState(initialDate);
  const [allDay, setAllDay] = useState(false);
  const [start, setStart] = useState(initialDate ? dateTimeFor(initialDate) : '');
  const [end, setEnd] = useState(initialDate ? dateTimeFor(initialDate, 1) : '');
  const [eventType, setEventType] = useState<CalendarEventType | ''>('');
  const [audienceId, setAudienceId] = useState(me.id);
  const [shared, setShared] = useState(true);
  const [notice, setNotice] = useState('');
  const [saving, setSaving] = useState(false);
  const [loaded, setLoaded] = useState(!eventId);
  const allowed = me.role === 'admin' || me.homework_manager;
  const people = [{ id: me.id, name: me.name }, ...HOUSEHOLD_PEOPLE.filter((person) => person.id !== me.id && !person.name.split(' / ').includes(me.name))];

  useEffect(() => {
    if (!eventId) return;
    api.calendarLocalEvent(eventId).then((event: CalendarLocalEvent) => {
      setTitle(event.title); setEventType(event.event_type); setAudienceId(event.audience_id ?? ''); setShared(event.shared); setAllDay(event.all_day);
      if (event.all_day) setDate(event.start_date ?? '');
      else { setStart(event.start ? event.start.slice(0, 16) : ''); setEnd(event.end ? event.end.slice(0, 16) : ''); setDate(event.start ? event.start.slice(0, 10) : ''); }
      setLoaded(true);
    }).catch(error => { setNotice(error instanceof Error ? error.message : 'The event could not be loaded.'); setLoaded(true); });
  }, [eventId]);

  if (!allowed) return <p role="alert">Family event editing is not enabled for this person.</p>;

  function changeDate(nextDate: string) {
    setDate(nextDate);
    if (!allDay && nextDate) { setStart(dateTimeFor(nextDate)); setEnd(dateTimeFor(nextDate, 1)); }
  }

  function changeAllDay(nextAllDay: boolean) {
    setAllDay(nextAllDay);
    if (nextAllDay) { setStart(''); setEnd(''); }
    else if (date) { setStart(dateTimeFor(date)); setEnd(dateTimeFor(date, 1)); }
  }

  async function save() {
    setSaving(true); setNotice('');
    try {
      const body = allDay
        ? { title, event_type: eventType, audience_id: audienceId || null, shared, all_day: true, start_date: date }
        : { title, event_type: eventType, audience_id: audienceId || null, shared, all_day: false, start, end };
      if (eventId) await api.editCalendarLocalEvent(eventId, body); else await api.addCalendarLocalEvent(body);
      go('/calendar');
    } catch (error) { setNotice(error instanceof Error ? error.message : 'The event could not be saved.'); }
    finally { setSaving(false); }
  }

  async function remove() {
    if (!eventId || !window.confirm('Remove this calendar event?')) return;
    setSaving(true); setNotice('');
    try { await api.deleteCalendarLocalEvent(eventId); go('/calendar'); }
    catch (error) { setNotice(error instanceof Error ? error.message : 'The event could not be removed.'); }
    finally { setSaving(false); }
  }

  return <main className="calendar-event-editor">
    <DeskMasthead heading="The Calendar" title={eventId ? 'Edit an event' : 'Add an event'} sub="One event form for the household" />
    <section className="card calendar-event-card">
      <h2>{eventId ? 'Edit event' : 'New event'}</h2>
      <p className="calendar-event-shared">Check Share when this event should appear for the household.</p>
      <label>Who is this for?<select value={audienceId} onChange={event => setAudienceId(event.currentTarget.value)}><option value="">Everyone</option>{people.map((person) => <option value={person.id} key={person.id}>{person.name}</option>)}</select></label>
      <label>What<input value={title} onChange={event => setTitle(event.currentTarget.value)} placeholder="Enter an event name" /></label>
      <div className="calendar-event-grid"><label>Date<input type="date" value={date} onChange={event => changeDate(event.currentTarget.value)} /></label><label>Type<select value={eventType} onChange={event => setEventType(event.currentTarget.value as CalendarEventType | '')}><option value="">Choose a type</option>{EVENT_TYPES.map((type) => <option value={type.value} key={type.value}>{type.label}</option>)}</select></label></div>
      <label className="calendar-event-check"><input type="checkbox" checked={shared} onChange={event => setShared(event.currentTarget.checked)} /> Share this event with the household</label>
      <label className="calendar-event-check"><input type="checkbox" checked={allDay} onChange={event => changeAllDay(event.currentTarget.checked)} /> All day</label>
      {!allDay ? <div className="calendar-event-grid"><label>Starts<input type="datetime-local" value={start} onChange={event => setStart(event.currentTarget.value)} /></label><label>Ends<input type="datetime-local" value={end} onChange={event => setEnd(event.currentTarget.value)} /></label></div> : null}
      {notice ? <p role="alert">{notice}</p> : null}
      <div className="calendar-event-actions"><button type="button" onClick={() => go('/calendar')}>Cancel</button>{eventId ? <button type="button" disabled={saving || !loaded} onClick={() => void remove()}>Remove</button> : null}<button className="btn btn-primary" type="button" disabled={!loaded || saving || !title.trim() || !eventType || !date || (!allDay && (!start || !end))} onClick={() => void save()}>{saving ? 'Saving…' : eventId ? 'Save changes' : 'Save event'}</button></div>
    </section>
  </main>;
}
