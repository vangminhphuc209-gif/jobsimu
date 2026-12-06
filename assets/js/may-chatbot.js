/**
 * assets/js/may-chatbot.js
 * Mây — Bạn đồng hành hướng nghiệp tại JobSimu (Client-side Widget)
 */
(function() {
  'use strict';

  const STORAGE_KEY_MESSAGES = 'jobsimu_may_messages';
  const STORAGE_KEY_OPEN = 'jobsimu_may_is_open';
  const STORAGE_KEY_PROFILE_OPTIN = 'jobsimu_may_profile_optin';

  // Elements
  let triggerBtn = null;
  let chatWindow = null;
  let messagesList = null;
  let chipsContainer = null;
  let textarea = null;
  let sendBtn = null;
  let closeBtn = null;
  let resetBtn = null;
  let profileOptinCheckbox = null;
  let quotaPill = null;

  let isSending = false;
  let lastFailedMessage = '';

  // Get current page context from URL
  function getPageContext() {
    const params = new URLSearchParams(window.location.search);
    const pageId = params.get('page') || 'home';
    const entityId = params.get('id') || params.get('code') || params.get('search') || '';
    return { page_id: pageId, entity_id: entityId };
  }

  // Safe HTML Escaping
  function escapeHtml(str) {
    if (!str) return '';
    return String(str)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#039;');
  }

  // Safe Markdown Formatter
  function renderMarkdownSafe(text) {
    if (!text) return '';
    let escaped = escapeHtml(text);

    // Code blocks `code`
    escaped = escaped.replace(/`([^`]+)`/g, '<code>$1</code>');

    // Bold **text**
    escaped = escaped.replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>');

    // Italic *text*
    escaped = escaped.replace(/\*([^*]+)\*/g, '<em>$1</em>');

    // Lists starting with - or •
    const lines = escaped.split('\n');
    let inList = false;
    let formatted = [];

    for (let line of lines) {
      const trimmed = line.trim();
      if (trimmed.startsWith('- ') || trimmed.startsWith('• ')) {
        if (!inList) {
          formatted.push('<ul>');
          inList = true;
        }
        formatted.push('<li>' + trimmed.substring(2) + '</li>');
      } else {
        if (inList) {
          formatted.push('</ul>');
          inList = false;
        }
        if (trimmed !== '') {
          formatted.push('<p style="margin:4px 0">' + line + '</p>');
        }
      }
    }
    if (inList) formatted.push('</ul>');

    return formatted.join('');
  }

  // Retrieve stored messages
  function getStoredMessages() {
    try {
      const raw = sessionStorage.getItem(STORAGE_KEY_MESSAGES);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (Array.isArray(parsed) && parsed.length > 0) return parsed;
      }
    } catch (e) {}

    // Initial greeting if no messages exist (never mutates existing user history)
    return [{
      role: 'ai',
      text: 'Chào bạn, mình là La Bàn. Bạn đang muốn hiểu bản thân hơn, tìm ngành học hay lên kế hoạch cho lựa chọn của mình?',
      actions: []
    }];
  }

  function saveStoredMessages(messages) {
    try {
      sessionStorage.setItem(STORAGE_KEY_MESSAGES, JSON.stringify(messages.slice(-30)));
    } catch (e) {}
  }

  // Render message bubble
  function appendMessageToDOM(msg, shouldScroll = true) {
    if (!messagesList) return;
    const msgEl = document.createElement('div');
    msgEl.className = 'may-message ' + (msg.role === 'user' ? 'is-user' : 'is-ai');

    if (msg.role === 'ai') {
      const avatar = document.createElement('div');
      avatar.className = 'may-msg-avatar';
      avatar.textContent = '🧭';
      avatar.setAttribute('aria-hidden', 'true');
      msgEl.appendChild(avatar);
    }

    const bubbleWrapper = document.createElement('div');
    bubbleWrapper.style.maxWidth = '100%';

    const bubble = document.createElement('div');
    bubble.className = 'may-msg-bubble';
    bubble.innerHTML = renderMarkdownSafe(msg.text);
    bubbleWrapper.appendChild(bubble);

    // Render action buttons if any
    if (msg.actions && msg.actions.length > 0) {
      const actionsBox = document.createElement('div');
      actionsBox.className = 'may-actions-container';
      msg.actions.forEach(act => {
        const a = document.createElement('a');
        a.className = 'may-action-btn';
        a.href = act.url;
        a.innerHTML = '<span class="may-action-icon">' + escapeHtml(act.icon || '✦') + '</span><span>' + escapeHtml(act.label) + '</span>';
        actionsBox.appendChild(a);
      });
      bubbleWrapper.appendChild(actionsBox);
    }

    msgEl.appendChild(bubbleWrapper);
    messagesList.appendChild(msgEl);

    if (shouldScroll) {
      messagesList.scrollTop = messagesList.scrollHeight;
    }
  }

  // Render all messages
  function renderAllMessages() {
    if (!messagesList) return;
    messagesList.innerHTML = '';
    const messages = getStoredMessages();
    messages.forEach(msg => appendMessageToDOM(msg, false));
    messagesList.scrollTop = messagesList.scrollHeight;
  }

  // Starter & Contextual Chips
  function getContextualChips() {
    const ctx = getPageContext();
    const chips = [];

    const baseChips = [
      { label: 'Mình chưa biết mình thích ngành gì.', query: 'Mình chưa biết mình thích ngành gì.' },
      { label: 'Mình thích môn này thì nên tìm hiểu ngành nào?', query: 'Mình thích môn này thì nên tìm hiểu ngành nào?' },
      { label: 'Mình đang phân vân giữa hai ngành.', query: 'Mình đang phân vân giữa hai ngành.' },
      { label: 'Giúp mình chia kế hoạch thành từng tháng.', query: 'Giúp mình chia kế hoạch thành từng tháng.' }
    ];

    if (ctx.page_id === 'lookup' || ctx.page_id === 'majors' || ctx.page_id === 'major-detail' || ctx.page_id === 'university-explorer') {
      chips.push({ label: 'Tra cứu nguồn & điểm chuẩn', query: 'Cách xem điểm trúng tuyển theo năm, phương thức và nguồn xác minh trên JobSimu?', contextual: true });
    } else if (ctx.page_id === 'compare') {
      chips.push({ label: 'Cách đọc điểm ưu tiên', query: 'Điểm ưu tiên trong phần So sánh nên hiểu như thế nào?', contextual: true });
    }

    return [...baseChips, ...chips];
  }

  function renderChips() {
    if (!chipsContainer) return;
    chipsContainer.innerHTML = '';
    const chips = getContextualChips();

    chips.forEach(c => {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'may-chip' + (c.contextual ? ' is-contextual' : '');
      btn.textContent = c.label;
      btn.addEventListener('click', () => {
        if (!isSending) {
          sendMessage(c.query);
        }
      });
      chipsContainer.appendChild(btn);
    });
  }

  // Show Typing Indicator
  function showTypingIndicator() {
    removeTypingIndicator();
    const indicator = document.createElement('div');
    indicator.id = 'mayTypingIndicator';
    indicator.className = 'may-message is-ai';
    indicator.innerHTML = `
      <div class="may-msg-avatar" aria-hidden="true">🧭</div>
      <div class="may-typing-indicator" aria-label="Trợ lý La Bàn đang soạn câu trả lời">
        <span></span><span></span><span></span>
      </div>
    `;
    messagesList.appendChild(indicator);
    messagesList.scrollTop = messagesList.scrollHeight;
  }

  function removeTypingIndicator() {
    const el = document.getElementById('mayTypingIndicator');
    if (el) el.remove();
  }

  // Show Error Banner
  function showErrorBanner(msg, canRetry = false) {
    removeErrorBanner();
    const banner = document.createElement('div');
    banner.id = 'mayErrorBanner';
    banner.className = 'may-error-banner';
    banner.innerHTML = '<span>' + escapeHtml(msg) + '</span>';

    if (canRetry && lastFailedMessage) {
      const retryBtn = document.createElement('button');
      retryBtn.className = 'may-retry-btn';
      retryBtn.textContent = 'Thử lại';
      retryBtn.onclick = () => {
        banner.remove();
        sendMessage(lastFailedMessage, true);
      };
      banner.appendChild(retryBtn);
    }

    messagesList.appendChild(banner);
    messagesList.scrollTop = messagesList.scrollHeight;
  }

  function removeErrorBanner() {
    const b = document.getElementById('mayErrorBanner');
    if (b) b.remove();
  }

  // Send Message function
  async function sendMessage(text, isRetry = false) {
    text = (text || textarea.value || '').trim();
    if (!text || isSending) return;

    removeErrorBanner();
    isSending = true;
    lastFailedMessage = text;

    // Reset textarea
    textarea.value = '';
    textarea.style.height = 'auto';
    sendBtn.disabled = true;

    // Append user message
    const messages = getStoredMessages();
    const userMsg = { role: 'user', text: text, actions: [] };
    const lastMessage = messages[messages.length - 1];
    if (!isRetry || !lastMessage || lastMessage.role !== 'user' || lastMessage.text !== text) {
      messages.push(userMsg);
      saveStoredMessages(messages);
      appendMessageToDOM(userMsg);
    }

    showTypingIndicator();

    // Prepare payload
    const csrfToken = window.JOBSIMU_CSRF || '';
    const allowProfile = profileOptinCheckbox ? profileOptinCheckbox.checked : false;
    const ctx = getPageContext();

    const historyPayload = messages.slice(0, -1).slice(-6).map(m => ({
      role: m.role === 'user' ? 'user' : 'assistant',
      message: m.text
    }));

    try {
      const response = await fetch('index.php?page=may-chat-api', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'X-CSRF-Token': csrfToken
        },
        body: JSON.stringify({
          message: text,
          csrf: csrfToken,
          context: {
            page_id: ctx.page_id,
            entity_id: ctx.entity_id,
            allow_profile_context: allowProfile
          },
          history: historyPayload
        })
      });

      removeTypingIndicator();

      const data = await response.json();

      if (!response.ok || !data.ok) {
        const errorText = data.message || 'Không thể kết nối tới Trợ lý La Bàn. Vui lòng thử lại sau.';
        showErrorBanner(errorText, response.status !== 429);
        return;
      }

      // Update quota pill
      if (quotaPill && typeof data.quota_remaining === 'number') {
        quotaPill.textContent = 'Còn ' + data.quota_remaining + '/' + data.quota_limit + ' câu';
      }

      if (data.provider === 'unavailable') {
        showErrorBanner(data.answer || 'Trợ lý La Bàn tạm thời chưa thể trả lời. Bạn có thể thử lại sau.', true);
        return;
      }

      // Append AI message
      const aiMsg = {
        role: 'ai',
        text: data.answer,
        actions: data.actions || []
      };
      messages.push(aiMsg);
      saveStoredMessages(messages);
      appendMessageToDOM(aiMsg);
      lastFailedMessage = '';

    } catch (err) {
      removeTypingIndicator();
      showErrorBanner('Lỗi mạng hoặc kết nối máy chủ bị ngắt. Vui lòng thử lại.', true);
    } finally {
      isSending = false;
      sendBtn.disabled = textarea.value.trim() === '';
      textarea.focus();
    }
  }

  // Window Open/Close
  function openChat() {
    if (!chatWindow) return;
    chatWindow.classList.add('is-open');
    chatWindow.setAttribute('aria-hidden', 'false');
    if (triggerBtn) triggerBtn.setAttribute('aria-expanded', 'true');
    sessionStorage.setItem(STORAGE_KEY_OPEN, '1');
    renderChips();
    textarea.focus();
  }

  function closeChat() {
    if (!chatWindow) return;
    chatWindow.classList.remove('is-open');
    chatWindow.setAttribute('aria-hidden', 'true');
    if (triggerBtn) triggerBtn.setAttribute('aria-expanded', 'false');
    sessionStorage.setItem(STORAGE_KEY_OPEN, '0');
    if (triggerBtn) triggerBtn.focus();
  }

  function resetChat() {
    if (confirm('Bạn có muốn bắt đầu cuộc trò chuyện mới với Trợ lý La Bàn?')) {
      sessionStorage.removeItem(STORAGE_KEY_MESSAGES);
      renderAllMessages();
      renderChips();
    }
  }

  // Initialize DOM Widget
  function initWidget() {
    triggerBtn = document.getElementById('mayChatTrigger');
    chatWindow = document.getElementById('mayChatWindow');
    if (!triggerBtn || !chatWindow) return;

    messagesList = document.getElementById('mayMessagesList');
    chipsContainer = document.getElementById('mayChipsContainer');
    textarea = document.getElementById('mayInputTextarea');
    sendBtn = document.getElementById('maySendBtn');
    closeBtn = document.getElementById('mayCloseBtn');
    resetBtn = document.getElementById('mayResetBtn');
    profileOptinCheckbox = document.getElementById('mayProfileOptin');
    quotaPill = document.getElementById('mayQuotaPill');

    // Trigger toggle
    triggerBtn.addEventListener('click', () => {
      if (chatWindow.classList.contains('is-open')) {
        closeChat();
      } else {
        openChat();
      }
    });

    closeBtn.addEventListener('click', closeChat);
    resetBtn.addEventListener('click', resetChat);

    // Profile opt-in persistence
    if (profileOptinCheckbox) {
      const savedOptin = localStorage.getItem(STORAGE_KEY_PROFILE_OPTIN);
      if (savedOptin !== null) {
        profileOptinCheckbox.checked = (savedOptin === '1');
      }
      profileOptinCheckbox.addEventListener('change', () => {
        localStorage.setItem(STORAGE_KEY_PROFILE_OPTIN, profileOptinCheckbox.checked ? '1' : '0');
      });
    }

    // Textarea input & keyboard handlers
    textarea.addEventListener('input', () => {
      textarea.style.height = 'auto';
      textarea.style.height = Math.min(textarea.scrollHeight, 80) + 'px';
      sendBtn.disabled = textarea.value.trim() === '' || isSending;
    });

    textarea.addEventListener('keydown', (e) => {
      if (e.key === 'Enter' && !e.shiftKey) {
        e.preventDefault();
        sendMessage();
      } else if (e.key === 'Escape') {
        closeChat();
      }
    });

    sendBtn.addEventListener('click', () => sendMessage());

    // Global Escape key closes chat
    window.addEventListener('keydown', (e) => {
      if (e.key === 'Escape' && chatWindow.classList.contains('is-open')) {
        closeChat();
      }
    });

    // Initial render
    renderAllMessages();
    renderChips();

    // Restore open state if previously opened in same session
    if (sessionStorage.getItem(STORAGE_KEY_OPEN) === '1') {
      openChat();
    }
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', initWidget);
  } else {
    initWidget();
  }
})();
