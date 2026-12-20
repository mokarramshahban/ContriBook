import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildExpenseSplits,
  computeRoomBalances,
} from '../src/services/balanceService.js';

test('buildExpenseSplits distributes remainder deterministically in equal split', () => {
  const splits = buildExpenseSplits({
    amount: 100,
    splitType: 'equal',
    roomMemberIds: ['u1', 'u2', 'u3'],
  });

  assert.equal(splits.length, 3);
  assert.deepEqual(
    splits.map((s) => s.amount),
    [33.34, 33.33, 33.33]
  );
  const sum = splits.reduce((acc, s) => acc + Math.round(s.amount * 100), 0);
  assert.equal(sum, 10000);
});

test('buildExpenseSplits rejects exact splits whose sum does not match total', () => {
  assert.throws(
    () =>
      buildExpenseSplits({
        amount: 500,
        splitType: 'exact',
        roomMemberIds: ['u1', 'u2'],
        exactSplits: [
          { user: 'u1', amount: 200 },
          { user: 'u2', amount: 250 },
        ],
      }),
    /Exact splits sum/
  );
});

test('computeRoomBalances minimizes settlements and reflects recorded settlements', () => {
  const members = [
    { user: { _id: 'u1', name: 'John Doe' } },
    { user: { _id: 'u2', name: 'Jane Doe' } },
    { user: { _id: 'u3', name: 'Jon Snow' } },
  ];

  const expenses = [
    {
      amount: 3000,
      paidBy: 'u1',
      splits: [
        { user: 'u1', amount: 1000 },
        { user: 'u2', amount: 1000 },
        { user: 'u3', amount: 1000 },
      ],
    },
  ];

  const settlements = [
    {
      fromUser: 'u2',
      toUser: 'u1',
      amount: 1000,
    },
  ];

  const result = computeRoomBalances({ members, expenses, settlements });

  assert.equal(result.totalRoomSpend, 3000);
  assert.equal(result.simplifiedDebts.length, 1);
  assert.equal(result.simplifiedDebts[0].from._id, 'u3');
  assert.equal(result.simplifiedDebts[0].to._id, 'u1');
  assert.equal(result.simplifiedDebts[0].amount, 1000);
});
