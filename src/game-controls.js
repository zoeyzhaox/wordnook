// Keyboard, focus, and transient input stay out of the scored game state.
export function createGameControls({root, current, arcade, handle, busy}) {
  let timer, cursor = 0, boardKey = '', draftKey = '', draft = '';
  let untimed = false;
  try { untimed = localStorage.getItem('wordnook-untimed') === 'yes'; } catch {}

  root.addEventListener('change', e => {
    if (e.target.id !== 'untimed') return;
    untimed = e.target.checked;
    try { localStorage.setItem('wordnook-untimed', untimed ? 'yes' : 'no'); } catch {}
  });

  // Keep the cursor and Enter on the same game, even after switching input devices.
  function pickMode(e) {
    const next = e.target.closest('.mode-start:enabled');
    if (!next || next.classList.contains('picked') || e.pointerType === 'touch') return;
    next.parentElement.querySelector('.picked')?.classList.remove('picked');
    next.classList.add('picked');
    if (e.type === 'pointermove' && document.activeElement?.matches('.mode-start')) {
      next.focus({preventScroll:true});
    }
  }
  root.addEventListener('pointermove', pickMode);
  root.addEventListener('focusin', pickMode);

  // Fill the printed blanks with the learner's own letters, without grading as they type.
  function showLetters(value) {
    const mask = root.querySelector('.letter-mask');
    if (!mask) return;
    const letters = text => text.normalize('NFKC').replace(/[^a-z]/gi,'').toLowerCase();
    const gaps = mask.querySelectorAll('.gap');
    const prefix = letters(mask.dataset.mask.split('_')[0]);
    let text = letters(value);
    if (prefix && text.length > gaps.length && text.startsWith(prefix)) text = text.slice(prefix.length);
    gaps.forEach((gap, i) => { gap.textContent = text[i] || ''; });
  }
  root.addEventListener('input', e => {
    if (e.target.id !== 'spelling') return;
    draft = e.target.value;
    if (!e.isComposing) showLetters(draft);
  });

  function focus(node) {
    if (!node) return;
    node.focus({preventScroll:true});
    const bounds = node.getBoundingClientRect();
    const bottom = root.querySelector('nav')?.getBoundingClientRect();
    const edge = bottom?.top > window.innerHeight / 2 ? bottom.top : window.innerHeight;
    if (bounds.top < 0 || bounds.bottom > edge) node.scrollIntoView({block:'nearest'});
  }
  function pointTo(card, moveFocus) {
    if (!card) return;
    cursor = Number(card.dataset.index);
    root.querySelectorAll('.memory-card').forEach(el => { el.tabIndex = el === card ? 0 : -1; });
    if (moveFocus) focus(card);
  }
  function restoreCursor(moveFocus) {
    const cards = [...root.querySelectorAll('.memory-card')];
    const card = cards.slice(cursor).concat(cards.slice(0,cursor)).find(el => !el.disabled);
    pointTo(card, moveFocus);
  }
  function moveCursor(key) {
    const board = root.querySelector('.memory-board');
    if (!board) return;
    const cards = [...board.querySelectorAll('.memory-card')];
    const columns = getComputedStyle(board).gridTemplateColumns.split(' ').length;
    const step = {ArrowLeft:-1, ArrowRight:1, ArrowUp:-columns, ArrowDown:columns}[key];
    for (let n = 1; n <= cards.length; n++) {
      const index = (cursor + step * n + cards.length * columns) % cards.length;
      if (!cards[index].disabled) return pointTo(cards[index], true);
    }
  }
  root.addEventListener('focusin', e => {
    if (e.target.matches('.memory-card')) pointTo(e.target,false);
  });

  function armTimer() {
    clearTimeout(timer);
    const g = current();
    if (!g || g.completed || g.mode !== 'memory' || !g.feedback || g.stageComplete || document.hidden) return;
    const {id,level,moves} = g;
    timer = setTimeout(() => {
      const now = current();
      if (now?.id !== id || now.level !== level || now.moves !== moves || !now.feedback || now.completed || document.hidden) return;
      if (busy()) return armTimer();
      handle('memoryContinue:auto');
    }, g.feedback.correct ? 1050 : 2200);
  }
  document.addEventListener('visibilitychange', armTimer);

  function refresh(game) {
    if (!game && !root.querySelector('.game-index .picked')) {
      root.querySelector('.game-index .mode-start:enabled')?.classList.add('picked');
    }
    // Preserve drafts across navigation, changing appearance and the end-game dialog.
    const key = game?.mode === 'phrase' && !game.completed && !game.feedback ? game.id+':'+game.index : '';
    if (draftKey !== key) { draftKey = key; draft = ''; }
    const input = root.querySelector('#spelling');
    if (input && draft) { input.value = draft; showLetters(draft); }
    if (game?.mode === 'memory' && !game.completed) {
      const next = game.id + ':' + game.level;
      if (boardKey !== next) { cursor = 0; boardKey = next; }
      restoreCursor(false);
    }
    armTimer();
  }

  function step({auto = false, restore = true} = {}) {
    const g = current();
    if (!auto && (g?.mode !== 'memory' || !root.querySelector('.memory-play') || !g.moves && !g.open.length)) window.scrollTo(0,0);
    if (g?.mode === 'memory' && !g.completed) {
      if (g.stageComplete || (g.feedback && !g.feedback.correct)) {
        focus(root.querySelector('.memory-feedback button'));
      } else restoreCursor(restore);
      return;
    }
    const target = root.querySelector('.feedback [data-action="nextQuestion"], .revive-row [data-action="endGame"], #spelling:not(:disabled), .finish [data-action="retryMistakes"], .finish-actions button');
    // Avoid an accidental first choice on Enter after an arcade miss.
    focus(target || root.querySelector('.game-question .eyebrow') || root.querySelector('main h1'));
  }

  function keydown(e) {
    const g = current();
    if (e.isComposing || e.target.isContentEditable) return;
    if (!g) {
      const menu = root.querySelector('.game-index');
      if (!menu || e.shiftKey || e.target.closest('button:not(.mode-start),a,summary')) return;
      const modes = [...menu.querySelectorAll('.mode-start:enabled')];
      if (!modes.length) return;
      const index = modes.findIndex(mode => mode.classList.contains('picked'));
      const step = e.key === 'ArrowUp' ? -1 : e.key === 'ArrowDown' ? 1 : 0;
      if (step) {
        e.preventDefault();
        focus(modes[((index < 0 ? 0 : index) + step + modes.length) % modes.length]);
      } else if (e.key === 'Enter') {
        e.preventDefault();
        if (!e.repeat && !busy()) modes[Math.max(0,index)].click();
      }
      return;
    }
    if (g.completed) return;
    const key = e.key;
    const arrow = ['ArrowRight','ArrowDown','ArrowLeft','ArrowUp'].includes(key);
    const number = /^[1-4]$/.test(key);
    const prevent = () => e.preventDefault();
    if (e.repeat && (number || key === 'Enter' || key === ' ' || key === 'Escape' || e.code === 'KeyP')) return prevent();
    if (g.mode === 'memory') {
      if (arrow) { prevent(); moveCursor(key); }
      else if (key === 'Enter' && g.feedback && !e.target.closest('button:not(.memory-card)')) {
        prevent();
        handle(g.stageComplete ? 'memoryNext' : 'memoryContinue');
      }
      return;
    }
    if (!g.feedback && ['flight','fishing'].includes(g.mode)) {
      if (number) { prevent(); arcade.select(Number(key)-1); }
      else if (key === 'ArrowLeft' || key === 'ArrowRight') {
        prevent();
        arcade.move(key === 'ArrowLeft' ? -1 : 1);
      } else if (e.code === 'KeyP' || key === 'Escape') { prevent(); arcade.toggle(); }
      else if (key === ' ' && !e.target.closest('button:not(.arcade-target,[data-action=arcadeLeft],[data-action=arcadeRight])')) {
        if (e.target.closest('.arcade-target') && !root.querySelector('.arcade-target.aimed')) return;
        prevent(); arcade.fire();
      }
      return;
    }
    if (g.feedback?.needsCheck || (g.mode === 'meaning' && !g.feedback)) {
      const options = [...root.querySelectorAll('.game-question .choice')];
      if (number) { prevent(); options[Number(key)-1]?.click(); }
      else if (arrow && options.length) {
        prevent();
        const i = options.indexOf(document.activeElement);
        const columns = getComputedStyle(options[0].parentElement).gridTemplateColumns.split(' ').length;
        const verticalStep = Math.min(columns,Math.max(1,options.length-1));
        const step = {ArrowLeft:-1,ArrowRight:1,ArrowDown:verticalStep,ArrowUp:-verticalStep}[key];
        focus(options[i < 0 ? (step < 0 ? options.length-1 : 0) : (i+step+options.length)%options.length]);
      }
    } else if (g.feedback && key === 'Enter' && !e.target.closest('button,summary,a')) {
      prevent(); root.querySelector('.feedback [data-action="nextQuestion"]')?.click();
    }
  }
  return {refresh, step, keydown, getUntimed:() => untimed};
}
