import { expect, jest, test } from '@jest/globals';
import { render, screen, userEvent } from '@testing-library/react-native';

import { fiveOutings, samplePlan } from '../../fixtures';
import { matchPeople } from '../../outing';
import { OutingMap } from './OutingMap';

const people = matchPeople(samplePlan.travellers, fiveOutings.origins);

test.each([
  [false, 'Show a bigger map'],
  [true, 'Back to the list'],
])('credits OpenStreetMap and offers the other size (big: %s)', async (isBig, label) => {
  const onToggleSize = jest.fn();
  await render(
    <OutingMap people={people} outings={fiveOutings.outings} chosenId={null} isBig={isBig} onToggleSize={onToggleSize} />,
  );

  await userEvent.press(screen.getByRole('button', { name: label }));

  expect(onToggleSize).toHaveBeenCalledTimes(1);
  expect(screen.getByRole('link', { name: /© OpenStreetMap contributors/ })).toBeOnTheScreen();
});
