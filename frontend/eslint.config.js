import js from '@eslint/js'
import globals from 'globals'
import reactHooks from 'eslint-plugin-react-hooks'
import reactRefresh from 'eslint-plugin-react-refresh'
import { defineConfig, globalIgnores } from 'eslint/config'

export default defineConfig([
  globalIgnores(['dist']),
  {
    files: ['**/*.{js,jsx}'],
    extends: [
      js.configs.recommended,
      reactHooks.configs.flat.recommended,
      reactRefresh.configs.vite,
    ],
    languageOptions: {
      globals: globals.browser,
      parserOptions: { ecmaFeatures: { jsx: true } },
    },
    rules: {
      // Loading data in an effect and keeping the latest callback in a ref are deliberate patterns in useAsync and the contexts.
      'react-hooks/set-state-in-effect': 'off',
      'react-hooks/refs': 'off',
      // Context files export a provider and its hook together.
      'react-refresh/only-export-components': 'off',
    },
  },
])
