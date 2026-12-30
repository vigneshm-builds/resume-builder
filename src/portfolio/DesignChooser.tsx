import { useId, useState } from 'react';
import { useRackState } from '../ui/Room';
import { DesignPreview, PersonalDesignPreview } from './DesignPreview';
import { DESIGNS, type Design } from './designs';

import type { Portfolio } from './model';

const filters = [['all', 'All'], ['3d', '3D'], ['dark', 'Dark'], ['light', 'Light'], ['simple', 'Simple']] as const;
type Filter = typeof filters[number][0];

type Choice = { selected?: string; onSelect: (design: Design) => void };
export function DesignChooser({ selected, onSelect, words, always = false }: Choice & { /** a click on the chosen design counts too */ always?: boolean; words?: Portfolio }) {
  const name = useId(), [filter, setFilter] = useRackState<Filter>('filter', 'all', always);
  const [search, setSearch] = useRackState('search', '', always), [all, setAll] = useRackState('all', false, always);
  const needle = search.trim().toLocaleLowerCase();
  const designs = DESIGNS.filter(design => (filter === 'all' || (design.kind ?? '3d') === filter)
    && design.name.toLocaleLowerCase().includes(needle));

  const visible = !always || all || needle || filter !== 'all' ? designs : designs.slice(0, 8);
  return (
    <div className="design-chooser">
      <label className="design-search">
        <input type="search" aria-label="Search designs" placeholder="Search designs" value={search} onChange={event => setSearch(event.target.value)} />
      </label>
      <div className="chips" role="group" aria-label="Filter designs">
        {filters.map(([id, label]) => (
          <button key={id} type="button" aria-pressed={filter === id} onClick={() => setFilter(id)}>{label}</button>
        ))}
      </div>
      <p className="hint" role="status">{designs.length ? `${designs.length} ${designs.length === 1 ? 'design' : 'designs'}` : 'No designs match your search.'}</p>
      {designs.length > 0 && <div className="worlds" role="radiogroup" aria-label="Designs">
        {visible.map(design => (
          <label key={design.id}>
            <input type="radio" name={name} className="sr" aria-label={design.name}
              checked={selected === design.id}
              onKeyDown={event => {
                if (always && selected === design.id && (event.key === ' ' || event.key === 'Enter')) {
                  event.preventDefault();
                  onSelect(design);
                }
              }}
              onChange={() => onSelect(design)} onClick={() => { if (always && selected === design.id) onSelect(design); }} />
            {words && design.kind ? <PersonalDesignPreview design={design} words={words} /> : <DesignPreview design={design} />}
            {design.name}
          </label>
        ))}
      </div>}
      {visible.length < designs.length && <button type="button" className="btn" onClick={() => setAll(true)}>Show all {designs.length}</button>}
    </div>
  );
}

export function CurrentDesignChooser({ design, onSelect }: { design: Design; onSelect: Choice['onSelect'] }) {
  const [expanded, setExpanded] = useState(false), chooserId = useId();
  return (
    <>
      <div className="current-design">
        <DesignPreview key={design.id} design={design} />
        <p><b>{design.name}</b></p>
      </div>
      <button type="button" className="btn" aria-expanded={expanded} aria-controls={chooserId} onClick={() => setExpanded(open => !open)}>
        {expanded ? 'Hide other designs' : 'See all designs'}
      </button>
      <div id={chooserId} hidden={!expanded}>
        {expanded && <DesignChooser selected={design.id} onSelect={onSelect} />}
      </div>
    </>
  );
}
