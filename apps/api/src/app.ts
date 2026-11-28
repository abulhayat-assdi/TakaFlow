import { Hono } from 'hono';
export const app = new Hono();
app.get('/health/live', (c) => c.json({ status: 'ok', stage: 'foundation' }));
app.notFound((c) => c.json({ error: { code: 'NOT_IMPLEMENTED' } }, 404));
