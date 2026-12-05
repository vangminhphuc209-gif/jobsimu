import { describe,it,expect } from 'vitest';
import { createInitialGameState } from '../../src/domain/scenarioData';
import { reduceSession } from '../../src/domain/sessionReducer';
import { PALLETS,DROP_BAYS } from '../../src/domain/transport';
import { GameAction } from '../../src/domain/types';
describe('pallet inventory',()=>{
 it('single ownership, save/load, wrong bay, WMS bypass, quarantine',()=>{
  let s=createInitialGameState();
  const act=(a:GameAction)=>{const r=reduceSession(s,a);expect(r.accepted,r.message).toBe(true);s=r.state;};
  act({type:'TALK_NPC',npcId:'supervisor'});act({type:'OPEN_WMS'});act({type:'SCAN',targetId:'TEST-SKU-01'});act({type:'ADVANCE_PHASE'});
  act({type:'RECEIVE_COUNT',sku:'NB-01',good:9,damaged:1});act({type:'RECEIVE_COUNT',sku:'BT-02',good:6,damaged:0});act({type:'ADVANCE_PHASE'});
  expect(reduceSession(s,{type:'PUTAWAY',sku:'NB-01',qty:9,locationId:'A01'}).accepted).toBe(false);
  for(const p of PALLETS){
   act({type:'PALLET_SCAN',palletId:p.id});act({type:'FORKLIFT_ENTER'});
   // Unit geometry fixture, not evidence of browser driving.
   Object.assign(s.transport!.vehicle,{x:p.x,z:p.z+1.6,yaw:0,forkHeight:.18});
   act({type:'PALLET_LOAD',palletId:p.id});expect(reduceSession(s,{type:'PALLET_LOAD',palletId:p.id}).accepted).toBe(false);
   s=JSON.parse(JSON.stringify(s));expect(s.transport!.vehicle.load).toBe(p.id);
   expect(reduceSession(s,{type:'PALLET_DROP',palletId:p.id}).accepted).toBe(false);
   const b=DROP_BAYS[p.destination];Object.assign(s.transport!.vehicle,{x:b.x,z:b.z+1.6});act({type:'PALLET_DROP',palletId:p.id});
   expect(s.transport!.pallets[p.id].location).toBe('stored');expect(reduceSession(s,{type:'PALLET_DROP',palletId:p.id}).accepted).toBe(false);act({type:'FORKLIFT_EXIT'});
  }
  expect(s.inventory['NB-01'].onHandGood).toBe(20);expect(s.inventory['NB-01'].hold).toBe(1);expect(s.inventory['BT-02'].onHandGood).toBe(14);
  act({type:'ADVANCE_PHASE'});expect(s.phase).toBe('picking');
 });
 it('rejects unscanned, distant, misaligned and raised forks',()=>{
  const s=createInitialGameState();s.phase='putaway';s.receivingManifest['NB-01'].counted=true;
  Object.assign(s.transport!.vehicle,{occupied:true,x:12,z:6.6,yaw:0});const a:GameAction={type:'PALLET_LOAD',palletId:'PAL-NB-GOOD'};
  expect(reduceSession(s,a).accepted).toBe(false);s.transport!.pallets['PAL-NB-GOOD'].scanned=true;
  for(const change of [{x:20,yaw:0,forkHeight:.18},{x:12,yaw:Math.PI,forkHeight:.18},{x:12,yaw:0,forkHeight:1}]){
   Object.assign(s.transport!.vehicle,change);expect(reduceSession(s,a).accepted).toBe(false);expect(s.inventory['NB-01'].onHandGood).toBe(11);expect(s.transport!.vehicle.load).toBeNull();
  }
 });
});
