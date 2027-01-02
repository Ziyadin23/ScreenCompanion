import { nativeImage, type NativeImage } from 'electron';
import idleIco from '../../../assets/brand/sc-icon.ico?asset';
import idlePng from '../../../assets/brand/sc-icon-48.png?asset';
import workingIco from '../../../assets/brand/sc-icon-working.ico?asset';
import workingPng from '../../../assets/brand/sc-icon-working-48.png?asset';

/** Windows loads the ICO frame for the display scale. A Linux tray receives one bitmap and scales it down. */
export function createTrayImages(): { idle: NativeImage; working: NativeImage } {
  const [idle, working] = process.platform === 'win32' ? [idleIco, workingIco] : [idlePng, workingPng];
  return { idle: nativeImage.createFromPath(idle), working: nativeImage.createFromPath(working) };
}
