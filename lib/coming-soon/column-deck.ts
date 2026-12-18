/**
 * Pure helpers for the coming-soon card wall.
 * Each column is a shuffled deck repeated until it is tall enough that one
 * copy covers a desktop viewport; the client duplicates that deck for the loop.
 */

/** Cards in one column copy. See the sizing note on `COMING_SOON_COLUMN_MIN_ITEMS`. */
export const COMING_SOON_COLUMN_COUNT = 4;

/**
 * Narrowest card on the wall is about 4.5rem wide at 2:3, plus a 0.375rem gap:
 * about 7.1rem of stride. 24 × 7.1rem ≈ 170rem (~2720px), taller than a 4K window,
 * so the loop never opens a gap even when the catalogue only has a few species.
 */
export const COMING_SOON_COLUMN_MIN_ITEMS = 24;

/** Where each column starts in its deck, so the four strips are not aligned. */
export const COMING_SOON_COLUMN_PHASES = [0, 0.27, 0.51, 0.73] as const;

/** Deterministic [0, 1) generator so the wall matches between SSR and hydration. */
export function seededRandom(seed: number): () => number {
  let state = seed >>> 0;
  return () => {
    state = (Math.imul(1_664_525, state) + 1_013_904_223) >>> 0;
    return state / 0x1_0000_0000;
  };
}

/** Stable seed from catalogue ids so the wall layout is fixed until the catalogue changes. */
export function catalogWallSeed(cards: readonly { id: string }[]): number {
  let hash = 2_166_136_261;
  for (const card of cards) {
    for (let index = 0; index < card.id.length; index += 1) {
      hash ^= card.id.charCodeAt(index);
      hash = Math.imul(hash, 16_777_619);
    }
  }
  return hash >>> 0;
}

/** `random` returns a number in [0, 1), the same contract as `Math.random`. */
export function shuffle<T>(items: readonly T[], random: () => number = Math.random): T[] {
  const copy = items.slice();
  for (let index = copy.length - 1; index > 0; index -= 1) {
    const swapIndex = Math.floor(random() * (index + 1));
    const current = copy[index]!;
    copy[index] = copy[swapIndex]!;
    copy[swapIndex] = current;
  }
  return copy;
}

/** Moves `offset` items from the front to the back. Does not mutate `items`. */
export function rotate<T>(items: readonly T[], offset: number): T[] {
  if (items.length === 0) return [];
  const normalized = ((Math.trunc(offset) % items.length) + items.length) % items.length;
  if (normalized === 0) return items.slice();
  return [...items.slice(normalized), ...items.slice(0, normalized)];
}

/**
 * Repeats independent shuffles of `cards` until the deck has `minItems` entries.
 * A catalogue longer than `minItems` is shuffled once and cut, so a column never
 * mounts the whole catalogue.
 */
export function buildInfiniteColumnDeck<T>(
  cards: readonly T[],
  minItems: number,
  random: () => number = Math.random,
): T[] {
  if (cards.length === 0 || minItems <= 0) return [];

  const deck: T[] = [];
  while (deck.length < minItems) {
    const batch = shuffle(cards, random);
    const room = minItems - deck.length;
    deck.push(...(batch.length > room ? batch.slice(0, room) : batch));
  }
  return deck;
}

/**
 * One deck per column. Columns share the catalogue (the same species may appear
 * in several of them) but each shuffle consumes `random`, so the orders differ.
 */
export function buildCarouselColumns<T>(
  cards: readonly T[],
  columnCount = COMING_SOON_COLUMN_COUNT,
  minItems = COMING_SOON_COLUMN_MIN_ITEMS,
  random: () => number = Math.random,
  phases: readonly number[] = COMING_SOON_COLUMN_PHASES,
): T[][] {
  if (cards.length === 0 || columnCount <= 0 || minItems <= 0) return [];

  return Array.from({ length: columnCount }, (_, index) => {
    const deck = buildInfiniteColumnDeck(cards, minItems, random);
    const phase = phases[index] ?? 0;
    return rotate(deck, Math.floor(deck.length * phase));
  });
}
