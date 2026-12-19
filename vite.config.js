import { defineConfig } from 'vite'
import { viteSingleFile } from 'vite-plugin-singlefile'
import { readFileSync } from 'node:fs'

const licenses = ['react', 'react-dom', 'scheduler', 'lucide-react',
  '@fontsource-variable/lora', '@fontsource-variable/dm-sans']
  .map(name => name + '\n' + readFileSync('node_modules/' + name + '/LICENSE', 'utf8'))
  .join('\n\n')

export default defineConfig({
  plugins: [viteSingleFile(), {
    name: 'third-party-notices',
    transformIndexHtml(html) {
      return html.replace('</body>', () => '<!--\n' + licenses.replaceAll('--', '—') + '\n-->\n</body>')
    }
  }],
  build: { outDir: 'dist' },
  server: {
    host: '127.0.0.1', port: 5173, strictPort: true,
    fs: { deny: ['.env', '.env.*', '*.{crt,pem}', '**/.git/**', '**/.daybook/**', '**/server/**', '**/api/**'] }
  },
})
