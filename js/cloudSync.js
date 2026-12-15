// ============================================================================
// DỊCH VỤ ĐỒNG BỘ ĐÁM MÂY THỜI GIAN THỰC — GOOGLE FIREBASE FIRESTORE (GÓI SPARK MIỄN PHÍ)
// - Lưu số liệu chi phí, ghi chú, ảnh nghiệm thu (nén Base64 <150KB) và link PDF Google Drive
//   trực tiếp vào Firestore Database (KHÔNG cần Firebase Storage).
// - Tự động đồng bộ thời gian thực (onSnapshot) giữa Người A & Người B trên nhiều thiết bị.
// ============================================================================

window.DataService = (function () {
  let mode = 'local'; // 'firebase' | 'local'
  let firebaseApp = null;
  let firestore = null;

  let currentSession = null; // { projectCode, projectLabel, userName, loggedInAt }
  let unsubscribers = [];
  let broadcastChannel = null;
  let activeCallbacks = null;

  let liveSnapshot = {
    project: null,
    stages: [],
    items: [],
    photos: [],
    pdfs: []
  };
  let initialReadyFlags = {
    project: false,
    stages: false,
    items: false,
    photos: false,
    pdfs: false
  };
  let isInitialLoaded = false;

  const SESSION_STORAGE_KEY = 'nhapho_auth_session_v1';
  const MAX_FIRESTORE_EMBEDDED_PDF_BYTES = 600 * 1024; // 600 KB -> ~800 KB Base64 (< 1 MiB giới hạn Firestore)

  // ==================== CHUYỂN ĐỔI LINK GOOGLE DRIVE -> /PREVIEW ====================
  function parseDriveOrPdfUrl(rawUrl) {
    const trimmed = String(rawUrl || '').trim();
    if (!trimmed) {
      return { valid: false, message: 'Vui lòng nhập đường link chia sẻ.' };
    }

    // Kiểm tra link Google Drive ở mọi định dạng phổ biến:
    // - https://drive.google.com/file/d/FILE_ID/view?usp=sharing
    // - https://drive.google.com/file/d/FILE_ID/preview
    // - https://drive.google.com/open?id=FILE_ID
    // - https://drive.google.com/uc?id=FILE_ID&export=download
    const isDriveDomain = /(?:^https?:\/\/)?(?:drive|docs)\.google\.com/i.test(trimmed);
    if (isDriveDomain) {
      let fileId = null;
      const mFile = trimmed.match(/\/file\/d\/([a-zA-Z0-9_-]{10,})/);
      const mGenericD = trimmed.match(/\/d\/([a-zA-Z0-9_-]{10,})/);
      const mQueryId = trimmed.match(/[?&]id=([a-zA-Z0-9_-]{10,})/);

      if (mFile) fileId = mFile[1];
      else if (mGenericD) fileId = mGenericD[1];
      else if (mQueryId) fileId = mQueryId[1];

      if (!fileId) {
        return {
          valid: false,
          message:
            'Không tìm thấy mã tệp (File ID) trong link Google Drive. Hãy dùng link chia sẻ của từng file PDF (VD: https://drive.google.com/file/d/.../view).'
        };
      }

      return {
        valid: true,
        sourceType: 'gdrive',
        driveFileId: fileId,
        originalUrl: trimmed,
        previewUrl: `https://drive.google.com/file/d/${fileId}/preview`,
        downloadUrl: `https://drive.google.com/uc?export=download&id=${fileId}`,
        viewUrl: `https://drive.google.com/file/d/${fileId}/view`
      };
    }

    // Hỗ trợ link URL PDF trực tiếp (https://...)
    if (/^https?:\/\/.+/i.test(trimmed)) {
      return {
        valid: true,
        sourceType: 'url',
        driveFileId: '',
        originalUrl: trimmed,
        previewUrl: trimmed,
        downloadUrl: trimmed,
        viewUrl: trimmed
      };
    }

    return {
      valid: false,
      message: 'Đường dẫn không hợp lệ. Vui lòng dán đầy đủ link bắt đầu bằng https://...'
    };
  }

  // ==================== KIỂM TRA CẤU HÌNH FIREBASE ====================
  function isFirebaseConfigured() {
    const cfg = window.APP_CONFIG;
    if (!cfg || !cfg.enableFirebase || !cfg.firebaseConfig) return false;
    const fc = cfg.firebaseConfig;
    const required = ['apiKey', 'projectId'];
    for (const k of required) {
      const val = String(fc[k] || '').trim();
      if (!val || val.startsWith('YOUR_') || val.includes('DAN_API_KEY')) {
        return false;
      }
    }
    return typeof window.firebase !== 'undefined' && typeof window.firebase.firestore === 'function';
  }

  function initEngine() {
    if (isFirebaseConfigured()) {
      try {
        if (!window.firebase.apps || window.firebase.apps.length === 0) {
          firebaseApp = window.firebase.initializeApp(window.APP_CONFIG.firebaseConfig);
        } else {
          firebaseApp = window.firebase.app();
        }
        firestore = window.firebase.firestore();
        try {
          firestore.enablePersistence({ synchronizeTabs: true }).catch(() => {});
        } catch (_) {}

        mode = 'firebase';
        return mode;
      } catch (err) {
        console.error('Không thể khởi tạo Firebase Firestore, chuyển sang chế độ cục bộ:', err);
        mode = 'local';
        return mode;
      }
    }
    mode = 'local';
    return mode;
  }

  function getMode() {
    return mode;
  }

  function getSession() {
    return currentSession;
  }

  function getProjectRef(projectCode) {
    return firestore.collection('projects').doc(projectCode);
  }

  // ==================== XÁC THỰC MÃ DỰ ÁN & MẬT KHẨU ====================
  function normalizeProjectCode(code) {
    return String(code || '').trim().toUpperCase();
  }

  function authenticate(projectCode, password, userName, remember = true) {
    const normalized = normalizeProjectCode(projectCode);
    const pwd = String(password || '').trim();
    const list = (window.APP_CONFIG && window.APP_CONFIG.accessList) || [];

    const matched = list.find(
      (entry) => normalizeProjectCode(entry.projectCode) === normalized && String(entry.password) === pwd
    );

    if (!matched) {
      return {
        ok: false,
        message: 'Sai Mã dự án hoặc Mật khẩu truy cập. Vui lòng kiểm tra lại.'
      };
    }

    currentSession = {
      projectCode: normalizeProjectCode(matched.projectCode),
      projectLabel: matched.label || matched.projectCode,
      userName: String(userName || '').trim() || 'Thành viên công trình',
      loggedInAt: new Date().toISOString()
    };

    try {
      const payload = JSON.stringify(currentSession);
      if (remember) {
        localStorage.setItem(SESSION_STORAGE_KEY, payload);
        sessionStorage.removeItem(SESSION_STORAGE_KEY);
      } else {
        sessionStorage.setItem(SESSION_STORAGE_KEY, payload);
        localStorage.removeItem(SESSION_STORAGE_KEY);
      }
    } catch (_) {}

    return { ok: true, session: currentSession };
  }

  function restoreSavedSession() {
    try {
      const raw =
        sessionStorage.getItem(SESSION_STORAGE_KEY) || localStorage.getItem(SESSION_STORAGE_KEY);
      if (!raw) return null;
      const parsed = JSON.parse(raw);
      const list = (window.APP_CONFIG && window.APP_CONFIG.accessList) || [];
      const stillValid = list.some(
        (entry) => normalizeProjectCode(entry.projectCode) === normalizeProjectCode(parsed.projectCode)
      );
      if (!stillValid) {
        clearSavedSession();
        return null;
      }
      currentSession = parsed;
      return currentSession;
    } catch (_) {
      return null;
    }
  }

  function clearSavedSession() {
    currentSession = null;
    try {
      localStorage.removeItem(SESSION_STORAGE_KEY);
      sessionStorage.removeItem(SESSION_STORAGE_KEY);
    } catch (_) {}
  }

  function disconnect() {
    unsubscribers.forEach((unsub) => {
      try {
        unsub();
      } catch (_) {}
    });
    unsubscribers = [];

    if (broadcastChannel) {
      try {
        broadcastChannel.close();
      } catch (_) {}
      broadcastChannel = null;
    }

    activeCallbacks = null;
    isInitialLoaded = false;
    initialReadyFlags = { project: false, stages: false, items: false, photos: false, pdfs: false };
    liveSnapshot = { project: null, stages: [], items: [], photos: [], pdfs: [] };
  }

  function logout() {
    disconnect();
    clearSavedSession();
  }

  // ==================== CHUYỂN ĐỔI BLOB <-> BASE64 ====================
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

  // ==================== KHỞI TẠO DỮ LIỆU MẪU TRÊN FIRESTORE ====================
  async function seedFirestoreIfEmpty(projectCode) {
    const projRef = getProjectRef(projectCode);
    const stagesSnap = await projRef.collection('stages').limit(1).get();
    if (!stagesSnap.empty) return false;

    const batch = firestore.batch();
    const actor = currentSession?.userName || 'Hệ thống';
    const now = new Date().toISOString();

    const samplePdfBlob = window.createSampleBlueprintPdfBlob();
    const samplePdfDataUrl = await blobToDataUrl(samplePdfBlob);
    const samplePdfId = 'pdf_sample_kt01';

    const defaultProj = JSON.parse(JSON.stringify(window.DEFAULT_PROJECT));
    defaultProj.id = 'main_project';
    defaultProj.projectCode = projectCode;
    defaultProj.updatedAt = now;
    defaultProj.updatedBy = actor;
    batch.set(projRef, defaultProj);

    window.DEFAULT_STAGES.forEach((st) => {
      const clone = JSON.parse(JSON.stringify(st));
      clone.linkedPdfIds = clone.id === 'stage_2' || clone.id === 'stage_3' ? [samplePdfId] : [];
      clone.updatedAt = now;
      clone.updatedBy = actor;
      batch.set(projRef.collection('stages').doc(clone.id), clone);
    });

    window.DEFAULT_ITEMS.forEach((it) => {
      const clone = JSON.parse(JSON.stringify(it));
      clone.linkedPdfIds = clone.id === 'item_2_1' || clone.id === 'item_3_3' ? [samplePdfId] : [];
      clone.updatedAt = now;
      clone.updatedBy = actor;
      batch.set(projRef.collection('items').doc(clone.id), clone);
    });

    batch.set(projRef.collection('pdfs').doc(samplePdfId), {
      id: samplePdfId,
      title: 'Mặt bằng tầng trệt & Mặt cắt kết cấu mẫu (5m × 20m)',
      code: 'KT-01 / KC-02',
      category: 'kien_truc',
      stageIds: ['stage_2', 'stage_3'],
      notes: 'Bản vẽ PDF mẫu siêu nhẹ tạo sẵn để thử ngay trình xem PDF tích hợp. Với bản vẽ công trình thực tế, hãy dán link Google Drive để xem trực tiếp không tốn dung lượng!',
      sourceType: 'embedded',
      fileName: 'BanVe_Mau_NhaPho_5x20m.pdf',
      fileSize: samplePdfBlob.size,
      dataUrl: samplePdfDataUrl,
      uploadedAt: now,
      uploadedBy: actor,
      updatedBy: actor
    });

    await batch.commit();
    return true;
  }

  // ==================== KẾT NỐI & ĐỒNG BỘ THỜI GIAN THỰC ====================
  async function connectProject(projectCode, callbacks) {
    disconnect();
    activeCallbacks = callbacks || {};

    if (mode === 'firebase') {
      try {
        if (activeCallbacks.onSyncStatus) {
          activeCallbacks.onSyncStatus('connecting', 'Đang kết nối Firestore...');
        }

        await seedFirestoreIfEmpty(projectCode);
        const projRef = getProjectRef(projectCode);

        const emitIfReady = (changedCollection, changeActor, fromLocal) => {
          const allReady =
            initialReadyFlags.project &&
            initialReadyFlags.stages &&
            initialReadyFlags.items &&
            initialReadyFlags.photos &&
            initialReadyFlags.pdfs;

          if (!allReady) return;

          const wasFirstLoad = !isInitialLoaded;
          isInitialLoaded = true;

          if (activeCallbacks.onSyncStatus) {
            activeCallbacks.onSyncStatus('connected', 'Firestore Real-time');
          }
          if (activeCallbacks.onDataUpdate) {
            activeCallbacks.onDataUpdate({
              project: liveSnapshot.project || JSON.parse(JSON.stringify(window.DEFAULT_PROJECT)),
              stages: [...liveSnapshot.stages].sort((a, b) => (a.order || 0) - (b.order || 0)),
              items: [...liveSnapshot.items].sort((a, b) => (a.order || 0) - (b.order || 0)),
              photos: [...liveSnapshot.photos],
              pdfs: [...liveSnapshot.pdfs],
              isInitial: wasFirstLoad,
              changedCollection,
              changeActor,
              fromLocal
            });
          }
        };

        const handleErr = (err) => {
          console.error('Lỗi listener Firestore:', err);
          if (activeCallbacks.onSyncStatus) {
            activeCallbacks.onSyncStatus('error', 'Lỗi Firestore: ' + (err.code || err.message));
          }
          if (activeCallbacks.onError) activeCallbacks.onError(err);
        };

        unsubscribers.push(
          projRef.onSnapshot((doc) => {
            liveSnapshot.project = doc.exists
              ? { id: 'main_project', ...doc.data() }
              : JSON.parse(JSON.stringify(window.DEFAULT_PROJECT));
            initialReadyFlags.project = true;
            emitIfReady('project', doc.data()?.updatedBy, doc.metadata.hasPendingWrites);
          }, handleErr)
        );

        unsubscribers.push(
          projRef.collection('stages').onSnapshot((snap) => {
            liveSnapshot.stages = snap.docs.map((d) => ({ id: d.id, ...d.data() }));
            initialReadyFlags.stages = true;
            const changedDoc = snap.docChanges()[0]?.doc?.data();
            emitIfReady('stages', changedDoc?.updatedBy, snap.metadata.hasPendingWrites);
          }, handleErr)
        );

        unsubscribers.push(
          projRef.collection('items').onSnapshot((snap) => {
            liveSnapshot.items = snap.docs.map((d) => ({ id: d.id, ...d.data() }));
            initialReadyFlags.items = true;
            const changedDoc = snap.docChanges()[0]?.doc?.data();
            emitIfReady('items', changedDoc?.updatedBy, snap.metadata.hasPendingWrites);
          }, handleErr)
        );

        unsubscribers.push(
          projRef.collection('photos').onSnapshot((snap) => {
            liveSnapshot.photos = snap.docs.map((d) => ({ id: d.id, ...d.data() }));
            initialReadyFlags.photos = true;
            const changedDoc = snap.docChanges()[0]?.doc?.data();
            emitIfReady('photos', changedDoc?.uploadedBy || changedDoc?.updatedBy, snap.metadata.hasPendingWrites);
          }, handleErr)
        );

        unsubscribers.push(
          projRef.collection('pdfs').onSnapshot((snap) => {
            liveSnapshot.pdfs = snap.docs.map((d) => ({ id: d.id, ...d.data() }));
            initialReadyFlags.pdfs = true;
            const changedDoc = snap.docChanges()[0]?.doc?.data();
            emitIfReady('pdfs', changedDoc?.uploadedBy || changedDoc?.updatedBy, snap.metadata.hasPendingWrites);
          }, handleErr)
        );

        return;
      } catch (err) {
        console.error('Lỗi kết nối dự án trên Firestore:', err);
        if (activeCallbacks.onSyncStatus) {
          activeCallbacks.onSyncStatus('error', 'Không thể kết nối Firestore');
        }
        throw err;
      }
    }

    // ==================== CHẾ ĐỘ CỤC BỘ (INDEXEDDB FALLBACK) ====================
    if (activeCallbacks.onSyncStatus) {
      activeCallbacks.onSyncStatus('local', 'Cục bộ (IndexedDB)');
    }

    const loadLocalAndEmit = async (isInitial, changeActor = null, fromLocal = true) => {
      const data = await window.ConstructionDB.loadAllData();
      if (activeCallbacks && activeCallbacks.onDataUpdate) {
        activeCallbacks.onDataUpdate({
          ...data,
          isInitial,
          changedCollection: 'local',
          changeActor,
          fromLocal
        });
      }
    };

    await loadLocalAndEmit(true, null, true);

    if (typeof BroadcastChannel !== 'undefined') {
      broadcastChannel = new BroadcastChannel(`nhapho_local_sync_${projectCode}`);
      broadcastChannel.onmessage = (event) => {
        const msg = event.data || {};
        loadLocalAndEmit(false, msg.actor || 'Tab khác', false);
      };
    }
  }

  function notifyLocalTabs(collection) {
    if (broadcastChannel) {
      try {
        broadcastChannel.postMessage({
          collection,
          actor: currentSession?.userName || 'Thành viên',
          ts: Date.now()
        });
      } catch (_) {}
    }
  }

  // ==================== GHI / XÓA DỮ LIỆU ====================
  function stampMeta(obj) {
    return {
      ...obj,
      updatedAt: new Date().toISOString(),
      updatedBy: currentSession?.userName || 'Thành viên'
    };
  }

  async function saveProject(project) {
    const stamped = stampMeta({ ...project, id: 'main_project' });
    if (mode === 'firebase') {
      await getProjectRef(currentSession.projectCode).set(stamped, { merge: true });
      return stamped;
    }
    await window.ConstructionDB.put('meta', stamped);
    notifyLocalTabs('project');
    return stamped;
  }

  async function saveStage(stage) {
    const stamped = stampMeta(stage);
    if (mode === 'firebase') {
      await getProjectRef(currentSession.projectCode).collection('stages').doc(stage.id).set(stamped, { merge: true });
      return stamped;
    }
    await window.ConstructionDB.put('stages', stamped);
    notifyLocalTabs('stages');
    return stamped;
  }

  async function saveItem(item) {
    const stamped = stampMeta(item);
    if (mode === 'firebase') {
      await getProjectRef(currentSession.projectCode).collection('items').doc(item.id).set(stamped, { merge: true });
      return stamped;
    }
    await window.ConstructionDB.put('items', stamped);
    notifyLocalTabs('items');
    return stamped;
  }

  // Lưu hàng loạt (thứ tự kéo thả hoặc chèn hạng mục sao chép ngay bên dưới) bằng 1 batch nguyên tử
  async function saveItemsBatch(itemsList) {
    if (!Array.isArray(itemsList) || itemsList.length === 0) return [];
    const stampedList = itemsList.map((it) => stampMeta(it));
    if (mode === 'firebase') {
      const projRef = getProjectRef(currentSession.projectCode);
      for (let i = 0; i < stampedList.length; i += 400) {
        const batch = firestore.batch();
        stampedList.slice(i, i + 400).forEach((it) => {
          batch.set(projRef.collection('items').doc(it.id), it, { merge: true });
        });
        await batch.commit();
      }
      return stampedList;
    }
    for (const it of stampedList) {
      await window.ConstructionDB.put('items', it);
    }
    notifyLocalTabs('items');
    return stampedList;
  }

  async function deleteItem(itemId, relatedPhotos = []) {
    if (mode === 'firebase') {
      const projRef = getProjectRef(currentSession.projectCode);
      const batch = firestore.batch();
      batch.delete(projRef.collection('items').doc(itemId));
      relatedPhotos.forEach((ph) => {
        batch.delete(projRef.collection('photos').doc(ph.id));
      });
      await batch.commit();
      return;
    }
    await window.ConstructionDB.remove('items', itemId);
    for (const ph of relatedPhotos) {
      await window.ConstructionDB.remove('photos', ph.id);
    }
    notifyLocalTabs('items');
  }

  // ==================== LƯU ẢNH NGHIỆM THU (BASE64 <150KB TRỰC TIẾP VÀO FIRESTORE) ====================
  async function uploadPhoto(photoMeta, compressedPhoto, onProgress) {
    const actor = currentSession?.userName || 'Thành viên';
    const dataUrl = compressedPhoto.dataUrl || (compressedPhoto.blob ? await blobToDataUrl(compressedPhoto.blob) : '');
    const byteSize = compressedPhoto.size || Math.round((dataUrl.length * 3) / 4);

    if (onProgress) onProgress(55);

    const record = {
      id: photoMeta.id,
      itemId: photoMeta.itemId,
      capturedDate: photoMeta.capturedDate,
      caption: photoMeta.caption,
      fileName: photoMeta.fileName,
      size: byteSize,
      mimeType: compressedPhoto.mimeType || 'image/jpeg',
      createdAt: photoMeta.createdAt || new Date().toISOString(),
      uploadedBy: actor,
      updatedBy: actor,
      dataUrl
    };

    if (mode === 'firebase') {
      if (dataUrl.length > 980 * 1024) {
        throw new Error('Ảnh sau nén vẫn vượt giới hạn 1 MB/document của Firestore. Vui lòng chọn ảnh nhẹ hơn.');
      }
      await getProjectRef(currentSession.projectCode).collection('photos').doc(record.id).set(record);
      if (onProgress) onProgress(100);
      return record;
    }

    const localRecord = {
      ...record,
      blob: compressedPhoto.blob || dataUrlToBlob(dataUrl, 'image/jpeg')
    };
    await window.ConstructionDB.put('photos', localRecord);
    notifyLocalTabs('photos');
    if (onProgress) onProgress(100);
    return localRecord;
  }

  async function updatePhoto(photoRecord) {
    const stamped = stampMeta(photoRecord);
    if (mode === 'firebase') {
      const docData = { ...stamped };
      delete docData.blob;
      await getProjectRef(currentSession.projectCode).collection('photos').doc(photoRecord.id).set(docData, { merge: true });
      return stamped;
    }
    await window.ConstructionDB.put('photos', stamped);
    notifyLocalTabs('photos');
    return stamped;
  }

  async function deletePhoto(photoRecord) {
    if (mode === 'firebase') {
      await getProjectRef(currentSession.projectCode).collection('photos').doc(photoRecord.id).delete();
      return;
    }
    await window.ConstructionDB.remove('photos', photoRecord.id);
    notifyLocalTabs('photos');
  }

  // ==================== LƯU BẢN VẼ PDF (LINK GOOGLE DRIVE /PREVIEW HOẶC FILE NHỎ) ====================
  async function uploadPdf(pdfMeta, optionalBlob = null, onProgress = null) {
    const actor = currentSession?.userName || 'Thành viên';
    if (onProgress) onProgress(40);

    // Trường hợp 1: Bản vẽ gắn bằng link Google Drive hoặc URL trực tiếp
    if (pdfMeta.sourceType === 'gdrive' || pdfMeta.sourceType === 'url') {
      const record = {
        id: pdfMeta.id,
        title: pdfMeta.title,
        code: pdfMeta.code || '',
        category: pdfMeta.category || 'kien_truc',
        stageIds: pdfMeta.stageIds || [],
        notes: pdfMeta.notes || '',
        sourceType: pdfMeta.sourceType,
        driveFileId: pdfMeta.driveFileId || '',
        originalUrl: pdfMeta.originalUrl || '',
        previewUrl: pdfMeta.previewUrl || '',
        downloadUrl: pdfMeta.downloadUrl || '',
        viewUrl: pdfMeta.viewUrl || pdfMeta.originalUrl || '',
        fileName: pdfMeta.fileName || (pdfMeta.title || 'ban_ve') + '.pdf',
        fileSize: 0,
        uploadedAt: pdfMeta.uploadedAt || new Date().toISOString(),
        uploadedBy: actor,
        updatedBy: actor
      };

      if (mode === 'firebase') {
        await getProjectRef(currentSession.projectCode).collection('pdfs').doc(record.id).set(record);
      } else {
        await window.ConstructionDB.put('pdfs', record);
        notifyLocalTabs('pdfs');
      }
      if (onProgress) onProgress(100);
      return record;
    }

    // Trường hợp 2: File PDF mẫu hoặc file nhỏ nhúng trực tiếp Base64 (<= 600KB)
    if (!optionalBlob) {
      throw new Error('Không tìm thấy tệp PDF hoặc đường link Google Drive.');
    }

    if (mode === 'firebase' && optionalBlob.size > MAX_FIRESTORE_EMBEDDED_PDF_BYTES) {
      throw new Error(
        `File PDF này nặng ${(optionalBlob.size / 1024).toFixed(0)} KB (vượt giới hạn 600 KB khi lưu trực tiếp trên Firestore miễn phí). Vui lòng tải file lên Google Drive rồi dán link chia sẻ vào ứng dụng!`
      );
    }

    const dataUrl = await blobToDataUrl(optionalBlob);
    const record = {
      id: pdfMeta.id,
      title: pdfMeta.title,
      code: pdfMeta.code || '',
      category: pdfMeta.category || 'kien_truc',
      stageIds: pdfMeta.stageIds || [],
      notes: pdfMeta.notes || '',
      sourceType: 'embedded',
      fileName: pdfMeta.fileName || 'ban_ve.pdf',
      fileSize: optionalBlob.size,
      dataUrl,
      uploadedAt: pdfMeta.uploadedAt || new Date().toISOString(),
      uploadedBy: actor,
      updatedBy: actor
    };

    if (mode === 'firebase') {
      await getProjectRef(currentSession.projectCode).collection('pdfs').doc(record.id).set(record);
      if (onProgress) onProgress(100);
      return record;
    }

    const localRecord = { ...record, blob: optionalBlob };
    await window.ConstructionDB.put('pdfs', localRecord);
    notifyLocalTabs('pdfs');
    if (onProgress) onProgress(100);
    return localRecord;
  }

  async function updatePdf(pdfRecord) {
    const stamped = stampMeta(pdfRecord);
    if (mode === 'firebase') {
      const docData = { ...stamped };
      delete docData.blob;
      await getProjectRef(currentSession.projectCode).collection('pdfs').doc(pdfRecord.id).set(docData, { merge: true });
      return stamped;
    }
    await window.ConstructionDB.put('pdfs', stamped);
    notifyLocalTabs('pdfs');
    return stamped;
  }

  async function deletePdf(pdfRecord) {
    if (mode === 'firebase') {
      await getProjectRef(currentSession.projectCode).collection('pdfs').doc(pdfRecord.id).delete();
      return;
    }
    await window.ConstructionDB.remove('pdfs', pdfRecord.id);
    notifyLocalTabs('pdfs');
  }

  // ==================== SAO LƯU & KHÔI PHỤC DỮ LIỆU (JSON) ====================
  async function exportBackup(currentState, onProgress) {
    if (mode === 'local') {
      return window.ConstructionDB.exportBackup(onProgress);
    }

    const photos = currentState.photos || [];
    const pdfs = currentState.pdfs || [];
    const total = photos.length + pdfs.length;
    let done = 0;

    const exportedPhotos = photos.map((ph) => {
      done++;
      if (onProgress && total > 0) onProgress(Math.round((done / total) * 100));
      return {
        id: ph.id,
        itemId: ph.itemId,
        capturedDate: ph.capturedDate || '',
        caption: ph.caption || '',
        fileName: ph.fileName || 'anh_nghiem_thu.jpg',
        size: ph.size || 0,
        mimeType: ph.mimeType || 'image/jpeg',
        createdAt: ph.createdAt || '',
        uploadedBy: ph.uploadedBy || '',
        dataUrl: ph.dataUrl || null
      };
    });

    const exportedPdfs = pdfs.map((pdf) => {
      done++;
      if (onProgress && total > 0) onProgress(Math.round((done / total) * 100));
      return {
        id: pdf.id,
        title: pdf.title || 'Bản vẽ PDF',
        code: pdf.code || '',
        category: pdf.category || 'kien_truc',
        stageIds: pdf.stageIds || [],
        notes: pdf.notes || '',
        sourceType: pdf.sourceType || (pdf.previewUrl ? 'gdrive' : 'embedded'),
        driveFileId: pdf.driveFileId || '',
        originalUrl: pdf.originalUrl || '',
        previewUrl: pdf.previewUrl || '',
        downloadUrl: pdf.downloadUrl || '',
        viewUrl: pdf.viewUrl || '',
        fileName: pdf.fileName || 'ban_ve.pdf',
        fileSize: pdf.fileSize || 0,
        uploadedAt: pdf.uploadedAt || '',
        uploadedBy: pdf.uploadedBy || '',
        dataUrl: pdf.dataUrl || null
      };
    });

    return {
      appName: 'QuanLyXayDungNhaPho',
      schemaVersion: 3,
      sourceMode: 'firestore_spark',
      projectCode: currentSession?.projectCode || '',
      exportedAt: new Date().toISOString(),
      exportedBy: currentSession?.userName || '',
      project: currentState.project,
      stages: currentState.stages,
      items: currentState.items,
      photos: exportedPhotos,
      pdfs: exportedPdfs
    };
  }

  async function clearSubcollection(projRef, subName) {
    const snap = await projRef.collection(subName).get();
    const docs = snap.docs;
    for (let i = 0; i < docs.length; i += 400) {
      const batch = firestore.batch();
      docs.slice(i + 0, i + 400).forEach((d) => batch.delete(d.ref));
      await batch.commit();
    }
  }

  async function importBackup(backupData, onProgress) {
    if (
      !backupData ||
      backupData.appName !== 'QuanLyXayDungNhaPho' ||
      !Array.isArray(backupData.stages) ||
      !Array.isArray(backupData.items)
    ) {
      throw new Error('File sao lưu không hợp lệ hoặc không đúng định dạng ứng dụng.');
    }

    if (mode === 'local') {
      await window.ConstructionDB.importBackup(backupData, onProgress);
      notifyLocalTabs('all');
      return true;
    }

    const projRef = getProjectRef(currentSession.projectCode);
    const actor = currentSession?.userName || 'Thành viên';
    const now = new Date().toISOString();

    if (onProgress) onProgress(10);
    await clearSubcollection(projRef, 'stages');
    await clearSubcollection(projRef, 'items');
    await clearSubcollection(projRef, 'photos');
    await clearSubcollection(projRef, 'pdfs');

    const proj = {
      ...(backupData.project || window.DEFAULT_PROJECT),
      id: 'main_project',
      projectCode: currentSession.projectCode,
      updatedAt: now,
      updatedBy: actor
    };
    await projRef.set(proj);

    const batch = firestore.batch();
    backupData.stages.forEach((st) => {
      batch.set(projRef.collection('stages').doc(st.id), { ...st, updatedAt: now, updatedBy: actor });
    });
    backupData.items.forEach((it) => {
      batch.set(projRef.collection('items').doc(it.id), { ...it, updatedAt: now, updatedBy: actor });
    });
    await batch.commit();

    const photosIn = Array.isArray(backupData.photos) ? backupData.photos : [];
    const pdfsIn = Array.isArray(backupData.pdfs) ? backupData.pdfs : [];
    const total = photosIn.length + pdfsIn.length;
    let processed = 0;

    for (const ph of photosIn) {
      const docData = {
        id: ph.id,
        itemId: ph.itemId,
        capturedDate: ph.capturedDate || '',
        caption: ph.caption || '',
        fileName: ph.fileName || 'anh_nghiem_thu.jpg',
        size: ph.size || 0,
        mimeType: ph.mimeType || 'image/jpeg',
        createdAt: ph.createdAt || now,
        uploadedBy: ph.uploadedBy || actor,
        updatedBy: actor,
        dataUrl: ph.dataUrl || null
      };
      if (docData.dataUrl && docData.dataUrl.length <= 920 * 1024) {
        await projRef.collection('photos').doc(ph.id).set(docData);
      }
      processed++;
      if (onProgress && total > 0) onProgress(20 + Math.round((processed / total) * 80));
    }

    for (const pdf of pdfsIn) {
      const docData = {
        id: pdf.id,
        title: pdf.title || 'Bản vẽ PDF',
        code: pdf.code || '',
        category: pdf.category || 'kien_truc',
        stageIds: Array.isArray(pdf.stageIds) ? pdf.stageIds : [],
        notes: pdf.notes || '',
        sourceType: pdf.sourceType || (pdf.previewUrl ? 'gdrive' : 'embedded'),
        driveFileId: pdf.driveFileId || '',
        originalUrl: pdf.originalUrl || '',
        previewUrl: pdf.previewUrl || '',
        downloadUrl: pdf.downloadUrl || '',
        viewUrl: pdf.viewUrl || '',
        fileName: pdf.fileName || 'ban_ve.pdf',
        fileSize: pdf.fileSize || 0,
        uploadedAt: pdf.uploadedAt || now,
        uploadedBy: pdf.uploadedBy || actor,
        updatedBy: actor,
        dataUrl: pdf.dataUrl && pdf.dataUrl.length <= 920 * 1024 ? pdf.dataUrl : null
      };
      await projRef.collection('pdfs').doc(pdf.id).set(docData);
      processed++;
      if (onProgress && total > 0) onProgress(20 + Math.round((processed / total) * 80));
    }

    if (onProgress) onProgress(100);
    return true;
  }

  async function resetToDefault() {
    if (mode === 'local') {
      await window.ConstructionDB.resetToDefault();
      notifyLocalTabs('all');
      return;
    }

    const projRef = getProjectRef(currentSession.projectCode);
    await clearSubcollection(projRef, 'stages');
    await clearSubcollection(projRef, 'items');
    await clearSubcollection(projRef, 'photos');
    await clearSubcollection(projRef, 'pdfs');
    await seedFirestoreIfEmpty(currentSession.projectCode);
  }

  async function getStorageStats(currentState) {
    if (mode === 'local') {
      const localStats = await window.ConstructionDB.getStorageStats();
      return { ...localStats, mode: 'local' };
    }

    const photos = currentState.photos || [];
    const pdfs = currentState.pdfs || [];
    const photoBytes = photos.reduce((s, p) => s + (Number(p.size) || 0), 0);
    const pdfBytes = pdfs.reduce((s, d) => s + (Number(d.fileSize) || 0), 0);
    const drivePdfCount = pdfs.filter((d) => d.sourceType === 'gdrive' || d.previewUrl).length;

    return {
      mode: 'firebase',
      projectId: window.APP_CONFIG?.firebaseConfig?.projectId || '',
      projectCode: currentSession?.projectCode || '',
      itemCount: (currentState.items || []).length,
      photoCount: photos.length,
      pdfCount: pdfs.length,
      drivePdfCount,
      photoBytes,
      pdfBytes,
      totalMediaBytes: photoBytes + pdfBytes,
      quotaInfo: null
    };
  }

  return {
    parseDriveOrPdfUrl,
    initEngine,
    isFirebaseConfigured,
    getMode,
    getSession,
    authenticate,
    restoreSavedSession,
    logout,
    connectProject,
    disconnect,
    saveProject,
    saveStage,
    saveItem,
    saveItemsBatch,
    deleteItem,
    uploadPhoto,
    updatePhoto,
    deletePhoto,
    uploadPdf,
    updatePdf,
    deletePdf,
    exportBackup,
    importBackup,
    resetToDefault,
    getStorageStats
  };
})();
