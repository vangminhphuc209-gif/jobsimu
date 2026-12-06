(function () {
  'use strict';

  var cfg = window.__JOBSIMU_TOUR__ || null;
  if (!cfg || !cfg.user_id) {
    return;
  }

  var reducedMotion = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  var activeElements = [];
  var activeStep = null;
  var prevFocusedEl = null;
  var listenersAttached = false;
  var repositionTimer = null;
  var renderGeneration = 0;

  function storageKey() {
    return 'jobsimu_tour_' + (cfg.tour_state && cfg.tour_state.tour_version ? cfg.tour_state.tour_version : 'v1') + '_u_' + String(cfg.user_id);
  }

  function safeSetLocalCache(state) {
    try {
      window.localStorage.setItem(storageKey(), JSON.stringify({
        status: state.status,
        current_step_id: state.current_step_id,
        ts: Date.now()
      }));
    } catch (e) {}
  }

  function postTourAction(action, stepId) {
    if (!cfg.api_url || !cfg.csrf) {
      return Promise.resolve(null);
    }
    return fetch(cfg.api_url, {
      method: 'POST',
      credentials: 'same-origin',
      headers: {
        'Content-Type': 'application/json',
        'X-CSRF-Token': cfg.csrf
      },
      body: JSON.stringify({
        action: action,
        step_id: stepId || null,
        csrf: cfg.csrf
      })
    })
      .then(function (res) {
        return res.ok ? res.json() : null;
      })
      .then(function (json) {
        if (json && json.ok && json.tour_state) {
          cfg.tour_state = json.tour_state;
          safeSetLocalCache(json.tour_state);
        }
        return json;
      })
      .catch(function () {
        // Fail-safe: tour API errors must never block student work
        return null;
      });
  }

  function clearOverlay(restoreFocus) {
    renderGeneration += 1;
    if (repositionTimer) {
      clearTimeout(repositionTimer);
      repositionTimer = null;
    }
    window.__JOBSIMU_TOUR_ACTIVE_REFS__ = null;
    activeElements.forEach(function (el) {
      if (el && el.parentNode) {
        el.parentNode.removeChild(el);
      }
    });
    activeElements = [];
    activeStep = null;
    if (listenersAttached) {
      window.removeEventListener('scroll', scheduleReposition, true);
      window.removeEventListener('resize', scheduleReposition);
      window.removeEventListener('orientationchange', scheduleReposition);
      document.removeEventListener('keydown', onKeyDown);
      listenersAttached = false;
    }
    if (restoreFocus && prevFocusedEl && typeof prevFocusedEl.focus === 'function') {
      try {
        prevFocusedEl.focus();
      } catch (e) {}
      prevFocusedEl = null;
    }
  }

  function onKeyDown(e) {
    if (e.key === 'Escape') {
      e.preventDefault();
      var stepId = activeStep ? activeStep.id : null;
      clearOverlay(true);
      postTourAction('dismiss', stepId);
    }
  }

  function getHeaderHeight() {
    var header = document.querySelector('header.nav-header');
    if (!header) return 0;
    var r = header.getBoundingClientRect();
    return r.height || 0;
  }

  function findStepById(stepId) {
    var steps = cfg.steps || [];
    for (var i = 0; i < steps.length; i++) {
      if (steps[i].id === stepId) return { step: steps[i], index: i };
    }
    return null;
  }

  function waitForTarget(selector, timeoutMs) {
    return new Promise(function (resolve) {
      var el = document.querySelector(selector);
      if (el && el.offsetParent !== null) {
        resolve(el);
        return;
      }
      var elapsed = 0;
      var interval = 100;
      var timer = setInterval(function () {
        elapsed += interval;
        var found = document.querySelector(selector);
        if (found && found.offsetParent !== null) {
          clearInterval(timer);
          resolve(found);
        } else if (elapsed >= timeoutMs) {
          clearInterval(timer);
          resolve(null);
        }
      }, interval);
    });
  }

  function createEl(tag, className, attrs) {
    var el = document.createElement(tag);
    if (className) el.className = className;
    if (attrs) {
      Object.keys(attrs).forEach(function (k) {
        el.setAttribute(k, attrs[k]);
      });
    }
    return el;
  }

  function renderWelcomeCard() {
    clearOverlay(false);
    prevFocusedEl = document.activeElement;

    var backdrop = createEl('div', 'jobsimu-tour-welcome-backdrop');
    var card = createEl('div', 'jobsimu-tour-welcome', {
      role: 'dialog',
      'aria-modal': 'true',
      'aria-labelledby': 'tour-welcome-title'
    });

    var header = createEl('div', 'jobsimu-tour-header');
    var title = createEl('h2', 'jobsimu-tour-title', { id: 'tour-welcome-title' });
    title.textContent = 'Chào mừng bạn đến với JobSimu';
    var closeBtn = createEl('button', 'jobsimu-tour-close', { type: 'button', 'aria-label': 'Đóng hướng dẫn' });
    closeBtn.textContent = '×';
    header.appendChild(title);
    header.appendChild(closeBtn);

    var body = createEl('p', 'jobsimu-tour-body');
    body.textContent = 'Website sẽ đồng hành cùng bạn qua 4 chặng: Khám phá bản thân (5 bài đánh giá chuẩn hóa), Trải nghiệm mô phỏng nghề, Tra cứu & So sánh ngành/trường, và Lập kế hoạch hành động.';

    var actions = createEl('div', 'jobsimu-tour-actions');
    var right = createEl('div', 'jobsimu-tour-actions-right');
    var laterBtn = createEl('button', 'jobsimu-tour-btn jobsimu-tour-btn-secondary', { type: 'button' });
    laterBtn.textContent = 'Để sau';
    var startBtn = createEl('button', 'jobsimu-tour-btn jobsimu-tour-btn-primary', { type: 'button' });
    startBtn.textContent = 'Bắt đầu hướng dẫn';

    right.appendChild(laterBtn);
    right.appendChild(startBtn);
    actions.appendChild(createEl('div', 'jobsimu-tour-actions-left'));
    actions.appendChild(right);

    card.appendChild(header);
    card.appendChild(body);
    card.appendChild(actions);

    document.body.appendChild(backdrop);
    document.body.appendChild(card);
    activeElements.push(backdrop, card);

    function dismissWelcome() {
      clearOverlay(true);
      postTourAction('dismiss', cfg.resolved_step_id || 'home_intro');
    }

    closeBtn.addEventListener('click', dismissWelcome);
    laterBtn.addEventListener('click', dismissWelcome);
    startBtn.addEventListener('click', function () {
      var startStepId = cfg.resolved_step_id || 'home_intro';
      postTourAction('start', startStepId);
      showStep(startStepId);
    });

    attachGlobalListeners();
    startBtn.focus();
  }

  function positionSpotlightAndTooltip(targetEl, tooltipEl, ringEl, arrowEl, parts, preferredPlacement) {
    var vw = window.innerWidth;
    var vh = window.innerHeight;
    var headerH = getHeaderHeight();

    if (!targetEl) {
      parts.forEach(function (p) {
        p.style.top = '0px';
        p.style.left = '0px';
        p.style.width = '100vw';
        p.style.height = '100vh';
      });
      ringEl.style.display = 'none';
      arrowEl.style.display = 'none';
      tooltipEl.style.top = Math.max(headerH + 16, Math.round((vh - tooltipEl.offsetHeight) / 2)) + 'px';
      tooltipEl.style.left = Math.max(12, Math.round((vw - tooltipEl.offsetWidth) / 2)) + 'px';
      return;
    }

    var rect = targetEl.getBoundingClientRect();
    var pad = 6;
    var top = Math.max(headerH + 2, rect.top - pad);
    var left = Math.max(4, rect.left - pad);
    var right = Math.min(vw - 4, rect.right + pad);
    var bottom = Math.min(vh - 4, rect.bottom + pad);
    var width = Math.max(24, right - left);
    var height = Math.max(24, bottom - top);

    // 4-panel backdrop around target
    parts[0].style.cssText = 'top:0;left:0;width:100vw;height:' + top + 'px;';
    parts[1].style.cssText = 'top:' + bottom + 'px;left:0;width:100vw;height:' + Math.max(0, vh - bottom) + 'px;';
    parts[2].style.cssText = 'top:' + top + 'px;left:0;width:' + left + 'px;height:' + height + 'px;';
    parts[3].style.cssText = 'top:' + top + 'px;left:' + right + 'px;width:' + Math.max(0, vw - right) + 'px;height:' + height + 'px;';

    ringEl.style.display = 'block';
    ringEl.style.top = top + 'px';
    ringEl.style.left = left + 'px';
    ringEl.style.width = width + 'px';
    ringEl.style.height = height + 'px';

    var tw = tooltipEl.offsetWidth;
    var th = tooltipEl.offsetHeight;
    var spaceBelow = vh - bottom - 12;
    var spaceAbove = top - headerH - 12;
    var placeBelow = preferredPlacement === 'top' ? (spaceAbove < th && spaceBelow >= spaceAbove) : (spaceBelow >= th || spaceBelow >= spaceAbove);

    var tipTop = placeBelow ? Math.min(vh - th - 12, bottom + 12) : Math.max(headerH + 12, top - th - 12);
    var targetCenterX = left + width / 2;
    var tipLeft = Math.min(Math.max(12, targetCenterX - tw / 2), vw - tw - 12);

    tooltipEl.style.top = Math.round(tipTop) + 'px';
    tooltipEl.style.left = Math.round(tipLeft) + 'px';

    arrowEl.style.display = 'block';
    arrowEl.setAttribute('data-side', placeBelow ? 'top' : 'bottom');
    var arrowX = Math.min(Math.max(18, targetCenterX - tipLeft - 6), tw - 30);
    arrowEl.style.left = Math.round(arrowX) + 'px';
  }

  function scheduleReposition() {
    if (!activeStep) return;
    if (repositionTimer) clearTimeout(repositionTimer);
    repositionTimer = setTimeout(function () {
      var els = window.__JOBSIMU_TOUR_ACTIVE_REFS__;
      if (!els) return;
      var targetEl = activeStep.target ? document.querySelector(activeStep.target) : null;
      positionSpotlightAndTooltip(targetEl, els.tooltip, els.ring, els.arrow, els.parts, activeStep.placement);
    }, 40);
  }

  function attachGlobalListeners() {
    if (listenersAttached) return;
    window.addEventListener('scroll', scheduleReposition, true);
    window.addEventListener('resize', scheduleReposition);
    window.addEventListener('orientationchange', scheduleReposition);
    document.addEventListener('keydown', onKeyDown);
    listenersAttached = true;
  }

  function showStep(stepId) {
    var found = findStepById(stepId);
    if (!found) return;
    var step = found.step;
    var stepIndex = found.index;

    clearOverlay(false);
    prevFocusedEl = document.activeElement;
    activeStep = step;
    var generation = renderGeneration;
    attachGlobalListeners();

    waitForTarget(step.target, 1200).then(function (targetEl) {
      if (generation !== renderGeneration) return;
      if (targetEl) {
        targetEl.scrollIntoView({ behavior: reducedMotion ? 'auto' : 'smooth', block: 'center' });
      }

      setTimeout(function () {
        if (generation !== renderGeneration) return;
        var parts = [
          createEl('div', 'jobsimu-tour-backdrop-part'),
          createEl('div', 'jobsimu-tour-backdrop-part'),
          createEl('div', 'jobsimu-tour-backdrop-part'),
          createEl('div', 'jobsimu-tour-backdrop-part')
        ];
        var ring = createEl('div', 'jobsimu-tour-ring');
        var tooltip = createEl('div', 'jobsimu-tour-tooltip', {
          role: 'dialog',
          'aria-modal': 'false',
          'aria-labelledby': 'tour-step-title',
          'aria-live': 'polite'
        });
        var arrow = createEl('div', 'jobsimu-tour-arrow', { 'data-side': 'top' });

        var header = createEl('div', 'jobsimu-tour-header');
        var title = createEl('h2', 'jobsimu-tour-title', { id: 'tour-step-title' });
        title.textContent = step.title;
        var closeBtn = createEl('button', 'jobsimu-tour-close', { type: 'button', 'aria-label': 'Tạm dừng hướng dẫn' });
        closeBtn.textContent = '×';
        header.appendChild(title);
        header.appendChild(closeBtn);

        var body = createEl('p', 'jobsimu-tour-body');
        body.textContent = targetEl
          ? step.body
          : step.body + ' (Mục này chưa hiển thị trên trang hiện tại — bạn có thể bấm nút bên dưới để đi tới đúng trang.)';

        var actions = createEl('div', 'jobsimu-tour-actions');
        var left = createEl('div', 'jobsimu-tour-actions-left');
        var right = createEl('div', 'jobsimu-tour-actions-right');

        if (step.can_back && stepIndex > 0) {
          var backBtn = createEl('button', 'jobsimu-tour-btn jobsimu-tour-btn-ghost', { type: 'button' });
          backBtn.textContent = 'Quay lại';
          backBtn.addEventListener('click', function () {
            var prevStep = cfg.steps[stepIndex - 1];
            postTourAction('back', prevStep.id);
            showStep(prevStep.id);
          });
          left.appendChild(backBtn);
        }

        var skipBtn = createEl('button', 'jobsimu-tour-btn jobsimu-tour-btn-secondary', { type: 'button' });
        skipBtn.textContent = 'Để sau';
        skipBtn.addEventListener('click', function () {
          clearOverlay(true);
          postTourAction('dismiss', step.id);
        });

        var nextBtn = createEl('button', 'jobsimu-tour-btn jobsimu-tour-btn-primary', { type: 'button' });
        nextBtn.textContent = step.cta_label || 'Tiếp tục';
        nextBtn.addEventListener('click', function () {
          var nextObj = cfg.steps[stepIndex + 1] || null;
          if (!nextObj || !step.next_route) {
            clearOverlay(true);
            postTourAction('complete', step.id);
            return;
          }
          postTourAction('advance', nextObj.id).then(function () {
            window.location.href = step.next_route;
          });
        });

        right.appendChild(skipBtn);
        right.appendChild(nextBtn);
        actions.appendChild(left);
        actions.appendChild(right);

        tooltip.appendChild(arrow);
        tooltip.appendChild(header);
        tooltip.appendChild(body);
        tooltip.appendChild(actions);

        parts.forEach(function (p) {
          document.body.appendChild(p);
          p.addEventListener('click', function () {
            clearOverlay(true);
            postTourAction('dismiss', step.id);
          });
        });
        document.body.appendChild(ring);
        document.body.appendChild(tooltip);
        activeElements = parts.concat([ring, tooltip]);
        window.__JOBSIMU_TOUR_ACTIVE_REFS__ = { parts: parts, ring: ring, tooltip: tooltip, arrow: arrow };

        closeBtn.addEventListener('click', function () {
          clearOverlay(true);
          postTourAction('dismiss', step.id);
        });

        positionSpotlightAndTooltip(targetEl, tooltip, ring, arrow, parts, step.placement);
        attachGlobalListeners();
        nextBtn.focus();
      }, reducedMotion ? 20 : 280);
    });
  }

  function bindReopenButtons() {
    document.addEventListener('click', function (e) {
      var btn = e.target && e.target.closest ? e.target.closest('[data-tour-open="1"]') : null;
      if (!btn) return;
      e.preventDefault();
      var stepId = cfg.resolved_step_id || 'home_intro';
      postTourAction('restart', stepId);
      showStep(stepId);
    });
  }

  document.addEventListener('DOMContentLoaded', function () {
    bindReopenButtons();
    if (cfg.quiet_page) {
      return;
    }
    var status = cfg.tour_state ? cfg.tour_state.status : 'not_started';
    if (status === 'not_started') {
      renderWelcomeCard();
    } else if (status === 'in_progress') {
      showStep(cfg.resolved_step_id || 'home_intro');
    }
  });
})();
