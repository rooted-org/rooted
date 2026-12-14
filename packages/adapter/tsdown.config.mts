import { defineConfig } from 'tsdown'

export default defineConfig({
	entry: ['src/_module/*.mts'],
	format: ['esm'],
	platform: 'node',
	treeshake: { moduleSideEffects: 'no-external' },
	// `SeoApi` is used internally and never reaches the emitted declarations.
	// Without this the dts build follows @rooted/seo into vite-plugin-pwa and sharp,
	// whose CommonJS d.ts rolldown cannot bundle.
	external: ['@rooted/seo'],
	// @rooted/router is a devDependency, so its types are inlined. Read them from its built
	// dist like before, not from source through the `source` condition: since rolldown-plugin-dts
	// 0.31 the default resolver follows the tsconfig's customConditions, and then can't emit
	// declarations for files outside this package.
	dts: {
		resolver: 'tsc',
		compilerOptions: {
			customConditions: [],
		},
	},
	clean: true,
	sourcemap: 'inline',
})
