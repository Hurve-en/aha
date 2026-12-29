// A stand-in for the database, so that the app can be tried without Docker or an online project.
// It answers the three requests of apps/mobile/src/api.ts with the made-up data of the app's own tests.
import { createServer } from 'node:http';
import { pathToFileURL } from 'node:url';

import { areas, categories, fiveOutings } from '../../apps/mobile/src/fixtures/index.ts';

/** The only search it knows. The people live in these areas, and the outings have these stops. */
const search = {
  p_area_ids: fiveOutings.origins.map(({ area_id }) => area_id),
  p_categories: fiveOutings.outings[0]?.stops.map(({ category }) => category),
  p_budget_pesos: null,
};

function answer(request: string, body: string): { status: number; data: unknown } {
  switch (request) {
    case 'GET /rest/v1/areas':
      return { status: 200, data: areas };
    case 'POST /rest/v1/rpc/list_categories':
      return { status: 200, data: categories };
    case 'POST /rest/v1/rpc/suggest_outings':
      if (body === JSON.stringify(search)) return { status: 200, data: fiveOutings };
      return { status: 400, data: { code: 'unexpected_search', message: `Expected ${JSON.stringify(search)}` } };
    default:
      return { status: 404, data: { code: 'unknown_request', message: request } };
  }
}

export const server = createServer(async (request, response) => {
  let body = '';
  for await (const chunk of request) body += chunk;
  const name = `${request.method} ${request.url?.split('?')[0]}`;
  const { status, data } = answer(name, body);
  console.log(status, name, body);
  response.writeHead(status, { 'content-type': 'application/json' }).end(JSON.stringify(data));
});

if (import.meta.url === pathToFileURL(process.argv[1] ?? '').href) {
  server.listen(55321, '127.0.0.1', () => console.log('Ready'));
}
