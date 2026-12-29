import js from "@eslint/js";
import globals from "globals";
import { defineConfig } from "eslint/config";

export default defineConfig([
	{
		ignores: ['dist/'],
	},
	js.configs.recommended,
	{
		languageOptions: {
			// async/await is fully handled by the wiki-minifier: https://phabricator.wikimedia.org/T277675
			// and Grade A has been set to ES2019 in Aug 2026: https://phabricator.wikimedia.org/T419142
			ecmaVersion: 2019,
			sourceType: 'module',
			globals: {
				...globals.browser,
				...globals.node,
				...globals.mocha,
				$: 'writable',
				mw: 'writable',
			},
		},
		rules: {
			'no-prototype-builtins': 'off',
			'indent': ['error', 'tab', {
				SwitchCase: 1,
			}],
			'array-element-newline': ['error', 'consistent'],
		},
	},
	{
		files: ['**/*.mjs'],
		languageOptions: {
			ecmaVersion: 2023,
			sourceType: 'module',
			globals: {
				...Object.fromEntries(
					Object.keys(globals.browser).map(key => [key, 'off'])
				),
				...globals.node,
			},
		},
	},
]);
