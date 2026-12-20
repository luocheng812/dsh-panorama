import js from '@eslint/js'
import globals from 'globals'

/**
 * Lint the hand-written host, generated browser client, tests and scripts.
 * `client.js` is generated from `src/*.js` (see scripts/build-client.mjs):
 * lint the generated artifact as a browser script rather than the fragments.
 */
export default [
  { ignores: ['node_modules/**', 'dist/**', 'coverage/**', 'docs/screens/**', 'src/**'] },
  js.configs.recommended,
  {
    files: ['index.js'],
    languageOptions: { ecmaVersion: 2024, sourceType: 'module', globals: { ...globals.node } },
    rules: {
      'no-unused-vars': ['warn', { args: 'none', caughtErrors: 'none', varsIgnorePattern: '^_' }],
      'no-empty': ['warn', { allowEmptyCatch: true }],
      'no-useless-escape': 'warn',
      'no-control-regex': 'off'
    }
  },
  {
    files: ['client.js'],
    languageOptions: { ecmaVersion: 2024, sourceType: 'script', globals: { ...globals.browser, window: 'readonly', document: 'readonly', navigator: 'readonly' } },
    rules: {
      'no-unused-vars': ['warn', { args: 'after-used', argsIgnorePattern: '^_', caughtErrors: 'none', varsIgnorePattern: '^_' }],
      'no-empty': ['warn', { allowEmptyCatch: true }],
      'no-useless-escape': 'warn',
      'no-control-regex': 'off'
    }
  },
  {
    files: ['test/**/*.mjs', 'scripts/**/*.mjs', 'eslint.config.mjs'],
    languageOptions: { ecmaVersion: 2024, sourceType: 'module', globals: { ...globals.node } },
    rules: {
      'no-unused-vars': ['warn', { args: 'none', caughtErrors: 'none', varsIgnorePattern: '^_' }],
      'no-empty': ['warn', { allowEmptyCatch: true }],
      'no-useless-escape': 'warn',
      'no-control-regex': 'off'
    }
  }
]
