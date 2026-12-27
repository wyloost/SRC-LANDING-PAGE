import React, { useEffect, useId, useRef, useState } from 'react';
import { Check, ChevronDown } from 'lucide-react';

export interface CustomSelectOption {
  value: string;
  label: string;
}

interface CustomSelectProps {
  id: string;
  name: string;
  value: string;
  options: CustomSelectOption[];
  onChange: (value: string) => void;
  className?: string;
}

export function CustomSelect({
  id,
  name,
  value,
  options,
  onChange,
  className = '',
}: CustomSelectProps) {
  const [open, setOpen] = useState(false);
  const [highlightedIndex, setHighlightedIndex] = useState(() =>
    Math.max(
      0,
      options.findIndex((opt) => opt.value === value)
    )
  );
  const containerRef = useRef<HTMLDivElement | null>(null);
  const triggerRef = useRef<HTMLButtonElement | null>(null);
  const listboxId = useId();

  const selectedIndex = options.findIndex((opt) => opt.value === value);
  const selectedOption = selectedIndex >= 0 ? options[selectedIndex] : options[0];

  // Keep highlighted option aligned with selected value whenever menu opens
  useEffect(() => {
    if (open) {
      setHighlightedIndex(selectedIndex >= 0 ? selectedIndex : 0);
    }
  }, [open, selectedIndex]);

  // Close when clicking outside
  useEffect(() => {
    if (!open) return;

    const handlePointerDown = (e: PointerEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };

    document.addEventListener('pointerdown', handlePointerDown);
    return () => document.removeEventListener('pointerdown', handlePointerDown);
  }, [open]);

  const handleSelect = (nextValue: string) => {
    onChange(nextValue);
    setOpen(false);
    triggerRef.current?.focus();
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLButtonElement>) => {
    if (options.length === 0) return;

    switch (e.key) {
      case 'ArrowDown':
        e.preventDefault();
        if (!open) {
          setOpen(true);
        } else {
          setHighlightedIndex((prev) => (prev + 1) % options.length);
        }
        break;
      case 'ArrowUp':
        e.preventDefault();
        if (!open) {
          setOpen(true);
        } else {
          setHighlightedIndex((prev) => (prev - 1 + options.length) % options.length);
        }
        break;
      case 'Home':
        if (open) {
          e.preventDefault();
          setHighlightedIndex(0);
        }
        break;
      case 'End':
        if (open) {
          e.preventDefault();
          setHighlightedIndex(options.length - 1);
        }
        break;
      case 'Enter':
      case ' ':
        e.preventDefault();
        if (!open) {
          setOpen(true);
        } else if (options[highlightedIndex]) {
          handleSelect(options[highlightedIndex].value);
        }
        break;
      case 'Escape':
        if (open) {
          e.preventDefault();
          e.stopPropagation();
          setOpen(false);
        }
        break;
      case 'Tab':
        if (open) {
          setOpen(false);
        }
        break;
      default:
        break;
    }
  };

  const activeDescendantId =
    open && options[highlightedIndex] ? `${listboxId}-opt-${highlightedIndex}` : undefined;

  return (
    <div
      ref={containerRef}
      className={`relative ${open ? 'z-30' : 'z-10'} ${className}`.trim()}
    >
      {/* Keep hidden input so standard form serialization still carries the field value */}
      <input type="hidden" name={name} value={value} />

      <button
        ref={triggerRef}
        id={id}
        type="button"
        role="combobox"
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-controls={listboxId}
        aria-activedescendant={activeDescendantId}
        data-open={open ? 'true' : undefined}
        onClick={() => setOpen((prev) => !prev)}
        onKeyDown={handleKeyDown}
        className="custom-select-trigger w-full pl-4 pr-4 min-h-[48px] rounded-xl type-input flex items-center justify-between gap-3 text-left"
      >
        <span className="truncate min-w-0">{selectedOption?.label ?? ''}</span>
        <ChevronDown
          aria-hidden="true"
          strokeWidth={1.9}
          className="custom-select-chevron w-4 h-4 shrink-0"
        />
      </button>

      {open && (
        <ul
          id={listboxId}
          role="listbox"
          tabIndex={-1}
          aria-labelledby={id}
          className="custom-select-menu absolute left-0 right-0 top-[calc(100%+8px)] rounded-xl p-1.5"
        >
          {options.map((opt, idx) => {
            const isSelected = opt.value === value;
            const isHighlighted = idx === highlightedIndex;
            return (
              <li
                key={opt.value}
                id={`${listboxId}-opt-${idx}`}
                role="option"
                aria-selected={isSelected}
                data-selected={isSelected ? 'true' : undefined}
                data-highlighted={isHighlighted ? 'true' : undefined}
                onMouseEnter={() => setHighlightedIndex(idx)}
                onMouseDown={(e) => {
                  // Prevent losing focus before selection registers
                  e.preventDefault();
                }}
                onClick={() => handleSelect(opt.value)}
                className="custom-select-option type-input flex items-center justify-between gap-2.5 px-3 py-2.5 rounded-[8px] cursor-pointer"
              >
                <span className="truncate min-w-0">{opt.label}</span>
                {isSelected && (
                  <Check
                    aria-hidden="true"
                    className="w-4 h-4 shrink-0"
                    style={{ color: 'var(--accent-text)' }}
                  />
                )}
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
