import { expect, jest, test } from '@jest/globals';
import { render, screen, userEvent } from '@testing-library/react-native';

import { fiveOutings, samplePlan } from '../../fixtures';
import { matchPeople } from '../../outing';
import { OutingEvidence } from './OutingEvidence';

test('can be closed', async () => {
  const onClose = jest.fn();
  const people = matchPeople(samplePlan.travellers, fiveOutings.origins);
  await render(<OutingEvidence outings={fiveOutings.outings} index={0} people={people} onClose={onClose} />);

  await userEvent.press(screen.getByRole('button', { name: 'Close' }));

  expect(onClose).toHaveBeenCalledTimes(1);
});
