import { defineConfig } from 'vite'
import { campusPack } from './scripts/campus-pack.mjs'
import { stampModels } from './scripts/mark-models.mjs'

declare const __dirname: string

// Keep Three.js cacheable independently from the campus data and application.
export default defineConfig({
  base: './',
  plugins: [
    campusPack(),
    {
      name: 'campus-model-credits',
      apply: 'build',
      writeBundle({ dir }) {
        if (!dir) throw Error('Output directory required')
        stampModels(dir)
      },
    },
  ],
  optimizeDeps: { include: ['three/addons/loaders/GLTFLoader.js'] },
  server: {
    host: '127.0.0.1',
    watch: { ignored: ['**/.checks/**', '**/artifacts/**'] },
    fs: { deny: [
      '.env', '.env.*', '*.{crt,pem,key}', '**/.git/**', '**/.wrangler/**',
    ] },
  },
  preview: { host: '127.0.0.1' },
  build: {
    sourcemap: false,
    minify: 'oxc',
    rolldownOptions: {
      // Hash entry references relative to the project, including through a Windows junction.
      cwd: __dirname,
      output: {
        codeSplitting: {
          groups: [
            { name: 'three-core', test: /three\.core\.js$/ },
            { name: 'three-webgl', test: /three\.module\.js$/ },
          ],
        },
      },
    },
  },
})
