import { equipmentProgress } from './domain/equipment';
import { ForkliftController } from './engine/forkliftController';
import { renderEquipmentModal } from './ui/equipmentModal';
import { EquipmentId } from './domain/equipment';
import { buildMissionScore } from './domain/missionScore';
import './styles/app.css';
import { Color4, Engine, Scene } from '@babylonjs/core';
import { AudioManager } from './core/AudioManager';
import { buildCareerReport } from './domain/assessment';
import { createInitialGameState } from './domain/scenarioData';
import { reduceSession } from './domain/sessionReducer';
import { GameAction, GameState } from './domain/types';
import { raycastInteractable } from './engine/interaction';
import { PlayerController } from './engine/playerController';
import { LogisticsApiClient } from './persistence/apiClient';
import { clearLocalState, loadLocalState, saveLocalState, setSaveAccount } from './persistence/localSave';
import { getMissionDisplay } from './ui/missionGuidance';
import { getNpcDialogue } from './ui/npcModal';
import { renderPreSurveyModal, renderReflectionModal, renderReportModal } from './ui/surveyReportModal';
import { renderWmsContent, WmsTab } from './ui/wmsModal';
import { InteractableMetadata } from './world/layoutData';
import { buildWarehouseWorld } from './world/warehouseBuilder';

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
  let lowQuality = new URLSearchParams(location.search).get('quality') === 'low';

  // Account lookup and GLB loading are independent network operations.
  const accountPromise = api.identify();

  const engine = new Engine(canvas, !lowQuality, { preserveDrawingBuffer: false, stencil: true });
  engine.setHardwareScalingLevel(lowQuality ? 2 : 1);
  const scene = new Scene(engine);
  scene.clearColor = new Color4(0.06, 0.09, 0.15, 1);

  const player = new PlayerController(scene, canvas);
  player.applySettings({reducedMotion: matchMedia('(prefers-reduced-motion: reduce)').matches});
  player.setPaused(true);

  const showToast = (msg: string, kind: 'info' | 'ok' | 'err' = 'info'): void => {
    const el = document.createElement('div');
    el.className = `toast ${kind === 'ok' ? 'ok' : kind === 'err' ? 'err' : ''}`;
    el.textContent = msg;
    toastBox.appendChild(el);
    setTimeout(() => el.remove(), 3600);
  };

  await buildWarehouseWorld(scene, lowQuality);
  setSaveAccount(await accountPromise);
  const saved = loadLocalState();
  if (saved.status === 'ok' && saved.envelope) state = saved.envelope.state;
  if (saved.status === 'corrupt' && saved.message) showToast(saved.message, 'err');

  // Try optional PHP session sync
  const synced = await api.initSession(state.seed, saved.envelope?.serverSessionId ?? null);
  const replayed = synced && await api.replay(state);
  syncStatusEl.textContent = replayed ? '☁️ Đã đồng bộ tài khoản' : '💾 Lưu trên thiết bị (chưa đồng bộ)';

  const updateHud = (): void => {
    const m = getMissionDisplay(state);
    document.getElementById('hud-step')!.textContent = `${m.stepLabel} · Điểm nhiệm vụ: ${buildMissionScore(state).total}/100`;
    document.getElementById('hud-title')!.textContent = m.title;
    document.getElementById('hud-desc')!.textContent = m.instruction;
    (document.getElementById('hud-progress') as HTMLElement).style.width = `${m.progressPercent}%`;
  };

  const closeModal = (): void => {
    activeModal = 'none';
    modalBackdrop.classList.remove('open');
    modalBackdrop.innerHTML = '';
    player.setPaused(false);
    canvas.focus({preventScroll:true});
  };

  const dispatch = (action: GameAction): void => {
    const prevPhase = state.phase;
    const res = reduceSession(state, action);
    state = res.state;
    if (state.phase !== prevPhase) hintLevel = 1;
    if (res.accepted) {
      audio.play(state.phase !== prevPhase ? 'complete' : 'scan');
      showToast(res.message, 'ok');
      saveLocalState(state, api.isSynced() ? 'synced' : 'local-only', api.getSessionId());
      if (res.event) {
        const payload = {...action, ...res.event.payload};
        state.syncEvents = [...(state.syncEvents || []), {seq:state.seq,type:action.type,payload}];
        void api.sendEvent(state.seq, action.type, payload).then(ok => {
          if (!ok) syncStatusEl.textContent = '💾 Đã lưu thiết bị · Chưa xác nhận đồng bộ';
        });
      }
    } else {
      audio.play('error');
      showToast(res.message, 'err');
    }

    saveLocalState(state, api.isSynced() ? 'synced' : 'local-only', api.getSessionId());
    updateHud();
    if (activeModal === 'equipment') renderEquipmentModal(modalBackdrop, equipmentId, state, dispatch, closeModal);

    if (state.phase === 'reflection' && activeModal !== 'reflection') {
      openReflectionModal();
      return;
    }
    if (state.phase === 'completed' && action.type === 'SUBMIT_POST_AND_REFLECTION') {
      const report = buildCareerReport(state);
      void api.finishSession(state, report).then(ok => { syncStatusEl.textContent = ok ? '☁️ Server đã xác minh nghiệp vụ ca làm' : '💾 Báo cáo cục bộ · Chưa xác minh trên server'; });
      openReportModal();
      return;
    }
    if (activeModal === 'wms') {
      renderWms();
    }
  };

  const forklift = new ForkliftController(scene, player, () => state, () => activeModal !== 'none', dispatch, showToast);

  const renderWms = (): void => {
    activeModal = 'wms';
    player.setPaused(true);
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
      closeModal
    );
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
    modalBackdrop.classList.add('open');
    renderReflectionModal(modalBackdrop, dispatch, () => {});
  };

  const openReportModal = (): void => {
    activeModal = 'report';
    player.setPaused(true);
    modalBackdrop.classList.add('open');
    renderReportModal(
      modalBackdrop,
      state,
      async () => {
        clearLocalState();
        state = createInitialGameState();
        await api.initSession(state.seed);
        saveLocalState(state, api.isSynced() ? 'synced' : 'local-only', api.getSessionId());
        updateHud();
        closeModal();
      },
      closeModal
    );
    const actions = modalBackdrop.querySelector('.modal-foot');
    if (actions) {
      const link = document.createElement('a'); link.className='btn'; link.href='../../index.php?page=dashboard'; link.textContent='Tiếp tục hành trình trên website'; actions.append(link);
      const retry = document.createElement('button'); retry.className='btn'; retry.textContent='Thử đồng bộ báo cáo';
      retry.onclick=async()=>{retry.disabled=true;const ok=await api.replay(state)&&await api.finishSession(state,buildCareerReport(state));syncStatusEl.textContent=ok?'☁️ Server đã xác minh nghiệp vụ ca làm':'💾 Báo cáo cục bộ · Chưa đồng bộ';retry.disabled=false;};actions.append(retry);
    }
  };

  const openPauseModal = (): void => {
    activeModal = 'pause';
    player.setPaused(true);
    modalBackdrop.classList.add('open');
    modalBackdrop.innerHTML = `
      <div class="modal-card" style="max-width:520px;">
        <div class="modal-head"><h2>Tạm dừng & Cài đặt</h2><button class="btn" id="p-resume">Tiếp tục</button></div>
        <div class="modal-body">
          <div class="card-box">
            <label for="p-volume">Âm lượng</label><input id="p-volume" type="range" min="0" max="1" step="0.05" value="0.45">
            <label style="display:block;margin-bottom:6px;">Độ nhạy chuột: <b id="sens-val">1.0</b></label>
            <input type="range" id="p-sens" min="0.5" max="2.0" step="0.1" value="1.0" />
          </div>
          <div class="card-box">
            <label style="display:flex;align-items:center;gap:8px;cursor:pointer;">
              <input type="checkbox" id="p-reduced" /> Giảm chuyển động camera (Reduced Motion)
            </label>
          </div>
          <div style="display:flex;gap:8px;flex-wrap:wrap;">
            <button class="btn" id="p-reset-pos">Về vị trí xuất phát (Nếu bị kẹt)</button>
            <button class="btn" id="p-quality">Đổi chất lượng: ${lowQuality ? 'Tiết kiệm' : 'Tiêu chuẩn'}</button><button class="btn" id="p-restart">Chơi lại từ đầu</button>
            ${state.phase === 'completed' ? `<button class="btn btn-primary" id="p-report">Xem báo cáo</button>` : ''}
          </div>
        </div>
        <div class="modal-foot">
          <button class="btn btn-primary" id="p-resume-2">Quay lại kho 3D</button>
        </div>
      </div>
    `;
    modalBackdrop.querySelector('#p-quality')?.addEventListener('click', () => { saveLocalState(state, 'local-only', api.getSessionId()); const u=new URL(location.href);u.searchParams.set('quality',lowQuality?'standard':'low');location.assign(u.href); });
    modalBackdrop.querySelector<HTMLInputElement>('#p-volume')?.addEventListener('input', (event) => audio.setVolume(Number((event.target as HTMLInputElement).value)));
    const sensEl = modalBackdrop.querySelector('#p-sens') as HTMLInputElement;
    sensEl.addEventListener('input', () => {
      const val = Number(sensEl.value);
      modalBackdrop.querySelector('#sens-val')!.textContent = val.toFixed(1);
      player.applySettings({ sensitivity: val });
    });
    const redEl = modalBackdrop.querySelector('#p-reduced') as HTMLInputElement;
    redEl.addEventListener('change', () => player.applySettings({ reducedMotion: redEl.checked }));
    modalBackdrop.querySelector('#p-reset-pos')?.addEventListener('click', () => {
      if (state.transport?.vehicle.occupied && !forklift.exit()) return;
      player.resetPosition();
      closeModal();
      showToast('Đã đưa bạn về Văn phòng điều phối (Vùng A).', 'info');
    });
    modalBackdrop.querySelector('#p-restart')?.addEventListener('click', async () => {
      clearLocalState();
      state = createInitialGameState();
      await api.initSession(state.seed);
      saveLocalState(state, 'local-only', api.getSessionId());
      updateHud();
      player.resetPosition();
      closeModal();
    });
    modalBackdrop.querySelector('#p-report')?.addEventListener('click', openReportModal);
    modalBackdrop.querySelector('#p-resume')?.addEventListener('click', closeModal);
    modalBackdrop.querySelector('#p-resume-2')?.addEventListener('click', closeModal);
  };

  const openStartModal = (): void => {
    activeModal = 'start';
    player.setPaused(true);
    modalBackdrop.classList.add('open');
    const hasResume = saved.status === 'ok' && state.seq > 0 && state.phase !== 'completed';
    modalBackdrop.innerHTML = `
      <div class="modal-card" style="max-width:620px;">
        <div class="modal-head"><h2>Ca làm đầu tiên — Chuyến hàng cuối ngày</h2></div>
        <div class="modal-body">
          <p>Bạn vào vai <b>Nhân viên vận hành kho & hỗ trợ điều phối đơn hàng</b> tại Trung tâm phân phối Bình An.</p>
          <div class="card-box" style="font-size:13px;color:#cbd5e1;">
            <p>Thời lượng dự kiến: 15–20 phút. Xe nâng dùng bàn phím; nên trải nghiệm trên máy tính. Đầu ca có thể luyện lái trước khi kiểm đếm.</p><div><b>Điều khiển:</b> WASD / Phím mũi tên để đi · Q/C xoay trái/phải · I/K nhìn lên/xuống · Nhấp vào màn hình để xoay góc nhìn · <b>E</b> để tương tác · <b>Tab</b> mở WMS · <b>Esc</b> mở Menu.</div>
          </div>
          <div class="card-box" style="font-size:12px;color:#94a3b8;">
            Trải nghiệm mô phỏng giúp bạn tìm hiểu quy trình kho vận thực tế; không dùng để chấm điểm hay kết luận năng lực tuyệt đối.
          </div>
        </div>
        <div class="modal-foot">
          ${hasResume ? `<button class="btn btn-success" id="start-resume">Tiếp tục ca đang chơi (${state.phase})</button>` : ''}
          <button class="btn btn-primary" id="start-new">${hasResume ? 'Bắt đầu ca mới' : 'Bắt đầu trải nghiệm →'}</button>
        </div>
      </div>
    `;
    modalBackdrop.querySelector('#start-resume')?.addEventListener('click', () => {
      audio.unlock();
      closeModal();
    });
    modalBackdrop.querySelector('#start-new')?.addEventListener('click', async () => {
      audio.unlock();
      if (hasResume || state.phase === 'completed') {
        clearLocalState();
        state = createInitialGameState();
        await api.initSession(state.seed);
        saveLocalState(state, 'local-only', api.getSessionId());
        updateHud();
      }
      activeModal = 'pre';
      renderPreSurveyModal(modalBackdrop, dispatch, closeModal);
    });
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
    if (e.key === 'Escape') {
      if (activeModal !== 'none' && activeModal !== 'start' && activeModal !== 'pre') {
        closeModal();
      } else if (activeModal === 'none') {
        openPauseModal();
      }
      return;
    }
    if (e.key === 'Tab') {
      if (activeModal === 'none') { e.preventDefault(); openWms(); }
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

  canvas.addEventListener('click', () => {
    audio.unlock();
    if (activeModal === 'none' && !isTouchDevice()) {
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
    const m = getMissionDisplay(state);
    const msg = m.hints[Math.min(2, hintLevel - 1)];
    dispatch({ type: 'USE_HINT', phase: state.phase, level: hintLevel });
    hintLevel = hintLevel >= 3 ? 1 : hintLevel + 1;
    showToast(msg, 'info');
  });
  interactPrompt.addEventListener('click', triggerInteract);

  // Mobile touch controls
  if (isTouchDevice()) {
    document.getElementById('mobile-controls')!.classList.add('enabled');
    const joyZone = document.getElementById('joystick-zone')!;
    const joyKnob = document.getElementById('joystick-knob')!;
    let joyId: number | null = null;
    let lookId: number | null = null;
    let lastLook = { x: 0, y: 0 };

    joyZone.addEventListener('touchstart', (e) => {
      const t = e.changedTouches[0];
      joyId = t.identifier;
    });
    joyZone.addEventListener('touchmove', (e) => {
      e.preventDefault();
      for (const t of Array.from(e.changedTouches)) {
        if (t.identifier === joyId) {
          const rect = joyZone.getBoundingClientRect();
          const cx = rect.left + rect.width / 2;
          const cy = rect.top + rect.height / 2;
          const maxR = rect.width / 2 - 16;
          const dx = Math.max(-maxR, Math.min(maxR, t.clientX - cx));
          const dy = Math.max(-maxR, Math.min(maxR, t.clientY - cy));
          joyKnob.style.transform = `translate(calc(-50% + ${dx}px), calc(-50% + ${dy}px))`;
          player.setMobileMove(dx / maxR, dy / maxR);
        }
      }
    });
    const resetJoy = () => {
      joyId = null;
      joyKnob.style.transform = 'translate(-50%, -50%)';
      player.setMobileMove(0, 0);
    };
    joyZone.addEventListener('touchend', resetJoy);
    joyZone.addEventListener('touchcancel', resetJoy);

    canvas.addEventListener('touchstart', (e) => {
      const t = e.changedTouches[0];
      if (t.clientX > window.innerWidth * 0.35) {
        lookId = t.identifier;
        lastLook = { x: t.clientX, y: t.clientY };
      }
    });
    canvas.addEventListener('touchmove', (e) => {
      for (const t of Array.from(e.changedTouches)) {
        if (t.identifier === lookId) {
          player.rotateByDelta(t.clientX - lastLook.x, t.clientY - lastLook.y);
          lastLook = { x: t.clientX, y: t.clientY };
        }
      }
    });
    document.getElementById('mobile-interact-btn')!.addEventListener('click', triggerInteract);
    document.getElementById('mobile-wms-btn')!.addEventListener('click', () => openWms());
  }

  saveLocalState(state, 'local-only', api.getSessionId());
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

  engine.runRenderLoop(() => {
    if (activeModal === 'none') {
      currentTarget = raycastInteractable(scene);
      if (state.transport?.vehicle.occupied) currentTarget = {interactKind:'equipment',interactId:'forklift',interactLabel:`Xe nâng · ${state.transport.vehicle.load ? 'Có tải → '+state.transport.vehicle.load : 'Không tải'} · R/F nâng hạ · G nhận/đặt · E rời xe`};
      if (currentTarget) {
        interactLabel.textContent = currentTarget.interactLabel;
        interactPrompt.classList.add('visible');
      } else {
        interactPrompt.classList.remove('visible');
      }
    } else {
      interactPrompt.classList.remove('visible');
    }
    scene.render();
  });

  window.addEventListener('resize', () => engine.resize());
  window.addEventListener('beforeunload', () => {
    saveLocalState(state, 'local-only', api.getSessionId());
    forklift.dispose();
    player.dispose();
    scene.dispose();
    engine.dispose();
  });
}

void bootstrap();
