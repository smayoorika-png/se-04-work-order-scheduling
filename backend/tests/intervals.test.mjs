import { test } from 'node:test';
import assert from 'node:assert/strict';
import { intervalsOverlap } from '../src/services/schedulingService.js';
import { pool } from '../src/db.js';
import { after } from 'node:test';

const at = time => '2027-01-04T' + time + ':00';
test('overlap: 10:00–11:00 vs 10:30–11:30', () => {
  assert.equal(intervalsOverlap(at('10:00'),at('11:00'),at('10:30'),at('11:30')),true);
});
test('exact boundary is permitted in both directions', () => {
  assert.equal(intervalsOverlap(at('10:00'),at('11:00'),at('11:00'),at('12:00')),false);
  assert.equal(intervalsOverlap(at('11:00'),at('12:00'),at('10:00'),at('11:00')),false);
});
test('contained and identical intervals conflict', () => {
  assert.equal(intervalsOverlap(at('10:00'),at('11:00'),at('10:15'),at('10:30')),true);
  assert.equal(intervalsOverlap(at('10:00'),at('11:00'),at('10:00'),at('11:00')),true);
});
after(async()=>pool.end());
