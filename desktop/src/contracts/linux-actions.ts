import type { DesktopAction, LinuxDesktop } from './index';

export const LINUX_ACTIONS: Record<DesktopAction, string> = {
  capture: 'Capture and answer.',
  input: 'Open or focus Question.',
  'input-with-screenshot': 'Open Question, or send your draft with a screenshot if the question field has focus.',
  settings: 'Open Settings.',
  visibility: 'Show or hide SC.',
  test: 'Open or close the capture test.',
  exit: 'Exit SC.'
};

export const LINUX_ACTION_NAMES = Object.keys(LINUX_ACTIONS) as DesktopAction[];

export const PLASMA_ACTION_LABELS: Record<DesktopAction, string> = {
  capture: 'Capture and answer',
  input: 'Open Question',
  'input-with-screenshot': 'Question with screenshot',
  settings: 'Open Settings',
  visibility: 'Show or hide SC',
  test: 'Capture test',
  exit: 'Exit SC'
};

export function linuxCommand(action: DesktopAction): string {
  return `/opt/SC/io.github.ziyadin23.sc --action=${action}`;
}

export const LINUX_CONTROL_NOTICE = 'In Question, Enter sends text only. Reopen SC to restore a hidden window. SC windows can appear in recordings.';

export function linuxCaptureTestText(desktop?: LinuxDesktop): string {
  const shortcut = desktop === 'plasma' ? `your ${PLASMA_ACTION_LABELS.test} shortcut` : 'the --action=test command';
  return `SC windows can appear in recordings and screen shares on Linux. Check the actual recording or received stream.\n\nPress Esc or use ${shortcut} to hide this panel.`;
}

export const PLASMA_SHORTCUT_GUIDANCE = 'Open System Settings → Keyboard → Shortcuts. If SC is missing, choose Add New → Application and select SC. Expand an action, choose Add under Custom shortcuts, and press your keys. Select Apply to save your shortcuts.';

export function linuxShortcutHelp(desktop: LinuxDesktop = 'hyprland'): string {
  const guidance = desktop === 'plasma' ? PLASMA_SHORTCUT_GUIDANCE
    : desktop === 'hyprland' ? 'Use the panel controls or bind these SC launch arguments in Hyprland.'
    : 'Use the panel controls or bind the SC launch commands in your desktop’s shortcut settings. Copy full commands in SC Settings → Commands.';
  const actions = LINUX_ACTION_NAMES.map(action => {
    if (desktop !== 'plasma') return `--action=${action} — ${LINUX_ACTIONS[action]}`;
    return action === 'input-with-screenshot' ? `${PLASMA_ACTION_LABELS[action]} — ${LINUX_ACTIONS[action]}` : PLASMA_ACTION_LABELS[action];
  });
  return [guidance, actions.join('\n'), LINUX_CONTROL_NOTICE].join('\n\n');
}
