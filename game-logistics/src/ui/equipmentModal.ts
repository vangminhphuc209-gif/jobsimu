import { EQUIPMENT_TASKS, EquipmentId, equipmentProgress } from '../domain/equipment';
import { GameAction, GameState } from '../domain/types';
export function renderEquipmentModal(container: HTMLElement, id: EquipmentId, state: GameState, dispatch: (a: GameAction) => void, close: () => void): void {
  const task = EQUIPMENT_TASKS[id];
  const index = equipmentProgress(state, id);
  const step = task.steps[index];
  const allowed = state.phase === task.phase;
  container.innerHTML = `<div class="modal-card"><div class="modal-head"><h2>${task.label}</h2></div><div class="modal-body">
    <p>Hoàn thành 3 quyết định: +10 điểm nhiệm vụ. Trả lời lại không cộng thêm điểm. ${id === 'forklift' ? 'Sau kiểm tra, trở lại xe và bấm E để lái, R/F nâng hạ, G nhận/đặt pallet.' : 'Xe kéo hiện là bài điều phối an toàn; chưa có điều khiển lái.'}</p>
    <p>Tiến độ: ${index}/3 · ${id === 'forklift' ? 'Xe nằm giữa kho, cạnh lối lưu hàng.' : 'Xe kéo nối rơ-moóc phục vụ tập kết đơn.'}</p>
    ${!allowed ? '<p>Nhiệm vụ xe nâng mở ở bước Lưu kho; xe kéo mở ở bước Xuất hàng.</p>' : !step ? '<p>Đã hoàn thành nhiệm vụ thiết bị. Tiếp tục công việc trên WMS.</p>' : `<h3>${step.question}</h3>${step.options.map(([value, label]) => `<button class="btn" style="white-space:normal;margin:6px 0;width:100%" data-choice="${value}">${label}</button>`).join('')}`}
    </div><div class="modal-foot"><button class="btn" id="equipment-close">Trở lại kho</button></div></div>`;
  container.querySelector('#equipment-close')?.addEventListener('click', close);
  container.querySelectorAll<HTMLButtonElement>('[data-choice]').forEach(button => button.addEventListener('click', () => {
    if (step) dispatch({ type: 'EQUIPMENT_DECISION', equipment: id, step: step.id, choice: button.dataset.choice! });
  }));
}
