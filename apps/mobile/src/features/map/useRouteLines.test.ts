import type { Outing, RouteLinesResponse } from '@aha/api';
import { beforeEach, expect, jest, test } from '@jest/globals';
import { act, renderHook } from '@testing-library/react-native';

import { loadRouteLines, type ApiResult } from '../../api';
import { fiveOutings, samplePlan } from '../../fixtures';
import { matchPeople } from '../../outing';
import { useRouteLines } from './useRouteLines';

jest.mock('../../api', () => ({ loadRouteLines: jest.fn() }));

const load = jest.mocked(loadRouteLines);
const people = matchPeople(samplePlan.travellers, fiveOutings.origins);
const [first, second] = fiveOutings.outings;
const LINE = '{whEg{rjACAh@wA';
const START = { latitude: 10.331, longitude: 123.898 };

/** You have one road. The others and the travel between stops are missing. */
const answerFor = (line: string, kind = 'road') =>
  ({ to_first_stop: [[{ kind, line }], null, null, null], between_stops: [null, null] }) as RouteLinesResponse;
const answers: ((result: ApiResult<RouteLinesResponse>) => void)[] = [];
const reply = (index: number, data: RouteLinesResponse) => act(async () => answers[index]?.({ ok: true, data }));

beforeEach(() => {
  answers.length = 0;
  load.mockReset().mockImplementation(() => new Promise((resolve) => void answers.push(resolve)));
});

const openFirst = () =>
  renderHook(({ opened }: { opened: Outing | null }) => useRouteLines(people, opened), { initialProps: { opened: first! } });

test('asks when an outing opens, once, and keeps the answer', async () => {
  const { result, rerender } = await openFirst();
  expect(load.mock.calls).toEqual([
    [{ p_area_ids: people.map(({ origin }) => origin.area_id), p_place_ids: first!.stops.map(({ id }) => id) }],
  ]);
  expect(result.current).toBeNull();

  await reply(0, answerFor(LINE));
  const before = result.current;
  expect(before?.toFirstStop[0]?.parts[0]?.points[0]).toEqual(START);
  expect(before?.toFirstStop.slice(1)).toEqual([null, null, null]);

  await rerender({ opened: null });
  expect(result.current).toBeNull();
  await rerender({ opened: { ...first! } });
  expect(result.current).toBe(before);
  expect(load).toHaveBeenCalledTimes(1);
});

test('a late answer is never drawn for another outing', async () => {
  const { result, rerender } = await openFirst();
  await rerender({ opened: second! });
  await reply(0, answerFor(LINE));
  expect(result.current).toBeNull();

  await rerender({ opened: first! });
  expect(result.current).not.toBeNull();
});

test('after a failure there are no lines and no second try, until the outing is opened again', async () => {
  const { result, rerender } = await openFirst();
  await act(async () => answers[0]?.({ ok: false, error: { kind: 'offline' } }));
  await rerender({ opened: { ...first! } });
  expect(result.current).toBeNull();
  expect(load).toHaveBeenCalledTimes(1);

  await rerender({ opened: null });
  await rerender({ opened: first! });
  expect(load).toHaveBeenCalledTimes(2);
});

test.each([
  ['a damaged line', answerFor('{whEg{rjACAh')],
  ['an unknown kind of part', answerFor(LINE, 'plane')],
  ['no parts', { ...answerFor(LINE), to_first_stop: [[], null, null, null] }],
  ['one damaged part', { ...answerFor(LINE), to_first_stop: [[{ kind: 'road', line: LINE }, { kind: 'walk', line: '' }], null, null, null] }],
] as [string, RouteLinesResponse][])('%s counts as a missing trip', async (_, data) => {
  const { result } = await openFirst();
  await reply(0, data);

  expect(result.current?.toFirstStop[0]).toBeNull();
});
