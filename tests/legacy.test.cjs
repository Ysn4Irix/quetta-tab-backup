const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const vm=require('node:vm');
const store={}, alarms={}, downloads={};
const event=()=>({listeners:[],addListener(f){this.listeners.push(f)},emit(...args){for(const f of this.listeners) f(...args)}});
let tabs=[{url:'https://example.com/a'},{url:'https://example.com/b'},{url:'chrome-extension://local/panel.html'},{incognito:true,url:'https://private.test'},{id:6}];
let id=0;
const chrome={
 runtime:{id:'local',getURL:()=> 'chrome-extension://local/',onMessage:event(),onInstalled:event(),onStartup:event()},
 alarms:{get:async n=>alarms[n],create:async(n,opt)=> {alarms[n]={name:n,scheduledTime:opt.when || Date.now()+opt.periodInMinutes*60000}},onAlarm:event()},
 storage:{local:{set:async data=>Object.assign(store,structuredClone(data)),get:async keys=>Object.fromEntries([keys].flat().map(k=>[k,structuredClone(store[k])]))}},
 tabs:{query:async()=>tabs},
 downloads:{download:async opt=>{const next=++id;downloads[next]={id:next,filename:opt.filename,state:'complete',url:opt.url};return next},search:async({id})=>downloads[id]?[downloads[id]]:[],onChanged:event()}
};
vm.runInNewContext(fs.readFileSync(path.resolve(__dirname,'../legacy/v1.0/extension/worker.js'),'utf8'),{chrome,console,Date,encodeURIComponent});
const call=type=>new Promise(r=>chrome.runtime.onMessage.listeners[0]({type},{id:'local'},r));
(async()=>{
 assert.equal((await call('refresh')).ok,true);
 assert.equal(store.dailySchedule.state,'scheduled');
 assert.ok(alarms['local-tab-backup-daily'].scheduledTime-Date.now()>86395000);
 await call('manual');
 assert.equal(store.run_manual.state,'complete');
 assert.equal(store.run_manual.urlCount,2);
 assert.equal(store.run_manual.missing,1);
 const text=decodeURIComponent(downloads[1].url.split(',')[1]);
 assert.ok(text.includes('https://example.com/a'));
 assert.ok(!text.includes('private.test'));
 assert.ok(!text.includes('chrome-extension://local'));
 assert.ok(downloads[1].filename.startsWith('Quetta_Backups/'));
 await call('test');
 assert.equal(store.run_test.state,'scheduled');
 assert.ok(alarms['local-tab-backup-test'].scheduledTime-Date.now()>298000);
 chrome.alarms.onAlarm.emit(alarms['local-tab-backup-test']);
 await call('refresh');
 assert.equal(store.run_test.state,'complete');
 chrome.alarms.onAlarm.emit(alarms['local-tab-backup-daily']);
 await call('refresh');
 assert.equal(store.run_daily.state,'complete');
 tabs=[];
 await call('manual');
 assert.equal(store.run_manual.state,'error');
 assert.equal(id,3);
 tabs=[{url:'https://example.com'}];
 chrome.downloads.download=async()=>{throw Error('unsupported on device')};
 await call('manual');
 assert.equal(store.run_manual.state,'error');
 assert.match(store.run_manual.error,/unsupported/);
 console.log('PASS: 24-hour scheduler, manual backup, URL filtering, test alarm, daily alarm, empty-tab guard, download error.');
})().catch(e=>{ console.error(e);process.exit(1)});
