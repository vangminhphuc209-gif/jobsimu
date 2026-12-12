import { Axis } from '@babylonjs/core/Maths/math.axis';
import { Quaternion, Vector3 } from '@babylonjs/core/Maths/math.vector';
import { Color3 } from '@babylonjs/core/Maths/math.color';
import { DynamicTexture } from '@babylonjs/core/Materials/Textures/dynamicTexture';
import { MeshBuilder } from '@babylonjs/core/Meshes/meshBuilder';
import { Scene } from '@babylonjs/core/scene';
import { StandardMaterial } from '@babylonjs/core/Materials/standardMaterial';
import { TransformNode } from '@babylonjs/core/Meshes/transformNode';
import { GameAction, GameState } from '../domain/types';
import { DROP_BAYS, PALLETS, forkTip } from '../domain/transport';
import { PlayerController } from './playerController';
import { FORKLIFT_TIRE_RADIUS } from '../world/equipmentBuilder';
import { industrialMaterial, type IndustrialSurfaces } from '../world/industrialMaterials';

/** Kinematic, low-speed vehicle. Inventory changes only through reducer actions. */
export class ForkliftController {
  private keys = new Set<string>();
  private pallets = new Map<string,TransformNode>();
  private root: TransformNode;
  private wasDriving = false;
  private hull;
  private forks;
  private carriage;
  private wheels;
  private wheelRotation = 0;
  private readonly wheelAxle = Quaternion.RotationAxis(Axis.Z, Math.PI / 2);
  private velocity = 0;
  private lastExit: Vector3 | null = null;
  private touch = { steer: 0, forward: 0, lift: 0 };
  constructor(private scene:Scene,private player:PlayerController,private state:()=>GameState,private paused:()=>boolean,private dispatch:(a:GameAction)=>void,private feedback:(s:string)=>void, surfaces: IndustrialSurfaces) {
    this.root=scene.getTransformNodeByName('forklift')!;
    const parts = this.root.getChildMeshes();
    this.hull = parts.find(mesh => mesh.name === 'forklift-interaction-hull')!;
    this.forks = parts.filter(mesh => mesh.name === 'forklift-fork');
    this.carriage = parts.find(mesh => mesh.name === 'forklift-carriage')!;
    this.wheels = parts.filter(mesh => mesh.name === 'forklift-wheel');
    const holdCargo = industrialMaterial(scene, 'quarantine-carton', '#956758', 0, .91);
    holdCargo.baseTexture = surfaces.kraft.baseTexture;
    holdCargo.normalTexture = surfaces.kraft.normalTexture;
    for(const p of PALLETS) {
      const root=new TransformNode(p.id,scene); this.pallets.set(p.id,root);
      const cargo = p.hold ? holdCargo : surfaces.kraft;
      for (const z of [-.42, 0, .42]) {
        const block = MeshBuilder.CreateBox(`${p.id}-runner`, { width: 1.05, height: .12, depth: .1 }, scene);
        block.parent = root; block.position.set(0, .06, z); block.material = surfaces.wood;
      }
      for(let i=0;i<5;i++) {const slat=MeshBuilder.CreateBox(`${p.id}-slat-${i}`,{width:.18,height:.06,depth:1},scene);slat.parent=root;slat.position.set(-.44+i*.22,.14,0);slat.material=surfaces.wood;}
      const box=MeshBuilder.CreateBox(`${p.id}-cargo`,{width:.9,height:.65,depth:.8},scene);box.parent=root;box.position.y=.5;box.material=cargo;box.checkCollisions=true;
      const label=MeshBuilder.CreatePlane(`${p.id}-label`,{width:.9,height:.4,sideOrientation:2},scene);label.parent=root;label.position.set(0,.65,.411);label.rotation.y=Math.PI;
      const tex=new DynamicTexture(`${p.id}-text`,{width:512,height:256},scene,false);const ctx=tex.getContext();ctx.fillStyle='#ffffff';ctx.fillRect(0,0,512,256);ctx.fillStyle='#172554';ctx.font='bold 44px sans-serif';ctx.fillText(p.sku,24,65);ctx.font='32px sans-serif';ctx.fillText(`${p.qty} ${p.hold?'HỎNG':'ĐẠT'} → ${p.destination}`,24,125);ctx.font='24px sans-serif';ctx.fillText('E: Quét nhãn pallet',24,180);tex.update();
      const lm=new StandardMaterial(`${p.id}-labelmat`,scene);lm.diffuseTexture=tex;lm.emissiveColor=Color3.White();label.material=lm;
      for(const mesh of root.getChildMeshes())mesh.metadata={interactKind:'pallet',interactId:p.id,interactLabel:`Quét ${p.sku}: ${p.qty} ${p.hold?'hỏng':'đạt'} → ${p.destination}`};
    }
    for(const [id,b] of Object.entries(DROP_BAYS)) {
      const bay=MeshBuilder.CreateGround(`bay-${id}`,{width:2.1,height:1.7},scene);bay.position.set(b.x,.018,b.z);
      const tex=new DynamicTexture(`bay-label-${id}`,{width:512,height:256},scene,false);const c=tex.getContext();c.fillStyle=id==='HOLD-01'?'#b34236':'#155e75';c.fillRect(0,0,512,256);c.strokeStyle='#facc15';c.lineWidth=18;c.strokeRect(10,10,492,236);c.fillStyle='white';c.font='bold 72px sans-serif';c.fillText(id,45,155);tex.update();const mat=new StandardMaterial(`baymat-${id}`,scene);mat.diffuseTexture=tex;bay.material=mat;bay.isPickable=false;
    }
    window.addEventListener('keydown',this.down);window.addEventListener('keyup',this.up);window.addEventListener('blur',this.blur);
    scene.onBeforeRenderObservable.add(this.frame);
  }
  private down=(e:KeyboardEvent)=>{if(this.paused()||/INPUT|TEXTAREA|SELECT/.test((e.target as HTMLElement)?.tagName))return;this.keys.add(e.code);if(this.state().transport?.vehicle.occupied&&['KeyW','KeyA','KeyS','KeyD','KeyR','KeyF','Space','ArrowUp','ArrowDown','ArrowLeft','ArrowRight'].includes(e.code))e.preventDefault();if(e.code==='KeyG'&&!e.repeat&&this.state().transport?.vehicle.occupied)this.handleLoad();};
  private up=(e:KeyboardEvent)=>this.keys.delete(e.code);
  clearInput = (): void => {
    this.keys.clear();
    this.touch = { steer: 0, forward: 0, lift: 0 };
  };
  private blur = this.clearInput;

  setTouchDrive(steer: number, forward: number): void {
    this.touch.steer = steer;
    this.touch.forward = forward;
  }

  setTouchLift(lift: number): void {
    this.touch.lift = lift;
  }
  private blocked(x:number,z:number,r=.72):boolean {
    if(x-r<.3||x+r>29.7||z-r<.3||z+r>21.7)return true;
    const t=this.state().transport;
    if(r>.6 && t && PALLETS.some(p=>{const loc=t.pallets[p.id].location;const b=loc==='receiving'?p:loc==='stored'?DROP_BAYS[p.destination]:null;return b && Math.hypot(b.x-x,b.z-z)<r+.35;})) return true;
    return this.scene.meshes.some(m=>{
      if(!m.checkCollisions||m.metadata?.interactKind==='pallet'||m.isDescendantOf(this.root)||!m.isEnabled())return false;
      m.computeWorldMatrix(true);const b=m.getBoundingInfo().boundingBox;
      if(b.maximumWorld.y<.35||b.minimumWorld.y>2.5)return false;
      return x+r>b.minimumWorld.x&&x-r<b.maximumWorld.x&&z+r>b.minimumWorld.z&&z-r<b.maximumWorld.z;
    });
  }
  enter():boolean {
    const t=this.state().transport;if(!t)return false;
    if(Vector3.Distance(this.player.camera.position,new Vector3(t.vehicle.x,1.65,t.vehicle.z))>3)return false;
    this.dispatch({type:'FORKLIFT_ENTER'});return !!this.state().transport?.vehicle.occupied;
  }
  exit():boolean {
    const t=this.state().transport;if(!t?.vehicle.occupied)return false;
    for(const [dx,dz] of [[1.8,0],[-1.8,0],[0,2.5]]) {
      const x=t.vehicle.x+dx,z=t.vehicle.z+dz;
      if(this.blocked(x,z,.45)||PALLETS.some(p=>{const loc=t.pallets[p.id].location;const pos=loc==='receiving'?p:loc==='stored'?DROP_BAYS[p.destination]:forkTip(t.vehicle);return Math.hypot(pos.x-x,pos.z-z)<1;}))continue;
      this.lastExit=new Vector3(x,1.65,z);this.clearInput();this.dispatch({type:'FORKLIFT_EXIT'});return !this.state().transport?.vehicle.occupied;
    }
    this.feedback('Chưa có chỗ rời xe an toàn. Lùi xe về lối trống.');return false;
  }
  handleLoad() {
    if (this.paused() || !this.state().transport?.vehicle.occupied) return;
    const t=this.state().transport!;
    if(t.vehicle.load)this.dispatch({type:'PALLET_DROP',palletId:t.vehicle.load});
    else {const tip=forkTip(t.vehicle);const nearest=PALLETS.filter(p=>t.pallets[p.id].location==='receiving').sort((a,b)=>Math.hypot(a.x-tip.x,a.z-tip.z)-Math.hypot(b.x-tip.x,b.z-tip.z))[0];if(nearest)this.dispatch({type:'PALLET_LOAD',palletId:nearest.id});else this.feedback('Đã lưu kho toàn bộ pallet.');}
  }
  private frame=()=>{
    const t=this.state().transport;if(!t)return;
    const v=t.vehicle,dt=Math.min(this.scene.getEngine().getDeltaTime()/1000,.05);
    if(this.paused())this.clearInput();
    const previousX = v.x;
    const previousZ = v.z;
    if(v.occupied&&!this.paused()){
      const forward=Number(this.keys.has('KeyW')||this.keys.has('ArrowUp'))-Number(this.keys.has('KeyS')||this.keys.has('ArrowDown')) || this.touch.forward;
      const steer=Number(this.keys.has('KeyA')||this.keys.has('ArrowLeft'))-Number(this.keys.has('KeyD')||this.keys.has('ArrowRight')) || this.touch.steer;
      const yaw=v.yaw+steer*dt*.85;
      const speed=this.keys.has('Space')?0:(v.load?1.1:1.8);
      const x=v.x-Math.sin(yaw)*forward*speed*dt,z=v.z-Math.cos(yaw)*forward*speed*dt;
      const front={x:x-Math.sin(yaw)*(v.load?2:1.6),z:z-Math.cos(yaw)*(v.load?2:1.6)};
      if(!this.blocked(x,z)&&!this.blocked(front.x,front.z,.5)){v.x=x;v.z=z;v.yaw=yaw;}
      const lift = Number(this.keys.has('KeyR')) - Number(this.keys.has('KeyF')) || this.touch.lift;
      v.forkHeight=Math.max(.18,Math.min(1.3,v.forkHeight+lift*dt*.5));
    }
    if(v.occupied!==this.wasDriving){this.player.setDriving(v.occupied);if(!v.occupied&&this.lastExit)this.player.camera.position.copyFrom(this.lastExit);this.wasDriving=v.occupied;}
    this.root.position.set(v.x,0,v.z);this.root.rotation.y=v.yaw;
    this.hull.checkCollisions = !v.occupied;
    this.forks.forEach(fork => { fork.position.y = v.forkHeight; });
    this.carriage.position.y = v.forkHeight + .22;
    const travel = -(v.x - previousX) * Math.sin(v.yaw) - (v.z - previousZ) * Math.cos(v.yaw);
    this.velocity = dt > 0 ? Math.abs(travel) / dt : 0;
    this.wheelRotation = (this.wheelRotation + travel / FORKLIFT_TIRE_RADIUS) % (2 * Math.PI);
    if (travel !== 0) {
      const spin = this.wheelAxle.multiply(Quaternion.RotationAxis(Axis.Y, this.wheelRotation));
      for (const wheel of this.wheels) wheel.rotationQuaternion = spin;
    }
    if(v.occupied) this.player.followForklift(v.x, v.z, v.yaw, dt);
    for(const p of PALLETS){const mesh=this.pallets.get(p.id)!;const pos=t.pallets[p.id].location==='stored'?DROP_BAYS[p.destination]:t.pallets[p.id].location==='forklift'?forkTip(v):p;mesh.position.set(pos.x,t.pallets[p.id].location==='forklift'?v.forkHeight-.18:0,pos.z);mesh.rotation.y=t.pallets[p.id].location==='forklift'?v.yaw:0;for(const child of mesh.getChildMeshes())child.checkCollisions=child.name.endsWith('-cargo')&&t.pallets[p.id].location!=='forklift';}
  };
  getSpeed() { return this.velocity; }
  dispose(){window.removeEventListener('keydown',this.down);window.removeEventListener('keyup',this.up);window.removeEventListener('blur',this.blur);this.scene.onBeforeRenderObservable.removeCallback(this.frame);}
}
