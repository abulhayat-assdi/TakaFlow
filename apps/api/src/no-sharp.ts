// Stands in for sharp in the Cloudflare build, where native modules can't run.
export default function sharp(): never {
  throw new Error('sharp is not available on Cloudflare Workers');
}
