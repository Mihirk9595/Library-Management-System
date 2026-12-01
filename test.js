import { test } from 'node:test';
import assert from 'node:assert';

test('Basic test - always passes', () => {
  assert.strictEqual(1 + 1, 2);
});

test('Another simple check', () => {
  assert.ok(true);
});
