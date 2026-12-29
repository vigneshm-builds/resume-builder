import { useEffect, useId, useRef, useState } from 'react';
import { DesignPreview } from './DesignPreview';
import { DESIGNS, type Design } from './designs';

const filters = [['all', 'All'], ['3d', '3D'], ['dark', 'Dark'], ['light', 'Light'], ['simple', 'Simple']] as const;
type Filter = typeof filters[number][0];

type Choice = { selected?: string; onSelect: (design: Design) => void };
export function DesignChooser({ selected, onSelect, compact = false, pageSize = Infinity }: Choice & { compact?: boolean; pageSize?: number }) {
  const name = useId(), [filter, setFilter] = useState<Filter>('all'), [search, setSearch] = useState('');
  const [limit, setLimit] = useState(pageSize), focusIndex = useRef<number | null>(null), list = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (focusIndex.current === null) return;
    list.current?.querySelectorAll<HTMLInputElement>('input[type="radio"]')[focusIndex.current]?.focus();
    focusIndex.current = null;
  }, [limit]);
  const needle = search.trim().toLocaleLowerCase();
  const designs = DESIGNS.filter(design => (filter === 'all' || (design.kind ?? '3d') === filter)
    && design.name.toLocaleLowerCase().includes(needle));

  return (
    <div className="design-chooser">
      <label className="design-search">
        <span>Search designs</span>
        <input type="search" value={search} onChange={event => { setSearch(event.target.value); setLimit(pageSize); }} />
      </label>
      <div className="design-filters" role="group" aria-label="Filter designs">
        {filters.map(([id, label]) => (
          <button key={id} type="button" className="btn" aria-pressed={filter === id} onClick={() => { setFilter(id); setLimit(pageSize); }}>{label}</button>
        ))}
      </div>
      <p className="hint" role="status">{designs.length ? `${designs.length} ${designs.length === 1 ? 'design' : 'designs'}` : 'No designs match your search.'}</p>
      {designs.length > 0 && <div ref={list} className={compact ? 'worlds small' : 'worlds'} role="radiogroup" aria-label="Designs">
        {designs.slice(0, limit).map(design => (
          <label key={design.id}>
            <input type="radio" name={name} className="sr" aria-label={design.name}
              checked={selected === design.id} onChange={() => onSelect(design)} />
            <DesignPreview design={design} />
            {compact ? design.name : <><b>{design.name}</b><span>{design.about}</span></>}
          </label>
        ))}
      </div>}
      {designs.length > limit && <button type="button" className="btn more-designs" onClick={() => {
        focusIndex.current = limit;
        setLimit(limit + pageSize);
      }}>Show more</button>}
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
        {expanded && <DesignChooser selected={design.id} onSelect={onSelect} compact />}
      </div>
    </>
  );
}
