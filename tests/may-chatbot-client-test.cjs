const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

function widget(responses) {
  class Element {
    constructor() { this.children = []; this.events = {}; this.style = {}; this.value = ''; this.classList = { add() {}, remove() {}, contains() { return false; } }; }
    appendChild(child) { child.parent = this; this.children.push(child); return child; }
    remove() { if (this.parent) this.parent.children = this.parent.children.filter(c => c !== this); }
    addEventListener(name, fn) { this.events[name] = fn; }
    setAttribute() {}
    focus() {}
    set innerHTML(value) { this.html = value; this.children = []; }
    get innerHTML() { return this.html || ''; }
  }
  const ids = ['mayChatTrigger', 'mayChatWindow', 'mayMessagesList', 'mayChipsContainer', 'mayInputTextarea', 'maySendBtn', 'mayCloseBtn', 'mayResetBtn', 'mayQuotaPill'];
  const elements = Object.fromEntries(ids.map(id => [id, new Element()]));
  const find = (node, id) => node.id === id ? node : node.children.map(n => find(n, id)).find(Boolean);
  const document = { readyState: 'complete', createElement: () => new Element(), getElementById: id => elements[id] || Object.values(elements).map(n => find(n, id)).find(Boolean) };
  const data = new Map();
  const storage = { getItem: k => data.get(k) || null, setItem: (k, v) => data.set(k, v), removeItem: k => data.delete(k) };
  const requests = [];
  vm.runInNewContext(fs.readFileSync(path.join(__dirname, '../assets/js/may-chatbot.js'), 'utf8'), {
    document, window: { location: { search: '' }, JOBSIMU_CSRF: 'test', addEventListener() {} },
    sessionStorage: storage, localStorage: storage, URLSearchParams,
    fetch: async (_, options) => {
      requests.push(JSON.parse(options.body));
      const response = responses.shift();
      assert.ok(response, 'unexpected extra request');
      return { ok: response.status === 200, status: response.status, json: async () => response.body };
    },
  });
  return { document, elements, requests, messages: () => JSON.parse(data.get('jobsimu_may_messages')), send: async text => {
    elements.mayInputTextarea.value = text;
    await elements.maySendBtn.events.click();
  } };
}

const success = { status: 200, body: { ok: true, provider: 'groq/test', answer: 'Hãy bắt đầu từ sở thích của bạn.', actions: [] } };
test('current question is sent once and previous turns remain in history', async () => {
  const w = widget([success, success]);
  await w.send('Tôi nên chọn ngành gì?');
  assert.equal(w.requests[0].history.filter(m => m.message === 'Tôi nên chọn ngành gì?').length, 0);
  await w.send('Có những lựa chọn nào?');
  assert.ok(w.requests[1].history.some(m => m.message === 'Tôi nên chọn ngành gì?'));
  assert.equal(w.requests[1].history.filter(m => m.message === 'Có những lựa chọn nào?').length, 0);
});
test('provider outage shows retry and does not pollute AI history or duplicate the question', async () => {
  const w = widget([{ status: 200, body: { ok: true, provider: 'unavailable', answer: 'Tạm thời chưa khả dụng.', quota_remaining: 9, quota_limit: 10 } }, success]);
  await w.send('Tìm hiểu nghề logistics');
  const banner = w.document.getElementById('mayErrorBanner');
  assert.ok(banner);
  assert.equal(w.messages().filter(m => m.text === 'Tạm thời chưa khả dụng.').length, 0);
  banner.children[0].onclick();
  await new Promise(resolve => setImmediate(resolve));
  assert.equal(w.requests.length, 2);
  assert.equal(w.messages().filter(m => m.role === 'user').length, 1);
  assert.equal(w.document.getElementById('mayErrorBanner'), undefined);
  assert.equal(w.messages().at(-1).text, success.body.answer);
});
test('daily quota error does not offer repeated retries', async () => {
  const w = widget([{ status: 429, body: { ok: false, message: 'Đã hết hạn mức trong ngày.' } }]);
  await w.send('Xin chào');
  assert.equal(w.document.getElementById('mayErrorBanner').children.length, 0);
  assert.equal(w.requests.length, 1);
});
