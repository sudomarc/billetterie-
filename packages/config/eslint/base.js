const path = require('path');

module.exports = {
  root: true,
  env: {
    browser: true,
    es2022: true,
    node: true,
  },
  extends: [
    'eslint:recommended',
    'plugin:@typescript-eslint/recommended-type-checked',
    'plugin:@typescript-eslint/stylistic-type-checked',
    'plugin:import/recommended',
    'plugin:import/typescript',
    'prettier',
  ],
  parser: '@typescript-eslint/parser',
  parserOptions: {
    ecmaVersion: 'latest',
    sourceType: 'module',
    project: [
      path.resolve(__dirname, '../../../packages/shared/tsconfig.json'),
      path.resolve(__dirname, '../../../apps/web/tsconfig.json'),
      path.resolve(__dirname, '../../../apps/admin/tsconfig.json'),
    ],
    tsconfigRootDir: path.resolve(__dirname, '../../..'),
  },
  plugins: ['@typescript-eslint', 'import', 'turbo'],
  settings: {
    'import/resolver': {
      typescript: {
        project: [
      path.resolve(__dirname, '../../../packages/shared/tsconfig.json'),
      path.resolve(__dirname, '../../../apps/web/tsconfig.json'),
      path.resolve(__dirname, '../../../apps/admin/tsconfig.json'),
    ],
      },
    },
  },
  rules: {
    'turbo/no-undeclared-env-vars': 'warn',
    '@typescript-eslint/array-type': ['error', { default: 'array-simple' }],
    '@typescript-eslint/consistent-type-imports': 'error',
    '@typescript-eslint/no-unused-vars': [
      'error',
      { argsIgnorePattern: '^_', varsIgnorePattern: '^_' },
    ],
    '@typescript-eslint/consistent-type-exports': 'error',
    'import/no-default-export': 'off',
    'import/order': [
      'error',
      {
        groups: [
          'builtin',
          'external',
          'internal',
          'parent',
          'sibling',
          'index',
          'object',
          'type',
        ],
        pathGroups: [
          { pattern: '@billetterie/**', group: 'internal', position: 'after' },
        ],
        pathGroupsExcludedImportTypes: ['builtin'],
        alphabetize: { order: 'asc', caseInsensitive: true },
      },
    ],
  },
  ignorePatterns: ['**/*.config.*', '**/dist/**', '**/.next/**', '**/node_modules/**'],
};