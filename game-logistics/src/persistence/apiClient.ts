import { SCENARIO_VERSION } from '../domain/scenarioData';
import { GameState } from '../domain/types';

export class LogisticsApiClient {
  private csrfToken=''; private sessionId:string|null=null; private userId:number|null=null;
  private history: {id:string;scenario_version:string;source_mode?:string}[]=[];
  private queue:Promise<boolean>=Promise.resolve(true);
  constructor(private baseUrl=new URL('../../api/logistics',location.href).pathname.replace(/\/$/,'')) {}
  isSynced(){return this.sessionId!==null;}
  getSessionId(){return this.sessionId;}
  hasVerifiedReport(): boolean {
    return !!this.sessionId && this.history.some(session => session.id === this.sessionId && session.source_mode === 'server-validated');
  }
  async identify():Promise<number|null> {
    try {const r=await fetch(`${this.baseUrl}/session.php`,{credentials:'same-origin',signal:AbortSignal.timeout(8000)});if(!r.ok)return null;const d=await r.json();if(!d.success)return null;this.csrfToken=d.csrf_token;this.userId=Number(d.user_id);this.history=d.history||[];return this.userId;}catch{return null;}
  }
  async initSession(seed:number,resumeId:string|null=null):Promise<boolean> {
    this.sessionId=null;this.queue=Promise.resolve(true);
    if(!this.userId)return false;
    if(resumeId&&this.history.some(s=>s.id===resumeId&&s.scenario_version===SCENARIO_VERSION)){this.sessionId=resumeId;return true;}
    const d=await this.post('start',{scenario_version:SCENARIO_VERSION,seed});
    if(d?.session_id){this.sessionId=d.session_id;return true;}return false;
  }
  private async post(endpoint:string,body:unknown):Promise<any> {
    // Start is not retried: a lost response must not create duplicate sessions automatically.
    const attempts=endpoint==='start'?1:3;
    for(let i=0;i<attempts;i++)try{
      const r=await fetch(`${this.baseUrl}/${endpoint}.php`,{method:'POST',credentials:'same-origin',headers:{'Content-Type':'application/json','X-CSRF-Token':this.csrfToken},body:JSON.stringify(body),signal:AbortSignal.timeout(8000)});
      if(r.ok){const data=await r.json();return data.success?data:null;}
      if(r.status<500)return null;
    }catch{/* Retry the same event identity only. */}
    return null;
  }
  sendEvent(seq:number,type:string,payload:Record<string,unknown>):Promise<boolean> {
    const id=this.sessionId;
    this.queue=this.queue.then(async previous=>{
      if(!previous||!id)return false;
      return !!await this.post('events',{session_id:id,events:[{seq,event_id:`${id}-${seq}`,event_type:type,payload}]});
    });return this.queue;
  }
  async replay(state:GameState):Promise<boolean> {
    const id = this.sessionId;
    if (!id) return false;
    await this.queue;
    if (id !== this.sessionId) return false;
    this.queue=Promise.resolve(true);
    for(const e of state.syncEvents||[])this.sendEvent(e.seq,e.type,e.payload);
    return this.queue;
  }
  async finishSession(state:GameState,_reportSummary:unknown):Promise<boolean> {
    const id = this.sessionId;
    if(!id || !await this.queue || id !== this.sessionId)return false;
    const result = await this.post('finish',{session_id:id,last_seq:state.syncEvents?.at(-1)?.seq??0});
    return result?.source_mode === 'server-validated';
  }
}
