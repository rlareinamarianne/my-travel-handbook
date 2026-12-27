(() => {
  'use strict';

  /**
   * TravelStorage — 統一異步圖片與存儲抽象層
   * 設計取捨：
   * - 結構化文字 JSON（行程、記帳、清單、設定）體積小，仍由 localStorage 快速讀寫，保留既有自動保存體驗。
   * - 圖片二進制（手帳拍立得、憑證截圖／QR Code）全部以 Blob 存入 IndexedDB（VoyageJournalDB），
   *   避免 base64 膨脹（省約 33% 空間）與 localStorage 5–10MB 配額爆炸。
   * - 若瀏覽器禁用 IndexedDB（極少數隱私模式／老舊環境），優雅降級回內聯 dataUrl 並顯示容量風險警告，不崩潰。
   */

  const DB_NAME = 'VoyageJournalDB';
  const DB_VERSION = 1;
  const STORE_IMAGES = 'images';
  const STORE_META = 'meta';

  let db = null;
  let initialized = false;
  let fallbackMode = false;
  let fallbackReason = '';

  // ObjectURL 快取池：避免重複 createObjectURL，並於刪除／切換旅程時統一 revoke 防內存洩漏
  const urlCache = new Map();

  // ==================== KEY & CONVERSION HELPERS ====================
  function makeImageKey(tripId, resourceId) {
    return `${String(tripId || 'default')}__${String(resourceId || Date.now())}`;
  }

  function isDataUrl(str) {
    return typeof str === 'string' && str.startsWith('data:image/');
  }

  function dataUrlToBlob(dataUrl) {
    const [header, base64] = String(dataUrl || '').split(',');
    if (!header || !base64) throw new Error('無效的 DataURL 格式');
    const mimeMatch = header.match(/data:([^;]+);base64/i);
    const mimeType = mimeMatch ? mimeMatch[1] : 'image/jpeg';
    const binary = atob(base64);
    const len = binary.length;
    const bytes = new Uint8Array(len);
    for (let i = 0; i < len; i++) {
      bytes[i] = binary.charCodeAt(i);
    }
    return new Blob([bytes], { type: mimeType });
  }

  function blobToDataUrl(blob) {
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => resolve(String(reader.result || ''));
      reader.onerror = () => reject(new Error('Blob 轉換 DataURL 失敗'));
      reader.readAsDataURL(blob);
    });
  }

  // ==================== INDEXEDDB INITIALIZATION ====================
  function openDatabase() {
    return new Promise((resolve, reject) => {
      if (typeof indexedDB === 'undefined') {
        reject(new Error('瀏覽器不支援 IndexedDB'));
        return;
      }

      let req;
      try {
        req = indexedDB.open(DB_NAME, DB_VERSION);
      } catch (err) {
        reject(err);
        return;
      }

      req.onupgradeneeded = (event) => {
        const database = event.target.result;
        const oldVersion = event.oldVersion || 0;

        // v0 -> v1：建立 images 與 meta 兩個 ObjectStore（預留未來版本升級分支）
        if (oldVersion < 1) {
          if (!database.objectStoreNames.contains(STORE_IMAGES)) {
            const imgStore = database.createObjectStore(STORE_IMAGES, { keyPath: 'key' });
            imgStore.createIndex('by_tripId', 'tripId', { unique: false });
            imgStore.createIndex('by_type', 'type', { unique: false });
          }
          if (!database.objectStoreNames.contains(STORE_META)) {
            database.createObjectStore(STORE_META, { keyPath: 'key' });
          }
        }
      };

      req.onsuccess = () => resolve(req.result);
      req.onerror = () => reject(req.error || new Error('開啟 IndexedDB 失敗'));
      req.onblocked = () => console.warn('[TravelStorage] IndexedDB 升級被其他分頁阻擋');
    });
  }

  let initPromise = null;

  function init() {
    if (initialized) return Promise.resolve({ ok: !fallbackMode, fallbackMode, fallbackReason });
    if (initPromise) return initPromise;
    initPromise = (async () => {
      try {
        db = await openDatabase();
        // 驗證實際寫入能力（部分瀏覽器無痕模式允許 open 但寫入時會拋出 InvalidStateError）
        await setMeta('health_check', { lastOpenedAt: new Date().toISOString() });
        fallbackMode = false;
        fallbackReason = '';
      } catch (err) {
        console.warn('[TravelStorage] IndexedDB 不可用，自動降級為 localStorage 模式：', err);
        db = null;
        fallbackMode = true;
        fallbackReason = err?.message || '瀏覽器隱私模式或停用了 IndexedDB';
      }
      initialized = true;
      return { ok: !fallbackMode, fallbackMode, fallbackReason };
    })();
    return initPromise;
  }

  // ==================== META STORE HELPERS ====================
  function setMeta(key, value) {
    if (!db) return Promise.resolve(false);
    return new Promise((resolve, reject) => {
      try {
        const tx = db.transaction(STORE_META, 'readwrite');
        tx.objectStore(STORE_META).put({ key, value, updatedAt: new Date().toISOString() });
        tx.oncomplete = () => resolve(true);
        tx.onerror = () => reject(tx.error);
      } catch (err) {
        reject(err);
      }
    });
  }

  function getMeta(key) {
    if (!db) return Promise.resolve(null);
    return new Promise((resolve) => {
      try {
        const tx = db.transaction(STORE_META, 'readonly');
        const req = tx.objectStore(STORE_META).get(key);
        req.onsuccess = () => resolve(req.result ? req.result.value : null);
        req.onerror = () => resolve(null);
      } catch {
        resolve(null);
      }
    });
  }

  // ==================== IMAGE CRUD (ASYNC BLOB API) ====================
  async function saveImage(tripId, resourceId, blob, type = 'journal_photo') {
    await init();
    const key = makeImageKey(tripId, resourceId);

    // 降級模式：轉回 dataUrl 直接回傳給呼叫端存於文字結構中
    if (fallbackMode || !db) {
      const dataUrl = await blobToDataUrl(blob);
      return { key, fallbackDataUrl: dataUrl, storedInIdb: false };
    }

    const record = {
      key,
      tripId: String(tripId || 'default'),
      resourceId: String(resourceId || ''),
      type,
      blob,
      mimeType: blob.type || 'image/jpeg',
      size: blob.size || 0,
      createdAt: Date.now(),
    };

    await new Promise((resolve, reject) => {
      const tx = db.transaction(STORE_IMAGES, 'readwrite');
      tx.objectStore(STORE_IMAGES).put(record);
      tx.oncomplete = () => resolve(true);
      tx.onerror = () => reject(tx.error || new Error('寫入圖片至 IndexedDB 失敗'));
    });

    // 若之前快取過同 key 的舊 ObjectURL，先釋放再重新建立
    revokeImageUrl(key);
    return { key, fallbackDataUrl: '', storedInIdb: true };
  }

  async function saveImageByKey(key, blob, meta = {}) {
    if (!key || !blob) return { key: String(key || ''), fallbackDataUrl: '', storedInIdb: false };
    await init();
    const safeKey = String(key);

    if (fallbackMode || !db) {
      const dataUrl = await blobToDataUrl(blob);
      return { key: safeKey, fallbackDataUrl: dataUrl, storedInIdb: false };
    }

    const parts = safeKey.split('__');
    const inferredTripId = meta.tripId || parts[0] || 'default';
    const inferredResourceId = meta.resourceId || parts.slice(1).join('__') || String(Date.now());

    const record = {
      key: safeKey,
      tripId: String(inferredTripId),
      resourceId: String(inferredResourceId),
      type: meta.type || 'journal_photo',
      blob,
      mimeType: blob.type || meta.mimeType || 'image/jpeg',
      size: blob.size || 0,
      createdAt: Date.now(),
    };

    await new Promise((resolve, reject) => {
      const tx = db.transaction(STORE_IMAGES, 'readwrite');
      tx.objectStore(STORE_IMAGES).put(record);
      tx.oncomplete = () => resolve(true);
      tx.onerror = () => reject(tx.error || new Error('寫入圖片至 IndexedDB 失敗'));
    });

    revokeImageUrl(safeKey);
    return { key: safeKey, fallbackDataUrl: '', storedInIdb: true };
  }

  async function getImageBlob(key) {
    if (!key) return null;
    await init();
    if (fallbackMode || !db) return null;

    return new Promise((resolve) => {
      try {
        const tx = db.transaction(STORE_IMAGES, 'readonly');
        const req = tx.objectStore(STORE_IMAGES).get(key);
        req.onsuccess = () => resolve(req.result ? req.result.blob : null);
        req.onerror = () => resolve(null);
      } catch {
        resolve(null);
      }
    });
  }

  async function getImageUrl(key, fallbackDataUrl = '') {
    if (!key) return fallbackDataUrl || '';
    if (urlCache.has(key)) return urlCache.get(key);

    const blob = await getImageBlob(key);
    if (blob) {
      const objectUrl = URL.createObjectURL(blob);
      urlCache.set(key, objectUrl);
      return objectUrl;
    }
    return fallbackDataUrl || '';
  }

  function revokeImageUrl(key) {
    if (!key || !urlCache.has(key)) return;
    try {
      URL.revokeObjectURL(urlCache.get(key));
    } catch {}
    urlCache.delete(key);
  }

  function revokeUrlsByTrip(tripId) {
    if (!tripId) return;
    const prefix = `${String(tripId)}__`;
    for (const [key, url] of urlCache.entries()) {
      if (key.startsWith(prefix)) {
        try {
          URL.revokeObjectURL(url);
        } catch {}
        urlCache.delete(key);
      }
    }
  }

  function revokeAllUrls() {
    for (const url of urlCache.values()) {
      try {
        URL.revokeObjectURL(url);
      } catch {}
    }
    urlCache.clear();
  }

  async function deleteImage(key) {
    if (!key) return;
    revokeImageUrl(key);
    await init();
    if (fallbackMode || !db) return;

    return new Promise((resolve) => {
      try {
        const tx = db.transaction(STORE_IMAGES, 'readwrite');
        tx.objectStore(STORE_IMAGES).delete(key);
        tx.oncomplete = () => resolve(true);
        tx.onerror = () => resolve(false);
      } catch {
        resolve(false);
      }
    });
  }

  async function deleteImagesByTrip(tripId) {
    if (!tripId) return 0;
    await init();
    if (fallbackMode || !db) return 0;

    return new Promise((resolve) => {
      try {
        const tx = db.transaction(STORE_IMAGES, 'readwrite');
        const index = tx.objectStore(STORE_IMAGES).index('by_tripId');
        const req = index.openCursor(IDBKeyRange.only(String(tripId)));
        let removed = 0;

        req.onsuccess = (event) => {
          const cursor = event.target.result;
          if (cursor) {
            revokeImageUrl(cursor.value.key);
            cursor.delete();
            removed++;
            cursor.continue();
          }
        };
        tx.oncomplete = () => resolve(removed);
        tx.onerror = () => resolve(removed);
      } catch {
        resolve(0);
      }
    });
  }

  // ==================== UNIFIED IMAGE COMPRESSION (<=1600px, TARGET <=300KB BLOB) ====================
  function canvasToBlob(canvas, mimeType, quality) {
    return new Promise((resolve, reject) => {
      canvas.toBlob(
        (blob) => {
          if (blob) resolve(blob);
          else reject(new Error('圖片壓縮輸出 Blob 失敗'));
        },
        mimeType,
        quality
      );
    });
  }

  async function loadDrawableImage(file) {
    if (typeof createImageBitmap === 'function') {
      try {
        return await createImageBitmap(file);
      } catch {
        // Fallback to HTMLImageElement if createImageBitmap fails on exotic formats
      }
    }
    return new Promise((resolve, reject) => {
      const objectUrl = URL.createObjectURL(file);
      const img = new Image();
      img.onload = () => {
        URL.revokeObjectURL(objectUrl);
        resolve(img);
      };
      img.onerror = () => {
        URL.revokeObjectURL(objectUrl);
        reject(new Error('無法解碼圖片格式'));
      };
      img.src = objectUrl;
    });
  }

  async function compressImageToBlob(file, options = {}) {
    const maxEdge = options.maxEdge || 1600;
    const targetBytes = options.targetBytes || 300 * 1024; // 300KB

    const drawable = await loadDrawableImage(file);
    let width = drawable.width;
    let height = drawable.height;

    if (width > maxEdge || height > maxEdge) {
      if (width >= height) {
        height = Math.round((height * maxEdge) / width);
        width = maxEdge;
      } else {
        width = Math.round((width * maxEdge) / height);
        height = maxEdge;
      }
    }

    const canvas = document.createElement('canvas');
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext('2d');
    ctx.fillStyle = '#FFFFFF';
    ctx.fillRect(0, 0, width, height);
    ctx.drawImage(drawable, 0, 0, width, height);
    if (typeof drawable.close === 'function') drawable.close();

    // 品質遞減迴圈，盡力壓至目標大小 <= 300KB，同時保有清晰視覺與 QR Code 可掃描度
    const qualities = [0.84, 0.72, 0.6, 0.48];
    let blob = null;
    for (const q of qualities) {
      blob = await canvasToBlob(canvas, 'image/jpeg', q);
      if (blob.size <= targetBytes) break;
    }
    return blob;
  }

  // ==================== AUTOMATIC LEGACY BASE64 -> INDEXEDDB MIGRATION ====================
  /**
   * 掃描整個多旅程 store，將任何殘留的內聯 base64 圖片（手帳拍立得 + 憑證截圖）
   * 轉為 Blob 存入 IndexedDB，並以輕量 imageRef 取代原本的 dataUrl。
   * 若單筆遷移失敗，會保留原 base64 不刪除，下次啟動自動重試。
   */
  async function migrateLegacyBase64Images(store) {
    await init();
    if (fallbackMode || !db || !store || !Array.isArray(store.trips)) {
      return { migrated: 0, failed: 0, dirty: false };
    }

    let migrated = 0;
    let failed = 0;
    let dirty = false;

    for (const trip of store.trips) {
      const tripId = trip.id;

      // 1. 遷移手帳每日拍立得照片
      const days = trip.journal?.days;
      if (days && typeof days === 'object') {
        for (const dayKey of Object.keys(days)) {
          const photos = days[dayKey]?.photos;
          if (!Array.isArray(photos)) continue;
          for (const photo of photos) {
            if (photo && isDataUrl(photo.dataUrl)) {
              const resId = photo.id || `img_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
              try {
                const blob = dataUrlToBlob(photo.dataUrl);
                const saved = await saveImage(tripId, resId, blob, 'journal_photo');
                if (saved.storedInIdb) {
                  photo.id = resId;
                  photo.imageRef = saved.key;
                  delete photo.dataUrl;
                  migrated++;
                  dirty = true;
                }
              } catch (err) {
                console.warn('[TravelStorage] 手帳照片遷移失敗，保留原資料待下次重試：', resId, err);
                failed++;
              }
            }
          }
        }
      }

      // 2. 遷移憑證夾截圖／QR Code（支援舊版純字串陣列 data:image/... 與物件陣列，含去程與回程）
      if (Array.isArray(trip.vouchers)) {
        const migrateVoucherImgArr = async (imgArr, idPrefix) => {
          if (!Array.isArray(imgArr)) return;
          for (let i = 0; i < imgArr.length; i++) {
            const entry = imgArr[i];
            const rawDataUrl = typeof entry === 'string' ? entry : entry?.dataUrl;
            if (isDataUrl(rawDataUrl)) {
              const resId =
                (typeof entry === 'object' && entry?.id) ||
                `${idPrefix}_img_${i}_${Date.now().toString(36)}`;
              try {
                const blob = dataUrlToBlob(rawDataUrl);
                const saved = await saveImage(tripId, resId, blob, 'voucher_image');
                if (saved.storedInIdb) {
                  imgArr[i] = { id: resId, imageRef: saved.key };
                  migrated++;
                  dirty = true;
                }
              } catch (err) {
                console.warn('[TravelStorage] 憑證圖片遷移失敗，保留原資料待下次重試：', resId, err);
                failed++;
              }
            }
          }
        };
        for (const voucher of trip.vouchers) {
          await migrateVoucherImgArr(voucher.images, voucher.id || 'vch');
          if (voucher.returnLeg && Array.isArray(voucher.returnLeg.images)) {
            await migrateVoucherImgArr(voucher.returnLeg.images, `${voucher.id || 'vch'}_ret`);
          }
        }
      }

      // 3. 遷移行程景點參考圖片（refImageFallback / 匯出打包的 base64）
      if (Array.isArray(trip.itinerary)) {
        for (const spot of trip.itinerary) {
          if (spot && isDataUrl(spot.refImageFallback)) {
            const resId = `spotref_${spot.id || Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
            try {
              const blob = dataUrlToBlob(spot.refImageFallback);
              const saved = await saveImage(tripId, resId, blob, 'spot_ref');
              if (saved.storedInIdb) {
                spot.refImageRef = saved.key;
                delete spot.refImageFallback;
                migrated++;
                dirty = true;
              }
            } catch (err) {
              console.warn('[TravelStorage] 景點參考圖片遷移失敗，保留原資料待下次重試：', spot.id, err);
              failed++;
            }
          }
        }
      }
    }

    if (migrated > 0 || failed > 0) {
      const logEntry = {
        completedAt: new Date().toISOString(),
        migratedCount: migrated,
        failedCount: failed,
      };
      console.info('[TravelStorage] 舊版圖片遷移報告：', logEntry);
      try {
        await setMeta('migration_v1_to_idb', logEntry);
      } catch {}
    }

    return { migrated, failed, dirty };
  }

  // ==================== STORAGE QUOTA MONITOR ====================
  async function checkStorageQuota() {
    await init();
    const result = {
      fallbackMode,
      fallbackReason,
      usageBytes: 0,
      quotaBytes: 0,
      usageRatio: 0,
      nearLimit: false,
      supported: false,
    };

    if (navigator.storage && typeof navigator.storage.estimate === 'function') {
      try {
        const est = await navigator.storage.estimate();
        const usage = Number(est.usage) || 0;
        const quota = Number(est.quota) || 0;
        result.supported = true;
        result.usageBytes = usage;
        result.quotaBytes = quota;
        result.usageRatio = quota > 0 ? usage / quota : 0;
        // 僅在已用容量確實達總配額 80% 以上時才判定接近上限，避免低初始配額瀏覽器誤報
        result.nearLimit = quota > 0 && result.usageRatio >= 0.8;
      } catch {}
    }

    return result;
  }

  function formatBytes(bytes) {
    const n = Number(bytes) || 0;
    if (n < 1024) return `${n} B`;
    if (n < 1024 * 1024) return `${(n / 1024).toFixed(1)} KB`;
    return `${(n / (1024 * 1024)).toFixed(1)} MB`;
  }

  // 頁面卸載前釋放所有 ObjectURL
  window.addEventListener('beforeunload', revokeAllUrls);

  window.TravelStorage = {
    init,
    isFallbackMode: () => fallbackMode,
    getFallbackReason: () => fallbackReason,
    makeImageKey,
    isDataUrl,
    dataUrlToBlob,
    blobToDataUrl,
    saveImage,
    saveImageByKey,
    getImageBlob,
    getImageUrl,
    revokeImageUrl,
    revokeUrlsByTrip,
    revokeAllUrls,
    deleteImage,
    deleteImagesByTrip,
    compressImageToBlob,
    migrateLegacyBase64Images,
    checkStorageQuota,
    formatBytes,
    getMeta,
    setMeta,
  };
})();