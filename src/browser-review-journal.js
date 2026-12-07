import {transition, wordsFor} from './core.js';

const stateKey = 'wordnook-v1';
const prefix = 'wordnook-review-intent-v1:';

function validReview({id, rating, at} = {}) {
  return typeof id === 'string' && id.length > 0 && id.length <= 100
    && [1, 2, 3, 4].includes(rating)
    && Number.isSafeInteger(at) && at >= 0 && at <= 8.64e15;
}

// A tap is staged synchronously, before asking the asynchronous workspace lock.
// The journal contains no text, only a local vocabulary ID, grade and click time.
export function stageBrowserReview(storage, action) {
  const {id, rating} = action;
  const key = prefix + crypto.randomUUID();
  const intent = {id, rating, at: Date.now()};
  if (action.type !== 'review' || !validReview(intent)) throw Error('无效的学习记录');
  storage.setItem(key, JSON.stringify(intent));
  return {...intent, key};
}

export function browserReviewResult(state, {id, rating, at}) {
  // The history entry itself is the receipt. No secondary acknowledgement can
  // be lost between persisting the state and clearing the separate journal key.
  const scheduled = state.history.some(entry => entry.source === 'card' && entry.id === id
    && entry.rating === rating && entry.at === at);
  return {scheduled, reward: 0};
}

function clearIntent(storage, key) {
  try { storage.removeItem(key); } catch { /* A committed receipt makes a later retry safe. */ }
}

// Call under the same lock as the existing workspace read and writes. Older
// browsers without Web Locks use the same synchronous fallback as before.
export function drainBrowserReviews(storage, base) {
  const entries = [];
  const count = storage.length;
  for (let index = 0; index < count; index++) {
    const key = storage.key(index);
    if (!key?.startsWith(prefix)) continue;
    const raw = storage.getItem(key);
    if (!raw) continue;
    let intent;
    try { intent = JSON.parse(raw); } catch { continue; }
    if (intent && validReview(intent)) entries.push({...intent, key});
  }
  entries.sort((a,b) => a.at - b.at || a.key.localeCompare(b.key));

  let state = base;
  const results = new Map();
  if (entries.length) {
    const available = new Set(wordsFor(base).map(word => word.id));
    for (const intent of entries) {
      const previous = browserReviewResult(state, intent);
      // A restored workspace can remove a word which had been staged in a
      // different tab. Do not reintroduce the word or block access to progress.
      if (previous.scheduled || !available.has(intent.id)) {
        results.set(intent.key, previous);
        continue;
      }
      const next = transition(state, {type:'review', id:intent.id, rating:intent.rating}, intent.at);
      state = next.state;
      results.set(intent.key, next.result);
    }
    if (state !== base) storage.setItem(stateKey, JSON.stringify(state));
    for (const intent of entries) clearIntent(storage, intent.key);
  }
  return {state, results};
}
