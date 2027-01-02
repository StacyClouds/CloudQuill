import esbuild from 'esbuild'
await esbuild.build({
  entryPoints: ['src/main.ts'], bundle: true, format: 'cjs', target: 'es2020', platform: 'browser',
  external: ['obsidian', 'electron', '@codemirror/*'], outfile: process.argv[2] ?? 'main.js', minify: true, legalComments: 'none',
  logLevel: 'warning',
})
