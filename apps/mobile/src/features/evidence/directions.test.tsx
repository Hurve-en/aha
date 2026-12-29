import { beforeEach, expect, jest, test } from '@jest/globals';
import { render, screen, userEvent } from '@testing-library/react-native';
import { ActionSheetIOS, Linking, Settings, Text } from 'react-native';

import { fiveOutings, samplePlan } from '../../fixtures';
import { TestProviders } from '../../fixtures/TestProviders';
import { matchPeople } from '../../outing';
import { MAP_APP } from './directions';
import { OpenedOuting } from './OpenedOuting';

const openURL = jest.spyOn(Linking, 'openURL');
const sheet = jest.spyOn(ActionSheetIOS, 'showActionSheetWithOptions');

/** The next taps in the native sheet, one for each time it opens. */
const willChoose = (...answers: string[]) => {
  for (const answer of answers) {
    sheet.mockImplementationOnce(({ options }, onChoose) => {
      expect(options).toContain(answer);
      onChoose(options.indexOf(answer));
    });
  }
};
const openOuting = (index = 0) =>
  render(
    <TestProviders>
      <OpenedOuting
        outings={fiveOutings.outings}
        index={index}
        people={matchPeople(samplePlan.travellers, fiveOutings.origins)}
        lines={null}
        isFirstTime={false}
        top={null}
        buttons={<Text>Buttons</Text>}
        onShowMap={() => {}}
      />
    </TestProviders>,
  );
const press = (name: string | RegExp) => userEvent.press(screen.getByRole('button', { name }));
const openedSites = () => openURL.mock.calls.map(([url]) => new URL(url).host);

beforeEach(() => {
  Settings.set({ [MAP_APP]: undefined });
  openURL.mockReset().mockResolvedValue(undefined);
  sheet.mockReset();
});

test('asks once, then opens the same app for every stop and every outing', async () => {
  willChoose('Waze');
  await openOuting();
  expect(screen.queryByText(/^Opens in/)).toBeNull();
  await press('Directions to Sample Mall');
  expect(screen.getAllByText('Opens in Waze')).toHaveLength(1);

  await press('Directions to Sample Cafe, opens in Waze');
  await screen.unmount();
  await openOuting(1);
  await press('Directions to Test Mall, opens in Waze');

  expect(sheet).toHaveBeenCalledTimes(1);
  expect(openedSites()).toEqual(['waze.com', 'waze.com', 'waze.com']);
});

test('the app can be changed without opening anything, and cancelling keeps it', async () => {
  Settings.set({ [MAP_APP]: 'Waze' });
  await openOuting();
  willChoose('Cancel', 'Apple Maps');

  await press('Change the map app');
  expect(screen.getByText('Opens in Waze')).toBeOnTheScreen();
  await press('Change the map app');
  expect(screen.getByText('Opens in Apple Maps')).toBeOnTheScreen();
  expect(openURL).not.toHaveBeenCalled();

  await press(/^Directions to Sample Mall/);
  expect(openedSites()).toEqual(['maps.apple.com']);
});

test('when the remembered app fails, says so, asks again and remembers the one that worked', async () => {
  Settings.set({ [MAP_APP]: 'Waze' });
  openURL.mockRejectedValueOnce(new Error('No app'));
  willChoose('Google Maps');
  await openOuting();
  await press(/^Directions to Sample Mall/);

  expect(sheet.mock.calls[0]?.[0]).toMatchObject({ title: "Couldn't open Waze", message: 'Try another map app.' });
  expect(openedSites()).toEqual(['waze.com', 'www.google.com']);
  expect(screen.getByText('Opens in Google Maps')).toBeOnTheScreen();
});

test('an app that never opened is not remembered', async () => {
  openURL.mockRejectedValueOnce(new Error('No app'));
  willChoose('Waze', 'Cancel');
  await openOuting();
  await press('Directions to Sample Mall');

  expect(sheet).toHaveBeenCalledTimes(2);
  expect(screen.queryByText(/^Opens in/)).toBeNull();
});

test.each([['an app we no longer offer', 'Old Maps'], ['a number', 1], ['an object', { app: 'Waze' }], ['an empty text', '']])(
  'a stored value that is %s counts as no choice',
  async (_what, stored) => {
    Settings.set({ [MAP_APP]: stored });
    willChoose('Cancel');
    await openOuting();
    expect(screen.queryByText(/^Opens in/)).toBeNull();
    await press('Directions to Sample Mall');

    expect(sheet).toHaveBeenCalledTimes(1);
    expect(openURL).not.toHaveBeenCalled();
  },
);
