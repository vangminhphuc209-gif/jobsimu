import { buildMissionScore } from './missionScore';
import { GameState } from './types';

export type RubricStatus = 'observed' | 'assisted' | 'not_observed';

export interface RubricIndicator {
  id: string;
  label: string;
  status: RubricStatus;
  evidenceIds: string[];
  explanation: string;
}

export interface CareerReport {
  reportVersion: string;
  missionScore: ReturnType<typeof buildMissionScore>;
  disclaimer: string;
  indicators: RubricIndicator[];
  orderSummary: {
    id: string;
    status: string;
    detail: string;
  }[];
  selfReported: {
    preInterest: number | null;
    postInterest: number | null;
    reflection: GameState['reflection'];
  };
  furtherLearning: string[];
}

export function buildCareerReport(state: GameState): CareerReport {
  const byType = (type: string) => state.evidence.filter((e) => e.type === type).map((e) => e.id);

  const receiveIds = byType('RECEIVE_COUNT');
  const holdIds = byType('PUTAWAY_HOLD');
  const pickIds = byType('PICK_ITEM');
  const packIds = byType('PACK_ORDER');
  const exceptionReportIds = byType('REPORT_EXCEPTION');
  const exceptionResolutionIds = byType('RESOLVE_EXCEPTION');
  const exceptionIds = [...exceptionReportIds, ...exceptionResolutionIds];
  const dispatchIds = byType('DISPATCH_ORDER');
  const reflectionIds = byType('REFLECTION');
  const assistedIds = byType('ASSISTED_ADVANCE');
  const supportIn = (...phases: string[]) => state.evidence.filter(e => phases.includes(e.phase) && ['USE_HINT', 'ASSISTED_ADVANCE'].includes(e.type)).map(e => e.id);

  const indicators: RubricIndicator[] = [
    {
      id: 'cross-check',
      label: 'Đối chiếu chứng từ & phát hiện sai lệch',
      status: receiveIds.length >= 2 && holdIds.length > 0 ? (supportIn('receiving','putaway').length ? 'assisted' : 'observed') : 'not_observed',
      evidenceIds: [...receiveIds, ...holdIds],
      explanation:
        receiveIds.length > 0
          ? `Bạn đã kiểm đếm lô nhập, ghi nhận thiếu/lỗi và cách ly ${state.inventory['NB-01'].hold} kiện NB-01 vào HOLD-01.`
          : 'Chưa ghi nhận thao tác đối chiếu chứng từ nhập hàng.',
    },
    {
      id: 'process-compliance',
      label: 'Tuân thủ quy trình kho (Putaway → Picking → Packing → Dispatch)',
      status:
        pickIds.length > 0 && packIds.length > 0 && dispatchIds.length >= 2
          ? supportIn('putaway','picking','packing','dispatch').length > 0
            ? 'assisted'
            : 'observed'
          : 'not_observed',
      evidenceIds: [...pickIds, ...packIds, ...dispatchIds],
      explanation:
        dispatchIds.length >= 2
          ? `Đã hoàn thành lấy hàng, đóng gói và bàn giao ${dispatchIds.length} đơn hợp lệ tại OUT-01.`
          : 'Quy trình xuất hàng chưa hoàn tất đầy đủ các chặng.',
    },
    {
      id: 'exception-handling',
      label: 'Xử lý tình huống thiếu tồn kho (SO-103)',
      status: exceptionReportIds.length > 0 && exceptionResolutionIds.length > 0 ? (supportIn('exception').length ? 'assisted' : 'observed') : 'not_observed',
      evidenceIds: exceptionIds,
      explanation:
        state.orders['SO-103']?.exceptionResolution === 'partial_dispatch'
          ? 'Đã phát hiện thiếu 1 NB-01 và đề nghị giao 14 cuốn. Cần xác nhận của quản lý và người nhận; chưa xuất kho.'
          : state.orders['SO-103']?.exceptionResolution === 'hold_order'
            ? 'Đã phát hiện thiếu 1 NB-01 và chọn giữ đơn chờ bổ sung tồn kho.'
            : 'Chưa xử lý xong ngoại lệ đơn SO-103.',
    },
    {
      id: 'reflection',
      label: 'Tự phản tư về trải nghiệm nghề nghiệp',
      status: reflectionIds.length > 0 ? 'observed' : 'not_observed',
      evidenceIds: reflectionIds,
      explanation:
        reflectionIds.length > 0
          ? 'Bạn đã tự nhìn nhận điểm thú vị, khó khăn và mức độ quan tâm sau ca làm việc.'
          : 'Chưa hoàn thành phần tự phản tư cuối ca.',
    },
  ];

  return {
    reportVersion: 'logistics-report-v3',
    missionScore: buildMissionScore(state),
    disclaimer:
      'Báo cáo này ghi nhận hành vi quan sát được trong một ca mô phỏng ngắn để hỗ trợ học sinh tìm hiểu nghề Vận hành kho & Điều phối đơn hàng. Đây KHÔNG phải kết luận đánh giá năng lực hay phần trăm phù hợp nghề.',
    indicators,
    orderSummary: Object.values(state.orders).map((o) => ({
      id: o.id,
      status: o.status,
      detail:
        o.id === 'SO-103'
          ? o.exceptionResolution === 'partial_dispatch'
            ? 'Đề nghị giao 14 NB-01, chờ xác nhận; chưa xuất kho'
            : o.exceptionResolution === 'hold_order'
              ? 'Xử lý ngoại lệ: Giữ đơn chờ nhập bù'
              : 'Đang chờ xử lý ngoại lệ thiếu hàng'
          : o.status === 'dispatched'
            ? 'Đã đóng gói và bàn giao tại OUT-01'
            : `Trạng thái hiện tại: ${o.status}`,
    })),
    selfReported: {
      preInterest: state.preSurvey?.interestLevel ?? null,
      postInterest: state.postSurvey?.interestLevel ?? null,
      reflection: state.reflection,
    },
    furtherLearning: [
      'Tìm hiểu nguyên tắc FIFO / FEFO trong quản lý tồn kho thực tế.',
      'Tìm hiểu vai trò của hệ thống WMS (Warehouse Management System) và mã vạch GS1.',
      'Phân biệt các vị trí trong chuỗi cung ứng: Nhân viên kho, Điều phối vận tải, Thu mua, Chăm sóc đơn hàng.',
    ],
  };
}
