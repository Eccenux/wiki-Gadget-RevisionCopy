import { build } from 'esbuild';
import { readFileSync } from 'node:fs';

await build({
	logLevel: 'info',
	
	entryPoints: ['src/main.js'],
	outfile: 'dist/core.js',
	bundle: true,
	format: 'iife',
	target: 'es2019',
	minify: false,
	// legalComments: 'inline',
	loader: {
		'.css': 'text',
	},
	banner: {
		js: readFileSync('src/banner.txt', 'utf8').trimEnd(),
	},
	footer: {
		js: '// </nowiki>',
	},
});
