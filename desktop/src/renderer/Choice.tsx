import { useEffect, useId, useLayoutEffect, useRef, useState } from 'react';
import type { KeyboardEvent } from 'react';
import { Icon } from './Icon';
import { VStack } from '@astryxdesign/core/Layout';
import { Text } from '@astryxdesign/core/Text';

interface ChoiceProps {
  label: string; value: string; options: readonly string[]; onChange: (value: string) => void;
  editable?: boolean; disabled?: boolean; display?: (value: string) => string;
  id?: string; describedBy?: string; invalid?: boolean; autoFocus?: boolean; inlineList?: boolean;
}

const nearestScrollContainer = { block: 'nearest', container: 'nearest' } as const;

/** DOM-only popup: all options remain inside the protected Electron window. */
export function Choice({ label, value, options, onChange, editable = false, disabled = false, display = (v) => v,
  id: suppliedId, describedBy, invalid = false, autoFocus = false, inlineList = false }: ChoiceProps) {
  const generatedId = useId();
  const id = suppliedId ?? generatedId;
  const root = useRef<HTMLDivElement>(null);
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(0);
  const [above, setAbove] = useState(false);
  function matchingOptions(query: string) {
    const normalized = query.toLowerCase();
    return editable ? options.filter((option) => option.toLowerCase().includes(normalized)) : options;
  }
  const shown = matchingOptions(value);
  const choices = shown.length ? shown : options;
  const activeOption = choices[active];
  // A list appearing under a stationary pointer should not select a suggestion.
  const highlightOnMouseMove = inlineList || editable;
  useLayoutEffect(() => {
    if (!open || !inlineList) return;
    const reveal = () => {
      root.current?.scrollIntoView?.(nearestScrollContainer);
      const list = root.current?.querySelector('[role="listbox"]');
      // The setup form's scroll padding can leave the bottom of the larger choice group clipped.
      list?.scrollIntoView?.(nearestScrollContainer);
      list?.querySelector('[role="option"].active')?.scrollIntoView?.(nearestScrollContainer);
    };
    reveal();
    window.addEventListener('resize', reveal);
    return () => window.removeEventListener('resize', reveal);
  }, [open, inlineList]);
  useEffect(() => {
    if (open) document.getElementById(`${id}-${active}`)?.scrollIntoView?.(inlineList ? nearestScrollContainer : { block: 'nearest' });
  }, [id, active, open, inlineList]);
  useEffect(() => { if (disabled) setOpen(false); }, [disabled]);
  function show(query = value) {
    if (disabled) return;
    if (!inlineList) setAbove((root.current?.getBoundingClientRect().bottom ?? 0) + 210 > window.innerHeight);
    const matches = matchingOptions(query);
    const exactMatch = matches.indexOf(query);
    // Keep unlisted text unless the user highlights a suggestion.
    setActive(editable ? exactMatch : Math.max(0, exactMatch));
    setOpen(true);
  }
  function select(option: string) { if (!disabled) onChange(option); setOpen(false); }
  function keyDown(event: KeyboardEvent) {
    if (disabled) return;
    if (['ArrowDown', 'ArrowUp', 'Home', 'End'].includes(event.key) && (!editable || open || event.key.startsWith('Arrow'))) {
      event.preventDefault();
      const lastIndex = choices.length - 1;
      if (!open) {
        show();
        if (editable && !shown.includes(value) && lastIndex >= 0) setActive(event.key === 'ArrowUp' ? lastIndex : 0);
      } else if (lastIndex >= 0) {
        setActive((index) => {
          if (event.key === 'Home') return 0;
          if (event.key === 'End') return lastIndex;
          if (event.key === 'ArrowDown') return index >= lastIndex ? 0 : index + 1;
          return index <= 0 ? lastIndex : index - 1;
        });
      }
    } else if (event.key === 'Escape' && open) {
      event.preventDefault(); event.stopPropagation(); setOpen(false);
    } else if (event.key === 'Enter' && open) {
      event.preventDefault(); event.stopPropagation();
      if (activeOption) select(activeOption);
      else setOpen(false);
    } else if (event.key === ' ' && !editable) { event.preventDefault(); if (open && choices[active]) select(choices[active]); else show(); }
    else if (event.key === 'Tab') setOpen(false);
    else if (!editable && event.key.length === 1 && !event.ctrlKey && !event.altKey && !event.metaKey) {
      const index = choices.findIndex((option) => display(option).toLowerCase().startsWith(event.key.toLowerCase()));
      if (index >= 0) { event.preventDefault(); setActive(index); if (!open) onChange(choices[index]!); }
    }
  }
  const aria = { 'aria-label': label, 'aria-expanded': open && !disabled, 'aria-controls': open && !disabled ? `${id}-list` : undefined,
    'aria-activedescendant': open && !disabled && activeOption ? `${id}-${active}` : undefined,
    'aria-autocomplete': editable ? 'list' as const : 'none' as const, 'aria-describedby': describedBy, 'aria-invalid': invalid };
  return <VStack className={`choice ${inlineList ? 'choice-inline' : above ? 'choice-above' : ''}`} ref={root} onKeyDown={keyDown}
    onBlur={(event) => { if (!event.currentTarget.contains(event.relatedTarget as Node | null)) setOpen(false); }}>
    <label id={`${id}-label`} htmlFor={id}>{label}</label>
    <VStack className="choice-control">
      {editable ? <input id={id} role="combobox" {...aria} value={value} maxLength={160} disabled={disabled} autoFocus={autoFocus}
        autoComplete="off" spellCheck={false} onChange={(event) => { onChange(event.target.value); show(event.target.value); }} /> :
        <button id={id} type="button" role="combobox" {...aria} disabled={disabled} autoFocus={autoFocus} onClick={() => open ? setOpen(false) : show()}>{display(value)}</button>}
      {editable && <button type="button" className="choice-toggle" aria-label={`${label} suggestions`} disabled={disabled}
        tabIndex={-1} onMouseDown={(event) => event.preventDefault()} onClick={() => {
          root.current?.querySelector('input')?.focus();
          if (open) setOpen(false); else show();
        }}><Icon name="chevron" /></button>}
      {!editable && <Text className="choice-arrow" aria-hidden="true"><Icon name="chevron" /></Text>}
    </VStack>
    {open && !disabled && <VStack id={`${id}-list`} role="listbox" aria-label={label} className="choice-list">
      {choices.map((option, index) => <VStack key={option} id={`${id}-${index}`} role="option" aria-selected={option === value}
        className={active === index ? 'active' : ''} onMouseDown={(event) => event.preventDefault()}
        onMouseEnter={highlightOnMouseMove ? undefined : () => setActive(index)}
        onMouseMove={highlightOnMouseMove ? () => setActive(index) : undefined}
        onClick={() => select(option)}>{display(option)}</VStack>)}
    </VStack>}
  </VStack>;
}
