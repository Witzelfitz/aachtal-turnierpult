const { test } = require('node:test');
const assert = require('node:assert/strict');
const { spawn } = require('node:child_process');
const { once } = require('node:events');
const fs = require('node:fs/promises');
const os = require('node:os');
const path = require('node:path');

test('SQLite persists names and both games across restart; invalid or stale writes preserve state', async () => {
  const dir = await fs.mkdtemp(path.join(os.tmpdir(), 'aachtal-test-'));
  let child, base;
  async function start() {
    child = spawn(process.execPath, ['server.js'], {env:{...process.env, PORT:'0',DATA_DIR:dir},stdio:['ignore','pipe','pipe']});
    const port = await new Promise((resolve,reject) => {
      let log=''; child.stdout.on('data', d => {log+=d;const match=log.match(/listening on (\d+)/);if(match)resolve(match[1]);});
      child.on('exit', c=>reject(new Error('Server exited '+c))); child.on('error', reject);
    });
    base='http://127.0.0.1:'+port;
  }
  async function stop() {const stopped=once(child,'exit');child.kill('SIGTERM');await stopped;child=null;}
  const get=async()=> (await fetch(base+'/api/state')).json();
  const post=async s=>fetch(base+'/api/state',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(s)});
  try {
    await start();
    assert.equal((await fetch(base+'/health')).status,200);
    const initial=await get();
    const state={...initial,names:['Rot','Blau','Grün','Gelb'],rounds:[
      {id:'retimed',game:'rt',teams:[0,1,2,3]},
      {id:'kart',game:'mk',teams:[2,0,3,1]}
    ]};
    const written=await post(state);assert.equal(written.status,200);
    state.revision=(await written.json()).revision;
    assert.deepEqual(await get(),state);
    const stale=await post(initial);assert.equal(stale.status,409);
    const invalid=await post({...state,names:['Oops','Blau','Grün','Gelb'],rounds:[...state.rounds,{id:'bad',game:'rt',teams:[0,0],scores:[1,1]}]});
    assert.equal(invalid.status,400);assert.deepEqual(await get(),state);
    for (const game of ['rt','mk']) {
      for (const teams of [[0,1],[0,1,2],[0,1,2,2]]) {
        const bad=await post({...state,rounds:[{id:'bad',game,teams}]});
        assert.equal(bad.status,400);assert.deepEqual(await get(),state);
      }
    }
    await stop();await start();assert.deepEqual(await get(),state);
    const edited={...state,rounds:[{...state.rounds[0],teams:[3,1,0,2]},state.rounds[1]]};
    const edit=await post(edited);assert.equal(edit.status,200);
    assert.deepEqual((await get()).rounds,edited.rounds);
  } finally {if(child)await stop();await fs.rm(dir,{recursive:true,force:true});}
});
