import { deckWords, wordsFor, phraseWordIndex, spellingPrompt } from './core.js';

const pageSize = 50;
const decks = [['all', '全部词汇'], ['toefl', '托福 · 基础选词'], ['ielts', '雅思 · 基础选词'], ['custom', '我的导入']];
const alphabet = new Intl.Collator('en', {sensitivity:'base'});

export function createLibraryView({btn, esc, head, dt, icon}) {
  let query = '', topic = '全部', favoritesOnly = false, page = 0;
  let batch = null, viewingBatch = false;

  function availableWords(state) {
    if (viewingBatch && batch) return state.customWords.filter(w => batch.ids.has(w.id));
    return deckWords(state);
  }

  function firstPage() {
    page = 0;
    // A filter can be changed while the search field is pinned well down the list.
    const results = document.getElementById('library-results');
    if (results && results.getBoundingClientRect().top < 0) results.scrollIntoView({block:'start'});
  }

  function clearFilters() {
    query = '';
    topic = '全部';
    favoritesOnly = false;
    firstPage();
  }

  function rows(state) {
    const words = availableWords(state);
    const favorites = new Set(state.favorites);
    const text = query.trim().toLowerCase();
    const matches = words.filter(w =>
      (topic === '全部' || w.topic === topic) &&
      (!favoritesOnly || favorites.has(w.id)) &&
      (!text || [w.word, w.meaning, w.phrase].some(v => v.toLowerCase().includes(text)))
    );
    // Sort only this filtered copy. The study order and original imports stay intact.
    matches.sort((a,b) => alphabet.compare(a.word, b.word));
    const count = matches.length;
    const pages = Math.ceil(count / pageSize);
    page = Math.max(0, Math.min(page, pages - 1));
    const start = page * pageSize;
    const visible = matches.slice(start, start + pageSize);
    const filtered = text || topic !== '全部' || favoritesOnly;
    const bands = new Map();
    for (const word of visible) {
      const initial = word.word[0].toUpperCase();
      if (!bands.has(initial)) bands.set(initial, []);
      bands.get(initial).push(word);
    }
    function highlight(value) {
      const i = text ? value.toLowerCase().indexOf(text) : -1;
      if (i < 0) return esc(value);
      return esc(value.slice(0,i)) + '<mark>' + esc(value.slice(i,i+text.length)) + '</mark>' + esc(value.slice(i+text.length));
    }
    let empty = '';
    if (!count) {
      if (!words.length && state.settings.deck === 'custom' && !viewingBatch) {
        empty = '还没有导入词表。' + btn('import', '导入第一份词表', 'button subtle');
      } else if (favoritesOnly && !words.some(w => favorites.has(w.id))) {
        empty = '当前范围还没有收藏的词。打开任一词条详情，点击星标即可收藏。' + btn('clearLibraryFilters', '查看全部词', 'button subtle');
      } else {
        empty = '没有符合当前条件的词。' + btn('clearLibraryFilters', '清除筛选', 'button subtle');
      }
    }
    function entry(w) {
      const due = state.cards[w.id]?.due;
      const remaining = due ? Math.max(0, +new Date(due) - Date.now()) : null;
      return `<button class="word-row" data-action="detail:${esc(w.id)}">
        <strong lang="en">${highlight(w.word)}${favorites.has(w.id) ? '<span role="img" aria-label="已收藏">' + icon('star') + '</span>' : ''}<small>${esc(w.pos)}</small></strong>
        <span class="word-definition">${highlight(w.meaning)}</span>
        <span class="word-phrase" lang="en">${highlight(w.phrase)}</span>
        <span class="word-topic">${esc(w.topic)}</span>
        <span class="word-due${remaining === 0 ? ' due-now' : ''}">${remaining === null ? '未学' : dt(remaining)}</span>
      </button>`;
    }
    return `<div class="word-table">
      <div class="table-heading">
        <span aria-live="polite">${count} 词</span>
        <span><span class="word-label">单词</span> ${filtered && count ? btn('clearLibraryFilters', '清除筛选', 'text-button') : ''}</span>
        <span class="word-definition">释义</span>
        <span class="word-phrase">常用搭配</span><span class="word-topic">主题</span><span class="word-due">下次复习</span>
      </div>
      ${Array.from(bands, ([initial, words]) => `<section class="index-band">
        <h2 lang="en">${esc(initial)}</h2><div>${words.map(entry).join('')}</div>
      </section>`).join('') || `<div class="empty small library-empty">${empty}</div>`}</div>
      ${pages > 1 ? `<nav class="library-pagination" aria-label="词库分页">${btn('libraryPage:-1', '上一页', 'button subtle', page === 0 ? 'disabled' : '')}<span aria-live="polite">第 ${page + 1} / ${pages} 页 · ${start + 1}–${start + visible.length} / ${count} 词</span>${btn('libraryPage:1', '下一页', 'button subtle', page + 1 >= pages ? 'disabled' : '')}</nav>` : ''}`;
  }

  function clozePreview(state) {
    if (!batch?.ids.size) return '';
    const examples = [];
    for (const word of state.customWords) {
      if (!batch.ids.has(word.id)) continue;
      const index = phraseWordIndex(word.phrase, word.word);
      if (index < 0) continue;
      const mask = spellingPrompt(word.word, 2).mask;
      examples.push('<li><b>' + esc(word.word) + '</b> → ' + esc(word.phrase.slice(0, index) + mask + word.phrase.slice(index + word.word.length)) + '</li>');
      if (examples.length === 3) break;
    }
    if (!examples.length) return '';
    return '<details class="import-cloze" open><summary>拼写题预览 · 独立回忆</summary><ul>' + examples.join('') + '</ul></details>';
  }

  function view(state) {
    const all = wordsFor(state);
    const topics = [...new Set(availableWords(state).map(w => w.topic))];
    if (!topics.includes(topic)) topic = '全部';
    const counts = {all: all.length, custom: state.customWords.length};
    for (const id of ['toefl', 'ielts']) counts[id] = all.filter(w => w.decks?.includes(id)).length;
    const picker = `<label class="deck-picker library-picker">${icon('book')}
      <select id="deck" aria-label="当前学习词库" aria-describedby="deck-note">
        ${decks.map(([id, name]) => `<option value="${id}" ${state.settings.deck === id ? 'selected' : ''}>${name}（${counts[id]}）</option>`).join('')}
      </select>${icon('chevron')}</label>`;
    return `${head('', '词库', '', picker + btn('import', '导入词表', 'button subtle'))}
      ${batch ? `<div class="library-batch"><span role="status">已导入 ${batch.ids.size} 个新词，跳过重复 ${batch.skipped} 条。</span>${batch.ids.size && !viewingBatch ? btn('showImportBatch', `查看刚导入的 ${batch.ids.size} 个词`, 'button subtle') : ''}${viewingBatch ? btn('closeImportBatch', '返回当前词库', 'button subtle') : ''}</div>` : ''}
      ${clozePreview(state)}
      ${viewingBatch ? '<h2 class="library-batch-title">本批新增词</h2>' : ''}
      <div class="library-tools" role="search" aria-label="查找词条">
        <label class="library-search">
          <svg class="icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" aria-hidden="true"><circle cx="10" cy="10" r="7"/><path d="m15 15 6 6"/></svg>
          <input id="search" type="search" aria-label="搜索词库" placeholder="搜索单词、释义或搭配" value="${esc(query)}">
        </label>
        <label class="topic-picker"><select id="topic" aria-label="词库主题">${['全部', ...topics].map(t => `<option value="${esc(t)}" ${topic === t ? 'selected' : ''}>${t === '全部' ? '全部主题' : esc(t)}</option>`).join('')}</select>${icon('chevron')}</label>
        ${btn('favorites', icon('star') + ' 只看收藏', 'button subtle' + (favoritesOnly ? ' selected' : ''), `aria-pressed="${favoritesOnly}"`)}
      </div>
      <div id="library-results">${rows(state)}</div>
      <p class="footnote" id="deck-note">词卡、小游戏和小窗共用所选词库，换词库会保留学习进度。内置词汇为原创基础选词，可另行导入 CSV 或 JSON 词表。</p>`;
  }

  return {
    view, rows, clearFilters,
    search(value) { query = value; firstPage(); },
    setTopic(value) { topic = value; firstPage(); },
    toggleFavorites() { favoritesOnly = !favoritesOnly; firstPage(); },
    movePage(direction) { page += direction; },
    switchDeck() { viewingBatch = false; topic = '全部'; page = 0; },
    recordBatch({importedIds, skipped}) { batch = {ids: new Set(importedIds), skipped}; viewingBatch = false; },
    showBatch(show) { viewingBatch = show; clearFilters(); },
    reset() { batch = null; viewingBatch = false; clearFilters(); }
  };
}
