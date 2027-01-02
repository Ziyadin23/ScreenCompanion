// Renders the SVG sources in assets/brand/source to the PNG and ICO files of the app, the packages and GitHub.
import { readFile, writeFile } from 'node:fs/promises';
import { chromium } from '@playwright/test';

const brand = new URL('../../assets/brand/', import.meta.url);
const sizes = [16, 20, 24, 28, 32, 40, 48, 64, 128, 256];
const pixelFitted = [16, 20, 24, 28, 32];
const paper = '#F9F9F7';
const blue = '#9AB9ED';

const browser = await chromium.launch();
const page = await browser.newPage();

async function render(svg, width, height = width) {
  const { png, rgba } = await page.evaluate(async ({ svg, width, height }) => {
    const { document, Image } = globalThis;
    const image = new Image();
    image.src = `data:image/svg+xml,${encodeURIComponent(svg)}`;
    await image.decode();
    const canvas = document.createElement('canvas');
    canvas.width = width;
    canvas.height = height;
    const context = canvas.getContext('2d');
    context.drawImage(image, 0, 0, width, height);
    // Only the bitmap frames of an ICO need the raw pixels.
    return { png: canvas.toDataURL('image/png').split(',')[1], rgba: width < 256 ? [...context.getImageData(0, 0, width, height).data] : [] };
  }, { svg, width, height });
  return { size: width, png: Buffer.from(png, 'base64'), rgba: Buffer.from(rgba) };
}

const source = name => readFile(new URL(`source/${name}.svg`, brand), 'utf8');
async function icon(size, working = false) {
  const svg = await source(pixelFitted.includes(size) ? `icon-${size}` : 'icon');
  return render(working ? svg.replace(paper, blue) : svg, size);
}

/** One 32-bit bitmap frame: header, rows from bottom to top in BGRA, then the 1-bit transparency mask. */
function bitmapFrame({ size, rgba }) {
  const maskRow = Math.ceil(size / 32) * 4;
  const pixels = size * size * 4;
  const frame = Buffer.alloc(40 + pixels + maskRow * size);
  frame.writeUInt32LE(40, 0);
  frame.writeInt32LE(size, 4);
  frame.writeInt32LE(size * 2, 8);
  frame.writeUInt16LE(1, 12);
  frame.writeUInt16LE(32, 14);
  frame.writeUInt32LE(pixels + maskRow * size, 20);
  for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) {
    const from = (y * size + x) * 4;
    const row = size - 1 - y;
    const to = 40 + (row * size + x) * 4;
    frame.set([rgba[from + 2], rgba[from + 1], rgba[from], rgba[from + 3]], to);
    if (!rgba[from + 3]) frame[40 + pixels + row * maskRow + (x >> 3)] |= 0x80 >> (x & 7);
  }
  return frame;
}

/** Windows reads a PNG frame at 256 px. The smaller frames are bitmaps, which NSIS and older tools also read. */
function ico(images) {
  const frames = images.map(image => image.size === 256 ? image.png : bitmapFrame(image));
  const directory = Buffer.alloc(6 + frames.length * 16);
  directory.writeUInt16LE(1, 2);
  directory.writeUInt16LE(frames.length, 4);
  let offset = directory.length;
  frames.forEach((frame, index) => {
    const entry = 6 + index * 16;
    directory[entry] = directory[entry + 1] = images[index].size % 256;
    directory.writeUInt16LE(1, entry + 4);
    directory.writeUInt16LE(32, entry + 6);
    directory.writeUInt32LE(frame.length, entry + 8);
    directory.writeUInt32LE(offset, entry + 12);
    offset += frame.length;
  });
  return Buffer.concat([directory, ...frames]);
}

/** Shows every frame at its real size, idle and working, on a light and a dark desktop. */
async function contactSheet(...rows) {
  const row = images => `<p>${images.map(({ png }) => `<img src="data:image/png;base64,${png.toString('base64')}">`).join('')}</p>`;
  const desktops = ['#FFFFFF', '#202124'].map(color => `<section style="background:${color}">${rows.map(row).join('')}</section>`);
  await page.setViewportSize({ width: 1000, height: 1208 });
  await page.setContent(`<style>body{margin:0}section{padding:24px}p{display:flex;align-items:end;gap:24px;margin:0;padding:12px 0}</style>${desktops.join('')}`);
  return page.screenshot();
}

async function write(name, data) {
  await writeFile(new URL(name, brand), data);
  console.log(`${String(data.length).padStart(8)}  assets/brand/${name}`);
}

try {
  const idle = await Promise.all(sizes.map(size => icon(size)));
  const working = await Promise.all(sizes.map(size => icon(size, true)));
  await write('sc-icon.png', (await icon(1024)).png);
  for (const size of [512, 48, 32]) await write(`sc-icon-${size}.png`, (await icon(size)).png);
  await write('sc-icon.ico', ico(idle));
  await write('sc-icon-working-48.png', (await icon(48, true)).png);
  // The working state exists only in the tray, which never asks for more than 48 px.
  await write('sc-icon-working.ico', ico(working.filter(({ size }) => size <= 48)));
  await write('sc-icon-180.png', (await render(await source('icon-touch'), 180)).png);
  await write('social-preview.png', (await render(await source('social-preview'), 1280, 640)).png);
  await write('sc-icon-preview.png', await contactSheet(idle, working));
} finally { await browser.close(); }
