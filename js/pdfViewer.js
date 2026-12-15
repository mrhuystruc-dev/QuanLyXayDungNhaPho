// ============================================================================
// TRÌNH XEM BẢN VẼ PDF TRỰC TIẾP TRONG ỨNG DỤNG
// - PDF.js: Zoom +/-, Vừa khung, 100%, Chuyển trang, Xoay trái/phải 90°, Bàn tay kéo pan (chuột & cảm ứng)
// - Google Drive (/preview): Lớp phủ Bàn tay kéo pan 360°, Zoom +/-, Xoay trái/phải 90° & "Mở tab mới"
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
  let handToolBtnEl = null;

  let currentPdfDoc = null;
  let currentPdfRecord = null;
  let currentBlobUrl = null;
  let currentRemoteUrl = null;
  let currentExternalViewUrl = null;
  let currentPage = 1;
  let totalPages = 1;
  let scale = 1.0;
  let iframeZoom = 1.0;
  let rotation = 0; // bội số của 90 (0, 90, 180, 270)
  let isRendering = false;
  let pendingRender = false;
  let usingFallback = false;

  // Trạng thái Bàn tay di chuyển (Pan) độc lập cho cả PDF.js Canvas & Google Drive Iframe
  let handToolActive = true;
  let panX = 0;
  let panY = 0;
  let isPanning = false;
  let dragStartX = 0;
  let dragStartY = 0;
  let pinchStartDist = 0;
  let pinchStartZoom = 1.0;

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
    handToolBtnEl = document.getElementById('pdfHandToolBtn');

    document.getElementById('pdfCloseBtn')?.addEventListener('click', close);
    document.getElementById('pdfPrevPageBtn')?.addEventListener('click', prevPage);
    document.getElementById('pdfNextPageBtn')?.addEventListener('click', nextPage);
    document.getElementById('pdfZoomInBtn')?.addEventListener('click', zoomIn);
    document.getElementById('pdfZoomOutBtn')?.addEventListener('click', zoomOut);
    document.getElementById('pdfFitWidthBtn')?.addEventListener('click', fitWidth);
    document.getElementById('pdfResetZoomBtn')?.addEventListener('click', resetZoom);
    document.getElementById('pdfRotateLeftBtn')?.addEventListener('click', () => rotateBy(-90));
    document.getElementById('pdfRotateRightBtn')?.addEventListener('click', () => rotateBy(90));
    document.getElementById('pdfFullscreenBtn')?.addEventListener('click', toggleFullscreen);
    document.getElementById('pdfDownloadBtn')?.addEventListener('click', downloadCurrent);
    openExternalBtnEl?.addEventListener('click', openExternal);
    handToolBtnEl?.addEventListener('click', toggleHandTool);

    pageInputEl?.addEventListener('change', () => {
      const val = parseInt(pageInputEl.value, 10);
      if (!isNaN(val) && val >= 1 && val <= totalPages) {
        currentPage = val;
        resetPan();
        scheduleRender();
      } else {
        pageInputEl.value = currentPage;
      }
    });

    // Gắn sự kiện kéo Bàn tay + Zoom chuột/chụm 2 ngón cho khung PDF.js Canvas
    bindSurfacePanAndZoom(canvasWrapEl, false);

    // Kết thúc kéo toàn cục (kể cả khi chuột ra khỏi khung)
    window.addEventListener('mousemove', handleGlobalMouseMove);
    window.addEventListener('mouseup', handleGlobalMouseUp);

    document.addEventListener('keydown', (e) => {
      if (!modalEl || !modalEl.classList.contains('open')) return;
      if (e.key === 'Escape') {
        close();
      } else if (e.key === '+' || e.key === '=') {
        zoomIn();
      } else if (e.key === '-') {
        zoomOut();
      } else if (e.key === '[') {
        rotateBy(-90);
      } else if (e.key === ']') {
        rotateBy(90);
      } else if (!usingFallback) {
        if (e.key === 'ArrowRight') nextPage();
        else if (e.key === 'ArrowLeft') prevPage();
      }
    });

    modalEl.addEventListener('click', (e) => {
      if (e.target === modalEl) close();
    });
  }

  // ==================== ÁP DỤNG TRANSFORM PAN / ZOOM / ROTATE ====================
  function applyCanvasTransform() {
    if (!canvasEl) return;
    canvasEl.style.transform = `translate(${Math.round(panX)}px, ${Math.round(panY)}px)`;
  }

  function applyIframeTransform() {
    const stage = document.getElementById('pdfIframeStage');
    if (stage) {
      // Quan trọng: translate đặt ngoài cùng (trái nhất) để kéo chuột luôn đúng hướng màn hình kể cả sau khi xoay 90°/180°/270°
      stage.style.transform = `translate(${Math.round(panX)}px, ${Math.round(panY)}px) scale(${iframeZoom}) rotate(${rotation}deg)`;
    }
    if (zoomLabelEl) {
      zoomLabelEl.textContent = `${Math.round(iframeZoom * 100)}%`;
    }
  }

  function resetPan() {
    panX = 0;
    panY = 0;
    if (usingFallback) {
      applyIframeTransform();
    } else {
      applyCanvasTransform();
    }
  }

  // ==================== SỰ KIỆN KÉO BÀN TAY (CHUỘT + CẢM ỨNG + PINCH) ====================
  function getTouchDist(t1, t2) {
    return Math.hypot(t2.clientX - t1.clientX, t2.clientY - t1.clientY);
  }

  function handleGlobalMouseMove(e) {
    if (!isPanning) return;
    e.preventDefault();
    panX = e.clientX - dragStartX;
    panY = e.clientY - dragStartY;
    if (usingFallback) applyIframeTransform();
    else applyCanvasTransform();
  }

  function handleGlobalMouseUp() {
    if (!isPanning) return;
    isPanning = false;
    canvasWrapEl?.classList.remove('is-panning');
    document.getElementById('pdfIframeScroller')?.classList.remove('is-panning');
  }

  function bindSurfacePanAndZoom(surfaceEl, isIframeSurface) {
    if (!surfaceEl) return;

    surfaceEl.addEventListener('mousedown', (e) => {
      if (e.button !== 0 || !handToolActive) return;
      e.preventDefault();
      isPanning = true;
      dragStartX = e.clientX - panX;
      dragStartY = e.clientY - panY;
      if (isIframeSurface) {
        document.getElementById('pdfIframeScroller')?.classList.add('is-panning');
      } else {
        canvasWrapEl?.classList.add('is-panning');
      }
    });

    // Lăn chuột để phóng to / thu nhỏ mượt khi bật chế độ Bàn tay (hoặc giữ Ctrl)
    surfaceEl.addEventListener(
      'wheel',
      (e) => {
        if (!handToolActive && !(e.ctrlKey || e.metaKey)) return;
        e.preventDefault();
        if (e.deltaY < 0) zoomIn();
        else zoomOut();
      },
      { passive: false }
    );

    // Cảm ứng điện thoại: 1 ngón kéo di chuyển, 2 ngón chụm phóng to/thu nhỏ
    surfaceEl.addEventListener(
      'touchstart',
      (e) => {
        if (!handToolActive) return;
        if (e.touches.length === 1) {
          isPanning = true;
          dragStartX = e.touches[0].clientX - panX;
          dragStartY = e.touches[0].clientY - panY;
        } else if (e.touches.length === 2) {
          isPanning = false;
          pinchStartDist = getTouchDist(e.touches[0], e.touches[1]);
          pinchStartZoom = isIframeSurface ? iframeZoom : scale;
        }
      },
      { passive: true }
    );

    surfaceEl.addEventListener(
      'touchmove',
      (e) => {
        if (!handToolActive) return;
        if (e.touches.length === 1 && isPanning) {
          e.preventDefault();
          panX = e.touches[0].clientX - dragStartX;
          panY = e.touches[0].clientY - dragStartY;
          if (isIframeSurface) applyIframeTransform();
          else applyCanvasTransform();
        } else if (e.touches.length === 2 && pinchStartDist > 0) {
          e.preventDefault();
          const dist = getTouchDist(e.touches[0], e.touches[1]);
          const ratio = dist / pinchStartDist;
          if (isIframeSurface) {
            iframeZoom = Math.min(3.5, Math.max(0.5, +(pinchStartZoom * ratio).toFixed(2)));
            applyIframeTransform();
          } else {
            scale = Math.min(4.0, Math.max(0.35, +(pinchStartZoom * ratio).toFixed(2)));
            scheduleRender();
          }
        }
      },
      { passive: false }
    );

    surfaceEl.addEventListener('touchend', () => {
      isPanning = false;
      pinchStartDist = 0;
      canvasWrapEl?.classList.remove('is-panning');
      document.getElementById('pdfIframeScroller')?.classList.remove('is-panning');
    });
  }

  function updateHandToolUI() {
    if (handToolBtnEl) {
      handToolBtnEl.classList.toggle('active', handToolActive);
      handToolBtnEl.textContent = handToolActive ? '✋ Bàn tay' : '👆 Con trỏ';
      handToolBtnEl.title = handToolActive
        ? 'Chế độ Bàn tay đang BẬT (nhấn giữ chuột/vuốt để kéo bản vẽ). Bấm để chuyển sang Con trỏ.'
        : 'Đang ở chế độ Con trỏ thường. Bấm để bật chế độ Bàn tay kéo di chuyển.';
    }

    if (canvasWrapEl) {
      canvasWrapEl.classList.toggle('hand-tool-on', handToolActive);
    }

    const panOverlay = fallbackWrapEl?.querySelector('.pdf-iframe-pan-overlay');
    const iframeStage = document.getElementById('pdfIframeStage');
    const statusChip = document.getElementById('pdfPanStatusChip');

    if (panOverlay) {
      panOverlay.classList.toggle('active', handToolActive);
    }
    if (iframeStage) {
      iframeStage.classList.toggle('hand-blocked', handToolActive);
    }
    if (statusChip) {
      statusChip.textContent = handToolActive
        ? '✋ Chế độ Bàn tay đang BẬT: nhấn giữ kéo di chuyển · lăn chuột phóng to · bấm nút "✋ Bàn tay" để tương tác bên trong Google Drive'
        : '👆 Chế độ Con trỏ: đang tương tác trực tiếp với khung Google Drive · bấm "👆 Con trỏ" để bật lại Bàn tay di chuyển';
    }
  }

  function toggleHandTool() {
    handToolActive = !handToolActive;
    updateHandToolUI();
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
    iframeZoom = 1.0;
    rotation = 0;
    panX = 0;
    panY = 0;
    usingFallback = false;
    handToolActive = true;

    const catObj = (window.APP_CONSTANTS?.PDF_CATEGORIES || []).find(
      (c) => c.key === pdfRecord.category
    );

    const isDrive =
      pdfRecord.sourceType === 'gdrive' ||
      (pdfRecord.previewUrl && pdfRecord.previewUrl.includes('drive.google.com'));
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
    updateHandToolUI();

    // 1. NHÚNG GOOGLE DRIVE /PREVIEW HOẶC URL BÊN NGOÀI TRỰC TIẾP TRONG APP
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
    currentExternalViewUrl = currentBlobUrl;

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
        if (openExternalBtnEl) openExternalBtnEl.style.display = 'inline-flex';

        await fitWidth();
        updateHandToolUI();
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
    iframeZoom = 1.0;
    rotation = 0;
    panX = 0;
    panY = 0;
    canvasWrapEl.style.display = 'none';
    fallbackWrapEl.style.display = 'block';
    togglePdfJsControls(false);

    if (engineBadgeEl) {
      engineBadgeEl.textContent = isDrive ? 'Google Drive' : 'Trình xem nội bộ';
      engineBadgeEl.style.background = isDrive ? '#059669' : '#2563EB';
    }
    if (openExternalBtnEl) {
      openExternalBtnEl.style.display = 'inline-flex';
    }
    if (zoomLabelEl) zoomLabelEl.textContent = '100%';

    fallbackWrapEl.innerHTML = `
      <div class="pdf-iframe-scroller" id="pdfIframeScroller">
        <div class="pdf-iframe-stage hand-blocked" id="pdfIframeStage">
          <iframe
            class="pdf-fallback-frame"
            src="${embedUrl}"
            allow="autoplay"
            allowfullscreen
            title="Xem bản vẽ PDF trực tiếp"
          ></iframe>
        </div>
        <div class="pdf-iframe-pan-overlay active" id="pdfIframePanOverlay"></div>
        <div class="pdf-pan-status-chip" id="pdfPanStatusChip"></div>
      </div>
    `;

    const panOverlay = document.getElementById('pdfIframePanOverlay');
    bindSurfacePanAndZoom(panOverlay, true);
    applyIframeTransform();
    updateHandToolUI();
  }

  function togglePdfJsControls(isPdfJs) {
    if (pdfJsPageGroupEl) pdfJsPageGroupEl.style.display = isPdfJs ? 'inline-flex' : 'none';
    // Cụm Zoom +/-, Vừa khung, 100%, Bàn tay & Xoay trái/phải luôn hiển thị cho CẢ PDF.js lẫn Google Drive!
    if (pdfJsZoomGroupEl) pdfJsZoomGroupEl.style.display = 'inline-flex';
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
      applyCanvasTransform();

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
    panX = 0;
    panY = 0;
    if (usingFallback) {
      iframeZoom = 1.0;
      applyIframeTransform();
      return;
    }
    if (!currentPdfDoc) return;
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
    if (usingFallback) {
      iframeZoom = Math.min(3.5, +(iframeZoom + 0.25).toFixed(2));
      applyIframeTransform();
      return;
    }
    if (!currentPdfDoc) return;
    scale = Math.min(4.0, +(scale + 0.25).toFixed(2));
    scheduleRender();
  }

  function zoomOut() {
    if (usingFallback) {
      iframeZoom = Math.max(0.5, +(iframeZoom - 0.25).toFixed(2));
      applyIframeTransform();
      return;
    }
    if (!currentPdfDoc) return;
    scale = Math.max(0.35, +(scale - 0.25).toFixed(2));
    scheduleRender();
  }

  function resetZoom() {
    panX = 0;
    panY = 0;
    rotation = 0;
    if (usingFallback) {
      iframeZoom = 1.0;
      applyIframeTransform();
      return;
    }
    if (!currentPdfDoc) return;
    scale = 1.0;
    scheduleRender();
  }

  function rotateBy(deltaDeg) {
    rotation = (rotation + deltaDeg + 360) % 360;
    panX = 0;
    panY = 0;
    if (usingFallback) {
      applyIframeTransform();
      return;
    }
    if (!currentPdfDoc) return;
    scheduleRender();
  }

  function prevPage() {
    if (usingFallback || !currentPdfDoc || currentPage <= 1) return;
    currentPage--;
    resetPan();
    scheduleRender();
  }

  function nextPage() {
    if (usingFallback || !currentPdfDoc || currentPage >= totalPages) return;
    currentPage++;
    resetPan();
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
    const targetUrl = currentExternalViewUrl || currentBlobUrl || currentRemoteUrl;
    if (!targetUrl) return;
    window.open(targetUrl, '_blank', 'noopener,noreferrer');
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
    isPanning = false;
    panX = 0;
    panY = 0;
    rotation = 0;
    if (canvasEl) canvasEl.style.transform = '';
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
