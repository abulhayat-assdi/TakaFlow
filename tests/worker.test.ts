import { describe, expect, it } from 'vitest';
import { serveBuiltFile } from '../apps/api/src/worker';

const assets = (body: string, type: string, status = 200) => ({
  fetch: async () =>
    new Response(body, { status, headers: { 'content-type': type } }),
});
const request = new Request('https://takaflow.example/assets/index.abc.js');

describe('built files on Cloudflare', () => {
  it('passes a real script through', async () => {
    const res = await serveBuiltFile(
      request,
      assets('export{}', 'text/javascript'),
    );
    expect(res.status).toBe(200);
    expect(await res.text()).toBe('export{}');
  });
  it('never answers a missing file with the app page', async () => {
    const res = await serveBuiltFile(
      request,
      assets('<!doctype html>', 'text/html'),
    );
    expect(res.status).toBe(404);
    expect(res.headers.get('cache-control')).toBe('no-store');
  });
  it('does not keep a 404 either', async () => {
    const res = await serveBuiltFile(request, assets('', 'text/plain', 404));
    expect(res.status).toBe(404);
    expect(res.headers.get('cache-control')).toBe('no-store');
  });
});
