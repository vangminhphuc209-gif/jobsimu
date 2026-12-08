import type { Phase } from './types';

/** Optional practice: tradeoffs are recorded, never turned into career-fit points. */
export const DECISION_CHALLENGES: Record<string, { phase: Phase; title: string; situation: string; options: Record<string, { label: string; consequence: string }> }> = {
  packaging: {
    phase: 'packing', title: 'Cân nhắc vật tư đóng gói',
    situation: 'Đơn gồm sổ tay và bình nước. Thùng vừa cần chèn bảo vệ; thùng lớn dùng nhiều vật tư hơn. Bạn đề xuất cách nào trước khi đóng gói?',
    options: {
      fitted: { label: 'Thử thùng vừa và kiểm tra lớp chèn', consequence: 'Giảm khoảng trống và vật tư; cần kiểm tra bình nước không va vào sổ trước khi dán nhãn.' },
      spacious: { label: 'Dùng thùng lớn và chèn đầy khoảng trống', consequence: 'Dễ bố trí hàng nhưng tốn vật tư và thể tích vận chuyển; cần ghi nhận để tối ưu ở ca sau.' },
    },
  },
  priority: {
    phase: 'exception', title: 'Trao đổi về đơn thiếu',
    situation: 'Đơn sự kiện cần 15 cuốn, chỉ còn 14. Người nhận cần biết thời gian và phương án trước khi quyết định. Bạn chuẩn bị thông tin gì?',
    options: {
      partial: { label: 'Đề nghị 14 cuốn trước, xác nhận chi phí chuyến bổ sung', consequence: 'Có thể đáp ứng một phần nhu cầu sớm; cần người nhận chấp thuận và quản lý duyệt chi phí. Chưa được xuất đơn.' },
      wait: { label: 'Đề nghị chờ đủ hàng, xác minh thời gian bổ sung', consequence: 'Tránh chia đơn và thêm chuyến; có nguy cơ trễ sự kiện. Cần người nhận xác nhận có thể chờ.' },
    },
  },
  handover: {
    phase: 'dispatch', title: 'Bàn giao thông tin cho ca sau',
    situation: 'SO-101 và SO-102 đã chuẩn bị giao; SO-103 còn chờ xác nhận. Bạn tổ chức bàn giao thế nào?',
    options: {
      written: { label: 'Ghi trạng thái, người phụ trách và việc còn chờ vào WMS', consequence: 'Ca sau có thể tra cứu thông tin; cần xác nhận họ đã đọc phần việc đang chờ để tránh bỏ sót.' },
      joint: { label: 'Trao đổi trực tiếp rồi cùng xác nhận ghi chép trên WMS', consequence: 'Dễ làm rõ câu hỏi ngay nhưng cần bố trí thời gian hai ca; bản ghi vẫn là căn cứ theo dõi.' },
    },
  },
};
