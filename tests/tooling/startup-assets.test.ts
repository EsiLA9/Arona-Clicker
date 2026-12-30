import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import type { AddressInfo } from 'node:net';
import { createServer, type ViteDevServer } from 'vite';

describe('startup asset delivery', () => {
  let server: ViteDevServer;
  let origin: string;
  beforeAll(async () => {
    server = await createServer({
      configFile: 'vite.config.ts',
      cacheDir: '.test-artifacts/vite-startup-assets-test',
      server: { host: '127.0.0.1', port: 5374, open: false },
    });
    await server.listen();
    origin = `http://127.0.0.1:${(server.httpServer!.address() as AddressInfo).port}`;
  }, 30000);
  afterAll(async () => { await server?.close(); });

  async function getModule(path: string): Promise<string> {
    const response = await fetch(origin + path, { signal: AbortSignal.timeout(25000) }).catch(error => {
      throw new Error(`Vite did not serve ${path}: ${String(error)}`);
    });
    expect(response.ok, path).toBe(true);
    return response.text();
  }

  it('preloads critical helpers before the main module is discovered', async () => {
    const html = await server.transformIndexHtml('/src/ui/index.html', readFileSync('src/ui/index.html', 'utf8'));
    for (const helper of ['startup-phase', 'startup-content']) {
      const preload = html.indexOf(`href="/src/ui/startup/${helper}.ts"`);
      expect(preload).toBeGreaterThan(-1);
      expect(preload).toBeLessThan(html.indexOf('src="./main.ts"'));
    }
    const portal = await server.transformIndexHtml('/', readFileSync('index.html', 'utf8'));
    expect(portal).not.toContain('/src/ui/startup/');
  }, 30000);

  it('keeps shared styles in the startup module and loads surface styles separately', async () => {
    const main = await getModule('/src/ui/main.ts');
    const styles = [...main.matchAll(/import\(["']([^"']+\.css)["']\)/g)].map(match => match[1]);
    expect(styles).toEqual(['/src/ui/css/game.css']);
    const css = await getModule(`${styles[0]}?import`);
    expect(css).toContain('--muted-on-panel');
    expect(css).toContain('.choice-option');
    expect(await getModule('/src/ui/css/navi.css?import')).toContain('.nv-picker');
    expect(css).toContain('.console-background-layer');
    expect(css).toContain('.area-map-entry');
    expect(css).toContain('.user-theme-field');
    expect(css).toContain('.chat-text-overlay');
    expect(css.indexOf('--muted-on-panel')).toBeLessThan(css.indexOf('.console-background-layer'));
    expect(css).not.toMatch(/import ["']\/src\/ui\/css\//);
    const entries = await getModule('/src/ui/utilities/surface-styles.ts');
    // Shared owned-student card faces are startup UI; the encounter layout and gestures are one lazy surface.
    expect(css).toContain('.trip-card-face');
    expect(css).toContain('.trip-browse-grid');
    expect(css).not.toContain('.trip-page');
    expect(entries.match(/import\("\/src\/ui\/css\/field-trip\.css"\)/g)).toHaveLength(1);
    expect(entries).not.toContain('map-workspace.css');
    expect(entries).not.toContain('operation.css');
    expect(entries).not.toContain('runtime-editor.css');
    // The current author controls must work before any specialized surface has
    // been opened. Retired Runtime styles cannot be used to supply them.
    expect(entries).toContain('import "/src/ui/css/neo-document-shared.css"');
    const neo = await getModule('/src/ui/css/neo-document-shared.css?import');
    expect(neo).toContain('.neo-effect-summary');
    expect(neo).toContain('.runtime-collection-row');
    for (const [name, selector] of [
      ['story-editor', '.story-editor-list-content'],
      ['field-trip', '.trip-page'],
      ['area-map', '.area-map-viewport'],
      ['user-theme-editor', '.theme-layer-manager'],
      // Next can recolor this component before its layout stylesheet is requested.
      // The standalone layout rule still lives only in the lazy Codex module.
      ['codex', '.coll-summary {'],
    ]) {
      expect(css).not.toContain(selector);
      expect(entries).toContain(`import("/src/ui/css/${name}.css")`);
      expect(await getModule(`/src/ui/css/${name}.css?import`)).toContain(selector);
    }
    for (const file of ['field-trip-page', 'area-map-workspace']) {
      expect(await getModule(`/src/ui/components/map/${file}.ts`)).not.toMatch(/import ["']\/src\/ui\/css\//);
    }
    expect(css).not.toContain('.variant-training-panel');
  }, 30000);

  it('uses the pre-bundled JSZip in both archive readers and the shared writer', async () => {
    for (const path of [
      '/src/data-services/datapack/zip-loader.ts',
      '/src/data-services/datapack/source.ts',
      '/src/data-services/archive/archive-writer.ts',
    ]) {
      const code = await getModule(path);
      expect(code).toMatch(/\/deps\/jszip\.js\?v=/);
    }
    expect(await getModule('/src/data-services/datapack/pack-parser.ts')).toMatch(/from "\/src\/data-services\/datapack\/source\.ts"/);
  }, 30000);
});
