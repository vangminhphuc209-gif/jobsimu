import { PALLETS, transportError } from './transport';
import { DECISION_CHALLENGES } from './decisionChallenges';
import { EQUIPMENT_TASKS, equipmentProgress } from './equipment';
import { getAvailableQty } from './scenarioData';
import { GameAction, GameState, Phase, ReducerResult, SkuId } from './types';

function cloneState(state: GameState): GameState {
  return structuredClone(state);
}

function reject(state: GameState, actionType: string, reason: string): ReducerResult {
  const next = cloneState(state);
  next.seq += 1;
  next.rejectedAttempts.push({
    seq: next.seq,
    phase: next.phase,
    actionType,
    reason,
  });
  return { state: next, accepted: false, message: reason };
}

function recordEvidence(state: GameState, type: string, summary: string): void {
  state.evidence.push({
    id: `EV-${state.seq}-${state.evidence.length}`,
    seq: state.seq,
    phase: state.phase,
    type,
    summary,
    timestamp: Date.now(),
  });
}

export function canAdvanceFromPhase(state: GameState): { ok: boolean; reason: string; nextPhase: Phase } {
  switch (state.phase) {
    case 'briefing':
      if (!state.tutorialFlags.talkedSupervisor || !state.tutorialFlags.openedWms || !state.tutorialFlags.testScanned) {
        return {
          ok: false,
          reason: 'Cần trao đổi với Quản lý kho, mở hệ thống WMS và quét thử mã mẫu trước khi nhận ca.',
          nextPhase: 'receiving',
        };
      }
      return { ok: true, reason: 'Đã hoàn thành nhận ca.', nextPhase: 'receiving' };

    case 'receiving': {
      const nb = state.receivingManifest['NB-01'];
      const bt = state.receivingManifest['BT-02'];
      if (!nb.counted || !bt.counted) {
        return {
          ok: false,
          reason: 'Cần kiểm đếm và ghi nhận đủ 2 mã hàng nhập (NB-01 và BT-02) tại khu nhập hàng IN-01.',
          nextPhase: 'putaway',
        };
      }
      return { ok: true, reason: 'Đã hoàn tất kiểm đếm nhập hàng.', nextPhase: 'putaway' };
    }

    case 'putaway': {
      const nb = state.receivingManifest['NB-01'];
      const bt = state.receivingManifest['BT-02'];
      if (state.transport?.vehicle.occupied) return {ok:false,reason:'Hãy hạ càng và rời xe trước khi chuyển công đoạn.',nextPhase:'picking'};
      if (!nb.putawayDone || !nb.holdMoved || !bt.putawayDone) {
        return {
          ok: false,
          reason: 'Cần cất 9 NB-01 đạt lên kệ A01, 1 NB-01 lỗi vào khu cách ly HOLD-01, và 6 BT-02 lên kệ B01.',
          nextPhase: 'picking',
        };
      }
      return { ok: true, reason: 'Đã lưu kho và cách ly hàng lỗi đúng vị trí.', nextPhase: 'picking' };
    }

    case 'picking': {
      const so101 = state.orders['SO-101'];
      const done101 = so101.items.every((it) => it.picked >= it.qty);
      if (!done101) {
        return {
          ok: false,
          reason: 'Cần lấy đủ 6 NB-01 (kệ A01) và 4 BT-02 (kệ B01) cho đơn SO-101.',
          nextPhase: 'packing',
        };
      }
      return { ok: true, reason: 'Đã lấy đủ hàng cho đơn SO-101.', nextPhase: 'packing' };
    }

    case 'packing': {
      const so101 = state.orders['SO-101'];
      if (so101.status !== 'packed' && so101.status !== 'dispatched') {
        return {
          ok: false,
          reason: 'Cần kiểm tra, đóng gói và in nhãn vận đơn cho SO-101 tại bàn đóng gói PACK-01.',
          nextPhase: 'exception',
        };
      }
      return { ok: true, reason: 'Đơn SO-101 đã sẵn sàng xuất kho.', nextPhase: 'exception' };
    }

    case 'exception': {
      const so103 = state.orders['SO-103'];
      if (!so103.exceptionResolution) {
        return {
          ok: false,
          reason: 'Đơn SO-103 thiếu 1 NB-01 (cần 15, khả dụng 14). Hãy báo cáo ngoại lệ và chọn phương án xử lý hợp lệ trên WMS.',
          nextPhase: 'dispatch',
        };
      }
      return { ok: true, reason: 'Đã xử lý ngoại lệ đơn SO-103.', nextPhase: 'dispatch' };
    }

    case 'dispatch': {
      const so101 = state.orders['SO-101'];
      const so102 = state.orders['SO-102'];
      if (so101.status !== 'dispatched' || so102.status !== 'dispatched') {
        return {
          ok: false,
          reason: 'Cần hoàn tất lấy/đóng gói SO-102 (5 PN-03) và xác nhận bàn giao cả SO-101, SO-102 tại cửa xuất OUT-01.',
          nextPhase: 'reflection',
        };
      }
      return { ok: true, reason: 'Đã bàn giao các đơn hàng hợp lệ.', nextPhase: 'reflection' };
    }

    case 'reflection':
      if (!state.reflection || !state.postSurvey) {
        return {
          ok: false,
          reason: 'Vui lòng hoàn thành khảo sát sau trải nghiệm và câu hỏi tự phản tư.',
          nextPhase: 'completed',
        };
      }
      return { ok: true, reason: 'Ca làm việc đã hoàn tất.', nextPhase: 'completed' };

    case 'completed':
      return { ok: false, reason: 'Ca làm việc đã kết thúc.', nextPhase: 'completed' };
  }
}

export function reduceSession(state: GameState, action: GameAction): ReducerResult {
  if (state.phase === 'completed') return reject(state, action.type, 'Ca đã kết thúc. Hãy bắt đầu ca mới.');
  switch (action.type) {
    case 'SCENARIO_DECISION': {
      const challenge = DECISION_CHALLENGES[action.challengeId];
      const option = challenge?.options[action.choice];
      if (!challenge || !option || challenge.phase !== state.phase || state.decisions?.[action.challengeId]) return reject(state, action.type, 'Tình huống chưa mở hoặc đã được ghi nhận.');
      const next = cloneState(state); next.seq++;
      next.decisions = { ...next.decisions, [action.challengeId]: action.choice };
      recordEvidence(next, 'DECISION_' + action.challengeId, option.label + ' — ' + option.consequence);
      return { state: next, accepted: true, message: option.consequence, event: { type: action.type, payload: { challengeId: action.challengeId, choice: action.choice } } };
    }
    case 'FORKLIFT_ENTER':
    case 'FORKLIFT_EXIT': {
      if (!state.transport || !['briefing','putaway'].includes(state.phase)) return reject(state, action.type, 'Luyện lái ở đầu ca hoặc vận chuyển ở bước Lưu kho.');
      const entering = action.type === 'FORKLIFT_ENTER';
      if (state.transport.vehicle.occupied === entering) return reject(state, action.type, 'Chế độ điều khiển đã được chuyển.');
      if (!entering && state.transport.vehicle.forkHeight > .3) return reject(state, action.type, 'Hạ càng trước khi rời xe.');
      const next=cloneState(state); next.seq++; next.transport!.vehicle.occupied=entering;
      return {state:next,accepted:true,message:entering?'Đã vào xe. WASD lái · R/F nâng hạ · G nhận/đặt · E rời xe.':'Đã rời xe an toàn.',event:{type:action.type,payload:{}}};
    }
    case 'PALLET_SCAN': {
      const p=state.transport?.pallets[action.palletId];
      if(!p || p.location!=='receiving' || state.transport?.vehicle.occupied) return reject(state,action.type,'Hãy đi bộ tới nhãn pallet tại khu nhập.');
      const next=cloneState(state);next.seq++;next.transport!.pallets[action.palletId].scanned=true;next.metrics.scansPerformed++;
      recordEvidence(next,'PALLET_SCAN',`Quét nhãn ${action.palletId}.`);
      return {state:next,accepted:true,message:'Đã quét nhãn. Đối chiếu số lượng trên WMS trước khi chuyển hàng.',event:{type:action.type,payload:{palletId:action.palletId}}};
    }
    case 'PALLET_LOAD':
    case 'PALLET_DROP': {
      const error=transportError(state,action.type==='PALLET_LOAD'?'load':'drop',action.palletId);
      if(error)return reject(state,action.type,error);
      const p=PALLETS.find(p=>p.id===action.palletId)!;
      let next=cloneState(state);
      if(action.type==='PALLET_DROP') {
        // The existing inventory reducer remains the single writer of stock counts.
        const legacy={...next,transport:undefined};
        const result=reduceSession(legacy,{type:'PUTAWAY',sku:p.sku,qty:p.qty,locationId:p.destination,isHold:p.hold});
        if(!result.accepted)return reject(state,action.type,result.message);
        next={...result.state,transport:next.transport};
        next.transport!.pallets[p.id].location='stored';next.transport!.vehicle.load=null;
      } else { next.seq++;next.transport!.pallets[p.id].location='forklift';next.transport!.vehicle.load=p.id; }
      recordEvidence(next,action.type,`${action.type==='PALLET_LOAD'?'Nhận':'Đặt'} ${p.id} → ${p.destination}.`);
      return {state:next,accepted:true,message:action.type==='PALLET_LOAD'?`Đã nhận ${p.id}. Đích: ${p.destination}.`:`Đã đặt đúng ${p.destination}; WMS đã cập nhật.`,event:{type:action.type,payload:{palletId:p.id,pose:{...state.transport!.vehicle}}}};
    }

    case 'EQUIPMENT_DECISION': {
      const task = EQUIPMENT_TASKS[action.equipment];
      if (!task || state.phase !== task.phase) return reject(state, action.type, 'Hãy thực hiện thiết bị trong đúng công đoạn: xe nâng ở Lưu kho, xe kéo ở Xuất hàng.');
      const step = task.steps[equipmentProgress(state, action.equipment)];
      if (!step || step.id !== action.step) return reject(state, action.type, 'Bước này đã hoàn thành hoặc chưa tới lượt.');
      if (action.choice !== step.correct) return reject(state, action.type, 'Phương án chưa bảo đảm an toàn hoặc kiểm soát hàng. Hãy đọc lại tình huống và thử phương án khác.');
      const next = cloneState(state);
      next.seq += 1;
      recordEvidence(next, `EQUIPMENT_${action.equipment}_${action.step}`, step.question + ' — ' + step.feedback);
      return { state: next, accepted: true, message: step.feedback, event: { type: action.type, payload: { ...action } } };
    }
    case 'SUBMIT_PRE_SURVEY': {
      const next = cloneState(state);
      next.seq += 1;
      next.preSurvey = action.answers;
      recordEvidence(next, 'PRE_SURVEY', 'Hoàn thành khảo sát trước trải nghiệm (6 câu).');
      return {
        state: next,
        accepted: true,
        message: 'Đã lưu khảo sát trước trải nghiệm.',
        event: { type: action.type, payload: { ...action.answers } },
      };
    }

    case 'TALK_NPC': {
      const next = cloneState(state);
      next.seq += 1;
      next.metrics.npcTalks += 1;
      if (action.npcId === 'supervisor') {
        next.tutorialFlags.talkedSupervisor = true;
      }
      recordEvidence(next, 'TALK_NPC', `Trao đổi nghiệp vụ với ${action.npcId}.`);
      return {
        state: next,
        accepted: true,
        message: 'Đã ghi nhận trao đổi với nhân sự kho.',
        event: { type: action.type, payload: { npcId: action.npcId } },
      };
    }

    case 'OPEN_WMS': {
      const next = cloneState(state);
      next.seq += 1;
      next.metrics.wmsOpens += 1;
      next.tutorialFlags.openedWms = true;
      return {
        state: next,
        accepted: true,
        message: 'Đã mở hệ thống quản lý kho (WMS).',
        event: { type: action.type, payload: {} },
      };
    }

    case 'SCAN': {
      const next = cloneState(state);
      next.seq += 1;
      next.metrics.scansPerformed += 1;
      next.lastScannedTarget = action.targetId;
      if (next.phase === 'briefing' && action.targetId === 'TEST-SKU-01') {
        next.tutorialFlags.testScanned = true;
      }
      recordEvidence(next, 'SCAN', `Quét mã ${action.targetId}${action.sku ? ` (${action.sku})` : ''}.`);
      return {
        state: next,
        accepted: true,
        message: `Đã quét mã ${action.targetId}.`,
        event: { type: action.type, payload: { targetId: action.targetId, sku: action.sku ?? null } },
      };
    }

    case 'RECEIVE_COUNT': {
      if (state.phase !== 'receiving') {
        return reject(state, action.type, 'Chỉ có thể kiểm đếm nhập hàng ở giai đoạn Nhập hàng (T1).');
      }
      if (!Number.isInteger(action.good) || !Number.isInteger(action.damaged) || action.good < 0 || action.damaged < 0) {
        return reject(state, action.type, 'Số lượng kiểm đếm phải là số nguyên không âm.');
      }
      const item = state.inventory[action.sku];
      if (!item || (item.inReceivingGood === 0 && item.inReceivingDamaged === 0)) {
        return reject(state, action.type, `Mã ${action.sku} không có trong lô nhập hôm nay.`);
      }
      if (action.good !== item.inReceivingGood || action.damaged !== item.inReceivingDamaged) {
        return reject(
          state,
          action.type,
          `Số liệu đối chiếu chưa khớp thực tế kiện hàng tại IN-01. Hãy kiểm tra kỹ số kiện đạt và số kiện rách/hỏng.`
        );
      }
      if (state.receivingManifest[action.sku].counted) return reject(state, action.type, 'Mã hàng này đã kiểm đếm.');
      const next = cloneState(state);
      next.seq += 1;
      const line = next.receivingManifest[action.sku];
      line.actualGood = action.good;
      line.actualDamaged = action.damaged;
      line.counted = true;
      if (action.damaged > 0 || action.good < line.expectedQty) {
        next.metrics.discrepanciesDetected += 1;
      }
      recordEvidence(
        next,
        'RECEIVE_COUNT',
        `Kiểm đếm ${action.sku}: ${action.good} đạt, ${action.damaged} hỏng (chứng từ ${line.expectedQty}).`
      );
      return {
        state: next,
        accepted: true,
        message: `Đã ghi nhận kiểm đếm ${action.sku}: ${action.good} đạt, ${action.damaged} cách ly.`,
        event: { type: action.type, payload: { sku: action.sku, good: action.good, damaged: action.damaged } },
      };
    }

    case 'PUTAWAY': {
      if (state.transport) return reject(state, action.type, 'Hãy quét nhãn và dùng xe nâng đưa pallet vào ô đích. WMS cập nhật sau khi đặt hàng.');
      if (state.phase !== 'putaway') {
        return reject(state, action.type, 'Chỉ có thể lưu kho sau khi hoàn thành kiểm đếm nhập hàng (T2).');
      }
      if (!Number.isInteger(action.qty) || action.qty <= 0) {
        return reject(state, action.type, 'Số lượng lưu kho phải là số nguyên dương.');
      }
      const item = state.inventory[action.sku];
      const line = state.receivingManifest[action.sku];
      if (action.isHold) {
        if (action.locationId !== 'HOLD-01') {
          return reject(state, action.type, 'Hàng lỗi/hư hỏng bắt buộc đưa vào khu cách ly HOLD-01, không đưa lên kệ bán.');
        }
        if (item.inReceivingDamaged < action.qty) {
          return reject(state, action.type, `Không đủ hàng lỗi chờ cách ly cho ${action.sku}.`);
        }
        const next = cloneState(state);
        next.seq += 1;
        next.inventory[action.sku].inReceivingDamaged -= action.qty;
        next.inventory[action.sku].hold += action.qty;
        next.receivingManifest[action.sku].holdMoved = next.inventory[action.sku].inReceivingDamaged === 0;
        recordEvidence(next, 'PUTAWAY_HOLD', `Cách ly ${action.qty} ${action.sku} vào HOLD-01.`);
        return {
          state: next,
          accepted: true,
          message: `Đã chuyển ${action.qty} ${action.sku} lỗi vào khu cách ly HOLD-01.`,
          event: { type: action.type, payload: { sku: action.sku, qty: action.qty, locationId: 'HOLD-01', isHold: true } },
        };
      }

      if (action.locationId !== item.shelfLocation) {
        return reject(
          state,
          action.type,
          `Sai vị trí kệ! ${action.sku} (${item.name}) quy định lưu tại kệ ${item.shelfLocation}.`
        );
      }
      if (item.inReceivingGood < action.qty) {
        return reject(state, action.type, `Số lượng chờ cất của ${action.sku} chỉ còn ${item.inReceivingGood}.`);
      }
      const next = cloneState(state);
      next.seq += 1;
      next.inventory[action.sku].inReceivingGood -= action.qty;
      next.inventory[action.sku].onHandGood += action.qty;
      if (next.inventory[action.sku].inReceivingGood === 0) {
        next.receivingManifest[action.sku].putawayDone = true;
      }
      recordEvidence(next, 'PUTAWAY_GOOD', `Lưu ${action.qty} ${action.sku} vào kệ ${action.locationId}.`);
      return {
        state: next,
        accepted: true,
        message: `Đã lưu ${action.qty} ${action.sku} vào kệ ${action.locationId}.`,
        event: { type: action.type, payload: { sku: action.sku, qty: action.qty, locationId: action.locationId } },
      };
    }

    case 'PICK_ITEM': {
      if (state.phase !== 'picking' && state.phase !== 'dispatch') {
        return reject(state, action.type, 'Chưa tới bước lấy hàng.');
      }
      const order = state.orders[action.orderId];
      if (!order) {
        return reject(state, action.type, `Không tìm thấy đơn ${action.orderId}.`);
      }
      if (!Number.isInteger(action.qty) || action.qty <= 0) {
        return reject(state, action.type, 'Số lượng lấy phải là số nguyên dương.');
      }
      const line = order.items.find((i) => i.sku === action.sku);
      if (!line) {
        return reject(state, action.type, `Đơn ${action.orderId} không yêu cầu mã ${action.sku}.`);
      }
      const expectedShelf = state.inventory[action.sku].shelfLocation;
      if (action.locationId !== expectedShelf) {
        return reject(state, action.type, `Mã ${action.sku} nằm ở kệ ${expectedShelf}, không phải ${action.locationId}.`);
      }
      if (line.picked + action.qty > line.qty) {
        return reject(state, action.type, `Vượt quá số lượng đơn yêu cầu (cần ${line.qty}, đã lấy ${line.picked}).`);
      }
      const available = getAvailableQty(state, action.sku);
      if (available < action.qty) {
        return reject(state, action.type, `Tồn khả dụng ${action.sku} không đủ (còn ${available}).`);
      }

      const next = cloneState(state);
      next.seq += 1;
      const nextOrder = next.orders[action.orderId];
      const nextLine = nextOrder.items.find((i) => i.sku === action.sku)!;
      nextLine.picked += action.qty;
      next.inventory[action.sku].reserved += action.qty;
      nextOrder.status = 'picking';
      if (state.rejectedAttempts.some((r) => r.phase === state.phase)) {
        next.metrics.errorsCorrected += 1;
      }
      recordEvidence(next, 'PICK_ITEM', `Lấy ${action.qty} ${action.sku} tại ${action.locationId} cho ${action.orderId}.`);
      return {
        state: next,
        accepted: true,
        message: `Đã lấy và giữ chỗ ${action.qty} ${action.sku} cho ${action.orderId}.`,
        event: { type: action.type, payload: { orderId: action.orderId, sku: action.sku, qty: action.qty } },
      };
    }

    case 'PACK_ORDER': {
      if (state.phase !== 'packing' && state.phase !== 'dispatch') {
        return reject(state, action.type, 'Chưa tới công đoạn đóng gói.');
      }
      const order = state.orders[action.orderId];
      if (!order) return reject(state, action.type, `Không tìm thấy đơn ${action.orderId}.`);
      if (order.status === 'packed' || order.status === 'dispatched') return reject(state, action.type, 'Đơn đã đóng gói hoặc bàn giao.');
      const allPicked = order.items.every((i) => i.picked === i.qty);
      if (!allPicked) {
        return reject(state, action.type, `Đơn ${action.orderId} chưa lấy đủ hàng, không thể đóng gói/xuất.`);
      }
      const next = cloneState(state);
      next.seq += 1;
      next.orders[action.orderId].status = 'packed';
      next.orders[action.orderId].packageType = action.packageType;
      next.orders[action.orderId].labelPrinted = true;
      recordEvidence(next, 'PACK_ORDER', `Đóng gói ${action.orderId} (${action.packageType}) và in nhãn vận đơn.`);
      return {
        state: next,
        accepted: true,
        message: `Đã đóng gói và dán nhãn cho đơn ${action.orderId}.`,
        event: { type: action.type, payload: { orderId: action.orderId, packageType: action.packageType } },
      };
    }

    case 'REPORT_EXCEPTION': {
      if (state.phase !== 'exception') {
        return reject(state, action.type, 'Chỉ xử lý ngoại lệ ở giai đoạn T5.');
      }
      const order = state.orders[action.orderId];
      if (action.orderId !== 'SO-103' || !order || order.exceptionReason) return reject(state, action.type, 'Chỉ báo cáo sai lệch SO-103 một lần.');
      const next = cloneState(state);
      next.seq += 1;
      next.orders[action.orderId].status = 'exception';
      next.orders[action.orderId].exceptionReason = action.reason;
      next.metrics.discrepanciesDetected += 1;
      recordEvidence(next, 'REPORT_EXCEPTION', `Báo cáo ngoại lệ ${action.orderId}: ${action.reason}`);
      return {
        state: next,
        accepted: true,
        message: `Đã ghi nhận báo cáo ngoại lệ cho ${action.orderId}.`,
        event: { type: action.type, payload: { orderId: action.orderId, reason: action.reason } },
      };
    }

    case 'RESOLVE_EXCEPTION': {
      if (!['hold_order', 'partial_dispatch'].includes(action.resolution)) return reject(state, action.type, 'Phương án không hợp lệ.');
      if (!state.orders[action.orderId]?.exceptionReason || state.orders[action.orderId]?.exceptionResolution) return reject(state, action.type, 'Cần báo cáo ngoại lệ trước; mỗi đơn chỉ xác nhận một phương án.');
      if (state.phase !== 'exception') {
        return reject(state, action.type, 'Chỉ xử lý ngoại lệ ở giai đoạn T5.');
      }
      const order = state.orders[action.orderId];
      if (!order) return reject(state, action.type, 'Đơn hàng không tồn tại.');
      const next = cloneState(state);
      next.seq += 1;
      next.orders[action.orderId].status = 'exception';
      next.orders[action.orderId].exceptionResolution = action.resolution;
      if (action.resolution === 'partial_dispatch') {
        const avail = getAvailableQty(next, 'NB-01');
        next.orders[action.orderId].proposedQty = { 'NB-01': avail };
      }
      recordEvidence(
        next,
        'RESOLVE_EXCEPTION',
        `Quyết định xử lý ${action.orderId}: ${action.resolution === 'hold_order' ? 'Giữ đơn chờ nhập bù' : 'Đề nghị giao 14 cuốn, chờ xác nhận người nhận; chưa xuất kho'}.`
      );
      return {
        state: next,
        accepted: true,
        message: 'Đã lưu phương án. Đề nghị giao một phần cần quản lý và người nhận xác nhận trước khi xuất kho.',
        event: { type: action.type, payload: { orderId: action.orderId, resolution: action.resolution } },
      };
    }

    case 'DISPATCH_ORDER': {
      if (state.phase !== 'dispatch') {
        return reject(state, action.type, 'Chỉ bàn giao xuất hàng tại giai đoạn T6.');
      }
      if (action.locationId !== 'OUT-01') {
        return reject(state, action.type, 'Cần mang đơn tới cửa xuất OUT-01 để bàn giao.');
      }
      const order = state.orders[action.orderId];
      if (!order) return reject(state, action.type, 'Đơn hàng không tồn tại.');
      if (order.status === 'dispatched') {
        return reject(state, action.type, `Đơn ${action.orderId} đã được bàn giao trước đó (chặn xuất trùng).`);
      }
      if (order.status !== 'packed') {
        return reject(state, action.type, `Đơn ${action.orderId} chưa được đóng gói và dán nhãn.`);
      }
      const next = cloneState(state);
      next.seq += 1;
      for (const line of order.items) {
        const inv = next.inventory[line.sku];
        if (inv.onHandGood < line.qty || inv.reserved < line.qty) {
          return reject(state, action.type, `Lỗi tồn kho khi xuất ${line.sku}.`);
        }
        inv.onHandGood -= line.qty;
        inv.reserved -= line.qty;
      }
      next.orders[action.orderId].status = 'dispatched';
      recordEvidence(next, 'DISPATCH_ORDER', `Bàn giao đơn ${action.orderId} tại OUT-01.`);
      return {
        state: next,
        accepted: true,
        message: `Đã bàn giao đơn ${action.orderId} thành công tại OUT-01.`,
        event: { type: action.type, payload: { orderId: action.orderId } },
      };
    }

    case 'USE_HINT': {
      if (action.phase !== state.phase || !Number.isInteger(action.level) || action.level < 1 || action.level > 3) return reject(state, action.type, 'Gợi ý không thuộc bước hiện tại.');
      const next = cloneState(state);
      next.seq += 1;
      next.metrics.hintsUsed += 1;
      recordEvidence(next, 'USE_HINT', `Dùng gợi ý mức ${action.level} ở bước ${state.phase}.`);
      return {
        state: next,
        accepted: true,
        message: 'Đã hiển thị gợi ý hỗ trợ.',
        event: { type: action.type, payload: { phase: action.phase, level: action.level } },
      };
    }

    case 'ADVANCE_PHASE': {
      const check = canAdvanceFromPhase(state);
      if (!check.ok && !action.assisted) {
        return reject(state, action.type, check.reason);
      }
      const next = cloneState(state);
      next.seq += 1;
      if (!check.ok && action.assisted) {
        next.metrics.assistedSkips += 1;
        recordEvidence(next, 'ASSISTED_ADVANCE', `Chuyển bước có hỗ trợ từ ${state.phase} sang ${check.nextPhase}.`);
      } else {
        recordEvidence(next, 'PHASE_COMPLETE', `Hoàn thành bước ${state.phase} → ${check.nextPhase}.`);
      }
      next.phase = check.nextPhase;
      if (check.nextPhase === 'completed') {
        next.completedAt = Date.now();
      }
      return {
        state: next,
        accepted: true,
        message: check.reason,
        event: { type: action.type, payload: { from: state.phase, to: check.nextPhase, assisted: !!action.assisted } },
      };
    }

    case 'SUBMIT_POST_AND_REFLECTION': {
      if (state.phase !== 'reflection') return reject(state, action.type, 'Chỉ tổng kết sau khi kết thúc các bước của ca.');
      const next = cloneState(state);
      next.seq += 1;
      next.postSurvey = action.postSurvey;
      next.knowledgeCheck = action.knowledgeCheck;
      next.reflection = action.reflection;
      next.phase = 'completed';
      next.completedAt = Date.now();
      recordEvidence(next, 'REFLECTION', 'Hoàn thành khảo sát sau trải nghiệm và tự phản tư cuối ca.');
      return {
        state: next,
        accepted: true,
        message: 'Đã lưu phản tư và tổng kết ca làm việc.',
        event: { type: action.type, payload: { careerInterestAfter: action.reflection.careerInterestAfter } },
      };
    }
  }
}
