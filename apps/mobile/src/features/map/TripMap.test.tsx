import { expect, test } from '@jest/globals';
import { render, screen } from '@testing-library/react-native';

import { people, threePlaces } from '../../fixtures';
import { TripMap } from './TripMap';

test('credits OpenStreetMap', async () => {
  await render(<TripMap people={people(threePlaces)} places={threePlaces.places} chosenPlaceId={null} coveredBottom={0} />);

  expect(screen.getByRole('link', { name: /© OpenStreetMap contributors/ })).toBeOnTheScreen();
});
