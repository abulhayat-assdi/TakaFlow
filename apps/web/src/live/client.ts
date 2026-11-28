import { Capacitor } from '@capacitor/core';
import { Browser } from '@capacitor/browser';
import { createClient } from '@supabase/supabase-js';
const env = (
  import.meta as ImportMeta & { env: Record<string, string | undefined> }
).env;
export const native = Capacitor.isNativePlatform();
export const callback = native
  ? 'com.takaflow.app://auth/callback'
  : location.origin + '/';
export async function openExternal(url: string) {
  if (native) await Browser.open({ url });
  else location.assign(url);
}
const url = env.VITE_SUPABASE_URL;
const key = env.VITE_SUPABASE_PUBLISHABLE_KEY;
export const auth =
  url && key
    ? createClient(url, key, {
        auth: {
          flowType: 'pkce',
          ...(native
            ? { storage: sessionStorage, detectSessionInUrl: false }
            : {}),
        },
      }).auth
    : null;
const base = env.VITE_API_BASE_URL?.replace(/\/$/, '') ?? '';
export async function request<T>(
  token: string,
  path: string,
  input?: unknown,
  id?: string,
): Promise<T> {
  const response = await fetch(base + path, {
    method: input === undefined ? 'GET' : 'POST',
    headers: {
      Authorization: 'Bearer ' + token,
      ...(input === undefined
        ? {}
        : {
            'Content-Type': 'application/json',
            'Idempotency-Key': id ?? crypto.randomUUID(),
          }),
    },
    ...(input === undefined ? {} : { body: JSON.stringify(input) }),
  });
  if (!response.ok) {
    const data = await response.json().catch(() => null);
    throw new Error(data?.error?.code ?? 'SERVICE_UNAVAILABLE');
  }
  return response.json() as Promise<T>;
}
