import { describe, expect, it, vi } from 'vitest';
import { defaultSettings } from '../../src/contracts/defaults';
import { detectLinuxDesktop } from '../../src/contracts/linux-desktop';
import { createLinuxPlatform } from '../../src/platform';

function fixture(argv: string[] = []) {
  let secondInstance: ((event: unknown, argv: string[]) => void) | undefined;
  const app = { requestSingleInstanceLock: () => true,
    on: (_name: 'second-instance', listener: typeof secondInstance) => { secondInstance = listener; },
    removeListener: () => { secondInstance = undefined; } };
  const crop = vi.fn(() => ({ toJPEG: () => Buffer.from('synthetic-crop') }));
  const image = { isEmpty: () => false, getSize: () => ({ width: 1000, height: 500 }), crop };
  const platform = createLinuxPlatform({ app, argv, capture: async () => ({ jpeg: Buffer.from('synthetic-frame'), bounds: { x: 0, y: 0, width: 1000, height: 500 } }),
    imageFromBuffer: () => image, cryptor: { protectData: data => data, unprotectData: data => data },
    transport: { send: async () => ({ status: 200, headers: {}, body: Buffer.alloc(0) }) } });
  return { platform, crop, launch: (args: string[]) => secondInstance?.(null, args) };
}

describe('Linux platform behavior with synthetic desktop boundaries', () => {
  it.each([
    [{ XDG_CURRENT_DESKTOP: 'kDe:Plasma', HYPRLAND_INSTANCE_SIGNATURE: 'stale' }, 'plasma'],
    [{ XDG_CURRENT_DESKTOP: 'Hyprland', KDE_FULL_SESSION: 'true' }, 'hyprland'],
    [{ XDG_CURRENT_DESKTOP: 'GNOME', HYPRLAND_INSTANCE_SIGNATURE: 'stale' }, 'other'],
    [{ DESKTOP_SESSION: 'plasmawayland' }, 'plasma'],
    [{ HYPRLAND_INSTANCE_SIGNATURE: 'current' }, 'hyprland'],
    [{}, 'other']
  ])('recognizes the desktop for %j', (env, desktop) => expect(detectLinuxDesktop(env)).toBe(desktop));
  it('leaves a cold Exit launch without starting the application', async () => {
    const f = fixture(['sc', '--action=exit']);
    await expect(f.platform.acquireInstance(() => {})).resolves.toBe(false);
  });
  it('treats cold visibility as opening SC and sends later actions only once', async () => {
    const f = fixture(['sc', '--action=visibility']), action = vi.fn();
    await expect(f.platform.acquireInstance(() => {})).resolves.toBe(true);
    f.platform.startActionDispatch?.(action);
    expect(action).not.toHaveBeenCalled();
    f.launch(['sc', '--action=capture']);
    f.launch(['sc', '--action=visibility']);
    f.launch(['sc', '--action=exit']);
    f.platform.startActionDispatch?.(action);
    expect(action.mock.calls).toEqual([['capture'], ['visibility'], ['exit']]);
  });
  it('routes the explicit screenshot shortcut separately from a custom focus-only input action', async () => {
    const f = fixture(), action = vi.fn(); await f.platform.acquireInstance(() => {});
    f.launch(['sc', '--action=input-with-screenshot']);
    const settings = defaultSettings('synthetic');
    settings.Capture = settings.Visibility = { Key: 123, Modifiers: 0 };
    await f.platform.applyShortcuts(settings, false, action); f.platform.startActionDispatch?.(action);
    expect(action).toHaveBeenCalledExactlyOnceWith('input-with-screenshot');
    f.launch(['sc', '--action=input']); expect(action).toHaveBeenLastCalledWith('input'); f.platform.dispose();
  });
  it('restores a duplicate launch and queues a compositor action until initialization completes', async () => {
    const f = fixture(), activate = vi.fn(), action = vi.fn();
    expect(await f.platform.acquireInstance(activate)).toBe(true);
    f.launch(['sc', '--action=capture']); f.launch(['sc']);
    expect(activate).not.toHaveBeenCalled(); expect(action).not.toHaveBeenCalled();
    await f.platform.applyShortcuts(defaultSettings('synthetic'), false, action);
    expect(action).not.toHaveBeenCalled(); f.platform.startActionDispatch?.(action);
    expect(action).toHaveBeenCalledExactlyOnceWith('capture');
    expect(action).toHaveBeenCalledBefore(activate);
    f.platform.dispose(); f.launch(['sc']); expect(activate).toHaveBeenCalledOnce();
  });
  it('crops the selected frame using the existing floor/ceiling pixel contract', async () => {
    const f = fixture();
    expect(await f.platform.crop(Buffer.from('synthetic-jpeg'), { x: .125, y: .25, width: .25, height: .25 })).toEqual(Buffer.from('synthetic-crop'));
    expect(f.crop).toHaveBeenCalledWith({ x: 125, y: 125, width: 250, height: 125 });
    await expect(f.platform.crop(Buffer.from('synthetic-jpeg'), { x: .9, y: 0, width: .2, height: 1 })).rejects.toThrow();
  });
});
