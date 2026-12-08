/**
 * cloud-sync.js — 旅途拾光 Google 帳號雲端同步模組（Firebase Modular v10+ CDN）
 *
 * 安全性與設計原則：
 * 1. 公開 GitHub Pages 託管安全：Firebase Web config（apiKey / authDomain / projectId / appId）
 *    僅為前端專案識別資訊，真正的存取隔離由 Firebase Auth（Google 登入）+ Firestore Security Rules
 *    （request.auth.uid == userId + 可選本人 UID 白名單）+ Authorized Domains 強制把關。
 * 2. 離線優先：未設定 Firebase、未登入或離線時，完全不影響本機 localStorage 與 IndexedDB 運作。
 * 3. 1MB 保護：上傳 Firestore 前自動剝離大型 Base64 圖片（憑證截圖、拍立得照片仍留於本機 IndexedDB），
 *    下載覆蓋本機時由 app.js 保留本機既有的 IndexedDB 圖片關聯。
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
const CONFIG_STORAGE_KEY = 'voyage_firebase_config_v1';
const AUTOSYNC_PREF_KEY = 'voyage_cloud_autosync_v1';
const LAST_SYNC_STORAGE_KEY = 'voyage_cloud_last_sync_v1';
const REMINDER_SETTINGS_KEY = 'voyage_reminder_settings_v1';
const MAX_FIRESTORE_BYTES = 900 * 1024; // 保留安全餘裕（Firestore 單筆上限 1MB）

let firebaseApp = null;
let firebaseAuth = null;
let firebaseDb = null;
let sdkModules = null;
let currentUser = null;
let unsubscribeAuth = null;
let pendingCloudDownload = null;
let autoUploadTimer = null;
let isSyncBusy = false;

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

    // 手帳拍立得：保留文字說明與中繼資料，剝離大型 Base64 dataUrl（對應 trip.journal.days[dayKey].photos）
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
  }

  return cloned;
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
      renderCloudUi();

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
      setStatusMessage('雲端尚無備份，點擊「立即上傳」即可建立跨裝置同步檔。');
      return;
    }
    const data = snap.data();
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
  if (!silent) setStatusMessage('正在上傳旅程資料至雲端...');

  try {
    const ref = getUserMainDocRef();
    const sanitizedStore = sanitizeStoreForCloud(app().getStore());
    const reminderSettings = readReminderSettingsForCloud();
    const nowTs = Date.now();

    const payload = {
      schemaVersion: 1,
      updatedAt: nowTs,
      tripCount: Array.isArray(sanitizedStore.trips) ? sanitizedStore.trips.length : 0,
      store: sanitizedStore,
      reminderSettings,
    };

    const approxBytes = new Blob([JSON.stringify(payload)]).size;
    if (approxBytes > MAX_FIRESTORE_BYTES) {
      throw new Error(`同步資料體積（${Math.round(approxBytes / 1024)} KB）接近 Firestore 1MB 上限，請先精簡過長文字或備份舊旅程。`);
    }

    await sdkModules.fsMod.setDoc(ref, payload);
    saveLastSyncMeta('upload', nowTs);
    setStatusMessage(`已安全上傳至您的專屬雲端（${Math.max(1, Math.round(approxBytes / 1024))} KB）`);
    if (!silent) {
      app()?.showToast?.('雲端同步上傳完成！', 'success');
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

    pendingCloudDownload = {
      store: data.store,
      reminderSettings: data.reminderSettings || null,
      updatedAt: cloudTs,
    };

    const compareEl = document.getElementById('cloud-download-compare-text');
    const confirmBox = document.getElementById('cloud-download-confirm-box');
    const localIsNewer = localTs > cloudTs && cloudTs > 0;

    if (compareEl) {
      compareEl.innerHTML = `
        <div>• 雲端版本：<strong>${formatDateTime(cloudTs)}</strong>（共 ${cloudTrips} 趟旅程）</div>
        <div>• 本機版本：<strong>${formatDateTime(localTs)}</strong>（共 ${localTrips} 趟旅程）</div>
        ${
          localIsNewer
            ? '<div class="mt-1 text-forest-rose-dark font-semibold">⚠️ 注意：本機修改時間比雲端更新，覆蓋將會遺失本機尚未上傳的變更。</div>'
            : '<div class="mt-1 text-forest-sage-dark">雲端資料較新或已確認同步；本機既有的 IndexedDB 圖片不會被刪除。</div>'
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

function confirmApplyCloudDownload() {
  if (!pendingCloudDownload) return;
  const { store: cloudStore, reminderSettings, updatedAt } = pendingCloudDownload;
  pendingCloudDownload = null;
  document.getElementById('cloud-download-confirm-box')?.classList.add('hidden');

  app()?.applyCloudStore?.(cloudStore, updatedAt || Date.now());
  if (reminderSettings) applyReminderSettingsFromCloud(reminderSettings);
  saveLastSyncMeta('download', Date.now());
  setStatusMessage('已成功將雲端最新資料同步至本機！');
  app()?.showToast?.('已從雲端同步最新旅程資料', 'success');
  renderCloudUi();
}

function notifyLocalChange() {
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
  document.getElementById('cloud-sync-modal')?.addEventListener('click', (e) => {
    if (e.target.id === 'cloud-sync-modal') closeCloudSyncModal();
  });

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
    }
  });
}

// ==================== EXPOSE & INIT ====================
window.TravelCloudSync = {
  openModal: openCloudSyncModal,
  notifyLocalChange,
  uploadNow: () => uploadToCloud({ silent: false }),
  getCurrentUser: () => currentUser,
};

function init() {
  bindEvents();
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
