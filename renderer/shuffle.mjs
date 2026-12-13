/* ExoPlayer-style shuffle order (mirrors MusicPlayerQueue.kt):
 * a permutation of queue indices; playback advances through the permutation.
 * Play-next splices the inserted index into the permutation right after the
 * current position (placeInsertedIndexInShuffleOrder); appends go to the end
 * of the permutation (not scattered randomly through it). */
export function shuffledIndices(count, currentIndex, rng = Math.random) {
  const rest = [];
  for (let i = 0; i < count; i++) if (i !== currentIndex) rest.push(i);
  for (let i = rest.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [rest[i], rest[j]] = [rest[j], rest[i]];
  }
  return currentIndex >= 0 && currentIndex < count ? [currentIndex, ...rest] : rest;
}

export function nextIndexInOrder(order, queueIndex, { repeatAll = false } = {}) {
  if (!order?.length) return -1;
  const pos = order.indexOf(queueIndex);
  if (pos === -1) return order[0];
  if (pos + 1 < order.length) return order[pos + 1];
  return repeatAll ? order[0] : -1;
}

export function prevIndexInOrder(order, queueIndex) {
  if (!order?.length) return -1;
  const pos = order.indexOf(queueIndex);
  return pos > 0 ? order[pos - 1] : -1;
}

/** Insert newIndex (already spliced into the queue array) right after the current position. */
export function insertAfterCurrent(order, queueIndex, newIndex) {
  const shifted = order.map((v) => (v >= newIndex ? v + 1 : v));
  const pos = shifted.indexOf(queueIndex);
  shifted.splice(pos === -1 ? shifted.length : pos + 1, 0, newIndex);
  return shifted;
}

/** Append a new queue item (at newIndex = old length) to the end of the permutation. */
export function appendToOrder(order, newIndex) {
  return [...order, newIndex];
}

/** Rebuild a permutation after queue edits (remove/reorder): current first, rest shuffled. */
export function rebuildOrder(count, queueIndex, rng = Math.random) {
  return shuffledIndices(count, queueIndex, rng);
}
