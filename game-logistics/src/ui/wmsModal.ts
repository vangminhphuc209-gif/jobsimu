import { mountReceivingConveyor } from './receivingConveyorPanel';
import type { ConveyorWorkbench } from './receivingConveyorPanel';
import { getAvailableQty } from '../domain/scenarioData';
import { packingEstimate } from '../domain/packingWorkbench';
import { DECISION_CHALLENGES } from '../domain/decisionChallenges';
import { getMissionDisplay } from './missionGuidance';
import { canAdvanceFromPhase } from '../domain/sessionReducer';
import { GameAction, GameState, LocationId, OrderRecord, SkuId } from '../domain/types';

export type WmsTab = 'overview' | 'receiving' | 'inventory' | 'orders' | 'exception';

const packageName: Record<NonNullable<OrderRecord['packageType']>, string> = {
  'small-box': 'Thùng nhỏ',
  'medium-box': 'Thùng vừa',
  'large-box': 'Thùng lớn',
};

export function renderWmsContent(
  container: HTMLElement,
  state: GameState,
  activeTab: WmsTab,
  onTabChange: (tab: WmsTab) => void,
  dispatch: (action: GameAction) => void,
  onClose: () => void,
  touch = false,
  conveyor?: ConveyorWorkbench
): void {
  const advanceCheck = canAdvanceFromPhase(state);

  const tabs: [WmsTab, string][] = [
    ['overview', 'Tổng quan'],
    ['receiving', 'Nhập & Cất hàng'],
    ['inventory', 'Tồn kho'],
    ['orders', 'Đơn hàng'],
    ['exception', 'Ngoại lệ & Bàn giao'],
  ];
  const tabsHtml = `
    <nav class="wms-tabs" aria-label="Các mục quản lý kho">
      ${tabs.map(([id, label]) => `<button class="wms-tab ${activeTab === id ? 'active' : ''}" data-tab="${id}" aria-pressed="${activeTab === id}">${label}</button>`).join('')}
    </nav>
  `;

  let bodyHtml = '';

  if (activeTab === 'overview') {
    const tFlags = state.tutorialFlags;
    bodyHtml = `
      <div class="card-box">
        <strong>Trạng thái ca làm việc:</strong> <span class="badge badge-warn">${getMissionDisplay(state).stepLabel}</span>
        <p style="margin:6px 0 0;color:#cbd5e1;">
          ${advanceCheck.ok ? '✅ Đủ điều kiện chuyển sang bước tiếp theo.' : `⏳ ${advanceCheck.reason}`}
        </p>
        <div style="margin-top:10px;display:flex;gap:8px;flex-wrap:wrap;">
          <button class="btn btn-primary" id="wms-advance-btn">${advanceCheck.ok ? 'Chuyển sang bước tiếp theo →' : 'Kiểm tra điều kiện chuyển bước'}</button>
          ${!advanceCheck.ok && state.phase !== 'reflection' && state.phase !== 'completed' ? `<button class="btn" id="wms-assisted-btn" title="Ghi nhận là hoàn thành có hỗ trợ">Bỏ qua bước này (Có hỗ trợ)</button>` : ''}
        </div>
      </div>
      <div class="card-box">
        <strong>Checklist đầu ca (T0):</strong>
        <ul style="margin:6px 0 0 18px;padding:0;color:#cbd5e1;">
          <li>${tFlags.talkedSupervisor ? '✅' : '⬜'} Trao đổi Quản lý kho (Chú Hùng - Vùng A)</li>
          <li>${tFlags.openedWms ? '✅' : '⬜'} Mở hệ thống WMS</li>
          <li>${tFlags.testScanned ? '✅' : '⬜'} Quét thử kiện hàng mẫu (Vùng A)</li>
        </ul>
      </div>
      <div class="card-box">
        <strong>Số liệu nhanh:</strong> Quét mã: <b>${state.metrics.scansPerformed}</b> · Phát hiện sai lệch: <b>${state.metrics.discrepanciesDetected}</b> · Gợi ý đã dùng: <b>${state.metrics.hintsUsed}</b>
      </div>
    `;
  } else if (activeTab === 'receiving') {
    const nb = state.receivingManifest['NB-01'];
    const bt = state.receivingManifest['BT-02'];
    const invNb = state.inventory['NB-01'];
    const invBt = state.inventory['BT-02'];

    bodyHtml = `
      <div class="card-box">
        <strong>1. Kiểm đếm lô nhập tại IN-01 (Giai đoạn T1)</strong>
        <p style="color:#94a3b8;font-size:12px;margin:4px 0 8px;">Đối chiếu chứng từ với hàng thực tế tại khu IN-01 (Vùng B).</p>
        <table class="wms-table">
          <thead><tr><th>SKU</th><th>Tên hàng</th><th>Chứng từ</th><th>Đạt thực tế</th><th>Lỗi/Hỏng</th><th>Thao tác</th></tr></thead>
          <tbody>
            <tr>
              <td><b>NB-01</b></td><td>Sổ tay</td><td>${nb.expectedQty}</td>
              <td>${nb.counted ? nb.actualGood : `<input type="number" min="0" id="rec-nb-good" value="0" style="width:72px">`}</td>
              <td>${nb.counted ? nb.actualDamaged : `<input type="number" min="0" id="rec-nb-dmg" value="0" style="width:72px">`}</td>
              <td>${nb.counted ? '<span class="badge badge-ok">Đã kiểm</span>' : `<button class="btn btn-primary" id="btn-rec-nb">Xác nhận</button>`}</td>
            </tr>
            <tr>
              <td><b>BT-02</b></td><td>Bình nước</td><td>${bt.expectedQty}</td>
              <td>${bt.counted ? bt.actualGood : `<input type="number" min="0" id="rec-bt-good" value="0" style="width:72px">`}</td>
              <td>${bt.counted ? bt.actualDamaged : `<input type="number" min="0" id="rec-bt-dmg" value="0" style="width:72px">`}</td>
              <td>${bt.counted ? '<span class="badge badge-ok">Đã kiểm</span>' : `<button class="btn btn-primary" id="btn-rec-bt">Xác nhận</button>`}</td>
            </tr>
          </tbody>
        </table>
      </div>
      <div class="card-box">
        <strong>2. Lưu kho & Cách ly (Giai đoạn T2)</strong>
        <p style="color:#94a3b8;font-size:12px;margin:4px 0 8px;">Chuyển hàng đạt lên đúng kệ quy định (A01/B01); hàng hỏng đưa vào HOLD-01.</p>
        <table class="wms-table">
          <thead><tr><th>Lô hàng</th><th>Chờ xử lý</th><th>Chọn vị trí</th><th>Thao tác</th></tr></thead>
          <tbody>
            <tr>
              <td>NB-01 (Đạt)</td><td>${invNb.inReceivingGood}</td>
              <td><select id="put-nb-loc"><option value="A01">Kệ A01</option><option value="B01">Kệ B01</option><option value="HOLD-01">HOLD-01</option></select></td>
              <td>${nb.putawayDone ? '<span class="badge badge-ok">Đã lên kệ</span>' : `<button class="btn btn-primary" id="btn-put-nb">Cất ${invNb.inReceivingGood} cuốn</button>`}</td>
            </tr>
            <tr>
              <td>NB-01 (Hỏng)</td><td>${invNb.inReceivingDamaged}</td>
              <td><select id="put-nb-hold-loc"><option value="HOLD-01">HOLD-01 (Cách ly)</option><option value="A01">Kệ A01</option></select></td>
              <td>${nb.holdMoved ? '<span class="badge badge-warn">Đã cách ly</span>' : `<button class="btn btn-warn" id="btn-put-nb-hold">Cách ly ${invNb.inReceivingDamaged} cuốn</button>`}</td>
            </tr>
            <tr>
              <td>BT-02 (Đạt)</td><td>${invBt.inReceivingGood}</td>
              <td><select id="put-bt-loc"><option value="B01">Kệ B01</option><option value="A01">Kệ A01</option></select></td>
              <td>${bt.putawayDone ? '<span class="badge badge-ok">Đã lên kệ</span>' : `<button class="btn btn-primary" id="btn-put-bt">Cất ${invBt.inReceivingGood} bình</button>`}</td>
            </tr>
          </tbody>
        </table>
      </div>
    `;
  } else if (activeTab === 'inventory') {
    const rows = Object.values(state.inventory)
      .map((item) => {
        const avail = getAvailableQty(state, item.sku);
        return `
          <tr>
            <td><b>${item.sku}</b></td>
            <td>${item.name}</td>
            <td><span class="badge badge-ok">${item.shelfLocation}</span></td>
            <td>${item.onHandGood}</td>
            <td>${item.reserved}</td>
            <td><b>${avail}</b></td>
            <td>${item.hold > 0 ? `<span class="badge badge-warn">${item.hold}</span>` : '0'}</td>
            <td style="font-size:12px;color:#94a3b8;">${item.fifoRule}</td>
          </tr>
        `;
      })
      .join('');
    bodyHtml = `
      <div class="card-box">
        <strong>Tồn kho thời gian thực (Khả dụng = Tồn đạt − Đã giữ chỗ)</strong>
        <table class="wms-table">
          <thead><tr><th>SKU</th><th>Tên hàng</th><th>Kệ</th><th>Tồn đạt</th><th>Giữ chỗ</th><th>Khả dụng</th><th>Cách ly (HOLD)</th><th>Quy tắc</th></tr></thead>
          <tbody>${rows}</tbody>
        </table>
      </div>
    `;
  } else if (activeTab === 'orders') {
    const cards = Object.values(state.orders)
      .map((o) => {
        const linesHtml = o.items
          .map((it) => {
            const shelf = state.inventory[it.sku].shelfLocation;
            const remaining = it.qty - it.picked;
            return `
              <div style="display:flex;justify-content:space-between;align-items:center;padding:4px 0;border-bottom:1px solid #1e293b;">
                <span><b>${it.sku}</b> (${state.inventory[it.sku].name}) · Kệ ${shelf} — Đã lấy: <b>${it.picked}/${it.qty}</b></span>
                ${remaining > 0 && o.id !== 'SO-103' ? `<button class="btn btn-primary btn-pick" data-order="${o.id}" data-sku="${it.sku}" data-qty="${remaining}" data-loc="${shelf}">Lấy ${remaining} từ ${shelf}</button>` : ''}
              </div>
            `;
          })
          .join('');

        const allPicked = o.items.every((it) => it.picked >= it.qty);
        let packHtml = '';
        if (o.id !== 'SO-103') {
          if (o.status === 'dispatched') {
            packHtml = `<span class="badge badge-ok">Đã bàn giao tại OUT-01</span>`;
          } else if (o.status === 'packed') {
            packHtml = `<span class="badge badge-ok">Đã đóng gói (${o.packageType ? packageName[o.packageType] : 'Đã chọn thùng'}) · Đã in nhãn</span>`;
          } else if (allPicked) {
            packHtml = `
              <div class="pack-checklist">
                <p>Đã đối chiếu đủ ${o.items.reduce((total, item) => total + item.qty, 0)} sản phẩm. Chọn thùng đủ chỗ cho hàng và vật liệu chèn, sau đó in nhãn cho đúng đơn.</p>
                <label for="pkg-${o.id}">Quy cách thùng của ${o.id}</label>
                <select id="pkg-${o.id}">
                  <option value="small-box">Thùng nhỏ (S)</option>
                  <option value="medium-box" selected>Thùng vừa (M)</option>
                  <option value="large-box">Thùng lớn (L)</option>
                </select>
                <button type="button" class="btn btn-weigh" data-order="${o.id}">Đặt lên cân mô phỏng</button>
                <output class="packing-readout" id="scale-${o.id}" aria-live="polite"></output>
                <button class="btn btn-success btn-pack" data-order="${o.id}">Đóng gói & In nhãn (PACK-01)</button>
              </div>
            `;
          }
        } else {
          packHtml = o.exceptionResolution
            ? `<span class="badge badge-warn">Ngoại lệ: ${o.exceptionResolution === 'partial_dispatch' ? 'Đề nghị giao 14, chưa xuất kho' : 'Giữ đơn chờ bổ sung'}</span>`
            : `<span class="badge badge-err">Cần kiểm tra tồn kho ở tab Ngoại lệ (tồn NB-01 chỉ còn ${getAvailableQty(state, 'NB-01')}/15)</span>`;
        }

        return `
          <div class="card-box">
            <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:6px;">
              <div><b>${o.id}</b> — ${o.customerLabel} <span style="color:#94a3b8;font-size:12px;">(${o.deadlineLabel})</span></div>
              <span class="badge ${o.priority === 'urgent' ? 'badge-err' : 'badge-ok'}">${o.priority === 'urgent' ? 'Ưu tiên khẩn' : 'Thường'}</span>
            </div>
            ${linesHtml}
            <div style="margin-top:8px;">${packHtml}</div>
          </div>
        `;
      })
      .join('');
    bodyHtml = `<div class="card-box">
      <strong>Luồng xử lý đơn</strong>
      <p>Đối chiếu mã kệ khi lấy hàng. Tại PACK-01, kiểm đủ hàng trước khi chọn thùng và in nhãn. Kiện đã đóng gói xuất hiện tại ô tập kết của đơn.</p>
    </div>${cards}`;
  } else if (activeTab === 'exception') {
    const so103 = state.orders['SO-103'];
    const so101 = state.orders['SO-101'];
    const so102 = state.orders['SO-102'];
    const availNb = getAvailableQty(state, 'NB-01');

    bodyHtml = `
      <div class="card-box">
        <strong>1. Xử lý ngoại lệ thiếu hàng — Đơn SO-103 (Giai đoạn T5)</strong>
        <p style="margin:6px 0;color:#cbd5e1;">Đơn SO-103 yêu cầu <b>15 NB-01</b>. Tồn khả dụng hiện tại: <b>${availNb} NB-01</b> (thiếu 1 cuốn do 1 cuốn lỗi đã cách ly ở HOLD-01).</p>
        ${!so103.exceptionReason ? `<button class="btn btn-warn" id="btn-rep-exc">Ghi nhận báo cáo thiếu hàng SO-103</button>` : `<p class="badge badge-warn">Đã báo cáo: ${so103.exceptionReason}</p>`}
        <div style="margin-top:10px;display:flex;gap:8px;flex-wrap:wrap;">
          <button class="btn btn-primary" id="btn-res-partial">Phương án A: Đề nghị giao 14 cuốn, chờ người nhận xác nhận</button>
          <button class="btn" id="btn-res-hold">Phương án B: Giữ toàn bộ đơn SO-103 chờ nhập bù</button>
        </div>
        ${so103.exceptionResolution ? `<p style="margin-top:8px;color:#34d399;">✅ Đã chốt phương án: <b>${so103.exceptionResolution === 'partial_dispatch' ? 'Đề nghị giao 14 cuốn (chưa xuất kho)' : 'Giữ đơn chờ bổ sung'}</b></p>` : ''}
      </div>
      <div class="card-box">
        <strong>2. Bàn giao xuất kho tại OUT-01 (Giai đoạn T6)</strong>
          <table class="wms-table">
            <thead><tr><th scope="col">Mã nhãn</th><th scope="col">Nơi nhận</th><th scope="col">Kiện ở ô tập kết</th></tr></thead>
            <tbody>${[so101, so102].map(order => `<tr>
              <td>${order.id}</td><td>${order.customerLabel}</td>
              <td>${order.status === 'dispatched' ? 'Đã bàn giao'
                : order.status === 'packed' && order.labelPrinted ? 'Đã đóng gói và có nhãn' : 'Chờ đóng gói hoặc in nhãn'}</td>
            </tr>`).join('')}</tbody>
          </table>
        <p>Đối chiếu mã nhãn và nơi nhận trước khi xác nhận bàn giao tại bàn con lăn.</p>
        <div style="display:flex;gap:8px;flex-wrap:wrap;margin-top:8px;">
          <button class="btn ${so101.status === 'dispatched' ? '' : 'btn-success'}" id="btn-disp-101" ${so101.status === 'dispatched' ? 'disabled' : ''}>
            ${so101.status === 'dispatched' ? '✅ SO-101 Đã bàn giao' : 'Bàn giao SO-101 tại OUT-01'}
          </button>
          <button class="btn ${so102.status === 'dispatched' ? '' : 'btn-success'}" id="btn-disp-102" ${so102.status === 'dispatched' ? 'disabled' : ''}>
            ${so102.status === 'dispatched' ? '✅ SO-102 Đã bàn giao' : 'Bàn giao SO-102 tại OUT-01'}
          </button>
        </div>
      </div>
    `;
  }

  if (conveyor && activeTab === 'receiving' && state.phase === 'receiving') {
    bodyHtml = '<div id="receiving-conveyor"></div>' + bodyHtml;
  }
  if (state.transport && activeTab === 'receiving') {
    bodyHtml = bodyHtml.replace(/<button([^>]*id="btn-put-[^>]+)>.*?<\/button>/g, '<span class="badge badge-warn">Dùng xe nâng → ô đích</span>');
    bodyHtml += touch ? '<p>Dùng nút Tương tác để quét pallet và vào/ra xe. Kéo cần để lái, giữ Nâng hoặc Hạ để chỉnh càng và bấm Nhận / đặt tại ô A01, B01 hoặc HOLD-01.</p>' : '<p>Quét nhãn pallet ở khu nhập bằng E. Xe nâng: E vào/ra, WASD lái, R/F nâng hạ, G nhận/đặt. Các ô sàn A01, B01, HOLD-01 là đích lưu kho.</p>';
  }
  bodyHtml = bodyHtml.replaceAll('<table class="wms-table">', '<div class="wms-table-scroll" tabindex="0" role="region" aria-label="Bảng dữ liệu kho có thể cuộn ngang"><table class="wms-table">')
    .replaceAll('</table>', '</table></div>');
  const challenges = Object.entries(DECISION_CHALLENGES).filter(([, c]) => c.phase === state.phase);
  bodyHtml += challenges.map(([id, c]) => `<section class="card-box decision-challenge"><h3>${c.title}</h3><p>${c.situation}</p>${state.decisions?.[id] ? `<p><strong>Hệ quả cần theo dõi:</strong> ${c.options[state.decisions[id]]?.consequence ?? ''}</p>` : Object.entries(c.options).map(([choice, o]) => `<button class="btn" data-challenge="${id}" data-choice="${choice}">${o.label}</button>`).join('')}<p>Hoạt động mở rộng để luyện cân nhắc; không cộng điểm phù hợp nghề.</p></section>`).join('');
  container.innerHTML = `
    <div class="modal-card">
      <div class="modal-head">
        <h2>Hệ thống Quản lý Kho (WMS) — Trung tâm Phân phối Bình An</h2>
        <button class="btn" id="wms-close-btn">Đóng${touch ? '' : ' (Esc)'}</button>
      </div>
      ${tabsHtml}
      <div class="modal-body">${bodyHtml}</div>
    </div>
  `;

  const conveyorHost = container.querySelector<HTMLElement>('#receiving-conveyor');
  if (conveyorHost && conveyor) mountReceivingConveyor(conveyorHost, state, conveyor, dispatch);

  container.querySelector('#wms-close-btn')?.addEventListener('click', onClose);
  container.querySelectorAll<HTMLButtonElement>('[data-challenge]').forEach(btn => btn.addEventListener('click', () => dispatch({ type: 'SCENARIO_DECISION', challengeId: btn.dataset.challenge!, choice: btn.dataset.choice! })));
  container.querySelectorAll<HTMLButtonElement>('.wms-tab').forEach((btn) => {
    btn.addEventListener('click', () => onTabChange(btn.dataset.tab as WmsTab));
  });

  container.querySelector('#wms-advance-btn')?.addEventListener('click', () => dispatch({ type: 'ADVANCE_PHASE' }));
  container.querySelector('#wms-assisted-btn')?.addEventListener('click', () => dispatch({ type: 'ADVANCE_PHASE', assisted: true }));

  container.querySelector('#btn-rec-nb')?.addEventListener('click', () => {
    const good = Number((container.querySelector('#rec-nb-good') as HTMLInputElement).value);
    const damaged = Number((container.querySelector('#rec-nb-dmg') as HTMLInputElement).value);
    dispatch({ type: 'RECEIVE_COUNT', sku: 'NB-01', good, damaged });
  });
  container.querySelector('#btn-rec-bt')?.addEventListener('click', () => {
    const good = Number((container.querySelector('#rec-bt-good') as HTMLInputElement).value);
    const damaged = Number((container.querySelector('#rec-bt-dmg') as HTMLInputElement).value);
    dispatch({ type: 'RECEIVE_COUNT', sku: 'BT-02', good, damaged });
  });

  container.querySelector('#btn-put-nb')?.addEventListener('click', () => {
    const loc = (container.querySelector('#put-nb-loc') as HTMLSelectElement).value as LocationId;
    dispatch({ type: 'PUTAWAY', sku: 'NB-01', qty: state.inventory['NB-01'].inReceivingGood, locationId: loc });
  });
  container.querySelector('#btn-put-nb-hold')?.addEventListener('click', () => {
    const loc = (container.querySelector('#put-nb-hold-loc') as HTMLSelectElement).value as LocationId;
    dispatch({ type: 'PUTAWAY', sku: 'NB-01', qty: state.inventory['NB-01'].inReceivingDamaged, locationId: loc, isHold: true });
  });
  container.querySelector('#btn-put-bt')?.addEventListener('click', () => {
    const loc = (container.querySelector('#put-bt-loc') as HTMLSelectElement).value as LocationId;
    dispatch({ type: 'PUTAWAY', sku: 'BT-02', qty: state.inventory['BT-02'].inReceivingGood, locationId: loc });
  });

  container.querySelectorAll<HTMLButtonElement>('.btn-pick').forEach((btn) => {
    btn.addEventListener('click', () => {
      dispatch({
        type: 'PICK_ITEM',
        orderId: btn.dataset.order!,
        sku: btn.dataset.sku as SkuId,
        qty: Number(btn.dataset.qty),
        locationId: btn.dataset.loc as LocationId,
      });
    });
  });

  container.querySelectorAll<HTMLButtonElement>('.btn-weigh').forEach(button => {
    const orderId = button.dataset.order!;
    const packageSelect = container.querySelector<HTMLSelectElement>(`#pkg-${orderId}`)!;
    const readout = container.querySelector<HTMLOutputElement>(`#scale-${orderId}`)!;
    button.addEventListener('click', () => {
      const result = packingEstimate(state.orders[orderId], packageSelect.value as NonNullable<OrderRecord['packageType']>);
      const format = new Intl.NumberFormat('vi-VN', { maximumFractionDigits: 2 });
      const note = {
        short: 'Thử thùng lớn hơn để có đủ chỗ chèn lót.',
        spare: 'Còn nhiều khoảng trống. Thử thùng nhỏ hơn hoặc bổ sung chèn lót.',
        'check-fit': 'Ước lượng đủ thể tích. Hãy kiểm tra cách xếp và chèn lót trước khi đóng thùng.',
      }[result.volumeFlag];
      readout.value = `Cân mô phỏng ${format.format(result.grossKg)} kg. Hàng và lớp chèn ước tính ${format.format(result.estimatedFill)} / ${result.boxLitres} lít. ${note}`;
    });
    packageSelect.addEventListener('change', () => {
      if (readout.value) readout.value = 'Đã đổi quy cách thùng. Đặt lại lên cân để kiểm tra.';
    });
  });

  container.querySelectorAll<HTMLButtonElement>('.btn-pack').forEach((btn) => {
    btn.addEventListener('click', () => {
      const orderId = btn.dataset.order!;
      const pkg = (container.querySelector(`#pkg-${orderId}`) as HTMLSelectElement).value as 'small-box' | 'medium-box' | 'large-box';
      dispatch({ type: 'PACK_ORDER', orderId, packageType: pkg });
    });
  });

  container.querySelector('#btn-rep-exc')?.addEventListener('click', () => {
    dispatch({ type: 'REPORT_EXCEPTION', orderId: 'SO-103', reason: 'Thiếu 1 NB-01 (khả dụng 14/15)' });
  });
  container.querySelector('#btn-res-partial')?.addEventListener('click', () => {
    dispatch({ type: 'RESOLVE_EXCEPTION', orderId: 'SO-103', resolution: 'partial_dispatch' });
  });
  container.querySelector('#btn-res-hold')?.addEventListener('click', () => {
    dispatch({ type: 'RESOLVE_EXCEPTION', orderId: 'SO-103', resolution: 'hold_order' });
  });
  container.querySelector('#btn-disp-101')?.addEventListener('click', () => {
    dispatch({ type: 'DISPATCH_ORDER', orderId: 'SO-101', locationId: 'OUT-01' });
  });
  container.querySelector('#btn-disp-102')?.addEventListener('click', () => {
    dispatch({ type: 'DISPATCH_ORDER', orderId: 'SO-102', locationId: 'OUT-01' });
  });
}
