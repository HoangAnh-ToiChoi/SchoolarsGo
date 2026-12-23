module.exports = {
  env: {
    node: true,
    es2022: true,
  },
  extends: ['eslint:recommended'],
  parserOptions: {
    ecmaVersion: 'latest',
    sourceType: 'module',
  },
  rules: {
    'no-unused-vars': ['error', {
      argsIgnorePattern: '^_',
      varsIgnorePattern: '^_',
    }],
    'no-console': 'warn',
    'consistent-return': 'off',
    'no-else-return': 'warn',
    'no-empty-function': ['error', { allow: ['constructors'] }],
    'prefer-const': 'error',
    'no-var': 'error',
    'object-shorthand': 'warn',
    'quote-props': ['warn', 'as-needed'],
    'array-callback-return': 'error',
    'no-duplicate-imports': 'error',
    'no-unneeded-ternary': 'warn',
    'prefer-object-spread': 'warn',
    'no-param-reassign': 'warn',
    'require-await': 'off',
    'no-promise-executor-return': 'error',
    'no-return-await': 'error',
    'no-throw-literal': 'error',
    'prefer-regex-literals': 'warn',
  },
  overrides: [
    {
      // channels/ là khối tự chứa (CLAUDE.md 4.2): bên ngoài chỉ được gọi qua channels/index.js
      files: ['src/**/*.js'],
      excludedFiles: ['src/channels/**'],
      rules: {
        'no-restricted-imports': ['error', {
          patterns: [{
            group: ['~/channels/services/*', '~/channels/models/*', '~/channels/constants/*'],
            message: 'Chỉ import từ ~/channels/index.js; services, models, constants của channels/ là nội bộ.',
          }],
        }],
      },
    },
    {
      files: ['scripts/**/*.js'],
      rules: {
        'no-console': 'off',
        'no-unused-vars': 'off',
      },
    },
  ],
};
