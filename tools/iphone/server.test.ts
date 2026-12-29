import assert from 'node:assert/strict';
import type { AddressInfo } from 'node:net';
import { after, before, test } from 'node:test';

import { areas, categories, fiveOutings, samplePlan } from '../../apps/mobile/src/fixtures/index.ts';
import './phone-parts.ts';
import { server } from './server.ts';

const { listAreas, listCategories, suggestOutings } = await import('../../apps/mobile/src/api.ts');

// The app's own code asks, so this fails when the app starts to ask for something else.
before(async () => {
  await new Promise<void>((done) => server.listen(0, '127.0.0.1', done));
  process.env.EXPO_PUBLIC_SUPABASE_URL = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
  process.env.EXPO_PUBLIC_SUPABASE_KEY = 'made-up-key';
});
after(() => {
  server.close();
  server.closeAllConnections();
});

const homes = samplePlan.travellers.flatMap(({ area }) => area?.id ?? []);

test('answers what each screen asks for', async () => {
  assert.deepEqual(await listAreas(), { ok: true, data: areas });
  assert.deepEqual(await listCategories(), { ok: true, data: categories });
  assert.deepEqual(
    await suggestOutings({ p_area_ids: homes, p_categories: ['mall', 'cafe', 'games'], p_budget_pesos: null }),
    { ok: true, data: fiveOutings },
  );
});

test('refuses another search, so that a wrong tap is noticed', async () => {
  const answer = await suggestOutings({ p_area_ids: homes, p_categories: ['cafe'], p_budget_pesos: null });
  assert.deepEqual(answer, { ok: false, error: { kind: 'server' } });
});
