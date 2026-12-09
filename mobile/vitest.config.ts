
import { defineConfig } from 'vitest/config';
import { fileURLToPath } from 'node:url';

export default defineConfig({
  resolve: {
    alias: {
      '@': fileURLToPath(
        new URL('./src', import.meta.url)
      ),
    },
  },

  test: {
    environment: 'jsdom',

    include: [
      'tests/**/*.test.ts',
    ],

    coverage: {
      provider: 'v8',

      reporter: [
        'text',
        'html',
        'json-summary',
        'lcov',
      ],

      reportsDirectory: './coverage',

      include: [
        'src/features/auth/validation.ts',
        'src/features/auth/api.ts',
        'src/features/reservasi/api.ts',
        'src/features/reservasi/quota.ts',
        'src/features/pembayaran/api.ts',
        'src/features/beranda/api.ts',
        'src/features/acara/api.ts',
        'src/features/lingkungan/api.ts',
        'src/services/api.ts',
        'src/services/integrator.ts',
        'src/hooks/useCountdown.ts',
        'src/utils/format.ts',
      ],
    },
  },
});
