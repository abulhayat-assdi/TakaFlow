// Cloudflare Workers entry. The web app is served from static assets; only
// /api, /billing, /health and /assets reach this code (see wrangler.jsonc).
import { configuredRuntime } from './runtime';
import { connectEachRequest } from './db';
import { checkedWebp, useLogoEncoder } from './logo';

type Fetcher = { fetch(request: Request): Promise<Response> };
type Env = { HYPERDRIVE: { connectionString: string }; ASSETS: Fetcher };
let app: ReturnType<typeof configuredRuntime> | undefined;

// A built file that is missing must never be answered with the app's page: the
// /assets rule in _headers would let browsers and Cloudflare keep that page for a
// year under the file's name, and the app would stay blank.
export async function serveBuiltFile(request: Request, assets: Fetcher) {
  const response = await assets.fetch(request);
  const type = response.headers.get('content-type') ?? '';
  if (response.ok && !type.startsWith('text/html')) return response;
  return new Response('Not found', {
    status: 404,
    headers: { 'cache-control': 'no-store', 'content-type': 'text/plain' },
  });
}

export default {
  fetch(request: Request, env: Env, ctx: unknown) {
    if (new URL(request.url).pathname.startsWith('/assets/')) {
      return serveBuiltFile(request, env.ASSETS);
    }
    connectEachRequest(env.HYPERDRIVE.connectionString);
    useLogoEncoder(checkedWebp);
    app ??= configuredRuntime();
    return app.fetch(request, env, ctx as never);
  },
};
