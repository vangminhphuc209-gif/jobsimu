import { GameState } from './types';

export const EQUIPMENT_TASKS = {
  forklift: {
    label: 'Xe nâng — chuẩn bị chuyển pallet', phase: 'putaway',
    steps: [
      { id: 'inspect', question: 'Càng nâng có vết nứt. Bạn xử lý thế nào?', options: [['continue', 'Dùng tạm vì pallet nhẹ'], ['isolate', 'Ngừng sử dụng, báo bảo trì và yêu cầu xe thay thế']], correct: 'isolate', feedback: 'Thiết bị lỗi cần được cách ly. Trong tình huống tiếp theo, bảo trì đã bàn giao xe thay thế đạt kiểm tra.' },
      { id: 'plan', question: 'Pallet 600 kg, xe thay thế có tải cho phép 500 kg theo tình huống. Chọn phương án nào?', options: [['split', 'Yêu cầu chia tải hoặc thiết bị có tải cho phép phù hợp'], ['overload', 'Nâng nhanh một lần để kịp ca']], correct: 'split', feedback: 'Đã yêu cầu chia tải; tình huống tiếp theo sử dụng pallet trong giới hạn tải cho phép.' },
      { id: 'release', question: 'Có người đi vào tuyến vận chuyển. Bạn ra hiệu cho người vận hành thế nào?', options: [['go', 'Tiếp tục vì người đi bộ sẽ tránh'], ['stop', 'Dừng, chờ tuyến trống rồi mới cho phép vận chuyển']], correct: 'stop', feedback: 'Đã hoàn thành chuẩn bị chuyển pallet an toàn. Đây là quyết định điều phối mô phỏng, không phải thực hành lái xe.' },
    ],
  },
  tug: {
    label: 'Xe kéo điện — chuẩn bị đưa hàng ra cửa xuất', phase: 'dispatch',
    steps: [
      { id: 'inspect', question: 'Chốt nối rơ-moóc chưa khóa. Bạn làm gì?', options: [['lock', 'Dừng, yêu cầu khóa chốt và kiểm tra lại'], ['move', 'Kéo chậm để kiểm tra trong lúc chạy']], correct: 'lock', feedback: 'Đã xác nhận chốt nối được kiểm tra lại trước khi điều phối.' },
      { id: 'plan', question: 'Đơn chưa dán nhãn đang nằm cạnh đơn đã đóng gói. Chọn hàng nào để tập kết?', options: [['all', 'Gom tất cả để tiết kiệm chuyến'], ['labelled', 'Chỉ tập kết đơn đã kiểm tra và dán nhãn']], correct: 'labelled', feedback: 'Đơn chưa hoàn tất được giữ lại ở khu đóng gói.' },
      { id: 'release', question: 'Lối tắt đi xuyên khu cách ly hàng lỗi. Bạn chọn tuyến nào?', options: [['route', 'Theo tuyến vận chuyển được đánh dấu, tránh khu cách ly'], ['shortcut', 'Đi lối tắt khi ít người']], correct: 'route', feedback: 'Đã hoàn thành kế hoạch tập kết. Tiếp tục bàn giao đơn tại cửa xuất trên WMS.' },
    ],
  },
} as const;
export type EquipmentId = keyof typeof EQUIPMENT_TASKS;
export function equipmentProgress(state: GameState, id: EquipmentId): number {
  return EQUIPMENT_TASKS[id].steps.filter(step => state.evidence.some(e => e.type === `EQUIPMENT_${id}_${step.id}`)).length;
}
