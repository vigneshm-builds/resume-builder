import { useId, useState } from 'react';
import { DesignPreview } from './DesignPreview';
import { DESIGNS, type Design } from './designs';

const filters = [['all', 'All'], ['3d', '3D'], ['dark', 'Dark'], ['light', 'Light'], ['simple', 'Simple']] as const;
type Filter = typeof filters[number][0];

type Choice = { selected: string; onSelect: (design: Design) => void };
export function DesignChooser({ selected, onSelect, compact = false }: Choice & { compact?: boolean }) {
  const name = useId(), [filter, setFilter] = useState<Filter>('all'), [search, setSearch] = useState('');
  const needle = search.trim().toLocaleLowerCase();
  const designs = DESIGNS.filter(design => (filter === 'all' || (design.kind ?? '3d') === filter)
    && design.name.toLocaleLowerCase().includes(needle));

  return (
    <div className="design-chooser">
      <label className="design-search">
        <span>Search designs</span>
        <input type="search" value={search} onChange={event => setSearch(event.target.value)} />
      </label>
      <div className="design-filters" role="group" aria-label="Filter designs">
        {filters.map(([id, label]) => (
          <button key={id} type="button" className="btn" aria-pressed={filter === id} onClick={() => setFilter(id)}>{label}</button>
        ))}
      </div>
      <p className="hint" role="status">{designs.length ? `${designs.length} ${designs.length === 1 ? 'design' : 'designs'}` : 'No designs match your search.'}</p>
      {designs.length > 0 && <div className={compact ? 'worlds small' : 'worlds'} role="radiogroup" aria-label="Designs">
        {designs.map(design => (
          <label key={design.id}>
            <input type="radio" name={name} className="sr" aria-label={design.name}
              checked={selected === design.id} onChange={() => onSelect(design)} />
            <DesignPreview design={design} />
            {compact ? design.name : <><b>{design.name}</b><span>{design.about}</span></>}
          </label>
        ))}
      </div>}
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
