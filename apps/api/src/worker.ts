// Cloudflare Workers entry. The web app is served from static assets; only
// /api, /billing and /health reach this code (see wrangler.jsonc).
import { configuredRuntime } from './runtime';
import { connectEachRequest } from './db';
import { checkedWebp, useLogoEncoder } from './logo';

type Env = { HYPERDRIVE: { connectionString: string } };
let app: ReturnType<typeof configuredRuntime> | undefined;

export default {
  fetch(request: Request, env: Env, ctx: unknown) {
    connectEachRequest(env.HYPERDRIVE.connectionString);
    useLogoEncoder(checkedWebp);
    app ??= configuredRuntime();
    return app.fetch(request, env, ctx as never);
  },
};
