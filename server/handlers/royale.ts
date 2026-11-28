import type { IncomingMessage, ServerResponse } from 'node:http';
import { handleRoyale } from '../royaleService';

type VercelRequest = IncomingMessage & {
  query: Record<string, string | string[] | undefined>;
  body: unknown;
};

export default async function handler(req: VercelRequest, res: ServerResponse) {
  const result = await handleRoyale({
    method: req.method ?? 'GET',
    query: req.query,
    body: req.body,
    headers: {
      authorization:
        typeof req.headers.authorization === 'string' ? req.headers.authorization : undefined,
    },
  });
  res.statusCode = result.status;
  res.setHeader('content-type', 'application/json');
  res.setHeader('cache-control', 'no-store');
  res.end(JSON.stringify(result.body));
}
