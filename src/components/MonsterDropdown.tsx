import React, { useEffect, useMemo, useRef, useState } from 'react';

export interface DropdownOption {
  value: string;
  label: string;
  meta?: string;
}

interface MonsterDropdownProps {
  id?: string;
  value: string;
  options: DropdownOption[];
  onChange: (value: string) => void;
  searchable?: boolean;
  searchPlaceholder?: string;
  emptyText?: string;
}

export const MonsterDropdown: React.FC<MonsterDropdownProps> = ({
  id,
  value,
  options,
  onChange,
  searchable = false,
  searchPlaceholder = '快速搜尋動作...',
  emptyText = '找不到符合的項目',
}) => {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState('');
  const rootRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (!open) return;
    const onOutside = (e: MouseEvent) => {
      if (rootRef.current && !rootRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    document.addEventListener('mousedown', onOutside);
    return () => document.removeEventListener('mousedown', onOutside);
  }, [open]);

  const selected = useMemo(
    () => options.find(o => o.value === value) || options[0],
    [options, value]
  );

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    const list = q
      ? options.filter(
          o =>
            o.label.toLowerCase().includes(q) ||
            o.value.toLowerCase().includes(q) ||
            (o.meta && o.meta.toLowerCase().includes(q))
        )
      : options;
    return list.slice(0, 60);
  }, [options, query]);

  return (
    <div ref={rootRef} className={`m-dd ${open ? 'is-open' : ''}`} id={id}>
      <button
        type="button"
        className="m-dd-trigger"
        onClick={() => setOpen(o => !o)}
      >
        <span style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
          {selected ? selected.label : '請選擇'}
        </span>
        <svg className="m-dd-arrow" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.8">
          <path d="M6 9l6 6 6-6" />
        </svg>
      </button>
      <div className="m-dd-menu">
        <div className="m-dd-inner">
          <div className="m-dd-box">
            {searchable && (
              <input
                type="search"
                className="m-dd-search"
                value={query}
                onChange={e => setQuery(e.target.value)}
                placeholder={searchPlaceholder}
              />
            )}
            <div className="m-dd-list">
              {filtered.length > 0 ? (
                filtered.map(opt => (
                  <button
                    key={opt.value}
                    type="button"
                    className={`m-dd-opt ${opt.value === value ? 'is-selected' : ''}`}
                    onClick={() => {
                      onChange(opt.value);
                      setOpen(false);
                      setQuery('');
                    }}
                  >
                    <span style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{opt.label}</span>
                    {opt.meta && (
                      <span style={{ fontSize: 12, color: 'var(--ink-soft)', flexShrink: 0, marginLeft: 8 }}>
                        {opt.meta}
                      </span>
                    )}
                  </button>
                ))
              ) : (
                <div style={{ padding: 10, textAlign: 'center', fontSize: 13, color: 'var(--ink-soft)', fontWeight: 700 }}>
                  {emptyText}
                </div>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
