import {spellingPrompt,gamePool,phraseWordIndex} from './core.js';
import './game.css';
const gameNames={meaning:'词义选择',phrase:'三轮拼写',flight:'单词飞行',fishing:'词汇垂钓',memory:'记忆配对'};

export function gameViews({state,esc,btn,head,wordsFor}){
 const s=state,ws=wordsFor(s),word=id=>ws.find(w=>w.id===id);
 const next=g=>g.index===g.questions.length-1?'查看结果':'下一题 →';
 const heart='<svg width="18" height="17" viewBox="0 0 20 18" aria-hidden="true" fill="currentColor" stroke="currentColor" stroke-width="1.5"><path d="M10 16Q1 10 1 6C1 1 6-1 10 4 14-1 19 1 19 6Q19 10 10 16Z"/></svg>';
 const hearts=g=>`<span class="hearts" aria-label="剩余 ${g.lives} 颗心">${[0,1,2].map(i=>`<i class="${i>=g.lives?'empty-heart':''}">${heart}</i>`).join('')}${g.feedback&&!g.feedback.correct?`<i class="lost-heart" aria-hidden="true">${heart}</i>`:''}</span>`;
 const combo=g=>g.streak>=3?`<div class="combo-burst" role="status"><b>${g.streak} 连对</b>${g.feedback?.bonus?`<span>+${g.feedback.bonus} 积分</span>`:''}</div>`:'';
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
 // Tiny samples of the controls share a single ink accent with the play area.
 function sample(id){
  const ink='var(--green)';
  const samples={
   meaning:`<g stroke-width="1.5">
     <circle cx="13" cy="8" r="3.8"/><path d="M24 8h26"/>
     <circle cx="13" cy="21" r="4.5" stroke="${ink}"/><circle cx="13" cy="21" r="2.3" fill="${ink}" stroke="none"/>
     <path d="M24 21h33" stroke="${ink}" stroke-width="2"/>
     <circle cx="13" cy="34" r="3.8"/><path d="M24 34h19"/>
    </g>`,
   phrase:`<g font-size="22" font-family="Georgia,serif" stroke="none">
     <text x="9" y="26" fill="currentColor">s</text><text x="27" y="25" fill="${ink}" font-style="italic">u</text><text x="48" y="26" fill="currentColor">n</text>
    </g><path d="M6 32h15m24 0h17"/><path d="M25 32h16" stroke="${ink}" stroke-width="2.3"/>`,
   flight:`<circle cx="34" cy="21" r="14"/><path d="M34 1v10m0 20v10M14 21h10m20 0h10"/>
    <path d="m34 13-6 14 6-3 6 3z" stroke="${ink}" fill="${ink}"/>`,
   fishing:`<path d="M17 2v18a6 6 0 0 0 12 0v-3l-3 3"/>
    <path d="m34 12 7 4-7 4q2-4 0-8ZM41 16q11-12 22 0-11 12-22 0Z" stroke="${ink}"/>
    <circle cx="56" cy="15" r="1.5" fill="${ink}" stroke="none"/><path d="M9 34h18m5 0h7m7 0h12" stroke-dasharray="2 4"/>`,
   memory:`<rect x="3" y="4" width="28" height="34" rx="3"/><rect x="37" y="4" width="28" height="34" rx="3" stroke="${ink}"/>
    <text x="17" y="25" text-anchor="middle" font-family="Georgia,serif" font-size="14" fill="currentColor" stroke="none">sun</text>
    <path d="M45 14h12v14H45zm0 7h12" stroke="${ink}"/>`
  };
  return `<svg class="game-sample" width="68" height="42" viewBox="0 0 68 42" fill="none" stroke="currentColor" stroke-linejoin="round" stroke-linecap="round" stroke-width="1.6" aria-hidden="true">${samples[id]}</svg>`;
 }
 function menu(){
  const pool=gamePool(s),count=Math.min(pool.length,8);
  const spell=Math.min(pool.filter(w=>phraseWordIndex(w.phrase,w.word)>=0).length,4);
  const pairs=Math.min(new Set(pool.map(w=>w.meaning)).size,6);
  const modes=[
   ['meaning','看英文，选出对应的中文释义',count+' 题','开始选词义',count],
   ['phrase','先补字母，再独立拼出整个词',spell+' 词 · 最多三轮','开始拼写',spell],
   ['flight','移动纸飞机，瞄准目标后发射',count+' 波','开始飞行',count],
   ['fishing','看准游动的目标，再下钩',count+' 轮','开始垂钓',count],
   ['memory','翻开卡片，找出中英文配对','最多 '+pairs+' 对 · 不限时','开始配对',pairs>=2]
  ];
  const ticket=`<span class="game-ticket">复活券 <b>${s.tickets}</b></span>`;
  const rows=modes.map(([id,desc,hint,label,ready])=>{
   const info=ready?hint:id==='memory'?'需要两个不同释义的可练词':'当前词库没有可练词';
   return btn('start:'+id,`${sample(id)}
     <strong>${gameNames[id]}</strong>
     <span class="game-brief" id="game-brief-${id}">${desc}</span>
     <span class="game-count" id="game-hint-${id}">${info}</span>`,
     'mode-start',`aria-label="${label}" aria-describedby="game-brief-${id} game-hint-${id}" ${ready?'':'disabled'}`);
  });
  return `${head('','小游戏','',ticket)}
   <div class="game-index">${rows.join('')}</div>
   <div class="game-rules"><details><summary>奖励与复习规则</summary>
    <p>每天前两局合格游戏各得 2 分。问答局需答完全部题目，至少 4 题且正确率不低于 50%。记忆配对需完成全局且至少配出 2 对。</p>
    <p>提示拼写、记忆配对和跳过的辨义不改变复习时间。完成每日学习另得 6 分。</p>
   </details>${btn('motion',s.settings.reduceMotion?'开启动画':'减少动画','text-button')}</div>`;
 }

 function finish(g){
  const mistakes=g.mistakes||[];
  const count=g.partial?g.index+(g.feedback?1:0):g.questions.length;
  const entries=mistakes.map(m=>{
   const w=word(m.id),chosen=word(m.submitted),english=g.mode==='meaning'||m.index%2===1;
   const submitted=g.mode==='memory'&&chosen?(m.side==='zh'?chosen.meaning:chosen.word):g.mode==='phrase'?m.submitted:chosen?(english?chosen.meaning:chosen.word):m.timeout?'超时':'没有命中';
   return `<li><b>${esc(w.word)}</b><span>正确释义：${esc(w.meaning)}</span><span>${g.mode==='memory'?'翻到的另一张':m.checked?'操作记录':'你的答案'}：${esc(submitted)}${m.checked?' · 辨义：'+(m.checkAnswer?esc(word(m.checkAnswer).meaning):'已跳过'):''}</span>${g.mode==='phrase'?`<span>应填：${esc(spellingPrompt(w.word,m.round).answer)}</span>`:''}</li>`;
  }).join('');
  const balance=`<div class="game-ticket balance">可用积分 <strong>${s.coins}</strong></div>`;
  return `${head('','本局结果','',balance)}<div class="finish"><div class="finish-stamp">${g.score}<small>${g.mode==='memory'?' 对':' / '+count}</small></div><h2>${g.partial?'本局提前结束':'练习完成'}</h2><p>最高 ${g.bestStreak} 连对 · 本局获得 ${g.earned} 积分</p>${g.finishBonus?`<p>含通关奖励 +${g.finishBonus}</p>`:''}${entries?`<section class="mistake-review"><h3>本局回顾</h3><ul>${entries}</ul>${btn('retryMistakes','再练这几个','button primary')}</section>`:''}<div class="finish-actions">${btn('start:'+g.mode,'再玩一局','button subtle')}${btn('endGame','返回小游戏','button subtle')}</div></div>`;
 }
 function memory(g){const done=g.matched.length;return `${head('',gameNames.memory,'',btn('endGame','结束本局','button subtle'))}<div class="memory-status"><b>第 ${g.level+1} 关 · ${g.board.length} 张</b><span>已配对 ${done} / ${g.board.length/2} · 尝试 ${g.moves} 次</span></div><p class="game-help">每次翻两张，找出英文和中文释义。配错后卡片会在原位翻回。</p><div class="memory-board size-${g.board.length}">${g.board.map((c,i)=>{const matched=g.matched.includes(c.id),open=matched||g.open.includes(i);return btn('memoryFlip:'+i,`<span class="memory-inner"><span class="memory-back">${String(i+1).padStart(2,'0')}</span><span class="memory-front">${open?esc(c.side==='en'?word(c.id).word:word(c.id).meaning):''}<small>${open?(c.side==='en'?'EN':'中文'):''}</small></span></span>`,`memory-card ${open?'flipped':''} ${matched?'matched':''}`,`aria-label="${open?esc(c.side==='en'?word(c.id).word:word(c.id).meaning):'翻开第 '+(i+1)+' 张卡'}" ${matched||g.open.includes(i)||g.open.length===2?'disabled':''}`);}).join('')}</div>${g.feedback?`<div class="memory-feedback ${g.feedback.correct?'good':'again'}" role="status"><strong>${g.feedback.correct?'配对成功':'这两张不是一对'}</strong>${[...new Set(g.feedback.ids)].map(id=>`<p>${esc(word(id).word)} — ${esc(word(id).meaning)}</p>`).join('')}${g.stageComplete?`<p>本关完成${g.stageBonus?' · +'+g.stageBonus+' 积分':' · 小关不发积分，整局结束结算'}</p>${btn('memoryNext',g.level===2||g.board.length/2===g.pool.length?'查看结果':'进入下一关','button primary')}`:btn('memoryContinue',g.feedback.correct?'继续配对':'记住位置，盖回去','button primary')}</div>`:''}${combo(g)}`;}
 function arcade(g,w){
  const fish=g.mode==='fishing',q=g.questions[g.index],english=g.index%2===1;
  const player=fish
    ? '<svg viewBox="0 0 48 52" aria-hidden="true" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round" stroke-width="3" fill="none"><path d="M24 0v9M24 21v16a9 9 0 0 1-18 0v-6l6 6"/><circle cx="24" cy="15" r="6" fill="var(--green)"/></svg>'
    : '<svg viewBox="0 0 48 52" aria-hidden="true" stroke="currentColor" stroke-linejoin="round" stroke-width="2"><path fill="#fff" d="M24 2 2 47l22-10 22 10z"/><path fill="var(--soft)" d="M24 2v35l22 10z"/><path fill="var(--green)" d="M24 2l-6 38 6 10 5-11z"/></svg>';
  return `<div class="arcade-dashboard"><span>${fish?'目标鱼':'目标单词'}</span><strong>${esc(english?w.word:w.meaning)}</strong><span class="arcade-clock">准备</span>${btn('arcadePause','暂停','button subtle')}</div>
   <div class="arcade-stage ${fish?'pond':'sky'} ${g.feedback?'resolved':''}" aria-label="${fish?'移动鱼钩':'拖动飞机'}" tabindex="0">
    <div class="arcade-time-track"><i></i></div>
    <div class="arcade-lanes">${q.options.map((id,i)=>`<div class="arcade-target lane-${i}" data-lane="${i}" data-word="${esc(id)}" style="--lane:${i};--count:${q.options.length}">${fish?'<span class="fish-tail"></span>':''}<span lang="${english?'zh':'en'}">${esc(english?word(id).meaning:word(id).word)}</span>${fish?'<i class="fish-eye"></i>':''}</div>`).join('')}</div>
    <div class="impact-line">${fish?'收线区':'碰撞线'}</div>
    <div class="arcade-player" style="left:50%">${player}</div>
    <div class="arcade-projectile"></div><div class="arcade-overlay" hidden>已暂停</div>
   </div>
   <div class="arcade-controls">${btn('arcadeLeft','← 左移','button subtle')}${btn('arcadeFire',fish?'下钩 · Space':'发射 · Space','button primary',g.feedback?'disabled':'')}${btn('arcadeRight','右移 →','button subtle')}<span>${fish?'移动到小鱼下方再下钩。':'拖动飞机对准目标，再发射。'}离开页面会自动暂停。</span></div>`;
 }
 function game(g){if(g.completed)return finish(g);if(g.mode==='memory')return memory(g);const q=g.questions[g.index],w=word(q.id),sp=spellingPrompt(w.word,q.round),arc=['flight','fishing'].includes(g.mode);const pos=phraseWordIndex(w.phrase,w.word);return `${head('',gameNames[g.mode],'',`<span class="pill">本局 +${g.earned} 分</span>${btn('motion',s.settings.reduceMotion?'动画已减少':'减少动画','button subtle')}${btn('endGame','结束本局','button subtle')}`)}<div class="game-top"><div class="trail-dots" aria-hidden="true">${g.questions.map((_,i)=>`<span class="${i<g.index?'done':i===g.index?'here':''}"></span>`).join('')}</div>${hearts(g)}</div><section class="game-question ${g.feedback&&!g.feedback.correct?'answer-shake':''} ${arc?'arcade-question':''}"><span class="eyebrow">第 ${g.index+1} 题 / ${g.questions.length}${g.mode==='phrase'?' · 第 '+(q.round+1)+' 轮 / 3':''}</span>${g.mode==='meaning'?`<h2>${esc(w.word)}</h2><p>选择正确释义</p><div class="choices">${q.options.map((id,i)=>btn('answer:'+id,`<kbd>${i+1}</kbd>${esc(word(id).meaning)}${g.feedback&&id===w.id?' <b>✓ 正确答案</b>':''}`,`choice ${g.feedback&&id===w.id?'correct':''} ${g.feedback&&!g.feedback.correct&&id===g.feedback.submitted?'wrong-choice':''}`,g.feedback?'disabled':'')).join('')}</div>`:arc?arcade(g,w):`<div class="spelling-rounds">${['补 1–2 个字母','只留首字母','完全回忆'].map((v,i)=>`<span class="${q.round===i?'active':''}">${v}</span>`).join('')}</div><h2 class="phrase-question">${esc(w.phrase.slice(0,pos))}<span class="letter-mask">${esc(sp.mask)}</span>${esc(w.phrase.slice(pos+w.word.length))}</h2><p>${esc(w.phraseZh)}</p><p class="game-help">${q.round===0?'只输入空缺的 '+sp.answer.length+' 个字母，按从左到右的顺序。':q.round===1?'首字母已经给出，只输入空位中的字母。':'输入空位中的字母。单词本身的连字符、空格和撇号已经显示。'}</p><form id="answer-form"><input id="spelling" name="answer" autocomplete="off" autocapitalize="none" spellcheck="false" placeholder="${q.round===2?'输入完整单词':'只输入空缺字母'}" aria-label="缺少的单词" ${g.feedback?'disabled':''}>${btn('submitAnswer','确认答案','button primary',g.feedback?'disabled':'type="submit"')}</form>`}${feedback(g,w)}</section>${combo(g)}`;}
 return s.game?game(s.game):menu();
}
