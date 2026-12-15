// ============================================================================
// ỨNG DỤNG QUẢN LÝ CHI PHÍ, NGHIỆM THU & BẢN VẼ XÂY DỰNG NHÀ PHỐ
// ============================================================================

(function () {
  'use strict';

  const state = {
    project: null,
    stages: [],
    items: [],
    photos: [],
    pdfs: [],
    activeTab: 'stages',
    activeStageId: 'stage_1',
    donutMode: 'actual',
    chartsCollapsed: false,
    itemSearch: '',
    itemStatusFilter: 'all',
    pdfCategoryFilter: 'all',
    pdfStageFilter: 'all',
    pdfSearch: '',
    editingStageNoteId: null,
    activePhotoItemId: null,
    activePhotoObjectUrls: []
  };

  // ==================== HELPERS ====================
  function generateId(prefix) {
    return `${prefix}_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
  }

  function formatVnd(amount) {
    return Math.round(Number(amount) || 0).toLocaleString('vi-VN') + ' ₫';
  }

  function formatNumber(val) {
    const num = Number(val);
    if (isNaN(num)) return '0';
    return num.toLocaleString('vi-VN', { maximumFractionDigits: 2 });
  }

  function formatBytes(bytes) {
    if (!bytes || bytes <= 0) return '0 KB';
    if (bytes < 1024) return bytes + ' B';
    if (bytes < 1024 * 1024) return (bytes / 1024).toFixed(1) + ' KB';
    return (bytes / (1024 * 1024)).toFixed(2) + ' MB';
  }

  function todayIso() {
    const d = new Date();
    const y = d.getFullYear();
    const m = String(d.getMonth() + 1).padStart(2, '0');
    const day = String(d.getDate()).padStart(2, '0');
    return `${y}-${m}-${day}`;
  }

  function formatDateVi(isoStr) {
    if (!isoStr) return '—';
    const parts = String(isoStr).slice(0, 10).split('-');
    if (parts.length !== 3) return isoStr;
    return `${parts[2]}/${parts[1]}/${parts[0]}`;
  }

  function escapeHtml(str) {
    return String(str == null ? '' : str)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  function showToast(message, type = 'info') {
    const container = document.getElementById('toastContainer');
    if (!container) return;
    const toast = document.createElement('div');
    toast.className = `toast ${type}`;
    toast.textContent = message;
    container.appendChild(toast);
    setTimeout(() => {
      toast.style.opacity = '0';
      toast.style.transform = 'translateY(6px)';
      toast.style.transition = 'all 0.25s ease';
      setTimeout(() => toast.remove(), 260);
    }, 3400);
  }

  function openModal(modalId) {
    const el = document.getElementById(modalId);
    if (!el) return;
    el.classList.add('open');
    document.body.classList.add('modal-open');
  }

  function closeModal(modalId) {
    const el = document.getElementById(modalId);
    if (!el) return;
    el.classList.remove('open');
    if (modalId === 'photosModal') {
      revokePhotoUrls();
      state.activePhotoItemId = null;
    }
    const anyOpen = document.querySelector('.modal-backdrop.open');
    if (!anyOpen) {
      document.body.classList.remove('modal-open');
    }
  }

  function revokePhotoUrls() {
    state.activePhotoObjectUrls.forEach((u) => {
      try {
        URL.revokeObjectURL(u);
      } catch (_) {}
    });
    state.activePhotoObjectUrls = [];
  }

  // Nén ảnh bằng Canvas trên trình duyệt: chiều rộng tối đa 900px, JPEG 0.65 -> Base64 dưới 150 KB để lưu mượt trong Firestore
  function compressImageFile(file) {
    const cfg = (window.APP_CONFIG && window.APP_CONFIG.imageCompression) || {};
    const maxWidth = cfg.maxWidth || 900;
    const baseQuality = cfg.quality || 0.65;
    const maxBytes = cfg.maxBytes || 150 * 1024;

    return new Promise((resolve, reject) => {
      if (!file || !file.type.startsWith('image/')) {
        reject(new Error('Tệp không phải hình ảnh hợp lệ.'));
        return;
      }
      const reader = new FileReader();
      reader.onload = (e) => {
        const img = new Image();
        img.onload = () => {
          let targetW = img.width;
          let targetH = img.height;
          if (targetW > maxWidth) {
            targetH = Math.round((targetH * maxWidth) / targetW);
            targetW = maxWidth;
          }

          const renderToBase64 = (w, h, q) => {
            const canvas = document.createElement('canvas');
            canvas.width = w;
            canvas.height = h;
            const ctx = canvas.getContext('2d');
            ctx.fillStyle = '#FFFFFF';
            ctx.fillRect(0, 0, w, h);
            ctx.drawImage(img, 0, 0, w, h);
            const dataUrl = canvas.toDataURL('image/jpeg', q);
            const base64Body = dataUrl.split(',')[1] || '';
            const approxBytes = Math.round((base64Body.length * 3) / 4);
            return { dataUrl, size: approxBytes, mimeType: 'image/jpeg', width: w, height: h };
          };

          // Bước 1: đúng thông số chuẩn 900px, JPEG 0.65
          let result = renderToBase64(targetW, targetH, baseQuality);

          // Nếu ảnh chi tiết phức tạp vẫn > 150 KB, hạ nhẹ chất lượng / kích thước để luôn đảm bảo < 150 KB
          let q = baseQuality;
          let scaleFactor = 1.0;
          let attempts = 0;
          while (result.size > maxBytes && attempts < 5) {
            attempts++;
            if (q > 0.45) {
              q = +(q - 0.1).toFixed(2);
            } else {
              scaleFactor *= 0.85;
              targetW = Math.max(480, Math.round(targetW * scaleFactor));
              targetH = Math.max(360, Math.round(targetH * scaleFactor));
            }
            result = renderToBase64(targetW, targetH, q);
          }

          resolve(result);
        };
        img.onerror = () => reject(new Error('Không thể đọc hình ảnh này.'));
        img.src = e.target.result;
      };
      reader.onerror = () => reject(new Error('Lỗi đọc tệp ảnh từ thiết bị.'));
      reader.readAsDataURL(file);
    });
  }

  // ==================== TÍNH TOÁN TỔNG HỢP ====================
  function computeStageSummary(stage) {
    const stageItems = state.items.filter((i) => i.stageId === stage.id);
    let estimated = 0;
    let actual = 0;
    let paid = 0;
    let approvedCount = 0;
    let inProgressCount = 0;
    let overBudgetItemCount = 0;

    stageItems.forEach((it) => {
      const est = Number(it.estimatedCost) || 0;
      const act = Number(it.actualCost) || 0;
      const pd = Number(it.paidAmount) || 0;
      estimated += est;
      actual += act;
      paid += pd;
      if (it.status === 'approved') approvedCount++;
      if (it.status === 'in_progress') inProgressCount++;
      if (act > est) overBudgetItemCount++;
    });

    return {
      ...stage,
      itemCount: stageItems.length,
      approvedCount,
      inProgressCount,
      overBudgetItemCount,
      estimated,
      actual,
      paid,
      debt: Math.max(0, actual - paid),
      diff: actual - estimated,
      isFullyApproved: stageItems.length > 0 && approvedCount === stageItems.length
    };
  }

  function computeOverallSummary() {
    const stageSummaries = state.stages.map(computeStageSummary);
    const totals = stageSummaries.reduce(
      (acc, st) => {
        acc.estimated += st.estimated;
        acc.actual += st.actual;
        acc.paid += st.paid;
        acc.debt += st.debt;
        acc.itemCount += st.itemCount;
        acc.approvedCount += st.approvedCount;
        acc.overBudgetItemCount += st.overBudgetItemCount;
        return acc;
      },
      {
        estimated: 0,
        actual: 0,
        paid: 0,
        debt: 0,
        itemCount: 0,
        approvedCount: 0,
        overBudgetItemCount: 0
      }
    );
    totals.diff = totals.actual - totals.estimated;
    totals.paidPct = totals.actual > 0 ? Math.min(100, (totals.paid / totals.actual) * 100) : 0;
    totals.approvedPct =
      totals.itemCount > 0 ? Math.round((totals.approvedCount / totals.itemCount) * 100) : 0;

    return { stageSummaries, totals };
  }

  function getItemPhotoCount(itemId) {
    return state.photos.filter((p) => p.itemId === itemId).length;
  }

  function getPdfsForStage(stageId) {
    const stage = state.stages.find((s) => s.id === stageId);
    const stageLinkedIds = new Set(stage?.linkedPdfIds || []);
    return state.pdfs.filter(
      (pdf) => stageLinkedIds.has(pdf.id) || (Array.isArray(pdf.stageIds) && pdf.stageIds.includes(stageId))
    );
  }

  // ==================== RENDER TỔNG THỂ ====================
  function renderAll() {
    renderHeader();
    renderDashboard();
    renderStageStepper();
    renderActiveStage();
    renderItemsList();
    renderPdfRepository();
    if (state.activeTab === 'backup') {
      renderStorageStats();
    }
  }

  function renderHeader() {
    const p = state.project || window.DEFAULT_PROJECT;
    const nameEl = document.getElementById('headerProjectName');
    const metaEl = document.getElementById('headerProjectMeta');
    if (nameEl) nameEl.textContent = p.name || 'Quản lý xây dựng nhà phố';
    if (metaEl) {
      const session = window.DataService.getSession();
      const parts = [
        session?.projectCode ? 'Mã: ' + session.projectCode : null,
        session?.userName ? '👤 ' + session.userName : null,
        p.scale,
        p.address
      ].filter(Boolean);
      metaEl.textContent = parts.join(' · ') || 'Quản lý chi phí · Nghiệm thu hình ảnh · Bản vẽ PDF';
    }
    const navCount = document.getElementById('navPdfCount');
    const mobCount = document.getElementById('mobilePdfCount');
    if (navCount) navCount.textContent = state.pdfs.length;
    if (mobCount) mobCount.textContent = state.pdfs.length;
  }

  function renderDashboard() {
    const { stageSummaries, totals } = computeOverallSummary();
    const kpiGrid = document.getElementById('dashboardKpiGrid');
    if (!kpiGrid) return;

    const isOver = totals.diff > 0;
    const isSaved = totals.diff < 0;
    const diffPct =
      totals.estimated > 0 ? Math.abs((totals.diff / totals.estimated) * 100).toFixed(1) : '0.0';

    let diffPillHtml = `<span class="kpi-pill neutral">Khớp dự kiến</span>`;
    if (isOver) {
      diffPillHtml = `<span class="kpi-pill over">▲ Vượt ${window.CostCharts.formatCompactVnd(totals.diff)} (+${diffPct}%)</span>`;
    } else if (isSaved) {
      diffPillHtml = `<span class="kpi-pill saved">▼ Tiết kiệm ${window.CostCharts.formatCompactVnd(Math.abs(totals.diff))} (-${diffPct}%)</span>`;
    }

    kpiGrid.innerHTML = `
      <div class="kpi-card" style="--kpi-accent:#0F3D5E;">
        <div class="kpi-label">Tổng ngân sách dự kiến</div>
        <div class="kpi-value">${formatVnd(totals.estimated)}</div>
        <div class="kpi-foot">
          <span>6 giai đoạn · ${totals.itemCount} hạng mục</span>
        </div>
      </div>

      <div class="kpi-card ${isOver ? 'kpi-alert' : ''}" style="--kpi-accent:${isOver ? '#DC2626' : '#2563EB'};">
        <div class="kpi-label">
          <span>Tổng chi phí thực tế</span>
          ${isOver ? '<span title="Chi phí thực tế đang vượt dự kiến">⚠</span>' : ''}
        </div>
        <div class="kpi-value">${formatVnd(totals.actual)}</div>
        <div class="kpi-foot">
          ${diffPillHtml}
          ${totals.overBudgetItemCount > 0 ? `<span class="text-danger" style="font-weight:700">${totals.overBudgetItemCount} mục vượt</span>` : ''}
        </div>
      </div>

      <div class="kpi-card" style="--kpi-accent:#059669;">
        <div class="kpi-label">Tổng tiền đã chi</div>
        <div class="kpi-value">${formatVnd(totals.paid)}</div>
        <div class="kpi-foot">
          <span>Đã giải ngân <strong>${totals.paidPct.toFixed(1)}%</strong> thực tế</span>
        </div>
        <div class="mini-progress-track">
          <div class="mini-progress-fill" style="width:${totals.paidPct.toFixed(1)}%"></div>
        </div>
      </div>

      <div class="kpi-card" style="--kpi-accent:#D97706;">
        <div class="kpi-label">Tổng tiền còn lại (Còn nợ)</div>
        <div class="kpi-value">${formatVnd(totals.debt)}</div>
        <div class="kpi-foot">
          <span>Cần chuẩn bị thanh toán tiếp</span>
        </div>
      </div>

      <div class="kpi-card" style="--kpi-accent:#0891B2;">
        <div class="kpi-label">Tiến độ nghiệm thu</div>
        <div class="kpi-value">${totals.approvedCount} / ${totals.itemCount} <span style="font-size:0.88rem;font-weight:600;color:var(--text-muted)">đạt (${totals.approvedPct}%)</span></div>
        <div class="kpi-foot">
          <span>${state.photos.length} ảnh nghiệm thu · ${state.pdfs.length} bản vẽ PDF</span>
        </div>
        <div class="mini-progress-track">
          <div class="mini-progress-fill" style="width:${totals.approvedPct}%;background:#0891B2;"></div>
        </div>
      </div>
    `;

    // Vẽ 2 biểu đồ
    const chartsWrap = document.getElementById('dashboardChartsWrap');
    if (chartsWrap) {
      chartsWrap.classList.toggle('hidden', state.chartsCollapsed);
    }

    const onSelectStageFromChart = (stageId) => {
      state.activeStageId = stageId;
      state.editingStageNoteId = null;
      renderStageStepper();
      renderActiveStage();
      renderItemsList();
      document.querySelector('.stages-workspace')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    };

    window.CostCharts.renderDonutChart(
      document.getElementById('donutChartContainer'),
      stageSummaries,
      state.donutMode,
      onSelectStageFromChart
    );

    window.CostCharts.renderComparisonChart(
      document.getElementById('comparisonChartContainer'),
      stageSummaries,
      onSelectStageFromChart
    );
  }

  function renderStageStepper() {
    const stepper = document.getElementById('stageStepper');
    if (!stepper) return;

    const { stageSummaries, totals } = computeOverallSummary();

    const allPill = `
      <button type="button" class="stage-pill-btn ${state.activeStageId === 'all' ? 'active' : ''}" data-stage-select="all" role="tab">
        <div class="stage-pill-top">
          <span class="stage-code-tag">TẤT CẢ</span>
          <span class="stage-pill-indicators">
            ${totals.overBudgetItemCount > 0 ? '<span class="dot-over-alert" title="Có hạng mục vượt dự kiến"></span>' : ''}
          </span>
        </div>
        <div class="stage-pill-name">Toàn bộ 6 giai đoạn</div>
        <div class="stage-pill-meta">
          <span>${totals.approvedCount}/${totals.itemCount} đạt</span>
          <span>${window.CostCharts.formatCompactVnd(totals.actual)}</span>
        </div>
      </button>
    `;

    const stagePills = stageSummaries
      .map((st) => {
        const isOver = st.actual > st.estimated || st.overBudgetItemCount > 0;
        const isActive = state.activeStageId === st.id;
        return `
          <button type="button" class="stage-pill-btn ${isActive ? 'active' : ''}" data-stage-select="${st.id}" role="tab">
            <div class="stage-pill-top">
              <span class="stage-code-tag">${escapeHtml(st.code)}</span>
              <span class="stage-pill-indicators">
                ${isOver ? '<span class="dot-over-alert" title="Giai đoạn có hạng mục vượt dự kiến"></span>' : ''}
                ${st.isFullyApproved ? '<span class="stage-done-check" title="Đã nghiệm thu đạt toàn bộ">✓ Đạt</span>' : ''}
              </span>
            </div>
            <div class="stage-pill-name">${escapeHtml(st.shortName)}</div>
            <div class="stage-pill-meta">
              <span>${st.approvedCount}/${st.itemCount} đạt</span>
              <span>${window.CostCharts.formatCompactVnd(st.actual)}</span>
            </div>
          </button>
        `;
      })
      .join('');

    stepper.innerHTML = stagePills + allPill;

    stepper.querySelectorAll('[data-stage-select]').forEach((btn) => {
      btn.addEventListener('click', () => {
        state.activeStageId = btn.getAttribute('data-stage-select');
        state.editingStageNoteId = null;
        renderStageStepper();
        renderActiveStage();
        renderItemsList();
      });
    });
  }

  function renderActiveStage() {
    const headerWrap = document.getElementById('activeStageHeader');
    const gateWarn = document.getElementById('stageGateWarning');
    if (!headerWrap || !gateWarn) return;

    if (state.activeStageId === 'all') {
      gateWarn.classList.add('hidden');
      const { totals } = computeOverallSummary();
      const isOver = totals.diff > 0;
      headerWrap.innerHTML = `
        <div class="stage-hero-card">
          <div class="stage-hero-top">
            <div>
              <span class="stage-hero-badge" style="background:#0F3D5E;">TOÀN BỘ CÔNG TRÌNH</span>
              <h3 class="stage-hero-title">Danh sách tất cả hạng mục qua 6 giai đoạn</h3>
              <p class="stage-hero-desc">Xem, tìm kiếm hoặc lọc các hạng mục vượt dự kiến, còn nợ thanh toán trên toàn bộ dự án.</p>
            </div>
            <div class="stage-hero-stats">
              <div class="stage-stat-box">
                <span>Dự kiến</span>
                <strong>${formatVnd(totals.estimated)}</strong>
              </div>
              <div class="stage-stat-box ${isOver ? 'over' : ''}">
                <span>Thực tế</span>
                <strong class="${isOver ? 'text-danger' : ''}">${formatVnd(totals.actual)}</strong>
              </div>
              <div class="stage-stat-box">
                <span>Còn nợ</span>
                <strong>${formatVnd(totals.debt)}</strong>
              </div>
            </div>
          </div>
        </div>
      `;
      return;
    }

    const stage = state.stages.find((s) => s.id === state.activeStageId);
    if (!stage) return;
    const summary = computeStageSummary(stage);

    // Kiểm tra giai đoạn trước đã nghiệm thu đạt hết chưa (nhắc nhở chuyển giai đoạn)
    const prevStage = state.stages.find((s) => s.order === stage.order - 1);
    if (prevStage) {
      const prevSum = computeStageSummary(prevStage);
      const remainingPrev = prevSum.itemCount - prevSum.approvedCount;
      if (remainingPrev > 0) {
        gateWarn.classList.remove('hidden');
        gateWarn.innerHTML = `
          <div>
            <strong>Lưu ý chuyển giai đoạn:</strong> Giai đoạn trước (<strong>${escapeHtml(prevStage.code)}: ${escapeHtml(prevStage.name)}</strong>) còn <strong>${remainingPrev}/${prevSum.itemCount}</strong> hạng mục chưa đánh dấu <em>"Đã nghiệm thu đạt"</em>. Bạn nên hoàn tất nghiệm thu giai đoạn trước khi chuyển sang bước kế tiếp.
          </div>
          <button type="button" class="btn btn-secondary btn-sm" id="jumpPrevStageBtn">Xem lại ${escapeHtml(prevStage.code)}</button>
        `;
        document.getElementById('jumpPrevStageBtn')?.addEventListener('click', () => {
          state.activeStageId = prevStage.id;
          renderStageStepper();
          renderActiveStage();
          renderItemsList();
        });
      } else {
        gateWarn.classList.add('hidden');
      }
    } else {
      gateWarn.classList.add('hidden');
    }

    const stagePdfs = getPdfsForStage(stage.id);
    const isEditingNote = state.editingStageNoteId === stage.id;
    const isOver = summary.diff > 0;

    const pdfChipsHtml =
      stagePdfs.length > 0
        ? stagePdfs
            .map(
              (pdf) => `
              <button type="button" class="pdf-chip" data-open-pdf-id="${pdf.id}" title="Mở xem trực tiếp bản vẽ PDF">
                📄 ${escapeHtml(pdf.code ? pdf.code + ' · ' : '')}${escapeHtml(pdf.title)}
              </button>
            `
            )
            .join('')
        : `<span class="text-muted-sm">Chưa gắn bản vẽ PDF nào cho giai đoạn này.</span>`;

    headerWrap.innerHTML = `
      <div class="stage-hero-card">
        <div class="stage-hero-top">
          <div>
            <span class="stage-hero-badge" style="background:${stage.color};">${escapeHtml(stage.code)} · ${summary.approvedCount}/${summary.itemCount} HẠNG MỤC ĐÃ NGHIỆM THU ĐẠT</span>
            <h3 class="stage-hero-title">${escapeHtml(stage.name)}</h3>
            <p class="stage-hero-desc">${escapeHtml(stage.description || '')}</p>
          </div>
          <div class="stage-hero-stats">
            <div class="stage-stat-box">
              <span>Dự kiến ${escapeHtml(stage.code)}</span>
              <strong>${formatVnd(summary.estimated)}</strong>
            </div>
            <div class="stage-stat-box ${isOver ? 'over' : ''}">
              <span>Thực tế ${escapeHtml(stage.code)}</span>
              <strong class="${isOver ? 'text-danger' : ''}">${formatVnd(summary.actual)}</strong>
            </div>
            <div class="stage-stat-box">
              <span>Đã trả / Còn nợ</span>
              <strong>${window.CostCharts.formatCompactVnd(summary.paid)} / <span style="color:#B45309">${window.CostCharts.formatCompactVnd(summary.debt)}</span></strong>
            </div>
          </div>
        </div>

        <!-- KHUNG NỔI BẬT: GHI CHÚ & LƯU Ý KỸ THUẬT CHUYỂN GIAI ĐOẠN -->
        <div class="tech-callout">
          <div class="tech-callout-head">
            <div class="tech-callout-title">
              <svg viewBox="0 0 20 20" fill="currentColor"><path fill-rule="evenodd" d="M8.257 3.099c.765-1.36 2.722-1.36 3.486 0l5.58 9.92c.75 1.334-.213 2.98-1.742 2.98H4.42c-1.53 0-2.493-1.646-1.743-2.98l5.58-9.92zM11 13a1 1 0 11-2 0 1 1 0 012 0zm-1-8a1 1 0 00-1 1v3a1 1 0 002 0V6a1 1 0 00-1-1z" clip-rule="evenodd"/></svg>
              <span>Ghi chú &amp; Lưu ý kỹ thuật trước cho hạng mục tiếp theo (${escapeHtml(stage.code)})</span>
            </div>
            ${
              !isEditingNote
                ? `<button type="button" class="btn btn-secondary btn-sm" id="editStageNoteBtn">✏️ Chỉnh sửa lưu ý</button>`
                : ''
            }
          </div>
          ${
            isEditingNote
              ? `
                <div class="tech-callout-editor">
                  <textarea id="stageNoteTextarea" rows="4" placeholder="Nhập các lưu ý kỹ thuật quan trọng cần kiểm tra trước khi chuyển sang bước/giai đoạn tiếp theo...">${escapeHtml(stage.transitionNote || '')}</textarea>
                  <div class="tech-callout-editor-actions">
                    <button type="button" class="btn btn-secondary btn-sm" id="cancelStageNoteBtn">Hủy</button>
                    <button type="button" class="btn btn-primary btn-sm" id="saveStageNoteBtn">Lưu lưu ý kỹ thuật</button>
                  </div>
                </div>
              `
              : `<div class="tech-callout-body">${escapeHtml(stage.transitionNote || 'Chưa có lưu ý kỹ thuật. Nhấn "Chỉnh sửa lưu ý" để bổ sung các điểm cần kiểm tra trước khi thi công nối tiếp.')}</div>`
          }
        </div>

        <!-- BẢN VẼ PDF GẮN VÀO GIAI ĐOẠN -->
        <div class="stage-pdfs-strip">
          <span class="strip-label">📐 Bản vẽ PDF giai đoạn:</span>
          ${pdfChipsHtml}
          <button type="button" class="btn btn-outline btn-sm" id="openLinkStagePdfBtn">+ Gắn bản vẽ PDF</button>
        </div>
      </div>
    `;

    // Sự kiện chỉnh sửa lưu ý kỹ thuật giai đoạn
    document.getElementById('editStageNoteBtn')?.addEventListener('click', () => {
      state.editingStageNoteId = stage.id;
      renderActiveStage();
      document.getElementById('stageNoteTextarea')?.focus();
    });

    document.getElementById('cancelStageNoteBtn')?.addEventListener('click', () => {
      state.editingStageNoteId = null;
      renderActiveStage();
    });

    document.getElementById('saveStageNoteBtn')?.addEventListener('click', async () => {
      const val = document.getElementById('stageNoteTextarea')?.value || '';
      stage.transitionNote = val.trim();
      await window.DataService.saveStage(stage);
      state.editingStageNoteId = null;
      renderActiveStage();
      showToast('Đã lưu & đồng bộ ghi chú kỹ thuật chuyển giai đoạn.', 'success');
    });

    // Mở trực tiếp PDF từ chip gắn kèm
    headerWrap.querySelectorAll('[data-open-pdf-id]').forEach((btn) => {
      btn.addEventListener('click', () => openPdfById(btn.getAttribute('data-open-pdf-id')));
    });

    // Gắn bản vẽ vào giai đoạn
    document.getElementById('openLinkStagePdfBtn')?.addEventListener('click', () => {
      openLinkStagePdfModal(stage.id);
    });
  }

  // ==================== BẢNG & THẺ HẠNG MỤC ====================
  function getFilteredItems() {
    const q = (state.itemSearch || '').trim().toLowerCase();
    return state.items.filter((it) => {
      if (state.activeStageId !== 'all' && it.stageId !== state.activeStageId) return false;

      if (state.itemStatusFilter === 'over_budget') {
        if ((Number(it.actualCost) || 0) <= (Number(it.estimatedCost) || 0)) return false;
      } else if (state.itemStatusFilter === 'has_debt') {
        if ((Number(it.actualCost) || 0) - (Number(it.paidAmount) || 0) <= 0) return false;
      } else if (state.itemStatusFilter !== 'all') {
        if (it.status !== state.itemStatusFilter) return false;
      }

      if (q) {
        const hay = `${it.name || ''} ${it.technicalNote || ''} ${it.unit || ''}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }

  function renderVarianceBadge(est, act) {
    const diff = act - est;
    const pct = est > 0 ? Math.abs((diff / est) * 100).toFixed(1) : null;
    if (diff > 0) {
      return `
        <span class="variance-badge over" title="Thực tế vượt dự kiến">
          ▲ +${formatVnd(diff)}
          <small>Vượt dự kiến${pct ? ' +' + pct + '%' : ''}</small>
        </span>
      `;
    }
    if (diff < 0) {
      return `
        <span class="variance-badge saved" title="Tiết kiệm so với dự kiến">
          ▼ -${formatVnd(Math.abs(diff))}
          <small>Tiết kiệm${pct ? ' ' + pct + '%' : ''}</small>
        </span>
      `;
    }
    return `
      <span class="variance-badge equal">
        0 ₫
        <small>Đúng dự kiến</small>
      </span>
    `;
  }

  function renderItemsList() {
    const container = document.getElementById('itemsListContainer');
    if (!container) return;

    const filtered = getFilteredItems();

    if (filtered.length === 0) {
      container.innerHTML = `
        <div class="empty-state">
          <h4>Không có hạng mục nào phù hợp</h4>
          <p>Hãy thử xóa bộ lọc tìm kiếm hoặc nhấn <strong>"+ Thêm hạng mục"</strong> để tạo mới.</p>
        </div>
      `;
      return;
    }

    let sumEst = 0;
    let sumAct = 0;
    let sumPaid = 0;
    let sumDebt = 0;

    const stageMap = new Map(state.stages.map((s) => [s.id, s]));
    const pdfMap = new Map(state.pdfs.map((p) => [p.id, p]));

    const tableRowsHtml = filtered
      .map((it) => {
        const est = Number(it.estimatedCost) || 0;
        const act = Number(it.actualCost) || 0;
        const paid = Number(it.paidAmount) || 0;
        const debt = Math.max(0, act - paid);
        const isOver = act > est;
        sumEst += est;
        sumAct += act;
        sumPaid += paid;
        sumDebt += debt;

        const stInfo = window.APP_CONSTANTS.STATUS[it.status] || window.APP_CONSTANTS.STATUS.not_started;
        const stageObj = stageMap.get(it.stageId);
        const photoCount = getItemPhotoCount(it.id);
        const linkedPdfs = (it.linkedPdfIds || []).map((id) => pdfMap.get(id)).filter(Boolean);

        const pdfChips = linkedPdfs
          .map(
            (pdf) =>
              `<button type="button" class="pdf-chip tiny" data-open-pdf-id="${pdf.id}">📄 ${escapeHtml(pdf.code || pdf.title)}</button>`
          )
          .join('');

        return `
          <tr class="${isOver ? 'row-over-budget' : ''}">
            <td class="item-title-cell">
              <div class="item-name-text">
                ${
                  state.activeStageId === 'all' && stageObj
                    ? `<span class="item-stage-tag-inline" style="background:${stageObj.color}">${escapeHtml(stageObj.code)}</span>`
                    : ''
                }
                ${escapeHtml(it.name)}
              </div>
              ${
                it.technicalNote
                  ? `<div class="item-tech-snippet"><strong>Lưu ý KT:</strong> ${escapeHtml(it.technicalNote)}</div>`
                  : ''
              }
              ${pdfChips ? `<div class="item-links-row">${pdfChips}</div>` : ''}
            </td>
            <td class="unit-qty-cell">
              <strong>${formatNumber(it.quantity)}</strong> ${escapeHtml(it.unit || '')}
            </td>
            <td class="num-col"><span class="money-val">${formatVnd(est)}</span></td>
            <td class="num-col"><span class="money-val strong ${isOver ? 'text-danger' : ''}">${formatVnd(act)}</span></td>
            <td class="num-col"><span class="money-val">${formatVnd(paid)}</span></td>
            <td class="num-col">
              <span class="debt-val ${debt === 0 ? 'paid-full' : ''}">${debt === 0 ? 'Đã xong' : formatVnd(debt)}</span>
            </td>
            <td class="num-col">${renderVarianceBadge(est, act)}</td>
            <td>
              <div class="inspect-cell-stack">
                <select class="status-select ${stInfo.badgeClass}" data-status-item="${it.id}" aria-label="Trạng thái nghiệm thu">
                  <option value="not_started" ${it.status === 'not_started' ? 'selected' : ''}>Chưa làm</option>
                  <option value="in_progress" ${it.status === 'in_progress' ? 'selected' : ''}>Đang thi công</option>
                  <option value="approved" ${it.status === 'approved' ? 'selected' : ''}>✓ Đã nghiệm thu đạt</option>
                </select>
                <button type="button" class="photo-btn-pill ${photoCount > 0 ? 'has-photos' : ''}" data-photos-item="${it.id}">
                  📷 Ảnh nghiệm thu (${photoCount})
                </button>
              </div>
            </td>
            <td>
              <div class="row-actions">
                <button type="button" class="btn-icon" data-edit-item="${it.id}" title="Sửa hạng mục" aria-label="Sửa">
                  <svg viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="1.8"><path d="M14.5 3.5l2 2L6 16H4v-2L14.5 3.5z"/></svg>
                </button>
                <button type="button" class="btn-icon danger" data-delete-item="${it.id}" title="Xóa hạng mục" aria-label="Xóa">
                  <svg viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="1.8"><path d="M4 6h12M8 6V4h4v2m-6 0v10a1 1 0 001 1h6a1 1 0 001-1V6"/></svg>
                </button>
              </div>
            </td>
          </tr>
        `;
      })
      .join('');

    const mobileCardsHtml = filtered
      .map((it) => {
        const est = Number(it.estimatedCost) || 0;
        const act = Number(it.actualCost) || 0;
        const paid = Number(it.paidAmount) || 0;
        const debt = Math.max(0, act - paid);
        const isOver = act > est;
        const stInfo = window.APP_CONSTANTS.STATUS[it.status] || window.APP_CONSTANTS.STATUS.not_started;
        const stageObj = stageMap.get(it.stageId);
        const photoCount = getItemPhotoCount(it.id);
        const linkedPdfs = (it.linkedPdfIds || []).map((id) => pdfMap.get(id)).filter(Boolean);

        return `
          <div class="mobile-item-card ${isOver ? 'over-budget' : ''}">
            <div class="mobile-card-head">
              <div>
                <div class="item-name-text">
                  ${
                    state.activeStageId === 'all' && stageObj
                      ? `<span class="item-stage-tag-inline" style="background:${stageObj.color}">${escapeHtml(stageObj.code)}</span>`
                      : ''
                  }
                  ${escapeHtml(it.name)}
                </div>
                <div class="text-muted-sm" style="margin-top:3px;">
                  KL: <strong>${formatNumber(it.quantity)} ${escapeHtml(it.unit || '')}</strong>
                </div>
              </div>
              <div class="row-actions">
                <button type="button" class="btn-icon" data-edit-item="${it.id}" aria-label="Sửa">
                  <svg viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="1.8"><path d="M14.5 3.5l2 2L6 16H4v-2L14.5 3.5z"/></svg>
                </button>
                <button type="button" class="btn-icon danger" data-delete-item="${it.id}" aria-label="Xóa">
                  <svg viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="1.8"><path d="M4 6h12M8 6V4h4v2m-6 0v10a1 1 0 001 1h6a1 1 0 001-1V6"/></svg>
                </button>
              </div>
            </div>

            <div class="mobile-cost-grid">
              <div class="mobile-cost-cell">
                <span>Chi phí dự kiến</span>
                <strong>${formatVnd(est)}</strong>
              </div>
              <div class="mobile-cost-cell">
                <span>Chi phí thực tế</span>
                <strong class="${isOver ? 'text-danger' : ''}">${formatVnd(act)}</strong>
              </div>
              <div class="mobile-cost-cell">
                <span>Đã thanh toán</span>
                <strong>${formatVnd(paid)}</strong>
              </div>
              <div class="mobile-cost-cell">
                <span>Còn nợ lại</span>
                <strong style="color:${debt > 0 ? '#B45309' : 'var(--success)'}">${debt === 0 ? 'Đã xong' : formatVnd(debt)}</strong>
              </div>
            </div>

            <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;flex-wrap:wrap;">
              <span class="text-muted-sm">Chênh lệch:</span>
              ${renderVarianceBadge(est, act)}
            </div>

            ${
              it.technicalNote
                ? `<div class="item-tech-snippet"><strong>⚠ Lưu ý kỹ thuật:</strong> ${escapeHtml(it.technicalNote)}</div>`
                : ''
            }

            ${
              linkedPdfs.length > 0
                ? `<div class="item-links-row">${linkedPdfs
                    .map(
                      (pdf) =>
                        `<button type="button" class="pdf-chip tiny" data-open-pdf-id="${pdf.id}">📄 ${escapeHtml(pdf.code || pdf.title)}</button>`
                    )
                    .join('')}</div>`
                : ''
            }

            <div class="mobile-card-footer">
              <select class="status-select ${stInfo.badgeClass}" data-status-item="${it.id}" aria-label="Trạng thái nghiệm thu">
                <option value="not_started" ${it.status === 'not_started' ? 'selected' : ''}>Chưa làm</option>
                <option value="in_progress" ${it.status === 'in_progress' ? 'selected' : ''}>Đang thi công</option>
                <option value="approved" ${it.status === 'approved' ? 'selected' : ''}>✓ Đã nghiệm thu đạt</option>
              </select>
              <button type="button" class="photo-btn-pill ${photoCount > 0 ? 'has-photos' : ''}" data-photos-item="${it.id}">
                📷 Ảnh nghiệm thu (${photoCount})
              </button>
            </div>
          </div>
        `;
      })
      .join('');

    container.innerHTML = `
      <div class="table-card">
        <div class="table-scroll">
          <table class="cost-table">
            <thead>
              <tr>
                <th>Tên hạng mục &amp; Lưu ý kỹ thuật</th>
                <th>ĐVT / KL</th>
                <th class="num-col">Chi phí dự kiến</th>
                <th class="num-col">Chi phí thực tế</th>
                <th class="num-col">Đã thanh toán</th>
                <th class="num-col">Còn nợ lại</th>
                <th class="num-col">Chênh lệch</th>
                <th>Nghiệm thu &amp; Ảnh</th>
                <th>Thao tác</th>
              </tr>
            </thead>
            <tbody>
              ${tableRowsHtml}
            </tbody>
            <tfoot>
              <tr>
                <td colspan="2">TỔNG CỘNG (${filtered.length} hạng mục)</td>
                <td class="num-col">${formatVnd(sumEst)}</td>
                <td class="num-col ${sumAct > sumEst ? 'text-danger' : ''}">${formatVnd(sumAct)}</td>
                <td class="num-col">${formatVnd(sumPaid)}</td>
                <td class="num-col">${formatVnd(sumDebt)}</td>
                <td class="num-col">${renderVarianceBadge(sumEst, sumAct)}</td>
                <td colspan="2"></td>
              </tr>
            </tfoot>
          </table>
        </div>
      </div>

      <div class="mobile-items-list">
        ${mobileCardsHtml}
      </div>
    `;

    // Gắn sự kiện cho các phần tử trong bảng và thẻ mobile
    container.querySelectorAll('[data-status-item]').forEach((sel) => {
      sel.addEventListener('change', () => {
        updateItemStatus(sel.getAttribute('data-status-item'), sel.value);
      });
    });

    container.querySelectorAll('[data-photos-item]').forEach((btn) => {
      btn.addEventListener('click', () => {
        openPhotosModal(btn.getAttribute('data-photos-item'));
      });
    });

    container.querySelectorAll('[data-edit-item]').forEach((btn) => {
      btn.addEventListener('click', () => {
        openItemModal(btn.getAttribute('data-edit-item'));
      });
    });

    container.querySelectorAll('[data-delete-item]').forEach((btn) => {
      btn.addEventListener('click', () => {
        deleteItem(btn.getAttribute('data-delete-item'));
      });
    });

    container.querySelectorAll('[data-open-pdf-id]').forEach((btn) => {
      btn.addEventListener('click', () => {
        openPdfById(btn.getAttribute('data-open-pdf-id'));
      });
    });
  }

  // ==================== CRUD HẠNG MỤC ====================
  async function updateItemStatus(itemId, newStatus) {
    const item = state.items.find((i) => i.id === itemId);
    if (!item) return;

    // Kiểm tra nhắc nhở nếu bắt đầu giai đoạn mới mà giai đoạn trước chưa nghiệm thu xong
    const stage = state.stages.find((s) => s.id === item.stageId);
    if (stage && stage.order > 1 && newStatus !== 'not_started') {
      const prevStage = state.stages.find((s) => s.order === stage.order - 1);
      if (prevStage) {
        const prevSum = computeStageSummary(prevStage);
        if (!prevSum.isFullyApproved) {
          showToast(
            `Lưu ý: ${prevStage.code} vẫn còn hạng mục chưa "Đã nghiệm thu đạt". Hãy rà soát kỹ các lưu ý chuyển giai đoạn!`,
            'warning'
          );
        }
      }
    }

    item.status = newStatus;
    await window.DataService.saveItem(item);
    renderDashboard();
    renderStageStepper();
    renderActiveStage();
    renderItemsList();

    if (newStatus === 'approved') {
      showToast(`Đã xác nhận nghiệm thu đạt: "${item.name}"`, 'success');
    }
  }

  function openItemModal(editItemId = null) {
    const form = document.getElementById('itemForm');
    form.reset();

    const stageSelect = document.getElementById('itemStageId');
    stageSelect.innerHTML = state.stages
      .map((s) => `<option value="${s.id}">${escapeHtml(s.code)}: ${escapeHtml(s.name)}</option>`)
      .join('');

    const item = editItemId ? state.items.find((i) => i.id === editItemId) : null;
    document.getElementById('itemModalTitle').textContent = item
      ? 'Chỉnh sửa hạng mục công việc'
      : 'Thêm hạng mục công việc mới';

    document.getElementById('itemFormId').value = item ? item.id : '';
    document.getElementById('itemName').value = item ? item.name : '';
    document.getElementById('itemStageId').value = item
      ? item.stageId
      : state.activeStageId !== 'all'
        ? state.activeStageId
        : state.stages[0]?.id || 'stage_1';
    document.getElementById('itemStatus').value = item ? item.status : 'not_started';
    document.getElementById('itemUnit').value = item ? item.unit : 'Gói';
    document.getElementById('itemQuantity').value = item ? item.quantity : 1;
    document.getElementById('itemEstimated').value = item ? item.estimatedCost : 0;
    document.getElementById('itemActual').value = item ? item.actualCost : 0;
    document.getElementById('itemPaid').value = item ? item.paidAmount : 0;
    document.getElementById('itemTechNote').value = item ? item.technicalNote || '' : '';

    // Render checkbox bản vẽ PDF để gắn vào hạng mục
    const pdfCheckWrap = document.getElementById('itemPdfCheckboxes');
    const selectedSet = new Set(item?.linkedPdfIds || []);
    if (state.pdfs.length === 0) {
      pdfCheckWrap.innerHTML = `<span class="text-muted-sm">Chưa có bản vẽ PDF trong kho. Bạn có thể tải lên tại tab "Kho Bản Vẽ PDF".</span>`;
    } else {
      pdfCheckWrap.innerHTML = state.pdfs
        .map(
          (pdf) => `
          <label class="checkbox-chip">
            <input type="checkbox" name="itemPdfLink" value="${pdf.id}" ${selectedSet.has(pdf.id) ? 'checked' : ''} />
            <span>📄 ${escapeHtml(pdf.code ? pdf.code + ' · ' : '')}${escapeHtml(pdf.title)}</span>
          </label>
        `
        )
        .join('');
    }

    updateItemModalLiveCalc();
    openModal('itemModal');
  }

  function updateItemModalLiveCalc() {
    const est = Number(document.getElementById('itemEstimated')?.value) || 0;
    const act = Number(document.getElementById('itemActual')?.value) || 0;
    const paid = Number(document.getElementById('itemPaid')?.value) || 0;
    const debt = Math.max(0, act - paid);
    const diff = act - est;

    const debtEl = document.getElementById('liveCalcDebt');
    const diffEl = document.getElementById('liveCalcDiff');
    if (debtEl) {
      debtEl.textContent = formatVnd(debt);
      debtEl.style.color = debt > 0 ? '#B45309' : 'var(--success)';
    }
    if (diffEl) {
      if (diff > 0) {
        diffEl.textContent = `+${formatVnd(diff)} (⚠ Vượt dự kiến)`;
        diffEl.style.color = 'var(--danger)';
      } else if (diff < 0) {
        diffEl.textContent = `-${formatVnd(Math.abs(diff))} (Tiết kiệm)`;
        diffEl.style.color = 'var(--success)';
      } else {
        diffEl.textContent = '0 ₫ (Khớp dự kiến)';
        diffEl.style.color = 'var(--text-main)';
      }
    }
  }

  async function handleItemFormSubmit(e) {
    e.preventDefault();
    const editId = document.getElementById('itemFormId').value;
    const stageId = document.getElementById('itemStageId').value;
    const linkedPdfIds = Array.from(
      document.querySelectorAll('input[name="itemPdfLink"]:checked')
    ).map((cb) => cb.value);

    const existing = editId ? state.items.find((i) => i.id === editId) : null;
    const stageItems = state.items.filter((i) => i.stageId === stageId);
    const nextOrder = existing
      ? existing.order
      : stageItems.reduce((m, i) => Math.max(m, i.order || 0), 0) + 1;

    const record = {
      id: existing ? existing.id : generateId('item'),
      stageId,
      order: nextOrder,
      name: document.getElementById('itemName').value.trim(),
      unit: document.getElementById('itemUnit').value.trim() || 'Gói',
      quantity: Number(document.getElementById('itemQuantity').value) || 0,
      estimatedCost: Number(document.getElementById('itemEstimated').value) || 0,
      actualCost: Number(document.getElementById('itemActual').value) || 0,
      paidAmount: Number(document.getElementById('itemPaid').value) || 0,
      status: document.getElementById('itemStatus').value,
      technicalNote: document.getElementById('itemTechNote').value.trim(),
      linkedPdfIds
    };

    await window.DataService.saveItem(record);

    if (existing) {
      const idx = state.items.findIndex((i) => i.id === existing.id);
      if (idx >= 0) state.items[idx] = record;
      showToast('Đã cập nhật hạng mục công việc.', 'success');
    } else {
      if (!state.items.some((i) => i.id === record.id)) {
        state.items.push(record);
      }
      if (state.activeStageId !== 'all') {
        state.activeStageId = stageId;
      }
      showToast('Đã thêm hạng mục mới.', 'success');
    }

    closeModal('itemModal');
    renderAll();
  }

  async function deleteItem(itemId) {
    const item = state.items.find((i) => i.id === itemId);
    if (!item) return;
    const photoCount = getItemPhotoCount(itemId);
    const msg =
      photoCount > 0
        ? `Xóa hạng mục "${item.name}" và ${photoCount} ảnh nghiệm thu đi kèm?`
        : `Bạn có chắc chắn muốn xóa hạng mục "${item.name}"?`;
    if (!confirm(msg)) return;

    const itemPhotos = state.photos.filter((p) => p.itemId === itemId);
    await window.DataService.deleteItem(itemId, itemPhotos);

    state.items = state.items.filter((i) => i.id !== itemId);
    state.photos = state.photos.filter((p) => p.itemId !== itemId);
    renderAll();
    showToast('Đã xóa hạng mục.', 'info');
  }

  // ==================== ẢNH NGHIỆM THU & CAMERA ====================
  function openPhotosModal(itemId) {
    const item = state.items.find((i) => i.id === itemId);
    if (!item) return;
    state.activePhotoItemId = itemId;

    const stage = state.stages.find((s) => s.id === item.stageId);
    document.getElementById('photosModalTitle').textContent = `Nghiệm thu hình ảnh · ${item.name}`;
    document.getElementById('photosModalSubtitle').textContent = stage
      ? `${stage.code}: ${stage.name}`
      : '';
    document.getElementById('photoCaptureDate').value = todayIso();
    document.getElementById('photoCaptionInput').value = '';

    renderPhotosModalBody();
    openModal('photosModal');
  }

  function renderPhotosModalBody() {
    const item = state.items.find((i) => i.id === state.activePhotoItemId);
    if (!item) return;

    // 3 nút chọn trạng thái nghiệm thu nhanh
    const pillsWrap = document.getElementById('photoModalStatusPills');
    pillsWrap.innerHTML = ['not_started', 'in_progress', 'approved']
      .map((key) => {
        const info = window.APP_CONSTANTS.STATUS[key];
        const active = item.status === key ? 'active' : '';
        return `
          <button type="button" class="step-status-btn ${active} ${info.badgeClass}" data-modal-status="${key}">
            ${key === 'approved' ? '✓ ' : ''}${info.label}
          </button>
        `;
      })
      .join('');

    pillsWrap.querySelectorAll('[data-modal-status]').forEach((btn) => {
      btn.addEventListener('click', async () => {
        await updateItemStatus(item.id, btn.getAttribute('data-modal-status'));
        renderPhotosModalBody();
      });
    });

    // Hiển thị ghi chú kỹ thuật của hạng mục ngay trên khung nghiệm thu
    const techNoteEl = document.getElementById('photoModalTechNote');
    if (item.technicalNote) {
      techNoteEl.classList.remove('hidden');
      techNoteEl.innerHTML = `
        <div class="tech-callout-title" style="margin-bottom:4px;">⚠ Lưu ý kỹ thuật cần kiểm tra trước khi nghiệm thu đạt:</div>
        <div class="tech-callout-body">${escapeHtml(item.technicalNote)}</div>
      `;
    } else {
      techNoteEl.classList.add('hidden');
    }

    // Render thư viện ảnh
    revokePhotoUrls();
    const grid = document.getElementById('photosGalleryGrid');
    const itemPhotos = state.photos
      .filter((p) => p.itemId === item.id)
      .sort((a, b) => (b.createdAt || '').localeCompare(a.createdAt || ''));

    if (itemPhotos.length === 0) {
      grid.innerHTML = `
        <div class="empty-state" style="grid-column:1/-1;">
          <h4>Chưa có ảnh nghiệm thu nào</h4>
          <p>Nhấn <strong>"Chụp ảnh trực tiếp (Camera)"</strong> trên điện thoại hoặc <strong>"Tải nhiều ảnh từ thiết bị"</strong> để lưu lại hiện trạng thi công.</p>
        </div>
      `;
      return;
    }

    const urlById = new Map();
    grid.innerHTML = itemPhotos
      .map((ph) => {
        const url = ph.downloadUrl || (ph.blob ? URL.createObjectURL(ph.blob) : ph.dataUrl || '');
        if (!ph.downloadUrl && ph.blob) state.activePhotoObjectUrls.push(url);
        urlById.set(ph.id, url);
        return `
          <div class="photo-card" data-photo-card="${ph.id}">
            <div class="photo-thumb-wrap" data-view-photo="${ph.id}">
              <img src="${url}" alt="${escapeHtml(ph.caption || 'Ảnh nghiệm thu')}" loading="lazy" />
              <span class="photo-date-tag">📅 ${formatDateVi(ph.capturedDate)}</span>
            </div>
            <div class="photo-card-body">
              <input
                type="date"
                class="photo-caption-edit"
                value="${escapeHtml(ph.capturedDate || '')}"
                data-photo-date-edit="${ph.id}"
                aria-label="Ngày chụp"
              />
              <input
                type="text"
                class="photo-caption-edit"
                value="${escapeHtml(ph.caption || '')}"
                placeholder="Nhập mô tả ảnh nghiệm thu..."
                data-photo-caption-edit="${ph.id}"
                aria-label="Mô tả ảnh"
              />
              <div class="photo-card-actions">
                <span class="text-muted-sm">${formatBytes(ph.size)}${ph.uploadedBy ? ' · ' + escapeHtml(ph.uploadedBy) : ''}</span>
                <div class="row-actions">
                  <button type="button" class="btn-icon" data-view-photo="${ph.id}" title="Phóng to">🔍</button>
                  <button type="button" class="btn-icon danger" data-delete-photo="${ph.id}" title="Xóa ảnh">🗑</button>
                </div>
              </div>
            </div>
          </div>
        `;
      })
      .join('');

    grid.querySelectorAll('[data-view-photo]').forEach((el) => {
      el.addEventListener('click', () => {
        const phId = el.getAttribute('data-view-photo');
        const ph = state.photos.find((p) => p.id === phId);
        if (!ph) return;
        openLightbox(ph, urlById.get(phId));
      });
    });

    grid.querySelectorAll('[data-photo-caption-edit]').forEach((inp) => {
      inp.addEventListener('change', async () => {
        const ph = state.photos.find((p) => p.id === inp.getAttribute('data-photo-caption-edit'));
        if (!ph) return;
        ph.caption = inp.value.trim();
        await window.DataService.updatePhoto(ph);
        showToast('Đã cập nhật mô tả ảnh.', 'success');
      });
    });

    grid.querySelectorAll('[data-photo-date-edit]').forEach((inp) => {
      inp.addEventListener('change', async () => {
        const ph = state.photos.find((p) => p.id === inp.getAttribute('data-photo-date-edit'));
        if (!ph) return;
        ph.capturedDate = inp.value;
        await window.DataService.updatePhoto(ph);
        renderPhotosModalBody();
      });
    });

    grid.querySelectorAll('[data-delete-photo]').forEach((btn) => {
      btn.addEventListener('click', async () => {
        if (!confirm('Xóa ảnh nghiệm thu này?')) return;
        const phId = btn.getAttribute('data-delete-photo');
        const ph = state.photos.find((p) => p.id === phId);
        if (!ph) return;
        await window.DataService.deletePhoto(ph);
        state.photos = state.photos.filter((p) => p.id !== phId);
        renderPhotosModalBody();
        renderDashboard();
        renderItemsList();
        showToast('Đã xóa ảnh nghiệm thu.', 'info');
      });
    });
  }

  function setPhotoUploadProgress(visible, pct, text) {
    const wrap = document.getElementById('photoUploadProgressWrap');
    const fill = document.getElementById('photoUploadProgressFill');
    const txt = document.getElementById('photoUploadProgressText');
    if (!wrap) return;
    wrap.classList.toggle('hidden', !visible);
    if (fill) fill.style.width = `${pct}%`;
    if (txt) txt.textContent = text || '';
  }

  async function handlePhotoFilesSelected(fileList) {
    if (!fileList || fileList.length === 0 || !state.activePhotoItemId) return;
    const capturedDate = document.getElementById('photoCaptureDate')?.value || todayIso();
    const caption = document.getElementById('photoCaptionInput')?.value.trim() || '';
    const files = Array.from(fileList).filter((f) => f.type.startsWith('image/'));
    if (files.length === 0) return;

    const isCloud = window.DataService.getMode() === 'firebase';
    let addedCount = 0;

    try {
      for (let i = 0; i < files.length; i++) {
        const file = files[i];
        setPhotoUploadProgress(
          true,
          Math.round(((i + 0.2) / files.length) * 100),
          `Đang nén ảnh ${i + 1}/${files.length} (tối đa 900px, JPEG 0.65, <150 KB)...`
        );
        const compressed = await compressImageFile(file);
        const photoMeta = {
          id: generateId('photo'),
          itemId: state.activePhotoItemId,
          capturedDate,
          caption: caption || file.name.replace(/\.[^.]+$/, ''),
          fileName: file.name || `nghiem_thu_${Date.now()}.jpg`,
          size: compressed.size,
          mimeType: compressed.mimeType || 'image/jpeg',
          createdAt: new Date().toISOString()
        };

        const saved = await window.DataService.uploadPhoto(photoMeta, compressed, (pct) => {
          setPhotoUploadProgress(
            true,
            pct,
            isCloud
              ? `Đang đồng bộ ảnh ${i + 1}/${files.length} lên Firestore (${formatBytes(compressed.size)})... ${pct}%`
              : `Đang lưu ảnh ${i + 1}/${files.length} (${formatBytes(compressed.size)})... ${pct}%`
          );
        });

        if (!state.photos.some((p) => p.id === saved.id)) {
          state.photos.push(saved);
        }
        addedCount++;
      }

      if (addedCount > 0) {
        document.getElementById('photoCaptionInput').value = '';
        renderPhotosModalBody();
        renderDashboard();
        renderItemsList();
        showToast(
          isCloud
            ? `Đã nén nhẹ (<150 KB) và đồng bộ ${addedCount} ảnh lên Firestore!`
            : `Đã nén nhẹ (<150 KB) và lưu ${addedCount} ảnh nghiệm thu.`,
          'success'
        );
      }
    } catch (err) {
      console.error('Lỗi tải ảnh nghiệm thu:', err);
      showToast('Lỗi khi tải ảnh lên: ' + (err.message || err), 'error');
    } finally {
      setPhotoUploadProgress(false, 0, '');
    }
  }

  function openLightbox(photoRecord, objectUrl) {
    const img = document.getElementById('lightboxImg');
    const dateEl = document.getElementById('lightboxDate');
    const capEl = document.getElementById('lightboxCaption');
    const dlBtn = document.getElementById('lightboxDownloadBtn');

    img.src = objectUrl || '';
    dateEl.textContent = `Ngày chụp: ${formatDateVi(photoRecord.capturedDate)}`;
    capEl.textContent = photoRecord.caption || photoRecord.fileName || '';
    dlBtn.href = objectUrl || '#';
    dlBtn.target = photoRecord.downloadUrl ? '_blank' : '';
    dlBtn.rel = 'noopener noreferrer';
    dlBtn.download = photoRecord.fileName || 'anh_nghiem_thu.jpg';
    openModal('lightboxModal');
  }

  // ==================== KHO BẢN VẼ PDF ====================
  function renderPdfRepository() {
    const catWrap = document.getElementById('pdfCategoryFilters');
    const stageSelect = document.getElementById('pdfStageFilter');
    const grid = document.getElementById('pdfGridContainer');
    if (!catWrap || !stageSelect || !grid) return;

    // Nút lọc phân loại bộ môn
    const cats = [{ key: 'all', label: `Tất cả (${state.pdfs.length})` }].concat(
      window.APP_CONSTANTS.PDF_CATEGORIES.map((c) => {
        const count = state.pdfs.filter((p) => p.category === c.key).length;
        return { key: c.key, label: `${c.label} (${count})` };
      })
    );

    catWrap.innerHTML = cats
      .map(
        (c) => `
        <button type="button" class="cat-pill ${state.pdfCategoryFilter === c.key ? 'active' : ''}" data-pdf-cat="${c.key}">
          ${escapeHtml(c.label)}
        </button>
      `
      )
      .join('');

    catWrap.querySelectorAll('[data-pdf-cat]').forEach((btn) => {
      btn.addEventListener('click', () => {
        state.pdfCategoryFilter = btn.getAttribute('data-pdf-cat');
        renderPdfRepository();
      });
    });

    // Select lọc theo giai đoạn
    const prevVal = state.pdfStageFilter;
    stageSelect.innerHTML =
      `<option value="all">Tất cả 6 giai đoạn</option>` +
      state.stages
        .map(
          (s) =>
            `<option value="${s.id}" ${prevVal === s.id ? 'selected' : ''}>${escapeHtml(s.code)}: ${escapeHtml(s.shortName)}</option>`
        )
        .join('');

    // Lọc danh sách PDF
    const q = (state.pdfSearch || '').trim().toLowerCase();
    const filtered = state.pdfs.filter((pdf) => {
      if (state.pdfCategoryFilter !== 'all' && pdf.category !== state.pdfCategoryFilter) {
        return false;
      }
      if (state.pdfStageFilter !== 'all') {
        const stObj = state.stages.find((s) => s.id === state.pdfStageFilter);
        const linkedInStage = (stObj?.linkedPdfIds || []).includes(pdf.id);
        const linkedInPdf = (pdf.stageIds || []).includes(state.pdfStageFilter);
        if (!linkedInStage && !linkedInPdf) return false;
      }
      if (q) {
        const hay = `${pdf.title || ''} ${pdf.code || ''} ${pdf.notes || ''} ${pdf.fileName || ''}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });

    if (filtered.length === 0) {
      grid.innerHTML = `
        <div class="empty-state" style="grid-column:1/-1;">
          <h4>Chưa có bản vẽ PDF nào phù hợp</h4>
          <p>Nhấn <strong>"Tải lên bản vẽ PDF"</strong> để lưu hồ sơ Kiến trúc, Kết cấu, Điện nước M&amp;E, Hoàn công hoặc nhấn <strong>"Tạo PDF mẫu thử"</strong>.</p>
        </div>
      `;
      return;
    }

    const catMap = new Map(window.APP_CONSTANTS.PDF_CATEGORIES.map((c) => [c.key, c]));
    const stageMap = new Map(state.stages.map((s) => [s.id, s]));

    grid.innerHTML = filtered
      .sort((a, b) => (b.uploadedAt || '').localeCompare(a.uploadedAt || ''))
      .map((pdf) => {
        const cat = catMap.get(pdf.category) || window.APP_CONSTANTS.PDF_CATEGORIES[0];
        const linkedStageObjs = state.stages.filter(
          (s) => (s.linkedPdfIds || []).includes(pdf.id) || (pdf.stageIds || []).includes(s.id)
        );

        const isDrive = pdf.sourceType === 'gdrive' || (pdf.previewUrl && pdf.previewUrl.includes('drive.google.com'));
        const metaSizeStr = isDrive ? 'Google Drive (/preview)' : pdf.fileSize ? formatBytes(pdf.fileSize) : 'Link PDF';

        return `
          <article class="pdf-card">
            <div>
              <div class="pdf-card-top">
                <div class="pdf-icon-box" aria-hidden="true">
                  <svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="1.8"><path d="M14 2H6a2 2 0 00-2 2v16a2 2 0 002 2h12a2 2 0 002-2V8z"/><path d="M14 2v6h6"/></svg>
                  <span>${isDrive ? 'DRIVE' : 'PDF'}</span>
                </div>
                <div style="min-width:0;flex:1;">
                  <h4 class="pdf-card-title">${escapeHtml(pdf.title)}</h4>
                  <div class="text-muted-sm">
                    ${pdf.code ? `<strong>${escapeHtml(pdf.code)}</strong> · ` : ''}${metaSizeStr} · ${formatDateVi(pdf.uploadedAt)}
                  </div>
                  <div class="pdf-meta-tags">
                    <span class="pdf-cat-badge" style="background:${cat.bg};color:${cat.color};">${escapeHtml(cat.label)}</span>
                    ${isDrive ? '<span class="pdf-source-badge">🔗 Google Drive</span>' : ''}
                    ${linkedStageObjs
                      .map((s) => `<span class="pdf-stage-tag">${escapeHtml(s.code)}</span>`)
                      .join('')}
                  </div>
                </div>
              </div>
              ${pdf.notes ? `<p class="pdf-card-notes" style="margin-top:10px;">${escapeHtml(pdf.notes)}</p>` : ''}
            </div>

            <div class="pdf-card-footer">
              <button type="button" class="btn btn-primary btn-sm" data-open-pdf-id="${pdf.id}">
                👁 Xem trực tiếp PDF
              </button>
              <div class="row-actions">
                <button type="button" class="btn-icon" data-edit-pdf-id="${pdf.id}" title="Sửa thông tin & liên kết">
                  <svg viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="1.8"><path d="M14.5 3.5l2 2L6 16H4v-2L14.5 3.5z"/></svg>
                </button>
                <button type="button" class="btn-icon danger" data-delete-pdf-id="${pdf.id}" title="Xóa bản vẽ">
                  <svg viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="1.8"><path d="M4 6h12M8 6V4h4v2m-6 0v10a1 1 0 001 1h6a1 1 0 001-1V6"/></svg>
                </button>
              </div>
            </div>
          </article>
        `;
      })
      .join('');

    grid.querySelectorAll('[data-open-pdf-id]').forEach((btn) => {
      btn.addEventListener('click', () => openPdfById(btn.getAttribute('data-open-pdf-id')));
    });

    grid.querySelectorAll('[data-edit-pdf-id]').forEach((btn) => {
      btn.addEventListener('click', () => openPdfUploadModal(btn.getAttribute('data-edit-pdf-id')));
    });

    grid.querySelectorAll('[data-delete-pdf-id]').forEach((btn) => {
      btn.addEventListener('click', () => deletePdf(btn.getAttribute('data-delete-pdf-id')));
    });
  }

  async function openPdfById(pdfId) {
    let pdf = state.pdfs.find((p) => p.id === pdfId);
    if (!pdf || (!pdf.blob && !pdf.dataUrl && !pdf.previewUrl && !pdf.originalUrl)) {
      if (window.DataService.getMode() === 'local') {
        pdf = await window.ConstructionDB.getById('pdfs', pdfId);
      }
    }
    if (!pdf) {
      showToast('Không tìm thấy bản vẽ PDF này.', 'error');
      return;
    }
    window.InAppPdfViewer.open(pdf);
  }

  let currentPdfSourceMode = 'gdrive';

  function setPdfSourceMode(sourceMode) {
    currentPdfSourceMode = sourceMode === 'file' ? 'file' : 'gdrive';
    document.getElementById('pdfSourceDriveBtn')?.classList.toggle('active', currentPdfSourceMode === 'gdrive');
    document.getElementById('pdfSourceFileBtn')?.classList.toggle('active', currentPdfSourceMode === 'file');
    document.getElementById('pdfDriveLinkGroup')?.classList.toggle('hidden', currentPdfSourceMode !== 'gdrive');
    document.getElementById('pdfFilePickerGroup')?.classList.toggle('hidden', currentPdfSourceMode !== 'file');
  }

  function updateDriveUrlPreviewStatus() {
    const input = document.getElementById('pdfDriveUrlInput');
    const statusEl = document.getElementById('pdfDriveUrlStatus');
    if (!input || !statusEl) return;
    const val = input.value.trim();
    if (!val) {
      statusEl.className = 'drive-url-status';
      statusEl.innerHTML =
        '💡 Trên Google Drive, bấm chuột phải vào file PDF → <strong>Chia sẻ</strong> → chọn <strong>"Bất kỳ ai có đường liên kết đều có thể xem"</strong> → Sao chép liên kết và dán vào đây. Ứng dụng sẽ tự chuyển sang dạng <code>/preview</code> để xem trực tiếp.';
      return;
    }
    const parsed = window.DataService.parseDriveOrPdfUrl(val);
    if (parsed.valid && parsed.sourceType === 'gdrive') {
      statusEl.className = 'drive-url-status ok';
      statusEl.innerHTML = `✓ Đã nhận diện link Google Drive (ID: <code>${escapeHtml(parsed.driveFileId)}</code>) → Tự động nhúng xem trực tiếp qua <code>/preview</code>!`;
    } else if (parsed.valid) {
      statusEl.className = 'drive-url-status ok';
      statusEl.innerHTML = '✓ Đã nhận diện đường link PDF trực tiếp → Sẵn sàng nhúng xem trên ứng dụng.';
    } else {
      statusEl.className = 'drive-url-status error';
      statusEl.textContent = '⚠ ' + parsed.message;
    }
  }

  function openPdfUploadModal(editPdfId = null, preselectStageId = null) {
    const form = document.getElementById('pdfUploadForm');
    form.reset();

    const pdf = editPdfId ? state.pdfs.find((p) => p.id === editPdfId) : null;
    document.getElementById('pdfUploadModalTitle').textContent = pdf
      ? 'Chỉnh sửa thông tin bản vẽ PDF'
      : 'Thêm bản vẽ PDF (Google Drive)';

    document.getElementById('pdfEditId').value = pdf ? pdf.id : '';
    const isEditingEmbedded = !!(pdf && pdf.sourceType === 'embedded');
    document.getElementById('pdfSourceModeGroup').classList.toggle('hidden', !!pdf);

    if (pdf) {
      if (isEditingEmbedded) {
        document.getElementById('pdfDriveLinkGroup').classList.add('hidden');
        document.getElementById('pdfFilePickerGroup').classList.add('hidden');
      } else {
        setPdfSourceMode('gdrive');
        document.getElementById('pdfDriveUrlInput').value = pdf.originalUrl || pdf.previewUrl || '';
      }
    } else {
      setPdfSourceMode('gdrive');
      document.getElementById('pdfDriveUrlInput').value = '';
    }

    document.getElementById('pdfFileSelectedName').textContent =
      'Nhấn chọn file PDF nhỏ (<600 KB) hoặc kéo thả vào đây';

    document.getElementById('pdfTitleInput').value = pdf ? pdf.title : '';
    document.getElementById('pdfCodeInput').value = pdf ? pdf.code || '' : '';
    document.getElementById('pdfCategoryInput').value = pdf ? pdf.category : 'kien_truc';
    document.getElementById('pdfNotesInput').value = pdf ? pdf.notes || '' : '';
    updateDriveUrlPreviewStatus();

    const checkedStages = new Set(pdf ? pdf.stageIds || [] : []);
    if (pdf) {
      state.stages.forEach((s) => {
        if ((s.linkedPdfIds || []).includes(pdf.id)) checkedStages.add(s.id);
      });
    } else if (preselectStageId && preselectStageId !== 'all') {
      checkedStages.add(preselectStageId);
    }

    const stagesBox = document.getElementById('pdfStageCheckboxes');
    stagesBox.innerHTML = state.stages
      .map(
        (s) => `
        <label class="checkbox-chip">
          <input type="checkbox" name="pdfStageCheck" value="${s.id}" ${checkedStages.has(s.id) ? 'checked' : ''} />
          <span>${escapeHtml(s.code)}: ${escapeHtml(s.shortName)}</span>
        </label>
      `
      )
      .join('');

    openModal('pdfUploadModal');
  }

  function setPdfUploadProgress(visible, pct, text) {
    const wrap = document.getElementById('pdfUploadProgressWrap');
    const fill = document.getElementById('pdfUploadProgressFill');
    const txt = document.getElementById('pdfUploadProgressText');
    const btn = document.getElementById('pdfUploadSubmitBtn');
    if (!wrap) return;
    wrap.classList.toggle('hidden', !visible);
    if (fill) fill.style.width = `${pct}%`;
    if (txt) txt.textContent = text || '';
    if (btn) btn.disabled = visible;
  }

  async function handlePdfUploadSubmit(e) {
    e.preventDefault();
    const editId = document.getElementById('pdfEditId').value;
    const selectedStageIds = Array.from(
      document.querySelectorAll('input[name="pdfStageCheck"]:checked')
    ).map((cb) => cb.value);

    const title = document.getElementById('pdfTitleInput').value.trim();
    const code = document.getElementById('pdfCodeInput').value.trim();
    const category = document.getElementById('pdfCategoryInput').value;
    const notes = document.getElementById('pdfNotesInput').value.trim();
    const isCloud = window.DataService.getMode() === 'firebase';

    let pdfRecord;
    try {
      if (editId) {
        const existing = state.pdfs.find((p) => p.id === editId);
        if (!existing) return;

        let linkFields = {};
        if (existing.sourceType !== 'embedded') {
          const rawUrl = document.getElementById('pdfDriveUrlInput').value.trim();
          const parsed = window.DataService.parseDriveOrPdfUrl(rawUrl);
          if (!parsed.valid) {
            showToast(parsed.message, 'warning');
            return;
          }
          linkFields = {
            sourceType: parsed.sourceType,
            driveFileId: parsed.driveFileId,
            originalUrl: parsed.originalUrl,
            previewUrl: parsed.previewUrl,
            downloadUrl: parsed.downloadUrl,
            viewUrl: parsed.viewUrl
          };
        }

        pdfRecord = {
          ...existing,
          ...linkFields,
          title,
          code,
          category,
          stageIds: selectedStageIds,
          notes
        };
        await window.DataService.updatePdf(pdfRecord);
        const idx = state.pdfs.findIndex((p) => p.id === editId);
        if (idx >= 0) state.pdfs[idx] = pdfRecord;
      } else if (currentPdfSourceMode === 'gdrive') {
        const rawUrl = document.getElementById('pdfDriveUrlInput').value.trim();
        const parsed = window.DataService.parseDriveOrPdfUrl(rawUrl);
        if (!parsed.valid) {
          showToast(parsed.message, 'warning');
          return;
        }

        const pdfMeta = {
          id: generateId('pdf'),
          title: title || 'Bản vẽ Google Drive',
          code,
          category,
          stageIds: selectedStageIds,
          notes,
          sourceType: parsed.sourceType,
          driveFileId: parsed.driveFileId,
          originalUrl: parsed.originalUrl,
          previewUrl: parsed.previewUrl,
          downloadUrl: parsed.downloadUrl,
          viewUrl: parsed.viewUrl,
          fileName: (title || 'ban_ve') + '.pdf',
          fileSize: 0,
          uploadedAt: new Date().toISOString()
        };

        setPdfUploadProgress(true, 45, 'Đang lưu & đồng bộ link bản vẽ vào Firestore...');
        pdfRecord = await window.DataService.uploadPdf(pdfMeta, null, (pct) => {
          setPdfUploadProgress(true, pct, `Đang đồng bộ... ${pct}%`);
        });

        if (!state.pdfs.some((p) => p.id === pdfRecord.id)) {
          state.pdfs.push(pdfRecord);
        }
      } else {
        const fileInput = document.getElementById('pdfFileInput');
        const file = fileInput.files && fileInput.files[0];
        if (!file) {
          showToast('Vui lòng chọn một file PDF nhỏ hoặc chuyển sang chế độ dán Link Google Drive.', 'warning');
          return;
        }
        if (!file.name.toLowerCase().endsWith('.pdf') && file.type !== 'application/pdf') {
          showToast('Chỉ hỗ trợ định dạng file .PDF.', 'error');
          return;
        }

        const pdfMeta = {
          id: generateId('pdf'),
          title: title || file.name.replace(/\.pdf$/i, ''),
          code,
          category,
          stageIds: selectedStageIds,
          notes,
          sourceType: 'embedded',
          fileName: file.name,
          fileSize: file.size,
          uploadedAt: new Date().toISOString()
        };

        setPdfUploadProgress(true, 25, isCloud ? 'Đang lưu file PDF nhỏ vào Firestore...' : 'Đang lưu bản vẽ PDF...');
        pdfRecord = await window.DataService.uploadPdf(pdfMeta, file, (pct) => {
          setPdfUploadProgress(true, pct, `Đang lưu... ${pct}%`);
        });

        if (!state.pdfs.some((p) => p.id === pdfRecord.id)) {
          state.pdfs.push(pdfRecord);
        }
      }

      // Đồng bộ linkedPdfIds trên từng giai đoạn
      for (const st of state.stages) {
        const set = new Set(st.linkedPdfIds || []);
        const hadIt = set.has(pdfRecord.id);
        const shouldHave = selectedStageIds.includes(st.id);
        if (hadIt !== shouldHave) {
          if (shouldHave) set.add(pdfRecord.id);
          else set.delete(pdfRecord.id);
          st.linkedPdfIds = Array.from(set);
          await window.DataService.saveStage(st);
        }
      }

      closeModal('pdfUploadModal');
      renderAll();
      showToast(
        editId
          ? 'Đã cập nhật bản vẽ PDF.'
          : isCloud
            ? 'Đã lưu & đồng bộ bản vẽ PDF lên Firestore!'
            : 'Đã thêm bản vẽ PDF thành công!',
        'success'
      );
    } catch (err) {
      console.error('Lỗi lưu PDF:', err);
      showToast('Không thể lưu bản vẽ PDF: ' + (err.message || err), 'error');
    } finally {
      setPdfUploadProgress(false, 0, '');
    }
  }

  async function deletePdf(pdfId) {
    const pdf = state.pdfs.find((p) => p.id === pdfId);
    if (!pdf) return;
    if (!confirm(`Xóa bản vẽ "${pdf.title}" khỏi kho PDF?`)) return;

    await window.DataService.deletePdf(pdf);
    state.pdfs = state.pdfs.filter((p) => p.id !== pdfId);

    // Gỡ liên kết ở stages và items
    for (const st of state.stages) {
      if ((st.linkedPdfIds || []).includes(pdfId)) {
        st.linkedPdfIds = st.linkedPdfIds.filter((id) => id !== pdfId);
        await window.DataService.saveStage(st);
      }
    }
    for (const it of state.items) {
      if ((it.linkedPdfIds || []).includes(pdfId)) {
        it.linkedPdfIds = it.linkedPdfIds.filter((id) => id !== pdfId);
        await window.DataService.saveItem(it);
      }
    }

    renderAll();
    showToast('Đã xóa bản vẽ PDF.', 'info');
  }

  async function createSamplePdfNow() {
    try {
      const blob = window.createSampleBlueprintPdfBlob();
      const meta = {
        id: generateId('pdf'),
        title: 'Bản vẽ mẫu nhà phố 5m × 20m (Kiến trúc & Mặt cắt)',
        code: 'KT-MAU',
        category: 'kien_truc',
        stageIds: ['stage_2', 'stage_3'],
        notes: 'Bản vẽ PDF vector mẫu 2 trang để dùng thử trực tiếp tính năng xem, phóng to/thu nhỏ, xoay trang.',
        fileName: 'BanVe_Mau_NhaPho_5x20m.pdf',
        fileSize: blob.size,
        uploadedAt: new Date().toISOString()
      };
      const record = await window.DataService.uploadPdf(meta, blob);
      if (!state.pdfs.some((p) => p.id === record.id)) {
        state.pdfs.push(record);
      }
      for (const stId of ['stage_2', 'stage_3']) {
        const st = state.stages.find((s) => s.id === stId);
        if (st) {
          st.linkedPdfIds = Array.from(new Set([...(st.linkedPdfIds || []), record.id]));
          await window.DataService.saveStage(st);
        }
      }
      renderAll();
      showToast('Đã tạo bản vẽ PDF mẫu! Nhấn "Xem trực tiếp PDF" để mở ngay.', 'success');
    } catch (err) {
      console.error(err);
      showToast('Không thể tạo PDF mẫu: ' + (err.message || err), 'error');
    }
  }

  function openLinkStagePdfModal(stageId) {
    const stage = state.stages.find((s) => s.id === stageId);
    if (!stage) return;
    document.getElementById('linkStageTargetId').value = stageId;
    document.getElementById('linkStagePdfTitle').textContent = `Gắn bản vẽ PDF cho ${stage.code}: ${stage.shortName}`;

    const linkedSet = new Set(getPdfsForStage(stageId).map((p) => p.id));
    const listWrap = document.getElementById('linkStagePdfList');

    if (state.pdfs.length === 0) {
      listWrap.innerHTML = `<div class="empty-state"><p>Kho bản vẽ PDF đang trống. Nhấn "+ Tải lên PDF mới" bên dưới để thêm ngay.</p></div>`;
    } else {
      listWrap.innerHTML = state.pdfs
        .map((pdf) => {
          const cat = window.APP_CONSTANTS.PDF_CATEGORIES.find((c) => c.key === pdf.category);
          return `
            <label class="link-pdf-row">
              <input type="checkbox" name="stageLinkPdfCheck" value="${pdf.id}" ${linkedSet.has(pdf.id) ? 'checked' : ''} />
              <div style="flex:1;min-width:0;">
                <div style="font-weight:700;font-size:0.86rem;">${escapeHtml(pdf.title)}</div>
                <div class="text-muted-sm">${pdf.code ? escapeHtml(pdf.code) + ' · ' : ''}${cat ? cat.label : ''} · ${formatBytes(pdf.fileSize)}</div>
              </div>
            </label>
          `;
        })
        .join('');
    }

    openModal('linkStagePdfModal');
  }

  async function saveStagePdfLinks() {
    const stageId = document.getElementById('linkStageTargetId').value;
    const stage = state.stages.find((s) => s.id === stageId);
    if (!stage) return;

    const checkedIds = Array.from(
      document.querySelectorAll('input[name="stageLinkPdfCheck"]:checked')
    ).map((cb) => cb.value);

    stage.linkedPdfIds = checkedIds;
    await window.DataService.saveStage(stage);

    for (const pdf of state.pdfs) {
      const sSet = new Set(pdf.stageIds || []);
      const had = sSet.has(stageId);
      const want = checkedIds.includes(pdf.id);
      if (had !== want) {
        if (want) sSet.add(stageId);
        else sSet.delete(stageId);
        pdf.stageIds = Array.from(sSet);
        await window.DataService.updatePdf(pdf);
      }
    }

    closeModal('linkStagePdfModal');
    renderAll();
    showToast(`Đã cập nhật liên kết bản vẽ cho ${stage.code}.`, 'success');
  }

  // ==================== THÔNG TIN DỰ ÁN ====================
  function openProjectModal() {
    const p = state.project || window.DEFAULT_PROJECT;
    document.getElementById('projName').value = p.name || '';
    document.getElementById('projAddress').value = p.address || '';
    document.getElementById('projOwner').value = p.owner || '';
    document.getElementById('projContractor').value = p.contractor || '';
    document.getElementById('projScale').value = p.scale || '';
    document.getElementById('projStartDate').value = p.startDate || '';
    document.getElementById('projEndDate').value = p.targetEndDate || '';
    openModal('projectModal');
  }

  async function handleProjectFormSubmit(e) {
    e.preventDefault();
    state.project = {
      id: 'main_project',
      name: document.getElementById('projName').value.trim(),
      address: document.getElementById('projAddress').value.trim(),
      owner: document.getElementById('projOwner').value.trim(),
      contractor: document.getElementById('projContractor').value.trim(),
      scale: document.getElementById('projScale').value.trim(),
      startDate: document.getElementById('projStartDate').value,
      targetEndDate: document.getElementById('projEndDate').value,
      updatedAt: new Date().toISOString()
    };
    await window.DataService.saveProject(state.project);
    closeModal('projectModal');
    renderHeader();
    showToast('Đã cập nhật thông tin công trình.', 'success');
  }

  // ==================== SAO LƯU, KHÔI PHỤC, EXCEL CSV ====================
  async function renderStorageStats() {
    const body = document.getElementById('storageStatsBody');
    const badge = document.getElementById('storageModeBadge');
    if (!body) return;
    const stats = await window.DataService.getStorageStats(state);
    const session = window.DataService.getSession();
    const isCloud = stats.mode === 'firebase';

    if (badge) {
      badge.textContent = isCloud ? 'Firestore Spark Miễn phí' : 'Cục bộ (IndexedDB)';
      badge.className = `badge-soft ${isCloud ? 'badge-ok' : 'badge-warn'}`;
    }

    let extraRow = '';
    if (isCloud) {
      extraRow = `
        <div class="storage-stat-row">
          <span>Firebase Project ID</span>
          <strong>${escapeHtml(stats.projectId)}</strong>
        </div>
      `;
    } else if (stats.quotaInfo && stats.quotaInfo.quota) {
      const used = formatBytes(stats.quotaInfo.usage || stats.totalMediaBytes);
      const quota = formatBytes(stats.quotaInfo.quota);
      extraRow = `
        <div class="storage-stat-row">
          <span>Hạn mức trình duyệt cấp</span>
          <strong>${used} / ${quota}</strong>
        </div>
      `;
    }

    body.innerHTML = `
      <div class="storage-stat-list">
        <div class="storage-stat-row">
          <span>Chế độ đồng bộ</span>
          <strong>${isCloud ? '☁️ Cloud Firestore (Không dùng Storage — 0đ)' : '💾 Cục bộ (Chưa dán firebaseConfig)'}</strong>
        </div>
        <div class="storage-stat-row">
          <span>Mã công trình / Tài khoản</span>
          <strong>${escapeHtml(session?.projectCode || '—')} · ${escapeHtml(session?.userName || '—')}</strong>
        </div>
        <div class="storage-stat-row">
          <span>Tổng số hạng mục chi phí</span>
          <strong>${stats.itemCount} hạng mục (6 giai đoạn)</strong>
        </div>
        <div class="storage-stat-row">
          <span>Kho ảnh nghiệm thu (Base64 &lt;150KB/ảnh)</span>
          <strong>${stats.photoCount} ảnh (${formatBytes(stats.photoBytes)})</strong>
        </div>
        <div class="storage-stat-row">
          <span>Kho bản vẽ PDF</span>
          <strong>${stats.pdfCount} bản vẽ${stats.drivePdfCount ? ` (${stats.drivePdfCount} Google Drive)` : ''}</strong>
        </div>
        ${extraRow}
      </div>
      ${
        !isCloud
          ? `<p class="help-text text-muted-sm" style="margin-top:12px;margin-bottom:0;">
              💡 Để bật đồng bộ thời gian thực giữa Người A và Người B trên nhiều thiết bị, hãy làm theo hướng dẫn trong file <code>Huong_Dan_Cai_Dat_Firebase.txt</code> và dán <code>firebaseConfig</code> vào <code>js/firebaseConfig.js</code>.
            </p>`
          : ''
      }
    `;
  }

  function setBackupProgress(visible, pct, text) {
    const wrap = document.getElementById('backupProgressWrap');
    const fill = document.getElementById('backupProgressFill');
    const txt = document.getElementById('backupProgressText');
    if (!wrap) return;
    wrap.classList.toggle('hidden', !visible);
    if (fill) fill.style.width = `${pct}%`;
    if (txt) txt.textContent = text || '';
  }

  async function handleExportBackup() {
    try {
      setBackupProgress(true, 10, 'Đang đóng gói số liệu, ảnh nghiệm thu và bản vẽ PDF...');
      const data = await window.DataService.exportBackup(state, (pct) => {
        setBackupProgress(true, Math.max(15, pct), `Đang xuất dữ liệu đính kèm... ${pct}%`);
      });

      const session = window.DataService.getSession();
      const codePrefix = session?.projectCode ? session.projectCode + '_' : '';
      const jsonStr = JSON.stringify(data);
      const blob = new Blob([jsonStr], { type: 'application/json;charset=utf-8' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `SaoLuu_${codePrefix}${todayIso()}.json`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      setTimeout(() => URL.revokeObjectURL(url), 5000);

      setBackupProgress(false, 100, '');
      showToast('Đã xuất tệp sao lưu đầy đủ (.json) thành công!', 'success');
    } catch (err) {
      console.error(err);
      setBackupProgress(false, 0, '');
      showToast('Lỗi khi xuất dữ liệu sao lưu: ' + err.message, 'error');
    }
  }

  async function handleRestoreBackup(file) {
    if (!file) return;
    const isCloud = window.DataService.getMode() === 'firebase';
    if (
      !confirm(
        isCloud
          ? 'Khôi phục dữ liệu từ file sao lưu sẽ ghi đè toàn bộ dữ liệu công trình trên Google Firebase (đồng bộ tới tất cả thành viên). Bạn có muốn tiếp tục?'
          : 'Khôi phục dữ liệu từ file sao lưu sẽ thay thế toàn bộ dữ liệu hiện tại trên trình duyệt này. Bạn có muốn tiếp tục?'
      )
    ) {
      return;
    }

    try {
      setBackupProgress(true, 10, 'Đang đọc tệp sao lưu...');
      const text = await file.text();
      const parsed = JSON.parse(text);

      await window.DataService.importBackup(parsed, (pct) => {
        setBackupProgress(
          true,
          Math.max(20, pct),
          isCloud
            ? `Đang đồng bộ ảnh & PDF lên Google Firebase... ${pct}%`
            : `Đang khôi phục ảnh & PDF vào IndexedDB... ${pct}%`
        );
      });

      if (!isCloud) {
        const fresh = await window.ConstructionDB.loadAllData();
        state.project = fresh.project;
        state.stages = fresh.stages;
        state.items = fresh.items;
        state.photos = fresh.photos;
        state.pdfs = fresh.pdfs;
        state.activeStageId = state.stages[0]?.id || 'stage_1';
        renderAll();
      }

      setBackupProgress(false, 100, '');
      renderStorageStats();
      showToast('Khôi phục toàn bộ dữ liệu, ảnh và bản vẽ PDF thành công!', 'success');
    } catch (err) {
      console.error(err);
      setBackupProgress(false, 0, '');
      showToast('Không thể khôi phục: ' + err.message, 'error');
    }
  }

  function handleExportCsv() {
    const stageMap = new Map(state.stages.map((s) => [s.id, s]));
    const headers = [
      'Giai đoạn',
      'Tên hạng mục',
      'Đơn vị tính',
      'Khối lượng',
      'Chi phí dự kiến (VNĐ)',
      'Chi phí thực tế (VNĐ)',
      'Đã thanh toán (VNĐ)',
      'Còn nợ lại (VNĐ)',
      'Chênh lệch Thực tế - Dự kiến (VNĐ)',
      'Trạng thái nghiệm thu',
      'Số ảnh nghiệm thu',
      'Lưu ý kỹ thuật'
    ];

    const csvEscape = (v) => `"${String(v == null ? '' : v).replace(/"/g, '""')}"`;

    const rows = [headers.map(csvEscape).join(',')];
    state.stages.forEach((st) => {
      const items = state.items.filter((i) => i.stageId === st.id);
      items.forEach((it) => {
        const est = Number(it.estimatedCost) || 0;
        const act = Number(it.actualCost) || 0;
        const paid = Number(it.paidAmount) || 0;
        const debt = Math.max(0, act - paid);
        const diff = act - est;
        const statusLabel = window.APP_CONSTANTS.STATUS[it.status]?.label || it.status;
        rows.push(
          [
            `${st.code}: ${st.name}`,
            it.name,
            it.unit,
            it.quantity,
            est,
            act,
            paid,
            debt,
            diff,
            statusLabel,
            getItemPhotoCount(it.id),
            it.technicalNote || ''
          ]
            .map(csvEscape)
            .join(',')
        );
      });
    });

    // Thêm UTF-8 BOM để Excel mở tiếng Việt không bị lỗi font
    const blob = new Blob(['\uFEFF' + rows.join('\r\n')], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `BangChiPhi_XayDungNhaPho_${todayIso()}.csv`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 4000);
    showToast('Đã xuất bảng chi phí Excel (.csv).', 'success');
  }

  async function handleResetDefault() {
    if (
      !confirm(
        'Khôi phục toàn bộ ứng dụng về dữ liệu mẫu mặc định 6 giai đoạn nhà phố? Mọi chỉnh sửa, ảnh và PDF hiện tại sẽ bị xóa.'
      )
    ) {
      return;
    }
    await window.DataService.resetToDefault();
    if (window.DataService.getMode() === 'local') {
      const fresh = await window.ConstructionDB.loadAllData();
      state.project = fresh.project;
      state.stages = fresh.stages;
      state.items = fresh.items;
      state.photos = fresh.photos;
      state.pdfs = fresh.pdfs;
      state.activeStageId = 'stage_1';
      renderAll();
    }
    renderStorageStats();
    showToast('Đã khôi phục dữ liệu mẫu mặc định.', 'info');
  }

  // ==================== ĐIỀU HƯỚNG & SỰ KIỆN ====================
  function switchTab(tabName) {
    state.activeTab = tabName;
    document.querySelectorAll('.tab-panel').forEach((p) => {
      p.classList.toggle('active', p.id === `tab-${tabName}`);
    });
    document.querySelectorAll('[data-tab]').forEach((btn) => {
      btn.classList.toggle('active', btn.getAttribute('data-tab') === tabName);
    });
    if (tabName === 'backup') {
      renderStorageStats();
    }
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  function bindGlobalEvents() {
    // Điều hướng tab (Desktop + Mobile)
    document.querySelectorAll('[data-tab]').forEach((btn) => {
      btn.addEventListener('click', () => switchTab(btn.getAttribute('data-tab')));
    });

    // Đóng modal chung
    document.querySelectorAll('[data-close-modal]').forEach((btn) => {
      btn.addEventListener('click', () => closeModal(btn.getAttribute('data-close-modal')));
    });

    document.querySelectorAll('.modal-backdrop').forEach((backdrop) => {
      if (backdrop.id === 'pdfViewerModal') return;
      backdrop.addEventListener('click', (e) => {
        if (e.target === backdrop) closeModal(backdrop.id);
      });
    });

    document.getElementById('lightboxCloseBtn')?.addEventListener('click', () => {
      closeModal('lightboxModal');
    });

    // Thu gọn / Mở rộng biểu đồ Dashboard
    document.getElementById('toggleChartsBtn')?.addEventListener('click', () => {
      state.chartsCollapsed = !state.chartsCollapsed;
      document.getElementById('dashboardChartsWrap')?.classList.toggle('hidden', state.chartsCollapsed);
      document.getElementById('toggleChartsLabel').textContent = state.chartsCollapsed
        ? 'Mở rộng biểu đồ'
        : 'Thu gọn biểu đồ';
    });

    // Chuyển chế độ biểu đồ Donut (Thực tế / Dự kiến)
    document.querySelectorAll('[data-donut-mode]').forEach((btn) => {
      btn.addEventListener('click', () => {
        state.donutMode = btn.getAttribute('data-donut-mode');
        document.querySelectorAll('[data-donut-mode]').forEach((b) => {
          b.classList.toggle('active', b === btn);
        });
        renderDashboard();
      });
    });

    // Bộ lọc hạng mục
    document.getElementById('itemSearchInput')?.addEventListener('input', (e) => {
      state.itemSearch = e.target.value;
      renderItemsList();
    });

    document.getElementById('itemStatusFilter')?.addEventListener('change', (e) => {
      state.itemStatusFilter = e.target.value;
      renderItemsList();
    });

    // Thêm hạng mục & form hạng mục
    document.getElementById('addItemBtn')?.addEventListener('click', () => openItemModal(null));
    document.getElementById('itemForm')?.addEventListener('submit', handleItemFormSubmit);
    ['itemEstimated', 'itemActual', 'itemPaid'].forEach((id) => {
      document.getElementById(id)?.addEventListener('input', updateItemModalLiveCalc);
    });

    // Chụp ảnh / Tải ảnh nghiệm thu
    document.getElementById('cameraCaptureInput')?.addEventListener('change', async (e) => {
      await handlePhotoFilesSelected(e.target.files);
      e.target.value = '';
    });
    document.getElementById('galleryUploadInput')?.addEventListener('change', async (e) => {
      await handlePhotoFilesSelected(e.target.files);
      e.target.value = '';
    });

    // Kho bản vẽ PDF
    document.getElementById('openUploadPdfBtn')?.addEventListener('click', () => openPdfUploadModal(null));
    document.getElementById('createSamplePdfBtn')?.addEventListener('click', createSamplePdfNow);
    document.getElementById('pdfUploadForm')?.addEventListener('submit', handlePdfUploadSubmit);
    document.getElementById('pdfSourceDriveBtn')?.addEventListener('click', () => setPdfSourceMode('gdrive'));
    document.getElementById('pdfSourceFileBtn')?.addEventListener('click', () => setPdfSourceMode('file'));
    document.getElementById('pdfDriveUrlInput')?.addEventListener('input', updateDriveUrlPreviewStatus);
    document.getElementById('pdfSearchInput')?.addEventListener('input', (e) => {
      state.pdfSearch = e.target.value;
      renderPdfRepository();
    });
    document.getElementById('pdfStageFilter')?.addEventListener('change', (e) => {
      state.pdfStageFilter = e.target.value;
      renderPdfRepository();
    });

    const pdfFileInput = document.getElementById('pdfFileInput');
    const dropzone = document.getElementById('pdfDropzone');
    pdfFileInput?.addEventListener('change', () => {
      const f = pdfFileInput.files && pdfFileInput.files[0];
      if (f) {
        document.getElementById('pdfFileSelectedName').textContent = `${f.name} (${formatBytes(f.size)})`;
        const titleInput = document.getElementById('pdfTitleInput');
        if (titleInput && !titleInput.value.trim()) {
          titleInput.value = f.name.replace(/\.pdf$/i, '').replace(/[_-]+/g, ' ');
        }
      }
    });
    if (dropzone) {
      ['dragenter', 'dragover'].forEach((ev) => {
        dropzone.addEventListener(ev, (e) => {
          e.preventDefault();
          dropzone.classList.add('dragover');
        });
      });
      ['dragleave', 'drop'].forEach((ev) => {
        dropzone.addEventListener(ev, (e) => {
          e.preventDefault();
          dropzone.classList.remove('dragover');
        });
      });
      dropzone.addEventListener('drop', (e) => {
        const files = e.dataTransfer?.files;
        if (files && files.length > 0) {
          pdfFileInput.files = files;
          pdfFileInput.dispatchEvent(new Event('change'));
        }
      });
    }

    // Gắn bản vẽ cho giai đoạn
    document.getElementById('saveStagePdfLinksBtn')?.addEventListener('click', saveStagePdfLinks);
    document.getElementById('uploadNewPdfFromStageBtn')?.addEventListener('click', () => {
      const targetStageId = document.getElementById('linkStageTargetId').value;
      closeModal('linkStagePdfModal');
      openPdfUploadModal(null, targetStageId);
    });

    // Chỉnh sửa thông tin dự án
    document.getElementById('editProjectBtn')?.addEventListener('click', openProjectModal);
    document.getElementById('projectForm')?.addEventListener('submit', handleProjectFormSubmit);

    // Sao lưu & khôi phục
    document.getElementById('quickBackupBtn')?.addEventListener('click', handleExportBackup);
    document.getElementById('exportBackupBtn')?.addEventListener('click', handleExportBackup);
    document.getElementById('restoreBackupInput')?.addEventListener('change', async (e) => {
      const f = e.target.files && e.target.files[0];
      if (f) await handleRestoreBackup(f);
      e.target.value = '';
    });
    document.getElementById('exportCsvBtn')?.addEventListener('click', handleExportCsv);
    document.getElementById('resetDefaultBtn')?.addEventListener('click', handleResetDefault);

    // Đăng nhập & Đăng xuất
    document.getElementById('authLoginForm')?.addEventListener('submit', handleLoginSubmit);
    document.getElementById('logoutBtn')?.addEventListener('click', handleLogout);
    document.getElementById('togglePwdBtn')?.addEventListener('click', () => {
      const inp = document.getElementById('loginPassword');
      if (inp) inp.type = inp.type === 'password' ? 'text' : 'password';
    });
  }

  // ==================== ĐĂNG NHẬP CÔNG TRÌNH & ĐỒNG BỘ THỜI GIAN THỰC ====================
  function updateSyncStatusPill(statusType, text) {
    const pill = document.getElementById('syncStatusPill');
    const txt = document.getElementById('syncStatusText');
    if (!pill || !txt) return;
    pill.className = `sync-status-pill ${statusType || ''}`;
    txt.textContent = text || '';
    pill.title = text || '';
  }

  function showAuthGate() {
    document.getElementById('authGateScreen')?.classList.remove('hidden');
    document.getElementById('appShell')?.classList.add('hidden');

    const banner = document.getElementById('authCloudStatusBanner');
    const isCloud = window.DataService.getMode() === 'firebase';
    if (banner) {
      banner.className = `auth-cloud-banner ${isCloud ? 'cloud' : 'local'}`;
      banner.innerHTML = isCloud
        ? `<span>☁️</span><div><strong>Đã kết nối Firebase Firestore (Gói Spark Miễn phí)</strong><br/>Đồng bộ thời gian thực số liệu, ảnh nén nhẹ (&lt;150 KB) &amp; bản vẽ Google Drive giữa các thiết bị.</div>`
        : `<span>💾</span><div><strong>Chế độ chạy thử cục bộ (IndexedDB)</strong><br/>Chưa dán <code>firebaseConfig</code> thật trong <code>js/firebaseConfig.js</code>. Xem file <code>Huong_Dan_Cai_Dat_Firebase.txt</code> để bật đồng bộ đám mây.</div>`;
    }

    const hintEl = document.getElementById('authDefaultHint');
    const cfg = window.APP_CONFIG || {};
    const firstAccess = Array.isArray(cfg.accessList) ? cfg.accessList[0] : null;
    if (hintEl && cfg.showDefaultHintOnLogin && firstAccess) {
      hintEl.classList.remove('hidden');
      hintEl.innerHTML = `
        <strong>Cấu hình mặc định hiện tại (tùy chỉnh trong <code>js/firebaseConfig.js</code>):</strong><br/>
        Mã dự án: <code>${escapeHtml(firstAccess.projectCode)}</code> &nbsp;|&nbsp; Mật khẩu: <code>${escapeHtml(firstAccess.password)}</code>
      `;
    } else if (hintEl) {
      hintEl.classList.add('hidden');
    }
  }

  async function enterAppWithSession(session) {
    document.getElementById('authGateScreen')?.classList.add('hidden');
    document.getElementById('appShell')?.classList.remove('hidden');

    let lastRemoteToastAt = 0;

    await window.DataService.connectProject(session.projectCode, {
      onSyncStatus: (statusType, label) => {
        updateSyncStatusPill(statusType, label);
      },
      onDataUpdate: (payload) => {
        state.project = payload.project;
        state.stages = payload.stages;
        state.items = payload.items;
        state.photos = payload.photos;
        state.pdfs = payload.pdfs;

        if (payload.isInitial) {
          state.activeStageId = state.stages[0]?.id || 'stage_1';
        }

        renderAll();

        // Nếu đang mở modal Ảnh nghiệm thu thì cập nhật ảnh mới tức thì (real-time)
        if (state.activePhotoItemId && document.getElementById('photosModal')?.classList.contains('open')) {
          renderPhotosModalBody();
        }

        // Hiện thông báo nhẹ khi người khác vừa cập nhật real-time
        if (!payload.isInitial && !payload.fromLocal) {
          const now = Date.now();
          if (now - lastRemoteToastAt > 2500) {
            lastRemoteToastAt = now;
            const actor = payload.changeActor ? ` bởi ${payload.changeActor}` : '';
            showToast(`🔄 Dữ liệu vừa được đồng bộ thời gian thực${actor}.`, 'info');
          }
        }
      },
      onError: (err) => {
        showToast('Lỗi đồng bộ Firebase: ' + (err.message || err), 'error');
      }
    });
  }

  async function handleLoginSubmit(e) {
    e.preventDefault();
    const code = document.getElementById('loginProjectCode')?.value || '';
    const pwd = document.getElementById('loginPassword')?.value || '';
    const userName = document.getElementById('loginUserName')?.value || '';
    const remember = document.getElementById('loginRemember')?.checked ?? true;
    const errEl = document.getElementById('authErrorMsg');
    const submitBtn = document.getElementById('authSubmitBtn');

    if (errEl) errEl.classList.add('hidden');

    const result = window.DataService.authenticate(code, pwd, userName, remember);
    if (!result.ok) {
      if (errEl) {
        errEl.textContent = result.message;
        errEl.classList.remove('hidden');
      }
      return;
    }

    if (submitBtn) {
      submitBtn.disabled = true;
      submitBtn.textContent = 'Đang kết nối công trình...';
    }

    try {
      await enterAppWithSession(result.session);
      showToast(
        `Xin chào ${result.session.userName}! Đã vào công trình ${result.session.projectCode}.`,
        'success'
      );
    } catch (err) {
      window.DataService.logout();
      showAuthGate();
      if (errEl) {
        errEl.textContent =
          'Đăng nhập đúng mã nhưng không thể kết nối Firebase: ' +
          (err.message || err) +
          '. Hãy kiểm tra lại firebaseConfig & Firestore Rules.';
        errEl.classList.remove('hidden');
      }
    } finally {
      if (submitBtn) {
        submitBtn.disabled = false;
        submitBtn.textContent = '🔐 Đăng nhập vào công trình';
      }
    }
  }

  function handleLogout() {
    if (!confirm('Đăng xuất khỏi công trình hiện tại?')) return;
    window.DataService.logout();
    document.getElementById('loginPassword').value = '';
    showAuthGate();
    showToast('Đã đăng xuất an toàn.', 'info');
  }

  // ==================== KHỞI CHẠY ỨNG DỤNG ====================
  async function boot() {
    window.InAppPdfViewer.init();
    window.DataService.initEngine();
    bindGlobalEvents();

    // Theo dõi trạng thái mạng online/offline ngoài công trường
    window.addEventListener('offline', () => {
      updateSyncStatusPill('error', 'Mất kết nối mạng (Đang chờ đồng bộ)');
      showToast('Mất kết nối mạng — thay đổi sẽ tự đồng bộ khi có sóng trở lại.', 'warning');
    });
    window.addEventListener('online', () => {
      if (window.DataService.getMode() === 'firebase') {
        updateSyncStatusPill('connected', 'Đã đồng bộ Firebase (Real-time)');
        showToast('Đã có mạng trở lại — đang đồng bộ dữ liệu với Firebase.', 'success');
      }
    });

    const savedSession = window.DataService.restoreSavedSession();
    if (savedSession) {
      try {
        await enterAppWithSession(savedSession);
        return;
      } catch (err) {
        console.error('Lỗi tự động khôi phục phiên:', err);
        window.DataService.logout();
      }
    }

    showAuthGate();
  }

  document.addEventListener('DOMContentLoaded', boot);
})();
