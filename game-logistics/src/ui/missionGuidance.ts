import { GameState, Phase } from '../domain/types';

export interface MissionDisplay {
  stepLabel: string;
  title: string;
  instruction: string;
  progressPercent: number;
  hints: [string, string, string];
}

const PHASE_ORDER: Phase[] = [
  'briefing',
  'receiving',
  'putaway',
  'picking',
  'packing',
  'exception',
  'dispatch',
  'reflection',
  'completed',
];

export function getMissionDisplay(state: GameState, touch = false): MissionDisplay {
  const interact = touch ? 'nút Tương tác' : 'E';
  const idx = PHASE_ORDER.indexOf(state.phase);
  const progressPercent = Math.round((idx / (PHASE_ORDER.length - 1)) * 100);

  switch (state.phase) {
    case 'briefing':
      return {
        stepLabel: 'T0 · Nhận bàn giao ca',
        title: 'Làm quen văn phòng điều phối',
        instruction: touch
          ? 'Gặp Quản lý kho (Chú Hùng), mở WMS và quét thử kiện hàng mẫu bằng nút Tương tác.'
          : 'Gặp Quản lý kho (Chú Hùng), mở hệ thống WMS (phím Tab hoặc bàn máy tính) và quét thử kiện hàng mẫu.',
        progressPercent,
        hints: [
          'Nhắc mục tiêu: Hoàn thành 3 việc tại Vùng A trước khi ra khu nhập hàng.',
          'Chỉ vùng: Vùng A (Văn phòng điều phối) ngay nơi bạn đứng — nhìn vào Chú Hùng, máy tính hoặc thùng mở trên sàn.',
          `Thao tác: Tiến lại gần (dưới 2,5 m), hướng tâm ngắm vào đối tượng và nhấn ${interact}.`,
        ],
      };
    case 'receiving':
      return {
        stepLabel: 'T1 · Nhập hàng (IN-01)',
        title: 'Kiểm đếm & phát hiện hàng lỗi',
        instruction: 'Đi tới Vùng B (IN-01), hỏi Anh Tuấn kiểm hàng hoặc tự kiểm đếm, sau đó nhập số lượng đạt & lỗi trên WMS.',
        progressPercent,
        hints: [
          'Nhắc mục tiêu: Ghi nhận đúng số kiện đạt và số kiện hư hỏng cho NB-01 và BT-02.',
          'Chỉ vùng: Vùng B nằm ở phía Đông Vùng A (bảng xanh "B. NHẬP HÀNG & KIỂM ĐẾM").',
          `Thao tác: Dùng ${interact} ở Anh Tuấn hoặc Trạm IN-01, rồi mở tab "Nhập hàng" trong WMS để nhập 9 đạt / 1 hỏng (NB-01) và 6 đạt / 0 hỏng (BT-02).`,
        ],
      };
    case 'putaway':
      return {
        stepLabel: 'T2 · Lưu kho & Cách ly',
        title: 'Cất hàng vào đúng vị trí kệ',
        instruction: state.transport
          ? `Đi bộ đến khu nhập và dùng ${interact} để quét nhãn pallet. Kiểm tra xe nâng ở giữa kho, rồi chuyển pallet đến ô sàn A01, B01 và HOLD-01 theo nhãn.`
          : 'Đưa 9 NB-01 đạt đến A01, 6 BT-02 đến B01 và 1 NB-01 lỗi đến khu cách ly HOLD-01 trong tab Nhập hàng.',
        progressPercent,
        hints: [
          'Nhắc mục tiêu: Không đưa hàng lỗi vào tồn khả dụng; mỗi SKU có kệ quy định riêng.',
          'Chỉ vùng: Vùng C (giữa kho) có kệ A01, B01, C01; Vùng D (bên phải) là khu cách ly HOLD-01.',
          state.transport
            ? (touch
              ? 'Thao tác: Dùng Tương tác để quét nhãn khi đi bộ và lên xe sau khi kiểm tra. Dùng cần để lái. Giữ Hạ, đưa đầu càng sát mặt nhãn rồi bấm Nhận / đặt. Đến đúng ô sàn, hạ càng và bấm Nhận / đặt lần nữa.'
              : 'Thao tác: Quét nhãn khi đi bộ (E), rồi nhấn E vào xe sau khi kiểm tra. Lái bằng WASD hoặc phím mũi tên. Hạ càng bằng F, đưa đầu càng sát mặt nhãn và nhấn G để nhận. Đến đúng ô sàn, hạ càng và nhấn G để đặt.')
            : 'Thao tác: Mở WMS → tab "Nhập hàng" → chọn vị trí A01, B01 hoặc HOLD-01 theo lô rồi xác nhận cất hàng.',
        ],
      };
    case 'picking':
      return {
        stepLabel: 'T3 · Lấy hàng (SO-101)',
        title: 'Soạn hàng cho đơn SO-101',
        instruction: 'Đơn SO-101 cần 6 NB-01 (kệ A01) và 4 BT-02 (kệ B01). Hãy tới kệ hoặc dùng tab Đơn hàng trên WMS để lấy đúng số lượng.',
        progressPercent,
        hints: [
          'Nhắc mục tiêu: Lấy đủ 6 NB-01 và 4 BT-02 cho đơn SO-101.',
          'Chỉ vùng: Kệ A01 và B01 nằm ở Vùng C (giữa kho).',
          `Thao tác: Dùng ${interact} tại kệ A01/B01, hoặc mở WMS → tab "Đơn hàng" → bấm Lấy hàng đúng SKU.`,
        ],
      };
    case 'packing':
      return {
        stepLabel: 'T4 · Đóng gói (PACK-01)',
        title: 'Đóng gói & in nhãn SO-101',
        instruction: 'Di chuyển tới Vùng E (bàn PACK-01), kiểm tra đủ hàng của SO-101, chọn thùng phù hợp và in nhãn vận đơn.',
        progressPercent,
        hints: [
          'Nhắc mục tiêu: Đóng gói hoàn chỉnh đơn SO-101.',
          'Chỉ vùng: Vùng E nằm ở góc Tây Nam (băng chuyền dài & bàn đóng gói).',
          `Thao tác: Dùng ${interact} tại bàn PACK-01 hoặc mở WMS → tab "Đơn hàng" → Đóng gói SO-101.`,
        ],
      };
    case 'exception':
      return {
        stepLabel: 'T5 · Xử lý ngoại lệ (SO-103)',
        title: 'Thiếu tồn kho cho đơn khẩn SO-103',
        instruction: 'SO-103 cần 15 NB-01 nhưng tồn khả dụng chỉ còn 14. Trao đổi Chú Hùng và chọn phương án xử lý trên WMS.',
        progressPercent,
        hints: [
          'Nhắc mục tiêu: Ghi nhận thiếu 1 NB-01 và chọn giữ đơn hoặc giao một phần (không tự ý sửa số tồn).',
          'Chỉ vùng: Vùng A (Chú Hùng) hoặc mở WMS → tab "Ngoại lệ & Bàn giao".',
          'Thao tác: Mở WMS → tab "Ngoại lệ & Bàn giao" → Báo cáo thiếu hàng → Chọn phương án xử lý.',
        ],
      };
    case 'dispatch':
      return {
        stepLabel: 'T6 · Bàn giao xuất hàng (OUT-01)',
        title: 'Hoàn tất SO-102 và xuất kho',
        instruction: `Dùng ${interact} để kiểm tra xe kéo điện giữa kho. Lấy và đóng gói SO-102 (5 PN-03 tại kệ C01), rồi bàn giao SO-101 và SO-102 tại OUT-01 (Vùng F).`,
        progressPercent,
        hints: [
          'Nhắc mục tiêu: Xuất đủ SO-101 và SO-102 tại cửa OUT-01.',
          'Chỉ vùng: Kệ C01 ở Vùng C; cửa xuất OUT-01 và xe tải ở góc Đông Nam (Vùng F).',
          'Thao tác: Trong WMS tab "Đơn hàng" lấy & đóng gói SO-102, rồi tới OUT-01 (hoặc tab Ngoại lệ & Bàn giao) để bàn giao.',
        ],
      };
    case 'reflection':
      return {
        stepLabel: 'T7 · Tổng kết & Phản tư',
        title: 'Hoàn thành ca làm việc',
        instruction: 'Hoàn thành khảo sát sau trải nghiệm và tự phản tư để xem báo cáo hành vi nghề nghiệp.',
        progressPercent,
        hints: [
          'Nhắc mục tiêu: Trả lời trung thực cảm nhận cá nhân.',
          'Chỉ vùng: Bấm nút "Hoàn thành ca & Phản tư" trên màn hình.',
          'Thao tác: Điền khảo sát ngắn và bấm Gửi để xem báo cáo.',
        ],
      };
    case 'completed':
      return {
        stepLabel: 'Hoàn tất ca làm việc',
        title: 'Đã xuất báo cáo trải nghiệm',
        instruction: 'Bạn có thể xem lại báo cáo hoặc chơi lại ca mới.',
        progressPercent: 100,
        hints: ['Ca làm việc đã hoàn tất.', 'Bạn có thể mở lại báo cáo.', 'Bấm Chơi lại nếu muốn thử phương án khác.'],
      };
  }
}
