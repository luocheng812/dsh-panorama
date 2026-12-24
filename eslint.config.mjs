import js from '@eslint/js'
import globals from 'globals'

/**
 * Lint the hand-written host, generated browser client, tests and scripts.
 * TypeScript sources (index.ts, host/*.ts, src/*.ts) are checked by `tsc --strict`
 * (see tsconfig.json); ESLint lints the generated runtime artifacts
 * (index.js, host/*.js, client.js), tests and scripts.
 */
export default [
  { ignores: ['node_modules/**', 'dist/**', 'coverage/**', 'docs/screens/**', 'src/**', 'shared/**'] },
  js.configs.recommended,
  {
    files: ['index.js', 'host/*.js'],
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
