import { defineConfig, loadEnv, type Plugin } from 'vite';
import react from '@vitejs/plugin-react';

function localApi(): Plugin {
  return {
    name: 'local-royale-api',
    configureServer(server) {
      Object.assign(process.env, loadEnv('development', process.cwd(), ''));
      server.middlewares.use('/api/royale', async (req, res) => {
        const chunks: Buffer[] = [];
        for await (const chunk of req) chunks.push(chunk as Buffer);
        const raw = Buffer.concat(chunks).toString();
        const url = new URL(req.url ?? '', 'http://local');
        const { handleRoyale } = await server.ssrLoadModule('/server/royaleService.ts');
        const result = await handleRoyale({
          method: req.method ?? 'GET',
          query: Object.fromEntries(url.searchParams),
          body: raw ? JSON.parse(raw) : undefined,
        });
        res.statusCode = result.status;
        res.setHeader('content-type', 'application/json');
        res.end(JSON.stringify(result.body));
      });
    },
  };
}

export default defineConfig({
  plugins: [react(), localApi()],
  test: {
    globals: true,
    include: ['src/**/*.test.ts', 'src/**/*.test.tsx'],
    coverage: { include: ['src/core/**', 'src/content/**'], reporter: ['text', 'html'] },
  },
});
