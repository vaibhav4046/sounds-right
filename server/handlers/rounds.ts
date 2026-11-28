import type { IncomingMessage, ServerResponse } from 'node:http';
import { handleRounds } from '../roundsService';

type VercelRequest = IncomingMessage & {
  query: Record<string, string | string[] | undefined>;
  body: unknown;
};

export default async function handler(req: VercelRequest, res: ServerResponse) {
  const result = await handleRounds({
    method: req.method ?? 'GET',
    query: req.query,
    body: req.body,
  });
  res.statusCode = result.status;
  res.setHeader('content-type', 'application/json');
  res.setHeader('cache-control', 'no-store');
  res.end(JSON.stringify(result.body));
}
