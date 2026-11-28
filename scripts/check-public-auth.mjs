const { VITE_SUPABASE_URL: authUrl, VITE_SUPABASE_PUBLISHABLE_KEY: key } =
  process.env;
const url = URL.parse(authUrl ?? '');

if (!url || url.protocol !== 'https:' || authUrl !== url.origin) {
  throw new Error('Set the browser Supabase URL to the HTTPS project origin.');
}

let anonymousJwt = false;
if (key?.split('.').length === 3) {
  try {
    anonymousJwt =
      JSON.parse(Buffer.from(key.split('.')[1], 'base64url')).role === 'anon';
  } catch {
    // A malformed JWT is not a publishable key.
  }
}
if (!/^sb_publishable_[A-Za-z0-9_-]+$/.test(key ?? '') && !anonymousJwt) {
  throw new Error('Use a Supabase publishable key or legacy anon key.');
}
if (
  !/^[^\s@?&#]+@[^\s@?&#]+\.[^\s@?&#]+$/.test(
    process.env.VITE_SUPPORT_EMAIL ?? '',
  )
) {
  throw new Error('Set a valid public support email address.');
}
