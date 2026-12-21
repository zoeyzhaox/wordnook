import {spellingPrompt,gamePool,phraseWordIndex} from './core.js';
import './game.css';
export function gameViews({state,esc,btn,head,wordsFor}){
 const s=state,ws=wordsFor(s),word=id=>ws.find(w=>w.id===id);
 const next=g=>g.index===g.questions.length-1?'查看结果':'下一题 →';
 const heart='<svg width="18" height="17" viewBox="0 0 20 18" aria-hidden="true" fill="currentColor" stroke="currentColor" stroke-width="1.5"><path d="M10 16Q1 10 1 6C1 1 6-1 10 4 14-1 19 1 19 6Q19 10 10 16Z"/></svg>';
 const hearts=g=>`<span class="hearts" aria-label="剩余 ${g.lives} 颗心">${[0,1,2].map(i=>`<i class="${i>=g.lives?'empty-heart':''}">${heart}</i>`).join('')}${g.feedback&&!g.feedback.correct?`<i class="lost-heart" aria-hidden="true">${heart}</i>`:''}</span>`;
 const combo=g=>g.streak>=3?`<div class="combo-burst" role="status"><b>${g.streak} 连对</b><span>${g.streak===3?'漂亮！节奏起来了':'继续保持'}${g.feedback?.bonus?' · +'+g.feedback.bonus+' 积分':''}</span><i></i><i></i><i></i></div>`:'';
 function feedback(g,w){
  const f=g.feedback;if(!f)return '';
  const q=g.questions[g.index];
  if(f.needsCheck){
    const reason=f.timeout?'时间到了':f.submitted==='__miss'?'没有命中目标':'击中了其他目标';
    return `<section class="feedback motor-check"><strong>${reason} · 本轮扣一颗心</strong><p>再看看 <b>${esc(w.word)}</b> 的意思。这次不限时，选择后才记录记忆表现。</p><div class="choices">${q.options.map((id,i)=>btn('check:'+id,`<kbd>${i+1}</kbd>${esc(word(id).meaning)}`,'choice')).join('')}</div>${btn('skipCheck','跳过辨义','button subtle')}</section>`;
  }
  const chosen=word(f.submitted),meaningAnswer=g.mode==='meaning'||(['flight','fishing'].includes(g.mode)&&g.index%2===1);
  const correction=f.checked?`<p>不限时辨义：${f.checkAnswer?esc(word(f.checkAnswer).meaning)+(f.checkCorrect?'（正确）':'（有误）'):'已跳过'}</p>`:'';
  const progression=g.lives>0?btn('nextQuestion',next(g),'button primary'):`<div class="revive-row"><p>机会已用完。</p>${btn('endGame','查看本局结果','button primary')}${s.tickets?btn('revive',`使用复活券（${s.tickets}）`,'button subtle'):s.coins>=8?btn('buyTicket','8 积分兑换一张','button subtle'):''}</div>`;
  const submitted=chosen?(meaningAnswer?chosen.meaning:chosen.word):f.submitted==='__miss'?'未命中目标':f.submitted||'未作答';
  return `<div class="feedback ${f.correct?'good':'again'}" role="status"><strong>${f.correct?'回答正确':f.checked?'本轮结束':'回答不正确'}</strong><div class="answer-comparison">${!f.correct?`<p><label>你的答案</label><span>${esc(submitted)}</span></p>`:''}<p class="correct-answer"><label>正确答案</label><b>${esc(meaningAnswer?w.meaning:w.word)}</b></p></div>${correction}${g.mode==='phrase'?`<p>本轮应填：<b>${esc(spellingPrompt(w.word,q.round).answer)}</b></p>`:''}
   <p><b>${esc(w.word)}</b> — ${esc(w.meaning)}</p><p>${esc(w.phrase)} <span class="feedback-translation">${esc(w.phraseZh)}</span></p>
   <div class="feedback-meta">${f.reward?'今日学习任务 +'+f.reward+' 积分':f.guided?'提示练习，不计入掌握程度':f.checked&&!f.checkAnswer?'已跳过辨义，复习时间不变':f.scheduled?'已更新复习计划':'提前练习，不更改复习计划'}</div>
   ${progression}<details class="game-example"><summary>查看中英例句</summary><p>${esc(w.example)}</p><p class="feedback-translation">${esc(w.exampleZh)}</p></details></div>`;
 }
 // Little prints for the five activities. Reuse the same sail on the memory cards.
 const sail = `<path d="M0 26h29l-5 5H5zM13 1v22H1zM16 6l11 17H16z"/>`;
 function modeDiagram(id){
  const drawings={
   meaning:`<g transform="rotate(-6 52 34)">
     <path fill="var(--green)" d="M12 13q20-2 40 5 19-7 40-5v43q-22-3-40 4-19-7-40-4z"/>
     <path fill="var(--surface)" d="M16 10q21-1 36 5 14-6 36-5v41q-24 0-36 5-13-5-36-5z"/>
     <path d="M52 15v41" stroke-width="1.3"/>
     <path d="M25 39l7-18h3l7 18m-14-6h11m-16 6h6m9 0h6" stroke-width="2.6"/>
     <path d="M61 25h19M61 31h14M61 37h19M61 43h11" stroke-width="1.6"/>
     <path fill="var(--coral)" d="M72 11l8-1v11l-4-2-4 3z"/>
    </g>`,
   phrase:`<g transform="rotate(-8 21 39)">
     <path fill="var(--ink)" d="M7 26h28v30H7z"/>
     <rect x="7" y="23" width="28" height="30" rx="2" fill="#efbd5f"/>
     <path d="M13 46l7-16h2l7 16m-13-5h10" stroke-width="3"/>
    </g>
    <g transform="rotate(3 52 27)">
     <path fill="var(--ink)" d="M38 11h28v29H38z"/>
     <rect x="38" y="7" width="28" height="30" rx="2" fill="var(--surface)"/>
     <path d="M47 14v16h6c9 0 9-8 0-8h-6 6c7 0 7-8 0-8z" stroke-width="3"/>
    </g>
    <g transform="rotate(9 82 37)">
     <path fill="var(--ink)" d="M69 24h28v30H69z"/>
     <rect x="69" y="21" width="28" height="30" rx="2" fill="var(--green)"/>
     <path d="M89 30c-8-7-15-1-13 8q2 10 13 4" stroke="var(--surface)" stroke-width="3"/>
    </g>
    <path d="M41 52h19" stroke-dasharray="4 4"/>`,
   flight:`<circle cx="46" cy="22" r="14" fill="#efbd5f" stroke="none"/>
    <path d="M5 46c10 21 37 13 28 3s-22 11 9 9q12 0 18-12" stroke-dasharray="3 5" stroke-width="1.6"/>
    <path fill="var(--surface)" d="M23 27 95 8 67 51 52 37z"/>
    <path fill="var(--green)" d="M44 34 95 8 52 37 44 50z"/>
    <path fill="var(--ink)" d="M44 50l8-13 5 5z"/>
    <path d="M61 26 77 18" stroke-width="1.3"/>`,
   fishing:`<path d="M72 4v13a6 6 0 1 0 12 0l-3 3"/>
    <path d="M11 50h12m49 2h16M27 59h25" stroke="var(--green)" stroke-width="1.5"/>
    <g transform="rotate(-10 48 35)">
     <path fill="var(--green)" d="M29 34 9 21l4 13-4 13zM38 29l5-14q14 0 17 14zM46 43l14 11v-9z"/>
     <path fill="var(--coral)" d="M25 34q25-27 55 0-26 27-55 0Z"/>
     <path d="M59 22q-8 12 0 24M38 30l4 4-4 4m7-10 5 6-5 6" stroke-width="1.5"/>
     <circle cx="67" cy="32" r="2.5" fill="var(--ink)" stroke="none"/>
    </g>
    <circle cx="87" cy="36" r="2.5" stroke="var(--green)" stroke-width="1.5"/>`,
   memory:`<g transform="rotate(-12 33 35)">
     <rect x="15" y="11" width="36" height="47" rx="3" fill="var(--green)"/>
     <g fill="var(--surface)" stroke="none" transform="translate(20 20) scale(.9)">${sail}</g>
    </g>
    <g transform="rotate(12 70 35)">
     <rect x="52" y="10" width="36" height="47" rx="3" fill="var(--surface)"/>
     <g fill="var(--coral)" stroke="none" transform="translate(57 19) scale(.9)">${sail}</g>
    </g>`
  };
  return `<svg width="104" height="68" viewBox="0 0 104 68" fill="none" stroke="var(--ink)" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${drawings[id]}</svg>`;
 }
 function menu(){
  const pool=gamePool(s),count=Math.min(pool.length,8);
  const spell=Math.min(pool.filter(w=>phraseWordIndex(w.phrase,w.word)>=0).length,4);
  const pairs=Math.min(new Set(pool.map(w=>w.meaning)).size,6);
  const modes=[
   ['meaning','词义选择','看英文，选出中文释义。',count+' 题','开始选词义',count],
   ['phrase','三轮拼写','从补字母到独立拼写。',spell+' 词 · 最多三轮','开始拼写',spell],
   ['flight','单词飞行','移动纸飞机，瞄准后发射。',count+' 波 · 空格发射','开始飞行',count],
   ['fishing','词汇垂钓','左右移动，对准小鱼再下钩。',count+' 轮 · 空格下钩','开始垂钓',count],
   ['memory','记忆配对','翻卡，配对英文和中文。','最多 '+pairs+' 对 · 不限时','开始配对',pairs>=2]
  ];
  const ticket=`<span class="game-ticket"><svg aria-hidden="true" width="22" height="18" viewBox="0 0 24 18" fill="#ffe6b2" stroke="currentColor" stroke-linejoin="round" stroke-width="1.5"><path d="M2 2h20v4a3 3 0 0 0 0 6v4H2v-4a3 3 0 0 0 0-6z"/><path d="M15 3v12" stroke-dasharray="2 2"/></svg>复活券 <b>${s.tickets}</b></span>`;
  const arrow='<svg aria-hidden="true" width="17" height="17" viewBox="0 0 18 18" stroke="currentColor" stroke-width="1.5" fill="none"><path d="M2 9h13m-5-5 5 5-5 5"/></svg>';
  return `${head('','小游戏','',ticket)}
   <div class="game-modes compact-game-modes">${modes.map(([id,name,desc,hint,label,ready])=>`
    <section>
     <div aria-hidden="true" class="mode-symbol">${modeDiagram(id)}</div>
     <div class="mode-description"><h3>${name}</h3><p>${desc}</p></div>
     <span class="mode-tag" id="game-hint-${id}">${ready?hint:id==='memory'?'需要两个不同释义的可练词':'当前词库没有可练词'}</span>
     ${btn('start:'+id,label+arrow,'mode-start',`aria-describedby="game-hint-${id}" ${ready?'':'disabled'}`)}
    </section>`).join('')}</div>
   <div class="game-rules"><details><summary>查看奖励与复习规则</summary><p>前两局合格游戏各 +2 分。完整答完至少 4 题且正确率达 50% 即可计入；配对需完成全局且至少 2 对。少于 4 题的问答局仅作练习。</p><p>提示拼写、配对和跳过的辨义不改复习时间。每日学习 +6 分。</p></details>${btn('motion',s.settings.reduceMotion?'开启动画':'减少动画','button subtle')}</div>`;
 }
 function finish(g){
  const mistakes=g.mistakes||[];
  const count=g.partial?g.index+(g.feedback?1:0):g.questions.length;
  const entries=mistakes.map(m=>{
   const w=word(m.id),chosen=word(m.submitted),english=g.mode==='meaning'||m.index%2===1;
   const submitted=g.mode==='memory'&&chosen?(m.side==='zh'?chosen.meaning:chosen.word):g.mode==='phrase'?m.submitted:chosen?(english?chosen.meaning:chosen.word):m.timeout?'超时':'没有命中';
   return `<li><b>${esc(w.word)}</b><span>正确释义：${esc(w.meaning)}</span><span>${g.mode==='memory'?'翻到的另一张':m.checked?'操作记录':'你的答案'}：${esc(submitted)}${m.checked?' · 辨义：'+(m.checkAnswer?esc(word(m.checkAnswer).meaning):'已跳过'):''}</span>${g.mode==='phrase'?`<span>应填：${esc(spellingPrompt(w.word,m.round).answer)}</span>`:''}</li>`;
  }).join('');
  return `${head('','本局结果')}<div class="finish"><div class="finish-stamp">${g.score}<small>${g.mode==='memory'?' 对':' / '+count}</small></div><h2>${g.partial?'本局提前结束':'练习完成'}</h2><p>最高 ${g.bestStreak} 连对 · 本局获得 ${g.earned} 积分</p>${g.finishBonus?`<p>含通关奖励 +${g.finishBonus}</p>`:''}${entries?`<section class="mistake-review"><h3>本局回顾</h3><ul>${entries}</ul>${btn('retryMistakes','再练这几个','button primary')}</section>`:''}<div class="finish-actions">${btn('start:'+g.mode,'再玩一局','button subtle')}${btn('endGame','返回小游戏','button subtle')}</div></div>`;
 }
 function memory(g){const done=g.matched.length;return `${head('','记忆配对','',btn('endGame','结束本局','button subtle'))}<div class="memory-status"><b>第 ${g.level+1} 关 · ${g.board.length} 张</b><span>已配对 ${done} / ${g.board.length/2} · 尝试 ${g.moves} 次</span></div><p class="game-help">一次翻两张：找出同一个词的英文与中文。位置不变，翻错也可以继续。</p><div class="memory-board size-${g.board.length}">${g.board.map((c,i)=>{const matched=g.matched.includes(c.id),open=matched||g.open.includes(i);return btn('memoryFlip:'+i,`<span class="memory-inner"><span class="memory-back"><svg aria-hidden="true" width="26" height="28" viewBox="0 0 30 32" fill="currentColor">${sail}</svg>${String(i+1).padStart(2,'0')}</span><span class="memory-front">${open?esc(c.side==='en'?word(c.id).word:word(c.id).meaning):''}<small>${open?(c.side==='en'?'EN':'中文'):''}</small></span></span>`,`memory-card ${open?'flipped':''} ${matched?'matched':''}`,`aria-label="${open?esc(c.side==='en'?word(c.id).word:word(c.id).meaning):'翻开第 '+(i+1)+' 张卡'}" ${matched||g.open.includes(i)||g.open.length===2?'disabled':''}`);}).join('')}</div>${g.feedback?`<div class="memory-feedback ${g.feedback.correct?'good':'again'}" role="status"><strong>${g.feedback.correct?'配对成功':'这两张不是一对'}</strong>${[...new Set(g.feedback.ids)].map(id=>`<p>${esc(word(id).word)} — ${esc(word(id).meaning)}</p>`).join('')}${g.stageComplete?`<p>本关完成${g.stageBonus?' · +'+g.stageBonus+' 积分':' · 小关不发积分，整局结束结算'}</p>${btn('memoryNext',g.level===2||g.board.length/2===g.pool.length?'查看结果':'进入下一关','button primary')}`:btn('memoryContinue',g.feedback.correct?'继续配对':'记住位置，盖回去','button primary')}</div>`:''}${combo(g)}`;}
 function arcade(g,w){
  const fish=g.mode==='fishing',q=g.questions[g.index],english=g.index%2===1;
  const player=fish
    ? '<svg viewBox="0 0 48 52" aria-hidden="true" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round" stroke-width="3" fill="none"><path d="M24 0v9M24 21v16a9 9 0 0 1-18 0v-6l6 6"/><circle cx="24" cy="15" r="6" fill="var(--coral)"/></svg>'
    : '<svg viewBox="0 0 48 52" aria-hidden="true" stroke="currentColor" stroke-linejoin="round" stroke-width="2"><path fill="#fff" d="M24 2 2 47l22-10 22 10z"/><path fill="#efbd5f" d="M24 2v35l22 10z"/><path fill="var(--coral)" d="M24 2l-6 38 6 10 5-11z"/></svg>';
  const scene=fish
    ? `<svg class="pond-weed" width="110" height="90" viewBox="0 0 110 90" fill="currentColor" aria-hidden="true">
       <path d="M20 90Q0 61 7 42q4 23 18 38Q10 42 26 18q-5 31 6 61 1-20 19-41-15 26-14 52zm47 0Q53 71 56 55l14 25q-7-25 7-44-9 30-3 46 4-11 20-15L78 90z"/>
       <g fill="none" stroke="currentColor" stroke-width="2"><circle cx="50" cy="20" r="5"/><circle cx="39" cy="8" r="2"/><circle cx="90" cy="48" r="3"/></g>
      </svg>`
    : `<svg class="sky-cloud" width="183" height="103" viewBox="0 0 183 103" aria-hidden="true">
       <circle cx="120" cy="40" r="32" fill="#f5c365"/>
       <path d="M30 60q0-17 15-17a22 22 0 0 1 43-2q20-2 20 19zM109 81a11 11 0 0 1 11-10 14 14 0 0 1 28 0q10 0 10 10z" fill="#fff"/>
       <path d="M8 22q7-2 13 5 3-8 11-9m4-8q6-2 10 3 3-6 10-7" stroke="currentColor" stroke-width="2" fill="none"/>
      </svg>`;
  return `<div class="arcade-dashboard"><span>${fish?'目标鱼':'目标单词'}</span><strong>${esc(english?w.word:w.meaning)}</strong><span class="arcade-clock">准备</span>${btn('arcadePause','暂停','button subtle')}</div>
   <div class="arcade-stage ${fish?'pond':'sky'} ${g.feedback?'resolved':''}" aria-label="${fish?'移动鱼钩':'拖动飞机'}" tabindex="0">
    ${scene}<div class="arcade-time-track"><i></i></div>
    <div class="arcade-lanes">${q.options.map((id,i)=>`<div class="arcade-target lane-${i}" data-lane="${i}" data-word="${esc(id)}" style="--lane:${i};--count:${q.options.length}">${fish?'<span class="fish-tail"></span>':''}<span lang="${english?'zh':'en'}">${esc(english?word(id).meaning:word(id).word)}</span>${fish?'<i class="fish-eye"></i>':''}</div>`).join('')}</div>
    <div class="impact-line">${fish?'收线区':'碰撞线'}</div>
    <div class="arcade-player" style="left:50%">${player}</div>
    <div class="arcade-projectile"></div><div class="arcade-overlay" hidden>已暂停</div>
   </div>
   <div class="arcade-controls">${btn('arcadeLeft','← 左移','button subtle')}${btn('arcadeFire',fish?'下钩 · Space':'发射 · Space','button primary',g.feedback?'disabled':'')}${btn('arcadeRight','右移 →','button subtle')}<span>${fish?'移动到小鱼下方，再下钩。':'拖动飞机对准目标，再发射。'}离开页面自动暂停。</span></div>`;
 }
 function game(g){if(g.completed)return finish(g);if(g.mode==='memory')return memory(g);const q=g.questions[g.index],w=word(q.id),sp=spellingPrompt(w.word,q.round),arc=['flight','fishing'].includes(g.mode);const pos=phraseWordIndex(w.phrase,w.word);return `${head('','练习中','',`<span class="pill">本局 +${g.earned} 分</span>${btn('motion',s.settings.reduceMotion?'动画已减少':'减少动画','button subtle')}${btn('endGame','结束本局','button subtle')}`)}<div class="game-top"><div class="trail-dots">${g.questions.map((_,i)=>`<span class="${i<g.index?'done':i===g.index?'here':''}">${i+1}</span>`).join('')}</div>${hearts(g)}</div><section class="game-question ${g.feedback&&!g.feedback.correct?'answer-shake':''} ${arc?'arcade-question':''}"><span class="eyebrow">第 ${g.index+1} 题 / ${g.questions.length}${g.mode==='phrase'?' · 第 '+(q.round+1)+' 轮 / 3':''}</span>${g.mode==='meaning'?`<h2>${esc(w.word)}</h2><p>选择正确释义</p><div class="choices">${q.options.map((id,i)=>btn('answer:'+id,`<kbd>${i+1}</kbd>${esc(word(id).meaning)}${g.feedback&&id===w.id?' <b>✓ 正确答案</b>':''}`,`choice ${g.feedback&&id===w.id?'correct':''} ${g.feedback&&!g.feedback.correct&&id===g.feedback.submitted?'wrong-choice':''}`,g.feedback?'disabled':'')).join('')}</div>`:arc?arcade(g,w):`<div class="spelling-rounds">${['补 1–2 个字母','只留首字母','完全回忆'].map((v,i)=>`<span class="${q.round===i?'active':''}">${i+1}. ${v}</span>`).join('')}</div><h2 class="phrase-question">${esc(w.phrase.slice(0,pos))}<span class="letter-mask">${esc(sp.mask)}</span>${esc(w.phrase.slice(pos+w.word.length))}</h2><p>${esc(w.phraseZh)}</p><p class="game-help">${q.round===0?'只输入空缺的 '+sp.answer.length+' 个字母，按从左到右的顺序。':q.round===1?'首字母已经给出，只输入空位中的字母。':'输入空位中的字母。单词本身的连字符、空格和撇号已经显示。'}</p><form id="answer-form"><input id="spelling" name="answer" autocomplete="off" autocapitalize="none" spellcheck="false" placeholder="${q.round===2?'输入完整单词':'只输入空缺字母'}" aria-label="缺少的单词" ${g.feedback?'disabled':''}>${btn('submitAnswer','确认答案','button primary',g.feedback?'disabled':'type="submit"')}</form>`}${feedback(g,w)}</section>${combo(g)}`;}
 return s.game?game(s.game):menu();
}
