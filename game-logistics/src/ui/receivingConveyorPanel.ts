import { confirmReceivingConveyor, receivingUnit, routeReceivingUnit } from '../domain/receivingConveyor';
import type { ReceivingLane } from '../domain/receivingConveyor';
import type { GameAction, GameState, SkuId } from '../domain/types';

export interface ConveyorWorkbench {
  inspected: Map<SkuId, number>;
  move: (lane: ReceivingLane) => void;
}

export function mountReceivingConveyor(
  host: HTMLElement,
  state: GameState,
  workbench: ConveyorWorkbench,
  dispatch: (action: GameAction) => void
): void {
  const skuList = (Object.keys(state.receivingManifest) as SkuId[]).filter(sku =>
    receivingUnit(state, sku, workbench.inspected.get(sku) ?? 0)
  );
  if (skuList.length === 0) return;

  host.innerHTML = `
    <details class="card-box conveyor-workbench" open>
      <summary>Phân luồng trên băng chuyền IN-01</summary>
      <p>Quan sát tem và mép thùng. Chuyển kiện nguyên vẹn sang luồng lưu kho, kiện lỗi sang luồng cách ly. Xác nhận số đếm sau khi kiểm hết mã hàng.</p>
      <label for="conveyor-sku">Mã hàng trên băng</label>
      <select id="conveyor-sku">${skuList.map(sku => `<option>${sku}</option>`).join('')}</select>
      <div class="conveyor-readout" aria-live="polite">
        <span id="conveyor-condition"></span><strong id="conveyor-count"></strong>
      </div>
      <div class="conveyor-actions">
        <button class="btn" type="button" data-route="storage">Chuyển sang lưu kho</button>
        <button class="btn" type="button" data-route="hold">Chuyển sang cách ly</button>
        <button class="btn btn-primary" type="button" id="conveyor-confirm" disabled>Xác nhận số đếm</button>
      </div>
      <p id="conveyor-feedback" role="status"></p>
    </details>
  `;
  const select = host.querySelector<HTMLSelectElement>('#conveyor-sku')!;
  const condition = host.querySelector<HTMLElement>('#conveyor-condition')!;
  const count = host.querySelector<HTMLElement>('#conveyor-count')!;
  const feedback = host.querySelector<HTMLElement>('#conveyor-feedback')!;
  const confirm = host.querySelector<HTMLButtonElement>('#conveyor-confirm')!;
  const routes = host.querySelectorAll<HTMLButtonElement>('[data-route]');

  const render = (): void => {
    const sku = select.value as SkuId;
    const inspected = workbench.inspected.get(sku) ?? 0;
    const unit = receivingUnit(state, sku, inspected);
    if (!unit) return;
    count.textContent = `Đã phân luồng ${inspected}/${unit.total} · Chứng từ ${state.receivingManifest[sku].expectedQty}`;
    condition.textContent = unit.done ? 'Đã kiểm hết lô' : unit.damaged ? 'Kiện trước mặt: góc thùng móp' : 'Kiện trước mặt: thùng và tem nguyên vẹn';
    condition.dataset.condition = unit.done ? 'done' : unit.damaged ? 'damaged' : 'intact';
    confirm.disabled = !unit.done;
    routes.forEach(button => { button.disabled = unit.done; });
  };

  select.addEventListener('change', () => {
    feedback.textContent = '';
    render();
  });
  routes.forEach(button => button.addEventListener('click', () => {
    const sku = select.value as SkuId;
    const lane = button.dataset.route as ReceivingLane;
    const result = routeReceivingUnit(state, sku, workbench.inspected.get(sku) ?? 0, lane);
    if (!result.accepted) {
      feedback.textContent = 'Kiện này đi sai luồng. Kiểm tra tình trạng thùng rồi chọn lại.';
      return;
    }
    workbench.inspected.set(sku, result.inspected);
    workbench.move(lane);
    feedback.textContent = lane === 'hold' ? 'Đã chuyển sang luồng cách ly; kiện này chưa vào tồn khả dụng.' : 'Đã chuyển sang luồng chờ lưu kho.';
    render();
    if (!confirm.disabled) confirm.focus();
  }));
  confirm.addEventListener('click', () => {
    const sku = select.value as SkuId;
    const action = confirmReceivingConveyor(state, sku, workbench.inspected.get(sku) ?? 0);
    if (action) dispatch(action);
  });
  render();
}
