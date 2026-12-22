import './memory-play.css';

export function memoryView({g,word,esc,btn,head,combo}) {
  const pairs=g.board.length/2;
  const lastStage=g.level===2 || pairs===g.pool.length;
  const open=g.open;
  const shownText=card=>esc(card.side==='en'?word(card.id).word:word(card.id).meaning);
  const first=open.length===1 ? g.board[open[0]] : null;
  const wrong=!!g.feedback && !g.feedback.correct;
  const available=(card,i)=>!wrong && !g.matched.includes(card.id) && !open.includes(i);
  const tabStop=g.board.findIndex(available);

  function cardView(card,i) {
    const matched=g.matched.includes(card.id);
    const up=matched || open.includes(i);
    const en=card.side==='en';
    const number=String(i+1).padStart(2,'0');
    const language=en?'英文':'中文';
    const text=up ? shownText(card) : '';
    const label=up ? (matched?'已配对，':'')+'第 '+(i+1)+' 张，'+text : '翻开第 '+(i+1)+' 张卡，'+language;
    const face=up
      ? `<span class="memory-front"><span lang="${card.side}">${text}</span></span>`
      : `<span class="memory-back"><small>${en?'EN':'中'}</small>${number}</span>`;
    const classes=['memory-card',up && 'flipped',matched && 'matched',wrong && up && !matched && 'missed',
      open.at(-1)===i && 'turned',first && !up && first.side!==card.side && 'opposite'].filter(Boolean).join(' ');
    return btn('memoryFlip:'+i,`<span class="memory-inner" aria-hidden="true">${face}</span>`,classes,
      `type="button" aria-label="${label}" data-index="${i}" ${first&&!up?'aria-describedby="memory-pick"':''} tabindex="${tabStop===i?0:-1}" ${available(card,i)?'':'disabled'}`);
  }

  function feedback() {
    if(!g.feedback){
      const hint=first ? (first.side==='en'?'找到它的中文释义':'找到对应的英文单词') : '翻开一张英文卡和一张中文卡，找出一对。';
      return `<div class="memory-guide"><span id="memory-pick">
        ${first?`<span class="sr-only">已翻开第 ${open[0]+1} 张卡，${shownText(first)}。</span>`: ''}${hint}</span>
        <span class="memory-keys">方向键移动，空格翻牌</span></div>`;
    }
    const action=g.stageComplete
      ? btn('memoryNext',lastStage?'查看结果':'进入下一关','button primary')
      : btn('memoryContinue',wrong?'记住位置，盖回去':'继续配对','button subtle');
    const answers=[...new Set(g.feedback.ids)].map(id=>{
      const w=word(id);
      return `<p><b lang="en">${esc(w.word)}</b> — ${esc(w.meaning)}</p>`;
    }).join('');
    return `<div class="memory-feedback ${wrong?'again':'good'}">
      <div><strong>${wrong?'这两张不是一对':'配对成功'}${g.stageComplete?' · 本关完成':''}</strong>${answers}</div>
      ${action}</div>`;
  }

  return `${head('','记忆配对','',btn('endGame','结束本局','button subtle'))}
    <div class="memory-play cards-${g.board.length}">
      <div class="memory-status"><b>第 ${g.level+1} 关</b>
        ${combo(g)}
        <span>已配对 ${g.matched.length} / ${pairs}</span><span>尝试 ${g.moves} 次</span>
      </div>
      <div class="memory-board size-${g.board.length}" role="group" aria-label="记忆配对，共 ${g.board.length} 张卡">
        ${g.board.map(cardView).join('')}
      </div>
      <div class="memory-response" role="status" aria-atomic="true">${feedback()}</div>
    </div>`;
}
