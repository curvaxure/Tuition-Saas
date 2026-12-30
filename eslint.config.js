// https://docs.expo.dev/guides/using-eslint/
const { defineConfig } = require('eslint/config');
const expoConfig = require('eslint-config-expo/flat');
const prettierConfig = require('eslint-config-prettier');

module.exports = defineConfig([
  expoConfig,
  prettierConfig,
  {
    rules: {
      '@typescript-eslint/no-explicit-any': 'error',
      'import/no-default-export': 'off',
      // `@client/*` is resolved by metro.config.js to the current client's assets.
      'import/no-unresolved': ['error', { ignore: ['^@client/'] }],
      // NativeWind on web pushes class names into a style array, and the React
      // Compiler keeps the array between renders, so classes pile up (a
      // selected menu item kept its old text colour). Flatten styles instead.
      'no-restricted-syntax': [
        'error',
        {
          selector:
            'JSXAttribute[name.name=/[sS]tyle$/] > JSXExpressionContainer > ArrayExpression',
          message: 'Do not pass a style array; use StyleSheet.flatten([...]) or one object.',
        },
      ],
    },
  },
  {
    // Two quick presses of Save saved twice (2026-12-30): every mutation goes
    // through src/lib/useMutation.ts, which ignores a repeat call while the
    // first is running.
    ignores: ['src/lib/useMutation.ts'],
    rules: {
      'no-restricted-imports': [
        'error',
        {
          paths: [
            {
              name: '@tanstack/react-query',
              importNames: ['useMutation'],
              message: "Import useMutation from '@/lib/useMutation' (it ignores double presses).",
            },
          ],
        },
      ],
    },
  },
  {
    // Edge Functions run on Deno (npm: imports); checked by typecheck:functions.
    ignores: ['dist/*', '.expo/*', 'node_modules/*', 'supabase/functions/**', 'design/**'],
  },
]);
