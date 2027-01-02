/**
 * cloud-sync.js — 旅途拾光 Google 帳號雲端同步模組（Firebase Modular v10+ CDN）
 *
 * 安全性與設計原則：
 * 1. 公開 GitHub Pages 託管安全：Firebase Web config（apiKey / authDomain / projectId / appId）
 *    僅為前端專案識別資訊，真正的存取隔離由 Firebase Auth（Google 登入）+ Firestore Security Rules
 *    （request.auth.uid == userId + 可選本人 UID 白名單）+ Authorized Domains 強制把關。
 * 2. 離線優先：未設定 Firebase、未登入或離線時，完全不影響本機 localStorage 與 IndexedDB 運作。
 * 3. 1MB 保護與圖片跨裝置同步：主檔 users/{uid}/travelData/main 僅存輕量文字與圖片清單（imageManifest）；
 *    所有壓縮圖片（拍立得、憑證截圖、景點參考圖，<=300KB）各自獨立儲存於子集合
 *    users/{uid}/images/{docId}，上傳時採增量同步並清理孤兒圖，下載時自動回填本機 IndexedDB。
 */

// ==================== Firebase 專案設定（可於此處填入後推送 GitHub，三裝置免重複貼上） ====================
// 取得方式：Firebase Console -> 專案設定 -> 您的應用程式（網頁）-> SDK 設定與配置
const DEFAULT_FIREBASE_CONFIG = {
  apiKey: 'AIzaSyB93qnGNdWtYJ_CEt_HDw3TtTr7x0eKQBQ',
  authDomain: 'my-travel-handbook-13c34.firebaseapp.com',
  projectId: 'my-travel-handbook-13c34',
  storageBucket: 'my-travel-handbook-13c34.firebasestorage.app',
  messagingSenderId: '89376260865',
  appId: '1:89376260865:web:516ed0a1914ec5f4f1d100',
  measurementId: 'G-DBY8M8VX79',
};

const FIREBASE_VERSION = '10.14.1';
const CLOUD_SCHEMA_VERSION = 2;
const CONFIG_STORAGE_KEY = 'voyage_firebase_config_v1';
const AUTOSYNC_PREF_KEY = 'voyage_cloud_autosync_v1';
const LAST_SYNC_STORAGE_KEY = 'voyage_cloud_last_sync_v1';
const SYNCED_IMAGES_STORAGE_KEY = 'voyage_cloud_synced_images_v1';
const REMINDER_SETTINGS_KEY = 'voyage_reminder_settings_v1';
const MAX_FIRESTORE_BYTES = 900 * 1024; // 保留安全餘裕（Firestore 單筆上限 1MB）
const MAX_CLOUD_IMAGE_DATAURL_CHARS = 780 * 1024; // 單張圖片 Base64 上限（確保含欄位仍 < 900KB）
const IMAGE_SYNC_CONCURRENCY = 3;

let firebaseApp = null;
let firebaseAuth = null;
let firebaseDb = null;
let sdkModules = null;
let currentUser = null;
let unsubscribeAuth = null;
let pendingCloudDownload = null;
let autoUploadTimer = null;
let isSyncBusy = false;
let cloudManifestVerifiedForUid = null;
let lastKnownCloudImageManifest = null;

const app = () => window.TravelApp;

// ==================== CONFIG MANAGEMENT ====================
function isValidFirebaseConfig(cfg) {
  return Boolean(cfg && cfg.apiKey && cfg.authDomain && cfg.projectId && cfg.appId);
}

function readLocalConfigOverride() {
  try {
    const raw = localStorage.getItem(CONFIG_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    return isValidFirebaseConfig(parsed) ? parsed : null;
  } catch {
    return null;
  }
}

function getEffectiveFirebaseConfig() {
  return readLocalConfigOverride() || (isValidFirebaseConfig(DEFAULT_FIREBASE_CONFIG) ? DEFAULT_FIREBASE_CONFIG : null);
}

/**
 * 容錯解析使用者從 Firebase Console 複製的 JSON 或 JS 物件片段
 */
function parseFirebaseConfigText(rawText) {
  const text = String(rawText || '').trim();
  if (!text) return null;
  const start = text.indexOf('{');
  const end = text.lastIndexOf('}');
  if (start === -1 || end <= start) return null;
  const body = text.slice(start, end + 1);

  try {
    const direct = JSON.parse(body);
    return isValidFirebaseConfig(direct) ? direct : null;
  } catch {
    // 支援未加雙引號的 JS key（例如 apiKey: "..."）
    const jsonLike = body
      .replace(/\/\/[^\n]*/g, '')
      .replace(/\/\*[\s\S]*?\*\//g, '')
      .replace(/([{,]\s*)([A-Za-z_][A-Za-z0-9_]*)\s*:/g, '$1"$2":')
      .replace(/'([^']*)'/g, '"$1"')
      .replace(/,\s*}/g, '}');
    try {
      const parsed = JSON.parse(jsonLike);
      return isValidFirebaseConfig(parsed) ? parsed : null;
    } catch {
      return null;
    }
  }
}

function isAutoSyncEnabled() {
  try {
    const raw = localStorage.getItem(AUTOSYNC_PREF_KEY);
    return raw === null ? true : raw === '1';
  } catch {
    return true;
  }
}

function setAutoSyncEnabled(enabled) {
  try {
    localStorage.setItem(AUTOSYNC_PREF_KEY, enabled ? '1' : '0');
  } catch {}
}

function getLastSyncMeta() {
  try {
    const raw = localStorage.getItem(LAST_SYNC_STORAGE_KEY);
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
}

function saveLastSyncMeta(direction, ts = Date.now()) {
  const meta = { direction, ts };
  try {
    localStorage.setItem(LAST_SYNC_STORAGE_KEY, JSON.stringify(meta));
  } catch {}
  return meta;
}

function formatDateTime(ts) {
  if (!ts) return '尚未同步';
  try {
    return new Date(ts).toLocaleString('zh-TW', {
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit',
      hour12: false,
    });
  } catch {
    return new Date(ts).toISOString();
  }
}

// ==================== SANITIZE STORE FOR FIRESTORE (NO LARGE BASE64) ====================
function sanitizeStoreForCloud(storeObj) {
  const cloned = JSON.parse(JSON.stringify(storeObj || {}));
  if (!Array.isArray(cloned.trips)) return cloned;

  const sanitizeVoucherImages = (imgs) => {
    if (!Array.isArray(imgs)) return imgs;
    return imgs
      .map((img, idx) => {
        if (typeof img === 'string') {
          return { id: `img_${idx}`, imageRef: '', localOnly: true };
        }
        if (img && typeof img === 'object') {
          const copy = { ...img };
          if (typeof copy.dataUrl === 'string' && copy.dataUrl.startsWith('data:')) {
            delete copy.dataUrl;
          }
          if (typeof copy.previewUrl === 'string') {
            delete copy.previewUrl;
          }
          return copy;
        }
        return null;
      })
      .filter(Boolean);
  };

  for (const trip of cloned.trips) {
    // 憑證截圖：僅保留輕量中繼資料，剝離任何大型 Base64 dataUrl（含去程與回程）
    if (Array.isArray(trip.vouchers)) {
      for (const v of trip.vouchers) {
        if (Array.isArray(v.images)) {
          v.images = sanitizeVoucherImages(v.images);
        }
        if (v.returnLeg && Array.isArray(v.returnLeg.images)) {
          v.returnLeg.images = sanitizeVoucherImages(v.returnLeg.images);
        }
      }
    }

    // 手帳拍立得與封面主圖：保留文字說明與 imageRef，剝離大型 Base64 dataUrl
    if (trip.journal && typeof trip.journal === 'object') {
      if (typeof trip.journal.coverPhotoFallback === 'string' && trip.journal.coverPhotoFallback.startsWith('data:')) {
        delete trip.journal.coverPhotoFallback;
      }
    }
    if (trip.journal && trip.journal.days && typeof trip.journal.days === 'object') {
      for (const dayKey of Object.keys(trip.journal.days)) {
        const dayObj = trip.journal.days[dayKey];
        if (!dayObj || !Array.isArray(dayObj.photos)) continue;
        dayObj.photos = dayObj.photos
          .map((photo) => {
            if (!photo || typeof photo !== 'object') return null;
            const copy = { ...photo };
            if (typeof copy.dataUrl === 'string' && copy.dataUrl.startsWith('data:')) {
              delete copy.dataUrl;
            }
            return copy;
          })
          .filter(Boolean);
      }
    }

    // 行程景點參考圖片：保留 imageRef，剝離任何大型 Base64 fallback
    if (Array.isArray(trip.itinerary)) {
      for (const spot of trip.itinerary) {
        if (!spot || typeof spot !== 'object') continue;
        if (typeof spot.refImageFallback === 'string' && spot.refImageFallback.startsWith('data:')) {
          delete spot.refImageFallback;
        }
      }
    }
  }

  return cloned;
}

// ==================== FIRESTORE IMAGE SUBCOLLECTION SYNC (SPARK-FREE) ====================
function toFirestoreImageDocId(imageRef) {
  return encodeURIComponent(String(imageRef || '')).replace(/\./g, '%2E');
}

function getUserImageDocRef(imageRef) {
  if (!firebaseDb || !currentUser || !sdkModules || !imageRef) return null;
  const docId = toFirestoreImageDocId(imageRef);
  return sdkModules.fsMod.doc(firebaseDb, 'users', currentUser.uid, 'images', docId);
}

function readSyncedImageSet(uid) {
  if (!uid) return new Set();
  try {
    const raw = localStorage.getItem(SYNCED_IMAGES_STORAGE_KEY);
    if (!raw) return new Set();
    const parsed = JSON.parse(raw);
    const list = parsed && Array.isArray(parsed[uid]) ? parsed[uid] : [];
    return new Set(list.filter((k) => typeof k === 'string' && k));
  } catch {
    return new Set();
  }
}

function writeSyncedImageSet(uid, keySet) {
  if (!uid) return;
  try {
    const raw = localStorage.getItem(SYNCED_IMAGES_STORAGE_KEY);
    const parsed = raw ? JSON.parse(raw) : {};
    const next = parsed && typeof parsed === 'object' ? parsed : {};
    next[uid] = Array.from(keySet || []);
    localStorage.setItem(SYNCED_IMAGES_STORAGE_KEY, JSON.stringify(next));
  } catch {}
}

/**
 * 收集 store 內所有引用到的圖片鍵（憑證去/回程截圖、手帳拍立得、景點參考圖）
 */
function collectStoreImageRefs(storeObj) {
  const byKey = new Map();
  if (!Array.isArray(storeObj?.trips)) return [];

  const register = (key, tripId, resourceId, type, fallbackDataUrl = '') => {
    const k = String(key || '').trim();
    if (!k) return;
    if (!byKey.has(k)) {
      byKey.set(k, {
        key: k,
        tripId: String(tripId || 'default'),
        resourceId: String(resourceId || ''),
        type: type || 'journal_photo',
        fallbackDataUrl: typeof fallbackDataUrl === 'string' && fallbackDataUrl.startsWith('data:image/') ? fallbackDataUrl : '',
      });
    }
  };

  for (const trip of storeObj.trips) {
    if (!trip || typeof trip !== 'object') continue;
    const tripId = trip.id || 'default';

    // 1. 憑證截圖（去程與回程）
    if (Array.isArray(trip.vouchers)) {
      for (const v of trip.vouchers) {
        if (!v || typeof v !== 'object') continue;
        if (Array.isArray(v.images)) {
          for (const img of v.images) {
            if (img && typeof img === 'object' && img.imageRef) {
              register(img.imageRef, tripId, img.id, 'voucher_image', img.dataUrl);
            }
          }
        }
        if (v.returnLeg && Array.isArray(v.returnLeg.images)) {
          for (const img of v.returnLeg.images) {
            if (img && typeof img === 'object' && img.imageRef) {
              register(img.imageRef, tripId, img.id, 'voucher_image', img.dataUrl);
            }
          }
        }
      }
    }

    // 2. 手帳封面主圖與拍立得照片
    if (trip.journal && typeof trip.journal === 'object' && trip.journal.coverPhotoRef) {
      register(trip.journal.coverPhotoRef, tripId, 'journal_cover', 'journal_cover', trip.journal.coverPhotoFallback);
    }
    if (trip.journal?.days && typeof trip.journal.days === 'object') {
      for (const dayObj of Object.values(trip.journal.days)) {
        if (!dayObj || !Array.isArray(dayObj.photos)) continue;
        for (const photo of dayObj.photos) {
          if (photo && typeof photo === 'object' && photo.imageRef) {
            register(photo.imageRef, tripId, photo.id, 'journal_photo', photo.dataUrl);
          }
        }
      }
    }

    // 3. 景點參考圖
    if (Array.isArray(trip.itinerary)) {
      for (const spot of trip.itinerary) {
        if (spot && typeof spot === 'object' && spot.refImageRef) {
          register(spot.refImageRef, tripId, spot.id, 'spot_ref', spot.refImageFallback);
        }
      }
    }
  }

  return Array.from(byKey.values());
}

async function runWithConcurrency(items, limit, worker) {
  const results = new Array(items.length);
  let cursor = 0;
  const workers = Array.from({ length: Math.min(limit, items.length) }, async () => {
    while (cursor < items.length) {
      const idx = cursor++;
      results[idx] = await worker(items[idx], idx);
    }
  });
  await Promise.all(workers);
  return results;
}

async function prepareImagePayloadForCloud(entry, nowTs) {
  const storage = window.TravelStorage;
  if (!storage) return null;

  let blob = await storage.getImageBlob(entry.key);
  if (!blob && entry.fallbackDataUrl) {
    try {
      blob = storage.dataUrlToBlob(entry.fallbackDataUrl);
    } catch {
      blob = null;
    }
  }
  if (!blob) return null;

  // 若舊圖未經壓縮而超過 450KB，先自動壓縮確保遠低於 Firestore 1MB 單筆上限
  if (blob.size > 450 * 1024 && typeof storage.compressImageToBlob === 'function') {
    try {
      blob = await storage.compressImageToBlob(blob, { maxEdge: 1600, targetBytes: 300 * 1024 });
    } catch (err) {
      console.warn('[CloudSync] 圖片再壓縮失敗，改用原 Blob：', entry.key, err);
    }
  }

  let dataUrl = await storage.blobToDataUrl(blob);
  if (dataUrl.length > MAX_CLOUD_IMAGE_DATAURL_CHARS && typeof storage.compressImageToBlob === 'function') {
    try {
      blob = await storage.compressImageToBlob(blob, { maxEdge: 1200, targetBytes: 220 * 1024 });
      dataUrl = await storage.blobToDataUrl(blob);
    } catch {}
  }

  if (!dataUrl || dataUrl.length > MAX_CLOUD_IMAGE_DATAURL_CHARS) {
    console.warn('[CloudSync] 圖片壓縮後仍超過 Firestore 單筆安全上限，略過：', entry.key);
    return { oversized: true };
  }

  return {
    imageRef: entry.key,
    tripId: entry.tripId,
    resourceId: entry.resourceId,
    type: entry.type,
    mimeType: blob.type || 'image/jpeg',
    size: blob.size || 0,
    dataUrl,
    updatedAt: nowTs,
  };
}

async function syncImagesToCloud(rawStore, { silent = false, prevCloudManifest = null } = {}) {
  const uid = currentUser?.uid;
  const entries = collectStoreImageRefs(rawStore);
  const currentKeySet = new Set(entries.map((e) => e.key));
  const syncedSet = readSyncedImageSet(uid);

  if (Array.isArray(prevCloudManifest)) {
    prevCloudManifest.forEach((k) => {
      if (typeof k === 'string' && k) syncedSet.add(k);
    });
  }

  const toUpload = entries.filter((e) => !syncedSet.has(e.key));
  let uploaded = 0;
  let skippedMissingLocal = 0;
  let oversized = 0;
  let failed = 0;
  let permissionDenied = false;
  const nowTs = Date.now();

  if (toUpload.length > 0) {
    let doneCount = 0;
    await runWithConcurrency(toUpload, IMAGE_SYNC_CONCURRENCY, async (entry) => {
      if (permissionDenied) return;
      try {
        const docPayload = await prepareImagePayloadForCloud(entry, nowTs);
        if (!docPayload) {
          skippedMissingLocal++;
          return;
        }
        if (docPayload.oversized) {
          oversized++;
          return;
        }
        const imgRef = getUserImageDocRef(entry.key);
        if (!imgRef) return;
        await sdkModules.fsMod.setDoc(imgRef, docPayload);
        syncedSet.add(entry.key);
        uploaded++;
      } catch (err) {
        if (err?.code === 'permission-denied') {
          permissionDenied = true;
          console.warn('[CloudSync] 圖片子集合權限被拒（users/{uid}/images）：', err);
        } else {
          failed++;
          console.warn('[CloudSync] 單張圖片上傳失敗：', entry.key, err);
        }
      } finally {
        doneCount++;
        if (!silent && !permissionDenied) {
          setStatusMessage(`正在上傳圖片至雲端（${doneCount} / ${toUpload.length}）...`);
        }
      }
    });
  }

  // 清理已於本機刪除的雲端孤兒圖片（背景執行，不影響主流程）
  const orphanKeys = Array.isArray(prevCloudManifest)
    ? prevCloudManifest.filter((k) => typeof k === 'string' && k && !currentKeySet.has(k))
    : [];

  if (orphanKeys.length > 0 && !permissionDenied) {
    await runWithConcurrency(orphanKeys, IMAGE_SYNC_CONCURRENCY, async (oldKey) => {
      try {
        const oldRef = getUserImageDocRef(oldKey);
        if (oldRef) await sdkModules.fsMod.deleteDoc(oldRef);
        syncedSet.delete(oldKey);
      } catch (err) {
        console.warn('[CloudSync] 清理雲端孤兒圖片略過：', oldKey, err?.code || err?.message);
      }
    });
  }

  const confirmedCloudManifest = entries
    .map((e) => e.key)
    .filter((k) => syncedSet.has(k));

  writeSyncedImageSet(uid, new Set(confirmedCloudManifest));
  lastKnownCloudImageManifest = confirmedCloudManifest;

  return {
    total: entries.length,
    uploaded,
    skippedMissingLocal,
    oversized,
    failed,
    deletedOrphans: orphanKeys.length,
    permissionDenied,
    cloudManifest: confirmedCloudManifest,
  };
}

async function syncImagesFromCloud(cloudStore, cloudImageManifest = null) {
  const storage = window.TravelStorage;
  const uid = currentUser?.uid;
  if (!storage || !uid) return { downloaded: 0, alreadyLocal: 0, missingCloud: 0, failed: 0, permissionDenied: false };

  const entries = collectStoreImageRefs(cloudStore);
  if (entries.length === 0) {
    writeSyncedImageSet(uid, new Set());
    return { downloaded: 0, alreadyLocal: 0, missingCloud: 0, failed: 0, permissionDenied: false };
  }

  const cloudSet = Array.isArray(cloudImageManifest) ? new Set(cloudImageManifest) : null;
  const syncedSet = readSyncedImageSet(uid);
  if (cloudSet) {
    cloudSet.forEach((k) => syncedSet.add(k));
  }

  // 先檢查哪些圖片在本機 IndexedDB 缺漏
  const missingLocal = [];
  let alreadyLocal = 0;
  for (const entry of entries) {
    const localBlob = await storage.getImageBlob(entry.key);
    if (localBlob) {
      alreadyLocal++;
    } else if (!cloudSet || cloudSet.has(entry.key)) {
      missingLocal.push(entry);
    }
  }

  let downloaded = 0;
  let missingCloud = 0;
  let failed = 0;
  let permissionDenied = false;

  if (missingLocal.length > 0) {
    let doneCount = 0;
    setStatusMessage(`文字已同步，正在下載跨裝置圖片（0 / ${missingLocal.length}）...`);
    await runWithConcurrency(missingLocal, IMAGE_SYNC_CONCURRENCY, async (entry) => {
      if (permissionDenied) return;
      try {
        const imgRef = getUserImageDocRef(entry.key);
        if (!imgRef) return;
        const snap = await sdkModules.fsMod.getDoc(imgRef);
        if (!snap.exists()) {
          missingCloud++;
          return;
        }
        const data = snap.data();
        if (!data?.dataUrl || typeof data.dataUrl !== 'string') {
          missingCloud++;
          return;
        }
        const blob = storage.dataUrlToBlob(data.dataUrl);
        await storage.saveImageByKey(entry.key, blob, {
          tripId: data.tripId || entry.tripId,
          resourceId: data.resourceId || entry.resourceId,
          type: data.type || entry.type,
          mimeType: data.mimeType || blob.type,
        });
        syncedSet.add(entry.key);
        downloaded++;
      } catch (err) {
        if (err?.code === 'permission-denied') {
          permissionDenied = true;
          console.warn('[CloudSync] 下載圖片子集合權限被拒：', err);
        } else {
          failed++;
          console.warn('[CloudSync] 單張圖片下載失敗：', entry.key, err);
        }
      } finally {
        doneCount++;
        if (!permissionDenied) {
          setStatusMessage(`正在下載跨裝置圖片（${doneCount} / ${missingLocal.length}）...`);
        }
      }
    });
  }

  writeSyncedImageSet(uid, syncedSet);
  lastKnownCloudImageManifest = Array.from(syncedSet);

  return {
    total: entries.length,
    downloaded,
    alreadyLocal,
    missingCloud,
    failed,
    permissionDenied,
  };
}

function readReminderSettingsForCloud() {
  try {
    const raw = localStorage.getItem(REMINDER_SETTINGS_KEY);
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
}

function applyReminderSettingsFromCloud(settings) {
  if (!settings || typeof settings !== 'object') return;
  try {
    localStorage.setItem(REMINDER_SETTINGS_KEY, JSON.stringify(settings));
    window.TravelReminders?.refresh?.();
  } catch {}
}

// ==================== LAZY FIREBASE MODULAR V10+ LOADER ====================
async function loadFirebaseSdk() {
  if (sdkModules) return sdkModules;
  const base = `https://www.gstatic.com/firebasejs/${FIREBASE_VERSION}`;
  const [appMod, authMod, fsMod] = await Promise.all([
    import(`${base}/firebase-app.js`),
    import(`${base}/firebase-auth.js`),
    import(`${base}/firebase-firestore.js`),
  ]);
  sdkModules = { appMod, authMod, fsMod };
  return sdkModules;
}

async function ensureFirebaseInitialized(forceReinit = false) {
  const cfg = getEffectiveFirebaseConfig();
  if (!cfg) {
    renderCloudUi();
    return false;
  }

  if (firebaseApp && firebaseAuth && firebaseDb && !forceReinit) {
    return true;
  }

  if (!navigator.onLine) {
    setStatusMessage('目前處於離線狀態，已維持本機離線模式。');
    renderCloudUi();
    return false;
  }

  try {
    const { appMod, authMod, fsMod } = await loadFirebaseSdk();
    if (unsubscribeAuth) {
      unsubscribeAuth();
      unsubscribeAuth = null;
    }
    if (forceReinit && firebaseApp) {
      try {
        await appMod.deleteApp(firebaseApp);
      } catch {}
      firebaseApp = null;
      firebaseAuth = null;
      firebaseDb = null;
    }

    const existingApps = appMod.getApps();
    firebaseApp = existingApps.length > 0 ? existingApps[0] : appMod.initializeApp(cfg);
    firebaseAuth = authMod.getAuth(firebaseApp);
    firebaseDb = fsMod.getFirestore(firebaseApp);

    // 處理手機瀏覽器重導向登入回傳結果
    authMod.getRedirectResult(firebaseAuth).catch((err) => {
      if (err?.code && err.code !== 'auth/no-auth-event') {
        console.warn('[CloudSync] Redirect sign-in notice:', err.code);
      }
    });

    unsubscribeAuth = authMod.onAuthStateChanged(firebaseAuth, (user) => {
      const prevUid = currentUser?.uid || null;
      currentUser = user || null;
      pendingCloudDownload = null;
      if ((currentUser?.uid || null) !== prevUid) {
        cloudManifestVerifiedForUid = null;
        lastKnownCloudImageManifest = null;
      }
      renderCloudUi();
      renderShareModalState();

      // 剛登入成功時，在背景檢查雲端是否有較新版本（不自動覆蓋本機，只做溫和提示）
      if (currentUser && currentUser.uid !== prevUid) {
        checkCloudVersionHint();
      }
    });

    renderCloudUi();
    return true;
  } catch (err) {
    console.error('[CloudSync] Firebase 初始化失敗：', err);
    setStatusMessage(`無法連線 Firebase：${err?.message || '請檢查網路與專案設定'}`);
    renderCloudUi();
    return false;
  }
}

function getUserMainDocRef() {
  if (!firebaseDb || !currentUser || !sdkModules) return null;
  return sdkModules.fsMod.doc(firebaseDb, 'users', currentUser.uid, 'travelData', 'main');
}

// ==================== SYNC OPERATIONS ====================
async function checkCloudVersionHint() {
  if (!currentUser || !navigator.onLine) return;
  try {
    const ref = getUserMainDocRef();
    if (!ref) return;
    const snap = await sdkModules.fsMod.getDoc(ref);
    if (!snap.exists()) {
      cloudManifestVerifiedForUid = currentUser.uid;
      lastKnownCloudImageManifest = [];
      setStatusMessage('雲端尚無備份，點擊「立即上傳」即可建立跨裝置同步檔。');
      return;
    }
    const data = snap.data();
    cloudManifestVerifiedForUid = currentUser.uid;
    lastKnownCloudImageManifest = Array.isArray(data?.imageManifest) ? data.imageManifest : [];
    const cloudTs = Number(data?.updatedAt) || 0;
    const localTs = app()?.getLocalUpdatedAt?.() || 0;
    if (cloudTs > localTs + 2000) {
      setStatusMessage(`偵測到雲端有較新資料（${formatDateTime(cloudTs)}），可點「從雲端同步」更新本機。`);
      app()?.showToast?.('偵測到雲端有較新行程資料，可點右上角「雲端」同步至本機', 'info');
    } else {
      setStatusMessage('已登入 Google 帳號，雲端連線正常。');
    }
  } catch (err) {
    console.warn('[CloudSync] 檢查雲端版本失敗：', err);
  }
}

async function uploadToCloud({ silent = false } = {}) {
  if (!currentUser) {
    if (!silent) app()?.showToast?.('請先登入 Google 帳號', 'error');
    return false;
  }
  if (!navigator.onLine) {
    if (!silent) app()?.showToast?.('目前離線中，恢復連線後再上傳', 'info');
    return false;
  }
  if (isSyncBusy) return false;

  isSyncBusy = true;
  updateHeaderIndicator('syncing');
  setSyncButtonsDisabled(true);
  if (!silent) setStatusMessage('正在上傳旅程資料與圖片至雲端...');

  try {
    const ref = getUserMainDocRef();
    const rawStore = app().getStore();
    const sanitizedStore = sanitizeStoreForCloud(rawStore);
    const reminderSettings = readReminderSettingsForCloud();
    const nowTs = Date.now();

    // 每次會話首次上傳時先讀取雲端現有 imageManifest（1 次讀取），避免重複上傳已存在圖片並可正確清理孤兒圖
    if (cloudManifestVerifiedForUid !== currentUser.uid) {
      try {
        const existingSnap = await sdkModules.fsMod.getDoc(ref);
        lastKnownCloudImageManifest = existingSnap.exists() && Array.isArray(existingSnap.data()?.imageManifest)
          ? existingSnap.data().imageManifest
          : [];
        cloudManifestVerifiedForUid = currentUser.uid;
      } catch (err) {
        console.warn('[CloudSync] 讀取雲端圖片清單略過：', err?.code || err?.message);
      }
    }

    // 1. 增量同步壓縮圖片至 users/{uid}/images/{docId}
    const imgResult = await syncImagesToCloud(rawStore, {
      silent,
      prevCloudManifest: lastKnownCloudImageManifest,
    });

    // 2. 上傳輕量主檔（含最新 imageManifest）
    const payload = {
      schemaVersion: CLOUD_SCHEMA_VERSION,
      updatedAt: nowTs,
      tripCount: Array.isArray(sanitizedStore.trips) ? sanitizedStore.trips.length : 0,
      imageManifest: imgResult.cloudManifest,
      store: sanitizedStore,
      reminderSettings,
    };

    const approxBytes = new Blob([JSON.stringify(payload)]).size;
    if (approxBytes > MAX_FIRESTORE_BYTES) {
      throw new Error(`同步資料體積（${Math.round(approxBytes / 1024)} KB）接近 Firestore 1MB 上限，請先精簡過長文字或刪除舊旅程。`);
    }

    await sdkModules.fsMod.setDoc(ref, payload);
    saveLastSyncMeta('upload', nowTs);

    const kbText = `${Math.max(1, Math.round(approxBytes / 1024))} KB`;
    if (imgResult.permissionDenied) {
      setStatusMessage(
        `文字資料已上傳（${kbText}），但圖片子集合權限不足：請於 Firestore Rules 開放 users/{userId}/images/{imageId} 讀寫。`
      );
      if (!silent) {
        app()?.showToast?.('文字已上傳，請更新 Firestore Rules 以啟用圖片同步', 'info');
      }
    } else {
      const imgSummary =
        imgResult.uploaded > 0
          ? `，新增同步 ${imgResult.uploaded} 張圖片（雲端共 ${imgResult.cloudManifest.length} 張）`
          : imgResult.cloudManifest.length > 0
            ? `（雲端共 ${imgResult.cloudManifest.length} 張圖片皆已最新）`
            : '';
      const warnSuffix =
        imgResult.oversized > 0 || imgResult.failed > 0
          ? `；另有 ${imgResult.oversized + imgResult.failed} 張略過`
          : '';
      setStatusMessage(`已安全上傳至您的專屬雲端（${kbText}${imgSummary}${warnSuffix}）`);
      if (!silent) {
        app()?.showToast?.(
          imgResult.uploaded > 0
            ? `雲端同步完成！已上傳 ${imgResult.uploaded} 張新圖片`
            : '雲端同步上傳完成！',
          'success'
        );
      }
    }
    renderCloudUi();
    return true;
  } catch (err) {
    console.error('[CloudSync] 上傳失敗：', err);
    const msg =
      err?.code === 'permission-denied'
        ? 'Firestore 權限被拒，請確認 Security Rules 與登入帳號 UID 是否正確。'
        : err?.message || '上傳失敗，請稍後重試。';
    setStatusMessage(msg);
    if (!silent) app()?.showToast?.(msg, 'error');
    return false;
  } finally {
    isSyncBusy = false;
    setSyncButtonsDisabled(false);
    updateHeaderIndicator(currentUser ? 'online' : 'offline');
  }
}

async function prepareDownloadFromCloud() {
  if (!currentUser) {
    app()?.showToast?.('請先登入 Google 帳號', 'error');
    return;
  }
  if (!navigator.onLine) {
    app()?.showToast?.('目前處於離線狀態，無法讀取雲端資料', 'error');
    return;
  }
  if (isSyncBusy) return;

  isSyncBusy = true;
  updateHeaderIndicator('syncing');
  setSyncButtonsDisabled(true);
  setStatusMessage('正在讀取雲端最新紀錄並比對時間...');

  try {
    const ref = getUserMainDocRef();
    const snap = await sdkModules.fsMod.getDoc(ref);
    if (!snap.exists()) {
      setStatusMessage('雲端尚未建立資料，請先在已有資料的裝置點擊「立即上傳」。');
      app()?.showToast?.('雲端尚無可同步的資料', 'info');
      return;
    }

    const data = snap.data();
    if (!data?.store || !Array.isArray(data.store.trips)) {
      throw new Error('雲端資料格式異常，已取消覆蓋以保護本機資料。');
    }

    const cloudTs = Number(data.updatedAt) || 0;
    const localTs = app()?.getLocalUpdatedAt?.() || 0;
    const cloudTrips = data.store.trips.length;
    const localTrips = app()?.getStore?.()?.trips?.length || 0;
    const cloudSchemaVersion = Number(data.schemaVersion) || 1;
    const cloudImageManifest = Array.isArray(data.imageManifest) ? data.imageManifest : null;
    const cloudImgCount = cloudImageManifest
      ? cloudImageManifest.length
      : collectStoreImageRefs(data.store).length;

    cloudManifestVerifiedForUid = currentUser.uid;
    lastKnownCloudImageManifest = cloudImageManifest || [];

    pendingCloudDownload = {
      store: data.store,
      reminderSettings: data.reminderSettings || null,
      updatedAt: cloudTs,
      schemaVersion: cloudSchemaVersion,
      imageManifest: cloudImageManifest,
    };

    const compareEl = document.getElementById('cloud-download-compare-text');
    const confirmBox = document.getElementById('cloud-download-confirm-box');
    const localIsNewer = localTs > cloudTs && cloudTs > 0;

    if (compareEl) {
      compareEl.innerHTML = `
        <div>• 雲端版本：<strong>${formatDateTime(cloudTs)}</strong>（共 ${cloudTrips} 趟旅程${cloudImgCount > 0 ? `・${cloudImgCount} 張圖片` : ''}）</div>
        <div>• 本機版本：<strong>${formatDateTime(localTs)}</strong>（共 ${localTrips} 趟旅程）</div>
        ${
          localIsNewer
            ? '<div class="mt-1 text-forest-rose-dark font-semibold">⚠️ 注意：本機修改時間比雲端更新，覆蓋將會遺失本機尚未上傳的變更。</div>'
            : '<div class="mt-1 text-forest-sage-dark">確認後將同步文字資料，並自動下載本機缺漏的跨裝置圖片至離線快取。</div>'
        }
      `;
    }
    confirmBox?.classList.remove('hidden');
    setStatusMessage('請先核對下方版本時間，再確認是否覆蓋本機資料。');
  } catch (err) {
    console.error('[CloudSync] 讀取雲端失敗：', err);
    const msg =
      err?.code === 'permission-denied'
        ? 'Firestore 權限被拒，請確認 Security Rules 設定。'
        : err?.message || '讀取雲端資料失敗';
    setStatusMessage(msg);
    app()?.showToast?.(msg, 'error');
  } finally {
    isSyncBusy = false;
    setSyncButtonsDisabled(false);
    updateHeaderIndicator(currentUser ? 'online' : 'offline');
  }
}

async function confirmApplyCloudDownload() {
  if (!pendingCloudDownload || isSyncBusy) return;
  const { store: cloudStore, reminderSettings, updatedAt, schemaVersion, imageManifest } = pendingCloudDownload;
  pendingCloudDownload = null;
  document.getElementById('cloud-download-confirm-box')?.classList.add('hidden');

  isSyncBusy = true;
  updateHeaderIndicator('syncing');
  setSyncButtonsDisabled(true);

  try {
    // 1. 立即套用文字資料，讓畫面先更新
    app()?.applyCloudStore?.(cloudStore, updatedAt || Date.now(), {
      trustCloudImageDeletions: Number(schemaVersion) >= 2,
    });
    if (reminderSettings) applyReminderSettingsFromCloud(reminderSettings);

    // 2. 增量下載本機 IndexedDB 缺漏的圖片
    const imgResult = await syncImagesFromCloud(cloudStore, imageManifest);
    saveLastSyncMeta('download', Date.now());

    // 若有新下載圖片，重新渲染各頁籤以載入剛寫入 IndexedDB 的圖片
    if (imgResult.downloaded > 0) {
      app()?.renderAll?.();
      window.TravelVouchers?.render?.();
      window.TravelJournal?.render?.();
      app()?.refreshStorageWarning?.();
    }

    if (imgResult.permissionDenied) {
      setStatusMessage('文字已同步完成，但無法讀取雲端圖片：請確認 Firestore Rules 已開放 users/{userId}/images/{imageId}。');
      app()?.showToast?.('文字已同步，請檢查 Firestore 圖片子集合權限', 'info');
    } else if (imgResult.downloaded > 0) {
      setStatusMessage(`已同步最新旅程資料，並下載 ${imgResult.downloaded} 張跨裝置圖片至本機離線快取！`);
      app()?.showToast?.(`同步完成！已下載 ${imgResult.downloaded} 張圖片`, 'success');
    } else {
      setStatusMessage('已成功將雲端最新資料同步至本機！');
      app()?.showToast?.('已從雲端同步最新旅程資料', 'success');
    }
    renderCloudUi();
  } catch (err) {
    console.error('[CloudSync] 套用雲端資料失敗：', err);
    setStatusMessage(err?.message || '套用雲端資料時發生錯誤');
    app()?.showToast?.('同步圖片時發生部分錯誤，請稍後重試', 'error');
  } finally {
    isSyncBusy = false;
    setSyncButtonsDisabled(false);
    updateHeaderIndicator(currentUser ? 'online' : 'offline');
  }
}

function notifyLocalChange() {
  if (app()?.isShareReadOnlyMode?.()) return;
  if (!currentUser || !isAutoSyncEnabled() || !navigator.onLine) return;
  clearTimeout(autoUploadTimer);
  autoUploadTimer = setTimeout(() => {
    uploadToCloud({ silent: true });
  }, 3500);
}

// ==================== AUTH ACTIONS ====================
async function handleGoogleLogin() {
  const ready = await ensureFirebaseInitialized();
  if (!ready || !firebaseAuth || !sdkModules) {
    app()?.showToast?.('請先完成 Firebase 專案設定再登入', 'error');
    const details = document.getElementById('cloud-firebase-config-details');
    if (details) details.open = true;
    return;
  }

  const loginBtn = document.getElementById('btn-cloud-google-login');
  if (loginBtn) loginBtn.disabled = true;
  setStatusMessage('正在開啟 Google 登入視窗...');

  try {
    const provider = new sdkModules.authMod.GoogleAuthProvider();
    provider.setCustomParameters({ prompt: 'select_account' });
    await sdkModules.authMod.signInWithPopup(firebaseAuth, provider);
    app()?.showToast?.('已成功登入 Google 帳號！', 'success');
  } catch (err) {
    // 手機瀏覽器若阻擋彈窗，自動改用同頁重導向登入
    if (
      err?.code === 'auth/popup-blocked' ||
      err?.code === 'auth/operation-not-supported-in-this-environment'
    ) {
      const provider = new sdkModules.authMod.GoogleAuthProvider();
      await sdkModules.authMod.signInWithRedirect(firebaseAuth, provider);
      return;
    }
    if (err?.code !== 'auth/popup-closed-by-user') {
      console.error('[CloudSync] Google 登入失敗：', err);
      const msg =
        err?.code === 'auth/unauthorized-domain'
          ? '此網域尚未加入 Firebase Authentication 授權網域，請至控制台新增 GitHub Pages 網域。'
          : err?.message || 'Google 登入失敗';
      setStatusMessage(msg);
      app()?.showToast?.(msg, 'error');
    }
  } finally {
    if (loginBtn) loginBtn.disabled = false;
  }
}

async function handleLogout() {
  if (!firebaseAuth || !sdkModules) return;
  clearTimeout(autoUploadTimer);
  pendingCloudDownload = null;
  try {
    await sdkModules.authMod.signOut(firebaseAuth);
    app()?.showToast?.('已登出 Google 帳號（本機離線資料仍完整保留）', 'info');
  } catch (err) {
    app()?.showToast?.(err?.message || '登出失敗', 'error');
  }
}

// ==================== UI RENDERING & MODAL ====================
function setStatusMessage(msg) {
  const el = document.getElementById('cloud-sync-status-text');
  if (el && msg) el.textContent = msg;
}

function setSyncButtonsDisabled(disabled) {
  const upBtn = document.getElementById('btn-cloud-upload');
  const downBtn = document.getElementById('btn-cloud-download');
  if (upBtn) upBtn.disabled = disabled;
  if (downBtn) downBtn.disabled = disabled;
}

function updateHeaderIndicator(state) {
  const dot = document.getElementById('cloud-sync-dot');
  const label = document.getElementById('cloud-sync-btn-label');
  if (!dot || !label) return;

  if (state === 'syncing') {
    dot.className = 'w-2 h-2 rounded-full bg-forest-ochre animate-pulse shrink-0';
    label.textContent = '同步中';
  } else if (state === 'online') {
    dot.className = 'w-2 h-2 rounded-full bg-forest-sage shrink-0';
    label.textContent = '已同步';
  } else {
    dot.className = 'w-2 h-2 rounded-full bg-cream-300 shrink-0';
    label.textContent = '雲端';
  }
}

function renderCloudUi() {
  const hasConfig = Boolean(getEffectiveFirebaseConfig());
  const missingBanner = document.getElementById('cloud-config-missing-banner');
  const signedOutEl = document.getElementById('cloud-auth-signed-out');
  const signedInEl = document.getElementById('cloud-auth-signed-in');
  const confirmBox = document.getElementById('cloud-download-confirm-box');

  if (missingBanner) missingBanner.classList.toggle('hidden', hasConfig);

  if (currentUser) {
    signedOutEl?.classList.add('hidden');
    signedInEl?.classList.remove('hidden');

    const avatarEl = document.getElementById('cloud-user-avatar');
    const nameEl = document.getElementById('cloud-user-name');
    const emailEl = document.getElementById('cloud-user-email');
    const uidEl = document.getElementById('cloud-user-uid');
    if (avatarEl) {
      avatarEl.src =
        currentUser.photoURL ||
        'data:image/svg+xml;utf8,<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 40 40"><rect width="40" height="40" fill="%23E6EDE8"/><text x="50%25" y="56%25" dominant-baseline="middle" text-anchor="middle" font-size="18">👤</text></svg>';
    }
    if (nameEl) nameEl.textContent = currentUser.displayName || 'Google 使用者';
    if (emailEl) emailEl.textContent = currentUser.email || '';
    if (uidEl) uidEl.textContent = currentUser.uid || '--';

    const lastMeta = getLastSyncMeta();
    const lastSyncEl = document.getElementById('cloud-last-sync-time');
    if (lastSyncEl) {
      const dirLabel = lastMeta?.direction === 'upload' ? '上傳' : lastMeta?.direction === 'download' ? '下載' : '';
      lastSyncEl.textContent = lastMeta?.ts
        ? `最後同步：${formatDateTime(lastMeta.ts)}（${dirLabel}）`
        : '最後同步：尚未同步';
    }

    const autoToggle = document.getElementById('toggle-cloud-autosync');
    if (autoToggle) autoToggle.checked = isAutoSyncEnabled();
    updateHeaderIndicator(isSyncBusy ? 'syncing' : 'online');
  } else {
    signedOutEl?.classList.remove('hidden');
    signedInEl?.classList.add('hidden');
    confirmBox?.classList.add('hidden');
    updateHeaderIndicator('offline');
  }
}

function openCloudSyncModal() {
  const modal = document.getElementById('cloud-sync-modal');
  if (!modal) return;

  const overrideCfg = readLocalConfigOverride();
  const cfgInput = document.getElementById('cloud-firebase-config-input');
  if (cfgInput && overrideCfg) {
    cfgInput.value = JSON.stringify(overrideCfg, null, 2);
  }
  const details = document.getElementById('cloud-firebase-config-details');
  if (details && !getEffectiveFirebaseConfig()) {
    details.open = true;
  }

  renderCloudUi();
  modal.classList.remove('hidden');
  modal.classList.add('flex');

  if (getEffectiveFirebaseConfig() && !firebaseApp) {
    ensureFirebaseInitialized();
  }
}

function closeCloudSyncModal() {
  const modal = document.getElementById('cloud-sync-modal');
  if (!modal) return;
  pendingCloudDownload = null;
  document.getElementById('cloud-download-confirm-box')?.classList.add('hidden');
  modal.classList.add('hidden');
  modal.classList.remove('flex');
}

// ==================== EVENT BINDINGS ====================
function bindEvents() {
  document.getElementById('btn-open-cloud-sync')?.addEventListener('click', openCloudSyncModal);
  document.getElementById('btn-close-cloud-sync-modal')?.addEventListener('click', closeCloudSyncModal);

  document.getElementById('btn-cloud-google-login')?.addEventListener('click', handleGoogleLogin);
  document.getElementById('btn-cloud-logout')?.addEventListener('click', handleLogout);
  document.getElementById('btn-cloud-upload')?.addEventListener('click', () => uploadToCloud({ silent: false }));
  document.getElementById('btn-cloud-download')?.addEventListener('click', prepareDownloadFromCloud);
  document.getElementById('btn-confirm-cloud-download')?.addEventListener('click', confirmApplyCloudDownload);
  document.getElementById('btn-cancel-cloud-download')?.addEventListener('click', () => {
    pendingCloudDownload = null;
    document.getElementById('cloud-download-confirm-box')?.classList.add('hidden');
    setStatusMessage('已取消覆蓋，保留本機資料。');
  });

  document.getElementById('toggle-cloud-autosync')?.addEventListener('change', (e) => {
    setAutoSyncEnabled(Boolean(e.target.checked));
    app()?.showToast?.(e.target.checked ? '已開啟自動雲端上傳' : '已暫停自動上傳（可隨時手動同步）', 'info');
  });

  document.getElementById('btn-copy-cloud-uid')?.addEventListener('click', async () => {
    const uid = currentUser?.uid;
    if (!uid) return;
    try {
      await navigator.clipboard.writeText(uid);
      app()?.showToast?.('已複製您的 Google UID，可用於 Firestore Rules 白名單', 'success');
    } catch {
      app()?.showToast?.('複製失敗，請手動選取複製 UID', 'error');
    }
  });

  document.getElementById('btn-save-firebase-config')?.addEventListener('click', async () => {
    const raw = document.getElementById('cloud-firebase-config-input')?.value || '';
    const parsed = parseFirebaseConfigText(raw);
    if (!parsed) {
      app()?.showToast?.('設定格式不完整，請確認包含 apiKey、authDomain、projectId 與 appId', 'error');
      return;
    }
    try {
      localStorage.setItem(CONFIG_STORAGE_KEY, JSON.stringify(parsed));
    } catch {}
    app()?.showToast?.('已套用 Firebase 專案設定，正在連線...', 'success');
    await ensureFirebaseInitialized(true);
  });

  document.getElementById('btn-clear-firebase-config')?.addEventListener('click', () => {
    try {
      localStorage.removeItem(CONFIG_STORAGE_KEY);
    } catch {}
    const input = document.getElementById('cloud-firebase-config-input');
    if (input) input.value = '';
    app()?.showToast?.('已清除本機 Firebase 設定覆寫', 'info');
    renderCloudUi();
  });

  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') {
      const modal = document.getElementById('cloud-sync-modal');
      if (modal && !modal.classList.contains('hidden')) closeCloudSyncModal();
      const shareModal = document.getElementById('share-trip-modal');
      if (shareModal && !shareModal.classList.contains('hidden')) closeShareModal();
    }
  });

  // Read-Only Share Modal Bindings
  document.getElementById('btn-open-share-modal')?.addEventListener('click', openShareModal);
  document.getElementById('btn-close-share-modal')?.addEventListener('click', closeShareModal);
  document.getElementById('btn-cancel-share-modal')?.addEventListener('click', closeShareModal);
  document.getElementById('btn-share-signin')?.addEventListener('click', async () => {
    await handleGoogleLogin();
    renderShareModalState();
  });
  document.getElementById('btn-publish-share-trip')?.addEventListener('click', handlePublishShareClick);
  document.getElementById('btn-copy-share-link')?.addEventListener('click', handleCopyShareLink);
  document.getElementById('btn-revoke-share-trip')?.addEventListener('click', handleRevokeShareClick);
}

// ==================== READ-ONLY TRIP SHARE (sharedTrips/{shareId}) ====================
const SHARE_ID_REGEX = /^[A-Za-z0-9_-]{16,32}$/;
const SHARE_ID_ALPHABET = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789_-';
const SHARE_SNAPSHOT_CACHE_PREFIX = 'voyage_shared_snapshot_v1_';

function generateShareId(length = 20) {
  const bytes = new Uint8Array(length);
  if (window.crypto?.getRandomValues) {
    window.crypto.getRandomValues(bytes);
  } else {
    for (let i = 0; i < length; i++) bytes[i] = Math.floor(Math.random() * 256);
  }
  let out = '';
  for (let i = 0; i < length; i++) {
    out += SHARE_ID_ALPHABET[bytes[i] % SHARE_ID_ALPHABET.length];
  }
  return out;
}

function buildShareUrl(shareId) {
  const base = `${window.location.origin}${window.location.pathname}`;
  return `${base}?share=${encodeURIComponent(shareId)}`;
}

function readCachedSharedSnapshot(shareId) {
  try {
    const raw = localStorage.getItem(`${SHARE_SNAPSHOT_CACHE_PREFIX}${shareId}`);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    return parsed && parsed.trip ? parsed : null;
  } catch {
    return null;
  }
}

function writeCachedSharedSnapshot(shareId, payload) {
  try {
    localStorage.setItem(`${SHARE_SNAPSHOT_CACHE_PREFIX}${shareId}`, JSON.stringify(payload));
  } catch {}
}

function buildSanitizedShareTrip(trip, options = {}) {
  if (!trip || typeof trip !== 'object') return null;
  const includeExpenses = Boolean(options.includeExpenses);
  const includeJournal = Boolean(options.includeJournal);
  const includePacking = Boolean(options.includePacking);

  const cloned = JSON.parse(JSON.stringify(trip));
  // 絕不公開個人憑證（機票、QR Code、PNR、護照等）與作者分享中繼資料
  cloned.vouchers = [];
  delete cloned.shareId;
  delete cloned.shareOptions;
  delete cloned.shareUpdatedAt;

  // 行程景點：剝離本機參考圖片與大型 Base64，保留時間軸、地點座標、交通轉乘與備註
  if (Array.isArray(cloned.itinerary)) {
    cloned.itinerary = cloned.itinerary.map((spot) => {
      if (!spot || typeof spot !== 'object') return spot;
      const clean = { ...spot };
      delete clean.refImageRef;
      delete clean.refImageFallback;
      delete clean.includeRefInJournal;
      return clean;
    });
  } else {
    cloned.itinerary = [];
  }

  // 共用旅費（可選）
  if (!includeExpenses) {
    cloned.expenses = [];
    cloned.budget = 0;
  }

  // 行李清單（可選）
  if (!includePacking) {
    cloned.packing = [];
  }

  // 旅行手帳（可選：階段一僅保留文字與貼紙，剝離拍立得照片以避免體積膨脹）
  if (includeJournal && cloned.journal && typeof cloned.journal === 'object') {
    if (cloned.journal.days && typeof cloned.journal.days === 'object') {
      for (const dayKey of Object.keys(cloned.journal.days)) {
        const dObj = cloned.journal.days[dayKey];
        if (dObj && typeof dObj === 'object') {
          dObj.photos = [];
        }
      }
    }
    if (cloned.journal.cover && typeof cloned.journal.cover === 'object') {
      delete cloned.journal.cover.coverPhotoRef;
      delete cloned.journal.cover.coverPhotoDataUrl;
    }
  } else {
    cloned.journal = { days: {}, cover: {} };
  }

  return cloned;
}

function readShareOptionsFromModal() {
  return {
    includeExpenses: Boolean(document.getElementById('share-opt-expenses')?.checked),
    includeJournal: Boolean(document.getElementById('share-opt-journal')?.checked),
    includePacking: Boolean(document.getElementById('share-opt-packing')?.checked),
  };
}

function renderShareModalState() {
  const trip = app()?.getActiveTrip?.() || app()?.getState?.();
  const titleEl = document.getElementById('share-modal-trip-name');
  const authBox = document.getElementById('share-auth-required-box');
  const mainBody = document.getElementById('share-modal-controls-body');
  const linkBox = document.getElementById('share-active-link-box');
  const linkInput = document.getElementById('share-link-url-input');
  const metaEl = document.getElementById('share-link-updated-meta');
  const publishBtn = document.getElementById('btn-publish-share-trip');
  const revokeBtn = document.getElementById('btn-revoke-share-trip');

  if (titleEl) titleEl.textContent = trip?.title || '目前旅程';
  const signedIn = Boolean(currentUser);
  authBox?.classList.toggle('hidden', signedIn);
  mainBody?.classList.toggle('opacity-50', !signedIn);
  mainBody?.classList.toggle('pointer-events-none', !signedIn);
  if (publishBtn) publishBtn.disabled = !signedIn;

  const expChk = document.getElementById('share-opt-expenses');
  const jouChk = document.getElementById('share-opt-journal');
  const pakChk = document.getElementById('share-opt-packing');
  if (expChk) expChk.checked = Boolean(trip?.shareOptions?.includeExpenses);
  if (jouChk) jouChk.checked = Boolean(trip?.shareOptions?.includeJournal);
  if (pakChk) pakChk.checked = Boolean(trip?.shareOptions?.includePacking);

  const hasActiveShare = Boolean(trip?.shareId && SHARE_ID_REGEX.test(trip.shareId));
  linkBox?.classList.toggle('hidden', !hasActiveShare);
  revokeBtn?.classList.toggle('hidden', !hasActiveShare || !signedIn);

  if (hasActiveShare) {
    if (linkInput) linkInput.value = buildShareUrl(trip.shareId);
    if (metaEl) {
      const ts = Number(trip.shareUpdatedAt) || 0;
      metaEl.textContent = ts
        ? `上次發布：${new Date(ts).toLocaleString('zh-Hant', { hour12: false })}`
        : '已啟用唯讀分享連結';
    }
    if (publishBtn) publishBtn.textContent = '🔄 更新分享快照';
  } else {
    if (linkInput) linkInput.value = '';
    if (publishBtn) publishBtn.textContent = '🚀 產生唯讀分享連結';
  }
}

function openShareModal() {
  if (app()?.isShareReadOnlyMode?.()) return;
  const modal = document.getElementById('share-trip-modal');
  if (!modal) return;
  renderShareModalState();
  modal.classList.remove('hidden');
  modal.classList.add('flex');
}

function closeShareModal() {
  const modal = document.getElementById('share-trip-modal');
  if (!modal) return;
  modal.classList.add('hidden');
  modal.classList.remove('flex');
}

async function handlePublishShareClick() {
  const trip = app()?.getActiveTrip?.() || app()?.getState?.();
  if (!trip) return;
  if (!currentUser) {
    app()?.showToast?.('請先登入 Google 帳號才能發布唯讀分享連結', 'info');
    return;
  }
  const ready = await ensureFirebaseInitialized();
  if (!ready || !firebaseDb || !sdkModules) {
    app()?.showToast?.('無法連線至雲端服務，請稍後再試', 'error');
    return;
  }

  const publishBtn = document.getElementById('btn-publish-share-trip');
  const prevLabel = publishBtn?.textContent || '';
  if (publishBtn) {
    publishBtn.disabled = true;
    publishBtn.textContent = '⏳ 正在發布快照...';
  }

  try {
    const options = readShareOptionsFromModal();
    const sanitizedTrip = buildSanitizedShareTrip(trip, options);
    const shareId = trip.shareId && SHARE_ID_REGEX.test(trip.shareId) ? trip.shareId : generateShareId(20);
    const updatedAt = Date.now();
    const payload = {
      schemaVersion: 1,
      ownerUid: currentUser.uid,
      tripId: String(trip.id || ''),
      tripTitle: String(trip.title || '未命名旅程').slice(0, 120),
      updatedAt,
      options,
      trip: sanitizedTrip,
    };

    const approxBytes = new Blob([JSON.stringify(payload)]).size;
    if (approxBytes > MAX_FIRESTORE_BYTES) {
      app()?.showToast?.('此旅程文字資料過大（超過 900KB），請取消勾選手帳或精簡備註後再試', 'error');
      return;
    }

    const ref = sdkModules.fsMod.doc(firebaseDb, 'sharedTrips', shareId);
    await sdkModules.fsMod.setDoc(ref, payload);

    trip.shareId = shareId;
    trip.shareOptions = options;
    trip.shareUpdatedAt = updatedAt;
    app()?.saveState?.();
    renderShareModalState();

    const shareUrl = buildShareUrl(shareId);
    try {
      await navigator.clipboard.writeText(shareUrl);
      app()?.showToast?.('已發布唯讀分享快照，並自動複製連結 📋', 'success');
    } catch {
      app()?.showToast?.('已發布唯讀分享快照，請點擊上方按鈕複製連結', 'success');
    }
  } catch (err) {
    console.error('[CloudSync] 發布分享快照失敗：', err);
    const isPermErr = String(err?.code || '').includes('permission-denied');
    app()?.showToast?.(
      isPermErr
        ? '權限不足：請先將專案內 firestore.rules 更新至 Firebase Console'
        : `發布失敗：${err?.message || '請檢查網路連線'}`,
      'error'
    );
  } finally {
    if (publishBtn) {
      publishBtn.disabled = !currentUser;
      if (publishBtn.textContent.includes('正在發布')) publishBtn.textContent = prevLabel;
    }
    renderShareModalState();
  }
}

async function handleCopyShareLink() {
  const input = document.getElementById('share-link-url-input');
  const url = input?.value?.trim();
  if (!url) return;
  try {
    await navigator.clipboard.writeText(url);
    app()?.showToast?.('已複製唯讀分享連結，可直接傳給旅伴 📋', 'success');
  } catch {
    input?.select?.();
    app()?.showToast?.('已選取連結，請手動複製', 'info');
  }
}

async function handleRevokeShareClick() {
  const trip = app()?.getActiveTrip?.() || app()?.getState?.();
  if (!trip?.shareId || !currentUser) return;
  const ready = await ensureFirebaseInitialized();
  if (!ready || !firebaseDb || !sdkModules) {
    app()?.showToast?.('無法連線至雲端服務，請稍後再試', 'error');
    return;
  }

  const revokeBtn = document.getElementById('btn-revoke-share-trip');
  if (revokeBtn) revokeBtn.disabled = true;

  try {
    const ref = sdkModules.fsMod.doc(firebaseDb, 'sharedTrips', trip.shareId);
    await sdkModules.fsMod.deleteDoc(ref);
    delete trip.shareId;
    delete trip.shareOptions;
    delete trip.shareUpdatedAt;
    app()?.saveState?.();
    renderShareModalState();
    app()?.showToast?.('已停用並刪除分享快照，舊連結已立即失效', 'info');
  } catch (err) {
    console.error('[CloudSync] 停用分享失敗：', err);
    app()?.showToast?.(`停用分享失敗：${err?.message || '請稍後再試'}`, 'error');
  } finally {
    if (revokeBtn) revokeBtn.disabled = false;
  }
}

async function fetchSharedTrip(shareId) {
  if (!shareId || !SHARE_ID_REGEX.test(shareId)) {
    return { ok: false, reason: '分享連結格式無效' };
  }

  const cached = readCachedSharedSnapshot(shareId);
  if (!navigator.onLine) {
    if (cached) return { ok: true, data: cached, fromCache: true };
    return { ok: false, reason: '目前處於離線狀態，且本機尚未快取此分享行程' };
  }

  try {
    const ready = await ensureFirebaseInitialized();
    if (!ready || !firebaseDb || !sdkModules) {
      if (cached) return { ok: true, data: cached, fromCache: true };
      return { ok: false, reason: '雲端服務初始化失敗，請稍後重試' };
    }

    const ref = sdkModules.fsMod.doc(firebaseDb, 'sharedTrips', shareId);
    const snap = await sdkModules.fsMod.getDoc(ref);
    if (!snap.exists()) {
      return { ok: false, reason: '此分享連結已失效或已被旅程建立者停用' };
    }
    const data = snap.data();
    if (!data || !data.trip) {
      return { ok: false, reason: '分享資料格式異常' };
    }
    writeCachedSharedSnapshot(shareId, data);
    return { ok: true, data, fromCache: false };
  } catch (err) {
    console.warn('[CloudSync] 讀取分享行程失敗：', err);
    if (cached) return { ok: true, data: cached, fromCache: true };
    return { ok: false, reason: '無法讀取分享行程（可能權限未開放或連結已失效）' };
  }
}

async function loadSharedTripIntoViewer(shareId) {
  const statusEl = document.getElementById('share-readonly-banner-text');
  if (statusEl) statusEl.textContent = '正在載入旅伴分享的唯讀行程...';

  const res = await fetchSharedTrip(shareId);
  if (!res.ok) {
    if (statusEl) statusEl.textContent = `⚠️ ${res.reason}`;
    app()?.showToast?.(res.reason, 'error');
    return;
  }

  app()?.applySharedTripSnapshot?.(res.data, { fromCache: res.fromCache });
  if (statusEl) {
    const updatedStr = res.data.updatedAt
      ? `・更新於 ${new Date(res.data.updatedAt).toLocaleDateString('zh-Hant')}`
      : '';
    const cacheTag = res.fromCache ? '（離線快取）' : '';
    statusEl.textContent = `唯讀分享模式${cacheTag}：${res.data.tripTitle || res.data.trip?.title || '分享旅程'}${updatedStr}（不影響您本機資料）`;
  }
}

// ==================== EXPOSE & INIT ====================
window.TravelCloudSync = {
  openModal: openCloudSyncModal,
  openShareModal,
  closeShareModal,
  fetchSharedTrip,
  buildSanitizedShareTrip,
  notifyLocalChange,
  uploadNow: () => uploadToCloud({ silent: false }),
  getCurrentUser: () => currentUser,
};

function init() {
  bindEvents();
  if (app()?.isShareReadOnlyMode?.()) {
    const shareId = app()?.getActiveShareId?.();
    if (shareId) loadSharedTripIntoViewer(shareId);
    return;
  }
  renderCloudUi();
  // 若已設定 firebaseConfig 且在線，於背景恢復登入狀態（不阻塞首屏離線渲染）
  if (getEffectiveFirebaseConfig() && navigator.onLine) {
    ensureFirebaseInitialized();
  }
}

if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', init);
} else {
  init();
}
