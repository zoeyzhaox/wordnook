// Aiming and the clock are local to the current question. The reducer handles scoring.
export function createArcade({getState, getRoute, getUntimed = () => false, answer, toast}) {
  const reduced = window.matchMedia('(prefers-reduced-motion: reduce)');
  const reduceMotion = () => getState().settings.reduceMotion || reduced.matches;
  const duration = g => Math.max(10, 18 - Math.floor(g.index / 3) * 3);
  const clamp = (n, min, max) => Math.max(min, Math.min(max, n));
  let key = '', stage, targets = [], controls, geometry;
  let lane = -1, progress = 0, paused = false, shooting = false, untimed = false;
  let pointer, frame, lastTime;
  const resize = new ResizeObserver(measure);

  function current() {
    const g = getState()?.game;
    return getRoute() === 'games' && g && !g.completed && ['flight','fishing'].includes(g.mode) ? g : null;
  }
  function active() {
    const g = current();
    return g && stage?.isConnected && !g.feedback && !paused && !shooting && !document.hidden ? g : null;
  }
  function refresh() {
    const g = current();
    resize.disconnect();
    stop();
    stage = document.querySelector('.arcade-stage');
    targets = [];
    controls = geometry = null;
    if (!g || !stage) {
      paused = true;
      return;
    }
    const next = g.id + ':' + g.index;
    if (key !== next) {
      untimed = getUntimed();
      key = next;
      progress = 0;
      lane = -1;
      paused = shooting = false;
    }
    if (document.hidden || document.querySelector('[aria-modal="true"]')) paused = true;
    targets = [...stage.querySelectorAll('.arcade-target')];
    controls = {
      player: stage.querySelector('.arcade-player'),
      track: stage.querySelector('.arcade-time-track i'),
      clock: document.querySelector('.arcade-clock'),
      overlay: stage.querySelector('.arcade-overlay'),
      pause: document.querySelector('.arcade-dashboard [data-action="arcadePause"]'),
      lock: document.querySelector('.arcade-lock'),
      fire: document.querySelector('[data-action="arcadeFire"]'),
      arrows: document.querySelectorAll('[data-action="arcadeLeft"],[data-action="arcadeRight"]')
    };
    controls.track.parentElement.hidden = untimed;
    stage.addEventListener('pointerdown', press);
    stage.addEventListener('pointermove', drag);
    stage.addEventListener('pointerup', release);
    stage.addEventListener('pointercancel', cancel);
    stage.addEventListener('lostpointercapture', cancel);
    stage.addEventListener('focusin', focusTarget);
    stage.addEventListener('click', activate);
    update(g);
    measure();
    resize.observe(stage);
    targets.forEach(el => resize.observe(el));
    start();
  }

  // Read layout only on mount or resize. Always leave space below the labels for the player.
  function measure() {
    const g = current();
    if (!g || !stage?.isConnected) return;
    const width = stage.clientWidth;
    const fish = g.mode === 'fishing';
    const stacked = width <= 630 && targets.length >= 3;
    const bottom = stacked ? stage.clientHeight - 64 : stage.querySelector('.impact-line')?.offsetTop ?? stage.clientHeight - 64;
    const heights = targets.map(el => el.offsetHeight);
    const rows = [0,1].map(row => Math.max(0, ...heights.filter((_, i) => i % 2 === row)));
    const groupHeight = stacked ? rows[0] + 14 + rows[1] : Math.max(...heights);
    const travel = Math.max(0, bottom - groupHeight - 18);
    geometry = targets.map((el, i) => {
      const margin = el.offsetWidth / 2;
      const x = stacked ? (targets.length === 4 ? [.21,.38,.63,.80] : [.21,.5,.79])[i] : (i + .5) / targets.length;
      const pad = fish ? (width < 650 ? 10 : 17) : 4;
      const top = 15 + (stacked && i % 2 ? rows[0] + 14 : 0);
      return {center:x * width, min:margin + pad, max:width - margin - 5, top, travel, stacked, width};
    });
    paint(g);
  }
  function paint(g) {
    const fish = g.mode === 'fishing', still = reduceMotion();
    controls.clock.classList.toggle('urgent', !untimed && !paused && (1-progress)*duration(g)<=4);
    const time = g.feedback ? '本轮结束' : paused ? '已暂停' : untimed ? '不限时' : Math.ceil((1 - progress) * duration(g)) + ' 秒';
    if (controls.clock.textContent !== time) controls.clock.textContent = time;
    if (!untimed) controls.track.style.transform = 'scaleX(' + (1 - progress) + ')';
    // Keep selection tied to the option, even as fish swim under a stationary pointer.
    geometry.forEach(({center, min, max, top, travel, stacked, width}, i) => {
      // Stagger wide labels and move each row together so neighbours never cross.
      const phase = stacked ? i % 2 : i;
      const drift = fish && !still ? Math.sin(progress * 12 + phase * 2) * width * (stacked ? .018 : .04) : 0;
      const descent = untimed ? .32 + Math.sin(progress * 14 + (stacked ? 0 : i * .7)) * .13 : progress;
      const y = fish ? (i % 2 ? .90 : .14) : still ? .24 : descent;
      const left = Math.round(clamp(center + drift, min, max)) + 'px';
      targets[i].style.left = left;
      targets[i].style.top = Math.round(top + travel * y) + 'px';
      if (i === lane) controls.player.style.left = left;
    });
  }
  function update(g) {
    const enabled = !!active(), selected = targets[lane];
    stage.classList.toggle('has-aim', !!selected);
    stage.classList.toggle('arcade-paused', paused);
    controls.overlay.hidden = !paused || !!g.feedback;
    if (controls.pause) {
      controls.pause.textContent = paused ? '继续' : '暂停';
      controls.pause.disabled = !!g.feedback || shooting;
    }
    if (controls.fire) controls.fire.disabled = !enabled || !selected;
    controls.arrows.forEach(el => { el.disabled = !enabled; });
    targets.forEach((el, i) => {
      el.disabled = !enabled;
      el.classList.toggle('aimed', i === lane);
      el.classList.toggle('target-hit', !!g.feedback?.correct && i === lane);
    });
    if (controls.lock) {
      const label = selected?.querySelector('[lang]')?.textContent;
      controls.lock.textContent = selected ? '已瞄准 ' + (lane + 1) + ' · ' + label : '请先瞄准';
    }
    if (geometry) paint(g);
  }

  function start() {
    if (active() && !frame && !(untimed && reduceMotion())) frame = requestAnimationFrame(tick);
  }
  function stop() {
    cancelAnimationFrame(frame);
    frame = lastTime = pointer = null;
  }
  function tick(time) {
    frame = null;
    const g = active();
    if (!g) return;
    if (lastTime != null) progress += Math.min(time - lastTime, 100) / 1000 / (untimed ? 18 : duration(g));
    lastTime = time;
    if (!untimed) progress = Math.min(progress, 1);
    paint(g);
    if (!untimed && progress >= 1) submit(g, true);
    else start();
  }
  function suspend() {
    const g = current();
    if (!g || !stage || paused || g.feedback) return;
    paused = true;
    stop();
    update(g);
  }
  function toggle() {
    const g = current();
    if (!g || !stage || g.feedback || shooting || document.hidden || document.querySelector('[aria-modal="true"]')) return;
    if (!paused) return suspend();
    paused = false;
    update(g);
    start();
  }
  document.addEventListener('visibilitychange', () => { if (document.hidden) suspend(); });
  window.addEventListener('blur', suspend);
  window.addEventListener('pagehide', suspend);
  reduced.addEventListener('change', () => {
    if (!active()) return;
    lastTime = null;
    paint(current());
    start();
  });

  function select(index) {
    const g = active();
    if (!g || !targets[index] || lane === index) return;
    lane = index;
    update(g);
    if (!pointer && targets.includes(document.activeElement)) targets[lane].focus({preventScroll:true});
  }
  function move(delta) {
    if (!active() || !delta) return;
    const fromCenter = delta < 0 ? Math.floor(targets.length / 2) - 1 : Math.ceil(targets.length / 2);
    select(clamp(lane < 0 ? fromCenter : lane + Math.sign(delta), 0, targets.length - 1));
  }

  // A tap on a label fires it. A drag, including one starting on a label, only aims.
  function aimAt(x, y) {
    const underPointer = targets.indexOf(document.elementFromPoint(x,y)?.closest('.arcade-target'));
    if (underPointer >= 0) return select(underPointer);
    const local = x - stage.getBoundingClientRect().left - stage.clientLeft;
    const gaps = targets.map(el => Math.abs(parseFloat(el.style.left) - local));
    select(gaps.indexOf(Math.min(...gaps)));
  }
  function press(e) {
    if (!active() || !e.isPrimary || e.button !== 0 || pointer) return;
    const index = targets.indexOf(e.target.closest('.arcade-target'));
    pointer = {id:e.pointerId, x:e.clientX, y:e.clientY, index};
    stage.setPointerCapture(e.pointerId);
    if (index >= 0) select(index);
    else aimAt(e.clientX, e.clientY);
  }
  function drag(e) {
    if (e.pointerId !== pointer?.id) return;
    if (Math.hypot(e.clientX - pointer.x, e.clientY - pointer.y) > 8) pointer.index = -1;
    if (pointer.index < 0) aimAt(e.clientX, e.clientY);
  }
  function cancel(e) {
    if (e.pointerId === pointer?.id) pointer = null;
  }
  function release(e) {
    if (e.pointerId !== pointer?.id) return;
    drag(e);
    const index = pointer.index;
    pointer = null;
    if (index >= 0 && index === lane) fire();
    else if (targets.includes(document.activeElement)) stage.focus({preventScroll:true});
  }
  function focusTarget(e) {
    if (!pointer && targets.includes(e.target)) select(targets.indexOf(e.target));
  }
  function activate(e) {
    // Keyboard and assistive technology clicks have no preceding pointer gesture.
    if (e.detail || !active()) return;
    const index = targets.indexOf(e.target.closest('.arcade-target'));
    if (index < 0) return;
    select(index);
    fire();
  }

  function fire() {
    const g = active();
    if (!g) return;
    if (lane < 0) return toast('先按方向键或数字键瞄准，再按空格');
    return submit(g, false);
  }
  async function submit(g, timeout) {
    const snapshot = key, target = timeout ? '' : g.questions[g.index].options[lane];
    shooting = true;
    stop();
    update(g);
    try {
      const shot = stage.querySelector('.arcade-projectile');
      if (!timeout && !reduceMotion() && shot) {
        const el = targets[lane];
        const dy = el.offsetTop + el.offsetHeight / 2 - shot.offsetTop;
        shot.style.left = el.style.left;
        shot.animate([
          {transform:'translate(-50%, 0)', opacity:1},
          {transform:'translate(-50%, ' + dy + 'px)', opacity:1}
        ], {duration:160, easing:'ease-out'});
        // Give the selected object a short visible impact before replacing the board.
        el.animate([
          {scale:'1'}, {scale:'.94',offset:.4}, {scale:'1'}
        ], {delay:130, duration:120, easing:'ease-out'});
        await new Promise(resolve => setTimeout(resolve, 250));
      }
      if (key === snapshot && !paused && sameQuestion(g)) await answer(target, timeout, g);
    } finally {
      if (key === snapshot) {
        shooting = false;
        if (sameQuestion(g)) {
          if (timeout) paused = true;
          update(current());
          start();
        }
      }
    }
  }
  function sameQuestion(g) {
    const now = current();
    return stage?.isConnected && now?.id === g.id && now.index === g.index && !now.feedback;
  }
  return {refresh, fire, move, select, toggle, suspend, isPaused:() => paused};
}
