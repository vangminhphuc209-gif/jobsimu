import { GameState } from '../domain/types';

export interface NpcDialogue {
  name: string;
  role: string;
  message: string;
  tip: string;
}

export function getNpcDialogue(npcId: string, state: GameState): NpcDialogue {
  if (npcId === 'supervisor') {
    if (state.phase === 'briefing') {
      return {
        name: 'Chú Hùng',
        role: 'Quản lý kho — Trung tâm Bình An',
        message: 'Chào em! Hôm nay ca của chúng ta có 1 lô nhập hàng tại IN-01 (Vùng B) và 3 đơn xuất (SO-101, SO-102, SO-103). Trước khi bắt đầu, em hãy mở hệ thống WMS (phím Tab) và quét thử kiện hàng mẫu ngay bên cạnh để làm quen nhé.',
        tip: 'Mỗi thao tác trong kho cần khớp giữa thực tế và số liệu trên WMS.',
      };
    }
    if (state.phase === 'exception') {
      return {
        name: 'Chú Hùng',
        role: 'Quản lý kho — Trung tâm Bình An',
        message: 'Chú đã xem báo cáo 1 cuốn NB-01 bị rách ở HOLD-01. Vì vậy tồn khả dụng chỉ còn 14 cuốn, không đủ 15 cuốn cho đơn khẩn SO-103. Em tuyệt đối không được tự ý sửa số tồn — hãy mở WMS chọn phương án giao trước 14 cuốn + hẹn bù 1, hoặc giữ đơn chờ đợt nhập sau.',
        tip: 'Trong Logistics, trung thực số liệu quan trọng hơn việc cố xuất cho đủ bằng mọi giá.',
      };
    }
    return {
      name: 'Chú Hùng',
      role: 'Quản lý kho — Trung tâm Bình An',
      message: `Em đang làm tốt ở bước "${state.phase}". Hãy kiểm tra bảng nhiệm vụ ở góc trên bên trái hoặc mở WMS nếu cần đối chiếu mã vị trí.`,
      tip: 'Luôn kiểm tra kỹ SKU và số lượng trước khi xác nhận.',
    };
  }

  if (npcId === 'worker') {
    return {
      name: 'Anh Tuấn',
      role: 'Nhân viên kiểm hàng — Khu IN-01',
      message: 'Anh vừa bốc dỡ xong lô nhập từ xe tải: Sổ tay (NB-01) trên phiếu ghi 10 cuốn nhưng thực tế chỉ có 9 cuốn nguyên vẹn và 1 cuốn bị rách bìa do thấm nước. Bình nước (BT-02) đủ 6 bình nguyên vẹn. Em nhập đúng số liệu này vào tab Nhập hàng trên WMS nhé!',
      tip: 'Hàng lỗi bắt buộc tách sang khu HOLD-01, không trộn vào hàng bán.',
    };
  }

  return {
    name: 'Chị Lan',
    role: 'Nhân viên giao nhận — Cửa OUT-01',
    message: 'Xe giao hàng đã sẵn sàng ở cửa OUT-01. Khi nào đơn SO-101 và SO-102 đã lấy đủ hàng, đóng gói và dán nhãn tại PACK-01, em xác nhận bàn giao để chị xuất phát đúng giờ nhé.',
    tip: 'Kiểm tra đúng mã đơn và nhãn vận đơn trước khi bàn giao.',
  };
}
