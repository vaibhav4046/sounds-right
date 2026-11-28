import { defineConfig, loadEnv, type Plugin } from 'vite';
import react from '@vitejs/plugin-react';

function localApi(): Plugin {
  return {
    name: 'local-royale-api',
    configureServer(server) {
      Object.assign(process.env, loadEnv('development', process.cwd(), ''));
      const routes: Record<string, [string, string]> = {
        '/api/royale': ['/server/royaleService.ts', 'handleRoyale'],
        '/api/rounds': ['/server/roundsService.ts', 'handleRounds'],
      };
      for (const [path, [file, exported]] of Object.entries(routes))
        server.middlewares.use(path, async (req, res) => {
          const chunks: Buffer[] = [];
          for await (const chunk of req) chunks.push(chunk as Buffer);
          const raw = Buffer.concat(chunks).toString();
          const url = new URL(req.url ?? '', 'http://local');
          const module = await server.ssrLoadModule(file);
          const result = await module[exported]({
            method: req.method ?? 'GET',
            query: Object.fromEntries(url.searchParams),
            body: raw ? JSON.parse(raw) : undefined,
            headers: {
              authorization:
                typeof req.headers.authorization === 'string' ? req.headers.authorization : undefined,
            },
          });
          res.statusCode = result.status;
          res.setHeader('content-type', 'application/json');
          res.setHeader('cache-control', 'no-store');
          res.end(JSON.stringify(result.body));
        });
    },
  };
}

export default defineConfig({
  plugins: [react(), localApi()],
  test: {
    globals: true,
    include: ['src/**/*.test.ts', 'src/**/*.test.tsx', 'server/**/*.test.ts'],
    coverage: { include: ['src/core/**', 'src/content/**'], reporter: ['text', 'html'] },
  },
});
