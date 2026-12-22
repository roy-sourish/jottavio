import js from '@eslint/js'
import globals from 'globals'
import reactHooks from 'eslint-plugin-react-hooks'
import reactRefresh from 'eslint-plugin-react-refresh'
import tseslint from 'typescript-eslint'
import { defineConfig, globalIgnores } from 'eslint/config'

export default defineConfig([
  globalIgnores(['dist', 'test-results']),
  {
    files: ['**/*.{ts,tsx}'],
    extends: [
      js.configs.recommended,
      tseslint.configs.recommended,
      reactHooks.configs.flat.recommended,
      reactRefresh.configs.vite,
    ],
    languageOptions: {
      globals: globals.browser,
      // no-floating-promises needs types: only the type checker knows whether a
      // call returns a promise.
      parserOptions: {
        projectService: true,
        tsconfigRootDir: import.meta.dirname,
      },
    },
    rules: {
      // An error, not a warning: a missing dependency is either fixed or
      // suppressed with a reason, so a new one can't hide among old warnings.
      'react-hooks/exhaustive-deps': 'error',
      // A promise nobody awaits or catches fails silently, as saveAll() once did
      // (C4). `void` marks the ones that are safe to ignore.
      '@typescript-eslint/no-floating-promises': 'error',
    },
  },
])
