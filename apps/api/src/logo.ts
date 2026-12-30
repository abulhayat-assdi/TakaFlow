/** Provider logos are stored as small WebP files, at most 128 by 128 pixels. */
export type LogoEncoder = (bytes: Uint8Array) => Promise<Uint8Array>;

// On a server, sharp converts any PNG, JPEG or WebP upload. It is loaded only when needed,
// so the Cloudflare build, which has no native modules, never touches it.
let encoder: LogoEncoder = async (bytes) => {
  const { default: sharp } = await import('sharp');
  const image = sharp(bytes, { limitInputPixels: 4_000_000, failOn: 'error' });
  if (!['png', 'jpeg', 'webp'].includes((await image.metadata()).format ?? ''))
    throw new Error('Unsupported image');
  return image
    .resize(128, 128, { fit: 'inside', withoutEnlargement: true })
    .webp({ quality: 75 })
    .toBuffer();
};
export function useLogoEncoder(next: LogoEncoder) {
  encoder = next;
}
export const encodeLogo = (bytes: Uint8Array) => encoder(bytes);

/** Size of a WebP image, read from its header, or null when it isn't one. */
export function webpSize(b: Uint8Array) {
  const text = (from: number, to: number) =>
    String.fromCharCode(...b.subarray(from, to));
  if (b.length < 30 || text(0, 4) !== 'RIFF' || text(8, 12) !== 'WEBP')
    return null;
  const chunk = text(12, 16);
  if (chunk === 'VP8 ')
    return {
      width: (b[26]! | (b[27]! << 8)) & 0x3fff,
      height: (b[28]! | (b[29]! << 8)) & 0x3fff,
    };
  if (chunk === 'VP8L' && b[20] === 0x2f)
    return {
      width: 1 + (((b[22]! & 0x3f) << 8) | b[21]!),
      height: 1 + (((b[24]! & 0x0f) << 10) | (b[23]! << 2) | (b[22]! >> 6)),
    };
  if (chunk === 'VP8X')
    return {
      width: 1 + (b[24]! | (b[25]! << 8) | (b[26]! << 16)),
      height: 1 + (b[27]! | (b[28]! << 8) | (b[29]! << 16)),
    };
  return null;
}

/** Without sharp, the browser makes the WebP; the server only checks it. */
export const checkedWebp: LogoEncoder = async (bytes) => {
  const size = webpSize(bytes);
  if (!size || size.width > 128 || size.height > 128 || bytes.length > 25600)
    throw new Error('Logo must be a WebP of at most 128 pixels');
  return bytes;
};
