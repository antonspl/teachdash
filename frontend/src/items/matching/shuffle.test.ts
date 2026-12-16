import { expect, test } from 'vitest'
import { shuffledRights } from './shuffle'

const lefts = ['apple', 'dog', 'house', 'tree', 'cat', 'sun']
const rights = ['яблоко', 'собака', 'дом', 'дерево', 'кошка', 'солнце']

test('the result is a permutation of the rights', () => {
  const result = shuffledRights(lefts, rights)
  expect(result).toHaveLength(rights.length)
  expect([...result].sort()).toEqual([...rights].sort())
})

test('the same texts give the same order whatever the order or the assignment of the pairs', () => {
  const first = shuffledRights(lefts, rights)
  // the pairs in another order
  expect(shuffledRights([...lefts].reverse(), [...rights].reverse())).toEqual(
    first,
  )
  // the lefts in one order and the rights in another (another assignment)
  expect(shuffledRights(lefts, [...rights].reverse())).toEqual(first)
  expect(shuffledRights([...lefts].reverse(), rights)).toEqual(first)
})

test('the order is stable across calls and the input arrays are not changed', () => {
  const l = [...lefts]
  const r = [...rights]
  expect(shuffledRights(l, r)).toEqual(shuffledRights(l, r))
  expect(l).toEqual(lefts)
  expect(r).toEqual(rights)
})

test('other texts can give another order, and one right gives itself', () => {
  const orders = new Set(
    Array.from({ length: 8 }, (_, i) =>
      shuffledRights(
        lefts.map((l) => `${l}${i}`),
        rights,
      ).join('|'),
    ),
  )
  expect(orders.size).toBeGreaterThan(1)
  expect(shuffledRights(['a'], ['b'])).toEqual(['b'])
  expect(shuffledRights([], [])).toEqual([])
})
