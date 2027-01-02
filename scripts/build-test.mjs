// Builds the test page that runs the plugin against a stand-in for Obsidian's API.
import esbuild from 'esbuild'
import { copyFileSync, mkdirSync } from 'node:fs'
mkdirSync('tests/out', { recursive: true })
await esbuild.build({ entryPoints: ['tests/harness.js'], bundle: true, format: 'iife', outfile: 'tests/out/harness.js', alias: { obsidian: './tests/obsidian-mock.js' }, logLevel: 'warning' })
copyFileSync('tests/page.html', 'tests/out/index.html')
copyFileSync('styles.css', 'tests/out/styles.css')
