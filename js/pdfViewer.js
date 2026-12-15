// ============================================================================
// TRÌNH XEM BẢN VẼ PDF TRỰC TIẾP TRONG ỨNG DỤNG
// - Hỗ trợ nhúng Google Drive (/preview) xem trực tiếp không cần tải về
// - Hỗ trợ PDF.js (Zoom/Xoay/Chuyển trang) cho file PDF Base64 (Firestore) & Blob cục bộ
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
  let pdfJsPageGroupEl = null;
  let pdfJsZoomGroupEl = null;
  let openExternalBtnEl = null;

  let currentPdfDoc = null;
  let currentPdfRecord = null;
  let currentBlobUrl = null;
  let currentRemoteUrl = null;
  let currentExternalViewUrl = null;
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
    pdfJsPageGroupEl = document.getElementById('pdfJsPageGroup');
    pdfJsZoomGroupEl = document.getElementById('pdfJsZoomGroup');
    openExternalBtnEl = document.getElementById('pdfOpenExternalBtn');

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
    openExternalBtnEl?.addEventListener('click', openExternal);

    pageInputEl?.addEventListener('change', () => {
      const val = parseInt(pageInputEl.value, 10);
      if (!isNaN(val) && val >= 1 && val <= totalPages) {
        currentPage = val;
        scheduleRender();
      } else {
        pageInputEl.value = currentPage;
      }
    });

    document.addEventListener('keydown', (e) => {
      if (!modalEl || !modalEl.classList.contains('open')) return;
      if (e.key === 'Escape') {
        close();
      } else if (!usingFallback) {
        if (e.key === 'ArrowRight') nextPage();
        else if (e.key === 'ArrowLeft') prevPage();
        else if (e.key === '+' || e.key === '=') zoomIn();
        else if (e.key === '-') zoomOut();
      }
    });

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

  function dataUrlToBlob(dataUrl) {
    const parts = String(dataUrl).split(',');
    const bstr = atob(parts[1] || '');
    let n = bstr.length;
    const u8arr = new Uint8Array(n);
    while (n--) {
      u8arr[n] = bstr.charCodeAt(n);
    }
    return new Blob([u8arr], { type: 'application/pdf' });
  }

  async function open(pdfRecord) {
    if (!modalEl) init();
    const hasLink = !!(pdfRecord && (pdfRecord.previewUrl || pdfRecord.originalUrl));
    const hasBinary = !!(pdfRecord && (pdfRecord.blob || pdfRecord.dataUrl));

    if (!pdfRecord || (!hasLink && !hasBinary)) {
      alert('Không tìm thấy liên kết Google Drive hoặc nội dung file PDF.');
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

    const isDrive = pdfRecord.sourceType === 'gdrive' || (pdfRecord.previewUrl && pdfRecord.previewUrl.includes('drive.google.com'));
    const rawSize = pdfRecord.fileSize || (pdfRecord.blob ? pdfRecord.blob.size : 0);
    const sizeKb = rawSize > 0 ? Math.max(1, Math.round(rawSize / 1024)) : 0;
    const sizeText =
      sizeKb > 0 ? (sizeKb >= 1024 ? (sizeKb / 1024).toFixed(2) + ' MB' : sizeKb + ' KB') : null;

    titleEl.textContent = pdfRecord.title || pdfRecord.fileName || 'Xem bản vẽ PDF';
    metaEl.textContent = [
      pdfRecord.code ? 'Mã: ' + pdfRecord.code : null,
      catObj ? catObj.label : null,
      isDrive ? 'Google Drive (/preview)' : sizeText
    ]
      .filter(Boolean)
      .join(' · ');

    modalEl.classList.add('open');
    document.body.classList.add('modal-open');
    showLoading(true);

    // 1. ƯU TIÊN NHÚNG GOOGLE DRIVE /PREVIEW HOẶC URL BÊN NGOÀI TRỰC TIẾP TRONG APP
    if (hasLink && !hasBinary) {
      let embedUrl = pdfRecord.previewUrl || pdfRecord.originalUrl;
      if (window.DataService && window.DataService.parseDriveOrPdfUrl && !pdfRecord.previewUrl) {
        const parsed = window.DataService.parseDriveOrPdfUrl(pdfRecord.originalUrl);
        if (parsed.valid) embedUrl = parsed.previewUrl;
      }

      currentRemoteUrl = pdfRecord.downloadUrl || embedUrl;
      currentExternalViewUrl = pdfRecord.viewUrl || pdfRecord.originalUrl || embedUrl;
      openEmbeddedIframeViewer(embedUrl, isDrive);
      showLoading(false);
      return;
    }

    // 2. FILE PDF NHÚNG TRỰC TIẾP (BASE64 FIRESTORE HOẶC BLOB INDEXEDDB)
    const pdfBlob = pdfRecord.blob || dataUrlToBlob(pdfRecord.dataUrl);
    currentBlobUrl = URL.createObjectURL(pdfBlob);
    if (openExternalBtnEl) openExternalBtnEl.style.display = 'none';

    if (hasPdfJs()) {
      try {
        configurePdfJsWorker();
        const arrayBuffer = await pdfBlob.arrayBuffer();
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
        if (engineBadgeEl) {
          engineBadgeEl.textContent = 'PDF.js Viewer';
          engineBadgeEl.style.background = '#DC2626';
        }
        togglePdfJsControls(true);

        await fitWidth();
        showLoading(false);
        return;
      } catch (err) {
        console.warn('PDF.js fallback sang trình xem nội bộ:', err);
      }
    }

    openEmbeddedIframeViewer(currentBlobUrl + '#toolbar=1&navpanes=0&view=FitH', false);
    showLoading(false);
  }

  function openEmbeddedIframeViewer(embedUrl, isDrive) {
    usingFallback = true;
    canvasWrapEl.style.display = 'none';
    fallbackWrapEl.style.display = 'flex';
    togglePdfJsControls(false);

    if (engineBadgeEl) {
      engineBadgeEl.textContent = isDrive ? 'Google Drive' : 'Trình xem nội bộ';
      engineBadgeEl.style.background = isDrive ? '#059669' : '#2563EB';
    }
    if (openExternalBtnEl) {
      openExternalBtnEl.style.display = currentExternalViewUrl ? 'inline-flex' : 'none';
    }

    fallbackWrapEl.innerHTML = `
      <iframe
        class="pdf-fallback-frame"
        src="${embedUrl}"
        allow="autoplay"
        allowfullscreen
        title="Xem bản vẽ PDF trực tiếp"
      ></iframe>
    `;
  }

  function togglePdfJsControls(enabled) {
    if (pdfJsPageGroupEl) pdfJsPageGroupEl.style.display = enabled ? 'inline-flex' : 'none';
    if (pdfJsZoomGroupEl) pdfJsZoomGroupEl.style.display = enabled ? 'inline-flex' : 'none';
    const rotateBtn = document.getElementById('pdfRotateBtn');
    if (rotateBtn) rotateBtn.style.display = enabled ? 'inline-flex' : 'none';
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

      const dpr = Math.min(window.devicePixelRatio || 1, 2.5);
      const ctx = canvasEl.getContext('2d');
      canvasEl.width = Math.floor(viewport.width * dpr);
      canvasEl.height = Math.floor(viewport.height * dpr);
      canvasEl.style.width = Math.floor(viewport.width) + 'px';
      canvasEl.style.height = Math.floor(viewport.height) + 'px';

      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, viewport.width, viewport.height);

      await page.render({ canvasContext: ctx, viewport }).promise;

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

  function openExternal() {
    if (!currentExternalViewUrl) return;
    window.open(currentExternalViewUrl, '_blank', 'noopener,noreferrer');
  }

  function downloadCurrent() {
    const url = currentBlobUrl || currentRemoteUrl;
    if (!url || !currentPdfRecord) return;
    const a = document.createElement('a');
    a.href = url;
    if (!currentBlobUrl) a.target = '_blank';
    a.rel = 'noopener noreferrer';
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
    currentRemoteUrl = null;
    currentExternalViewUrl = null;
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
