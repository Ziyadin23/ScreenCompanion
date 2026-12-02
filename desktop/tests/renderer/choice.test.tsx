// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { Choice } from '../../src/renderer/Choice';

afterEach(cleanup);

describe('non-editable Choice typeahead', () => {
  const options = ['Answer', 'Brief', 'Summarize'] as const;

  function mount(value = 'Answer') {
    const onChange = vi.fn();
    render(<Choice label="Answer mode" value={value} options={options} onChange={onChange} />);
    return { onChange, combo: screen.getByRole('combobox', { name: 'Answer mode' }) };
  }

  it('keeps the selection and default behavior for Ctrl, Alt, and Meta shortcuts', () => {
    const { onChange, combo } = mount('Answer');
    for (const modifiers of [{ ctrlKey: true }, { altKey: true }, { metaKey: true }] as const) {
      const event = fireEvent.keyDown(combo, { key: 's', ...modifiers });
      expect(event).toBe(true);
      expect(onChange).not.toHaveBeenCalled();
      expect(combo.textContent).toBe('Answer');
    }
  });

  it('still selects by plain character typeahead when the popup is closed', () => {
    const { onChange, combo } = mount('Answer');
    fireEvent.keyDown(combo, { key: 's' });
    expect(onChange).toHaveBeenCalledExactlyOnceWith('Summarize');
  });
});
