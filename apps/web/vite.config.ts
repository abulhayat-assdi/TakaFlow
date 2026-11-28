import { defineConfig, mergeConfig } from 'vite';
import base from '../../vite.config';

export default defineConfig(
  mergeConfig(
    { ...base, envDir: '../..' },
    process.env.VITE_LOCAL_RUNTIME_PROXY === '1'
      ? {
          server: {
            proxy: {
              '/api': 'http://127.0.0.1:55423',
              '/health': 'http://127.0.0.1:55423',
              '/auth/v1': {
                target: 'http://127.0.0.1:55421',
                rewrite: (route: string) => route.replace(/^\/auth\/v1/, ''),
              },
            },
          },
        }
      : {},
  ),
);
