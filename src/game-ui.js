import {spellingPrompt,gamePool,phraseWordIndex,memoryPool} from './core.js';
import './game.css';
import {memoryView} from './memory-view.js';
const gameNames={meaning:'词义选择',phrase:'三轮拼写',flight:'单词飞行',fishing:'词汇垂钓',memory:'记忆配对'};

export function gameViews({state,esc,btn,head,wordsFor,deckLabels,icon,untimed}){
 const s=state,ws=wordsFor(s),word=id=>ws.find(w=>w.id===id);
 const next=g=>g.index===g.questions.length-1?'查看结果':'下一题';
 const heart='<svg width="18" height="17" viewBox="0 0 20 18" aria-hidden="true" fill="currentColor" stroke="currentColor" stroke-width="1.5"><path d="M10 16Q1 10 1 6C1 1 6-1 10 4 14-1 19 1 19 6Q19 10 10 16Z"/></svg>';
 const hearts=g=>`<span class="hearts" aria-label="剩余 ${g.lives} 颗心">${[0,1,2].map(i=>`<i class="${i>=g.lives?'empty-heart':''}">${heart}</i>`).join('')}${g.feedback&&!g.feedback.correct?`<i class="lost-heart" aria-hidden="true">${heart}</i>`:''}</span>`;
 const combo=g=>g.streak>=3?`<div class="combo-burst" role="status"><b>${g.streak} 连对</b>${g.feedback?.bonus?`<span>+${g.feedback.bonus} 积分</span>`:''}</div>`:'';
 const listen=w=>btn('speak:'+w.id,icon('sound'),'icon-button','aria-label="朗读单词" title="朗读单词"');
 function choices(q,check=false){
  return `<div class="choices">${q.options.map((id,i)=>btn(
   (check?'check:':'answer:')+id,
   `<kbd aria-hidden="true">${i+1}</kbd><span>${esc(word(id).meaning)}</span>`,
   'choice',`aria-keyshortcuts="${i+1}"`)).join('')}</div>`;
 }
 function feedback(g,w){
  const f=g.feedback,q=g.questions[g.index],saved=s.favorites.includes(w.id);
  const motor=['flight','fishing'].includes(g.mode);
  if(f.needsCheck){
   const reason=f.timeout?'时间到了':f.submitted==='__miss'?'没有命中目标':'击中了其他目标';
   return `<section class="feedback motor-check">
    <strong>${reason}，扣一颗心</strong>
    <h2 lang="en">${esc(w.word)} ${listen(w)}</h2>
    <p>不限时辨义，答错也不再扣心。</p>
    ${choices(q,true)}
    ${btn('skipCheck','跳过辨义','text-button')}
   </section>`;
  }
  const chosen=word(f.submitted),meaningAnswer=g.mode==='meaning'||(motor&&g.index%2===1);
  const submitted=g.mode==='phrase'?f.submitted:chosen?(meaningAnswer?chosen.meaning+' · '+chosen.word:chosen.word+' · '+chosen.meaning):f.timeout?'超时':'未命中';
  const correction=f.checked?`<p>不限时辨义 · ${f.checkAnswer?esc(word(f.checkAnswer).meaning)+(f.checkCorrect?'（正确）':'（有误）'):'已跳过'}</p>`:'';
  const progression=g.lives>0?
    btn('nextQuestion',next(g),'button primary','aria-keyshortcuts="Enter"'):
    `<div class="revive-row">${btn('endGame','查看本局结果','button primary')}
      ${s.tickets?btn('revive',`使用复活券（${s.tickets}）`,'button subtle'):s.coins>=8?btn('buyTicket','8 积分兑换一张','button subtle'):''}</div>`;
  const meta=f.reward?'今日学习任务 +'+f.reward+' 积分':f.guided?'提示练习，不计入掌握程度':f.checked&&!f.checkAnswer?'已跳过辨义，复习时间不变':f.scheduled?'已更新复习计划':'提前练习，复习时间不变';
  const status=f.correct?'回答正确':f.checked?(f.checkCorrect?'辨义正确':'本轮结束'):'回答不正确';
  return `<section class="feedback result-sheet ${f.correct?'good':'again'}" aria-label="本题结果">
    <div class="answer-heading">
     <strong role="status">${status}</strong>
     <div class="answer-tools">${listen(w)}
      ${btn('favorite:'+w.id,icon('bookmark'),'icon-button bookmark',`aria-label="收藏单词" aria-pressed="${saved}" title="${saved?'取消收藏':'收藏单词'}"`)}</div>
    </div>
    <div class="answer-comparison">
      <h2 class="correct-answer" lang="en">${esc(w.word)}<span lang="zh">${esc(w.meaning)}</span></h2>
      ${!f.correct?`<p class="wrong-choice"><label>${motor?'本轮操作':'你的答案'}</label>${esc(submitted)}</p>`:''}
      ${g.mode==='phrase'?`<p><label>应填字母</label><b lang="en">${esc(spellingPrompt(w.word,q.round).answer)}</b></p>`:''}
      ${correction}
    </div>
    <div class="answer-context"><b lang="en">${esc(w.phrase)}</b> <span>${esc(w.phraseZh)}</span></div>
    <details class="game-example"><summary>查看中英例句</summary>
      <p lang="en">${esc(w.example)} ${btn('speak:'+w.id+':example',icon('sound'),'icon-button','aria-label="朗读例句"')}</p>
      <p>${esc(w.exampleZh)}</p>
    </details>
    <div class="answer-foot"><span>${g.lives?meta:'机会已用完'}</span>${progression}</div>
   </section>`;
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
  const pairs=memoryPool(pool).length;
  const modes=[
   ['meaning','看英文，选出对应的中文释义',count+' 题','开始选词义',count],
   ['phrase','先补字母，再独立拼出整个词',spell+' 词 · 最多三轮','开始拼写',spell],
   ['flight','点选目标发射，或移动飞机瞄准',count+' 波','开始飞行',count],
   ['fishing','点鱼下钩，或移动鱼钩锁定目标',count+' 轮','开始垂钓',count],
   ['memory','翻开卡片，找出中英文配对','最多 '+pairs+' 对 · 不限时','开始配对',pairs>=2]
  ];
  const ticket=`<span class="game-ticket">复活券 <b>${s.tickets}</b></span>
    <label class="deck-picker">${icon('stack')}<select id="deck" aria-label="当前学习词库">
    ${Object.entries(deckLabels).map(([id,name])=>`<option value="${id}" ${s.settings.deck===id?'selected':''}>${name}</option>`).join('')}
    </select>${icon('chevron')}</label>`;
  const rows=modes.map(([id,desc,hint,label,ready])=>{
   const info=ready?hint:id==='memory'?'需要两个不同释义的可练词':'当前词库没有可练词';
   return btn('start:'+id,`${sample(id)}
     <strong>${gameNames[id]}</strong>
     <span class="game-brief" id="game-brief-${id}">${desc}</span>
     <span class="game-count" id="game-hint-${id}">${info}</span>`,
     'mode-start',`aria-label="${label}" aria-describedby="game-brief-${id} game-hint-${id}" ${ready?'':'disabled'}`);
  });
  return `${head('','小游戏','',ticket)}
   ${!pool.length?`<p class="no-questions">没有可练的单词，换个词库试试。${btn('nav:library','查看词库','text-button')}</p>`:''}
   <div class="game-index">${rows.join('')}</div>
   <div class="game-rules"><details><summary>奖励与复习规则</summary>
    <p>每天前两局合格游戏各得 2 分。问答局需答完全部题目，至少 4 题且正确率不低于 50%。记忆配对需完成全局且至少配出 2 对。</p>
    <p>提示拼写、记忆配对和跳过的辨义不改变复习时间。完成每日学习另得 6 分。</p>
   </details><div class="play-settings">
    <label class="untimed-setting"><input type="checkbox" id="untimed" ${untimed?'checked':''}>飞行和垂钓不限时</label>
    ${btn('motion',s.settings.reduceMotion?'开启动画':'减少动画','text-button')}</div></div>`;
 }

 function finish(g){
  const mistakes=g.mistakes||[];
  const count=g.partial?g.index+(g.feedback?1:0):g.questions.length;
  const byWord=new Map();
  for(const m of mistakes){
   if(!byWord.has(m.id))byWord.set(m.id,[]);
   const chosen=word(m.submitted);
   const choice=chosen?chosen.word+' · '+chosen.meaning:'';
   let note;
   if(g.mode==='phrase')note=`第 ${m.round+1} 轮 · 你的答案 ${m.submitted} · 应填 ${spellingPrompt(word(m.id).word,m.round).answer}`;
   else if(g.mode==='memory')note='误配到 '+choice;
   else if(g.mode==='meaning')note='你的答案 '+choice;
   else note=(m.timeout?'超时':choice?'选中了 '+choice:'未命中')+(m.checked?' · 辨义'+(m.checkAnswer?'选择了 '+word(m.checkAnswer).meaning:'已跳过'):'');
   byWord.get(m.id).push(note);
  }
  const entries=Array.from(byWord,([id,notes])=>{
   const w=word(id);
   return `<li><div><b lang="en">${esc(w.word)}</b> ${esc(w.meaning)}</div>
    ${listen(w)}${notes.map(text=>`<span>${esc(text)}</span>`).join('')}</li>`;
  }).join('');
  const balance=`<div class="game-ticket balance">可用积分 <strong>${s.coins}</strong></div>`;
  return `${head('','本局结果','',balance)}
   <div class="finish">
    <div class="finish-stamp">${g.score}<small>${g.mode==='memory'?' 对':' / '+count}</small></div>
    <h2>${g.partial?'本局提前结束':'练习完成'}</h2>
    <p>最高 ${g.bestStreak} 连对 · 本局获得 ${g.earned} 积分${g.finishBonus?'（含通关奖励 +'+g.finishBonus+'）':''}</p>
    <div class="finish-actions">
      ${entries?btn('retryMistakes','再练这几个','button primary'):''}
      ${btn('start:'+g.mode,'再玩一局',entries?'button subtle':'button primary')+btn('endGame','返回小游戏','button subtle')}
    </div>
    ${entries?`<section class="mistake-review"><h3>本局回顾 · ${byWord.size} 词</h3><ul>${entries}</ul></section>`:''}
   </div>`;
 }
 function arcade(g,w){
  const fish=g.mode==='fishing',q=g.questions[g.index],english=g.index%2===1;
  const player=fish
    ? '<svg viewBox="0 0 48 52" aria-hidden="true" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round" stroke-width="3" fill="none"><path d="M24 0v9M24 21v16a9 9 0 0 1-18 0v-6l6 6"/><circle cx="24" cy="15" r="6" fill="var(--green)"/></svg>'
    : '<svg viewBox="0 0 48 52" aria-hidden="true" stroke="currentColor" stroke-linejoin="round" stroke-width="2"><path fill="#fff" d="M24 2 2 47l22-10 22 10z"/><path fill="var(--soft)" d="M24 2v35l22 10z"/><path fill="var(--green)" d="M24 2l-6 38 6 10 5-11z"/></svg>';
  return `<div class="arcade-dashboard"><strong>${esc(english?w.word:w.meaning)}</strong><span class="arcade-clock">准备</span>
    ${btn('arcadePause','暂停','button subtle','aria-keyshortcuts="P" title="暂停或继续 (P)"')}</div>
   <div class="arcade-stage ${fish?'pond':'sky'}" role="group" aria-label="${fish?'点鱼下钩，或拖动鱼钩瞄准':'点选目标发射，或拖动飞机瞄准'}" tabindex="0">
    <div class="arcade-time-track"><i></i></div>
    <div class="arcade-lanes">${q.options.map((id,i)=>`<button type="button" class="arcade-target" title="${esc(english?word(id).meaning:word(id).word)}" data-lane="${i}" data-word="${esc(id)}"
      aria-keyshortcuts="${i+1}" style="--count:${q.options.length}">${fish?'<i class="fish-tail"></i>':''}
      <kbd aria-hidden="true">${i+1}</kbd><span lang="${english?'zh':'en'}">${esc(english?word(id).meaning:word(id).word)}</span>${fish?'<i class="fish-eye"></i>':''}
     </button>`).join('')}</div>
    <div class="impact-line"></div>
    <div class="arcade-player" style="left:50%">${player}</div>
    <div class="arcade-projectile"></div>
    ${btn('arcadePause','已暂停 · 点此继续','arcade-overlay','hidden')}
   </div>
   <div class="arcade-controls">
    ${btn('arcadeLeft','左移','button subtle','aria-keyshortcuts="ArrowLeft"')}
    ${btn('arcadeFire',fish?'下钩':'发射','button primary','aria-keyshortcuts="Space" disabled')}
    ${btn('arcadeRight','右移','button subtle','aria-keyshortcuts="ArrowRight"')}
    <span class="arcade-lock" aria-live="polite"></span>
   </div>
   <p class="aim-help">${fish?'直接点鱼下钩':'直接点目标发射'}，也可以拖动瞄准。<span>方向键或数字键选目标，空格${fish?'下钩':'发射'}，P 暂停。</span></p>`;
 }
 function spelling(w,q){
  const sp=spellingPrompt(w.word,q.round),pos=phraseWordIndex(w.phrase,w.word);
  const mask=[...sp.mask].map(c=>c==='_'?'<i class="gap"></i>':esc(c)).join('');
  return `<div class="spelling-rounds">${['补字母','留首字母','完整拼写'].map((v,i)=>`<span class="${q.round===i?'active':''}">${v}</span>`).join('')}</div>
   <h2 class="phrase-question" lang="en">${esc(w.phrase.slice(0,pos))}<span class="letter-mask" data-mask="${esc(sp.mask)}" aria-label="${esc(sp.mask)}">${mask}</span>${esc(w.phrase.slice(pos+w.word.length))}</h2>
   <p class="phrase-zh">${esc(w.phraseZh)}</p>
   <form id="answer-form">
    <input id="spelling" name="answer" autocomplete="off" autocapitalize="none" autocorrect="off" spellcheck="false" enterkeyhint="go" lang="en"
     placeholder="${q.round===2?'输入完整单词':'输入字母或完整单词'}" aria-label="缺少的单词" aria-describedby="spelling-hint">
    ${btn('submitAnswer','确认答案','button primary','type="submit"')}
   </form>
   <p id="spelling-hint">${q.round===2?'拼出整个单词，标点和空格可以省略。':`补上空缺的 ${sp.answer.length} 个字母，或直接输入完整单词。`}</p>`;
 }
 function game(g){
  if(g.completed)return finish(g);
  if(g.mode==='memory')return memoryView({g,word,esc,btn,head,combo});
  const q=g.questions[g.index],w=word(q.id),arc=['flight','fishing'].includes(g.mode);
  const tools=`<span class="pill">本局 +${g.earned} 分</span>
   ${arc?btn('motion',s.settings.reduceMotion?'开启动画':'减少动画','button subtle'):''}
   ${btn('endGame','结束本局','button subtle')}`;
  const body=g.feedback?feedback(g,w):arc?arcade(g,w):g.mode==='phrase'?spelling(w,q):
   `<h2 class="choice-word" lang="en">${esc(w.word)} ${listen(w)}</h2><p>选择正确释义</p>${choices(q)}`;
  return `${head('',gameNames[g.mode],'',tools)}
   <div class="game-top">
    <div class="trail-dots" aria-hidden="true">${g.questions.map((_,i)=>`<span class="${i<g.index?'done':i===g.index?'here':''}"></span>`).join('')}</div>
    ${combo(g)}${hearts(g)}
   </div>
   <section class="game-question ${arc&&!g.feedback?'arcade-question':''}">
    <span class="eyebrow" tabindex="-1">第 ${g.index+1} 题 / ${g.questions.length}${g.mode==='phrase'?' · 第 '+(q.round+1)+' 轮 / 3':''}</span>
    ${body}
   </section>`;
 }
 return s.game?game(s.game):menu();
}
