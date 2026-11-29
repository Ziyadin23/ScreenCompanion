import { expect, it } from 'vitest';
import manifest from '../../package.json';
import { LINUX_ACTION_NAMES, PLASMA_ACTION_LABELS, linuxCommand } from '../../src/contracts/linux-actions';

it('ships every Linux action in the SC application entry without assigning any keys', () => {
  const desktop = manifest.build.linux.desktop;
  expect(manifest.desktopName).toBe(`${manifest.build.linux.executableName}.desktop`);
  expect(desktop.entry).toEqual({ Actions: `${LINUX_ACTION_NAMES.join(';')};` });
  expect(Object.keys(desktop.desktopActions)).toEqual(LINUX_ACTION_NAMES);
  for (const action of LINUX_ACTION_NAMES) {
    expect(desktop.desktopActions[action]).toEqual({ Name: PLASMA_ACTION_LABELS[action], Exec: linuxCommand(action) });
  }
});
