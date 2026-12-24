import { defineConfig, type Plugin } from 'vite';
import { fileURLToPath } from 'node:url';
import { readFileSync } from 'node:fs';
import type { IncomingMessage, ServerResponse } from 'node:http';
import { startupDiagnostics } from './scripts/vite-startup-diagnostics';

const resolveEntry = (p: string): string => fileURLToPath(new URL(p, import.meta.url));

// Gallery 也支持 file://。构建时按原顺序保留经典脚本的共享作用域，在 DOM 后执行。
function galleryScripts(): Plugin {
  return {
    name: 'gallery-scripts',
    apply: 'build',
    transformIndexHtml: {
      order: 'pre',
      handler(html, context) {
        if (context.path !== '/prototypes/gallery/index.html') return;
        const scripts: string[] = [];
        const page = html.replace(/<script defer src="([\w.-]+\.js)"><\/script>/g, (_, name) => {
          scripts.push(readFileSync(resolveEntry('prototypes/gallery/' + name), 'utf8'));
          return '';
        });
        return page.replace('</body>', () => scripts.map(js => `<script>\n${js}\n</script>`).join('\n') + '</body>');
      },
    },
  };
}

/**
 * MPA 入口路由：把 /game 映射到对应 HTML。
 * Vite 构建产物按「相对 root 的路径」保留目录结构（web-dist/src/ui/index.html 等），
 * 因此 dev（源码）与 preview（产物）使用同一套映射。
 */
function mpaRoutes(): Plugin {
  const targets: Record<string, string> = {
    '/game': '/src/ui/index.html',
  };
  const redirect = (req: IncomingMessage, res: ServerResponse, next: () => void): void => {
    const url = req.url ?? '';
    const queryIndex = url.indexOf('?');
    const pathname = queryIndex < 0 ? url : url.slice(0, queryIndex);
    const target = targets[pathname];
    if (!target) return next();
    res.statusCode = 302;
    res.setHeader('Location', `${target}${queryIndex < 0 ? '' : url.slice(queryIndex)}`);
    res.end();
  };
  return {
    name: 'ac-mpa-routes',
    configureServer(server) {
      server.middlewares.use(redirect);
    },
    configurePreviewServer(server) {
      server.middlewares.use(redirect);
    },
    transformIndexHtml: {
      order: 'post',
      handler(_html, context) {
        if (!context.server || context.path !== '/src/ui/index.html') return;
        // Discover the tiny boot dependencies before other tabs' module requests fill the queue.
        return ['startup-phase', 'startup-content'].map(name => ({
          tag: 'link',
          attrs: { rel: 'modulepreload', href: `/src/ui/startup/${name}.ts`, fetchpriority: 'high' },
          injectTo: 'head-prepend' as const,
        }));
      },
    },
  };
}

export default defineConfig({
  root: '.',
  optimizeDeps: {
    // 显式列出需要预打包的依赖，避免冷启动扫描 HTML 入口。
    noDiscovery: true,
    include: ['jszip'],
  },
  css: {
    // 显式配置，避免首次处理样式时向父目录逐层搜索 PostCSS 配置。
    postcss: { plugins: [] },
  },
  server: {
    port: 5173,
    open: '/',
    watch: { ignored: '**/.test-artifacts/**' },
  },
  preview: {
    port: 4173,
  },
  build: {
    // 与 tsconfig 的 outDir ./dist（tsc 产物）隔离
    outDir: 'web-dist',
    emptyOutDir: true,
    rollupOptions: {
      input: {
        portal: resolveEntry('index.html'),
        game: resolveEntry('src/ui/index.html'),
        afterclass: resolveEntry('prototypes/afterclass/index.html'),
        gallery: resolveEntry('prototypes/gallery/index.html'),
        galleryEntry: resolveEntry('prototypes/gallery/entry.html'),
      },
    },
  },
  plugins: [mpaRoutes(), galleryScripts(), startupDiagnostics()],
});
