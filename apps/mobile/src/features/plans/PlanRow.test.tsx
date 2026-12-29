import type { CategoryId, PlanSummary } from '@aha/api';
import MaterialCommunityIcons from '@expo/vector-icons/MaterialCommunityIcons';
import { expect, test } from '@jest/globals';
import { render, screen } from '@testing-library/react-native';

import shapes from '../../../../../design/shapes.barkada.json';
import { CATEGORIES } from '../../components';
import { planSummaries } from '../../fixtures';
import { color } from '../../theme';
import { PlanRow } from './PlanRow';

const [plan] = planSummaries as [PlanSummary];
const NOW = Date.parse('2026-12-28T12:00:00+08:00');
const WARNING = String.fromCodePoint(Number(MaterialCommunityIcons.glyphMap['alert-circle-outline']));

const renderRow = (change: Partial<PlanSummary>) => render(<PlanRow plan={{ ...plan, ...change }} now={NOW} onPress={() => {}} />);
const drawing = () => JSON.stringify(screen.toJSON());

/** The kinds whose `mark` is in the drawing, in the order they are drawn. */
function kindsDrawn(mark: (kind: CategoryId) => string): CategoryId[] {
  const row = drawing();
  const placeOf = (kind: CategoryId) => row.indexOf(JSON.stringify(mark(kind)).slice(1, -1));
  return (Object.keys(CATEGORIES) as CategoryId[]).filter((kind) => placeOf(kind) >= 0).sort((a, b) => placeOf(a) - placeOf(b));
}

test.each([
  ['4 days left', '2027-01-01T12:00:00+08:00', false],
  ['3 days left', '2026-12-31T12:00:00+08:00', true],
  ['its time passed', '2026-12-28T11:00:00+08:00', true],
])('shows the warning icon only when it goes soon: %s', async (_case, deletesAt, isShown) => {
  await renderRow({ deletes_at: deletesAt });

  expect(drawing().includes(WARNING)).toBe(isShown);
});

test.each<[CategoryId[]]>([[['games', 'mall', 'cafe']], [['cafe', 'beach']], [['attraction']]])(
  'draws the kinds of stops in their order, each on its own colour: %j',
  async (categories) => {
    await renderRow({ categories });

    expect(kindsDrawn((kind) => shapes.kinds[kind].svg)).toEqual(categories);
    expect(kindsDrawn((kind) => color[kind])).toEqual(categories);
  },
);

test('a plan with only kinds this version does not know still reads well', async () => {
  await renderRow({ title: 'Sample', categories: ['surprise' as CategoryId], budget_pesos: 500 });
  expect(screen.getByRole('button', { name: 'Sample. Up to 500 pesos each. Saved until January 27.' })).toBeOnTheScreen();
  expect(screen.getByText('Up to ₱500 each')).toBeOnTheScreen();
});

test('an Anything plan says so, and draws its own picture instead of a kind', async () => {
  await renderRow({ title: 'Sample', categories: ['anything'], budget_pesos: 500 });
  expect(screen.getByText('Anything, up to ₱500 each')).toBeOnTheScreen();
  expect(drawing()).toContain(JSON.stringify(shapes.kinds.anything.svg).slice(1, -1));
  expect(kindsDrawn((kind) => shapes.kinds[kind].svg)).toEqual([]);
});

test.each<[title: string, categories: PlanSummary['categories'], budget: number | null, text: string | null, spoken: string]>([
  ['Mall, then cafe', ['mall', 'cafe'], 500, 'Up to ₱500 each', 'Mall, then cafe. Up to 500 pesos each. Saved until January 27.'],
  ['Mall, then cafe', ['mall', 'cafe'], null, null, 'Mall, then cafe. Saved until January 27.'],
  ['Mall, then cafe (copy)', ['mall', 'cafe'], 0, 'Free only', 'Mall, then cafe (copy). Free only. Saved until January 27.'],
  ['Mall, then cafe (copy)', ['anything'], null, 'Anything', 'Mall, then cafe (copy). Anything. Saved until January 27.'],
])('under "%s", for %j and a price of %s, the second line is %s', async (title, categories, budget_pesos, text, spoken) => {
  await renderRow({ title, categories, budget_pesos });

  expect(screen.getByRole('button', { name: spoken })).toBeOnTheScreen();
  const lines = [title, text, 'Saved until Jan 27'].filter((line) => line !== null);
  expect(screen.getAllByText(/./).map(({ props }) => props.children)).toEqual(lines);
});
