import {afterEach,describe,it,expect,vi} from 'vitest';
import {LogisticsApiClient} from '../../src/persistence/apiClient';
import {createInitialGameState} from '../../src/domain/scenarioData';
import {setSaveAccount,saveLocalState,loadLocalState,SAVE_KEY} from '../../src/persistence/localSave';
afterEach(()=>vi.unstubAllGlobals());
describe('durable sync contract',()=>{
 it('retries identical event identity and serializes finish after events',async()=>{
  const calls:{url:string;body:any}[]=[];let failures=1;
  vi.stubGlobal('fetch',vi.fn(async(url:string,options?:RequestInit)=>{
   const body=options?.body?JSON.parse(String(options.body)):null;calls.push({url,body});
   if(url.endsWith('session.php'))return new Response(JSON.stringify({success:true,user_id:2,csrf_token:'test',history:[]}));
   if(url.endsWith('start.php'))return new Response(JSON.stringify({success:true,session_id:'session-test'}));
   if(url.endsWith('events.php')&&failures-->0)throw Error('network interruption');
   return new Response(JSON.stringify({success:true,source_mode:'server-validated'}));
  }));
  const api=new LogisticsApiClient('/api/logistics');expect(await api.identify()).toBe(2);await api.initSession(42);
  const state=createInitialGameState();state.syncEvents=[{seq:1,type:'OPEN_WMS',payload:{}}];
  const event=api.sendEvent(1,'OPEN_WMS',{});const finish=api.finishSession(state, {total:999});
  expect(await event).toBe(true);expect(await finish).toBe(true);
  const retries=calls.filter(c=>c.url.endsWith('events.php'));expect(retries).toHaveLength(2);expect(retries[0].body).toEqual(retries[1].body);
  expect(calls.at(-1)?.url).toContain('finish.php');expect(calls.at(-1)?.body).not.toHaveProperty('client_summary');
 });
 it('never labels a legacy client report as server verified',async()=>{
  vi.stubGlobal('fetch',vi.fn(async(url:string)=>new Response(JSON.stringify(url.endsWith('session.php')?{success:true,user_id:2,csrf_token:'test',history:[]}:url.endsWith('start.php')?{success:true,session_id:'test'}:{success:true,source_mode:'client-reported'}))));
  const api=new LogisticsApiClient('/api/logistics');await api.identify();await api.initSession(42);expect(await api.finishSession(createInitialGameState(),{})).toBe(false);
 });
 it('isolates accounts, prevents stale saves and preserves old unscoped data',()=>{
  const data=new Map<string,string>();vi.stubGlobal('localStorage',{getItem:(k:string)=>data.get(k)??null,setItem:(k:string,v:string)=>data.set(k,v),removeItem:(k:string)=>data.delete(k)});
  data.set('jobsimu_logistics_save_v1','legacy untouched');
  setSaveAccount(2);const s=createInitialGameState();s.seq=8;saveLocalState(s,'local-only','same-session');
  const stale=structuredClone(s);stale.seq=2;expect(saveLocalState(stale,'local-only','same-session')).toBe(false);expect(loadLocalState().envelope?.state.seq).toBe(8);
  const broken=structuredClone(s);broken.transport!.vehicle.load='PAL-NB-GOOD';saveLocalState(broken,'local-only','same-session');expect(loadLocalState().status).toBe('corrupt');
  setSaveAccount(3);expect(loadLocalState().status).toBe('empty');
  data.set(SAVE_KEY,'{"state":{"phase":"briefing"}}');expect(loadLocalState().status).toBe('corrupt');
  expect(data.get('jobsimu_logistics_save_v1')).toBe('legacy untouched');
 });
});
