import { describe, expect, it } from 'vitest';
import sharp from 'sharp';
import { checkedWebp, webpSize } from '../apps/api/src/logo';

const image = (width: number, height: number) =>
  sharp({ create: { width, height, channels: 3, background: '#e2136e' } });

describe('provider logos without sharp', () => {
  it('reads the size of lossy and lossless WebP files', async () => {
    const lossy = await image(64, 40).webp().toBuffer();
    const lossless = await image(97, 33).webp({ lossless: true }).toBuffer();
    expect(webpSize(lossy)).toEqual({ width: 64, height: 40 });
    expect(webpSize(lossless)).toEqual({ width: 97, height: 33 });
    expect(webpSize(await image(10, 10).png().toBuffer())).toBeNull();
  });
  it('accepts small WebP logos and refuses others', async () => {
    const small = await image(128, 128).webp().toBuffer();
    await expect(checkedWebp(small)).resolves.toBe(small);
    await expect(
      checkedWebp(await image(300, 100).webp().toBuffer()),
    ).rejects.toThrow();
    await expect(
      checkedWebp(await image(64, 64).png().toBuffer()),
    ).rejects.toThrow();
  });
});
