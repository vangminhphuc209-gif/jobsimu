import { GameState, Phase } from './types';
import { equipmentProgress } from './equipment';

/** Completion points, not a psychometric scale. Milestones are bounded: repeated actions earn nothing. */
export function buildMissionScore(s: GameState) {
  const evidence = (type: string) => s.evidence.filter(e => e.type === type).map(e => e.id);
  const phaseDone = (phase: Phase) => s.evidence.some(e => e.type === 'PHASE_COMPLETE' && e.phase === phase);
  const definitions: [string, Phase, number, boolean, string[]][] = [
    ['Kiểm đếm và đối chiếu', 'receiving', 15, s.receivingManifest['NB-01'].counted && s.receivingManifest['BT-02'].counted, evidence('RECEIVE_COUNT')],
    ['Lưu kho và cách ly hàng lỗi', 'putaway', 15, s.receivingManifest['NB-01'].putawayDone && s.receivingManifest['NB-01'].holdMoved && s.receivingManifest['BT-02'].putawayDone, [...evidence('PUTAWAY_GOOD'), ...evidence('PUTAWAY_HOLD')]],
    ['Lấy đúng hàng theo đơn', 'picking', 15, s.orders['SO-101'].items.every(i => i.picked === i.qty), evidence('PICK_ITEM')],
    ['Đóng gói và dán nhãn', 'packing', 10, !!s.orders['SO-101'].labelPrinted, evidence('PACK_ORDER')],
    ['Báo cáo và đề xuất xử lý thiếu hàng', 'exception', 15, !!s.orders['SO-103'].exceptionReason && !!s.orders['SO-103'].exceptionResolution, [...evidence('REPORT_EXCEPTION'), ...evidence('RESOLVE_EXCEPTION')]],
    ['Bàn giao đủ hai đơn', 'dispatch', 10, ['SO-101', 'SO-102'].every(id => s.orders[id].status === 'dispatched'), evidence('DISPATCH_ORDER')],
    ['Chuẩn bị xe nâng an toàn', 'putaway', 10, equipmentProgress(s, 'forklift') === 3, s.evidence.filter(e => e.type.startsWith('EQUIPMENT_forklift_')).map(e => e.id)],
    ['Điều phối xe kéo điện', 'dispatch', 10, equipmentProgress(s, 'tug') === 3, s.evidence.filter(e => e.type.startsWith('EQUIPMENT_tug_')).map(e => e.id)],
  ];
  const tasks = definitions.map(([label, phase, max, done, evidenceIds]) => ({
    label, max, points: done && evidenceIds.length > 0 ? max : 0,
    status: done && evidenceIds.length > 0 ? 'Hoàn thành' : s.evidence.some(e => e.type === 'ASSISTED_ADVANCE' && e.phase === phase) ? 'Đã bỏ qua có hỗ trợ' : 'Chưa hoàn thành',
    evidenceIds,
  }));
  const total = tasks.reduce((n, t) => n + t.points, 0);
  const completed = tasks.filter(t => t.points > 0).length;
  const sufficient = s.phase === 'completed' && completed >= 6 && !!s.postSurvey && !!s.reflection;
  const interest = s.postSurvey?.interestLevel ?? null;
  const exploration = !sufficient ? 'Chưa đủ dữ liệu để nhận xét hướng khám phá nghề.'
    : interest! >= 4 ? 'Bạn bày tỏ hứng thú với công việc và đã hoàn thành phần lớn nhiệm vụ. Có cơ sở để tiếp tục khám phá nghề kho vận qua trải nghiệm thực tế có hướng dẫn.'
    : interest! <= 2 ? 'Bạn đã trải nghiệm phần lớn nhiệm vụ nhưng tự báo cáo ít hứng thú. Hãy thử thêm điều phối vận tải hoặc quản lý đơn hàng để so sánh.'
    : 'Hứng thú của bạn đang ở mức trung bình. Nên thử ca khác và trao đổi với người làm nghề trước khi lựa chọn.';
  return { total, max: 100, tasks, completed, exploration,
    retries: s.rejectedAttempts.filter(a => !['ADVANCE_PHASE', 'OPEN_WMS', 'SCAN'].includes(a.actionType)).length,
    hints: s.metrics.hintsUsed, assistedSkips: s.metrics.assistedSkips,
    independentPhases: ['receiving', 'putaway', 'picking', 'packing', 'exception', 'dispatch'].filter(p => phaseDone(p as Phase)).length,
    strengths: tasks.filter(t => t.points > 0).map(t => t.label),
    practice: tasks.filter(t => t.points === 0).map(t => t.label),
  };
}
