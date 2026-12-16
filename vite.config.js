import { defineConfig } from 'vite'
import { readdirSync, readFileSync } from 'node:fs'
import { resolve, basename } from 'node:path'

const root = resolve('src')
const input = readdirSync(root)
  .filter((file) => file.endsWith('.html'))
  .map((file) => resolve(root, file))

// 공통 마크업은 개발 서버와 배포 빌드 모두에서 HTML로 합쳐진다.
function includeHtml(html, stack = []) {
  return html.replace(/<include src="([\w-]+\.html)"\s*><\/include>/g, (_, file) => {
    if (stack.includes(file)) throw new Error('순환 include ' + file)
    return includeHtml(readFileSync(resolve(root, 'includes', file), 'utf8'), [...stack, file])
  })
}

export default defineConfig({
  root,
  base: './',
  appType: 'mpa',
  plugins: [
    {
      name: 'ucs-html-include',
      transformIndexHtml: {
        order: 'pre',
        handler(html, ctx) {
          const page = basename(ctx.filename, '.html')
          const menu =
            { notice: 'notices', member: 'members', admin: 'admins', inquiry: 'inquiries' }[
              page.split('-')[0]
            ] || page
          const title = html.match(/<title>(.*?)<\/title>/)?.[1] ?? ''
          return includeHtml(html)
            .replace('<main id="content">', '<main id="content" tabindex="-1">')
            .replaceAll('{{page}}', page)
            .replaceAll('{{title}}', title)
            .replace(
              'href="./' + menu + '.html" data-nav',
              'href="./' + menu + '.html" aria-current="page" data-nav',
            )
        },
      },
      handleHotUpdate({ file, server }) {
        if (file.startsWith(resolve(root, 'includes')) && file.endsWith('.html')) {
          server.ws.send({ type: 'full-reload' })
          return []
        }
      },
    },
  ],
  build: { outDir: '../dist', emptyOutDir: true, rollupOptions: { input } },
})
