import { buildCareerReport } from '../domain/assessment';
import { DECISION_CHALLENGES } from '../domain/decisionChallenges';
import { GameAction, GameState, ReflectionAnswers, SurveyAnswers } from '../domain/types';

function escapeHtml(value: string): string {
  return value.replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]!));
}

function surveyFieldsHtml(prefix: string): string {
  const items: [string, string][] = [
    ['understandingProcess', '1. Mức độ hiểu quy trình nhập – lưu kho – lấy hàng – đóng gói – xuất hàng'],
    ['understandingInventory', '2. Phân biệt tồn khả dụng, hàng giữ chỗ và hàng cách ly (HOLD)'],
    ['understandingException', '3. Cách xử lý khi thiếu hàng hoặc hàng hư hỏng'],
    ['understandingEnvironment', '4. Hình dung về môi trường làm việc tại trung tâm phân phối'],
    ['understandingSkills', '5. Nhận biết kỹ năng cần thiết cho nhân viên vận hành kho'],
    ['interestLevel', '6. Mức độ hứng thú của bạn với công việc này (1 = rất thấp, 5 = rất cao)'],
  ];
  return items
    .map(
      ([key, label]) => `
      <div class="survey-field">
        <label for="${prefix}-${key}">${label}</label>
        <select id="${prefix}-${key}">
          <option value="1">1 — Rất chưa rõ / Rất thấp</option>
          <option value="2">2 — Hơi rõ / Thấp</option>
          <option value="3" selected>3 — Trung bình</option>
          <option value="4">4 — Khá rõ / Cao</option>
          <option value="5">5 — Rất rõ / Rất cao</option>
        </select>
      </div>
    `
    )
    .join('');
}

function readSurveyFields(container: HTMLElement, prefix: string): SurveyAnswers {
  const val = (k: string) => Number((container.querySelector(`#${prefix}-${k}`) as HTMLSelectElement).value);
  return {
    understandingProcess: val('understandingProcess'),
    understandingInventory: val('understandingInventory'),
    understandingException: val('understandingException'),
    understandingEnvironment: val('understandingEnvironment'),
    understandingSkills: val('understandingSkills'),
    interestLevel: val('interestLevel'),
  };
}

export function renderPreSurveyModal(
  container: HTMLElement,
  dispatch: (a: GameAction) => void,
  onDone: () => void
): void {
  container.innerHTML = `
    <div class="modal-card" style="max-width:620px;">
      <div class="modal-head"><h2>Khảo sát nhanh trước trải nghiệm</h2></div>
      <div class="modal-body">
        <p style="color:#cbd5e1;margin-top:0;">Câu trả lời giúp bạn tự so sánh mức độ hiểu biết trước và sau ca làm việc mô phỏng (không tính điểm đúng/sai).</p>
        ${surveyFieldsHtml('pre')}
      </div>
      <div class="modal-foot">
        <button class="btn" id="pre-skip">Bỏ qua</button>
        <button class="btn btn-primary" id="pre-submit">Bắt đầu ca làm việc →</button>
      </div>
    </div>
  `;
  container.querySelector('#pre-skip')?.addEventListener('click', onDone);
  container.querySelector('#pre-submit')?.addEventListener('click', () => {
    dispatch({ type: 'SUBMIT_PRE_SURVEY', answers: readSurveyFields(container, 'pre') });
    onDone();
  });
}

export function renderReflectionModal(
  container: HTMLElement,
  dispatch: (a: GameAction) => void,
  onDone: () => void
): void {
  container.innerHTML = `
    <div class="modal-card" style="max-width:680px;">
      <div class="modal-head"><h2>Tổng kết ca & Tự phản tư (T7)</h2></div>
      <div class="modal-body">
        <div class="card-box">
          <strong>Phần 1: Khảo sát sau trải nghiệm</strong>
          ${surveyFieldsHtml('post')}
        </div>
        <div class="card-box">
          <strong>Phần 2: Hiểu công việc</strong>
          <label for="knowledge-stock">Kho có 20 cuốn đạt, 6 cuốn đã giữ cho đơn khác. Còn bao nhiêu cuốn có thể nhận đơn mới?</label>
          <select id="knowledge-stock"><option value="0">Chưa chọn</option><option value="20">20 cuốn</option><option value="14">14 cuốn</option><option value="26">26 cuốn</option></select>
          <label for="knowledge-damaged">Một kiện hỏng có thể dùng để bù đơn gấp không?</label>
          <select id="knowledge-damaged"><option value="unknown">Chưa chọn</option><option value="hold">Không; cách ly và báo sai lệch</option><option value="ship">Có; gửi trước rồi xử lý sau</option></select>
          <strong>Phần 3: Tự nhận xét của bạn</strong>
          <div style="margin-top:8px;">
            <label for="ref-fav" style="display:block;margin-bottom:4px;">Hoạt động nào khiến bạn thấy rõ nhất công việc Logistics?</label>
            <input type="text" id="ref-fav" placeholder="Ví dụ: Kiểm đếm sai lệch hoặc xử lý đơn SO-103..." />
          </div>
          <div style="margin-top:8px;">
            <label for="ref-hard" style="display:block;margin-bottom:4px;">Bước nào bạn thấy khó hoặc dễ nhầm nhất?</label>
            <input type="text" id="ref-hard" placeholder="Ví dụ: Phân biệt tồn khả dụng và hàng cách ly..." />
          </div>
          <div style="margin-top:8px;">
            <label for="ref-reason" style="display:block;margin-bottom:4px;">Vì sao bạn chọn phương án đó cho đơn thiếu hàng SO-103?</label>
            <textarea id="ref-reason" rows="2" placeholder="Ghi ngắn gọn lý do của bạn..."></textarea>
          </div>
        </div>
      </div>
      <div class="modal-foot">
        <button class="btn btn-primary" id="ref-submit">Xem báo cáo trải nghiệm →</button>
      </div>
    </div>
  `;
  container.querySelector('#ref-submit')?.addEventListener('click', () => {
    const postSurvey = readSurveyFields(container, 'post');
    const reflection: ReflectionAnswers = {
      favoritePart: (container.querySelector('#ref-fav') as HTMLInputElement).value.trim() || 'Chưa ghi chú',
      hardestPart: (container.querySelector('#ref-hard') as HTMLInputElement).value.trim() || 'Chưa ghi chú',
      exceptionReasoning: (container.querySelector('#ref-reason') as HTMLTextAreaElement).value.trim() || 'Chưa ghi chú',
      careerInterestAfter: postSurvey.interestLevel,
    };
    dispatch({ type: 'SUBMIT_POST_AND_REFLECTION', postSurvey, reflection, knowledgeCheck: {availableStock:Number((container.querySelector('#knowledge-stock') as HTMLSelectElement).value),damagedPolicy:(container.querySelector('#knowledge-damaged') as HTMLSelectElement).value} });
    onDone();
  });
}

export function renderReportModal(
  container: HTMLElement,
  state: GameState,
  onRestart: () => void,
  onClose: () => void
): void {
  const report = buildCareerReport(state);
  const indicatorsHtml = report.indicators
    .map(
      (ind) => `
      <div class="card-box">
        <div class="report-indicator-heading">
          <b>${ind.label}</b>
          <span class="badge ${ind.status === 'observed' ? 'badge-ok' : ind.status === 'assisted' ? 'badge-warn' : 'badge-err'}">
            ${ind.status === 'observed' ? 'Đã quan sát' : ind.status === 'assisted' ? 'Có hỗ trợ' : 'Chưa ghi nhận'}
          </span>
        </div>
        <p style="margin:6px 0 2px;color:#cbd5e1;">${ind.explanation}</p>
        <div style="color:#cbd5e1;">Số ghi nhận trong ca: ${ind.evidenceIds.length}</div>
      </div>
    `
    )
    .join('');

  const ordersHtml = report.orderSummary
    .map((o) => `<li><b>${o.id}</b>: ${o.detail}</li>`)
    .join('');

  container.innerHTML = `
    <div class="modal-card report-card" style="max-width:760px;">
      <div class="modal-head">
        <h2>Báo cáo trải nghiệm Logistics</h2>
        <button class="btn" id="rep-close">Đóng</button>
      </div>
      <div class="modal-body">
        <div class="card-box">
          <h3>Bạn vừa làm những việc gì?</h3>
          <ul>
            ${Object.values(state.receivingManifest).filter(line => line.counted).map(line =>
              `<li>Kiểm đếm ${line.sku}: ${line.actualGood} đạt và ${line.actualDamaged} cần cách ly.</li>`
            ).join('') || '<li>Chưa ghi nhận số đếm nhập hàng.</li>'}
            ${state.evidence.some(event => event.type === 'PALLET_DROP') ? '<li>Đã ghi nhận thao tác đặt pallet vào ô sàn. Mã vị trí giúp kho tìm lại đúng lô khi soạn đơn.</li>' : ''}
            ${Object.values(state.orders).filter(order => order.status === 'dispatched').map(order =>
              `<li>Đã bàn giao ${escapeHtml(order.id)} đến ${escapeHtml(order.customerLabel)}. Nhãn giúp nhận diện kiện ở chặng vận chuyển tiếp theo.</li>`
            ).join('')}
          </ul>
          <p>Thử vẽ lại đường đi của một kiện lỗi và đánh dấu bước cần báo sai lệch.</p>
          <p>Để tìm hiểu sâu hơn, hãy so sánh công việc vận hành kho, kiểm soát tồn kho và điều phối vận tải. Bạn có thể bắt đầu từ các chương trình Logistics và quản lý chuỗi cung ứng hoặc vận tải đa phương thức.</p>
          <a class="btn" href="../../index.php?page=careers&amp;q=logistics">Tìm hiểu nghề Logistics trong JobSimu</a>
        </div>
        <div class="card-box" style="border-left:4px solid #38bdf8;">
          <strong>Lưu ý sư phạm & giới hạn:</strong>
          <p style="margin:4px 0 0;color:#cbd5e1;">${report.disclaimer}</p>
        </div>
        <div class="card-box">
          <h3>Điểm hoàn thành nhiệm vụ: ${report.missionScore.total}/100</h3>
          <p>Điểm trò chơi phản ánh các nhiệm vụ đã hoàn thành; không phải tỷ lệ phù hợp nghề. Không trừ điểm vì tốc độ thao tác hoặc dùng gợi ý.</p>
          ${report.missionScore.tasks.map(t => `<p><b>${t.label}: ${t.points}/${t.max}</b> — ${t.status}</p>`).join('')}
          <p>Lượt cần sửa thao tác: ${report.missionScore.retries} · Gợi ý: ${report.missionScore.hints} · Bước bỏ qua: ${report.missionScore.assistedSkips}</p>
          <h3>Định hướng khám phá nghề</h3><p>${report.missionScore.exploration}</p>
          <p>Cần trải nghiệm thêm: ${report.missionScore.practice.join('; ') || 'Thử một ca khác để xem kết quả có ổn định không.'}</p>
          <p>Bảng này được tính trên thiết bị. Báo cáo chỉ phục vụ khám phá nghề.</p>
          <p id="report-sync-status" role="status"></p>
        </div>
        <h3 style="font-size:15px;margin:10px 0 6px;color:#38bdf8;">1. Hành vi quan sát được trong ca</h3>
        ${indicatorsHtml}
        <h3 style="font-size:15px;margin:10px 0 6px;color:#38bdf8;">2. Kết quả xử lý đơn hàng</h3>
        <div class="card-box"><ul style="margin:0 0 0 18px;padding:0;">${ordersHtml}</ul></div>
        <div class="card-box"><h3>Hiểu công việc (hai câu kiểm tra riêng)</h3>
          ${state.knowledgeCheck && state.knowledgeCheck.availableStock > 0 && state.knowledgeCheck.damagedPolicy !== 'unknown' ? `<p>${Number(state.knowledgeCheck.availableStock===14)+Number(state.knowledgeCheck.damagedPolicy==='hold')}/2 câu đúng. Tồn khả dụng = 20 − 6 = 14; hàng hỏng phải cách ly. Đây là kiến thức trong tình huống, không phải đánh giá năng lực nghề.</p>` : '<p>Chưa đủ dữ liệu. Tồn khả dụng = tồn đạt − đã giữ chỗ; hàng hỏng cần cách ly.</p>'}
          </div>
        <h3 style="font-size:15px;margin:10px 0 6px;color:#38bdf8;">3. Tự đánh giá & Phản tư của bạn</h3>
        <div class="card-box">
          <div>Hứng thú trước ca: <b>${report.selfReported.preInterest ?? 'Bỏ qua'}</b> · Sau ca: <b>${report.selfReported.postInterest ?? '—'}</b></div>
          <div style="margin-top:4px;">Điểm ấn tượng: ${escapeHtml(report.selfReported.reflection?.favoritePart ?? '—')}</div>
          <div>Điểm khó: ${escapeHtml(report.selfReported.reflection?.hardestPart ?? '—')}</div>
          <div>Lý do xử lý SO-103: ${escapeHtml(report.selfReported.reflection?.exceptionReasoning ?? '—')}</div>
        </div>
        <h3 style="font-size:15px;margin:10px 0 6px;color:#38bdf8;">4. Gợi ý tìm hiểu thêm</h3>
        <div class="card-box"><h3>Các lựa chọn và hệ quả đã cân nhắc</h3>
          ${Object.entries(DECISION_CHALLENGES).map(([id, c]) => {
            const option = c.options[state.decisions?.[id] ?? ''];
            return `<p><strong>${c.title}:</strong> ${option ? `${option.label}. ${option.consequence}` : 'Chưa ghi nhận lựa chọn ở tình huống này.'}</p>`;
          }).join('')}
        </div>
        <div class="card-box"><ul style="margin:0 0 0 18px;padding:0;">${report.furtherLearning.map((x) => `<li>${x}</li>`).join('')}</ul></div>
      </div>
      <div class="modal-foot">
        <button class="btn" id="rep-restart">Chơi lại ca mới</button>
        <button class="btn btn-primary" id="rep-done">Đóng báo cáo</button>
      </div>
    </div>
  `;
  container.querySelector('#rep-close')?.addEventListener('click', onClose);
  container.querySelector('#rep-done')?.addEventListener('click', onClose);
  container.querySelector('#rep-restart')?.addEventListener('click', onRestart);
}
