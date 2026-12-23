import {showStartupRecovery} from './startup-recovery.js';
import './style.css';
import './library.css';
import {createLibraryView} from './library-view.js';
import {createPlacement,handles,cornerPosition} from './widget-placement.js';
import {version as buildVersion} from '../package.json';
import {runtimeLabel} from './runtime-info.js';
import {wallpaperSvg,wallpaperPng} from './wallpapers.js';
import {gameViews} from './game-ui.js';
import {createArcade} from './arcade.js';
import {createGameControls} from './game-controls.js';
import './workspace.css';
import './collections.css';
import {pronunciation} from './pronunciation.js';
import './study.css';
import './widget-controls.css';
import {pixel,reader} from './pixels.js';
import './play-style.css';
import './shelf-style.css';
import {THEMES,STICKERS,WALLPAPERS} from './rewards.js';
import {initialState,transition,validateState,wordsFor,deckWords,queue,stats,intervals,dayKey,dailyProgress,currentNewLimit,blockedTaskIds} from './core.js';

const root=document.querySelector('#app'),mode=new URLSearchParams(location.search).get('mode');
const isWidget=mode==='widget';
const desktop=window.desktop;
const widgetSession = {revealed:false,deck:null,id:null,browsing:false,correction:null,menu:false,hiddenUntil:0,rotatedAt:Date.now()};
// This preference belongs to the browser. Electron controls its own native window.
const floatingKey = 'wordnook-floating-open';
const widgetStyleKey = 'wordnook-widget-style';
const widgetStyles = {night:'深色居中',landscape:'青绿山景',classic:'经典蓝白'};
let widgetStyle = 'night';
try {
  const saved = localStorage.getItem(widgetStyleKey);
  if (Object.hasOwn(widgetStyles,saved)) widgetStyle = saved;
} catch {}
let floating = false;
if (!desktop && !isWidget) {
  try { floating = localStorage.getItem(floatingKey) === 'yes'; } catch {}
}
function overlayVisible() {
  return floating && route !== 'widgetPreview' && !isWidget && !desktop;
}
let state,inspectId=null,route=(mode==='preview'||window.WORDNOOK_PREVIEW)?'widgetPreview':(window.WORDNOOK_ROUTE||(mode==='games'?'games':'today')),selected=null,revealed=false,detail=null,busy=false,toastTimer,paused=false,displayList=[],restoreFile=null;
const esc=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const icons={today:'<circle cx="12" cy="12" r="4"/><path d="M12 2v2m0 16v2M2 12h2m16 0h2M5 5l1.5 1.5m11 11L19 19M5 19l1.5-1.5m11-11L19 5"/>',cards:'<rect x="6" y="3" width="14" height="18" rx="2"/><path d="M3 6v12M10 8h6m-6 4h4"/>',game:'<path d="M7 7h10c3 0 5 9 3 11-2 2-4-2-5-2H9c-1 0-3 4-5 2C2 16 4 7 7 7Z"/><path d="M7 10v5m-2.5-2.5h5m6.5-1h.01m2 3h.01"/>',book:'<path d="M12 5v16M3 4c4-1 6 0 9 1 3-1 5-2 9-1v15c-4-1-6 0-9 2-3-2-5-3-9-2Z"/>',gift:'<rect x="3" y="8" width="18" height="4" rx="1"/><path d="M5 12v9h14v-9M12 8v13M12 8C2 8 7 0 12 8c5-8 10 0 0 0Z"/>',settings:'<circle cx="12" cy="12" r="3"/><path d="m9 3 6 0 1 3 3 1 2 5-2 5-3 1-1 3H9l-1-3-3-1-2-5 2-5 3-1Z"/>',sound:'<path d="m3 9 4 0 5-4v14l-5-4H3Zm13-2c3 3 3 7 0 10m3-13c5 5 5 11 0 16"/>',arrow:'<path d="M4 12h15m-6-6 6 6-6 6"/>',leaf:'<path d="M20 3C7 1 1 8 5 15s17 2 15-12ZM5 20 16 8"/>',pin:'<path d="m8 3 8 0-1 6 4 4H5l4-4-1-6Zm4 10v8"/>',star:'<path d="m12 3 3 6 6 1-4.5 4.5 1 6-5.5-3-5.5 3 1-6L3 10l6-1Z"/>',close:'<path d="m6 6 12 12M6 18 18 6"/>',check:'<path d="m5 12 4 4 10-10"/>'};
Object.assign(icons,{
 bookmark:'<path d="M6 3h12a1 1 0 0 1 1 1v17l-7-5-7 5V4a1 1 0 0 1 1-1Z"/>',
 stack:'<path d="M2 7l10-5 10 5-10 5L2 7Zm0 5 10 5 10-5M2 17l10 5 10-5"/>',
 focus:'<path d="M3 9V4h5m8 0h5v5M3 15v5h5m8 0h5v-5"/><circle cx="12" cy="12" r="2.5"/>',
 cards:'<rect x="6" y="6" width="15" height="15" rx="3"/><path d="M3 16V5a2 2 0 0 1 2-2h11M10 11h7m-7 4h4"/>',
 settings:'<path d="m9 3 1-1h4l1 3 2 1 3-.3 2 3.6-2 2v2l2 2-2 3.5-3-.4-2 1-1 2.6h-4l-1-2.6-2-1-3 .4-2-3.5 2-2v-2l-2-2L4 5.7l3 .3 2-1Z"/><circle cx="12" cy="12" r="3.6"/>',
 coin:'<circle cx="12" cy="12" r="9"/><path d="m12 7 4 5-4 5-4-5Z"/>',
 disk:'<path d="M4 5h16v12H4Z M9 20h6m-3-3v3m-3-9 2 2 4-4"/>',
 eye:'<path d="M2 12Q12-3 22 12 12 27 2 12Z"/><circle cx="12" cy="12" r="3"/>',
 up:'<path d="m15 6-6 6 6 6"/>',down:'<path d="m9 6 6 6-6 6"/>',
 widget:'<rect x="2" y="4" width="20" height="16" rx="3"/><rect x="12" y="11" width="7" height="6" rx="1"/>',
 target:'<circle cx="12" cy="12" r="8.5"/><circle cx="12" cy="12" r="4.5"/><circle cx="12" cy="12" r="1" fill="currentColor"/>',
 calendar:'<rect x="3" y="5" width="18" height="16" rx="3"/><path d="M3 10h18M8 3v4m8-4v4"/>',
 list:'<path d="M8 6h13M8 12h13M8 18h13M3 6h.5M3 12h.5M3 18h.5" stroke-width="2"/>',
 chevron:'<path d="m6 9 6 6 6-6"/>',
 history:'<path d="M4.4 8a8.5 8.5 0 1 1-.6 7M3 4v5h5M12 7v5l3 2"/>',
 addBook:'<path d="M5 4a2 2 0 0 1 2-2h12v16H7a2 2 0 1 0 0 4h12M5 4v16M9 10h6m-3-3v6"/>',
});
const icon=(name,cls='')=>`<svg class="icon ${cls}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${icons[name]||icons.leaf}</svg>`;
const btn=(action,label,cls='button',attrs='')=>`<button class="${cls}" data-action="${action}" ${attrs}>${label}</button>`;
const dt=ms=>ms<60000?'现在':ms<3600000?`${Math.round(ms/60000)} 分钟`:ms<86400000?`${Math.round(ms/3600000)} 小时`:`${Math.round(ms/86400000)} 天`;
function toast(message){const el=document.querySelector('#toast');el.textContent=message;el.classList.add('visible');clearTimeout(toastTimer);toastTimer=setTimeout(()=>el.classList.remove('visible'),3500);}
// A reload can cancel a queued Web Lock before its callback runs. Save just
// this tab's rating synchronously, never a second copy of the learning data.
const pendingReviewKey = 'wordnook-pending-review-v1';
function clearPendingReview() {
  try { sessionStorage.removeItem(pendingReviewKey); } catch { /* Storage disabled */ }
}
function recoverReview(validated, game) {
  let pending;
  try { pending = JSON.parse(sessionStorage.getItem(pendingReviewKey)); }
  catch { clearPendingReview(); return validated; }
  if (!pending) return validated;
  try {
    const {revision, id, rating, at} = pending;
    // Never replay an already committed rating or overwrite a newer backup.
    if (revision !== validated.revision || !Number.isSafeInteger(at)) return validated;
    const next = transition(validated, {type:'review', id, rating}, at).state;
    localStorage.setItem('wordnook-v1', JSON.stringify({...next, game:game ?? null}));
    return next;
  } catch {
    toast('上次评分未能保存，请重新评分。');
    return validated;
  } finally {
    clearPendingReview();
  }
}
async function actLocal(action) {
  const at = action.type === 'review' ? Date.now() : undefined;
  const run = () => {
    const raw = localStorage.getItem('wordnook-v1');
    const next = transition(raw ? JSON.parse(raw) : initialState(), action, at);
    localStorage.setItem('wordnook-v1', JSON.stringify(next.state));
    return next;
  };
  if (!navigator.locks) return run();
  if (at !== undefined) {
    try {
      sessionStorage.setItem(pendingReviewKey, JSON.stringify({
        revision:state.revision, id:action.id, rating:action.rating, at
      }));
    } catch { /* Keep normal saving available when session storage is disabled. */ }
  }
  try { return await navigator.locks.request('wordnook-state', run); }
  finally { if (at !== undefined) clearPendingReview(); }
}
async function readLocal() {
  const load = async () => {
    const raw = localStorage.getItem('wordnook-v1');
    const stored = raw ? JSON.parse(raw) : null;
    const validated = recoverReview(stored ? validateState(stored) : initialState(), stored?.game);
    if (isWidget) return validated;
    // Other open main windows share the current game. An app restart ends it.
    let otherMain = false;
    if (navigator.locks) {
      const presence = 'wordnook-open-main';
      const snapshot = await navigator.locks.query();
      otherMain = snapshot.held.some(lock => lock.name === presence);
      await new Promise((ready, reject) => {
        navigator.locks.request(presence, {mode:'shared'}, () => {
          ready();
          return new Promise(release => window.addEventListener('pagehide', release, {once:true}));
        }).catch(reject);
      });
    }
    if (!stored?.game) return validated;
    if (otherMain) {
      return {...validated, game:stored.game};
    }
    validated.revision++;
    localStorage.setItem('wordnook-v1', JSON.stringify(validated));
    return validated;
  };
  return navigator.locks ? navigator.locks.request('wordnook-state', load) : load();
}
async function act(action){
 if(busy)return null;busy=true;
 try {
  let r;
  if(desktop)r=await desktop.act(action);
  else r=await actLocal(action);
  if(!state||r.state.revision>=state.revision)state=r.state;
  return r.result;
 }catch(e){const message=e.message.replace(/^Error invoking remote method '[^']+': Error: /,'');if(action.type==='import'&&detail==='import'){fileError=message;render();}else toast(message);return null;}finally{busy=false;}
}
function currentWord(){const q=queue(state);if(selected&&q.some(w=>w.id===selected))return q.find(w=>w.id===selected);selected=q[0]?.id||null;return q[0];}
function englishVoices(){return ('speechSynthesis' in window?speechSynthesis.getVoices():[]).filter(v=>/^en[-_]/i.test(v.lang));}
function chosenVoice(){const voices=englishVoices();return voices.find(v=>v.voiceURI===state.settings.voice)||voices.find(v=>v.lang===state.settings.accent&&v.localService)||voices.find(v=>v.lang===state.settings.accent)||voices.find(v=>v.localService)||voices[0];}
function speak(text){if(!('speechSynthesis'in window)){toast('当前设备没有语音服务');return;}const voice=chosenVoice();if(!voice){toast('尚未检测到英语声音，请在系统设置中安装后刷新声音列表');return;}speechSynthesis.cancel();const u=new SpeechSynthesisUtterance(text);u.lang=voice.lang;u.voice=voice;u.rate=0.88;u.onerror=e=>{if(!['interrupted','canceled'].includes(e.error))toast('语音不可用，请检查系统声音及音量');};speechSynthesis.speak(u);}
function stickerSvg(id){const paths={stamp:'<rect x="7" y="7" width="50" height="50" rx="3"/><rect x="11" y="11" width="42" height="42" rx="1"/><path d="m20 30 8 8 16-16M20 47h24"/>',ticket:'<path d="M5 16h54v9a7 7 0 0 0 0 14v9H5v-9a7 7 0 0 0 0-14Z"/><path stroke-dasharray="2 3" d="M44 17v30"/><path d="M17 26h18m-18 6h12m-12 6h15"/>',pixel:'<path stroke-linejoin="miter" d="M8 17h18v5h12v-5h18v32H38v5H26v-5H8ZM32 23v26M14 25h9m-9 8h9m18-8h9m-9 8h9"/>'};return `<svg class="sticker-art" viewBox="0 0 64 64" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true">${paths[id]||''}</svg>`;}
function wornSticker(){return state.settings.sticker!=='none'?`<span class="worn-sticker" title="${esc(STICKERS.find(x=>x.id===state.settings.sticker)?.name)}">${stickerSvg(state.settings.sticker)}</span>`:'';}
// Geometry updates can arrive in rapid succession. Use the browser's existing
// storage lock directly so they never block a rating or discard a second move.
const placement = createPlacement(root, () => state.settings, async patch => {
  const action = {type:'settings',patch};
  if (desktop) return act(action);
  try {
    const next = await actLocal(action);
    if (next.state.revision >= state.revision) state = next.state;
  } catch (error) { toast(error.message); }
});
const corners = [['top-left','左上'],['top-right','右上'],['bottom-left','左下'],['bottom-right','右下']];

function cornerButtons(compact=false) {
  const p = state.settings;
  return corners.map(([corner,label]) => {
    const pos = cornerPosition(corner);
    const active = desktop ? p.widgetX === null && p.corner === corner :
      p.previewX === pos.previewX && p.previewY === pos.previewY;
    return btn('corner:'+corner,compact ? '<i></i>' : label,active?'selected':'',
      `aria-label="${label}" title="${label}" aria-pressed="${active}"`);
  }).join('');
}

function clearPreviewUrl() {
  if (mode !== 'preview') return;
  const url = new URL(location.href);
  url.searchParams.delete('mode');
  try { history.replaceState(history.state, '', url); } catch {}
}

function setFloating(open) {
  floating = open;
  try { localStorage.setItem(floatingKey, open ? 'yes' : 'no'); } catch {}
  widgetSession.menu = false;
  widgetSession.rotatedAt = Date.now();
  if (route === 'widgetPreview') {
    route = 'today';
    clearPreviewUrl();
    render();
  } else {
    // Change only the overlay. Keep the active game, draft, selection and scroll position intact.
    root.querySelector('.floating-layer')?.remove();
    if (open) root.insertAdjacentHTML('beforeend', previewFrame());
    root.querySelector('.window-link')?.setAttribute('aria-pressed', String(open));
    const toggle = root.querySelector('#show-widget');
    if (toggle) toggle.checked = open;
    placement.mount();
  }
  if (open) root.querySelector('.floating-layer .widget-shell')?.focus({preventScroll:true});
  else if (document.activeElement === document.body) {
    root.querySelector('.window-link,#show-widget,main h1')?.focus({preventScroll:true});
  }
}

function previewFrame() {
  return `<div class="desktop-stage${overlayVisible()?' floating-layer':''}" data-corner="${state.settings.corner}">
    <div class="preview-widget" aria-label="可移动并调整大小的悬浮窗" style="opacity:${state.settings.opacity}">
      ${widgetView()}${handles}
    </div>
  </div>`;
}

function previewView() {
  const tools = btn('nav:today','返回今日','button subtle')+
    btn('floatWidget',icon('widget')+'悬浮到页面','button primary','title="让小窗跟着你切换页面"');
  return `${head('','悬浮窗预览','',tools)}
    <div class="preview-controls">
      <div class="widget-presets" role="group" aria-label="常用尺寸">
        ${btn('widgetSize:220:120','极简') + btn('widgetSize:280:230','释义') + btn('widgetSize:380:480',widgetStyle==='night'?'大号':'完整')}
      </div>
      <output id="widget-dimensions" aria-label="当前尺寸"></output>
      <div class="placement-tools" role="group" aria-label="快速移动">
        ${btn('centerWidget','居中','text-button')}<div class="corners">${cornerButtons(true)}</div>
      </div>
    </div>
    <div class="preview-notes">
      <p>拖动顶部移动，拉动边缘或四角缩放。</p>
      <p class="widget-preview-notice">在这里评分也计入今日学习。</p>
    </div>
    ${previewFrame()}
    <p class="placement-help">位置和大小自动保存。选中小窗后，← → 换词，Shift + 方向键移动，Shift + Alt + 方向键缩放。</p>`;
}
function voiceSettings(){const vs=englishVoices(),v=chosenVoice();return `<section><h3>英语发音</h3><div class="setting-row"><div><strong>${v?'检测到 '+vs.length+' 个英语声音':'尚未检测到英语声音'}</strong><p>使用设备语音服务，应用未内置录音或独立语音包。${v?(v.localService?'当前为本地声音，可离线使用。':'当前为在线声音，可能需要联网。'):'可在 Mac 系统设置 → 辅助功能 → 朗读与语音（部分版本为朗读内容）中管理和下载声音。'}</p></div>${btn('refreshVoices','刷新声音列表','button subtle')}</div><div class="setting-row"><label for="accent">优先口音</label><select id="accent"><option value="en-US" ${state.settings.accent==='en-US'?'selected':''}>美式英语</option><option value="en-GB" ${state.settings.accent==='en-GB'?'selected':''}>英式英语</option></select></div><div class="setting-row"><label for="voice">使用声音</label><select id="voice"><option value="">自动选择</option>${vs.map(v=>`<option value="${esc(v.voiceURI)}" ${state.settings.voice===v.voiceURI?'selected':''}>${esc(v.name)} · ${esc(v.lang)} · ${v.localService?'本地':'在线'}</option>`).join('')}</select></div><div class="setting-row"><p>当前：${v?esc(v.name)+' · '+esc(v.lang):'无可用声音'}。选择口音后会重新自动匹配声音。</p>${btn('testVoice','试听英语发音','button subtle',!v?'disabled':'')}</div></section>`;}

function weekView(){
 const days=Array.from({length:7},(_,i)=>{
  const date=new Date();
  date.setDate(date.getDate()-6+i);
  const count=Number(state.daily[dayKey(date)]?.reviews)||0;
  return {count, label:'日一二三四五六'[date.getDay()],date:(date.getMonth()+1)+'月'+date.getDate()+'日'};
 });
 const peak=Math.max(1,...days.map(day=>day.count));
 return `<section class="week" aria-label="最近七天回忆记录">
   <div>近 7 天回忆 <strong>${days.reduce((n,d)=>n+d.count,0)} 次</strong></div>
   <ol>${days.map(({date,label,count},i)=>`<li class="${i===6?'current':''}" title="${date} · ${count} 次" aria-label="${date}回忆 ${count} 次">
     <div><i style="height:${count/peak*100}%"></i></div><span>${i===6?'今':label}</span></li>`).join('')}</ol>
 </section>`;
}
function nav(){
 if(route==='review')return '';
 const links=[['today','today','今日'],['library','book','词库'],['games','game','小游戏'],['rewards','gift','奖励']];
 const active=r=>route===r?'aria-current="page"':'';
 const windowLabel=desktop?'桌面悬浮窗':'悬浮窗';
 return `<header class="sidebar">
  <div class="masthead">
   <div class="brand" aria-label="拾词 Wordnook">
    ${pixel('cat')}
    <span>Wordnook</span>${wornSticker()}
   </div>
   <nav aria-label="主导航">${links.map(([r,i,l])=>btn(`nav:${r}`,`${pixel(i)}<span>${l}</span>`,'nav-item',active(r))).join('')}</nav>
   <div class="utilities">
    ${route==='widgetPreview'||route==='settings'?'':btn('widget',icon('widget')+'<span>悬浮窗</span>','window-link',`aria-label="${windowLabel}" title="${windowLabel}" ${desktop?'':`aria-pressed="${floating}"`}`)}
    ${btn('nav:settings',icon('settings'),'icon-button',`aria-label="偏好设置" title="偏好设置" ${active('settings')}`)}
   </div>
  </div>
 </header>`;
}

const pageTitles={'今天，拾起几个词。':'今日学习','给记忆一点时间。':'单词卡','休息一下，玩一小局。':'小游戏','一个慢慢变厚的词库。':'词库','给认真一点小奖励。':'奖励','让它待在舒服的位置。':'偏好设置','走完这段小路了。':'本局结果','一步，一个词。':'练习中'};
function head(eyebrow,title,sub='',right='',date=''){
 return `<header class="page-head"><div><h1 tabindex="-1">${pageTitles[title]||title}</h1>
  ${date?`<span class="date">${icon('calendar')}${date}</span>`:''}</div>
  <div class="toolbar-end">${right}</div></header>`;
}
const deckLabels={all:'全部词汇',toefl:'托福 · 基础选词',ielts:'雅思 · 基础选词',custom:'我的导入'};
let inspectRevealed=false,waitingForReview=false,nextStudyRefresh=Infinity;
function studySchedule(){
 const now=Date.now(), tomorrow=new Date(now);
 tomorrow.setHours(24,0,0,0);
 const words=deckWords(state);
 let upcoming=null,dueAt=Infinity;
 for(const word of words){
  const due=Date.parse(state.cards[word.id]?.due);
  if(due>now&&due<dueAt){upcoming=word;dueAt=due;}
 }
 nextStudyRefresh=Math.min(dueAt,tomorrow.getTime());
 return {words,upcoming,dueAt};
}
function dueLabel(due){
 const time=new Date(due),minutes=Math.max(1,Math.ceil((due-Date.now())/60000));
 if(minutes<60)return '约 '+minutes+' 分钟后';
 const sameDay=dayKey(due)===dayKey();
 return time.toLocaleString('zh-CN',{...(sameDay?{}:{month:'short',day:'numeric'}),hour:'2-digit',minute:'2-digit'});
}
function taskAllowancePrompt(){
 const day=state.daily[dayKey()],blocked=blockedTaskIds(state);
 if(!day?.task)return '';
 const available=new Set(deckWords(state).map(w=>w.id));
 const outside=blocked.some(id=>!available.has(id));
 if(blocked.length){
   const words=new Map(wordsFor(state).map(w=>[w.id,w.word]));
   const targets=blocked.slice(0,3).map(id=>esc(words.get(id))).join('、');
   const label=outside?'切到全部词汇并增加今日任务名额':'增加今日任务名额';
   return `<div class="task-allowance"><p>今天的新词名额已用完，固定任务还有 ${blocked.length} 个新词（${targets}${blocked.length>3?'等':''}）。可仅为这些词增加今天的名额。明天仍按 ${state.settings.newLimit} 个新词安排。</p>${btn('allowTaskWords:'+(outside?'all':'current'),label,'button subtle')}</div>`;
 }
 if(day.taskExtraIds?.some(id=>!state.cards[id]&&!available.has(id))) return btn('switchToBuiltIn','切到全部词汇，继续今日任务词','button subtle');
 return '';
}
function emptyDeck(){
 return `<section class="empty study-empty"><h2>我的导入还没有词</h2><p>导入 CSV 或 JSON 词表，即可开始学习自己的单词。</p><div class="button-row">${btn('import','导入第一份词表','button primary')}${btn('switchToBuiltIn','使用内置词库','button subtle')}</div>${taskAllowancePrompt()}</section>`;
}
function studyBreak(schedule,progress){
 const remaining=progress.target-progress.done;
 return `<section class="empty study-empty" data-study-break><h2>本轮学习结束</h2>
 <p>${schedule.upcoming?`<time data-due="${schedule.dueAt}">${dueLabel(schedule.dueAt)}</time>再复习 <strong>${esc(schedule.upcoming.word)}</strong>。`:'当前没有到期词。下一天会重新计算新词配额。'}</p>
 ${remaining>0?`<p>今日任务还差 ${remaining} 个词达标。</p>`:''}
 ${taskAllowancePrompt()}<div class="button-row">${btn('nav:games','打开小游戏','button subtle')}</div></section>`;
}
function wordTitle(w,open){
 const length=Array.from(w.word).length;
 const size=length>15?'long':length>11?'medium':length>8?'regular':'short';
 const ipa=Object.hasOwn(pronunciation,w.id)?pronunciation[w.id]:null;
 return `<div class="word-title" data-length="${size}">
  <h2 lang="en">${esc(w.word)}</h2>
  <div class="pronunciation">
   ${open?'':`<i lang="en">${esc(w.pos)}</i>`}
   ${ipa?`<span lang="en-US" title="美式音标">/${esc(ipa)}/</span>`:''}
   ${btn('speak:'+w.id,icon('sound'),'icon-button listen','aria-label="朗读单词" title="朗读单词"')}
  </div></div>`;
}
function cardTop(w,showFront){
 const saved=state.favorites.includes(w.id);
 return `<div class="card-top">
  <span>${state.cards[w.id]?'复习':'新词'}${w.topic?`<i></i>${esc(w.topic)}`:''}</span>
  <div class="card-tools">
  ${showFront?btn('inspectMeaning','收起释义','text-button','aria-expanded="true"'):''}
  ${btn('favorite:'+w.id,icon('bookmark'),'icon-button bookmark',`aria-label="收藏单词" title="${saved?'取消收藏':'收藏单词'}" aria-pressed="${saved}"`)}
  </div>
 </div>`;
}
function ratings(w,preview){
 return `<div class="ratings" role="group" aria-label="选择回忆程度，评分后保存进度">
  ${intervals(state,w.id).map(({rating,ms},i)=>btn(`${preview?'gradePreview':'rate'}:${rating}`,
    `<span>${['忘记了','有点费劲','记得','很轻松'][i]}<kbd>${rating}</kbd></span><small>${dt(ms)}后复习</small>`,`rating rating-${rating}`)).join('')}
 </div>`;
}
function studyFace(w,open,preview){
 const label=preview?'看释义':'显示答案';
 const action=preview?'inspectMeaning':'flip';
 return `<div class="${preview?'inspector-content':'flashcard'} paper-card ${open?'is-revealed':''}">
   ${cardTop(w,open&&preview)}
   <div class="preview-face">
    ${wordTitle(w,open)}
    ${open?wordBack(w):''}
   </div>
   ${open?ratings(w,preview):`${reader}<div class="recall-prompt">
    ${btn(action,label+'<kbd aria-hidden="true">Space</kbd>','turn-card',`aria-label="${label}" aria-keyshortcuts="Space"`)}
   </div>`}
  </div>`;
}
function inspector(w,index,count){
 const backward=btn('step:-1',icon('up'),'icon-button','aria-label="上一个词" title="上一个词 (←)"'+(!index?' disabled':''));
 const forward=btn('step:1',icon('down'),'icon-button','aria-label="下一个词" title="下一个词 (→)"'+(index===count-1?' disabled':''));
 return `${studyFace(w,inspectRevealed,true)}
  <div class="inspector-actions">
   <div class="stepper">${backward}<span aria-live="polite">${index+1} <em>/</em> ${count}</span>${forward}</div>
   ${btn('studyWord:'+w.id,icon('focus')+'专注练习','study-control','aria-label="专注练习，从当前词开始" title="从当前词开始专注练习"')}
  </div>`;
}
const queuePageSize=50;
function queueRows(q){
 const index=q.findIndex(w=>w.id===inspectId);
 const first=Math.floor(index/queuePageSize)*queuePageSize;
 const rows=q.slice(first,first+queuePageSize).map((item,i)=>{
  const active=item.id===inspectId;
  return `<button class="queue-item ${active?'current':''}" aria-pressed="${active}" data-action="inspect:${esc(item.id)}">
   <span class="queue-index">${String(first+i+1).padStart(2,'0')}</span>
   <strong lang="en">${esc(item.word)}</strong><small>${state.cards[item.id]?'复习':esc(item.topic)}</small>
   </button>`;
 }).join('');
 const more=first+queuePageSize<q.length;
 return (first?btn('queuePage:'+(first-1),'上一页','text-button'):'')+rows+
  (more?btn('queuePage:'+(first+queuePageSize),'下一页','text-button'):'');
}
function selectInspector(id,showMeaning=false,source=''){
 const q=queue(state),index=q.findIndex(item=>item.id===id);
 const pane=root.querySelector('.word-inspector');
 if(index<0||!pane)return;
 const action=pane.contains(document.activeElement)?document.activeElement.dataset.action:null;
 inspectId=id;inspectRevealed=showMeaning;
 pane.innerHTML=inspector(q[index],index,q.length);
 const list=root.querySelector('.queue-list');
 if(!list.querySelector(`[data-action="inspect:${CSS.escape(id)}"]`))list.innerHTML=queueRows(q);
 let selectedRow;
 for(const row of list.querySelectorAll('.queue-item')){
  const current=row.dataset.action==='inspect:'+id;
  if(current)selectedRow=row;
  row.classList.toggle('current',current);
  row.setAttribute('aria-pressed',String(current));
 }
 if(action&&document.activeElement===document.body){
  const target=pane.querySelector(`[data-action="${CSS.escape(action)}"]:enabled`)||
   pane.querySelector('.stepper button:enabled');
  target?.focus({preventScroll:true});
 }
 if(source==='queuePage')selectedRow.focus({preventScroll:true});
 if(source==='queuePage'||source==='step'||source==='keyboard'){
  const row=selectedRow.getBoundingClientRect(), bounds=list.getBoundingClientRect();
  if(row.top<bounds.top)list.scrollTop+=row.top-bounds.top;
  if(row.bottom>bounds.bottom)list.scrollTop+=row.bottom-bounds.bottom;
 }
 if(source==='inspect'){
  closeStudyPanel(list.closest('details'));
  pane.focus({preventScroll:true});
 }
}
function closeStudyPanel(panel,restoreFocus=false){
 if(!panel?.open)return;
 panel.open=false;
 if(restoreFocus)panel.querySelector('summary').focus({preventScroll:true});
}
function taskSummary(progress,st,due){
 const {done,target,paid,games}=progress;
 const extra=st.today.taskExtraIds?.length||0;
 const percent=target?Math.min(100,100*done/target):0;
 return `<details class="daily-task-strip study-panel">
   <summary title="查看学习记录">
    <span class="progress-bars" aria-hidden="true" style="--filled:${percent}%"></span>
    <span>今日达标 <b>${done} / ${target}</b></span>${icon('chevron')}
   </summary>
   <div class="task-rules">
    <div class="metric">待复习<strong>${due} 词</strong></div>
    <div class="metric">已接触新词<strong>${st.today.newCount} / ${currentNewLimit(state)}${extra?' + '+extra:''}</strong></div>
    <div class="metric">累计学过<strong>${st.seen} / ${st.total}</strong></div>
    <div class="metric balance">可用积分<strong>${state.coins}</strong></div>
    ${weekView()}
    <p>首次评分后确定今天的任务词。选「忘记了」的词，到期后可以再试。</p>
    <p>${paid?'今日已领取 6 分':'完成今日任务得 6 分'}。合格游戏 ${games} / 2 局，每局另得 2 分。</p>
   </div>
  </details>`;
}
function today(){
 const progress=dailyProgress(state),st=stats(state),q=queue(state),schedule=studySchedule();
 const index=Math.max(0,q.findIndex(item=>item.id===inspectId)),w=q[index];
 if(w?.id!==inspectId){inspectId=w?.id||null;inspectRevealed=false;}
 const picker=`<label class="deck-picker">${icon('stack')}<select id="deck" aria-label="当前学习词库">
  ${Object.entries(deckLabels).map(([id,label])=>`<option value="${id}" ${id===state.settings.deck?'selected':''}>${label}</option>`).join('')}
  </select>${icon('chevron')}</label>`;
 const header=`<header class="study-head">
    <h1 class="sr-only" tabindex="-1">今日学习</h1>${picker}
    ${taskSummary(progress,st,q.filter(item=>state.cards[item.id]).length)}
   </header>`;
 if(!schedule.words.length)return header+emptyDeck();
 return `${header}
 ${w?`<div class="study-workspace">
  <section class="word-inspector" tabindex="-1" aria-label="单词预览">${inspector(w,index,q.length)}</section>
  <details class="queue-panel study-panel">
   <summary class="study-control">${icon('list')}单词列表</summary>
   <div class="queue-sheet">
    <div class="section-heading"><h2>学习队列</h2>
     ${btn('nav:review','从队首开始','text-button','aria-label="开始今天的学习（从队首开始）"')}
    </div>
    <div class="queue-list" data-deck="${state.settings.deck}">${queueRows(q)}</div>
    <footer class="study-lead">${deckLabels[state.settings.deck]} · 今天可学 ${q.length} 词</footer>
   </div>
  </details>
 </div>`:studyBreak(schedule,progress)}`;
}

function refreshStudyClock(){
 if(Date.now()>=nextStudyRefresh){
  if(route==='today'||!revealed)render();
  return;
 }
 const time=root.querySelector('time[data-due]');
 if(time){
  const label=dueLabel(Number(time.dataset.due));
  if(label!==time.textContent)time.textContent=label;
 }
}
function wordBack(w){
 return `<div class="meaning"><span>${esc(w.pos)}</span> ${esc(w.meaning)}</div>
  <div class="usage"><label>常用搭配</label><strong lang="en">${esc(w.phrase)}</strong><span>${esc(w.phraseZh)}</span></div>
  <div class="example"><div class="example-title">例句 ${btn(`speak:${w.id}:example`,icon('sound'),'icon-button','aria-label="朗读例句"')}</div><p lang="en">${esc(w.example)}</p><span>${esc(w.exampleZh)}</span></div>`;
}
function reviewView(){
 const schedule=studySchedule(),q=queue(state),progress=dailyProgress(state);
 const header=`<header class="study-head">
   <h1 tabindex="-1">单词卡</h1>
   <span class="review-progress">今日达标 <b>${progress.done} / ${progress.target}</b></span>
   ${btn('nav:today',icon('close')+'退出专注','study-control','aria-label="退出专注，返回今日" title="退出专注 (Esc)"')}
 </header>`;
 if(!schedule.words.length){waitingForReview=false;return header+emptyDeck();}
 if(!q.length){waitingForReview=true;return header+studyBreak(schedule,progress);}
 if(waitingForReview){
  const due=Boolean(state.cards[q[0].id]);
  const available=q.length===1?esc(q[0].word):`${esc(q[0].word)} 等 ${q.length} 个词`;
  return `${header}<section class="empty study-empty"><h2>${due?'有词到期了':'今日新词已就绪'}</h2><p>${available} 可以开始${due?'复习':'学习'}了。</p>${btn('resumeReview',due?'继续复习':'开始学习','button primary')}</section>`;
 }
 const w=currentWord();
 return `${header}<div class="review-workspace">
  ${studyFace(w,revealed,false)}
  <footer class="focus-footer">
   <span>待学 ${q.length} 词</span>
   <span class="keyboard-hint">${revealed?'按 1–4 评分并继续':'按空格键显示答案'}</span>
   <span class="keyboard-hint">Esc 退出</span>
  </footer>
 </div>`;
}

function renderGameStep(options){
  render();
  if(route==='games'&&!detail)gameControls.step(options);
}
function games(){return gameViews({state,esc,btn,head,wordsFor,deckLabels,icon,untimed:gameControls.getUntimed()});}
const wordLibrary = createLibraryView({btn, esc, head, dt, icon});
function library() { return wordLibrary.view(state); }
function updateLibraryResults() {
  const results = document.querySelector('#library-results');
  if (results) results.innerHTML = wordLibrary.rows(state);
}
function rewards(){
 const shortfall=Math.max(0,100-state.coins);
 const estimate=shortfall?`还差 ${shortfall} 分。按每日学习 6 分计算约需 ${Math.ceil(shortfall/6)} 天，每天再完成两局合格游戏最快 ${Math.ceil(shortfall/10)} 天。`:'当前余额已足够兑换一张壁纸。';
 return `${head('','奖励')}<div class="reward-account"><div class="balance"><span>可用积分</span><strong>${state.coins}</strong></div><p>每日学习任务 +6 · 前两局合格游戏各 +2 · 每天最多 10 分</p></div><div class="reward-list"><section><div class="reward-ticket" aria-hidden="true">+2<small>机会</small></div><div class="reward-description"><h3>复活券</h3><p>游戏机会用完后恢复 2 次。已持有 ${state.tickets} 张。</p></div>${btn('buyTicket','8 积分 · 兑换','button primary',state.coins<8?'disabled':'')}</section></div><h2 class="reward-heading">壁纸 <small>100 分 / 张</small></h2><p class="footnote">${estimate} 壁纸可下载为 4K PNG。</p><div class="wallpaper-catalog">${WALLPAPERS.map(t=>{const owned=state.unlocks.includes('wallpaper-'+t.id);return `<section><div class="wallpaper-thumb">${wallpaperSvg(t.id,640,360)}</div><div><h3>${t.name}</h3>${owned?btn('wallpaper:'+t.id,'下载 4K 壁纸','button subtle'):btn('purchase:wallpaper-'+t.id,'100 积分 · 解锁','button subtle',state.coins<100?'disabled':'')}</div></section>`;}).join('')}</div><h2 class="reward-heading">配色 <small>更换页面底色和强调色</small></h2><div class="reward-list compact">${THEMES.map(t=>{const owned=t.price===0||state.unlocks.includes(t.id),active=state.settings.theme===t.id;return `<section><div class="palette-chip" style="--chip:${t.color};--chip-soft:${t.soft}"><i></i><i></i><i></i></div><div class="reward-description"><h3>${t.name}</h3><p>${t.price===0?'默认可用':owned?'已永久解锁':t.price+' 积分 · 永久解锁'}</p></div>${owned?btn('theme:'+t.id,active?'使用中':'使用'+t.name,'button subtle',active?'disabled':''):btn('purchase:'+t.id,t.price+' 积分 · 解锁','button subtle',state.coins<t.price?'disabled':'')}</section>`;}).join('')}</div><h2 class="reward-heading">贴纸 <small>显示在导航栏和悬浮窗，随时可以取下</small></h2><div class="reward-list compact">${STICKERS.map(t=>{const owned=state.unlocks.includes('sticker-'+t.id),active=state.settings.sticker===t.id;return `<section><div class="sticker-sample">${stickerSvg(t.id)}</div><div class="reward-description"><h3>${t.name}</h3><p>${t.description}</p></div>${owned?btn('sticker:'+(active?'none':t.id),active?'取下贴纸':'贴上'+t.name,'button subtle'):btn('purchase:sticker-'+t.id,t.price+' 积分 · 解锁','button subtle',state.coins<t.price?'disabled':'')}</section>`;}).join('')}</div>`;}

function settings(){const p=state.settings;return `${head('MAKE YOURSELF AT HOME','让它待在舒服的位置。','设置会自动保存。悬浮窗只在你需要时出现。')}<div class="settings-list">${voiceSettings()}<section><h3>桌面小窗</h3><div class="setting-row"><div><strong>自由移动与缩放</strong><p>拖动顶部移动小窗，拉动边缘调整大小。位置和大小自动保存，最小 200 × 112。</p></div>${btn(desktop?'widget':'previewWidget',desktop?'显示 / 隐藏小窗':'预览悬浮窗','button subtle')}</div><div class="setting-row"><div><strong>快速定位</strong><p>点一下移到角落，之后仍能自由拖动。</p></div><div class="corners">${cornerButtons()}</div></div><div class="setting-row"><label for="display">显示器</label><select id="display" ${!desktop?'disabled':''}><option value="primary">主显示器</option>${displayList.map(d=>`<option value="${esc(d.id)}" ${p.display===d.id?'selected':''}>${esc(d.label)}</option>`).join('')}</select></div><div class="setting-row"><label for="opacity">不透明度 <span>${Math.round(p.opacity*100)}%</span></label><input id="opacity" type="range" min="0.65" max="1" step="0.05" value="${p.opacity}"></div><div class="setting-row"><label for="rotate">自动换词间隔<p>鼠标停留、正在回忆时暂停；自动换词不计入学习。</p></label><select id="rotate">${[30,60,120,300].map(v=>`<option value="${v}" ${p.rotateSeconds===v?'selected':''}>${v<60?v+' 秒':v/60+' 分钟'}</option>`).join('')}</select></div><div class="setting-row"><label for="startup">登录 Mac 后自动开启<p>安装版生效，启动时仅显示小窗。</p></label><input type="checkbox" role="switch" id="startup" ${p.launchAtLogin?'checked':''} ${!desktop?'disabled':''}></div><div class="setting-row"><label for="show-widget">显示悬浮窗</label><input type="checkbox" role="switch" id="show-widget" ${(desktop?p.widget:floating)?'checked':''}></div></section><section><h3>学习节奏</h3><div class="setting-row"><label for="new-limit">每天最多几个新词？<p>到期复习不受新词数量限制。${currentNewLimit(state)!==p.newLimit?'今日仍为 '+currentNewLimit(state)+' 个，新上限 '+p.newLimit+' 个从明天起生效。':''}</p></label><select id="new-limit">${[5,10,15,20,30,50,...(![5,10,15,20,30,50].includes(p.newLimit)?[p.newLimit]:[])].map(v=>`<option value="${v}" ${p.newLimit===v?'selected':''}>${v} 个</option>`).join('')}</select></div><div class="setting-row"><div><strong>间隔重复</strong><p>采用 FSRS 间隔重复，目标记忆保持率 90%。这是调度目标，并非学习效果保证。</p></div><span class="pill">已启用</span></div></section><section><h3>数据管理</h3><div class="setting-row"><div><strong>词库与学习记录</strong><p>无需账户，离线可用。备份包含学习进度、收藏和奖励。</p></div><div class="button-row">${btn('export','导出备份','button subtle')}${btn('restore','恢复备份','button subtle')}</div></div><div class="setting-row"><div><strong>导入自己的词表</strong><p>支持 JSON、CSV。包含释义、常用搭配及中英例句。</p></div>${btn('template','下载词表模板','button subtle')}</div></section></div><p class="footnote">拾词 v${esc(buildVersion)} · ${esc(runtimeLabel(desktop?.runtime))}。英语发音使用系统语音，离线发音需已安装本地英语声音。</p>`;}
function widgetWords() {
  const deck = state.settings.deck;
  if (widgetSession.deck !== deck) {
    widgetSession.deck = deck;
    widgetSession.id = null;
    widgetSession.revealed = false;
    widgetSession.browsing = false;
    widgetSession.correction = null;
    widgetSession.menu = false;
  }
  return widgetSession.browsing ? deckWords(state) : queue(state);
}

function widgetWord(words = widgetWords()) {
  const word = words.find(item => item.id === widgetSession.id) || words[0];
  if (widgetSession.id !== word?.id) widgetSession.revealed = false;
  widgetSession.id = word?.id || null;
  return word;
}

function widgetHeader(menu=true) {
  const overlay = overlayVisible();
  const action = overlay ? 'closeFloat' : 'openMain';
  const label = overlay ? '关闭悬浮窗' : '打开主窗口';
  return `<header class="widget-drag" title="按住拖动小窗">
    <span class="widget-brand">${(widgetStyle==='night' && wornSticker()) || icon('book')}拾词</span>
    <span class="widget-grip" aria-hidden="true"></span>
    <div>
      ${menu?widgetMore():''}
      ${btn(action, overlay?icon('close'):icon('arrow'), 'widget-open', `aria-label="${label}" title="${label}"`)}
    </div>
  </header>`;
}

// Small landscape drawn in the window's own palette. The moon replaces the sun in dark mode.
function vignette() {
  return `<svg class="widget-hills" viewBox="0 0 144 84" aria-hidden="true">
    <circle class="widget-sun" cx="98" cy="32" r="15" fill="#ffc578"/>
    <path class="widget-moon" d="M100 17a15 15 0 1 0 15 21 16 16 0 0 1-15-21" fill="#ffe2ae"/>
    <path fill="var(--far-hill)" d="M5 74Q28 69 55 50Q67 41 77 45L95 50Q104 51 127 35Q137 28 144 28V84H5Z"/>
    <path fill="var(--mid-hill)" d="M0 82Q38 57 65 60C86 62 96 39 116 47Q138 56 144 51V84H0Z"/>
    <path fill="var(--near-hill)" d="M43 84Q64 66 81 68C109 71 124 56 144 42V84Z"/>
    <path d="M39 31q4-1 7 3 0-4 6-6M61 20q3-1 5 2 1-4 5-4" stroke="currentColor" stroke-linecap="round" stroke-width="1.6" fill="none"/>
  </svg>`;
}

function widgetMore() {
  return btn('widgetMenu', '⋯', 'widget-more', 'aria-label="更多小窗操作" aria-expanded="' + widgetSession.menu + '"');
}
function widgetActions(wordId) {
  const styles = Object.entries(widgetStyles).filter(([key]) => key!==widgetStyle)
    .map(([key,label]) => btn('widgetStyle:'+key,'换成'+label,'text-button')).join('');
  const compact = widgetStyle==='night';
  return `<div class="widget-actions" aria-label="小窗操作">
    ${btn('pause', paused ? '继续自动换词' : '暂停自动换词', 'text-button')}
    ${btn('skip', '跳过当前词', 'text-button')}
    ${overlayVisible() ? btn('widgetPortrait', compact ? '恢复小窗尺寸' : '恢复竖版', 'text-button') : ''}
    ${btn('snooze', '暂隐 15 分钟', 'text-button')}
    ${compact ? btn('speak:'+wordId, '朗读单词', 'text-button') : ''}
    ${styles}
    ${btn('widgetMenu', '收起', 'text-button')}
  </div>`;
}

function widgetView() {
  const compact = widgetStyle==='night';
  const viewport = 'widget-viewport widget-'+widgetStyle;
  const words = widgetWords();
  if (widgetSession.hiddenUntil > Date.now()) {
    return `<div class="${viewport}"><div class="widget-shell widget-message" tabindex="0">${widgetHeader(false)}<strong>小窗已暂隐 15 分钟</strong>${btn('widgetWake', '立即恢复', 'button subtle')}</div></div>`;
  }
  const correction = widgetSession.correction;
  const word = correction?.word || widgetWord(words);
  if (!word) {
    const deck = deckWords(state);
    const day = dailyProgress(state);
    const done = !day.target || day.done !== day.target ? `本轮结束 · 今日达标 ${day.done}/${day.target}` : `今日 ${day.done} 词已完成`;
    const empty = !deck.length;
    return `<div class="${viewport}"><div class="widget-shell widget-message" tabindex="0">${widgetHeader(false)}
      <strong>${empty ? '当前词库为空' : done}</strong>${empty ? btn('openMain', '打开主窗口', 'button subtle') : btn('widgetBrowse', '随便看看', 'button subtle')}
    </div></div>`;
  }
  const id = esc(word.id);
  const index = words.findIndex(item => item.id === word.id);
  const browse = widgetSession.browsing;
  let footer;
  if (correction) {
    footer = btn('widgetContinue', '下一词 →', 'widget-continue');
  } else if (browse) {
    footer = `<div class="widget-browse-actions">${btn('widgetStudy', '回到学习', 'text-button')}${btn('skip', '下一词 →', 'text-button')}</div>`;
  } else {
    const progress = (index + 1)+' / '+words.length;
    const advanced = widgetSession.revealed
      ? `<div class="widget-ratings">${['忘记', '费劲', '记得', '轻松'].map((label, i) => btn('rate:' + (i + 1), label, 'rating-' + (i + 1))).join('')}</div>`
      : compact ? '' : btn('flip', '详细评分', 'text-button');
    const counter = compact && !widgetSession.revealed
      ? btn('flip',progress,'widget-counter','aria-label="详细评分" aria-description="'+progress+'" title="详细评分"')
      : '<span>'+progress+'</span>';
    footer = `<div class="widget-binary">${btn('widgetKnow:1', icon('close')+'<span>不会</span>', 'widget-no', 'aria-label="不会" title="不会：记录为忘记"')}${btn('widgetKnow:3', icon('check')+'<span>会</span>', 'widget-yes', 'aria-label="会" title="会：记录为记得"')}</div>
      <div class="widget-advanced">${advanced}</div>
      <div class="widget-bottom">${btn('previous', '← 上一个', 'text-button')}${counter}${btn('skip', '下一个 →', 'text-button')}</div>`;
  }
  return `<div class="${viewport}"><div class="widget-shell ${correction ? 'widget-correction' : ''}" tabindex="0" aria-label="单词小窗，左右方向键切换">
    ${widgetHeader()}
    ${widgetSession.menu ? widgetActions(id) : ''}
    <div class="widget-body" ${widgetSession.menu?'inert':''}>${!compact && word.word.length <= 11 ? vignette() : ''}${browse ? '<small class="widget-status">随便看看 · 不计学习记录</small>' : ''}
      <div class="widget-word">${compact ? '' : wornSticker()}<h1 lang="en">${esc(word.word)}</h1>${compact ? '' : btn('speak:' + id, icon('sound'), 'icon-button widget-extra', 'aria-label="朗读单词"')}</div>
      <div class="widget-meaning"><em>${esc(word.pos)}</em> ${esc(word.meaning)}</div>
      ${correction || compact ? '' : `<div class="widget-usage"><strong>${esc(word.phrase)}</strong><span>${esc(word.phraseZh)}</span></div><p class="widget-example">${esc(word.example)}</p><p class="widget-translation">${esc(word.exampleZh)}</p>`}
    </div><footer ${widgetSession.menu?'inert':''}>${footer}</footer></div></div>`;
}

function renderWidget(focusAction = '', refreshPage = false) {
  const previousFocus = document.activeElement?.closest('.widget-viewport, .preview-widget');
  const current = root.querySelector('.floating-layer .widget-viewport');
  if (current && !refreshPage) current.outerHTML = widgetView();
  else render();
  if (focusAction || previousFocus) {
    const target = focusAction && document.querySelector('.widget-shell [data-action="' + focusAction + '"]');
    (target || document.querySelector('.widget-shell'))?.focus({preventScroll:true});
  }
}

function moveWidget(delta) {
  const words = widgetWords();
  const current = widgetSession.correction?.nextId;
  const word = widgetWord(words);
  if (current && words.some(item => item.id === current)) {
    widgetSession.id = current;
  } else if (!widgetSession.correction && word) {
    const index = words.indexOf(word);
    widgetSession.id = words[(index + delta + words.length) % words.length].id;
  }
  widgetSession.correction = null;
  widgetSession.menu = false;
  widgetSession.rotatedAt = Date.now();
  widgetSession.revealed = false;
  renderWidget();
}

async function gradeWidget(rating) {
  if (widgetSession.correction || widgetSession.browsing) return;
  const words = widgetWords();
  const word = widgetWord(words);
  if (!word) return;
  const nextId = words[(words.indexOf(word) + 1) % words.length].id;
  const result = await act({type:'review', id:word.id, rating});
  if (!result) return;
  widgetSession.rotatedAt = Date.now();
  widgetSession.revealed = false;
  if (selected === word.id) { selected = null; revealed = false; }
  if (result.reward) toast('今日学习任务完成 +6 积分');
  if (rating === 1 && result.scheduled) {
    widgetSession.correction = {word, nextId};
    renderWidget('widgetContinue', true);
    return;
  }
  widgetSession.id = nextId;
  renderWidget('', true);
}

function widgetKeyboard(event) {
  if (!isWidget && !document.activeElement?.closest('.widget-viewport,.preview-widget')) return;
  if (event.key === 'Escape' && widgetSession.menu) {
    widgetSession.menu = false;
    renderWidget('widgetMenu');
    return;
  }
  if (widgetSession.menu || widgetSession.hiddenUntil > Date.now()) return;
  if (['ArrowLeft','ArrowRight'].includes(event.code)) {
    event.preventDefault();
    moveWidget(event.code === 'ArrowLeft' ? -1 : 1);
    return;
  }
  if (event.code === 'Space' && !document.activeElement?.closest('button,a,summary,[role="button"]') && document.querySelector('.widget-shell [data-action="flip"]')?.getClientRects().length) {
    event.preventDefault();
    widgetSession.revealed = true;
    renderWidget();
  } else if (widgetSession.revealed && /^[1-4]$/.test(event.key) && document.querySelector('.widget-ratings')?.getClientRects().length) {
    event.preventDefault();
    gradeWidget(Number(event.key));
  }
}

let modalOpener = null;
let composingSearch = false, pendingLibraryRefresh = false;
let fileRequest = 0;
let fileError = '';
function resetDialog() {
  detail = null;
  restoreFile = null;
  fileError = '';
  fileRequest++;
}
function openDialog(value, opener) {
  resetDialog();
  const matching = [...root.querySelectorAll('[data-action="' + CSS.escape(opener) + '"]')];
  modalOpener = {action:opener, index:Math.max(0, matching.indexOf(document.activeElement))};
  detail = value;
  render();
}
function closeDialog() {
  const opener = modalOpener;
  modalOpener = null;
  resetDialog();
  render();
  if(opener?.gameId===state.game?.id&&opener?.gameId){
   if(opener.resumeArcade&&arcade.isPaused())arcade.toggle();
   gameControls.step();
   return;
  }
  const matches = opener ? root.querySelectorAll('[data-action="' + CSS.escape(opener.action) + '"]') : [];
  const trigger = matches[opener?.index];
  (trigger || document.getElementById('search') || document.querySelector('main h1'))?.focus({preventScroll:true});
}
function fileErrorView() {
  return fileError ? '<p class="file-error" role="alert">' + esc(fileError) + '</p>' : '';
}
function modal(){
 if(detail==='leaveGame')return `<div class="modal-shade"><section class="modal leave-game" role="dialog" aria-modal="true" aria-label="结束本局">
  <h2>要结束这一局吗？</h2>
  <p>已提交的答案会保留。想稍后继续，也可以先切到其他页面。</p>
  <div class="finish-actions">${btn('closeModal','继续玩','button primary')+btn('confirmEnd','确认结束','button subtle')}</div>
 </section></div>`;
 if(detail==='import')return `<div class="modal-shade"><section class="modal" role="dialog" aria-modal="true" aria-label="导入词表">${btn('closeModal',icon('close'),'close icon-button','aria-label="关闭"')}<span class="eyebrow">YOUR OWN COLLECTION</span><h2>导入词表</h2><p>支持 UTF-8 CSV 或 JSON，最多 5,000 个词。已有单词自动跳过。</p><p>每个词需有中英例句、搭配与中文释义。模板含一条可以替换的示例。搭配需包含单词原形。例如 art class 会生成 ___ class，artificial light 不含独立的 art。</p>${fileErrorView()}<div class="button-row">${btn('template','下载 CSV 模板','button subtle')}${btn('chooseImport','选择词表文件','button primary')}</div></section></div>`;if(detail==='restore')return `<div class="modal-shade"><section class="modal" role="dialog" aria-modal="true" aria-label="恢复备份">${btn('closeModal',icon('close'),'close icon-button','aria-label="关闭"')}<h2>恢复到备份中的进度？</h2><p>恢复将替换当前词库、进度、收藏与奖励。建议先导出当前备份。</p>${fileErrorView()}<div class="button-row">${btn('export','先导出当前备份','button subtle')}${btn('chooseRestore','选择备份','button primary')}</div>${restoreFile?`<p>已验证：${esc(restoreFile.name)}</p>${btn('confirmRestore','确认替换当前进度','button danger')}`:''}</section></div>`;const w=wordsFor(state).find(w=>w.id===detail);if(!w)return '';return `<div class="modal-shade"><section class="modal" role="dialog" aria-modal="true" aria-label="单词详情">${btn('closeModal',icon('close'),'close icon-button','aria-label="关闭"')}<span class="eyebrow">${esc(w.topic)}</span><div class="word-title"><h2>${esc(w.word)}</h2>${btn(`speak:${w.id}`,icon('sound'),'icon-button','aria-label="朗读单词"')}</div>${wordBack(w)}${btn(`favorite:${w.id}`,`${icon('star')} ${state.favorites.includes(w.id)?'取消收藏':'收藏这个词'}`,'button subtle')}</section></div>`;}
function render(){if(!state)return;
 if (composingSearch && route === 'library' && document.activeElement?.id === 'search' && !detail) {
   pendingLibraryRefresh = true;
   return;
 }
 const previousModalControl = root.querySelector('.modal')?.contains(document.activeElement)
   ? document.activeElement?.dataset.action : null;
 const queueExpanded=root.querySelector('.queue-panel')?.open;
 const oldQueue=root.querySelector('.queue-list');
 const queueTop=oldQueue?.scrollTop||0;
 const queueFocus=oldQueue?.contains(document.activeElement)?document.activeElement.dataset.action:null;
 const taskExpanded=root.querySelector('.daily-task-strip')?.open;
 document.body.classList.toggle('reduce-motion',state.settings.reduceMotion);document.body.dataset.theme=state.settings.theme;const palette=THEMES.find(t=>t.id===state.settings.theme)||THEMES[0];document.body.style.setProperty('--green',palette.color);document.body.style.setProperty('--soft',palette.soft);document.body.classList.toggle('widget-mode',isWidget);const focus=document.activeElement?.id;const val=focus==='spelling'?document.activeElement.value:null;const start=focus==='search'?document.activeElement.selectionStart:null;if(isWidget)root.innerHTML=widgetView();else root.innerHTML=`<div class="app-frame ${desktop?'desktop':'browser'}">${nav()}<main data-page="${route}">${({today,review:reviewView,games,library,rewards,settings,widgetPreview:previewView}[route]||today)()}</main></div>${overlayVisible()&&!detail?previewFrame():''}${detail?modal():''}`;if(detail){
   const oldControl = previousModalControl && root.querySelector('.modal [data-action="' + CSS.escape(previousModalControl) + '"]');
   (oldControl || root.querySelector('.modal button'))?.focus({preventScroll:true});
 }if(focus&&!detail){const e=document.getElementById(focus);if(e){e.focus();if(val!==null)e.value=val;if(start!==null)e.setSelectionRange(start,start);}}const newQueue=root.querySelector('.queue-list');
 if(newQueue&&oldQueue?.dataset.deck===newQueue.dataset.deck){
  if(queueExpanded)newQueue.closest('details').open=true;
  if(queueFocus)newQueue.querySelector(`[data-action="${CSS.escape(queueFocus)}"]`)?.focus({preventScroll:true});
  newQueue.scrollTop=queueTop;
 }
 if(newQueue&&!oldQueue){
  const active=newQueue.querySelector('.current');
  if(active)newQueue.scrollTop=Math.max(0,active.getBoundingClientRect().bottom-newQueue.getBoundingClientRect().bottom);
 }
 if(taskExpanded&&root.querySelector('.daily-task-strip'))root.querySelector('.daily-task-strip').open=true;
 arcade.refresh();gameControls.refresh(state.game);placement.mount();}
function download(name,text,type='application/json'){const url=URL.createObjectURL(new Blob([text],{type}));const a=document.createElement('a');a.href=url;a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);}
function parseCSV(text){const rows=[];let row=[],field='',quoted=false;for(let i=0;i<text.length;i++){const c=text[i];if(c==='"'){if(quoted&&text[i+1]==='"'){field+='"';i++;}else quoted=!quoted;}else if(c===','&&!quoted){row.push(field);field='';}else if((c==='\n'||c==='\r')&&!quoted){if(c==='\r'&&text[i+1]==='\n')i++;row.push(field);if(row.some(Boolean))rows.push(row);row=[];field='';}else field+=c;}if(quoted)throw Error('CSV 中存在未闭合的引号');row.push(field);if(row.some(Boolean))rows.push(row);const headers=rows.shift()?.map(h=>h.replace(/^\uFEFF/,'').trim());if(!headers)throw Error('词表为空');return rows.map(r=>Object.fromEntries(headers.map((h,i)=>[h,r[i]||''])));}
function pickFile(kind) {
  const request = ++fileRequest;
  fileError = '';
  if (kind === 'restore') restoreFile = null;
  render();
  const input = document.createElement('input');
  input.type = 'file';
  input.accept = kind === 'restore' ? '.json' : '.json,.csv';
  input.onchange = async () => {
    const file = input.files[0];
    if (!file || request !== fileRequest) return;
    try {
      if (kind === 'import' && file.size > 20_000_000) throw Error('词表文件不能超过 20 MB');
      const content = (await file.text()).replace(/^\uFEFF/, '');
      if (request !== fileRequest) return;
      if (kind === 'restore') {
        const candidate = validateState(JSON.parse(content));
        restoreFile = {name:file.name, state:candidate};
        render();
        document.querySelector('[data-action="confirmRestore"]')?.focus();
      } else {
        const data = file.name.toLowerCase().endsWith('.csv') ? parseCSV(content) : JSON.parse(content);
        const result = await act({type:'import', words:Array.isArray(data) ? data : data?.words});
        if (result && request === fileRequest) {
          wordLibrary.recordBatch(result);
          route = 'library';
          closeDialog();
          toast('已导入 ' + result.imported + ' 个新词，跳过重复 ' + result.skipped + ' 条');
        }
      }
    } catch (error) {
      if (request !== fileRequest) return;
      fileError = error instanceof SyntaxError ? 'JSON 格式有误。' + error.message : error.message;
      render();
    }
  };
  input.click();
}
async function handle(action, fromWidget = isWidget || route==='widgetPreview'){
 if(busy)return;
 const [name,...args]=action.split(':'),id=args.join(':');
 if(name==='nav'){
  if(route==='widgetPreview')clearPreviewUrl();
  if(route==='games'&&id!=='games')arcade.suspend();if(route==='review'||route==='widgetPreview'){selected=null;revealed=false;}route=id;resetDialog();modalOpener=null;waitingForReview=false;
  if(route==='today')inspectRevealed=false;
  if(route==='settings'&&desktop)displayList=await desktop.displays();
  render();window.scrollTo(0,0);root.querySelector('main h1')?.focus({preventScroll:true});return;}
 if(name==='speak' && fromWidget && widgetSession.menu){
   widgetSession.menu=false;
   renderWidget('widgetMenu');
 }
 if(name==='speak'){const ex=id.endsWith(':example'),wid=ex?id.slice(0,-8):id;const w=wordsFor(state).find(w=>w.id===wid);if(w)speak(ex?w.example:w.word);return;}
 if(name==='flip'){
   if(fromWidget){widgetSession.revealed=true;renderWidget();}
   else {revealed=true;render();}
   return;
 }
 if(name==='widgetStyle' && Object.hasOwn(widgetStyles,id)){
   widgetStyle=id;
   try { localStorage.setItem(widgetStyleKey,widgetStyle); } catch {}
   widgetSession.menu=false;
   widgetSession.rotatedAt=Date.now();
   renderWidget('widgetMenu');
   return;
 }
 if(name==='widgetPortrait' && overlayVisible()){
   const {widgetWidth,widgetHeight}=widgetStyle==='night' ? initialState().settings : {widgetWidth:330,widgetHeight:432};
   widgetSession.menu=false;
   widgetSession.rotatedAt=Date.now();
   renderWidget('widgetMenu');
   await placement.resizeInPlace(widgetWidth,widgetHeight);
   return;
 }
 if(name==='widgetSize'){
   await act({type:'settings',patch:{widgetWidth:Number(args[0]),widgetHeight:Number(args[1])}});
   render();return;
 }
 if(name==='centerWidget'){
   await act({type:'settings',patch:{previewX:.5,previewY:.5}});
   render();return;
 }
 if(name==='widget'){
   if(desktop)await desktop.window('toggle');
   else setFloating(!floating);
   return;
 }
 if(name==='previewWidget'){
   window.scrollTo(0,0);
   widgetSession.rotatedAt=Date.now();
   route='widgetPreview';
   selected=null;
   widgetSession.revealed=false;
   widgetSession.menu=false;
   render();return;
 }
 if(name==='floatWidget'||name==='closeFloat'){
   setFloating(name==='floatWidget');return;
 }
 if(name==='widgetKnow'){await gradeWidget(Number(id));return;}
 if(name==='rate'&&fromWidget){if(widgetSession.revealed)await gradeWidget(Number(id));return;}
 if(name==='rate'||name==='gradePreview'){
  const preview=name==='gradePreview';
  if(preview?(route!=='today'||!inspectRevealed):(route!=='review'||!revealed))return;
  const w=preview?queue(state).find(word=>word.id===inspectId):currentWord();
  if(!w)return;
  const r=await act({type:'review',id:w.id,rating:Number(id)});
  if(r){
   inspectId=null;inspectRevealed=false;revealed=false;selected=null;
   window.scrollTo(0,0);
   if(r.reward)toast('今日学习任务完成 +6 积分');
   else if(!r.scheduled)toast('练习完成，下次复习时间不变');
   else if(Number(id)===1)toast(`已记录「忘记了」，${dueLabel(Date.parse(state.cards[w.id].due))}再复习 ${w.word}。`);
  }
  render();return;
 }
 if(name==='favorite'){
  const keepFocus=!detail&&document.activeElement?.dataset.action===action;
  await act({type:'favorite',id});render();
  if(keepFocus)root.querySelector(`[data-action="${CSS.escape(action)}"]`)?.focus({preventScroll:true});
  return;
 }
 if(name==='inspect'){selectInspector(id,false,'inspect');return;}
 if(name==='step'||name==='queuePage'){
  const words=queue(state);
  const index=name==='step'?words.findIndex(w=>w.id===inspectId)+Number(id):Number(id);
  if(words[index])selectInspector(words[index].id,false,name);
  return;
 }
 if(name==='inspectMeaning'){selectInspector(inspectId,!inspectRevealed);return;}
 if(name==='studyWord'||name==='resumeReview'){
  selected=name==='studyWord'?id:null;revealed=false;waitingForReview=false;route='review';
  render();window.scrollTo(0,0);root.querySelector('main h1')?.focus({preventScroll:true});return;
 }
 if(name==='allowTaskWords'){
   const result=await act({type:'allowTaskWords',showAll:id==='all'});
   if(result){selected=result.ids[0];revealed=false;detail=null;route='review';}
   render();return;
 }
 if(name==='switchToBuiltIn'){
  if(await act({type:'settings',patch:{deck:'all'}})){waitingForReview=false;inspectId=null;render();}
  return;
 }
 if(name==='detail'){openDialog(id,action);return;}
 if(name==='closeModal'){closeDialog();return;}
 if(name==='confirmEnd'&&detail==='leaveGame'){
  const gameId=modalOpener?.gameId;
  resetDialog();modalOpener=null;
  if(gameId&&state.game?.id===gameId&&!state.game.completed)await act({type:'endGame',gameId});
  renderGameStep();return;
 }
 if(name==='favorites'){wordLibrary.toggleFavorites();render();document.querySelector('[data-action="favorites"]')?.focus({preventScroll:true});return;}
 if(name==='clearLibraryFilters'){wordLibrary.clearFilters();render();document.getElementById('search')?.focus();return;}
 if(name==='showImportBatch'||name==='closeImportBatch'){wordLibrary.showBatch(name==='showImportBatch');render();document.getElementById('search')?.focus();return;}
 if(name==='libraryPage'){
   wordLibrary.movePage(Number(id));
   updateLibraryResults();
   const firstWord=document.querySelector('.word-row');
   firstWord?.focus({preventScroll:true});firstWord?.scrollIntoView({block:'nearest'});
   return;
 }
 if(name==='motion'){
  await act({type:'settings',patch:{reduceMotion:!state.settings.reduceMotion}});render();
  root.querySelector('.arcade-stage')?.focus({preventScroll:true});
  return;
 }
 if(['arcadeFire','arcadeLeft','arcadeRight','arcadePause'].includes(name)){
  if(name==='arcadeFire')await arcade.fire();
  else if(name==='arcadePause'){
   arcade.toggle();
   root.querySelector('.arcade-stage:not(.arcade-paused)')?.focus({preventScroll:true});
  }else arcade.move(name==='arcadeLeft'?-1:1);
  return;
 }
 if(['memoryFlip','memoryContinue','memoryNext'].includes(name)){
  const g=state.game;
  const auto=id==='auto',restore=!auto||!!document.activeElement.closest('.memory-play');
  if(g&&await act({type:name,gameId:g.id,level:g.level,moves:g.moves,card:Number(id)}))renderGameStep({auto,restore});
  return;
 }
 if(name==='start'){if(await act({type:'startGame',mode:id}))renderGameStep();return;}
 if(name==='retryMistakes'){if(await act({type:name,gameId:state.game?.id}))renderGameStep();return;}
 if(name==='check'||name==='skipCheck'){
   const g=state.game;
   if(g&&await act({type:'checkMeaning',gameId:g.id,index:g.index,answer:id,skip:name==='skipCheck'}))renderGameStep();
   return;
 }
 if(name==='answer'||name==='submitAnswer'){
  const g=state.game;
  if(!g||g.completed||g.feedback)return;
  const input=document.querySelector('#spelling');
  const answer=name==='answer'?id:input?.value;
  if(name==='submitAnswer'&&!/[a-z]/i.test((answer||'').normalize('NFKC'))){
   toast('请先输入英文字母');input?.focus();return;
  }
  if(await act({type:'answer',gameId:g.id,index:g.index,answer}))renderGameStep();
  return;
 }
 if(['nextQuestion','revive','endGame'].includes(name)){
  const g=state.game;
  if(!g)return;
  const inProgress=g.mode==='memory'?g.moves||g.open.length:g.lives&&(g.index||g.feedback||root.querySelector('#spelling')?.value);
  if(name==='endGame'&&!g.completed&&!g.settled&&inProgress){
   const resumeArcade=!!root.querySelector('.arcade-stage')&&!arcade.isPaused();
   arcade.suspend();
   openDialog('leaveGame',name);
   Object.assign(modalOpener,{gameId:g.id,resumeArcade});
   return;
  }
  if(await act({type:name,gameId:g.id,index:g.index}))renderGameStep();
  return;
 }
 if(name==='buyTicket'||name==='buyForest'){const r=await act({type:'buy',item:name==='buyTicket'?'ticket':'forest'});if(r)toast(name==='buyTicket'?'已兑换 1 张复活券':'青绿配色已解锁');render();return;}
 if(name==='wallpaper'){if(!state.unlocks.includes('wallpaper-'+id)){toast('请先解锁壁纸');return;}const blob=await wallpaperPng(id);download('Wordnook-'+id+'-3840x2160.png',blob,'image/png');return;}
 if(name==='testVoice'){speak('Regular practice helps you remember new words.');return;}
 if(name==='refreshVoices'){render();toast('已刷新声音列表');return;}
 if(name==='purchase'){const r=await act({type:'buy',item:id});if(r)toast('已解锁，可在奖励页启用');render();return;}
 if(name==='theme'||name==='sticker'){await act({type:'settings',patch:{[name==='theme'?'theme':'sticker']:id}});render();return;}
 if(name==='forest'){await act({type:'settings',patch:{theme:state.settings.theme==='forest'?'paper':'forest'}});render();return;}
 if(name==='corner'){
   const position=desktop?{widgetX:null,widgetY:null}:cornerPosition(id);
   await act({type:'settings',patch:{corner:id,...position}});
   if (route==='widgetPreview') {
     root.querySelector('.desktop-stage').dataset.corner=state.settings.corner;
     placement.mount();
   } else render();
   return;
 }
 if(name==='openMain'){window.scrollTo(0,0);if(desktop)await desktop.window('main');else {if(route==='widgetPreview')clearPreviewUrl();route='today';selected=null;revealed=false;render();}return;}
 if(name==='widgetMenu'){widgetSession.menu=!widgetSession.menu;widgetSession.rotatedAt=Date.now();renderWidget(widgetSession.menu?'pause':'widgetMenu');return;}
 if(name==='widgetBrowse'||name==='widgetStudy'){widgetSession.browsing=name==='widgetBrowse';widgetSession.id=null;widgetSession.correction=null;widgetSession.menu=false;widgetSession.rotatedAt=Date.now();widgetSession.revealed=false;renderWidget();return;}
 if(name==='snooze'){widgetSession.menu=false;if(desktop)await desktop.window('snooze');else widgetSession.hiddenUntil=Date.now()+15*60_000;widgetSession.rotatedAt=Date.now();renderWidget();return;}
 if(name==='widgetWake'){widgetSession.hiddenUntil=0;widgetSession.rotatedAt=Date.now();renderWidget();return;}
 if(name==='pause'){paused=!paused;widgetSession.menu=false;widgetSession.rotatedAt=Date.now();renderWidget('widgetMenu');return;}
 if(name==='skip'||name==='previous'||name==='widgetContinue'){moveWidget(name==='previous'?-1:1);return;}
 if(name==='import'||name==='restore'){openDialog(name,action);return;}
 if(name==='chooseImport'||name==='chooseRestore'){pickFile(name==='chooseImport'?'import':'restore');return;}
 if(name==='confirmRestore'){if(restoreFile&&await act({type:'restore',state:restoreFile.state})){wordLibrary.reset();selected=null;revealed=false;closeDialog();toast('已恢复备份');}return;}
 if(name==='export'){if(desktop){if(await desktop.exportBackup())toast('备份已导出');}else download(`wordnook-backup-${dayKey()}.json`,JSON.stringify(state,null,2));return;}
 if(name==='template'){const w={word:'noteworthy',pos:'adj.',meaning:'值得注意的',phrase:'a noteworthy change',phraseZh:'值得注意的变化',example:'We noticed a noteworthy change in the results.',exampleZh:'我们注意到结果出现了值得关注的变化。',topic:'学术'},keys=['word','pos','meaning','phrase','phraseZh','example','exampleZh','topic'];download('wordnook-import-template.csv','\uFEFF'+keys.join(',')+'\n'+keys.map(k=>'"'+String(w[k]).replaceAll('"','""')+'"').join(','),'text/csv;charset=utf-8');}
}
function dismissOutsideStudyPanels(e){
 for(const panel of root.querySelectorAll('.study-panel[open]')){
  if(!panel.contains(e.target))closeStudyPanel(panel);
 }
}
document.addEventListener('click',dismissOutsideStudyPanels,true);
document.addEventListener('focusin',dismissOutsideStudyPanels);
root.addEventListener('toggle',e=>{
 if(!e.target.matches('.queue-panel[open]'))return;
 const list=e.target.querySelector('.queue-list');
 const item=list.querySelector('.current');
 if(!item)return;
 const bounds=list.getBoundingClientRect(),row=item.getBoundingClientRect();
 if(row.top<bounds.top||row.bottom>bounds.bottom)list.scrollTop+=row.top-bounds.top;
},true);
root.addEventListener('click',e=>{const target=e.target.closest('[data-action]');if(target&&!target.disabled){e.preventDefault();handle(target.dataset.action, Boolean(target.closest('.widget-shell'))).catch(err=>toast(err.message));}});
root.addEventListener('submit',e=>{e.preventDefault();if(e.target.id==='answer-form')handle('submitAnswer');});
root.addEventListener('compositionstart', e => { if(e.target.id==='search') composingSearch = true; });
root.addEventListener('compositionend', e => {
  if(e.target.id!=='search') return;
  composingSearch = false;
  wordLibrary.search(e.target.value);
  updateLibraryResults();
  if (pendingLibraryRefresh) {
    pendingLibraryRefresh = false;
    setTimeout(() => { if (route === 'library') render(); }, 0);
  }
});
root.addEventListener('input',e=>{
  if(e.target.id==='search'&&!e.isComposing&&!composingSearch){
    wordLibrary.search(e.target.value);
    updateLibraryResults();
  }
});
root.addEventListener('change',async e=>{
 if(e.target.id==='show-widget'&&!desktop){setFloating(e.target.checked);return;}
 if(e.target.id==='topic'){wordLibrary.setTopic(e.target.value);updateLibraryResults();return;}if(e.target.id==='deck'){wordLibrary.switchDeck();inspectId=null;inspectRevealed=false;}if(e.target.id==='accent'){await act({type:'settings',patch:{accent:e.target.value,voice:''}});render();return;}const map={voice:['voice',e.target.value],deck:['deck',e.target.value],display:['display',e.target.value],opacity:['opacity',Number(e.target.value)],rotate:['rotateSeconds',Number(e.target.value)],startup:['launchAtLogin',e.target.checked],'show-widget':['widget',e.target.checked],'new-limit':['newLimit',Number(e.target.value)]};if(map[e.target.id]){const [key,value]=map[e.target.id];await act({type:'settings',patch:key==='display'?{display:value,widgetX:null,widgetY:null}:{[key]:value}});render();}});
document.addEventListener('keydown',e=>{
 const panel=root.querySelector('.study-panel[open]');
 if(e.key==='Escape'&&panel&&!detail){
  e.preventDefault();closeStudyPanel(panel,true);return;
 }
 if(e.key==='Escape'&&detail){e.preventDefault();closeDialog();return;}
 if(detail&&e.key==='Tab'){const els=[...document.querySelectorAll('.modal button,.modal input')].filter(x=>!x.disabled),first=els[0],last=els.at(-1);if(e.shiftKey&&document.activeElement===first){e.preventDefault();last?.focus();}else if(!e.shiftKey&&document.activeElement===last){e.preventDefault();first?.focus();}return;}
 if(e.target.id==='spelling'&&e.key==='Enter'&&e.repeat){e.preventDefault();return;}
 if(detail||/INPUT|SELECT|TEXTAREA/.test(document.activeElement?.tagName)||e.metaKey||e.ctrlKey||e.altKey)return;
 if(isWidget||route==='widgetPreview'||e.target.closest('.widget-shell')){widgetKeyboard(e);return;}
 if(route==='review'&&e.key==='Escape'){e.preventDefault();handle('nav:today');return;}
 if(route==='today'&&panel?.matches('.queue-panel')&&['ArrowUp','ArrowDown'].includes(e.key)){
  if(!document.activeElement?.matches('.queue-item')){
   e.preventDefault();panel.querySelector('.queue-item.current')?.focus();return;
  }
  e.preventDefault();
  const words=queue(state);
  const index=words.findIndex(w=>'inspect:'+w.id===document.activeElement.dataset.action);
  const next=words[index+(e.key==='ArrowDown'?1:-1)];
  if(next)selectInspector(next.id,false,'keyboard');
  root.querySelector('.queue-item.current')?.focus({preventScroll:true});
  return;
 }
 if(route==='today'&&!panel&&inspectId){
  if(e.key==='ArrowLeft'||e.key==='ArrowRight'){
   e.preventDefault();handle(e.key==='ArrowLeft'?'step:-1':'step:1');return;
  }
  if(e.code==='Space'&&!e.target.closest('button,a,summary,[role="button"]')){
   e.preventDefault();if(!e.repeat)handle('inspectMeaning');return;
  }
  if(inspectRevealed&&!e.repeat&&/^[1-4]$/.test(e.key))handle('gradePreview:'+e.key);
 }
 if(route==='review'){if(e.code==='Space'&&document.activeElement?.closest('button,a,summary,[role="button"]'))return;if(e.code==='Space'&&!revealed){e.preventDefault();handle('flip');}else if(revealed&&!e.repeat&&/^[1-4]$/.test(e.key))handle(`rate:${e.key}`);}
 else if(route==='games')gameControls.keydown(e);
});
function receiveState(s){
 if(s.revision<state.revision)return;
 if(inspectId&&s.cards[inspectId]?.last_review!==state.cards[inspectId]?.last_review){
  inspectId=null;inspectRevealed=false;
 }
 if(selected&&s.cards[selected]?.last_review!==state.cards[selected]?.last_review){
  revealed=false;selected=null;
 }
 state=s;render();
}
const arcade=createArcade({
 getState:()=>state,getRoute:()=>route,toast,getUntimed:()=>gameControls.getUntimed(),
 answer:async(answer,timeout,g)=>{
  if(await act({type:'answer',gameId:g.id,index:g.index,answer,timeout}))renderGameStep();
 }
});
const gameControls=createGameControls({
 root,arcade,handle,busy:()=>busy,current:()=>route==='games'&&!detail?state?.game:null
});
try{
  let pendingState=null;
  const onChange=incoming=>{
    if(state) receiveState(incoming);
    else if(!pendingState||incoming.revision>=pendingState.revision) pendingState=incoming;
  };
  if(desktop) desktop.onState(onChange);
  else addEventListener('storage',event=>{
    if(event.key==='wordnook-v1'&&event.newValue){
      try{onChange(JSON.parse(event.newValue));}
      catch{toast('无法同步窗口，请重新打开');}
    }
  });
  const loaded=desktop?await desktop.getState():await readLocal();
  state=pendingState&&pendingState.revision>loaded.revision?pendingState:loaded;
  render();
}catch(e){showStartupRecovery(root,e,desktop,download);}
setInterval(() => {
  if (!state) return;
  if (!isWidget && !detail && !placement.dragging && ['today','review'].includes(route)) refreshStudyClock();
  if ((!isWidget && route !== 'widgetPreview' && !floating) || detail || placement.dragging) return;
  const now = Date.now();
  if (widgetSession.hiddenUntil && now >= widgetSession.hiddenUntil) {
    widgetSession.hiddenUntil = 0;
    widgetSession.rotatedAt = now;
    renderWidget();
  }
  const shell = root.querySelector('.widget-shell');
  if (paused || widgetSession.menu || widgetSession.correction || widgetSession.hiddenUntil || widgetSession.revealed || shell?.matches(':hover')) {
    widgetSession.rotatedAt = now;
  } else if (now - widgetSession.rotatedAt >= state.settings.rotateSeconds * 1000) {
    moveWidget(1);
  }
},1000);
root.addEventListener('pointerout', event => {
  const shell = event.target.closest('.widget-shell');
  if (shell && !shell.contains(event.relatedTarget)) widgetSession.rotatedAt = Date.now();
});

if('speechSynthesis' in window)speechSynthesis.addEventListener('voiceschanged',()=>{if(state&&route==='settings')render();});
