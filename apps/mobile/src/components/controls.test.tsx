import { afterEach, expect, jest, test } from '@jest/globals';
import { fireEvent, render, screen, userEvent } from '@testing-library/react-native';
import { useState } from 'react';
import { AccessibilityInfo, StyleSheet } from 'react-native';

import { TestProviders } from '../fixtures/TestProviders';
import { Button, Link, Sheet, Strip, TextField, type SheetProps, type TextFieldProps } from './index';

const announce = jest.mocked(AccessibilityInfo.announceForAccessibility);
const moveFocus = jest.mocked(AccessibilityInfo.sendAccessibilityEvent);
const isReduceMotionEnabled = jest.mocked(AccessibilityInfo.isReduceMotionEnabled);

afterEach(() => {
  jest.clearAllMocks();
  isReduceMotionEnabled.mockResolvedValue(false);
});

function Field(props: Partial<TextFieldProps>) {
  const [value, setValue] = useState('Mara');
  return <TextField label="Your name" value={value} onChangeText={setValue} hint="So friends know who made it" {...props} />;
}

test('a delete button that is busy ignores taps', async () => {
  const onPress = jest.fn();
  await render(<Button label="Delete plan" kind="delete" loading onPress={onPress} />);

  await userEvent.press(screen.getByRole('button', { name: 'Delete plan' }));

  expect(onPress).not.toHaveBeenCalled();
});

test('VoiceOver hears why a button is off', async () => {
  await render(<Button label="Choose what to do" disabledReason="Dea still needs an area" onPress={() => {}} />);

  expect(screen.getByRole('button')).toHaveProp('accessibilityHint', 'Dea still needs an area');
});

test.each([
  [false, 'transform'],
  [true, 'opacity'],
])('with Reduce Motion %s, a press changes the %s', async (isReduced, changed) => {
  isReduceMotionEnabled.mockResolvedValue(isReduced);
  await render(<Button label="Start a plan" onPress={() => {}} />);

  const style = StyleSheet.flatten(screen.getByRole('button').props.style);

  expect(Object.keys(style).filter((key) => key === 'transform' || key === 'opacity')).toEqual([changed]);
});

test('a link calls its action', async () => {
  const onPress = jest.fn();
  await render(<Link label="Undo" onPress={onPress} />);

  await userEvent.press(screen.getByRole('button', { name: 'Undo' }));

  expect(onPress).toHaveBeenCalledTimes(1);
});

test('a field error replaces the hint, is announced, and takes VoiceOver to the field', async () => {
  await render(<Field />);
  expect(announce).not.toHaveBeenCalled();

  await screen.rerender(<Field error="Two people are called Mara" />);

  expect(screen.queryByText('So friends know who made it')).toBeNull();
  expect(screen.getByText('Two people are called Mara')).toBeOnTheScreen();
  expect(announce).toHaveBeenCalledWith('Two people are called Mara');
  expect(moveFocus).toHaveBeenCalledWith(expect.anything(), 'focus');
});

test('a field that is off cannot be typed in or cleared', async () => {
  await render(<Field disabled clearLabel="Clear name" />);

  await userEvent.type(screen.getByLabelText('Your name'), ' Cruz');

  expect(screen.getByLabelText('Your name')).toHaveDisplayValue('Mara');
  expect(screen.queryByRole('button', { name: 'Clear name' })).toBeNull();
});

test('the X empties the field, then goes away', async () => {
  await render(<Field clearLabel="Clear name" />);

  await userEvent.press(screen.getByRole('button', { name: 'Clear name' }));

  expect(screen.getByLabelText('Your name')).toHaveDisplayValue('');
  expect(screen.queryByRole('button', { name: 'Clear name' })).toBeNull();
});

test('a strip is announced and offers its link', async () => {
  const onPress = jest.fn();
  await render(<Strip text="5 places declined" link={{ label: 'Undo', onPress }} />);

  await userEvent.press(screen.getByRole('button', { name: 'Undo' }));

  expect(announce).toHaveBeenCalledWith('5 places declined');
  expect(onPress).toHaveBeenCalledTimes(1);
});

async function openSheet(props: Partial<SheetProps> = {}) {
  const onKeep = jest.fn();
  const onDelete = jest.fn();
  await render(
    <Sheet question="Delete “Mall, then cafe”?" body="This can't be undone." onKeep={onKeep} {...props}>
      <Button label="Delete plan" kind="delete" loading={props.busy} onPress={onDelete} />
    </Sheet>,
    { wrapper: TestProviders },
  );
  const waysToKeep = {
    outside: () => fireEvent.press(screen.getByTestId('sheet-outside')),
    'the system': () => fireEvent(screen.getByTestId('sheet'), 'requestClose'),
  };
  return { onKeep, onDelete, waysToKeep };
}

test('closing a sheet in any way keeps the thing', async () => {
  const { onKeep, onDelete, waysToKeep } = await openSheet();

  await waysToKeep.outside();
  await waysToKeep['the system']();
  await userEvent.press(screen.getByRole('button', { name: 'Keep it' }));

  expect(onKeep).toHaveBeenCalledTimes(3);
  expect(onDelete).not.toHaveBeenCalled();
});

test('a sheet cannot be closed while its answer is being sent', async () => {
  const { onKeep, waysToKeep } = await openSheet({ busy: true });

  await waysToKeep.outside();
  await waysToKeep['the system']();

  expect(screen.queryByRole('button', { name: 'Keep it' })).toBeNull();
  expect(onKeep).not.toHaveBeenCalled();
});

test('a sheet that failed stays open and says so', async () => {
  await openSheet({ error: { title: 'Not deleted', body: 'Check your internet, then try again.' } });

  expect(screen.getByText('Not deleted')).toBeOnTheScreen();
  expect(announce).toHaveBeenCalledWith('Not deleted. Check your internet, then try again.');
  expect(screen.getByRole('button', { name: 'Delete plan' })).toBeEnabled();
});
