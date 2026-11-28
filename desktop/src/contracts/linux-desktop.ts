export type LinuxDesktop = 'plasma' | 'hyprland' | 'other';

export function detectLinuxDesktop(env: NodeJS.ProcessEnv): LinuxDesktop {
  const current = env.XDG_CURRENT_DESKTOP?.toLowerCase().split(':').map(value => value.trim()) ?? [];
  if (current.includes('kde') || current.includes('plasma')) return 'plasma';
  if (current.includes('hyprland')) return 'hyprland';
  if (current.some(Boolean)) return 'other';
  const session = (env.XDG_SESSION_DESKTOP || env.DESKTOP_SESSION || '').toLowerCase();
  if (/^(?:kde|plasma)(?:wayland)?$/u.test(session)) return 'plasma';
  if (session === 'hyprland') return 'hyprland';
  if (env.KDE_FULL_SESSION === 'true') return 'plasma';
  if (env.HYPRLAND_INSTANCE_SIGNATURE) return 'hyprland';
  return 'other';
}
