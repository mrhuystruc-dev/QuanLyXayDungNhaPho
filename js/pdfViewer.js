// ============================================================================
// TRÌNH XEM BẢN VẼ PDF TRỰC TIẾP TRONG ỨNG DỤNG (PDF.JS + FALLBACK NATIVE)
// ============================================================================

window.InAppPdfViewer = (function () {
  let modalEl = null;
  let canvasWrapEl = null;
  let canvasEl = null;
  let fallbackWrapEl = null;
  let titleEl = null;
  let metaEl = null;
  let pageInputEl = null;
  let pageCountEl = null;
  let zoomLabelEl = null;
  let loadingEl = null;
  let engineBadgeEl = null;

  let currentPdfDoc = null;
  let currentPdfRecord = null;
  let currentBlobUrl = null;
  let currentPage = 1;
  let totalPages = 1;
  let scale = 1.0;
  let rotation = 0;
  let isRendering = false;
  let pendingRender = false;
  let usingFallback = false;

  function init() {
    modalEl = document.getElementById('pdfViewerModal');
    if (!modalEl) return;

    canvasWrapEl = document.getElementById('pdfCanvasWrap');
    canvasEl = document.getElementById('pdfRenderCanvas');
    fallbackWrapEl = document.getElementById('pdfFallbackWrap');
    titleEl = document.getElementById('pdfViewerTitle');
    metaEl = document.getElementById('pdfViewerMeta');
    pageInputEl = document.getElementById('pdfPageInput');
    pageCountEl = document.getElementById('pdfPageCount');
    zoomLabelEl = document.getElementById('pdfZoomLabel');
    loadingEl = document.getElementById('pdfViewerLoading');
    engineBadgeEl = document.getElementById('pdfEngineBadge');

    // Gắn các nút điều khiển
    document.getElementById('pdfCloseBtn')?.addEventListener('click', close);
    document.getElementById('pdfPrevPageBtn')?.addEventListener('click', prevPage);
    document.getElementById('pdfNextPageBtn')?.addEventListener('click', nextPage);
    document.getElementById('pdfZoomInBtn')?.addEventListener('click', zoomIn);
    document.getElementById('pdfZoomOutBtn')?.addEventListener('click', zoomOut);
    document.getElementById('pdfFitWidthBtn')?.addEventListener('click', fitWidth);
    document.getElementById('pdfResetZoomBtn')?.addEventListener('click', resetZoom);
    document.getElementById('pdfRotateBtn')?.addEventListener('click', rotate);
    document.getElementById('pdfFullscreenBtn')?.addEventListener('click', toggleFullscreen);
    document.getElementById('pdfDownloadBtn')?.addEventListener('click', downloadCurrent);

    pageInputEl?.addEventListener('change', () => {
      const val = parseInt(pageInputEl.value, 10);
      if (!isNaN(val) && val >= 1 && val <= totalPages) {
        currentPage = val;
        scheduleRender();
      } else {
        pageInputEl.value = currentPage;
      }
    });

    // Hỗ trợ phím tắt khi đang mở trình xem PDF
    document.addEventListener('keydown', (e) => {
      if (!modalEl || !modalEl.classList.contains('open')) return;
      if (e.key === 'Escape') {
        close();
      } else if (e.key === 'ArrowRight') {
        nextPage();
      } else if (e.key === 'ArrowLeft') {
        prevPage();
      } else if (e.key === '+' || e.key === '=') {
        zoomIn();
      } else if (e.key === '-') {
        zoomOut();
      }
    });

    // Đóng khi click ra ngoài nền tối
    modalEl.addEventListener('click', (e) => {
      if (e.target === modalEl) close();
    });
  }

  function hasPdfJs() {
    return typeof window.pdfjsLib !== 'undefined' && window.pdfjsLib && window.pdfjsLib.getDocument;
  }

  function configurePdfJsWorker() {
    if (!hasPdfJs()) return;
    if (!window.pdfjsLib.GlobalWorkerOptions.workerSrc) {
      window.pdfjsLib.GlobalWorkerOptions.workerSrc =
        'https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf.worker.min.js';
    }
  }

  async function open(pdfRecord) {
    if (!modalEl) init();
    if (!pdfRecord || !pdfRecord.blob) {
      alert('Không tìm thấy nội dung file PDF trong bộ nhớ.');
      return;
    }

    cleanup();
    currentPdfRecord = pdfRecord;
    currentPage = 1;
    totalPages = 1;
    scale = 1.0;
    rotation = 0;
    usingFallback = false;

    const catObj = (window.APP_CONSTANTS?.PDF_CATEGORIES || []).find(
      (c) => c.key === pdfRecord.category
    );
    const sizeKb = Math.max(1, Math.round((pdfRecord.fileSize || pdfRecord.blob.size) / 1024));
    const sizeText = sizeKb >= 1024 ? (sizeKb / 1024).toFixed(2) + ' MB' : sizeKb + ' KB';

    titleEl.textContent = pdfRecord.title || pdfRecord.fileName || 'Xem bản vẽ PDF';
    metaEl.textContent = [
      pdfRecord.code ? 'Mã: ' + pdfRecord.code : null,
      catObj ? catObj.label : null,
      sizeText
    ]
      .filter(Boolean)
      .join(' · ');

    modalEl.classList.add('open');
    document.body.classList.add('modal-open');
    showLoading(true);

    // Luôn tạo blob URL để tải về hoặc fallback
    currentBlobUrl = URL.createObjectURL(pdfRecord.blob);

    if (hasPdfJs()) {
      try {
        configurePdfJsWorker();
        const arrayBuffer = await pdfRecord.blob.arrayBuffer();
        const loadingTask = window.pdfjsLib.getDocument({
          data: new Uint8Array(arrayBuffer),
          disableWorker: window.location.protocol === 'file:'
        });
        currentPdfDoc = await loadingTask.promise;
        totalPages = currentPdfDoc.numPages || 1;
        pageCountEl.textContent = '/ ' + totalPages;
        pageInputEl.value = 1;
        pageInputEl.max = totalPages;

        canvasWrapEl.style.display = 'flex';
        fallbackWrapEl.style.display = 'none';
        if (engineBadgeEl) engineBadgeEl.textContent = 'PDF.js Viewer';
        togglePdfJsControls(true);

        await fitWidth();
        showLoading(false);
        return;
      } catch (err) {
        console.warn('PDF.js không thể render trực tiếp, chuyển sang trình xem tích hợp trình duyệt:', err);
      }
    }

    // Fallback sang trình xem native trong iframe/embed (chạy hoàn toàn offline)
    openFallbackViewer();
    showLoading(false);
  }

  function openFallbackViewer() {
    usingFallback = true;
    canvasWrapEl.style.display = 'none';
    fallbackWrapEl.style.display = 'flex';
    if (engineBadgeEl) engineBadgeEl.textContent = 'Trình xem nội bộ';
    togglePdfJsControls(false);

    fallbackWrapEl.innerHTML = `
      <iframe
        class="pdf-fallback-frame"
        src="${currentBlobUrl}#toolbar=1&navpanes=0&view=FitH"
        title="Xem bản vẽ PDF"
      ></iframe>
    `;
  }

  function togglePdfJsControls(enabled) {
    const controls = [
      'pdfPrevPageBtn',
      'pdfNextPageBtn',
      'pdfPageInput',
      'pdfZoomInBtn',
      'pdfZoomOutBtn',
      'pdfFitWidthBtn',
      'pdfResetZoomBtn',
      'pdfRotateBtn'
    ];
    controls.forEach((id) => {
      const el = document.getElementById(id);
      if (el) el.disabled = !enabled;
    });
    if (!enabled) {
      zoomLabelEl.textContent = 'Tự động';
      pageCountEl.textContent = '';
    }
  }

  function showLoading(flag) {
    if (loadingEl) {
      loadingEl.style.display = flag ? 'flex' : 'none';
    }
  }

  async function renderPage() {
    if (!currentPdfDoc || usingFallback) return;
    if (isRendering) {
      pendingRender = true;
      return;
    }

    isRendering = true;
    try {
      const page = await currentPdfDoc.getPage(currentPage);
      const viewport = page.getViewport({ scale, rotation });

      // Hỗ trợ màn hình Retina / HiDPI để đường nét bản vẽ siêu sắc nét
      const dpr = Math.min(window.devicePixelRatio || 1, 2.5);
      const ctx = canvasEl.getContext('2d');
      canvasEl.width = Math.floor(viewport.width * dpr);
      canvasEl.height = Math.floor(viewport.height * dpr);
      canvasEl.style.width = Math.floor(viewport.width) + 'px';
      canvasEl.style.height = Math.floor(viewport.height) + 'px';

      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, viewport.width, viewport.height);

      await page.render({
        canvasContext: ctx,
        viewport
      }).promise;

      pageInputEl.value = currentPage;
      zoomLabelEl.textContent = Math.round(scale * 100) + '%';

      const prevBtn = document.getElementById('pdfPrevPageBtn');
      const nextBtn = document.getElementById('pdfNextPageBtn');
      if (prevBtn) prevBtn.disabled = currentPage <= 1;
      if (nextBtn) nextBtn.disabled = currentPage >= totalPages;
    } catch (err) {
      console.error('Lỗi render trang PDF:', err);
    } finally {
      isRendering = false;
      if (pendingRender) {
        pendingRender = false;
        renderPage();
      }
    }
  }

  function scheduleRender() {
    renderPage();
  }

  async function fitWidth() {
    if (!currentPdfDoc || usingFallback) return;
    try {
      const page = await currentPdfDoc.getPage(currentPage);
      const baseViewport = page.getViewport({ scale: 1.0, rotation });
      const availWidth = Math.max(280, (canvasWrapEl?.clientWidth || 800) - 36);
      scale = Math.min(2.5, Math.max(0.4, availWidth / baseViewport.width));
      await renderPage();
    } catch (err) {
      console.error(err);
    }
  }

  function zoomIn() {
    if (usingFallback || !currentPdfDoc) return;
    scale = Math.min(3.5, +(scale + 0.2).toFixed(2));
    scheduleRender();
  }

  function zoomOut() {
    if (usingFallback || !currentPdfDoc) return;
    scale = Math.max(0.35, +(scale - 0.2).toFixed(2));
    scheduleRender();
  }

  function resetZoom() {
    if (usingFallback || !currentPdfDoc) return;
    scale = 1.0;
    scheduleRender();
  }

  function rotate() {
    if (usingFallback || !currentPdfDoc) return;
    rotation = (rotation + 90) % 360;
    scheduleRender();
  }

  function prevPage() {
    if (usingFallback || !currentPdfDoc || currentPage <= 1) return;
    currentPage--;
    scheduleRender();
  }

  function nextPage() {
    if (usingFallback || !currentPdfDoc || currentPage >= totalPages) return;
    currentPage++;
    scheduleRender();
  }

  function toggleFullscreen() {
    const dialog = modalEl?.querySelector('.pdf-viewer-dialog');
    if (!dialog) return;
    if (!document.fullscreenElement) {
      if (dialog.requestFullscreen) {
        dialog.requestFullscreen().catch(() => {});
      }
    } else if (document.exitFullscreen) {
      document.exitFullscreen().catch(() => {});
    }
  }

  function downloadCurrent() {
    if (!currentBlobUrl || !currentPdfRecord) return;
    const a = document.createElement('a');
    a.href = currentBlobUrl;
    a.download = currentPdfRecord.fileName || (currentPdfRecord.title || 'ban_ve') + '.pdf';
    document.body.appendChild(a);
    a.click();
    a.remove();
  }

  function cleanup() {
    if (currentPdfDoc) {
      try {
        currentPdfDoc.destroy();
      } catch (_) {}
      currentPdfDoc = null;
    }
    if (currentBlobUrl) {
      URL.revokeObjectURL(currentBlobUrl);
      currentBlobUrl = null;
    }
    if (fallbackWrapEl) {
      fallbackWrapEl.innerHTML = '';
    }
  }

  function close() {
    if (document.fullscreenElement && document.exitFullscreen) {
      document.exitFullscreen().catch(() => {});
    }
    cleanup();
    if (modalEl) modalEl.classList.remove('open');
    document.body.classList.remove('modal-open');
  }

  return {
    init,
    open,
    close
  };
})();
