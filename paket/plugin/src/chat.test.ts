import { assert, mockHost, mount, mountWorker, test } from 'orca/testing'
import { mkdtemp, writeFile, unlink, rmdir } from 'node:fs/promises'
import { join } from 'node:path'
import { tmpdir } from 'node:os'
import { chatVorbereiten } from './chat'
import { einstieg } from './start'
import { fokus, kontext } from './panel.check.ts'
import * as panel from './panel'
import type { OrcaWorkerApi } from 'orca/worker'

const kurz = 'Offene Ausleihen sehen.\n„Überfällig“ markieren. 📚'
const lang = kurz + '📚'.repeat(10_000 - [...kurz].length)
const ziel = { id: 'identity:test', pfad: '/Bücher & Karten' }
const worktree = { id: 'r::/Bücher & Karten', identity: {key:'test'}, path: ziel.pfad, hostId:'local' }
const ok = {worktreeId: worktree.id, outcome:{kind:'structured',sessionId:'s'}, prompt:{outcome:'journaled'}}

test('Chat prüft Kennung, Pfad, lokalen Host und den Eingang des Auftrags',async()=>{
  const absicht = lang
  for (const anders of [{path:'/falsch'}, {identity:{key:'andere'}}, {hostId:'remote'}]) {
    const aufrufe:string[][]=[]
    await assert.rejects(chatVorbereiten(ziel,async args=>{
      aufrufe.push(args)
      return {ok:true,result:{worktree:{...worktree,...anders}}}
    }))
    assert.deepEqual(aufrufe,[['worktree','show','--worktree',ziel.id]])
  }
  for(const a of [ok, {...ok,prompt:undefined}, {...ok,worktreeId:'fremd'}, {...ok,outcome:{kind:'terminal',handle:'t'}}]){
    const aufrufe:string[][]=[]
    const start=await chatVorbereiten(ziel,async args=>{
      aufrufe.push(args)
      return {ok:true,result:args[0]==='worktree'?{worktree}:a}
    })
    const modus = a.outcome.kind==='terminal'?'terminal':'chat'
    const ergebnis=start('claude',absicht,modus)
    if(a===ok) assert.equal((await ergebnis).status,'chat')
    else if(a.outcome.kind==='terminal') assert.equal((await ergebnis).status,'gestartet')
    else await assert.rejects(ergebnis)
    assert.deepEqual(aufrufe.slice(1),[['agent','launch','--worktree',ziel.id,'--agent','claude','--surface',modus,'--focus','--prompt',absicht]])
  }
})

for (const fall of ['claude','codex','fehlt','terminal','langesTerminal','unklar','manuell','wechsel','regeln'] as const) {
  test('Übergabe · '+fall,async()=>{
    const absicht = fall === 'claude' || fall === 'langesTerminal' ? lang : kurz
    const path=await mkdtemp(join(tmpdir(),'Lesesaal-'))
    const datei=join(path,'AGENTS.md')
    await writeFile(datei,'Unabhängige Produktprüfung erforderlich.')
    const w={id:fokus,kind:'folder' as const,name:'Bücher',path,hostId:null,branch:null}
    const host=mockHost({capabilities:['workspace:read','agent:launch'],results:{
      'workspace.readContext':kontext,'workspace.list':{workspaces:[w],truncated:false},
      'agent.launch':{terminalId:'t'}
    }})
    const aufrufe:string[][]=[]
    const worker=await mountWorker({default:(api:OrcaWorkerApi)=>einstieg(api,async ort=>{
      assert.equal(ort.pfad,path)
      return async (agent,text,modus)=>{
        assert.equal(modus,fall==='langesTerminal'?'terminal':'chat')
        aufrufe.push([agent,text])
        if(fall==='langesTerminal') return {status:'gestartet',terminal:'t'}
        if(fall==='unklar') throw Error('private Meldung')
        if(fall==='fehlt') return {status:'keinChat'}
        return {status:'chat'}
      }
    })},{host})
    const o=mockHost({results:{'workspace.readContext':kontext},requests:{
      'lage.lesen':{status:'fehlt'},
      'start.vorschau':input=>worker.request('start.vorschau',input),
      'start.leitung':input=>worker.request('start.leitung',input),
      'start.kopie':input=>worker.request('start.kopie',input)
    }})
    const v=await mount(panel,{host:o,locale:'de'})
    try{
      const agent=fall==='codex'?'codex':'claude'
      await v.press({text:'Weiterarbeiten'})
      await v.type({label:'Meine Absicht (optional)'},absicht)
      if(fall!=='manuell'){
        await v.select({label:'Leitung'},agent)
        assert.equal(v.valueOf({label:'Starten als'}),'chat')
        if(fall==='terminal'||fall==='langesTerminal') await v.select({label:'Starten als'},'terminal')
        await v.press({text:agent==='codex'?'Mit Codex starten':'Mit Claude Code starten'})
        const titel=fall==='terminal'||fall==='langesTerminal'?'Terminal geöffnet':fall==='fehlt'?'Chat nicht verfügbar':fall==='unklar'?'Übergabe nicht bestätigt':'Auftrag im Chat angekommen'
        assert.ok(v.find({label:titel}))
        assert.ok(!JSON.stringify(v.tree()).includes('private Meldung'))
      }
      const kopie={text:'Auftrag zum Kopieren anzeigen'}
      assert.ok(v.find(kopie))
      if(fall==='wechsel'){
        await v.emit('workspace.changed',{context:null})
        assert.equal(v.find(kopie),null)
        return
      }
      if(fall==='regeln') await writeFile(datei,'Andere Regeln.')
      await v.press(kopie)
      const feld={label:'Vollständiger Startauftrag'}
      const cli=host.callsOf('agent.launch') as {prompt:string}[]
      assert.equal(cli.length,fall==='terminal'?1:0)
      assert.equal(aufrufe.length,fall==='manuell'||fall==='terminal'?0:1)
      if (fall==='regeln') {assert.equal(v.find(feld),null);return}
      const text=String(v.valueOf(feld))
      assert.ok(text.endsWith(JSON.stringify({absicht})))
      assert.ok(text.includes('SHA-256') && text.includes('denselben Lauf'))
      if (fall==='terminal') assert.equal(text,cli[0].prompt)
      else if(fall!=='manuell') assert.deepEqual(aufrufe[0],[agent,text])
      await v.emit('workspace.changed',{context:null})
      assert.equal(v.find(feld),null)
      assert.deepEqual(v.errors,[])
      assert.deepEqual(v.warnings,[])
      assert.deepEqual(v.persisted,{plugin:{},workspace:{},storage:{}})
    }finally{
      await v.unmount()
      await worker.deactivate()
      await unlink(datei)
      await rmdir(path)
    }
  })
}
