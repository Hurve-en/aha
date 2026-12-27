import assert from 'node:assert/strict';
import { test } from 'node:test';

// Types and tests need at least one file here. Delete this once another test exists.
test('Node runs TypeScript directly', () => {
  const minutes: number = 5;
  assert.equal(minutes, 5);
});
