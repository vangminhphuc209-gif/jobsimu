import { equipmentProgress } from './domain/equipment';
import { ForkliftController } from './engine/forkliftController';
import { renderEquipmentModal } from './ui/equipmentModal';
import { EquipmentId } from './domain/equipment';
import './styles/app.css';
import { Color4 } from '@babylonjs/core/Maths/math.color';
import { Engine } from '@babylonjs/core/Engines/engine';
import { Scene } from '@babylonjs/core/scene';
import { SceneInstrumentation } from '@babylonjs/core/Instrumentation/sceneInstrumentation';
import { AudioManager } from './core/AudioManager';
import { buildCareerReport } from './domain/assessment';
import { createInitialGameState } from './domain/scenarioData';
import { reduceSession } from './domain/sessionReducer';
import { GameAction, GameState, SkuId } from './domain/types';
import { raycastInteractable } from './engine/interaction';
import { PlayerController } from './engine/playerController';
import { LogisticsApiClient } from './persistence/apiClient';
import { loadLocalState, saveLocalState, setSaveAccount } from './persistence/localSave';
import { getMissionDisplay } from './ui/missionGuidance';
import { bindPointerGesture } from './ui/pointerGesture';
import { getNpcDialogue } from './ui/npcModal';
import { renderPreSurveyModal, renderReflectionModal, renderReportModal } from './ui/surveyReportModal';
import { renderWmsContent, WmsTab } from './ui/wmsModal';
import { InteractableMetadata } from './world/layoutData';
import { buildWarehouseWorld } from './world/warehouseBuilder';
import { resolveWarehouseQuality, WAREHOUSE_QUALITY } from './world/warehouseQuality';

function isTouchDevice(): boolean {
  return 'ontouchstart' in window || navigator.maxTouchPoints > 0;
}

function webglSupported(): boolean {
  try {
    const c = document.createElement('canvas');
    return !!(window.WebGL2RenderingContext && c.getContext('webgl2')) || !!c.getContext('webgl');
  } catch {
    return false;
  }
}

async function bootstrap(): Promise<void> {
  const modalBackdrop = document.getElementById('modal-backdrop')!;
  const syncStatusEl = document.getElementById('sync-status')!;
  const setSyncStatus = (message: string) => {
    syncStatusEl.textContent = message;
    const reportStatus = modalBackdrop.querySelector('#report-sync-status');
    if (reportStatus) reportStatus.textContent = message;
  };
  const setLoadingStatus = (message: string) => {
    const status = document.getElementById('loading-status');
    if (status) status.textContent = message;
  };
  const touchDevice = isTouchDevice();
  document.body.classList.toggle('touch-device', touchDevice);
  const toastBox = document.getElementById('toast-box')!;
  const interactPrompt = document.getElementById('interact-prompt')!;
  const interactLabel = document.getElementById('interact-label')!;

  if (!webglSupported()) {
    modalBackdrop.innerHTML = `
      <div class="modal-card" style="max-width:540px;">
        <div class="modal-head"><h2>Thiết bị chưa hỗ trợ đồ họa 3D (WebGL)</h2></div>
        <div class="modal-body">
          <p>Trình duyệt hoặc thiết bị hiện tại không bật WebGL. Bạn vẫn có thể trải nghiệm các tình huống nghề nghiệp ở chế độ 2D trên website.</p>
        </div>
        <div class="modal-foot">
          <a class="btn btn-primary" href="../../index.php?page=simulations">Quay lại Phòng mô phỏng 2D</a>
        </div>
      </div>
    `;
    return;
  }

  const canvas = document.getElementById('game-canvas') as HTMLCanvasElement;
  const audio = new AudioManager();
  const api = new LogisticsApiClient();

  let state: GameState = createInitialGameState();
  let activeWmsTab: WmsTab = 'overview';
  let activeModal: 'none' | 'start' | 'pre' | 'wms' | 'npc' | 'pause' | 'reflection' | 'report' | 'equipment' = 'start';
  let equipmentId: EquipmentId = 'forklift';
  let hintLevel = 1;
  let currentTarget: InteractableMetadata | null = null;
  const qualityParam = new URLSearchParams(location.search).get('quality');
  const quality = resolveWarehouseQuality(qualityParam, touchDevice);
  const preset = WAREHOUSE_QUALITY[quality];

  // Account lookup and GLB loading are independent network operations.
  const accountPromise = api.identify();

  const engine = new Engine(canvas, quality === 'high', { preserveDrawingBuffer: false, stencil: true });
  engine.setHardwareScalingLevel(preset.renderScale);
  const scene = new Scene(engine);
  scene.skipPointerMovePicking = true;
  scene.clearColor = new Color4(.19, .23, .25, 1);

  const player = new PlayerController(scene, canvas);
  const motionPreference = matchMedia('(prefers-reduced-motion: reduce)');
  let reducedMotion = motionPreference.matches;
  let sensitivity = 1;
  let volume = .45;
  player.applySettings({ reducedMotion });
  motionPreference.addEventListener('change', event => {
    reducedMotion = event.matches;
    player.applySettings({ reducedMotion });
  });
  player.setPaused(true);

  const showToast = (msg: string, kind: 'info' | 'ok' | 'err' = 'info'): void => {
    const el = document.createElement('div');
    el.className = `toast ${kind === 'ok' ? 'ok' : kind === 'err' ? 'err' : ''}`;
    el.textContent = msg;
    toastBox.appendChild(el);
    setTimeout(() => el.remove(), 3600);
  };

  const world = await buildWarehouseWorld(scene, quality);
  const conveyor = { inspected: new Map<SkuId, number>(), move: (lane: Parameters<typeof world.conveyor.move>[0]) => {
    if (!reducedMotion) world.conveyor.move(lane);
  } };
  setLoadingStatus('Đang tìm ca đã lưu…');
  setSaveAccount(await accountPromise);
  const saved = loadLocalState();
  if (saved.status === 'ok' && saved.envelope) {
    state = saved.envelope.state;
    if (saved.envelope.playerPose && !state.transport?.vehicle.occupied) {
      player.restorePose(saved.envelope.playerPose);
    }
  } else if (saved.message) {
    showToast(saved.message, 'err');
  }
  let canSave = saved.status === 'ok';
  let restarting = false;
  let resetTouchInput = () => {};
  let previousSessionId = saved.status === 'ok' ? saved.envelope?.serverSessionId ?? null : null;

  const persist = (): boolean => {
    if (!canSave || restarting) return false;
    const stored = saveLocalState(state, 'local-only', api.getSessionId() ?? previousSessionId, player.getPose());
    if (!stored) setSyncStatus('Không lưu được trên thiết bị');
    return stored;
  };

  setLoadingStatus('Đang kết nối lưu tiến độ vào tài khoản…');
  const synced = await api.initSession(state.seed, previousSessionId);
  const activeShift = state.startedAt;
  const initialState = state;
  const verifiedReport = state.phase === 'completed' && api.hasVerifiedReport();
  setSyncStatus(verifiedReport ? 'Máy chủ đã xác minh nghiệp vụ ca làm'
    : synced ? 'Đang đồng bộ tiến độ…' : 'Lưu tiến độ trên thiết bị');
  if (synced && !verifiedReport) {
    void api.replay(state).then(ok => {
      if (state.startedAt === activeShift && state.phase !== 'completed') setSyncStatus(ok
        ? 'Đã đồng bộ tiến độ tài khoản'
        : 'Chưa đồng bộ tiến độ tài khoản');
      if (state.startedAt === activeShift && state.phase === 'completed' && state === initialState) {
        void finishCurrentReport();
      }
    });
  }

  const updateHud = (): void => {
    const m = getMissionDisplay(state, touchDevice);
    document.getElementById('hud-step')!.textContent = m.stepLabel;
    document.getElementById('hud-completion')!.textContent = `${m.progressPercent}%`;
    world.stations.sync(state);
    document.getElementById('hud-title')!.textContent = m.title;
    document.getElementById('hud-desc')!.textContent = m.instruction;
    const progress = document.getElementById('hud-progress')!;
    progress.style.width = `${m.progressPercent}%`;
    progress.parentElement?.setAttribute('aria-valuenow', String(m.progressPercent));
  };

  const focusModal = new MutationObserver(() => {
    if (activeModal === 'none' || modalBackdrop.contains(document.activeElement)) return;
    const control = modalBackdrop.querySelector<HTMLElement>('button:not([disabled]), a[href], select:not([disabled])');
    control?.focus({ preventScroll: true });
  });
  focusModal.observe(modalBackdrop, { childList: true });

  const closeModal = (): void => {
    activeModal = 'none';
    modalBackdrop.classList.remove('open');
    modalBackdrop.innerHTML = '';
    player.setPaused(false);
    canvas.focus({preventScroll:true});
  };

  const finishCurrentReport = async () => {
    const snapshot = state;
    const ok = await api.finishSession(snapshot, buildCareerReport(snapshot));
    if (state === snapshot) setSyncStatus(ok
      ? 'Máy chủ đã xác minh nghiệp vụ ca làm'
      : 'Báo cáo trên thiết bị · Chưa được máy chủ xác minh');
  };

  const dispatch = (action: GameAction): void => {
    const prevPhase = state.phase;
    const res = reduceSession(state, action);
    state = res.state;
    if (state.phase !== prevPhase) hintLevel = 1;
    if (res.accepted) {
      if (!reducedMotion) {
        if (action.type === 'PACK_ORDER') world.stations.pack();
        if (action.type === 'DISPATCH_ORDER') world.stations.ship(action.orderId);
      }
      audio.play(state.phase !== prevPhase ? 'complete' : 'scan');
      showToast(res.message, 'ok');
      if (res.event) {
        const payload = {...action, ...res.event.payload};
        state.syncEvents = [...(state.syncEvents || []), {seq:state.seq,type:action.type,payload}];
        const shift = state.startedAt;
        void api.sendEvent(state.seq, action.type, payload).then(ok => {
          if (!ok && api.isSynced() && state.startedAt === shift) setSyncStatus('Chưa đồng bộ tiến độ tài khoản');
        });
      }
    } else {
      audio.play('error');
      showToast(res.message, 'err');
    }

    persist();
    updateHud();
    if (activeModal === 'equipment') renderEquipmentModal(modalBackdrop, equipmentId, state, dispatch, closeModal);

    if (state.phase === 'reflection' && activeModal !== 'reflection') {
      openReflectionModal();
      return;
    }
    if (state.phase === 'completed' && action.type === 'SUBMIT_POST_AND_REFLECTION') {
      void finishCurrentReport();
      openReportModal();
      return;
    }
    if (activeModal === 'wms') {
      renderWms(true);
    }
  };

  const forklift = new ForkliftController(scene, player, () => state, () => activeModal !== 'none', dispatch, showToast, world.surfaces);

  const renderWms = (keepScroll = false): void => {
    const scrollTop = keepScroll ? modalBackdrop.querySelector('.modal-body')?.scrollTop ?? 0 : 0;
    activeModal = 'wms';
    player.setPaused(true);
    resetTouchInput();
    modalBackdrop.classList.add('open');
    renderWmsContent(
      modalBackdrop,
      state,
      activeWmsTab,
      (tab) => {
        audio.play('click');
        activeWmsTab = tab;
        renderWms();
      },
      dispatch,
      closeModal,
      touchDevice,
      conveyor
    );
    const body = modalBackdrop.querySelector('.modal-body');
    if (body) body.scrollTop = scrollTop;
  };

  const openWms = (preferredTab?: WmsTab): void => {
    audio.unlock();
    if (preferredTab) activeWmsTab = preferredTab;
    dispatch({ type: 'OPEN_WMS' });
    renderWms();
  };

  const openNpc = (npcId: string): void => {
    audio.unlock();
    dispatch({ type: 'TALK_NPC', npcId });
    const d = getNpcDialogue(npcId, state);
    activeModal = 'npc';
    player.setPaused(true);
    resetTouchInput();
    modalBackdrop.classList.add('open');
    modalBackdrop.innerHTML = `
      <div class="modal-card" style="max-width:560px;">
        <div class="modal-head"><h2>${d.name}</h2><button class="btn" id="npc-close">Đóng</button></div>
        <div class="modal-body">
          <div style="font-size:12px;color:#38bdf8;margin-bottom:8px;">${d.role}</div>
          <p style="margin:0 0 10px;">${d.message}</p>
          <div class="card-box" style="font-size:12px;color:#cbd5e1;">💡 <b>Ghi chú nghiệp vụ:</b> ${d.tip}</div>
        </div>
        <div class="modal-foot">
          <button class="btn btn-primary" id="npc-ok">Đã hiểu</button>
        </div>
      </div>
    `;
    modalBackdrop.querySelector('#npc-close')?.addEventListener('click', closeModal);
    modalBackdrop.querySelector('#npc-ok')?.addEventListener('click', closeModal);
  };

  const openReflectionModal = (): void => {
    activeModal = 'reflection';
    player.setPaused(true);
    resetTouchInput();
    modalBackdrop.classList.add('open');
    renderReflectionModal(modalBackdrop, dispatch, () => {});
  };

  const openReportModal = (): void => {
    activeModal = 'report';
    player.setPaused(true);
    resetTouchInput();
    modalBackdrop.classList.add('open');
    renderReportModal(
      modalBackdrop,
      state,
      () => {
        if (window.confirm('Bắt đầu ca mới sẽ thay thế ca đang lưu trên thiết bị này. Bạn muốn tiếp tục?')) {
          modalBackdrop.querySelectorAll('button').forEach(button => { button.disabled = true; });
          void restartShift();
        }
      },
      closeModal
    );
    setSyncStatus(syncStatusEl.textContent ?? '');
    const actions = modalBackdrop.querySelector('.modal-foot');
    if (actions) {
      const link = document.createElement('a'); link.className='btn'; link.href='../../index.php?page=dashboard'; link.textContent='Tiếp tục hành trình trên website'; actions.append(link);
      if (api.isSynced() && !api.hasVerifiedReport()) {
        const retry = document.createElement('button');
        retry.className = 'btn';
        retry.type = 'button';
        retry.textContent = 'Thử đồng bộ báo cáo';
        retry.onclick = async () => {
          retry.disabled = true;
          const snapshot = state;
          setSyncStatus('Đang đồng bộ báo cáo…');
          await api.replay(snapshot);
          if (state === snapshot) await finishCurrentReport();
          retry.disabled = false;
        };
        actions.append(retry);
      }
    }
  };

  const openPauseModal = (): void => {
    activeModal = 'pause';
    player.setPaused(true);
    resetTouchInput();
    modalBackdrop.classList.add('open');
    modalBackdrop.innerHTML = `
      <div class="modal-card" style="max-width:520px;">
        <div class="modal-head"><h2>Tạm dừng & Cài đặt</h2><button class="btn" id="p-resume">Tiếp tục</button></div>
        <div class="modal-body">
          <div class="card-box">
            <label for="p-volume">Âm lượng</label><input id="p-volume" type="range" min="0" max="1" step="0.05" value="${volume}">
            <label for="p-sens" style="display:block;margin-bottom:6px;">Độ nhạy chuột <b id="sens-val">${sensitivity.toFixed(1)}</b></label>
            <input type="range" id="p-sens" min="0.5" max="2.0" step="0.1" value="${sensitivity}" />
          </div>
          <div class="card-box">
            <label style="display:flex;align-items:center;gap:8px;cursor:pointer;">
              <input type="checkbox" id="p-reduced" ${reducedMotion ? 'checked' : ''} /> Giảm chuyển động camera và thiết bị
            </label>
          </div>
          <div class="card-box graphics-settings">
            <label for="p-quality-select">Chất lượng đồ họa</label>
            <select id="p-quality-select">
              <option value="low" ${quality === 'low' ? 'selected' : ''}>Thấp · Tiết kiệm</option>
              <option value="medium" ${quality === 'medium' ? 'selected' : ''}>Trung bình · Cân bằng</option>
              <option value="high" ${quality === 'high' ? 'selected' : ''}>Cao · Bóng và phản chiếu chi tiết</option>
            </select>
            <button class="btn" id="p-quality" disabled>Áp dụng và tải lại</button>
          </div>
          <div style="display:flex;gap:8px;flex-wrap:wrap;">
            <button class="btn" id="p-reset-pos">Về vị trí xuất phát</button>
            <button class="btn" id="p-restart">Chơi lại từ đầu</button>
            ${state.phase === 'completed' ? `<button class="btn btn-primary" id="p-report">Xem báo cáo</button>` : ''}
          </div>
        </div>
        <div class="modal-foot">
          <button class="btn btn-primary" id="p-resume-2">Quay lại kho 3D</button>
        </div>
      </div>
    `;
    const qualitySelect = modalBackdrop.querySelector<HTMLSelectElement>('#p-quality-select')!;
    const applyQuality = modalBackdrop.querySelector<HTMLButtonElement>('#p-quality')!;
    qualitySelect.addEventListener('change', () => { applyQuality.disabled = qualitySelect.value === quality; });
    applyQuality.addEventListener('click', () => {
      if (!persist()) {
        showToast('Không lưu được tiến độ. Hãy thử lại trước khi tải lại kho.', 'err');
        return;
      }
      const url = new URL(location.href);
      url.searchParams.set('quality', qualitySelect.value);
      location.assign(url.href);
    });
    modalBackdrop.querySelector<HTMLInputElement>('#p-volume')?.addEventListener('input', event => {
      volume = Number((event.target as HTMLInputElement).value);
      audio.setVolume(volume);
    });
    const sensEl = modalBackdrop.querySelector('#p-sens') as HTMLInputElement;
    sensEl.addEventListener('input', () => {
      sensitivity = Number(sensEl.value);
      modalBackdrop.querySelector('#sens-val')!.textContent = sensitivity.toFixed(1);
      player.applySettings({ sensitivity });
    });
    const redEl = modalBackdrop.querySelector('#p-reduced') as HTMLInputElement;
    redEl.addEventListener('change', () => {
      reducedMotion = redEl.checked;
      player.applySettings({ reducedMotion });
      if (reducedMotion) {
        world.conveyor.clear();
        world.stations.reset();
      }
    });
    modalBackdrop.querySelector('#p-reset-pos')?.addEventListener('click', () => {
      if (state.transport?.vehicle.occupied && !forklift.exit()) return;
      player.resetPosition();
      closeModal();
      showToast('Đã đưa bạn về Văn phòng điều phối (Vùng A).', 'info');
    });
    modalBackdrop.querySelector('#p-restart')?.addEventListener('click', () => {
      if (!window.confirm('Bắt đầu ca mới sẽ thay thế ca đang lưu trên thiết bị này. Bạn muốn tiếp tục?')) return;
      modalBackdrop.querySelectorAll('button').forEach(button => { button.disabled = true; });
      void restartShift();
    });
    modalBackdrop.querySelector('#p-report')?.addEventListener('click', openReportModal);
    modalBackdrop.querySelector('#p-resume')?.addEventListener('click', closeModal);
    modalBackdrop.querySelector('#p-resume-2')?.addEventListener('click', closeModal);
  };

  const openStartModal = (): void => {
    activeModal = 'start';
    player.setPaused(true);
    resetTouchInput();
    modalBackdrop.classList.add('open');
    const hasResume = canSave && state.phase !== 'completed';
    const hasReport = canSave && state.phase === 'completed';
    modalBackdrop.innerHTML = `
      <div class="modal-card" style="max-width:620px;">
        <div class="modal-head"><h2>Ca làm đầu tiên — Chuyến hàng cuối ngày</h2></div>
        <div class="modal-body">
          <p>Bạn vào vai <b>Nhân viên vận hành kho & hỗ trợ điều phối đơn hàng</b> tại Trung tâm phân phối Bình An.</p>
          <div class="card-box" style="font-size:13px;color:#cbd5e1;">
            <p>Thời lượng dự kiến: 15–20 phút. Đầu ca có thể luyện lái trước khi kiểm đếm.</p><div><b>Điều khiển:</b> ${touchDevice ? 'Kéo cần bên trái để di chuyển; vuốt bên phải để nhìn. Khi lái xe nâng, dùng cần để lái và các nút Nâng, Hạ, Nhận/đặt để chuyển pallet.' : 'WASD / Phím mũi tên để đi · Q/C xoay trái/phải · I/K nhìn lên/xuống · Nhấp vào màn hình để xoay góc nhìn · <b>E</b> để tương tác · <b>Tab</b> mở WMS · <b>Esc</b> mở Menu.'}</div>
          </div>
          <div class="card-box" style="font-size:12px;color:#94a3b8;">
            Trải nghiệm mô phỏng giúp bạn tìm hiểu quy trình kho vận thực tế; không dùng để chấm điểm hay kết luận năng lực tuyệt đối.
          </div>
        </div>
        <div class="modal-foot">
          ${hasResume ? `<button class="btn btn-success" id="start-resume">Tiếp tục ca đang chơi</button>` : ''}
          ${hasReport ? '<button class="btn btn-success" id="start-report">Xem lại báo cáo</button>' : ''}
          <button class="btn btn-primary" id="start-new">${hasResume || hasReport ? 'Bắt đầu ca mới' : 'Bắt đầu trải nghiệm →'}</button>
        </div>
      </div>
    `;
    modalBackdrop.querySelector('#start-report')?.addEventListener('click', openReportModal);
    modalBackdrop.querySelector('#start-resume')?.addEventListener('click', () => {
      audio.unlock();
      if (state.phase === 'reflection') openReflectionModal();
      else if (state.seq === 0) beginSurvey();
      else closeModal();
    });
    modalBackdrop.querySelector<HTMLButtonElement>('#start-new')?.addEventListener('click', async event => {
      audio.unlock();
      const button = event.currentTarget as HTMLButtonElement;
      button.disabled = true;
      if (hasResume || hasReport) {
        if (!window.confirm('Bắt đầu ca mới sẽ thay thế ca đang lưu trên thiết bị này. Bạn muốn tiếp tục?')) {
          button.disabled = false;
          return;
        }
        await restartShift();
        return;
      }
      beginSurvey();
    });
  };

  const beginSurvey = () => {
    canSave = true;
    persist();
    activeModal = 'pre';
    renderPreSurveyModal(modalBackdrop, dispatch, closeModal);
  };

  const restartShift = async () => {
    if (restarting) return;
    restarting = true;
    conveyor.inspected.clear();
    world.conveyor.clear();
    world.stations.reset();
    state = createInitialGameState();
    previousSessionId = null;
    hintLevel = 1;
    player.resetPosition();
    setSyncStatus('Đang tạo ca mới…');
    await api.initSession(state.seed);
    restarting = false;
    setSyncStatus(api.isSynced() ? 'Đã kết nối tài khoản' : 'Lưu tiến độ trên thiết bị');
    updateHud();
    beginSurvey();
  };

  const triggerInteract = (): void => {
    if (activeModal !== 'none') return;
    if (state.transport?.vehicle.occupied) { forklift.exit(); return; }
    if (!currentTarget) return;
    audio.unlock();
    if (currentTarget.interactKind === 'pallet') {
      dispatch({type:'PALLET_SCAN',palletId:currentTarget.interactId});
    } else if (currentTarget.interactKind === 'equipment') {
      if (currentTarget.interactId === 'forklift' && state.transport && (state.phase === 'briefing' || equipmentProgress(state,'forklift') === 3)) { forklift.enter(); return; }
      equipmentId = currentTarget.interactId as EquipmentId;
      activeModal = 'equipment';
      player.setPaused(true);
      resetTouchInput();
      modalBackdrop.classList.add('open');
      renderEquipmentModal(modalBackdrop, equipmentId, state, dispatch, closeModal);
    } else if (currentTarget.interactKind === 'npc') {
      openNpc(currentTarget.interactId);
    } else if (currentTarget.interactKind === 'wms') {
      openWms('overview');
    } else if (currentTarget.interactKind === 'scan-sample') {
      dispatch({ type: 'SCAN', targetId: currentTarget.interactId, sku: 'NB-01' });
    } else if (currentTarget.interactKind === 'station') {
      dispatch({ type: 'SCAN', targetId: currentTarget.interactId, locationId: currentTarget.locationId as any });
      if (currentTarget.locationId === 'IN-01' || currentTarget.locationId === 'HOLD-01') {
        openWms('receiving');
      } else if (currentTarget.locationId === 'PACK-01') {
        openWms('orders');
      } else if (currentTarget.locationId === 'OUT-01') {
        openWms('exception');
      }
    } else if (currentTarget.interactKind === 'shelf') {
      dispatch({
        type: 'SCAN',
        targetId: currentTarget.interactId,
        locationId: currentTarget.locationId as any,
        sku: currentTarget.sku as any,
      });
      openWms(state.phase === 'putaway' ? 'receiving' : 'orders');
    }
  };

  // Global keyboard shortcuts
  window.addEventListener('keydown', (e) => {
    if (restarting) return;
    if (e.key === 'Escape') {
      if (activeModal !== 'none' && activeModal !== 'start' && activeModal !== 'pre') {
        closeModal();
      } else if (activeModal === 'none') {
        openPauseModal();
      }
      return;
    }
    if (e.key === 'Tab' && activeModal !== 'none') {
      const controls = [...modalBackdrop.querySelectorAll<HTMLElement>(
        'button:not([disabled]), a[href], input:not([disabled]), select:not([disabled]), textarea, summary, [tabindex="0"]'
      )].filter(control => control.getClientRects().length > 0);
      if (!controls.length) return;
      const first = controls[0];
      const last = controls[controls.length - 1];
      if (!modalBackdrop.contains(document.activeElement) || (e.shiftKey && document.activeElement === first)) {
        e.preventDefault();
        (e.shiftKey ? last : first).focus();
      } else if (!e.shiftKey && document.activeElement === last) {
        e.preventDefault();
        first.focus();
      }
      return;
    }
    if (activeModal === 'none' && (e.key.toLowerCase() === 'm' || (e.key === 'Tab' && document.pointerLockElement === canvas))) {
      e.preventDefault();
      if (!e.repeat) openWms();
      return;
    }
    if (!e.repeat && (e.key === 'e' || e.key === 'E') && activeModal === 'none') {
      triggerInteract();
    }
  });

  let pointerWasLocked = false;
  document.addEventListener('pointerlockchange', () => {
    const locked = document.pointerLockElement === canvas;
    if (pointerWasLocked && !locked && activeModal === 'none' && !state.transport?.vehicle.occupied) openPauseModal();
    pointerWasLocked = locked;
  });
  window.addEventListener('blur', () => { if (activeModal === 'none') openPauseModal(); });

  canvas.addEventListener('click', event => {
    audio.unlock();
    if (activeModal === 'none' && (!touchDevice || (event instanceof PointerEvent && event.pointerType === 'mouse'))) {
      player.requestPointerLock();
    }
  });

  document.getElementById('btn-wms')!.addEventListener('click', () => {
    if (activeModal === 'none') openWms();
  });
  document.getElementById('btn-pause')!.addEventListener('click', () => {
    if (activeModal === 'none') openPauseModal();
  });
  document.getElementById('btn-mute')!.addEventListener('click', (e) => {
    audio.unlock();
    const nextMuted = !audio.isMuted();
    audio.setMuted(nextMuted);
    (e.currentTarget as HTMLButtonElement).textContent = nextMuted ? '🔇 Đã tắt tiếng' : '🔊 Âm thanh';
  });
  document.getElementById('btn-hint')!.addEventListener('click', () => {
    const m = getMissionDisplay(state, touchDevice);
    const msg = m.hints[Math.min(2, hintLevel - 1)];
    dispatch({ type: 'USE_HINT', phase: state.phase, level: hintLevel });
    hintLevel = hintLevel >= 3 ? 1 : hintLevel + 1;
    showToast(msg, 'info');
  });
  interactPrompt.addEventListener('click', triggerInteract);

  if (touchDevice) {
    const joyZone = document.getElementById('joystick-zone')!;
    const joyKnob = document.getElementById('joystick-knob')!;
    const joystickMove = (event: PointerEvent) => {
      const rect = joyZone.getBoundingClientRect();
      const radius = rect.width / 2 - 22;
      if (radius <= 0) return;
      const dx = event.clientX - rect.left - rect.width / 2;
      const dy = event.clientY - rect.top - rect.height / 2;
      const scale = Math.max(radius, Math.hypot(dx, dy));
      const x = dx / scale;
      const y = dy / scale;
      joyKnob.style.transform = `translate(calc(-50% + ${x * radius}px), calc(-50% + ${y * radius}px))`;
      if (state.transport?.vehicle.occupied) forklift.setTouchDrive(-x, -y);
      else player.setMobileMove(x, y);
    };
    const resetJoystick = bindPointerGesture(joyZone, event => {
      if (activeModal !== 'none') return false;
      joystickMove(event);
      return true;
    }, joystickMove, () => {
      joyKnob.style.transform = 'translate(-50%, -50%)';
      player.setMobileMove(0, 0);
      forklift.setTouchDrive(0, 0);
    });

    let lastLook = { x: 0, y: 0 };
    const resetLook = bindPointerGesture(canvas, event => {
      if (event.pointerType === 'mouse' || activeModal !== 'none' || state.transport?.vehicle.occupied
        || event.clientX < canvas.getBoundingClientRect().left + canvas.clientWidth * 0.35) return false;
      lastLook = { x: event.clientX, y: event.clientY };
      return true;
    }, event => {
      player.rotateByDelta(event.clientX - lastLook.x, event.clientY - lastLook.y);
      lastLook = { x: event.clientX, y: event.clientY };
    }, () => {});
    let activeLift = 0;
    const liftControls = [['mobile-lift-up', 1], ['mobile-lift-down', -1]] as const;
    const resetLift = liftControls.map(([id, direction]) => bindPointerGesture(document.getElementById(id)!, () => {
      if (activeLift !== 0 || activeModal !== 'none' || !state.transport?.vehicle.occupied) return false;
      activeLift = direction;
      forklift.setTouchLift(direction);
      return true;
    }, () => {}, () => {
      if (activeLift === direction) {
        activeLift = 0;
        forklift.setTouchLift(0);
      }
    }));
    resetTouchInput = () => {
      resetJoystick();
      resetLook();
      resetLift.forEach(reset => reset());
    };
    document.getElementById('mobile-load')!.addEventListener('click', () => forklift.handleLoad());
    document.getElementById('mobile-interact-btn')!.addEventListener('click', triggerInteract);
    document.getElementById('mobile-wms-btn')!.addEventListener('click', () => {
      if (activeModal === 'none') openWms();
    });
  }

  if (new URLSearchParams(location.search).get('diagnostics') === '1') {
    Object.defineProperty(window, 'logisticsDiagnostics', {get: () => structuredClone({
      phase:state.phase, player:{x:player.camera.position.x,y:player.camera.position.y,z:player.camera.position.z,yaw:player.camera.rotation.y,pitch:player.camera.rotation.x},
      vehicle:state.transport?.vehicle, pallets:state.transport?.pallets, target:currentTarget,
      modal:activeModal, fps:engine.getFps(), frameTimeMs:engine.getDeltaTime()
    })});
  }

  if (import.meta.env.DEV) {
    // Strictly read-only telemetry for local E2E/Visual Tester; tree-shaken out of production dist/.
    (window as unknown as Record<string, unknown>).__GAME_READONLY_TELEMETRY__ = () => ({
      position: {
        x: Number(player.camera.position.x.toFixed(3)),
        y: Number(player.camera.position.y.toFixed(3)),
        z: Number(player.camera.position.z.toFixed(3)),
      },
      rotation: {
        yaw: Number(player.camera.rotation.y.toFixed(4)),
        pitch: Number(player.camera.rotation.x.toFixed(4)),
      },
      pointerLocked: player.isPointerLocked(),
      fps: Math.round(engine.getFps()),
      phase: state.phase,
      activeModal,
      interactTarget: currentTarget
        ? {
            id: currentTarget.interactId,
            label: currentTarget.interactLabel,
            kind: currentTarget.interactKind,
          }
        : null,
    });
  }

  updateHud();
  openStartModal();

  if (touchDevice) {
    document.getElementById('btn-pause')!.textContent = 'Tạm dừng';
  }
  let wasDriving = false;
  let lastInteractLabel = '';
  let nextStatsAt = 0;
  const stats = import.meta.env.DEV && new URLSearchParams(location.search).has('stats')
    ? new SceneInstrumentation(scene) : null;
  const statsOutput = document.getElementById('hud-debug-fps')!;
  statsOutput.hidden = !stats;
  engine.runRenderLoop(() => {
    const driving = !!state.transport?.vehicle.occupied;
    if (driving !== wasDriving) {
      wasDriving = driving;
      resetTouchInput();
      document.body.classList.toggle('driving', driving);
      document.getElementById('hud-controls')!.innerHTML = driving
        ? '<kbd>WASD</kbd> Lái <kbd>R</kbd><kbd>F</kbd> Nâng hạ <kbd>G</kbd> Nhận / đặt'
        : '<kbd>WASD</kbd> Di chuyển <kbd>Chuột</kbd> Nhìn quanh <kbd>E</kbd> Tương tác';
      document.getElementById('mobile-interact-btn')!.textContent = driving ? 'Rời xe' : 'Tương tác';
    }
    if (activeModal === 'none') {
      currentTarget = raycastInteractable(scene);
      if (state.transport?.vehicle.occupied) currentTarget = {interactKind:'equipment',interactId:'forklift',interactLabel:`Xe nâng · ${state.transport.vehicle.load ? 'Đang chở pallet' : 'Không tải'}${touchDevice ? '' : ' · R/F nâng hạ · G nhận/đặt · E rời xe'}`};
      if (currentTarget) {
        if (lastInteractLabel !== currentTarget.interactLabel) {
          lastInteractLabel = currentTarget.interactLabel;
          interactLabel.textContent = lastInteractLabel;
        }
        interactPrompt.classList.add('visible');
      } else {
        interactPrompt.classList.remove('visible');
      }
    } else {
      interactPrompt.classList.remove('visible');
    }
    const stationVisible = activeModal === 'none' && !document.hidden;
    world.stations.suspend(!stationVisible);
    world.conveyor.suspend(document.hidden || (activeModal !== 'none' && activeModal !== 'wms'));
    scene.render();
    audio.updateWarehouse(stationVisible, driving, forklift.getSpeed(),
      world.conveyor.active() || world.stations.active());
    if (stats && performance.now() >= nextStatsAt) {
      statsOutput.textContent = `${Math.round(engine.getFps())} FPS · ${Math.round(scene.getActiveIndices() / 3)} tam giác · ${stats.drawCallsCounter.current} lệnh vẽ`;
      nextStatsAt = performance.now() + 1000;
    }
  });

  window.addEventListener('resize', () => engine.resize());
  const checkpoint = () => {
    resetTouchInput();
    persist();
    audio.suspend();
    if (activeModal === 'none') openPauseModal();
  };
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'hidden') checkpoint();
  });
  window.addEventListener('pagehide', event => {
    checkpoint();
    if (!event.persisted) {
      focusModal.disconnect();
      forklift.dispose();
      player.dispose();
      audio.suspend();
      stats?.dispose();
      world.dispose();
      scene.dispose();
      engine.dispose();
    }
  });
  window.addEventListener('pageshow', () => engine.resize());
}

void bootstrap().catch(error => {
  console.error('Logistics initialization failed', error);
  const status = document.getElementById('loading-status');
  if (status) status.textContent = 'Không mở được kho 3D. Hãy tải lại hoặc quay về Phòng mô phỏng.';
});
