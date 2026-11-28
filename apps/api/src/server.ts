import { serve } from '@hono/node-server';
import { configuredRuntime } from './runtime';
serve({
  fetch: configuredRuntime().fetch,
  port: Number(process.env.PORT ?? 3001),
  hostname: process.env.HOST ?? '0.0.0.0',
});
