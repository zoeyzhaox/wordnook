import {app,BrowserWindow,ipcMain,screen,Tray,Menu,nativeImage,globalShortcut,dialog,nativeTheme} from 'electron';
import path from 'node:path';
import fs from 'node:fs';
import {fileURLToPath} from 'node:url';
import {openLearningStore} from './recovery.js';
import {resolveWidgetPlacement,syncWidgetSettings,trackWidgetBounds} from './widget-settings.js';
const here=path.dirname(fileURLToPath(import.meta.url));
let main,widget,tray,store,quitting=false,snoozeTimer,widgetPlacement;
const dev=process.env.WORDNOOK_DEV==='1';
if(process.env.WORDNOOK_DATA_DIR) app.setPath('userData',process.env.WORDNOOK_DATA_DIR);
const locked=app.requestSingleInstanceLock();
if(!locked) app.quit();
else {
 app.on('second-instance',()=>showMain());
 app.whenReady().then(async()=>{
  const loginEnabled=app.isPackaged&&['darwin','win32'].includes(process.platform)&&app.getLoginItemSettings().openAtLogin;
  store=await openLearningStore(path.join(app.getPath('userData'),'learning.json'),dialog,loginEnabled);
  if(!store){app.quit();return;}
  nativeTheme.themeSource='system';
  createWindows();createTray();bindIPC();applySettings();
  if(store.recovered) dialog.showMessageBox(main,{type:'warning',message:'已从自动备份恢复学习记录',detail:'损坏的原文件已保留。最近一次操作可能未恢复。'});
  const login=app.isPackaged&&app.getLoginItemSettings().wasOpenedAtLogin;
  if(!login) showMain();
  globalShortcut.register('CommandOrControl+Shift+W',()=>toggleWidget());
 }).catch(err=>{dialog.showErrorBox('拾词启动失败',err.message);app.quit();});
}
function createWindows(){
 const prefs={preload:path.join(here,'preload.cjs'),contextIsolation:true,nodeIntegration:false,sandbox:true};
 main=new BrowserWindow({width:1180,height:800,minWidth:900,minHeight:680,show:false,title:'拾词 · Wordnook',backgroundColor:'#ffffff',titleBarStyle:'hiddenInset',webPreferences:prefs});
 const {bounds}=resolveWidgetPlacement(store.get().settings,screen);
 widget=new BrowserWindow({...bounds,minWidth:200,minHeight:112,show:false,frame:false,transparent:false,resizable:true,maximizable:false,skipTaskbar:true,alwaysOnTop:true,backgroundColor:'#ffffff',webPreferences:prefs});
 widget.setAlwaysOnTop(true,'floating');widget.setVisibleOnAllWorkspaces(true,{visibleOnFullScreen:true,skipTransformProcessType:true});
 for(const [win,mode] of [[main,'main'],[widget,'widget']]){
  win.webContents.setWindowOpenHandler(()=>({action:'deny'}));
  win.webContents.on('will-navigate',e=>e.preventDefault());
  win.on('close',e=>{if(!quitting){e.preventDefault();win.hide();}});
  if(dev) win.loadURL(`http://127.0.0.1:5173/?mode=${mode}`);else win.loadFile(path.join(here,'../dist/index.html'),{query:{mode}});
 }
 nativeTheme.on('updated',()=>widget.setBackgroundColor(nativeTheme.shouldUseDarkColors?'#202124':'#ffffff'));
 widget.setBackgroundColor(nativeTheme.shouldUseDarkColors?'#202124':'#ffffff');
 widgetPlacement=trackWidgetBounds(widget,screen,()=>store.get().settings,patch=>{
   store.act({type:'settings',patch});
   if(!quitting) broadcast();
 });
 widget.on('ready-to-show',()=>{if(store.get().settings.widget)widget.showInactive();});
}
function showMain(){if(main){main.show();main.focus();}}
function applySettings(previous) {
 const current = store.get().settings;
 syncWidgetSettings(widget,previous,current,widgetPlacement.position,Boolean(snoozeTimer));
 if (app.isPackaged && ['darwin','win32'].includes(process.platform) && (!previous || previous.launchAtLogin !== current.launchAtLogin)) {
   app.setLoginItemSettings({openAtLogin:current.launchAtLogin,openAsHidden:true});
 }
}
function broadcast(){const s=store.get();for(const win of [main,widget])if(win&&!win.isDestroyed())win.webContents.send('state:changed',s);}
function toggleWidget(){clearTimeout(snoozeTimer);snoozeTimer=null;store.act({type:'settings',patch:{widget:!widget.isVisible()}});if(store.get().settings.widget)widget.showInactive();else widget.hide();broadcast();}
function createTray(){
 const icon=nativeImage.createFromPath(path.join(here,'../resources/trayTemplate.png'));
 icon.setTemplateImage(true);tray=new Tray(icon);tray.setTitle(process.platform==='darwin'?'拾词':'');tray.setToolTip('拾词 Wordnook');
 tray.setContextMenu(Menu.buildFromTemplate([{label:'打开拾词',click:showMain},{label:'显示 / 隐藏悬浮窗  ⇧⌘W',click:toggleWidget},{type:'separator'},{label:'退出拾词',click:()=>app.quit()}]));tray.on('click',showMain);
 Menu.setApplicationMenu(Menu.buildFromTemplate([{label:'拾词',submenu:[{label:'打开拾词',click:showMain},{role:'about'},{type:'separator'},{role:'quit'}]},{role:'editMenu'},{role:'windowMenu'}]));
}
function bindIPC(){
 const allow=e=>{if(![main?.webContents,widget?.webContents].includes(e.sender)||e.senderFrame!==e.sender.mainFrame)throw Error('无效窗口');};
 ipcMain.handle('state:get',e=>{allow(e);return store.get();});
 ipcMain.handle('state:act',(e,action)=>{
   allow(e);
   if(action.type!=='restore'&&JSON.stringify(action).length>20_000_000)throw Error('文件过大');
   if(action.type==='settings'&&action.patch?.launchAtLogin&&!app.isPackaged)throw Error('请先安装打包版，再启用开机启动');
   const apply=action.type==='settings'||action.type==='restore';
   // Settle any native drag before applying a new size, corner or backup.
   if(apply)widgetPlacement.flush();
   const previous=store.get().settings;
   const result=store.act(action);
   if(apply)applySettings(previous);
   broadcast();
   return result;
 });
 ipcMain.handle('window:command',(e,command)=>{allow(e);if(command==='main')showMain();else if(command==='toggle')toggleWidget();else if(command==='snooze'){widget.hide();clearTimeout(snoozeTimer);snoozeTimer=setTimeout(()=>{snoozeTimer=null;if(store.get().settings.widget)widget.showInactive();},15*60*1000);}else throw Error('无效窗口操作');});
 ipcMain.handle('displays:get',e=>{allow(e);return screen.getAllDisplays().map((d,i)=>({id:String(d.id),label:d.label||`显示器 ${i+1}`}));});
 ipcMain.handle('backup:export',async e=>{allow(e);const {filePath,canceled}=await dialog.showSaveDialog(main,{defaultPath:`wordnook-backup-${new Date().toISOString().slice(0,10)}.json`,filters:[{name:'JSON',extensions:['json']}]});if(canceled)return false;widgetPlacement.flush();fs.writeFileSync(filePath,JSON.stringify(store.get(),null,2),{mode:0o600});return true;});
}
app.on('activate',showMain);app.on('window-all-closed',()=>{});app.on('before-quit',()=>{quitting=true;clearTimeout(snoozeTimer);widgetPlacement?.flush();});app.on('will-quit',()=>globalShortcut.unregisterAll());
