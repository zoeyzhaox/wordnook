import {test} from 'node:test';
import assert from 'node:assert/strict';
import {initialState, memoryPool, transition} from '../src/core.js';

const now = new Date('2026-12-21T12:00:00').getTime();
const apply = (state, action) => transition(state, action, now).state;
const start = (state, mode) => apply(state, {type:'startGame',mode});
const answer = (state, value) => apply(state, {
  type:'answer', gameId:state.game.id, index:state.game.index, answer:value
});
function custom(entries) {
  const words = entries.map(([word,meaning]) => ({
    word,meaning,phrase:word+' today',phraseZh:'搭配',example:word+' today.',exampleZh:'例句。'
  }));
  const imported = apply(initialState(), {type:'import',words});
  return apply(imported, {type:'settings',patch:{deck:'custom'}});
}

test('complete spellings work in every round, only the last round schedules recall', () => {
  const inputs = new Map([
    ["can't", 'CAN’T'], ['self-aware', 'Self‑Aware'], ['look up', ' look   UP '], ['fjord', 'ＦＪＯＲＤ']
  ]);
  let state = start(custom([...inputs]), 'phrase');
  while(!state.game.completed){
    const q=state.game.questions[state.game.index];
    const w=state.customWords.find(w=>w.id===q.id);
    state=answer(state,inputs.get(w.word));
    assert.equal(state.game.feedback.correct,true);
    assert.equal(state.game.feedback.scheduled,q.round===2);
    state=apply(state,{type:'nextQuestion'});
  }
  assert.equal(state.game.score,12);
  assert.equal(state.history.length,4);
  assert.ok(state.history.every(entry=>entry.rating===3));
});

test('punctuation inside a spelling gap is optional and an empty submission costs no life', () => {
  const state=start(custom([["can't",'不能']]),'phrase');
  for(const blank of [undefined,'','   ','’','—']){
    assert.throws(()=>answer(state,blank),/英文字母/);
  }
  assert.equal(state.game.lives,3);
  assert.equal(state.game.feedback,null);
  for(const correct of ['NT','n’t',"can't"])assert.equal(answer(state,correct).game.feedback.correct,true);
  const wrong=answer(state,'can-t');
  assert.equal(wrong.game.lives,2);
  assert.equal(wrong.game.feedback.correct,false);
  assert.equal(wrong.history.length,0);
});

test('meaning, flight, fishing and memory keep identical or overlapping translations apart', () => {
  const state=custom([
    ['gauge','评估；评价'],['appraise','评估'],['judge','评价'],
    ['bad','恶劣'],['poor','恶劣'],['wealthy','富裕'],['issue','问题']
  ]);
  const translations=new Map(state.customWords.map(w=>[w.id,w.meaning.split('；')]));
  const disjoint = ids => {
    const parts=ids.flatMap(id=>translations.get(id));
    assert.equal(new Set(parts).size,parts.length);
  };
  for(const mode of ['meaning','flight','fishing']){
    const {game}=start(state,mode);
    for(const q of game.questions){
      assert.ok(q.options.includes(q.id));
      assert.equal(q.options.length,4);
      disjoint(q.options);
    }
  }
  assert.equal(memoryPool(state.customWords).length,5);
  const {game}=start(state,'memory');
  assert.equal(game.pool.length,5);
  disjoint(game.pool);
});

test('retry keeps the original distractor deck even after switching decks', () => {
  let state=start(custom([['finch','雀'],['goose','鹅']]),'meaning');
  const q=state.game.questions[0];
  state=answer(state,q.options.find(id=>id!==q.id));
  state=apply(state,{type:'endGame'});
  state=apply(state,{type:'settings',patch:{deck:'all'}});
  state=apply(state,{type:'retryMistakes',gameId:state.game.id});
  assert.deepEqual(state.game.questions.map(question=>question.id),[q.id]);
  assert.deepEqual(new Set(state.game.questions[0].options),new Set(q.options));
  assert.equal(state.settings.deck,'all');
});

test('the last pair pays exactly once whichever results button the player uses', () => {
  let state=start(custom([['finch','雀'],['goose','鹅']]),'memory');
  const {pool,board,id:gameId,level}=state.game;
  for(const id of pool){
    for(const [card,entry] of board.entries()){
      if(entry.id===id)state=apply(state,{type:'memoryFlip',gameId,level,card});
    }
    if(!state.game.stageComplete)state=apply(state,{type:'memoryContinue',gameId,level});
  }
  assert.equal(state.coins,2);
  for(const type of ['endGame','memoryNext']){
    const finished=apply(state,{type,gameId});
    assert.equal(finished.game.completed,true);
    assert.ok(!finished.game.partial);
    assert.equal(finished.coins,2);
    assert.equal(finished.game.earned,2);
    assert.equal(finished.history.length,0);
  }
});

test('a correct pair can flow straight into the next turn and a stale timer cannot close a new pair', () => {
  let state=start(initialState(),'memory');
  const gameId=state.game.id;
  const flip=card=>{
    state=apply(state,{type:'memoryFlip',gameId,level:state.game.level,card});
  };
  const pair=id=>{
    for(const [card,entry] of state.game.board.entries())if(entry.id===id)flip(card);
  };
  pair(state.game.pool[0]);
  pair(state.game.pool[1]);
  assert.equal(state.game.moves,2);
  assert.equal(state.game.score,2);
  state=apply(state,{type:'memoryNext',gameId});
  const {pool,board,level}=state.game;
  const mismatch=()=>{
    flip(board.findIndex(c=>c.id===pool[0]));
    flip(board.findIndex(c=>c.id===pool[1]));
  };
  mismatch();
  const oldTimer={type:'memoryContinue',gameId,level,moves:state.game.moves};
  assert.throws(()=>flip(board.findIndex(c=>c.id===pool[2])));
  state=apply(state,oldTimer);
  mismatch();
  assert.throws(()=>apply(state,oldTimer));
  assert.equal(state.game.open.length,2);
  assert.equal(apply(state,{...oldTimer,moves:state.game.moves}).game.open.length,0);
});
