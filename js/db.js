// ============================================================================
// LỚP LƯU TRỮ INDEXEDDB - HỖ TRỢ DỮ LIỆU LỚN (SỐ LIỆU + ẢNH NGHIỆM THU + PDF)
// ============================================================================

window.ConstructionDB = (function () {
  const DB_NAME = 'QuanLyXayDungNhaPhoDB';
  const DB_VERSION = 1;
  let dbInstance = null;

  function open() {
    if (dbInstance) return Promise.resolve(dbInstance);

    return new Promise((resolve, reject) => {
      if (!window.indexedDB) {
        reject(new Error('Trình duyệt không hỗ trợ IndexedDB.'));
        return;
      }

      const request = indexedDB.open(DB_NAME, DB_VERSION);

      request.onupgradeneeded = (event) => {
        const db = event.target.result;

        if (!db.objectStoreNames.contains('meta')) {
          db.createObjectStore('meta', { keyPath: 'id' });
        }
        if (!db.objectStoreNames.contains('stages')) {
          db.createObjectStore('stages', { keyPath: 'id' });
        }
        if (!db.objectStoreNames.contains('items')) {
          const itemStore = db.createObjectStore('items', { keyPath: 'id' });
          itemStore.createIndex('stageId', 'stageId', { unique: false });
        }
        if (!db.objectStoreNames.contains('photos')) {
          const photoStore = db.createObjectStore('photos', { keyPath: 'id' });
          photoStore.createIndex('itemId', 'itemId', { unique: false });
        }
        if (!db.objectStoreNames.contains('pdfs')) {
          const pdfStore = db.createObjectStore('pdfs', { keyPath: 'id' });
          pdfStore.createIndex('category', 'category', { unique: false });
        }
      };

      request.onsuccess = (event) => {
        dbInstance = event.target.result;
        dbInstance.onversionchange = () => {
          dbInstance.close();
          dbInstance = null;
        };
        resolve(dbInstance);
      };

      request.onerror = (event) => {
        reject(event.target.error || new Error('Không thể mở cơ sở dữ liệu IndexedDB.'));
      };
    });
  }

  function runTx(storeNames, mode, callback) {
    return open().then((db) => {
      return new Promise((resolve, reject) => {
        const tx = db.transaction(storeNames, mode);
        let result;
        try {
          result = callback(tx);
        } catch (err) {
          tx.abort();
          reject(err);
          return;
        }

        tx.oncomplete = () => resolve(result);
        tx.onerror = (e) => reject(e.target.error || new Error('Lỗi giao dịch IndexedDB.'));
        tx.onabort = (e) => reject(e.target.error || new Error('Giao dịch IndexedDB bị hủy.'));
      });
    });
  }

  function getAll(storeName) {
    return open().then((db) => {
      return new Promise((resolve, reject) => {
        const tx = db.transaction(storeName, 'readonly');
        const req = tx.objectStore(storeName).getAll();
        req.onsuccess = () => resolve(req.result || []);
        req.onerror = (e) => reject(e.target.error);
      });
    });
  }

  function getById(storeName, id) {
    return open().then((db) => {
      return new Promise((resolve, reject) => {
        const tx = db.transaction(storeName, 'readonly');
        const req = tx.objectStore(storeName).get(id);
        req.onsuccess = () => resolve(req.result || null);
        req.onerror = (e) => reject(e.target.error);
      });
    });
  }

  function put(storeName, value) {
    return runTx(storeName, 'readwrite', (tx) => {
      tx.objectStore(storeName).put(value);
      return value;
    });
  }

  function remove(storeName, id) {
    return runTx(storeName, 'readwrite', (tx) => {
      tx.objectStore(storeName).delete(id);
    });
  }

  function clearAllStores() {
    return runTx(['meta', 'stages', 'items', 'photos', 'pdfs'], 'readwrite', (tx) => {
      ['meta', 'stages', 'items', 'photos', 'pdfs'].forEach((name) => {
        tx.objectStore(name).clear();
      });
    });
  }

  // Khởi tạo dữ liệu mẫu lần đầu nếu DB còn trống
  async function seedIfEmpty() {
    const stages = await getAll('stages');
    if (stages.length > 0) {
      return false;
    }

    const samplePdfBlob = window.createSampleBlueprintPdfBlob();
    const samplePdfId = 'pdf_sample_kt01';
    const samplePdfRecord = {
      id: samplePdfId,
      title: 'Mặt bằng tầng trệt & Mặt cắt kết cấu mẫu (5m × 20m)',
      code: 'KT-01 / KC-02',
      category: 'kien_truc',
      stageIds: ['stage_2', 'stage_3'],
      notes: 'Bản vẽ PDF mẫu tạo sẵn giúp bạn thử ngay trình xem PDF tích hợp (Phóng to, Thu nhỏ, Xoay trang, Chuyển trang).',
      fileName: 'BanVe_Mau_NhaPho_5x20m.pdf',
      fileSize: samplePdfBlob.size,
      blob: samplePdfBlob,
      uploadedAt: new Date().toISOString()
    };

    const seededStages = window.DEFAULT_STAGES.map((st) => {
      const clone = JSON.parse(JSON.stringify(st));
      if (clone.id === 'stage_2' || clone.id === 'stage_3') {
        clone.linkedPdfIds = [samplePdfId];
      }
      return clone;
    });

    const seededItems = window.DEFAULT_ITEMS.map((it) => {
      const clone = JSON.parse(JSON.stringify(it));
      if (clone.id === 'item_2_1' || clone.id === 'item_3_3') {
        clone.linkedPdfIds = [samplePdfId];
      }
      return clone;
    });

    const project = JSON.parse(JSON.stringify(window.DEFAULT_PROJECT));

    await runTx(['meta', 'stages', 'items', 'pdfs'], 'readwrite', (tx) => {
      tx.objectStore('meta').put(project);
      seededStages.forEach((s) => tx.objectStore('stages').put(s));
      seededItems.forEach((i) => tx.objectStore('items').put(i));
      tx.objectStore('pdfs').put(samplePdfRecord);
    });

    return true;
  }

  async function resetToDefault() {
    await clearAllStores();
    await seedIfEmpty();
  }

  // Đọc toàn bộ trạng thái ứng dụng (trừ blob nặng của PDF để tăng tốc hiển thị danh sách,
  // riêng ảnh nghiệm thu tạo objectURL khi cần)
  async function loadAllData() {
    await seedIfEmpty();
    const [metaList, stages, items, photos, pdfs] = await Promise.all([
      getAll('meta'),
      getAll('stages'),
      getAll('items'),
      getAll('photos'),
      getAll('pdfs')
    ]);

    const project =
      metaList.find((m) => m.id === 'main_project') ||
      JSON.parse(JSON.stringify(window.DEFAULT_PROJECT));

    stages.sort((a, b) => a.order - b.order);
    items.sort((a, b) => (a.order || 0) - (b.order || 0));

    return { project, stages, items, photos, pdfs };
  }

  // Tính dung lượng ước tính lưu trữ trong IndexedDB
  async function getStorageStats() {
    const [items, photos, pdfs] = await Promise.all([
      getAll('items'),
      getAll('photos'),
      getAll('pdfs')
    ]);

    let photoBytes = 0;
    photos.forEach((p) => {
      photoBytes += p.size || (p.blob ? p.blob.size : 0);
    });

    let pdfBytes = 0;
    pdfs.forEach((d) => {
      pdfBytes += d.fileSize || (d.blob ? d.blob.size : 0);
    });

    let quotaInfo = null;
    if (navigator.storage && navigator.storage.estimate) {
      try {
        quotaInfo = await navigator.storage.estimate();
      } catch (_) {
        quotaInfo = null;
      }
    }

    return {
      itemCount: items.length,
      photoCount: photos.length,
      pdfCount: pdfs.length,
      photoBytes,
      pdfBytes,
      totalMediaBytes: photoBytes + pdfBytes,
      quotaInfo
    };
  }

  // Chuyển đổi Blob <-> Base64 cho Sao lưu / Khôi phục
  function blobToDataUrl(blob) {
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onloadend = () => resolve(reader.result);
      reader.onerror = reject;
      reader.readAsDataURL(blob);
    });
  }

  function dataUrlToBlob(dataUrl, fallbackType) {
    const parts = dataUrl.split(',');
    const mimeMatch = parts[0].match(/:(.*?);/);
    const mime = mimeMatch ? mimeMatch[1] : fallbackType || 'application/octet-stream';
    const bstr = atob(parts[1]);
    let n = bstr.length;
    const u8arr = new Uint8Array(n);
    while (n--) {
      u8arr[n] = bstr.charCodeAt(n);
    }
    return new Blob([u8arr], { type: mime });
  }

  // Xuất toàn bộ dữ liệu (số liệu + ảnh nghiệm thu + PDF) ra Object JSON chuẩn
  async function exportBackup(onProgress) {
    const { project, stages, items, photos, pdfs } = await loadAllData();
    const totalBinary = photos.length + pdfs.length;
    let processed = 0;

    const exportedPhotos = [];
    for (const ph of photos) {
      let dataUrl = ph.dataUrl || null;
      if (!dataUrl && ph.blob) {
        dataUrl = await blobToDataUrl(ph.blob);
      }
      exportedPhotos.push({
        id: ph.id,
        itemId: ph.itemId,
        capturedDate: ph.capturedDate,
        caption: ph.caption,
        fileName: ph.fileName,
        size: ph.size || (ph.blob ? ph.blob.size : 0),
        mimeType: ph.mimeType || (ph.blob ? ph.blob.type : 'image/jpeg'),
        createdAt: ph.createdAt,
        dataUrl
      });
      processed++;
      if (onProgress && totalBinary > 0) onProgress(Math.round((processed / totalBinary) * 100));
    }

    const exportedPdfs = [];
    for (const pdf of pdfs) {
      let dataUrl = null;
      if (pdf.blob) {
        dataUrl = await blobToDataUrl(pdf.blob);
      }
      exportedPdfs.push({
        id: pdf.id,
        title: pdf.title,
        code: pdf.code,
        category: pdf.category,
        stageIds: pdf.stageIds || [],
        notes: pdf.notes || '',
        fileName: pdf.fileName,
        fileSize: pdf.fileSize || (pdf.blob ? pdf.blob.size : 0),
        uploadedAt: pdf.uploadedAt,
        dataUrl
      });
      processed++;
      if (onProgress && totalBinary > 0) onProgress(Math.round((processed / totalBinary) * 100));
    }

    return {
      appName: 'QuanLyXayDungNhaPho',
      schemaVersion: 1,
      exportedAt: new Date().toISOString(),
      project,
      stages,
      items,
      photos: exportedPhotos,
      pdfs: exportedPdfs
    };
  }

  // Khôi phục dữ liệu từ file JSON sao lưu
  async function importBackup(backupData, onProgress) {
    if (
      !backupData ||
      backupData.appName !== 'QuanLyXayDungNhaPho' ||
      !Array.isArray(backupData.stages) ||
      !Array.isArray(backupData.items)
    ) {
      throw new Error('File sao lưu không hợp lệ hoặc không đúng định dạng ứng dụng.');
    }

    const photosIn = Array.isArray(backupData.photos) ? backupData.photos : [];
    const pdfsIn = Array.isArray(backupData.pdfs) ? backupData.pdfs : [];
    const totalBinary = photosIn.length + pdfsIn.length;
    let processed = 0;

    const restoredPhotos = [];
    for (const ph of photosIn) {
      let blob = null;
      if (ph.dataUrl) {
        blob = dataUrlToBlob(ph.dataUrl, ph.mimeType || 'image/jpeg');
      }
      restoredPhotos.push({
        id: ph.id,
        itemId: ph.itemId,
        capturedDate: ph.capturedDate || '',
        caption: ph.caption || '',
        fileName: ph.fileName || 'anh_nghiem_thu.jpg',
        size: blob ? blob.size : ph.size || 0,
        mimeType: ph.mimeType || (blob ? blob.type : 'image/jpeg'),
        createdAt: ph.createdAt || new Date().toISOString(),
        blob
      });
      processed++;
      if (onProgress && totalBinary > 0) onProgress(Math.round((processed / totalBinary) * 100));
    }

    const restoredPdfs = [];
    for (const pdf of pdfsIn) {
      let blob = null;
      if (pdf.dataUrl) {
        blob = dataUrlToBlob(pdf.dataUrl, 'application/pdf');
      }
      restoredPdfs.push({
        id: pdf.id,
        title: pdf.title || 'Bản vẽ PDF',
        code: pdf.code || '',
        category: pdf.category || 'kien_truc',
        stageIds: Array.isArray(pdf.stageIds) ? pdf.stageIds : [],
        notes: pdf.notes || '',
        fileName: pdf.fileName || 'ban_ve.pdf',
        fileSize: blob ? blob.size : pdf.fileSize || 0,
        uploadedAt: pdf.uploadedAt || new Date().toISOString(),
        blob
      });
      processed++;
      if (onProgress && totalBinary > 0) onProgress(Math.round((processed / totalBinary) * 100));
    }

    await clearAllStores();

    const project = backupData.project || JSON.parse(JSON.stringify(window.DEFAULT_PROJECT));
    project.id = 'main_project';

    await runTx(['meta', 'stages', 'items', 'photos', 'pdfs'], 'readwrite', (tx) => {
      tx.objectStore('meta').put(project);
      backupData.stages.forEach((s) => tx.objectStore('stages').put(s));
      backupData.items.forEach((i) => tx.objectStore('items').put(i));
      restoredPhotos.forEach((p) => tx.objectStore('photos').put(p));
      restoredPdfs.forEach((d) => tx.objectStore('pdfs').put(d));
    });

    return true;
  }

  return {
    open,
    getAll,
    getById,
    put,
    remove,
    loadAllData,
    resetToDefault,
    getStorageStats,
    exportBackup,
    importBackup
  };
})();
