const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const vm=require('node:vm');
const code=fs.readFileSync(path.resolve(__dirname,'../extension/worker.js'),'utf8');
const store={}, downloads={}, alarms={'local-tab-backup-daily':true,'local-tab-backup-test':true};
const event=()=>({listeners:[],addListener(f){this.listeners.push(f)},emit(...args){for(const f of this.listeners) f(...args)}});
let now=Date.now(), idle='active', id=0, created=0;
const day=86400000;
class Clock extends Date{constructor(...a){super(...(a.length?a:[now]))} static now(){return now}}
let tabs=[{url:'https://example.com/a'},{url:'https://example.com/b'},{url:'chrome-extension://local/panel.html'},{incognito:true,url:'https://private.test'}];
let windowsList=[];
let tabsById={};
function startup() {
 const chrome={
  runtime:{id:'local',getURL:()=> 'chrome-extension://local/',onMessage:event(),onInstalled:event(),onStartup:event()},
  alarms:{clear:async n=>delete alarms[n],create:async()=>{created++; throw Error('Should not schedule an alarm')},onAlarm:event()},
  idle:{queryState:async()=>idle,setDetectionInterval:()=>{},onStateChanged:event()},
  storage:{local:{set:async data=>Object.assign(store,structuredClone(data)),get:async keys=>Object.fromEntries([keys].flat().map(k=>[k,structuredClone(store[k])]))}},
  tabs:{query:async()=>tabs,get:async tid=>{if(!tabsById[tid]) throw Error('No tab'); return tabsById[tid]},onCreated:event(),onUpdated:event(),onActivated:event(),onReplaced:event(),onRemoved:event()},
  windows:{getAll:async()=>windowsList,onFocusChanged:event()},
  downloads:{download:async opt=>{const next=++id;downloads[next]={id:next,filename:opt.filename,state:'complete',url:opt.url};return next},search:async(q={})=>q.id!==undefined?(downloads[q.id]?[downloads[q.id]]:[]):Object.values(downloads),onChanged:event()}
 };
 vm.runInNewContext(code,{chrome,console,Date:Clock,encodeURIComponent,setTimeout,clearTimeout});
 const call=type=>new Promise(r=>chrome.runtime.onMessage.listeners[0]({type},{id:'local'},r));
 return {chrome,call};
}
(async()=>{
 let {chrome,call}=startup();
 await call('refresh');
 assert.equal(store.nextDailyAt,now+day);
 assert.deepEqual(alarms,{});
 assert.equal(created,0);
 await call('manual');
 assert.equal(store.run_manual.state,'complete');
 assert.equal(store.run_manual.urlCount,2);
 assert.equal(id,1);
 await call('test');
 now+=7*60000;
 idle='locked';
 chrome.tabs.onActivated.emit({tabId:1});
 await call('refresh');
 assert.equal(id,1);
 assert.equal(store.run_test.state,'waiting');
 assert.equal(store.activityStatus.allowed,false);
 idle='idle';
 chrome.idle.onStateChanged.emit('idle');
 await call('refresh');
 assert.equal(id,1);
 idle='active';
 chrome.idle.onStateChanged.emit('active');
 await call('refresh');
 assert.equal(id,2);
 assert.equal(store.run_test.state,'complete');
 assert.equal(store.run_test.activity,'device active');
 // Advance beyond due, then restart the worker while locked.
 now=store.nextDailyAt+500;
 idle='locked';
 ({chrome,call}=startup());
 await call('refresh');
 assert.equal(id,2);
 chrome.windows.onFocusChanged.emit(1);
 await call('refresh');
 assert.equal(id,2);
 // Fallback on unavailable idle state and tab activation.
 idle=undefined;
 chrome.tabs.onActivated.emit({tabId:1});
 await call('refresh');
 assert.equal(id,3);
 assert.equal(store.run_daily.state,'complete');
 assert.equal(store.run_daily.activity,'tab activated');
 assert.equal(store.nextDailyAt,now+day);
 assert.equal(store.activityStatus.idleState,'unavailable');
 chrome.tabs.onActivated.emit({tabId:2});
 chrome.windows.onFocusChanged.emit(1);
 await call('refresh');
 assert.equal(id,3);
 assert.equal(created,0);
 // Download error should leave daily overdue; retry only after activity.
 now=store.nextDailyAt+1;
 const real=chrome.downloads.download;
 chrome.downloads.download=async()=>{throw Error('temporary failure')};
 chrome.tabs.onActivated.emit({tabId:1});await call('refresh');
 assert.equal(store.run_daily.state,'error');
 assert.ok(store.nextDailyAt<now);
 chrome.downloads.download=real;
 chrome.tabs.onActivated.emit({tabId:1});await call('refresh');
 assert.equal(id,3);
 now+=61000;
 chrome.tabs.onActivated.emit({tabId:1});await call('refresh');
 assert.equal(id,4);
 assert.equal(store.run_daily.state,'complete');
 assert.equal(store.nextDailyAt,now+day);
 // Late daily download interruption discovered only on panel refresh must roll back nextDailyAt.
 now=store.nextDailyAt+1;
 chrome.downloads.download=async opt=>{const next=++id;downloads[next]={id:next,filename:opt.filename,state:'in_progress',url:opt.url};return next};
 chrome.tabs.onActivated.emit({tabId:1});await call('refresh');
 assert.equal(id,5);
 assert.equal(store.run_daily.state,'requested');
 const rolledDue=store.run_daily.scheduledAt;
 assert.equal(store.nextDailyAt,now+day);
 downloads[5].state='interrupted';
 downloads[5].error='DISK_FULL';
 await call('refresh');
 assert.equal(store.run_daily.state,'error');
 assert.equal(store.run_daily.error,'DISK_FULL');
 assert.equal(store.nextDailyAt,rolledDue);
 chrome.downloads.download=real;
 now+=61000;
 chrome.tabs.onActivated.emit({tabId:1});await call('refresh');
 assert.equal(id,6);
 assert.equal(store.run_daily.state,'complete');
 assert.equal(store.nextDailyAt,now+day);
 // Interrupted worker in running state recovers matching download without duplicating,
 // and transitions unmatched running jobs to error.
 now=store.nextDailyAt+500;
 const dueBeforeCrash=store.nextDailyAt;
 const stamp=new Clock(now).toISOString().replace(/[:.]/g,'-');
 const crashedFile=`Quetta_Backups/tabs_${stamp}_daily.txt`;
 store.run_daily={state:'running',startedAt:now,scheduledAt:dueBeforeCrash,activity:'tab activated',file:crashedFile};
 downloads[++id]={id,filename:`/storage/emulated/0/Download/${crashedFile}`,state:'complete',url:'data:text/plain;charset=utf-8,recovered'};
 store.run_test={state:'running',startedAt:now-1000,scheduledAt:now-2000,activity:'tab activated',file:'Quetta_Backups/tabs_unmatched_test.txt'};
 ({chrome,call}=startup());
 await call('refresh');
 assert.equal(id,7);
 assert.equal(store.run_daily.state,'complete');
 assert.equal(store.run_daily.downloadId,7);
 assert.equal(store.nextDailyAt,now+day);
 assert.equal(store.run_test.state,'error');
 assert.equal(store.run_test.error,'Backup interrupted before confirmation.');
 chrome.tabs.onActivated.emit({tabId:1});await call('refresh');
 assert.equal(id,7);
 // Unloaded-tab resilience: windows.getAll merge + passive local tab registry.
 tabs=[{id:10,url:'https://live-one.example/'},{id:11,url:'https://live-one.example/'}];
 windowsList=[
  {id:1,incognito:false,tabs:[{id:10,url:'https://live-one.example/'},{id:12,url:'https://from-windows.example/'}]},
  {id:2,incognito:true,tabs:[{id:99,url:'https://secret-window.example/'}]}
 ];
 tabsById={
  13:{id:13,url:'https://visited-earlier.example/',incognito:false},
  14:{id:14,url:'https://will-close.example/',incognito:false},
  15:{id:15,url:'https://incognito-tab.example/',incognito:true},
  16:{id:16,url:'https://replaced-new.example/',incognito:false}
 };
 chrome.tabs.onCreated.emit({id:14,url:'https://will-close.example/',incognito:false});
 chrome.tabs.onActivated.emit({tabId:13});
 chrome.tabs.onActivated.emit({tabId:15});
 chrome.tabs.onUpdated.emit(13,{url:'https://visited-updated.example/'},{id:13,url:'https://visited-updated.example/',incognito:false});
 chrome.tabs.onCreated.emit({id:17,url:'https://replaced-old.example/',incognito:false});
 chrome.tabs.onReplaced.emit(16,17);
 chrome.tabs.onRemoved.emit(14);
 await call('manual');
 assert.equal(id,8);
 const mergedText=decodeURIComponent(downloads[8].url.replace(/^data:text\/plain;charset=utf-8,/,''));
 // Live: 10 (dup), 11 (dup), 12 (from windows.getAll) = 3 live; Remembered unloaded: 13 + 16 = 2 remembered; Total = 5.
 assert.equal(store.run_manual.liveUrlCount,3);
 assert.equal(store.run_manual.rememberedCount,2);
 assert.equal(store.run_manual.urlCount,5);
 assert.ok(mergedText.includes('https://from-windows.example/'));
 assert.ok(mergedText.includes('https://visited-updated.example/'));
 assert.ok(mergedText.includes('https://replaced-new.example/'));
 assert.ok(!mergedText.includes('https://will-close.example/'));
 assert.ok(!mergedText.includes('https://secret-window.example/'));
 assert.ok(!mergedText.includes('https://incognito-tab.example/'));
 assert.equal(mergedText.split('https://live-one.example/').length-1,2,'Duplicate live URLs must be preserved');
 // Simulated Quetta restart: browser drops unloaded tabs and reassigns tab 10 -> 110.
 tabs=[{id:110,url:'https://live-one.example/'}];
 windowsList=[];
 ({chrome,call}=startup());
 await call('manual');
 assert.equal(id,9);
 const afterRestart=decodeURIComponent(downloads[9].url.replace(/^data:text\/plain;charset=utf-8,/,''));
 // Live: 110 (live-one); Remembered: 12, 13, 16 (old 10 & 11 match liveUrlSet so not duplicated).
 assert.equal(store.run_manual.liveUrlCount,1);
 assert.equal(store.run_manual.rememberedCount,3);
 assert.equal(store.run_manual.urlCount,4);
 assert.equal(afterRestart.split('https://live-one.example/').length-1,1,'Reassigned ID must not duplicate live URL');
 assert.ok(afterRestart.includes('https://from-windows.example/'));
 assert.ok(afterRestart.includes('https://visited-updated.example/'));
 assert.ok(afterRestart.includes('https://replaced-new.example/'));
 // Navigating an existing tracked tab to ownOrigin removes it from knownTabs.
 chrome.tabs.onUpdated.emit(12,{url:'chrome-extension://local/panel.html'},{id:12,url:'chrome-extension://local/panel.html',incognito:false});
 await call('refresh');
 assert.equal(store.knownTabs['12'],undefined);
 // clearKnown wipes remembered tabs cleanly.
 await call('clearKnown');
 assert.deepEqual(store.knownTabs,{});
 console.log('PASS: no alarms, locked/idle deferral, wake-triggered test, persistent overdue state, fallback tab activation, deduplication, retry after failure, refresh rollback, worker recovery, windows.getAll merge, passive knownTabs registry, clearKnown; manual backup.');
})().catch(e=>{console.error(e);process.exit(1)});
