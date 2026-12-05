import { GameState, LocationId, SkuId } from './types';
export const PALLETS = [
  {id:'PAL-NB-GOOD',sku:'NB-01' as SkuId,qty:9,hold:false,destination:'A01' as LocationId,x:12,z:5},
  {id:'PAL-NB-HOLD',sku:'NB-01' as SkuId,qty:1,hold:true,destination:'HOLD-01' as LocationId,x:16,z:5},
  {id:'PAL-BT-GOOD',sku:'BT-02' as SkuId,qty:6,hold:false,destination:'B01' as LocationId,x:20,z:5},
];
// Marked floor bays in front of the shelves. Rack placement is simplified to floor-level docking.
export const DROP_BAYS: Record<string,{x:number;z:number}> = {A01:{x:4.5,z:7},B01:{x:11,z:7},'HOLD-01':{x:25.5,z:7}};
export interface TransportState {
  vehicle: {x:number;z:number;yaw:number;forkHeight:number;occupied:boolean;load:string|null};
  pallets: Record<string,{location:'receiving'|'forklift'|'stored';scanned:boolean}>;
}
export function createTransport():TransportState {
  return {vehicle:{x:15,z:13,yaw:0,forkHeight:.18,occupied:false,load:null},pallets:Object.fromEntries(PALLETS.map(p=>[p.id,{location:'receiving',scanned:false}]))};
}
export function forkTip(v:TransportState['vehicle']) {return {x:v.x-Math.sin(v.yaw)*1.6,z:v.z-Math.cos(v.yaw)*1.6};}
export function transportError(s:GameState,kind:'load'|'drop',id:string):string|null {
  const t=s.transport;if(!t||!t.vehicle.occupied)return 'Hãy vào ghế lái xe nâng trước.';
  if(s.phase!=='putaway')return 'Vận chuyển hàng mở sau bước kiểm đếm.';
  const p=PALLETS.find(p=>p.id===id);if(!p)return 'Không tìm thấy pallet.';
  const v=t.vehicle,tip=forkTip(v);
  if(v.forkHeight>.3)return 'Hạ càng xuống gần sàn (R/F) trước khi nhận hoặc đặt pallet.';
  if(kind==='load') {
    if(v.load)return 'Xe đang có tải. Hãy đặt pallet hiện tại trước.';
    if(t.pallets[id].location!=='receiving')return 'Pallet này không còn ở khu nhập.';
    if(!t.pallets[id].scanned)return 'Rời xe và quét nhãn pallet bằng E trước khi nhận.';
    if(!s.receivingManifest[p.sku].counted)return 'Cần kiểm đếm mã hàng trước.';
    if(Math.hypot(tip.x-p.x,tip.z-p.z)>.85)return 'Đưa đầu càng vào gần pallet (dưới 0,85 m).';
    if(Math.cos(v.yaw)<.85)return 'Tiếp cận mặt nhãn pallet, hướng về khu nhập hàng.';
  } else {
    if(v.load!==id||t.pallets[id].location!=='forklift')return 'Pallet này không nằm trên xe.';
    const bay=DROP_BAYS[p.destination];
    if(Math.hypot(tip.x-bay.x,tip.z-bay.z)>.9)return `Đưa càng vào ô ${p.destination} rồi hạ càng để đặt.`;
  }
  return null;
}
