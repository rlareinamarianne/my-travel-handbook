/**
 * scripts/send-booking-reminders.mjs
 *
 * 旅途拾光 — 景點「提前 X 天預約」每日電郵提醒腳本（Node.js 20 ESM）
 * - 透過 Firebase Admin SDK 讀取 Firestore `users/{uid}/travelData/main` 的 `store.trips`。
 * - 以 Asia/Macau (UTC+8) 當日日期為基準，篩出明日開搶、今日開搶、及已開放但仍未標記已預訂之景點。
 * - 若無符合項目則靜默結束不寄信；若設定 DRY_RUN=true 則僅輸出安全摘要不實際寄信。
 */

import process from 'node:process';
import { pathToFileURL } from 'node:url';

const MACAU_TZ = 'Asia/Macau';

export function getMacauTodayIso(now = new Date()) {
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone: MACAU_TZ,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).formatToParts(now);
  const y = parts.find((p) => p.type === 'year')?.value;
  const m = parts.find((p) => p.type === 'month')?.value;
  const d = parts.find((p) => p.type === 'day')?.value;
  return `${y}-${m}-${d}`;
}

export function parseIsoToUtcDayMs(isoStr) {
  const m = String(isoStr || '').trim().match(/^(\d{4})-(\d{2})-(\d{2})$/);
  if (!m) return null;
  const y = Number(m[1]);
  const mo = Number(m[2]);
  const d = Number(m[3]);
  if (!y || mo < 1 || mo > 12 || d < 1 || d > 31) return null;
  return Date.UTC(y, mo - 1, d);
}

export function formatUtcDayIso(utcMs) {
  const dt = new Date(utcMs);
  const y = dt.getUTCFullYear();
  const m = String(dt.getUTCMonth() + 1).padStart(2, '0');
  const d = String(dt.getUTCDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function escapeHtml(str) {
  return String(str ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

/**
 * 掃描所有未結束旅程中符合提前預約提醒條件的景點：
 * - 明日開放預約：diffToOpen === 1
 * - 今日開放預約：diffToOpen === 0
 * - 已開放但未預訂且未造訪：diffToOpen < 0 && diffToVisit >= 0
 */
export function collectDueBookingReminders(trips, todayIso = getMacauTodayIso()) {
  const todayMs = parseIsoToUtcDayMs(todayIso);
  if (todayMs === null || !Array.isArray(trips)) {
    return { urgent: [], tomorrow: [], total: 0, todayIso };
  }

  const urgent = [];
  const tomorrow = [];

  for (const trip of trips) {
    if (!trip || typeof trip !== 'object') continue;
    if (trip.reminders?.advanceBookingEnabled === false) continue;

    const startMs = parseIsoToUtcDayMs(trip.startDate);
    if (startMs === null) continue;
    const endMs = parseIsoToUtcDayMs(trip.endDate) ?? startMs;
    // 僅巡檢尚未結束的旅程
    if (endMs < todayMs) continue;

    const spotList = Array.isArray(trip.itinerary)
      ? trip.itinerary
      : Array.isArray(trip.spots)
        ? trip.spots
        : [];
    const tripTitle = String(trip.title || trip.name || '未命名旅程').trim();

    for (const spot of spotList) {
      if (!spot || typeof spot !== 'object') continue;
      const advDays = parseInt(spot.advanceBookingDays, 10);
      if (!Number.isInteger(advDays) || advDays <= 0) continue;
      if (spot.bookingStatus === 'booked_paid' || spot.bookingStatus === 'booked_onsite') continue;

      const dayNum = Math.max(1, parseInt(spot.day, 10) || 1);
      const visitMs = startMs + (dayNum - 1) * 86400000;
      const diffToVisit = Math.round((visitMs - todayMs) / 86400000);
      if (diffToVisit < 0) continue;

      const openMs = visitMs - advDays * 86400000;
      const diffToOpen = Math.round((openMs - todayMs) / 86400000);
      if (diffToOpen > 1) continue;

      const openTime =
        typeof spot.bookingOpenTime === 'string' && /^\d{2}:\d{2}$/.test(spot.bookingOpenTime.trim())
          ? spot.bookingOpenTime.trim()
          : '';

      const entry = {
        tripTitle,
        dayNum,
        visitDate: formatUtcDayIso(visitMs),
        openDate: formatUtcDayIso(openMs),
        openTime,
        advanceBookingDays: advDays,
        diffToOpen,
        diffToVisit,
        spotName: String(spot.name || '未命名景點').trim(),
        notes: String(spot.notes || '').trim(),
      };

      if (diffToOpen <= 0) {
        urgent.push(entry);
      } else if (diffToOpen === 1) {
        tomorrow.push(entry);
      }
    }
  }

  const sortFn = (a, b) => a.diffToOpen - b.diffToOpen || a.visitDate.localeCompare(b.visitDate) || a.dayNum - b.dayNum;
  urgent.sort(sortFn);
  tomorrow.sort(sortFn);

  return {
    urgent,
    tomorrow,
    total: urgent.length + tomorrow.length,
    todayIso,
  };
}

export function buildReminderEmailContent(result) {
  const { urgent, tomorrow, total, todayIso } = result;
  const subject = `【旅途拾光】有 ${total} 項行程即將／今日開放預約提醒（${todayIso}）`;

  const formatEntryText = (item) => {
    const statusTag =
      item.diffToOpen === 0
        ? '今日開搶'
        : item.diffToOpen < 0
          ? `已開放 ${Math.abs(item.diffToOpen)} 天（待預訂）`
          : '明日開放預約';
    const timePart = item.openTime ? ` ${item.openTime}` : '';
    const lines = [
      `- [${statusTag}] ${item.spotName}`,
      `  旅程：${item.tripTitle}（Day ${item.dayNum}・造訪日 ${item.visitDate}）`,
      `  開放預約：${item.openDate}${timePart}（提前 ${item.advanceBookingDays} 天）`,
    ];
    if (item.notes) {
      lines.push(`  備註：${item.notes}`);
    }
    return lines.join('\n');
  };

  const textParts = [`旅途拾光・景點提前預約提醒（基準日期：${todayIso} 澳門時間）`, ''];
  if (urgent.length > 0) {
    textParts.push(`🔥 今日開搶／已開放待訂（${urgent.length} 項）`);
    textParts.push(...urgent.map(formatEntryText));
    textParts.push('');
  }
  if (tomorrow.length > 0) {
    textParts.push(`⏰ 明日即將開搶（${tomorrow.length} 項）`);
    textParts.push(...tomorrow.map(formatEntryText));
    textParts.push('');
  }
  textParts.push('完成預訂後，請於旅途拾光將該景點狀態更新為「已預訂」，系統將自動停止重複提醒。');
  const text = textParts.join('\n');

  const renderHtmlCard = (item, isUrgent) => {
    const badgeBg = isUrgent ? '#FBECE9' : '#F8EFE1';
    const badgeColor = isUrgent ? '#9C4236' : '#8A6427';
    const badgeText =
      item.diffToOpen === 0
        ? '🔥 今日開搶'
        : item.diffToOpen < 0
          ? `⚠️ 已開放 ${Math.abs(item.diffToOpen)} 天・待預訂`
          : '⏰ 明日開放預約';
    const timePart = item.openTime ? ` ${item.openTime}` : '';
    const notesHtml = item.notes
      ? `<div style="margin-top:8px;padding:8px 10px;border-radius:8px;background:#F7F8F5;color:#555E57;font-size:12px;line-height:1.6;white-space:pre-wrap;">${escapeHtml(item.notes)}</div>`
      : '';

    return `
      <div style="border:1px solid #E3E7DF;border-radius:14px;padding:14px 16px;margin-bottom:10px;background:#FFFFFF;">
        <div style="margin-bottom:6px;">
          <span style="display:inline-block;padding:2px 8px;border-radius:999px;font-size:11px;font-weight:600;background:${badgeBg};color:${badgeColor};">${escapeHtml(badgeText)}</span>
          <span style="font-size:12px;color:#6C766E;margin-left:6px;">${escapeHtml(item.tripTitle)} · Day ${item.dayNum}（${escapeHtml(item.visitDate)}）</span>
        </div>
        <div style="font-size:15px;font-weight:700;color:#2C352E;margin-bottom:4px;">${escapeHtml(item.spotName)}</div>
        <div style="font-size:12px;color:#4E6E5B;font-weight:600;">開放預約日：${escapeHtml(item.openDate)}${escapeHtml(timePart)}（提前 ${item.advanceBookingDays} 天）</div>
        ${notesHtml}
      </div>
    `;
  };

  const sectionsHtml = [];
  if (urgent.length > 0) {
    sectionsHtml.push(`
      <h2 style="font-size:14px;color:#9C4236;margin:16px 0 10px;">🔥 今日開搶／已開放待訂（${urgent.length} 項）</h2>
      ${urgent.map((i) => renderHtmlCard(i, true)).join('')}
    `);
  }
  if (tomorrow.length > 0) {
    sectionsHtml.push(`
      <h2 style="font-size:14px;color:#8A6427;margin:16px 0 10px;">⏰ 明日即將開搶（${tomorrow.length} 項）</h2>
      ${tomorrow.map((i) => renderHtmlCard(i, false)).join('')}
    `);
  }

  const html = `
    <div style="background:#F7F8F5;padding:24px 16px;font-family:-apple-system,BlinkMacSystemFont,'Noto Sans TC','PingFang TC',sans-serif;color:#2C352E;">
      <div style="max-width:600px;margin:0 auto;background:#FCFDFB;border:1px solid #DDE3D9;border-radius:18px;padding:22px 20px;">
        <div style="border-bottom:1px solid #E5EAE2;padding-bottom:12px;margin-bottom:12px;">
          <div style="font-size:18px;font-weight:700;color:#4A6B57;">旅途拾光｜景點預約開搶提醒</div>
          <div style="font-size:12px;color:#6C766E;margin-top:4px;">巡檢日期：${escapeHtml(todayIso)}（Asia/Macau）· 共 ${total} 項待處理</div>
        </div>
        ${sectionsHtml.join('')}
        <div style="margin-top:18px;padding-top:12px;border-top:1px solid #E5EAE2;font-size:11px;color:#7C857E;line-height:1.6;">
          完成預約後，請於「旅途拾光」將景點狀態改為「已預訂」，即可停止後續提醒。
        </div>
      </div>
    </div>
  `.trim();

  return { subject, text, html };
}

export function validateEnv(env = process.env) {
  const dryRun = String(env.DRY_RUN || '').toLowerCase() === 'true';
  const missing = [];
  if (!String(env.FIREBASE_SERVICE_ACCOUNT_JSON || '').trim()) {
    missing.push('FIREBASE_SERVICE_ACCOUNT_JSON');
  }
  if (!String(env.FIREBASE_TARGET_UID || '').trim()) {
    missing.push('FIREBASE_TARGET_UID');
  }
  if (!dryRun) {
    if (!String(env.GMAIL_USER || '').trim()) missing.push('GMAIL_USER');
    if (!String(env.GMAIL_APP_PASSWORD || '').trim()) missing.push('GMAIL_APP_PASSWORD');
  }
  return { dryRun, missing };
}

async function main() {
  const { dryRun, missing } = validateEnv(process.env);
  if (missing.length > 0) {
    console.error(`[booking-reminder] 缺少必要的環境變數（GitHub Secrets）：${missing.join(', ')}`);
    console.error('[booking-reminder] 請於 Repository Settings -> Secrets and variables -> Actions 設定後重試。');
    process.exit(1);
  }

  let serviceAccount;
  try {
    serviceAccount = JSON.parse(process.env.FIREBASE_SERVICE_ACCOUNT_JSON);
    if (!serviceAccount?.project_id || !serviceAccount?.client_email || !serviceAccount?.private_key) {
      throw new Error('JSON 缺少 project_id / client_email / private_key 欄位');
    }
  } catch (err) {
    console.error(`[booking-reminder] FIREBASE_SERVICE_ACCOUNT_JSON 格式無效：${err.message}`);
    process.exit(1);
  }

  const { initializeApp, cert, getApps } = await import('firebase-admin/app');
  const { getFirestore } = await import('firebase-admin/firestore');

  if (getApps().length === 0) {
    initializeApp({ credential: cert(serviceAccount) });
  }
  const db = getFirestore();
  const uid = String(process.env.FIREBASE_TARGET_UID).trim();

  const snap = await db.doc(`users/${uid}/travelData/main`).get();
  if (!snap.exists) {
    console.log('[booking-reminder] 尚未在雲端找到行程主檔，本次無需寄出提醒。');
    return;
  }

  const docData = snap.data() || {};
  const trips = Array.isArray(docData?.store?.trips) ? docData.store.trips : [];
  const todayIso = getMacauTodayIso();
  const result = collectDueBookingReminders(trips, todayIso);

  console.log(
    `[booking-reminder] 巡檢完成（${todayIso} Asia/Macau）：共掃描 ${trips.length} 趟旅程，命中 ${result.total} 項（緊急/今日 ${result.urgent.length}，明日 ${result.tomorrow.length}）。`
  );

  if (result.total === 0) {
    console.log('[booking-reminder] 今日無需預約提醒項目，不寄出空白信件。');
    return;
  }

  const emailContent = buildReminderEmailContent(result);

  if (dryRun) {
    console.log('[booking-reminder] DRY_RUN=true，僅輸出摘要而不寄出電郵：');
    console.log(`Subject: ${emailContent.subject}`);
    console.log('---');
    console.log(emailContent.text);
    return;
  }

  const nodemailer = (await import('nodemailer')).default;
  const gmailUser = String(process.env.GMAIL_USER).trim();
  const gmailPass = String(process.env.GMAIL_APP_PASSWORD).trim();
  const toEmail = String(process.env.REMINDER_TO_EMAIL || '').trim() || gmailUser;

  const transporter = nodemailer.createTransport({
    host: 'smtp.gmail.com',
    port: 465,
    secure: true,
    auth: {
      user: gmailUser,
      pass: gmailPass,
    },
  });

  await transporter.sendMail({
    from: `"旅途拾光提醒" <${gmailUser}>`,
    to: toEmail,
    subject: emailContent.subject,
    text: emailContent.text,
    html: emailContent.html,
  });

  console.log(`[booking-reminder] 已成功寄出提前預約提醒電郵（共 ${result.total} 項）。`);
}

const isEntrypoint =
  process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href;

if (isEntrypoint) {
  main().catch((err) => {
    console.error(`[booking-reminder] 執行發生未預期錯誤：${err?.message || 'unknown error'}`);
    process.exit(1);
  });
}
