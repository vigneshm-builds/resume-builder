import { useEffect, useId, useLayoutEffect, useRef, type ReactNode } from 'react';
import { BEFORE_UPDATE, SAVE_FORM, type UpdateRequest } from '../data/storage';

export function focusHeading(heading: HTMLElement | null) {
  heading?.focus({ preventScroll: true });
}

/** Gives the update notice a reason to wait while this screen has an unfinished draft. */
export function useUpdateHold(reason?: string) {
  useLayoutEffect(() => {
    if (!reason) return;
    const hold = (event: Event) => {
      const request = event as UpdateRequest;
      request.detail.reason ??= reason;
      request.preventDefault();
    };
    addEventListener(BEFORE_UPDATE, hold);
    return () => removeEventListener(BEFORE_UPDATE, hold);
  }, [reason]);
}

/** Runs when the student leaves a screen or closes the page, so typed work is kept even if they never pressed Add */
export function useLeave(keep: () => void) {
  const latest = useRef<(() => void) | null>(keep);
  useEffect(() => { latest.current = keep; });
  useLayoutEffect(() => {
    const now = () => { const keepNow = latest.current; latest.current = null; keepNow?.(); };
    addEventListener('pagehide', now, true);
    addEventListener(SAVE_FORM, now);
    return () => { removeEventListener('pagehide', now, true); removeEventListener(SAVE_FORM, now); now(); };
  }, []);
}


export function Field({ label, hint, value, onChange, placeholder, type = 'text', area, autoComplete, error, rows = 2, suggest, inputId }: {
  label: string; hint?: ReactNode; value: string; onChange: (v: string) => void; placeholder?: string; type?: 'text' | 'email' | 'tel' | 'url'; area?: boolean; autoComplete?: string; error?: string; rows?: number; inputId?: string; /** Tap to fill. Pass none once the box has an answer. */ suggest?: string[];
}) {
  const generated = useId(), id = inputId ?? generated;
  const describe = [hint ? `${id}-h` : '', error ? `${id}-e` : ''].filter(Boolean).join(' ') || undefined;
  const common = { id, value, placeholder, 'aria-describedby': describe, 'aria-invalid': !!error || undefined, autoComplete };
  return (
    <div className="field">
      <label htmlFor={id}>{label}</label>
      {hint && <p className="hint" id={`${id}-h`}>{hint}</p>}
      {area ? <textarea {...common} rows={rows} onChange={e => onChange(e.target.value)} />
        : <input {...common} type={type === 'url' ? 'text' : type} inputMode={type === 'url' ? 'url' : undefined} autoCapitalize={type === 'url' || type === 'email' ? 'none' : undefined} onChange={e => onChange(e.target.value)} />}
      {!!suggest?.length && <div className="chips small">{suggest.map(x => <button type="button" className="chip" key={x} onClick={() => onChange(x)}>{x}</button>)}</div>}
      {error && <p className="error" role="status" id={`${id}-e`}>{error}</p>}
    </div>
  );
}

const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
const NOW = new Date().getFullYear();
const YEARS = Array.from({ length: 20 }, (_, i) => String(NOW + 6 - i));

export function DateField({ label, value, onChange, month = true }: { label: string; value: string; onChange: (v: string) => void; month?: boolean }) {
  const id = useId(), present = value === 'present', [y = '', m = ''] = present ? [] : value.split('-');
  const years = y && !YEARS.includes(y) ? [...YEARS, y] : YEARS;
  return (
    <fieldset className="field date" disabled={present}>
      <legend>{label}</legend>
      <div className="date-row">
        {month && (
          <select id={`${id}-m`} aria-label={`${label}: month`} value={m} onChange={e => onChange(`${y || NOW}${e.target.value ? `-${e.target.value}` : ''}`)}>
            <option value="">Month</option>
            {MONTHS.map((n, i) => <option key={n} value={String(i + 1).padStart(2, '0')}>{n}</option>)}
          </select>
        )}
        <select aria-label={`${label}: year`} value={y} onChange={e => onChange(e.target.value ? `${e.target.value}${m ? `-${m}` : ''}` : '')}>
          <option value="">Year</option>
          {years.map(n => <option key={n}>{n}</option>)}
        </select>
      </div>
    </fieldset>
  );
}

export function Choices<T extends string>({ legend, hint, options, value, onChange, columns, name: given, quiet }: {
  legend: string; hint?: string; options: { value: T; label: string; note?: string }[]; value: T | ''; onChange: (v: T) => void; columns?: boolean; name?: string; /** The page title already asks it */ quiet?: boolean;
}) {
  const own = useId(), name = given ?? own;
  return (
    <fieldset className="field">
      <legend className={quiet ? 'sr' : undefined}>{legend}</legend>
      {hint && <p className="hint">{hint}</p>}
      <div className={columns ? 'choices two' : 'choices'}>
        {options.map(o => (
          <label key={o.value} className="choice">
            <input type="radio" name={name} checked={value === o.value} onChange={() => onChange(o.value)} />
            <span>{o.label}{o.note && <small>{o.note}</small>}</span>
          </label>
        ))}
      </div>
    </fieldset>
  );
}
