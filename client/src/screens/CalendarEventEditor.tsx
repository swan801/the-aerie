import { useEffect, useState } from 'react';
import { api, type CalendarEventType, type CalendarLocalEvent, type Person } from '../api.ts';
import { canManageCalendar } from './Calendar.tsx';
import { DeskMasthead } from '../desk-head.tsx';
import '../calendar.css';

const EVENT_TYPES: { value: CalendarEventType; label: string }[] = [
  { value: 'homework', label: 'Homework' }, { value: 'school', label: 'School' },
  { value: 'family', label: 'Family' }, { value: 'appointment', label: 'Appointment' }, { value: 'doctor', label: 'Dr Appointment' },
  { value: 'birthday', label: 'Birthday' }, { value: 'other', label: 'Other' },
];

export function houseDateTime(iso: string, zone: string): string {
  return new Intl.DateTimeFormat('sv-SE', {
    timeZone: zone, year: 'numeric', month: '2-digit', day: '2-digit',
    hour: '2-digit', minute: '2-digit', hourCycle: 'h23',
  }).format(new Date(iso)).replace(' ', 'T');
}

// Treat date fields as calendar labels here. Only the server resolves offsets.
function shiftInput(value: string, minutes: number): string {
  return new Date(Date.parse(value + 'Z') + minutes * 60000).toISOString().slice(0, 16);
}

export function moveEvent(date: string, start: string, end: string, clock: string) {
  const next = date + 'T' + (start || clock).slice(11, 16);
  const duration = start && end ? (Date.parse(end + 'Z') - Date.parse(start + 'Z')) / 60000 : 60;
  return { start: next, end: shiftInput(next, duration) };
}

export function CalendarEventEditor({ me, go, eventId, initialDate = '' }: { me: Person; go: (href: string) => void; eventId?: string; initialDate?: string }) {
  const [title, setTitle] = useState('');
  const [date, setDate] = useState(initialDate);
  const [allDay, setAllDay] = useState(false);
  const [start, setStart] = useState('');
  const [end, setEnd] = useState('');
  const [eventType, setEventType] = useState<CalendarEventType | ''>('');
  const [audienceId, setAudienceId] = useState(me.id);
  const [shared, setShared] = useState(true);
  const [notice, setNotice] = useState('');
  const [saving, setSaving] = useState(false);
  const [loaded, setLoaded] = useState(false);
  const [people, setPeople] = useState<Pick<Person, 'id' | 'name'>[]>([]);
  const [zone, setZone] = useState('');
  const [original, setOriginal] = useState<CalendarLocalEvent | null>(null);
  const allowed = canManageCalendar(me);

  useEffect(() => {
    if (!allowed) return;
    let live = true;
    setLoaded(false);
    Promise.all([api.people(), api.calendarState(), eventId ? api.calendarLocalEvent(eventId) : null])
      .then(([roster, state, event]) => {
        if (!live) return;
        setPeople(roster.filter(person => person.role !== 'guest' && !person.disabled_at));
        setZone(state.tz);
        setOriginal(event);
        if (event) {
          setTitle(event.title);
          setEventType(event.event_type);
          setAudienceId(event.audience_id ?? '');
          setShared(event.shared);
          setAllDay(event.all_day);
          if (event.all_day) setDate(event.start_date ?? '');
          else {
            const from = houseDateTime(event.start!, state.tz);
            setStart(from);
            setEnd(houseDateTime(event.end!, state.tz));
            setDate(from.slice(0, 10));
          }
        } else {
          const clock = houseDateTime(state.now, state.tz);
          const day = initialDate || clock.slice(0, 10);
          const next = moveEvent(day, '', '', clock);
          setDate(day);
          setStart(next.start);
          setEnd(next.end);
        }
        setLoaded(true);
      })
      .catch(() => { if (live) setNotice('Could not load the event or household. Return to the calendar and try again.'); });
    return () => { live = false; };
  }, [allowed, eventId, initialDate]);

  if (!allowed) return <p role="alert">Family event editing is not enabled for this person.</p>;
  if (!loaded) return <main className="calendar-event-editor">
    <p role={notice ? 'alert' : 'status'}>{notice || 'Loading calendar…'}</p>
    <button type="button" onClick={() => go('/calendar')}>Back to calendar</button>
  </main>;

  function changeDate(nextDate: string) {
    setDate(nextDate);
    if (!nextDate) return;
    const next = moveEvent(nextDate, start, end, houseDateTime(new Date().toISOString(), zone));
    setStart(next.start);
    setEnd(next.end);
  }

  function changeAllDay(nextAllDay: boolean) {
    setAllDay(nextAllDay);
    if (!nextAllDay && date && !start) changeDate(date);
  }

  // An unchanged time may be the second occurrence of a repeated fall-back hour.
  function timeToSave(value: string, stored?: string) {
    return stored && houseDateTime(stored, zone) === value ? stored : value;
  }

  async function save() {
    setSaving(true); setNotice('');
    try {
      const body = allDay
        ? { title, event_type: eventType, audience_id: audienceId || null, shared, all_day: true, start_date: date }
        : { title, event_type: eventType, audience_id: audienceId || null, shared, all_day: false, start: timeToSave(start, original?.start), end: timeToSave(end, original?.end) };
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
      <p className="calendar-event-shared">Times use {zone}. Shared events appear for the household. Private events are visible only to their creator.</p>
      <label>Who is this for?<select value={audienceId} onChange={event => setAudienceId(event.currentTarget.value)}><option value="">Everyone</option>
        {audienceId && !people.some(person => person.id === audienceId) ? <option disabled value={audienceId}>Unavailable person — choose another</option> : null}{people.map((person) => <option value={person.id} key={person.id}>{person.name}</option>)}</select></label>
      <label>What<input value={title} onChange={event => setTitle(event.currentTarget.value)} placeholder="Enter an event name" /></label>
      <div className="calendar-event-grid"><label>Date<input type="date" value={date} onChange={event => changeDate(event.currentTarget.value)} /></label><label>Type<select value={eventType} onChange={event => setEventType(event.currentTarget.value as CalendarEventType | '')}><option value="">Choose a type</option>{EVENT_TYPES.map((type) => <option value={type.value} key={type.value}>{type.label}</option>)}</select></label></div>
      <label className="calendar-event-check"><input type="checkbox" checked={shared} onChange={event => setShared(event.currentTarget.checked)} /> Share this event with the household</label>
      <label className="calendar-event-check"><input type="checkbox" checked={allDay} onChange={event => changeAllDay(event.currentTarget.checked)} /> All day</label>
      {!allDay ? <div className="calendar-event-grid"><label>Starts<input type="datetime-local" value={start} onChange={event => {
        const value = event.currentTarget.value;
        setStart(value);
        if (value) {
          setDate(value.slice(0, 10));
          if (end && end < value) setEnd(shiftInput(value, 60));
        }
      }} /></label><label>Ends<input type="datetime-local" value={end} onChange={event => setEnd(event.currentTarget.value)} /></label></div> : null}
      {notice ? <p role="alert">{notice}</p> : null}
      <div className="calendar-event-actions"><button type="button" onClick={() => go('/calendar')}>Cancel</button>{eventId ? <button type="button" disabled={saving || !loaded} onClick={() => void remove()}>Remove</button> : null}<button className="btn btn-primary" type="button" disabled={!loaded || saving || !title.trim() || !eventType || !date || (!allDay && (!start || !end))} onClick={() => void save()}>{saving ? 'Saving…' : eventId ? 'Save changes' : 'Save event'}</button></div>
    </section>
  </main>;
}
