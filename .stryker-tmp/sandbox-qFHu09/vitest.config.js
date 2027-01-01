// @ts-nocheck
import { defineConfig, configDefaults } from 'vitest/config'

export default defineConfig({
  test: {
    globals: true,
    environment: 'node',
    clearMocks: true,
    setupFiles: ['./test-helpers/setup-signed-in.js'],
    // Stryker's sandbox copy of the source (left behind if a mutation run is interrupted)
    exclude: [...configDefaults.exclude, '.stryker-tmp/**'],
    env: {
      ENTRA_TENANT_SUBDOMAIN: 'external-tenant',
      ENTRA_CLIENT_ID: '00000000-0000-4000-8000-000000000001',
      ENTRA_API_SCOPES: 'api://catch-recording/access_as_user'
    },
    coverage: {
      provider: 'v8',
      reportsDirectory: './coverage',
      reporter: ['text', 'lcov'],
      include: ['src/**/*.js'],
      exclude: [
        ...configDefaults.exclude,
        '.public',
        'coverage',
        'postcss.config.js',
        'stylelint.config.js',
        'vitest.config.js',
        '.sonarlint',
        'babel.config.cjs'
      ]
    }
  }
})
