import React, { useEffect, useRef, useState } from 'react';

/**
 * Sanitizes a raw numeric string:
 * - Strips non-numeric characters (keeps at most one decimal point if `allowDecimal`).
 * - Disallows leading zeros before another digit (e.g. "045" -> "45", "00" -> "0", "00.5" -> "0.5").
 * - Allows "0", "0.", "0.5", and temporary empty string "" while editing.
 */
export function sanitizeNumericInput(raw: string, allowDecimal: boolean): string {
  if (!raw) return '';
  let cleaned = allowDecimal
    ? raw.replace(/[^0-9.]/g, '')
    : raw.replace(/[^0-9]/g, '');

  if (allowDecimal) {
    const firstDot = cleaned.indexOf('.');
    if (firstDot !== -1) {
      cleaned = cleaned.slice(0, firstDot + 1) + cleaned.slice(firstDot + 1).replace(/\./g, '');
    }
    if (cleaned.startsWith('.')) {
      cleaned = `0${cleaned}`;
    }
  }

  // Strip redundant leading zeros (keep "0" and "0.xxx")
  cleaned = cleaned.replace(/^0+(?=\d)/, '');
  return cleaned;
}

export interface SmartNumberInputProps
  extends Omit<React.InputHTMLAttributes<HTMLInputElement>, 'type' | 'value' | 'onChange'> {
  value: string | number;
  allowDecimal?: boolean;
  /** Value emitted when user leaves the input empty (defaults to "0"). */
  emptyFallback?: string;
  min?: number;
  max?: number;
  onValueChange: (next: string) => void;
}

/**
 * Mobile-friendly numeric input:
 * 1. Never produces leading zeros like "045" (except "0" / "0.x").
 * 2. Focus-replace: focusing then typing a digit overwrites the existing value immediately
 *    without requiring the user to backspace first (even on Android keyboards that clear selection).
 */
export const SmartNumberInput: React.FC<SmartNumberInputProps> = ({
  value,
  allowDecimal = false,
  emptyFallback = '0',
  min,
  max,
  onValueChange,
  onFocus,
  onBlur,
  ...rest
}) => {
  const propStr = value === null || value === undefined ? '' : String(value);
  const [text, setText] = useState<string>(() => sanitizeNumericInput(propStr, allowDecimal));
  const focusedRef = useRef(false);
  const freshFocusRef = useRef(false);
  const inputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    if (!focusedRef.current) {
      setText(sanitizeNumericInput(propStr, allowDecimal));
    }
  }, [propStr, allowDecimal]);

  const applyAndEmit = (nextRaw: string) => {
    let next = sanitizeNumericInput(nextRaw, allowDecimal);
    if (next !== '' && max !== undefined) {
      const n = Number(next);
      if (Number.isFinite(n) && n > max) next = String(max);
    }
    setText(next);
    onValueChange(next);
  };

  // Native beforeinput catches digit entry on Android/desktop before cursor insertion happens
  useEffect(() => {
    const el = inputRef.current;
    if (!el) return;
    const handleBeforeInput = (e: InputEvent) => {
      if (!freshFocusRef.current) return;
      if (e.inputType === 'insertText' || e.inputType === 'insertCompositionText') {
        const data = e.data || '';
        const sanitizedChunk = sanitizeNumericInput(data, allowDecimal);
        if (sanitizedChunk !== '') {
          e.preventDefault();
          freshFocusRef.current = false;
          applyAndEmit(sanitizedChunk);
          // Move caret to end on next frame
          requestAnimationFrame(() => {
            if (inputRef.current) {
              const len = inputRef.current.value.length;
              try {
                inputRef.current.setSelectionRange(len, len);
              } catch {
                // ignore
              }
            }
          });
        }
      } else {
        freshFocusRef.current = false;
      }
    };
    el.addEventListener('beforeinput', handleBeforeInput as EventListener);
    return () => el.removeEventListener('beforeinput', handleBeforeInput as EventListener);
  });

  return (
    <input
      {...rest}
      ref={inputRef}
      type="text"
      inputMode={allowDecimal ? 'decimal' : 'numeric'}
      autoComplete="off"
      value={text}
      onFocus={(e) => {
        focusedRef.current = true;
        freshFocusRef.current = true;
        const target = e.currentTarget;
        requestAnimationFrame(() => {
          try {
            target.select();
          } catch {
            // ignore
          }
        });
        onFocus?.(e);
      }}
      onBlur={(e) => {
        focusedRef.current = false;
        freshFocusRef.current = false;
        let finalStr = sanitizeNumericInput(text, allowDecimal);
        if (finalStr === '' || finalStr === '.' || finalStr === '0.') {
          finalStr = emptyFallback;
        } else if (finalStr.endsWith('.')) {
          finalStr = finalStr.slice(0, -1) || emptyFallback;
        }
        if (finalStr !== '' && min !== undefined) {
          const n = Number(finalStr);
          if (Number.isFinite(n) && n < min) finalStr = String(min);
        }
        if (finalStr !== '' && max !== undefined) {
          const n = Number(finalStr);
          if (Number.isFinite(n) && n > max) finalStr = String(max);
        }
        setText(finalStr);
        onValueChange(finalStr);
        onBlur?.(e);
      }}
      onChange={(e) => {
        const raw = e.target.value;
        // Fallback for synthetic/non-beforeinput changes while freshFocus is active
        if (freshFocusRef.current) {
          freshFocusRef.current = false;
          if (raw.length > text.length && text.length > 0) {
            if (raw.startsWith(text)) {
              applyAndEmit(raw.slice(text.length));
              return;
            }
            if (raw.endsWith(text)) {
              applyAndEmit(raw.slice(0, raw.length - text.length));
              return;
            }
          }
        }
        applyAndEmit(raw);
      }}
    />
  );
};
