import test from 'node:test';
import assert from 'node:assert/strict';
import { malagasyPhoneSchema } from '../src/utils/malagasy-phone.js';

test('normalizes Malagasy phone numbers to +261 and nine national digits', () => {
  assert.equal(malagasyPhoneSchema.parse('+261 34 12 345 67'), '+261341234567');
  assert.equal(malagasyPhoneSchema.parse('034 12 345 67'), '+261341234567');
  assert.equal(malagasyPhoneSchema.parse('341234567'), '+261341234567');
});

test('accepts empty optional phones and rejects incorrect digit counts', () => {
  assert.equal(malagasyPhoneSchema.parse(''), null);
  assert.equal(malagasyPhoneSchema.parse(null), null);
  assert.throws(() => malagasyPhoneSchema.parse('+26134123456'));
  assert.throws(() => malagasyPhoneSchema.parse('+261034123456'));
});
