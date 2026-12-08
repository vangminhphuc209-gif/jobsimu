/**
 * JobSimu - Step 1 / 4: Quick Self-Discovery (5 questions)
 */
(function () {
  'use strict';

  const root = document.getElementById('discoverApp');
  const dataNode = document.getElementById('discoverBootstrapData');
  if (!root || !dataNode) return;

  const bootstrap = JSON.parse(dataNode.textContent || '{}');
  const QUESTIONS = Array.isArray(bootstrap.questions) ? bootstrap.questions : [];
  const apiUrl = root.dataset.apiUrl || 'index.php?page=discover-api';
  const storageKey = root.dataset.storageKey || 'jobsimu_discover_v1_guest';
  const isLoggedIn = root.dataset.loggedIn === '1';
  const csrfToken = root.dataset.csrf || '';

  const quizView = document.getElementById('discoverQuizView');
  const resultView = document.getElementById('discoverResultView');
  const stepLabel = document.getElementById('discoverStepLabel');
  const saveHint = document.getElementById('discoverSaveHint');
  const progressBarWrap = document.getElementById('discoverProgressBarWrap');
  const progressFill = document.getElementById('discoverProgressFill');
  const questionBody = document.getElementById('discoverQuestionBody');
  const prevBtn = document.getElementById('discoverPrevBtn');
  const skipBtn = document.getElementById('discoverSkipBtn');
  const nextBtn = document.getElementById('discoverNextBtn');
  const summaryContent = document.getElementById('discoverSummaryContent');
  const editBtn = document.getElementById('discoverEditBtn');
  const continueLink = document.getElementById('discoverContinue');
  const transferStatus = document.getElementById('discoverTransferStatus');
  const retrySave = document.getElementById('discoverRetrySave');
  let importGuest = Boolean(bootstrap.import_guest);
  let saving = false;
  let guestReady = false;

  function esc(str) {
    return String(str || '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#039;');
  }

  let state = {
    index: 0,
    completed: false,
    answers: {},
    summary: null,
  };

  // Keep unfinished edits in this tab; authenticated imports take precedence.
  try {
    const localRaw = sessionStorage.getItem(storageKey);
    if (localRaw) {
      const parsed = JSON.parse(localRaw);
      if (parsed && typeof parsed === 'object') {
        state = {
          index: Math.max(0, Math.min(QUESTIONS.length - 1, Number(parsed.index) || 0)),
          completed: Boolean(parsed.completed),
          answers: parsed.answers && typeof parsed.answers === 'object' ? parsed.answers : {},
          summary: parsed.summary || null,
        };
      }
    }
  } catch (e) {}

  if (bootstrap.initial && bootstrap.initial.answers && (importGuest || state.completed || !Object.keys(state.answers).length)) {
    state.answers = bootstrap.initial.answers;
    state.completed = Boolean(bootstrap.initial.completed);
    state.summary = bootstrap.initial.summary || null;
  }

  function ensureEntry(qid) {
    if (!state.answers[qid] || typeof state.answers[qid] !== 'object') {
      state.answers[qid] = { selected: [], other_text: '', skipped: false };
    }
    if (!Array.isArray(state.answers[qid].selected)) {
      state.answers[qid].selected = [];
    }
    return state.answers[qid];
  }

  function saveLocal() {
    try {
      sessionStorage.setItem(storageKey, JSON.stringify(state));
    } catch (e) {}
  }

  async function syncServer(completed) {
    saveLocal();
    if (saveHint) {
      saveHint.textContent = 'Đang lưu...';
    }
    try {
      const res = await fetch(apiUrl, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'X-CSRF-Token': csrfToken,
          Accept: 'application/json',
        },
        credentials: 'same-origin',
        body: JSON.stringify({
          csrf: csrfToken,
          answers: state.answers,
          completed: Boolean(completed),
          import_guest: importGuest,
          account_context: Number(bootstrap.account_context) || 0,
        }),
      });
      const data = await res.json();
      if (!res.ok || !data.ok) {
        throw new Error(data.error || 'Không thể lưu lúc này.');
      }
      state.summary = data.summary || state.summary;
      if (!isLoggedIn) guestReady = true;
      saveLocal();
      if (saveHint) {
        saveHint.textContent = data.saved_to_server
          ? 'Đã lưu vào tài khoản của bạn'
          : 'Đã giữ kết quả trong phiên này để tiếp tục đăng ký';
      }
      return data;
    } catch (err) {
      if (saveHint) {
        saveHint.textContent = 'Chưa lưu được kết quả. Hãy kiểm tra kết nối hoặc tải lại trang nếu tài khoản đã thay đổi.';
      }
      return null;
    }
  }

  async function completeDiscovery() {
    if (saving) return;
    saving = true;
    nextBtn.disabled = skipBtn.disabled = prevBtn.disabled = true;
    questionBody.inert = true;
    state.completed = false;
    const result = await syncServer(true);
    saving = false;
    questionBody.inert = false;
    nextBtn.disabled = skipBtn.disabled = false;
    prevBtn.disabled = state.index === 0;
    if (result) {
      state.completed = true;
      saveLocal();
      renderResult(result.summary);
    }
  }

  async function importDraft() {
    if (!importGuest || saving) return;
    saving = true;
    continueLink.setAttribute('aria-disabled', 'true');
    editBtn.disabled = true;
    retrySave.hidden = true;
    transferStatus.textContent = 'Đang lưu kết quả khám phá vào tài khoản…';
    const result = await syncServer(state.completed);
    saving = false;
    if (result && result.saved_to_server) {
      importGuest = false;
      continueLink.removeAttribute('aria-disabled');
      editBtn.disabled = false;
      transferStatus.textContent = 'Kết quả khám phá ban đầu đã được lưu. Bạn có thể tiếp tục với Holland.';
      try { sessionStorage.removeItem('jobsimu_discover_v1_guest'); } catch (e) {}
    } else {
      transferStatus.textContent = 'Chưa lưu được vào tài khoản. Hãy thử lại trước khi tiếp tục; bản nháp vẫn được giữ trong phiên này.';
      retrySave.hidden = false;
    }
  }
  continueLink?.addEventListener('click', event => {
    if (importGuest || (!isLoggedIn && !guestReady)) event.preventDefault();
  });
  resultView.querySelectorAll('a[href*="page=login"]').forEach(link => {
    link.addEventListener('click', event => {
      if (!guestReady) event.preventDefault();
    });
  });
  retrySave?.addEventListener('click', importDraft);
  document.querySelectorAll('[data-discover-feedback]').forEach(button => {
    button.addEventListener('click', () => {
      document.querySelectorAll('[data-discover-feedback]').forEach(other => {
        other.setAttribute('aria-pressed', String(other === button));
      });
      document.getElementById('discoverFeedbackMessage').textContent = button.dataset.discoverFeedback === 'different'
        ? 'Bạn có thể chọn “Sửa câu trả lời” bên dưới. Nhận xét này chỉ là gợi mở, không phải kết luận về bạn.'
        : 'Hãy tiếp tục khám phá và đối chiếu với trải nghiệm thực tế của bạn. Mỗi bài bổ sung một góc nhìn.';
    });
  });

  function renderQuestion() {
    const q = QUESTIONS[state.index];
    if (!q) return;

    quizView.hidden = false;
    resultView.hidden = true;

    const entry = ensureEntry(q.id);
    const total = QUESTIONS.length;
    stepLabel.textContent = `Câu ${state.index + 1}/${total}`;
    const pct = Math.round(((state.index + 1) / total) * 100);
    progressFill.style.width = `${pct}%`;
    progressBarWrap.setAttribute('aria-valuenow', String(state.index + 1));

    prevBtn.disabled = state.index === 0;
    nextBtn.textContent = state.index === total - 1 ? 'Xem gợi ý khám phá →' : 'Tiếp tục →';

    const exclusiveId = q.exclusive_option ? q.exclusive_option.id : null;
    const isExclusiveSelected = exclusiveId !== null && entry.selected.includes(exclusiveId);
    const nonExclusiveCount = isExclusiveSelected ? 0 : entry.selected.length;

    let html = `<h2 class="discover-q-title">${esc(q.text)}</h2>`;
    if (q.helper) {
      html += `<p class="discover-q-helper">${esc(q.helper)}</p>`;
    }

    if (q.type === 'multi') {
      html += `<div class="discover-counter-row">
        <span class="discover-counter-pill" id="discoverCounter">Đã chọn ${nonExclusiveCount}/${q.max}</span>
        ${isExclusiveSelected ? '<span class="discover-counter-note">Đang chọn “Mình chưa rõ”</span>' : ''}
      </div>`;
    }

    html += `<div class="discover-options-grid ${q.options.length > 8 ? 'is-compact' : ''}" role="group" aria-label="${esc(q.text)}">`;

    q.options.forEach(opt => {
      const checked = entry.selected.includes(opt.id);
      const disabled = q.type === 'multi' && !checked && !isExclusiveSelected && nonExclusiveCount >= q.max;
      html += `<button
        type="button"
        class="discover-opt-btn${checked ? ' is-selected' : ''}"
        data-opt-id="${esc(opt.id)}"
        aria-pressed="${checked ? 'true' : 'false'}"
        ${disabled ? 'disabled' : ''}
      >
        <span class="discover-opt-check" aria-hidden="true">${checked ? '✓' : ''}</span>
        <span>${esc(opt.label)}</span>
      </button>`;
    });

    if (q.allow_other) {
      const otherChecked = entry.selected.includes('khac');
      const otherDisabled = q.type === 'multi' && !otherChecked && !isExclusiveSelected && nonExclusiveCount >= q.max;
      html += `<button
        type="button"
        class="discover-opt-btn${otherChecked ? ' is-selected' : ''}"
        data-opt-id="khac"
        aria-pressed="${otherChecked ? 'true' : 'false'}"
        ${otherDisabled ? 'disabled' : ''}
      >
        <span class="discover-opt-check" aria-hidden="true">${otherChecked ? '✓' : ''}</span>
        <span>Khác (tự nhập ngắn)</span>
      </button>`;
    }

    html += `</div>`;

    if (q.allow_other && entry.selected.includes('khac')) {
      html += `<div class="discover-other-wrap">
        <label class="form-label" for="discoverOtherInput">Ghi ngắn lựa chọn khác của bạn</label>
        <input
          id="discoverOtherInput"
          type="text"
          class="form-input"
          maxlength="120"
          value="${esc(entry.other_text || '')}"
          placeholder="${esc(q.other_placeholder || 'Nhập ngắn...')}"
        >
      </div>`;
    }

    if (q.exclusive_option) {
      html += `<div class="discover-exclusive-wrap">
        <button
          type="button"
          class="discover-exclusive-btn${isExclusiveSelected ? ' is-selected' : ''}"
          data-exclusive-id="${esc(q.exclusive_option.id)}"
          aria-pressed="${isExclusiveSelected ? 'true' : 'false'}"
        >
          <span class="discover-opt-check" aria-hidden="true">${isExclusiveSelected ? '✓' : ''}</span>
          <span>${esc(q.exclusive_option.label)}</span>
        </button>
      </div>`;
    }

    questionBody.innerHTML = html;

    questionBody.querySelectorAll('[data-opt-id]').forEach(btn => {
      btn.addEventListener('click', () => {
        const oid = btn.dataset.optId;
        entry.skipped = false;
        if (q.type === 'single') {
          entry.selected = entry.selected.includes(oid) ? [] : [oid];
        } else {
          // Deselect exclusive option whenever a regular option is chosen
          if (exclusiveId) {
            entry.selected = entry.selected.filter(id => id !== exclusiveId);
          }
          if (entry.selected.includes(oid)) {
            entry.selected = entry.selected.filter(id => id !== oid);
          } else if (entry.selected.length < q.max) {
            entry.selected.push(oid);
          }
        }
        saveLocal();
        renderQuestion();
      });
    });

    const exBtn = questionBody.querySelector('[data-exclusive-id]');
    if (exBtn) {
      exBtn.addEventListener('click', () => {
        const exId = exBtn.dataset.exclusiveId;
        entry.skipped = false;
        if (entry.selected.includes(exId)) {
          entry.selected = [];
        } else {
          entry.selected = [exId];
          entry.other_text = '';
        }
        saveLocal();
        renderQuestion();
      });
    }

    const otherInput = document.getElementById('discoverOtherInput');
    if (otherInput) {
      otherInput.addEventListener('input', () => {
        entry.other_text = otherInput.value.slice(0, 120);
        saveLocal();
      });
    }
  }

  function renderResult(summary) {
    if (!summary) return;
    quizView.hidden = true;
    resultView.hidden = false;

    const listOrEmpty = (arr, fallback) =>
      Array.isArray(arr) && arr.length > 0
        ? arr.map(t => `<span class="discover-tag">${esc(t)}</span>`).join('')
        : `<span class="text-xs text-slate-400">${esc(fallback)}</span>`;

    const directions = Array.isArray(summary.directions) ? summary.directions : [];
    const lookupBase = bootstrap.urls?.lookup_majors || 'index.php?page=lookup&tab=majors';

    let html = `
      <details class="discover-recap-box">
        <summary>Xem lại lựa chọn của bạn</summary>
      <div class="discover-recap-grid">
        <div class="discover-recap-box">
          <h3>Môn học &amp; Hoạt động nổi bật</h3>
          <div class="discover-tag-list">${listOrEmpty([...(summary.subjects_labels || []), ...(summary.activities_labels || [])], 'Chưa chọn cụ thể')}</div>
        </div>
        <div class="discover-recap-box">
          <h3>Vai trò &amp; Giá trị ưu tiên</h3>
          <div class="discover-tag-list">${listOrEmpty([...(summary.role_labels || []), ...(summary.values_labels || [])], 'Chưa chọn cụ thể')}</div>
        </div>
        <div class="discover-recap-box">
          <h3>Điều bạn đang phân vân</h3>
          <div class="discover-tag-list">${listOrEmpty(summary.concern_labels || [], 'Chưa ghi nhận băn khoăn cụ thể')}</div>
        </div>
      </div>

      </details>
      <div class="discover-directions-section">
        <h3 class="text-base font-bold text-slate-900 mb-3">Ngành nào khiến bạn tò mò?</h3>
        <div class="discover-directions-list">
    `;

    directions.forEach(dir => {
      const queryPart = dir.lookup_query ? `&q=${encodeURIComponent(dir.lookup_query)}` : '';
      const reasons = Array.isArray(dir.reasons) && dir.reasons.length
        ? `Từ lựa chọn: ${dir.reasons.slice(0, 2).map(reason => reason.replace(/^bạn (chọn môn |thích |thoải mái ở vai trò )/u, '')).join(' · ')}.`
        : 'Hướng gợi mở để bạn đọc thêm thông tin ngành.';
      html += `
        <article class="discover-direction-card">
          <div>
            <h4>${esc(dir.title)}</h4>
            <p>${esc(reasons)}</p>
          </div>
          <div class="discover-direction-links">
            <a class="btn btn-outline btn-sm" href="${lookupBase}${queryPart}">Xem ngành liên quan →</a>
          </div>
        </article>
      `;
    });

    html += `</div></div>`;

    if (directions[0] && directions[0].lookup_query) {
      const primaryCta = document.getElementById('discoverPrimaryCta');
      if (primaryCta) {
        primaryCta.href = `${lookupBase}&q=${encodeURIComponent(directions[0].lookup_query)}`;
      }
    }

    summaryContent.innerHTML = html;
  }

  prevBtn.addEventListener('click', () => {
    if (state.index > 0) {
      state.index--;
      saveLocal();
      renderQuestion();
    }
  });

  skipBtn.addEventListener('click', async () => {
    const q = QUESTIONS[state.index];
    if (q) {
      state.answers[q.id] = { selected: [], other_text: '', skipped: true };
    }
    if (state.index < QUESTIONS.length - 1) {
      state.index++;
      saveLocal();
      renderQuestion();
    } else {
      await completeDiscovery();
    }
  });

  nextBtn.addEventListener('click', async () => {
    if (state.index < QUESTIONS.length - 1) {
      state.index++;
      saveLocal();
      renderQuestion();
    } else {
      await completeDiscovery();
    }
  });

  if (editBtn) {
    editBtn.addEventListener('click', () => {
      state.completed = false;
      state.index = 0;
      saveLocal();
      renderQuestion();
    });
  }

  // Boot
  if (state.completed && state.summary) {
    renderResult(state.summary);
    // Recalculate guest results and refresh the session draft before auth.
    if (importGuest) importDraft();
    else if (!isLoggedIn) {
      editBtn.disabled = true;
      syncServer(true).then(result => {
        editBtn.disabled = false;
        if (result) renderResult(result.summary);
        else transferStatus.textContent = 'Chưa kết nối được máy chủ. Quay lại câu hỏi cuối và thử lưu trước khi đăng ký để giữ kết quả.';
      });
    }
  } else {
    renderQuestion();
  }
})();
