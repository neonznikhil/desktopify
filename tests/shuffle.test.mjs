import { test } from 'node:test';
import assert from 'node:assert/strict';
import { shuffledIndices, nextIndexInOrder, prevIndexInOrder, insertAfterCurrent, appendToOrder } from '../renderer/shuffle.mjs';

test('shuffledIndices is a permutation starting at current', () => {
  const order = shuffledIndices(6, 2, () => 0.5);
  assert.deepEqual([...order].sort((a, b) => a - b), [0, 1, 2, 3, 4, 5]);
  assert.equal(order[0], 2);
});

test('next/prev walk the permutation, repeat wraps only when allowed', () => {
  const order = [2, 5, 0, 3];
  assert.equal(nextIndexInOrder(order, 2), 5);
  assert.equal(nextIndexInOrder(order, 0), 3);
  assert.equal(nextIndexInOrder(order, 3), -1);
  assert.equal(nextIndexInOrder(order, 3, { repeatAll: true }), 2);
  assert.equal(prevIndexInOrder(order, 5), 2);
  assert.equal(prevIndexInOrder(order, 2), -1);
});

test('insertAfterCurrent splices into permutation after current (play-next under shuffle)', () => {
  // queue [A,B,C,D], current B (idx1), order [1,3,0,2]; insert X at index 2 → queue [A,B,X,C,D], order values >=2 shift
  const order = insertAfterCurrent([1, 3, 0, 2], 1, 2);
  assert.equal(nextIndexInOrder(order, 1), 2); // X plays next
  assert.deepEqual([...order].sort((a, b) => a - b), [0, 1, 2, 3, 4]);
});

test('appendToOrder puts appended item last in permutation', () => {
  const order = appendToOrder([1, 0], 2);
  assert.deepEqual(order, [1, 0, 2]);
  assert.equal(nextIndexInOrder(order, 0), 2);
});
