// ============================================================================
// BIỂU ĐỒ SVG TỶ TRỌNG CHI PHÍ & SO SÁNH DỰ KIẾN VS THỰC TẾ (CHẠY OFFLINE 100%)
// ============================================================================

window.CostCharts = (function () {
  function formatCompactVnd(amount) {
    const abs = Math.abs(amount || 0);
    const sign = amount < 0 ? '-' : '';
    if (abs >= 1e9) {
      return sign + (abs / 1e9).toFixed(2).replace('.', ',') + ' tỷ';
    }
    if (abs >= 1e6) {
      const val = abs / 1e6;
      return sign + (val >= 100 ? Math.round(val) : val.toFixed(1).replace('.', ',')) + ' tr';
    }
    if (abs >= 1e3) {
      return sign + Math.round(abs / 1e3) + ' nghìn';
    }
    return sign + abs.toLocaleString('vi-VN') + ' ₫';
  }

  function formatFullVnd(amount) {
    return Math.round(amount || 0).toLocaleString('vi-VN') + ' ₫';
  }

  function escapeHtml(str) {
    return String(str || '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }

  // Biểu đồ Donut tỷ trọng 6 giai đoạn
  function renderDonutChart(container, stageSummaries, mode, onSelectStage) {
    if (!container) return;

    const field = mode === 'estimated' ? 'estimated' : 'actual';
    const total = stageSummaries.reduce((acc, s) => acc + (s[field] || 0), 0);

    if (total <= 0) {
      container.innerHTML = `
        <div class="chart-empty">
          <p>Chưa có số liệu chi phí để hiển thị biểu đồ.</p>
        </div>
      `;
      return;
    }

    const size = 216;
    const cx = size / 2;
    const cy = size / 2;
    const radius = 80;
    const strokeWidth = 28;
    const circumference = 2 * Math.PI * radius;

    let cumulativePct = 0;
    const segments = stageSummaries.map((st) => {
      const val = st[field] || 0;
      const pct = total > 0 ? (val / total) * 100 : 0;
      const segLength = (pct / 100) * circumference;
      const offset = -((cumulativePct / 100) * circumference);
      cumulativePct += pct;
      return { ...st, value: val, pct, segLength, offset };
    });

    const circlesSvg = segments
      .filter((s) => s.pct > 0)
      .map((seg) => {
        const gap = segments.filter((x) => x.pct > 0).length > 1 ? 2 : 0;
        const dash = Math.max(seg.segLength - gap, 1);
        return `
          <circle
            class="donut-slice"
            cx="${cx}" cy="${cy}" r="${radius}"
            fill="transparent"
            stroke="${seg.color}"
            stroke-width="${strokeWidth}"
            stroke-dasharray="${dash} ${circumference}"
            stroke-dashoffset="${seg.offset}"
            data-stage-id="${seg.id}"
            style="cursor: pointer; transition: stroke-width 0.2s ease, opacity 0.2s ease;"
          >
            <title>${escapeHtml(seg.code + ': ' + seg.name)} — ${formatFullVnd(seg.value)} (${seg.pct.toFixed(1)}%)</title>
          </circle>
        `;
      })
      .join('');

    const legendHtml = segments
      .map((seg) => {
        const isOver = seg.actual > seg.estimated && seg.estimated > 0;
        return `
          <button type="button" class="donut-legend-item" data-stage-id="${seg.id}" title="Mở ${escapeHtml(seg.name)}">
            <span class="legend-dot" style="background:${seg.color}"></span>
            <span class="legend-text">
              <span class="legend-title">${escapeHtml(seg.code)} · ${escapeHtml(seg.shortName)}</span>
              <span class="legend-sub">${formatCompactVnd(seg.value)}${isOver ? ' <span class="legend-over">▲ Vượt</span>' : ''}</span>
            </span>
            <span class="legend-pct">${seg.pct.toFixed(1)}%</span>
          </button>
        `;
      })
      .join('');

    container.innerHTML = `
      <div class="donut-layout">
        <div class="donut-svg-wrap">
          <svg viewBox="0 0 ${size} ${size}" class="donut-svg" aria-label="Biểu đồ tỷ trọng chi phí theo 6 giai đoạn">
            <circle cx="${cx}" cy="${cy}" r="${radius}" fill="transparent" stroke="#E2E8F0" stroke-width="${strokeWidth}" />
            <g transform="rotate(-90 ${cx} ${cy})">
              ${circlesSvg}
            </g>
            <text x="${cx}" y="${cy - 8}" text-anchor="middle" class="donut-center-label">
              ${mode === 'estimated' ? 'Tổng dự kiến' : 'Tổng thực tế'}
            </text>
            <text x="${cx}" y="${cy + 16}" text-anchor="middle" class="donut-center-value">
              ${formatCompactVnd(total)}
            </text>
          </svg>
        </div>
        <div class="donut-legend">
          ${legendHtml}
        </div>
      </div>
    `;

    container.querySelectorAll('[data-stage-id]').forEach((el) => {
      el.addEventListener('click', () => {
        if (typeof onSelectStage === 'function') {
          onSelectStage(el.getAttribute('data-stage-id'));
        }
      });
    });
  }

  // Biểu đồ thanh ngang so sánh Dự kiến vs Thực tế theo 6 giai đoạn
  function renderComparisonChart(container, stageSummaries, onSelectStage) {
    if (!container) return;

    const maxVal = Math.max(
      ...stageSummaries.map((s) => Math.max(s.estimated || 0, s.actual || 0)),
      1
    );

    const rowsHtml = stageSummaries
      .map((st) => {
        const estPct = Math.min(100, ((st.estimated || 0) / maxVal) * 100);
        const actPct = Math.min(100, ((st.actual || 0) / maxVal) * 100);
        const diff = (st.actual || 0) - (st.estimated || 0);
        const isOver = diff > 0;
        const isSaved = diff < 0;

        let diffBadge = `<span class="bar-diff neutral">Khớp dự kiến</span>`;
        if (isOver) {
          diffBadge = `<span class="bar-diff over">+${formatCompactVnd(diff)} (Vượt)</span>`;
        } else if (isSaved) {
          diffBadge = `<span class="bar-diff saved">${formatCompactVnd(diff)} (Tiết kiệm)</span>`;
        }

        return `
          <div class="comp-row" data-stage-id="${st.id}" role="button" tabindex="0" title="Nhấn để xem chi tiết ${escapeHtml(st.name)}">
            <div class="comp-row-head">
              <div class="comp-stage-name">
                <span class="comp-stage-dot" style="background:${st.color}"></span>
                <strong>${escapeHtml(st.code)}</strong>
                <span>${escapeHtml(st.shortName)}</span>
              </div>
              ${diffBadge}
            </div>
            <div class="comp-bars">
              <div class="comp-bar-line">
                <span class="comp-bar-lbl">Dự kiến</span>
                <div class="comp-bar-track">
                  <div class="comp-bar-fill estimated" style="width:${estPct.toFixed(1)}%"></div>
                </div>
                <span class="comp-bar-val">${formatCompactVnd(st.estimated)}</span>
              </div>
              <div class="comp-bar-line">
                <span class="comp-bar-lbl">Thực tế</span>
                <div class="comp-bar-track">
                  <div class="comp-bar-fill ${isOver ? 'actual-over' : 'actual-ok'}" style="width:${actPct.toFixed(1)}%"></div>
                </div>
                <span class="comp-bar-val ${isOver ? 'text-danger' : ''}">${formatCompactVnd(st.actual)}</span>
              </div>
            </div>
          </div>
        `;
      })
      .join('');

    container.innerHTML = `
      <div class="comp-legend-top">
        <span><i class="comp-swatch estimated"></i>Dự kiến</span>
        <span><i class="comp-swatch actual-ok"></i>Thực tế (Đạt / Tiết kiệm)</span>
        <span><i class="comp-swatch actual-over"></i>Thực tế vượt dự kiến</span>
      </div>
      <div class="comp-list">${rowsHtml}</div>
    `;

    container.querySelectorAll('.comp-row').forEach((row) => {
      const trigger = () => {
        if (typeof onSelectStage === 'function') {
          onSelectStage(row.getAttribute('data-stage-id'));
        }
      };
      row.addEventListener('click', trigger);
      row.addEventListener('keydown', (e) => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          trigger();
        }
      });
    });
  }

  return {
    renderDonutChart,
    renderComparisonChart,
    formatCompactVnd,
    formatFullVnd
  };
})();
