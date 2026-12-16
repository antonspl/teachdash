// The order of the right items a student gets for a matching item (item-matching, the
// backend's recipe): the sorted rights shuffled with a seed made from the sorted lefts and the
// sorted rights joined by U+0000. It is a function of the two sets alone, so the same texts
// give the same order whatever the order or the assignment of the pairs. It is not a port of
// the backend's `java.util.Random`: the preview's order may differ from the student's.

// The sorted copy, in UTF-16 code unit order as `String.compareTo` and the default `sort` do.
function sorted(values: readonly string[]): string[] {
  return [...values].sort()
}

// A 32-bit seed as `String.hashCode` computes it over the UTF-16 code units.
function hashCode(text: string): number {
  let hash = 0
  for (let i = 0; i < text.length; i++) {
    hash = (Math.imul(hash, 31) + text.charCodeAt(i)) | 0
  }
  return hash
}

// A small seeded generator (mulberry32): numbers in [0, 1).
function mulberry32(seed: number): () => number {
  let state = seed >>> 0
  return () => {
    state = (state + 0x6d2b79f5) >>> 0
    let t = state
    t = Math.imul(t ^ (t >>> 15), t | 1)
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61)
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

export function shuffledRights(
  lefts: readonly string[],
  rights: readonly string[],
): string[] {
  const result = sorted(rights)
  const seed = hashCode([...sorted(lefts), ...result].join('\u0000'))
  const random = mulberry32(seed)
  for (let i = result.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1))
    ;[result[i], result[j]] = [result[j], result[i]]
  }
  return result
}
