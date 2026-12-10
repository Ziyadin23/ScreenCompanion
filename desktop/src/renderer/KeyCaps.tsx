import type { HotkeyBinding } from '../contracts';
import { formatShortcut } from './shortcuts';

/**
 * Shows a shortcut as key caps while its text stays "Ctrl+Shift+S" for copying and screen readers.
 * Astryx Kbd would upper-case key names such as "Page Up" and replace Enter with a symbol.
 */
export function KeyCaps({ binding, keys }: { binding?: HotkeyBinding; keys?: string }) {
  const parts = (keys ?? (binding ? formatShortcut(binding) : '')).split('+');
  return <span className="key-caps">{parts.map((part, index) => <span key={`${part}:${index}`} className="key-cap-part">
    {index > 0 && <span className="key-cap-plus">+</span>}<kbd>{part}</kbd>
  </span>)}</span>;
}
