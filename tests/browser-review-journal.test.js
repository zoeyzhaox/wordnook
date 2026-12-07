import {test} from 'node:test';
import assert from 'node:assert/strict';
import {stageBrowserReview, drainBrowserReviews, browserReviewResult} from '../src/browser-review-journal.js';
import {initialState, queue} from '../src/core.js';

const workspace = 'wordnook-v1';
function storage() {
  const data = new Map();
  return {
    get length() { return data.size; },
    key(index) { return [...data.keys()][index] ?? null; },
    getItem(key) { return data.get(key) ?? null; },
    setItem(key,value) { data.set(key, String(value)); },
    removeItem(key) { data.delete(key); },
  };
}
const read = store => JSON.parse(store.getItem(workspace)) ?? initialState();
const grade = (id,rating=3) => ({type:'review',id,rating});

test('a review survives reload even before its turn at the lock', () => {
  const store = storage();
  const word = queue(initialState())[0];
  const pending = stageBrowserReview(store, grade(word.id));
  assert.equal(read(store).history.length, 0);
  assert.ok(store.getItem(pending.key));
  const recovered = drainBrowserReviews(store, read(store));
  assert.deepEqual(recovered.results.get(pending.key), {scheduled:true,reward:0});
  assert.equal(read(store).history[0].at, pending.at);
  assert.equal(read(store).history[0].id, word.id);
  assert.equal(store.getItem(pending.key), null);
  assert.equal(drainBrowserReviews(store, read(store)).state.history.length, 1);
});

test('a pending receipt is idempotent after a restart before journal cleanup', () => {
  const store = storage();
  const pending = stageBrowserReview(store, grade(queue(initialState())[0].id));
  const remove = store.removeItem;
  store.removeItem = () => { throw Error('cleanup interrupted'); };
  drainBrowserReviews(store, read(store));
  const afterCommit = read(store);
  assert.ok(store.getItem(pending.key));
  store.removeItem = remove;
  const recovered = drainBrowserReviews(store, afterCommit);
  assert.equal(recovered.state, afterCommit);
  assert.equal(recovered.state.history.length, 1);
  assert.equal(store.getItem(pending.key), null);
  assert.deepEqual(browserReviewResult(read(store), pending), {scheduled:true,reward:0});
});

test('a failed state write leaves the intention available to retry', () => {
  const store = storage();
  const pending = stageBrowserReview(store, grade(queue(initialState())[0].id));
  const set = store.setItem;
  store.setItem = (key,value) => { if(key === workspace) throw Error('write interrupted'); set(key,value); };
  assert.throws(() => drainBrowserReviews(store, read(store)), /write interrupted/);
  assert.ok(store.getItem(pending.key));
  assert.equal(read(store).history.length, 0);
  store.setItem = set;
  assert.equal(drainBrowserReviews(store, read(store)).state.history.length, 1);
});

test('two tabs can stage different words and do not duplicate the same grade', () => {
  const store = storage();
  const [a,b] = queue(initialState());
  const own = stageBrowserReview(store, grade(a.id,2));
  stageBrowserReview(store, grade(a.id,3));
  stageBrowserReview(store, grade(b.id,4));
  const {state, results} = drainBrowserReviews(store, read(store));
  assert.equal(state.history.length, 2);
  assert.deepEqual(new Set(state.history.map(entry=>entry.id)),new Set([a.id,b.id]));
  assert.equal(browserReviewResult(read(store),own).scheduled,results.get(own.key).scheduled);
  assert.equal(drainBrowserReviews(store, read(store)).results.size, 0);
});

test('a word removed by a restore does not resurface or stop another grade', () => {
  const store = storage();
  const stale = stageBrowserReview(store,grade('custom:obsolete'));
  stageBrowserReview(store,grade(queue(initialState())[0].id));
  const {state, results} = drainBrowserReviews(store, read(store));
  assert.equal(state.history.length, 1);
  assert.equal(results.get(stale.key).scheduled, false);
  assert.equal(store.getItem(stale.key), null);
});
