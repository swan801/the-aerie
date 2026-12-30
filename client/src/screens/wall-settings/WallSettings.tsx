/**
 * The parents' wall settings page (run ISA wall-kit, build
 * plan A-R2; approved mockup beats-9-parents.html): the hub lists the
 * sections that are on, and a section's address draws that section alone.
 * App.tsx routes here only while wallSettingsPage says the address is a page.
 */
import type { Person } from '../../api.ts';
import { useBranding } from '../../branding-context.tsx';
import { WALL_SETTINGS_PATH, WALL_SETTINGS_SECTIONS } from './sections.ts';
import './wall-settings.css';

const GROUPS = [
  { name: 'Calendar', ids: ['countdowns', 'calendar'] },
  { name: 'Display', ids: ['faces', 'night'] },
  { name: 'Family', ids: ['dinner', 'note'] },
  { name: 'Koin', ids: ['asks', 'give', 'pay', 'shop', 'earners'] },
];

export function WallSettings({ me, page, go }: { me: Person; page: string; go: (href: string) => void }) {
  const { coinName } = useBranding();
  const on = WALL_SETTINGS_SECTIONS.filter((section) => section.ready);
  const open = page === 'hub' ? null : on.find((section) => section.id === page);
  if (open) return <open.Section me={me} go={go} />;
  return (
    <section className="wall-settings" aria-label="The kitchen wall">
      <h1>The Kitchen Wall</h1>
      <div className="wall-settings-grid">
        {GROUPS.map(({ name, ids }) => {
          const sections = on.filter((section) => ids.includes(section.id));
          return sections.length ? (
            <section className="wall-settings-card" key={name}>
              <h2>{name === 'Koin' ? coinName : name}</h2>
              <ul>
                {sections.map((section) => {
                  const href = `${WALL_SETTINGS_PATH}/${section.id}`;
                  return <li key={section.id}><a href={href} data-wall-setting={section.id} onClick={(event) => {
                    if (event.metaKey || event.ctrlKey || event.altKey || event.shiftKey) return;
                    event.preventDefault();
                    go(href);
                  }}>{section.id === 'give' ? `Give or take ${coinName}` : section.id === 'earners' ? `Who earns ${coinName}` : section.label}</a></li>;
                })}
              </ul>
            </section>
          ) : null;
        })}
      </div>
    </section>
  );
}
