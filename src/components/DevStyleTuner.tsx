import { useEffect, useState } from 'react';

/**
 * Reusable dev-only style tuner.
 *
 * Renders a floating panel with ranges / selects that live-apply CSS custom
 * properties or data attributes on <html>, persist changes to localStorage,
 * and can copy the tuned values as CSS. Only mount it behind
 * `import.meta.env.DEV` so it never appears in production builds.
 *
 * Usage:
 *   const controls: TunerControl[] = [
 *     {
 *       kind: 'range',
 *       id: 'gap',
 *       section: 'Spacing',
 *       label: 'Gap',
 *       cssVar: '--demo-gap',
 *       min: 0, max: 40, step: 1, defaultValue: 12,
 *       cssValue: (v) => `${v}px`,
 *     },
 *     {
 *       kind: 'select',
 *       id: 'align',
 *       label: 'Align',
 *       dataAttribute: 'demoAlign',
 *       defaultValue: 'left',
 *       options: [{ value: 'left', label: 'Left' }, { value: 'right', label: 'Right' }],
 *     },
 *   ];
 *   <DevStyleTuner storageKey="demo-tuner" title="Demo tuner" controls={controls} />
 */

export type TunerValues = Record<string, number | string>;

interface BaseControl {
  id: string;
  label: string;
  section?: string;
  disabledWhen?: (values: TunerValues) => boolean;
}

export interface RangeControl extends BaseControl {
  kind: 'range';
  cssVar: string;
  min: number;
  max: number;
  step?: number;
  defaultValue: number;
  /** Optional runtime initial value (e.g. read current layout). */
  getInitial?: () => number;
  /** Display formatter for the numeric readout. */
  format?: (value: number) => string;
  /** CSS value to write; return null to remove the custom property. */
  cssValue: (value: number) => string | null;
  /** Do not write the property until the user changes it (keeps responsive defaults). */
  unsetUntilDirty?: boolean;
}

export interface SelectControl extends BaseControl {
  kind: 'select';
  /** Dataset key on <html>, e.g. 'demoAlign' maps to data-demo-align. */
  dataAttribute: string;
  defaultValue: string;
  options: Array<{ value: string; label: string }>;
}

export type TunerControl = RangeControl | SelectControl;

export interface DevStyleTunerProps {
  storageKey: string;
  controls: TunerControl[];
  title?: string;
  note?: string;
  className?: string;
}

function applyControl(control: TunerControl, values: TunerValues) {
  const root = document.documentElement;
  const value = values[control.id];
  if (control.kind === 'range') {
    const css = control.cssValue(Number(value));
    if (css === null) root.style.removeProperty(control.cssVar);
    else root.style.setProperty(control.cssVar, css);
    return;
  }
  const next = String(value);
  if (next === control.defaultValue) delete root.dataset[control.dataAttribute];
  else root.dataset[control.dataAttribute] = next;
}

function clearControl(control: TunerControl) {
  const root = document.documentElement;
  if (control.kind === 'range') root.style.removeProperty(control.cssVar);
  else delete root.dataset[control.dataAttribute];
}

function buildDefaults(controls: TunerControl[]): TunerValues {
  const values: TunerValues = {};
  for (const control of controls) {
    values[control.id] =
      control.kind === 'range'
        ? (control.getInitial?.() ?? control.defaultValue)
        : control.defaultValue;
  }
  return values;
}

function loadState(storageKey: string, controls: TunerControl[]) {
  const values = buildDefaults(controls);
  let dirty: Record<string, boolean> = {};
  try {
    const raw = window.localStorage.getItem(storageKey);
    if (raw) {
      const parsed = JSON.parse(raw) as Record<string, unknown>;
      for (const control of controls) {
        const saved = parsed[control.id];
        if (typeof saved === 'number' && Number.isFinite(saved)) {
          values[control.id] = saved;
          dirty[control.id] = true;
        } else if (typeof saved === 'string') {
          values[control.id] = saved;
          dirty[control.id] = true;
        }
      }
    }
  } catch {
    /* ignore corrupt storage */
  }
  return { values, dirty };
}

export default function DevStyleTuner({
  storageKey,
  controls,
  title = 'Style tuner',
  note,
  className,
}: DevStyleTunerProps) {
  const [values, setValues] = useState<TunerValues>({});
  const [dirty, setDirty] = useState<Record<string, boolean>>({});
  const [copied, setCopied] = useState(false);
  const [hidden, setHidden] = useState(false);

  useEffect(() => {
    const loaded = loadState(storageKey, controls);
    setValues(loaded.values);
    setDirty(loaded.dirty);
    for (const control of controls) {
      if (loaded.dirty[control.id]) applyControl(control, loaded.values);
    }
    try {
      setHidden(window.localStorage.getItem(`${storageKey}:hidden`) === '1');
    } catch {
      /* ignore */
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [storageKey]);

  function toggleHidden(next: boolean) {
    setHidden(next);
    try {
      if (next) window.localStorage.setItem(`${storageKey}:hidden`, '1');
      else window.localStorage.removeItem(`${storageKey}:hidden`);
    } catch {
      /* ignore */
    }
  }

  function persist(nextValues: TunerValues, nextDirty: Record<string, boolean>) {
    try {
      const payload: Record<string, number | string> = {};
      for (const [key, isDirty] of Object.entries(nextDirty)) {
        if (isDirty) payload[key] = nextValues[key];
      }
      window.localStorage.setItem(storageKey, JSON.stringify(payload));
    } catch {
      /* ignore */
    }
  }

  function updateControl(control: TunerControl, rawValue: number | string) {
    const nextValues = { ...values, [control.id]: rawValue };
    const nextDirty = { ...dirty, [control.id]: true };
    setValues(nextValues);
    setDirty(nextDirty);
    applyControl(control, nextValues);
    persist(nextValues, nextDirty);
  }

  function reset() {
    try {
      window.localStorage.removeItem(storageKey);
    } catch {
      /* ignore */
    }
    for (const control of controls) clearControl(control);
    setDirty({});
    setValues(buildDefaults(controls));
  }

  const cssLines: string[] = [':root {'];
  for (const control of controls) {
    if (control.kind !== 'range') continue;
    const css = control.cssValue(Number(values[control.id]));
    if (css !== null) cssLines.push(`  ${control.cssVar}: ${css};`);
  }
  cssLines.push('}');
  for (const control of controls) {
    if (control.kind !== 'select') continue;
    const current = String(values[control.id] ?? control.defaultValue);
    if (current !== control.defaultValue) {
      const attr = control.dataAttribute
        .replace(/([A-Z])/g, (m) => `-${m.toLowerCase()}`);
      cssLines.push(`/* html[data-${attr}='${current}'] */`);
    }
  }
  const cssText = cssLines.join('\n');

  async function copyCss() {
    try {
      await navigator.clipboard.writeText(cssText);
      setCopied(true);
      setTimeout(() => setCopied(false), 1500);
    } catch {
      /* ignore */
    }
  }

  let lastSection: string | undefined;

  if (hidden) {
    return (
      <button
        type="button"
        onClick={() => toggleHidden(false)}
        className={`fixed bottom-4 left-4 z-50 cursor-pointer rounded-full border px-3 py-1.5 text-[11px] shadow-lg backdrop-blur-md ${
          className ?? ''
        }`}
        style={{
          borderColor: 'rgba(245,185,66,0.45)',
          backgroundColor: 'rgba(12,10,6,0.86)',
          color: '#ffd98a',
        }}
      >
        显示调试
      </button>
    );
  }

  return (
    <div
      className={`fixed bottom-4 left-4 z-50 max-h-[88vh] w-72 overflow-auto rounded-xl border p-3 text-xs shadow-xl backdrop-blur-md ${
        className ?? ''
      }`}
      style={{
        borderColor: 'rgba(245,185,66,0.45)',
        backgroundColor: 'rgba(12,10,6,0.9)',
        color: '#f5e6bd',
      }}
    >
      <div className="mb-2 flex items-center justify-between">
        <span className="font-semibold" style={{ color: '#ffd98a' }}>
          {title}
        </span>
        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={() => toggleHidden(true)}
            className="cursor-pointer rounded border px-1.5 py-0.5 text-[10px]"
            style={{ borderColor: 'rgba(245,185,66,0.4)', color: '#e9cf94' }}
          >
            隐藏
          </button>
          <button
            type="button"
            onClick={reset}
            className="cursor-pointer rounded border px-1.5 py-0.5 text-[10px]"
            style={{ borderColor: 'rgba(245,185,66,0.4)', color: '#e9cf94' }}
          >
            重置
          </button>
        </div>
      </div>

      {controls.map((control) => {
        const disabled = control.disabledWhen?.(values) ?? false;
        const header =
          control.section && control.section !== lastSection ? control.section : null;
        lastSection = control.section;
        const current = values[control.id] ?? '';
        return (
          <div key={control.id} style={{ opacity: disabled ? 0.45 : 1 }}>
            {header && (
              <div
                className="mb-1 mt-2 border-t pt-2 text-[10px] uppercase tracking-wider"
                style={{ borderColor: 'rgba(245,185,66,0.2)', color: '#b9aa84' }}
              >
                {header}
              </div>
            )}
            {control.kind === 'range' ? (
              <label className="mb-1.5 flex items-center gap-2">
                <span className="w-10 shrink-0">{control.label}</span>
                <input
                  type="range"
                  min={control.min}
                  max={control.max}
                  step={control.step ?? 1}
                  value={Number(current)}
                  disabled={disabled}
                  onChange={(e) => updateControl(control, Number(e.target.value))}
                  className="h-1 flex-1 cursor-pointer accent-amber-400"
                />
                <span className="w-10 shrink-0 text-right tabular-nums">
                  {control.format
                    ? control.format(Number(current))
                    : String(current)}
                </span>
              </label>
            ) : (
              <label className="mb-1.5 flex items-center gap-2">
                <span className="w-10 shrink-0">{control.label}</span>
                <select
                  value={String(current)}
                  disabled={disabled}
                  onChange={(e) => updateControl(control, e.target.value)}
                  className="min-w-0 flex-1 rounded border px-2 py-1 text-xs"
                  style={{
                    borderColor: 'rgba(245,185,66,0.4)',
                    backgroundColor: 'rgba(20,15,8,0.9)',
                    color: '#f5e6bd',
                  }}
                >
                  {control.options.map((o) => (
                    <option key={o.value} value={o.value}>
                      {o.label}
                    </option>
                  ))}
                </select>
              </label>
            )}
          </div>
        );
      })}

      {note && (
        <div className="mb-2 mt-2 text-[9px] leading-tight" style={{ color: '#8f8262' }}>
          {note}
        </div>
      )}

      <div className="mt-2 flex items-center gap-2">
        <code className="flex-1 overflow-hidden text-[9px] leading-tight text-[#b9aa84]">
          {controls.length} 项可调
        </code>
        <button
          type="button"
          onClick={copyCss}
          className="cursor-pointer rounded border px-1.5 py-0.5 text-[10px]"
          style={{ borderColor: 'rgba(245,185,66,0.4)', color: '#ffd98a' }}
        >
          {copied ? '已复制' : '复制 CSS'}
        </button>
      </div>
    </div>
  );
}
