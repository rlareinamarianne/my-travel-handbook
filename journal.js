(() => {
  'use strict';

  const MAX_PHOTOS_PER_DAY = 3;

  const WEATHER_OPTIONS = {
    sunny: { icon: '☀️', label: '晴朗' },
    cloudy: { icon: '☁️', label: '多雲' },
    rainy: { icon: '🌧️', label: '微雨' },
    breeze: { icon: '🍃', label: '微風' },
  };

  const MOOD_OPTIONS = {
    happy: { icon: '😊', label: '開心' },
    relaxed: { icon: '😌', label: '愜意' },
    excited: { icon: '🤩', label: '驚喜' },
    cozy: { icon: '☕', label: '悠閒' },
    touched: { icon: '✨', label: '感動' },
  };

  // ==================== CURATED SVG TRAVEL STICKERS (SAGE & FOREST) ====================
  const STICKER_LIBRARY = [
    {
      id: 'leaf',
      label: '植物葉片',
      svg: `<svg viewBox="0 0 64 64" fill="none" xmlns="http://www.w3.org/2000/svg">
        <path d="M14 52C20 42 30 30 48 16" stroke="#2C3E35" stroke-width="2.2" stroke-linecap="round"/>
        <path d="M48 16C34 15 22 22 18 35C31 35 43 28 48 16Z" fill="#6B8E78" stroke="#2C3E35" stroke-width="2" stroke-linejoin="round"/>
        <path d="M28 40C35 45 45 44 51 37C42 32 33 33 28 40Z" fill="#E6EDE8" stroke="#2C3E35" stroke-width="2" stroke-linejoin="round"/>
        <path d="M22 25C25 27 28 28 31 28M30 20C32 22 35 23 38 23" stroke="#E6EDE8" stroke-width="1.5" stroke-linecap="round"/>
      </svg>`,
    },
    {
      id: 'camp',
      label: '露營帳篷',
      svg: `<svg viewBox="0 0 64 64" fill="none" xmlns="http://www.w3.org/2000/svg">
        <path d="M12 49H52" stroke="#64756C" stroke-width="2.2" stroke-linecap="round"/>
        <path d="M16 49L32 19L48 49H16Z" fill="#6B8E78" stroke="#2C3E35" stroke-width="2.2" stroke-linejoin="round"/>
        <path d="M26 49L32 34L38 49H26Z" fill="#E6EDE8" stroke="#2C3E35" stroke-width="2" stroke-linejoin="round"/>
        <path d="M32 19V11L40 14.5L32 17.5" fill="#D98A6C" stroke="#2C3E35" stroke-width="1.8" stroke-linejoin="round"/>
        <path d="M11 49L14 41L17 49" fill="#567561" stroke="#2C3E35" stroke-width="1.6" stroke-linejoin="round"/>
        <path d="M48 49L51.5 39L55 49" fill="#567561" stroke="#2C3E35" stroke-width="1.6" stroke-linejoin="round"/>
      </svg>`,
    },
    {
      id: 'mountain',
      label: '山脈',
      svg: `<svg viewBox="0 0 64 64" fill="none" xmlns="http://www.w3.org/2000/svg">
        <circle cx="46" cy="18" r="6" fill="#D98A6C" fill-opacity="0.85"/>
        <path d="M8 48L25 20L42 48H8Z" fill="#6B8E78" stroke="#2C3E35" stroke-width="2.2" stroke-linejoin="round"/>
        <path d="M29 48L43 26L56 48H29Z" fill="#E6EDE8" stroke="#2C3E35" stroke-width="2.2" stroke-linejoin="round"/>
        <path d="M20.5 27.5L25 20L29.5 27.5L26.5 26L25 28L23 26L20.5 27.5Z" fill="#F7F8F5"/>
      </svg>`,
    },
    {
      id: 'compass',
      label: '指南針',
      svg: `<svg viewBox="0 0 64 64" fill="none" xmlns="http://www.w3.org/2000/svg">
        <circle cx="32" cy="32" r="21" fill="#F7F8F5" stroke="#2C3E35" stroke-width="2.2"/>
        <circle cx="32" cy="32" r="16" stroke="#6B8E78" stroke-width="1.4" stroke-dasharray="2 3"/>
        <path d="M40 24L35 35L24 40L29 29L40 24Z" fill="#E6EDE8" stroke="#2C3E35" stroke-width="1.8" stroke-linejoin="round"/>
        <path d="M40 24L35 35L29 29L40 24Z" fill="#D98A6C"/>
        <circle cx="32" cy="32" r="2.2" fill="#2C3E35"/>
      </svg>`,
    },
    {
      id: 'sun',
      label: '太陽',
      svg: `<svg viewBox="0 0 64 64" fill="none" xmlns="http://www.w3.org/2000/svg">
        <circle cx="32" cy="32" r="13" fill="#F4C7A6" stroke="#C27355" stroke-width="2.2"/>
        <path d="M32 7V13M32 51V57M7 32H13M51 32H57M14.3 14.3L18.6 18.6M45.4 45.4L49.7 49.7M49.7 14.3L45.4 18.6M18.6 45.4L14.3 49.7" stroke="#D98A6C" stroke-width="2.5" stroke-linecap="round"/>
        <circle cx="28" cy="30" r="1.4" fill="#2C3E35"/>
        <circle cx="36" cy="30" r="1.4" fill="#2C3E35"/>
        <path d="M29 35C30.2 36.6 33.8 36.6 35 35" stroke="#2C3E35" stroke-width="1.8" stroke-linecap="round"/>
      </svg>`,
    },
    {
      id: 'plane',
      label: '飛機',
      svg: `<svg viewBox="0 0 64 64" fill="none" xmlns="http://www.w3.org/2000/svg">
        <path d="M10 48C16 44 20 40 24 36" stroke="#6B8E78" stroke-width="2" stroke-dasharray="3 4" stroke-linecap="round"/>
        <path d="M54 12L21 26L30 33L37 42L54 12Z" fill="#E6EDE8" stroke="#2C3E35" stroke-width="2.2" stroke-linejoin="round"/>
        <path d="M54 12L30 33L31 44L36 39" stroke="#2C3E35" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/>
      </svg>`,
    },
    {
      id: 'food',
      label: '美食',
      svg: `<svg viewBox="0 0 64 64" fill="none" xmlns="http://www.w3.org/2000/svg">
        <path d="M12 31H52C52 43 43.5 51 32 51C20.5 51 12 43 12 31Z" fill="#E6EDE8" stroke="#2C3E35" stroke-width="2.2" stroke-linejoin="round"/>
        <path d="M16 31C16 25 23 22 32 22C41 22 48 25 48 31" fill="#F7F8F5" stroke="#2C3E35" stroke-width="2"/>
        <path d="M24 14C24 17 26 17 26 20M32 12C32 15 34 15 34 18M40 14C40 17 42 17 42 20" stroke="#D98A6C" stroke-width="2.2" stroke-linecap="round"/>
        <path d="M22 51H42" stroke="#2C3E35" stroke-width="2.4" stroke-linecap="round"/>
      </svg>`,
    },
    {
      id: 'pin',
      label: '地圖座標',
      svg: `<svg viewBox="0 0 64 64" fill="none" xmlns="http://www.w3.org/2000/svg">
        <ellipse cx="32" cy="54" rx="12" ry="3.5" fill="#6B8E78" fill-opacity="0.3"/>
        <path d="M32 52C32 52 48 37.2 48 25C48 16.2 40.8 9 32 9C23.2 9 16 16.2 16 25C16 37.2 32 52 32 52Z" fill="#D98A6C" stroke="#2C3E35" stroke-width="2.2" stroke-linejoin="round"/>
        <circle cx="32" cy="25" r="6.5" fill="#F7F8F5" stroke="#2C3E35" stroke-width="2"/>
      </svg>`,
    },
    {
      id: 'camera',
      label: '相機',
      svg: `<svg viewBox="0 0 64 64" fill="none" xmlns="http://www.w3.org/2000/svg">
        <rect x="10" y="20" width="44" height="30" rx="6" fill="#E6EDE8" stroke="#2C3E35" stroke-width="2.2"/>
        <path d="M22 20L25 14H39L42 20" fill="#DCE3DE" stroke="#2C3E35" stroke-width="2.2" stroke-linejoin="round"/>
        <circle cx="32" cy="35" r="9.5" fill="#6B8E78" stroke="#2C3E35" stroke-width="2.2"/>
        <circle cx="32" cy="35" r="4.5" fill="#F7F8F5"/>
        <circle cx="45" cy="26" r="2.2" fill="#D98A6C"/>
      </svg>`,
    },
    {
      id: 'coffee',
      label: '咖啡',
      svg: `<svg viewBox="0 0 64 64" fill="none" xmlns="http://www.w3.org/2000/svg">
        <path d="M16 26H43V40C43 46 38 50 29.5 50C21 50 16 46 16 40V26Z" fill="#F7F8F5" stroke="#2C3E35" stroke-width="2.2" stroke-linejoin="round"/>
        <path d="M43 29H47.5C50.5 29 52.5 31 52.5 34C52.5 37 50.5 39 47.5 39H43" stroke="#2C3E35" stroke-width="2.2" stroke-linecap="round"/>
        <path d="M23 15C23 18 25 18 25 21M30 13C30 16 32 16 32 19M37 15C37 18 39 18 39 21" stroke="#6B8E78" stroke-width="2.2" stroke-linecap="round"/>
        <path d="M14 53H45" stroke="#2C3E35" stroke-width="2.2" stroke-linecap="round"/>
      </svg>`,
    },
    {
      id: 'suitcase',
      label: '行李箱',
      svg: `<svg viewBox="0 0 64 64" fill="none" xmlns="http://www.w3.org/2000/svg">
        <path d="M24 20V14C24 12.3 25.3 11 27 11H37C38.7 11 40 12.3 40 14V20" stroke="#2C3E35" stroke-width="2.2"/>
        <rect x="13" y="20" width="38" height="30" rx="5" fill="#6B8E78" stroke="#2C3E35" stroke-width="2.2"/>
        <line x1="23" y1="20" x2="23" y2="50" stroke="#2C3E35" stroke-width="2"/>
        <line x1="41" y1="20" x2="41" y2="50" stroke="#2C3E35" stroke-width="2"/>
        <rect x="27" y="30" width="10" height="7" rx="1.5" fill="#F7F8F5" stroke="#2C3E35" stroke-width="1.6"/>
        <circle cx="19" cy="52" r="2.2" fill="#2C3E35"/>
        <circle cx="45" cy="52" r="2.2" fill="#2C3E35"/>
      </svg>`,
    },
    {
      id: 'sparkle',
      label: '星芒',
      svg: `<svg viewBox="0 0 64 64" fill="none" xmlns="http://www.w3.org/2000/svg">
        <path d="M32 10L36.2 25.8L52 30L36.2 34.2L32 50L27.8 34.2L12 30L27.8 25.8L32 10Z" fill="#E6EDE8" stroke="#6B8E78" stroke-width="2" stroke-linejoin="round"/>
        <path d="M49 12L50.5 16.5L55 18L50.5 19.5L49 24L47.5 19.5L43 18L47.5 16.5L49 12Z" fill="#D98A6C"/>
        <circle cx="16" cy="46" r="2.5" fill="#6B8E78"/>
      </svg>`,
    },
  ];

  // Vintage Postmark SVG decoration for Theme B
  function getVintagePostmarkSvg(dateText) {
    const safeDate = (dateText || 'VOYAGE').slice(0, 14);
    return `
      <svg class="w-36 h-24 opacity-60 pointer-events-none select-none text-[#7A5438]" viewBox="0 0 180 110" fill="none" xmlns="http://www.w3.org/2000/svg">
        <circle cx="54" cy="55" r="40" stroke="currentColor" stroke-width="2" stroke-dasharray="3 2"/>
        <circle cx="54" cy="55" r="32" stroke="currentColor" stroke-width="1.2"/>
        <text x="54" y="42" text-anchor="middle" fill="currentColor" font-size="8" font-family="serif" letter-spacing="2">AIR MAIL</text>
        <line x1="26" y1="48" x2="82" y2="48" stroke="currentColor" stroke-width="1"/>
        <text x="54" y="60" text-anchor="middle" fill="currentColor" font-size="9" font-weight="bold" font-family="monospace">${safeDate}</text>
        <line x1="26" y1="66" x2="82" y2="66" stroke="currentColor" stroke-width="1"/>
        <text x="54" y="77" text-anchor="middle" fill="currentColor" font-size="7" font-family="serif" letter-spacing="1.5">PAR AVION</text>
        <path d="M98 34C112 28 124 40 138 34C152 28 164 40 174 34" stroke="currentColor" stroke-width="1.6" stroke-linecap="round"/>
        <path d="M98 48C112 42 124 54 138 48C152 42 164 54 174 48" stroke="currentColor" stroke-width="1.6" stroke-linecap="round"/>
        <path d="M98 62C112 56 124 68 138 62C152 56 164 68 174 62" stroke="currentColor" stroke-width="1.6" stroke-linecap="round"/>
        <path d="M98 76C112 70 124 82 138 76C152 70 164 82 174 76" stroke="currentColor" stroke-width="1.6" stroke-linecap="round"/>
      </svg>
    `;
  }

  // ==================== JOURNAL UI STATE ====================
  let activeJournalDay = 1;
  let activeSubPageIndex = 0;
  let selectedStickerId = null;

  function app() {
    return window.TravelApp;
  }

  function ensureDayJournalData(dayNum) {
    const state = app().getState();
    if (!state.journal) {
      state.journal = { theme: 'japanese', days: {} };
    }
    if (!state.journal.days || typeof state.journal.days !== 'object') {
      state.journal.days = {};
    }
    const key = String(dayNum);
    if (!state.journal.days[key]) {
      state.journal.days[key] = { photos: [], stickers: [], weather: '', mood: '', summary: '' };
    }
    if (!Array.isArray(state.journal.days[key].photos)) state.journal.days[key].photos = [];
    if (!Array.isArray(state.journal.days[key].stickers)) state.journal.days[key].stickers = [];
    if (typeof state.journal.days[key].weather !== 'string') state.journal.days[key].weather = '';
    if (typeof state.journal.days[key].mood !== 'string') state.journal.days[key].mood = '';
    if (typeof state.journal.days[key].summary !== 'string') state.journal.days[key].summary = '';
    return state.journal.days[key];
  }

  // ==================== ASYNC INDEXEDDB IMAGE HYDRATION ====================
  let journalRenderVersion = 0;

  async function hydrateImagesInContainer(container, expectedVersion = null) {
    if (!container) return;
    const imgs = Array.from(container.querySelectorAll('img[data-idb-ref]'));
    if (imgs.length === 0) return;

    await Promise.all(
      imgs.map(async (img) => {
        const ref = img.dataset.idbRef || '';
        const fallback = img.dataset.fallbackSrc || '';
        let url = fallback;
        if (ref && window.TravelStorage) {
          url = await window.TravelStorage.getImageUrl(ref, fallback);
        }
        if (expectedVersion !== null && expectedVersion !== journalRenderVersion) return;
        if (url) {
          img.src = url;
          img.classList.remove('opacity-0');
          img.parentElement?.classList.remove('animate-pulse');
        }
      })
    );
  }

  function waitForImagesLoaded(container) {
    if (!container) return Promise.resolve();
    const imgs = Array.from(container.querySelectorAll('img'));
    return Promise.all(
      imgs.map((img) => {
        if (!img.getAttribute('src') || img.complete) return Promise.resolve();
        return new Promise((resolve) => {
          img.addEventListener('load', resolve, { once: true });
          img.addEventListener('error', resolve, { once: true });
        });
      })
    );
  }

  // ==================== AUTO PAGINATION ENGINE ====================
  const JOURNAL_STANDARD_PAGE_HEIGHT_PX = 980;

  function estimateEffectiveCharUnits(str) {
    let units = 0;
    for (const ch of String(str || '')) {
      // CJK / full-width counts as 1 unit; ASCII / digits / spaces count as ~0.55 unit
      units += ch.charCodeAt(0) > 255 ? 1.0 : 0.55;
    }
    return units;
  }

  function estimateWrappedLines(text, unitsPerLine = 26) {
    const raw = String(text || '').trim();
    if (!raw) return 0;
    const paragraphs = raw.split(/\r?\n/);
    let total = 0;
    for (const para of paragraphs) {
      const units = estimateEffectiveCharUnits(para.trim());
      total += Math.max(1, Math.ceil(units / unitsPerLine));
    }
    return total;
  }

  function estimateSpotCardHeightPx(spot, theme = 'japanese') {
    // Base card chrome + vertical spacing between cards
    const baseByTheme = {
      japanese: 58,
      vintage: 72,
      magazine: 64,
      morandi: 72,
    };
    let h = baseByTheme[theme] || 66;

    // Title wrapping (titles longer than ~18 CJK units wrap onto extra lines)
    const nameLines = Math.max(1, Math.ceil(estimateEffectiveCharUnits(spot?.name || '') / 18));
    if (nameLines > 1) h += (nameLines - 1) * 24;

    // Location row
    const loc = String(spot?.location || '').trim();
    if (loc) {
      const locLines = Math.max(1, Math.ceil(estimateEffectiveCharUnits(loc) / 32));
      h += 6 + locLines * 18;
    }

    // Notes block (explicit line breaks + conservative wrapped line count)
    const notesLines = estimateWrappedLines(spot?.notes || '', theme === 'magazine' ? 24 : 25);
    if (notesLines > 0) {
      h += 28 + notesLines * 23;
    }

    return h;
  }

  function estimatePageAvailableBodyHeightPx({
    theme = 'japanese',
    isFirstPage = true,
    photoCount = 0,
    hasWeatherOrMood = false,
    summaryText = '',
  } = {}) {
    const headerByTheme = {
      japanese: 96,
      vintage: 116,
      magazine: 142,
      morandi: 116, // includes 6px top palette bar
    };
    const paddingVerticalPx = 58; // 32px top + 26px bottom
    const footerPx = 54; // margin-top + border + padding + text
    const sectionTitlePx = 38;
    const safetyBufferPx = 42; // extra breathing room so cards never touch footer

    let usedPx =
      paddingVerticalPx + (headerByTheme[theme] || 110) + footerPx + sectionTitlePx + safetyBufferPx;

    if (isFirstPage) {
      if (hasWeatherOrMood || summaryText) {
        usedPx += hasWeatherOrMood ? 46 : 16;
        if (summaryText) {
          const summaryLines = estimateWrappedLines(summaryText, 28);
          usedPx += 30 + summaryLines * 22;
        }
      }
      if (photoCount > 0) {
        usedPx += photoCount === 1 ? 255 : photoCount === 2 ? 230 : 210;
      }
    }

    return Math.max(220, JOURNAL_STANDARD_PAGE_HEIGHT_PX - usedPx);
  }

  function splitSpotsIntoPages(spots, options = {}) {
    if (!Array.isArray(spots) || spots.length === 0) return [[]];
    const theme = options.theme || 'japanese';
    const photoCount = Number(options.photoCount) || 0;
    const hasWeatherOrMood = Boolean(options.hasWeatherOrMood);
    const summaryText = String(options.summaryText || '').trim();

    const pages = [];
    let current = [];
    let currentHeightPx = 0;

    for (const spot of spots) {
      const isFirstPage = pages.length === 0;
      const availablePx = estimatePageAvailableBodyHeightPx({
        theme,
        isFirstPage,
        photoCount,
        hasWeatherOrMood,
        summaryText,
      });
      const cardHeightPx = estimateSpotCardHeightPx(spot, theme);

      if (current.length > 0 && currentHeightPx + cardHeightPx > availablePx) {
        pages.push(current);
        current = [spot];
        currentHeightPx = cardHeightPx;
      } else {
        current.push(spot);
        currentHeightPx += cardHeightPx;
      }
    }
    if (current.length > 0) pages.push(current);
    return pages;
  }

  function buildJournalBookPages() {
    const state = app().getState();
    const theme = state.journal?.theme || 'japanese';
    const totalDays = app().getTripDays();
    const pages = [];

    for (let d = 1; d <= totalDays; d++) {
      const dayData = ensureDayJournalData(d);
      const spots =
        typeof app().getSortedDaySpots === 'function'
          ? app().getSortedDaySpots(d)
          : (state.itinerary || [])
              .filter((s) => Number(s.day) === d)
              .sort((a, b) => (a.time || '').localeCompare(b.time || ''));
      const photoCount = Array.isArray(dayData.photos) ? dayData.photos.length : 0;
      const effectiveWeather = getEffectiveJournalWeather(d, dayData);
      const hasWeatherOrMood = Boolean(WEATHER_OPTIONS[effectiveWeather] || MOOD_OPTIONS[dayData.mood]);
      const summaryText = (dayData.summary || '').trim();
      const chunks = splitSpotsIntoPages(spots, {
        theme,
        photoCount,
        hasWeatherOrMood,
        summaryText,
      });

      chunks.forEach((chunk, subIdx) => {
        pages.push({
          globalPage: pages.length + 1,
          totalBookPages: 0,
          dayNum: d,
          subPageIndex: subIdx,
          subPageCount: chunks.length,
          spots: chunk,
          showPolaroids: subIdx === 0,
          showMeta: subIdx === 0,
        });
      });
    }

    const total = pages.length || 1;
    pages.forEach((p) => {
      p.totalBookPages = total;
    });
    return pages;
  }

  function getActiveBookPage(bookPages) {
    const dayPages = bookPages.filter((p) => p.dayNum === activeJournalDay);
    if (dayPages.length === 0) {
      activeJournalDay = 1;
      activeSubPageIndex = 0;
      return bookPages[0];
    }
    if (activeSubPageIndex >= dayPages.length) {
      activeSubPageIndex = dayPages.length - 1;
    }
    if (activeSubPageIndex < 0) activeSubPageIndex = 0;
    return dayPages[activeSubPageIndex];
  }

  function goToBookPage(globalPageNum, scrollToTop = false) {
    const bookPages = buildJournalBookPages();
    const target = bookPages.find((p) => p.globalPage === globalPageNum);
    if (!target) return;
    activeJournalDay = target.dayNum;
    activeSubPageIndex = target.subPageIndex;
    selectedStickerId = null;
    render();
    if (scrollToTop) {
      document.getElementById('journal-page-canvas')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  }

  function renderPaginationControls(bookPages, currentPage) {
    const prevTop = document.getElementById('btn-journal-prev-top');
    const nextTop = document.getElementById('btn-journal-next-top');
    const prevBottom = document.getElementById('btn-journal-prev-bottom');
    const nextBottom = document.getElementById('btn-journal-next-bottom');
    const indicatorTop = document.getElementById('journal-page-indicator-top');
    const pillsBottom = document.getElementById('journal-page-pills-bottom');

    const idx = currentPage.globalPage;
    const total = currentPage.totalBookPages;
    const isFirst = idx <= 1;
    const isLast = idx >= total;

    [prevTop, prevBottom].forEach((b) => {
      if (b) b.disabled = isFirst;
    });
    [nextTop, nextBottom].forEach((b) => {
      if (b) b.disabled = isLast;
    });

    if (indicatorTop) {
      const subTag =
        currentPage.subPageCount > 1
          ? `（Day ${currentPage.dayNum} 第 ${currentPage.subPageIndex + 1}/${currentPage.subPageCount} 頁）`
          : `（Day ${currentPage.dayNum}）`;
      indicatorTop.textContent = `第 ${idx} / ${total} 頁 ${subTag}`;
    }

    if (pillsBottom) {
      pillsBottom.innerHTML = bookPages
        .map((p) => {
          const isAct = p.globalPage === idx;
          const tip =
            p.subPageCount > 1
              ? `Day ${p.dayNum}（第 ${p.subPageIndex + 1}/${p.subPageCount} 頁）`
              : `Day ${p.dayNum}`;
          return `
            <button
              type="button"
              data-journal-go-page="${p.globalPage}"
              title="${tip}"
              class="min-w-[28px] h-7 px-2 rounded-lg text-xs font-mono font-medium transition-colors ${
                isAct
                  ? 'bg-forest-sage text-white shadow-xs'
                  : 'bg-cream-100 text-ink-muted hover:bg-forest-sage-soft hover:text-forest-sage-dark border border-cream-300/80'
              }"
            >
              ${p.globalPage}
            </button>
          `;
        })
        .join('');
    }
  }

  // ==================== RENDERING ====================
  function render() {
    if (!app()) return;
    const totalDays = app().getTripDays();
    if (activeJournalDay > totalDays) {
      activeJournalDay = totalDays;
      activeSubPageIndex = 0;
    }
    if (activeJournalDay < 1) {
      activeJournalDay = 1;
      activeSubPageIndex = 0;
    }

    const bookPages = buildJournalBookPages();
    const currentPage = getActiveBookPage(bookPages);

    renderThemeButtons();
    renderDayTabs(bookPages);
    renderDayMetaControls();
    renderPhotoManager();
    renderStickerPalette();
    renderJournalPage(currentPage);
    renderPaginationControls(bookPages, currentPage);
    renderPlacedStickers();
  }

  function getEffectiveJournalWeather(dayNum, dayData) {
    if (dayData?.weatherManual === true) return dayData.weather || '';
    if (dayData?.weather) return dayData.weather;
    return window.TravelWeather?.getJournalWeatherForDay?.(app().getState(), dayNum) || '';
  }

  function renderDayMetaControls() {
    const dayData = ensureDayJournalData(activeJournalDay);
    const activeWeather = getEffectiveJournalWeather(activeJournalDay, dayData);
    document.querySelectorAll('#journal-weather-picker [data-journal-weather]').forEach((btn) => {
      btn.classList.toggle('active', btn.dataset.journalWeather === activeWeather);
    });
    document.querySelectorAll('#journal-mood-picker [data-journal-mood]').forEach((btn) => {
      btn.classList.toggle('active', btn.dataset.journalMood === dayData.mood);
    });
    const summaryInput = document.getElementById('journal-day-summary-input');
    if (summaryInput && document.activeElement !== summaryInput) {
      summaryInput.value = dayData.summary || '';
    }
  }

  function renderThemeButtons() {
    const currentTheme = app().getState().journal?.theme || 'japanese';
    document.querySelectorAll('[data-journal-theme]').forEach((btn) => {
      btn.classList.toggle('active', btn.dataset.journalTheme === currentTheme);
    });
  }

  function renderDayTabs(bookPages = null) {
    const container = document.getElementById('journal-day-tabs');
    if (!container) return;
    const pages = bookPages || buildJournalBookPages();
    const totalDays = app().getTripDays();
    const state = app().getState();
    let html = '';

    for (let d = 1; d <= totalDays; d++) {
      const isActive = d === activeJournalDay;
      const dateStr = app().getDateForDay(d);
      const photoCount = (state.journal?.days?.[String(d)]?.photos || []).length;
      const dayPageCount = pages.filter((p) => p.dayNum === d).length;
      html += `
        <button
          type="button"
          data-journal-day="${d}"
          class="px-3.5 py-2 rounded-2xl text-xs sm:text-sm font-medium border transition-all whitespace-nowrap flex items-center gap-2 ${
            isActive
              ? 'bg-forest-sage text-white border-forest-sage shadow-sm'
              : 'bg-cream-100 text-ink-muted border-cream-300 hover:bg-cream-200 hover:text-ink'
          }"
        >
          <span>Day ${d}</span>
          ${dateStr ? `<span class="text-[11px] ${isActive ? 'text-white/85' : 'text-ink-light'}">${app().escapeHtml(dateStr)}</span>` : ''}
          ${dayPageCount > 1 ? `<span class="text-[10px] px-1.5 py-0.5 rounded-full ${isActive ? 'bg-white/25 text-white' : 'bg-forest-sage-soft text-forest-sage-dark'}">${dayPageCount}頁</span>` : ''}
          ${photoCount > 0 ? `<span class="text-[10px] px-1.5 py-0.5 rounded-full ${isActive ? 'bg-white/25 text-white' : 'bg-cream-200 text-ink-muted'}">📷 ${photoCount}</span>` : ''}
        </button>
      `;
    }
    container.innerHTML = html;
  }

  function renderPhotoManager() {
    const dayData = ensureDayJournalData(activeJournalDay);
    const photos = dayData.photos;

    const countEl = document.getElementById('journal-photo-count');
    if (countEl) countEl.textContent = `${photos.length} / ${MAX_PHOTOS_PER_DAY}`;

    const uploadLabel = document.getElementById('journal-photo-upload-label');
    if (uploadLabel) {
      if (photos.length >= MAX_PHOTOS_PER_DAY) {
        uploadLabel.classList.add('opacity-50', 'pointer-events-none');
      } else {
        uploadLabel.classList.remove('opacity-50', 'pointer-events-none');
      }
    }

    const managerEl = document.getElementById('journal-photo-manager');
    if (!managerEl) return;

    if (photos.length === 0) {
      managerEl.innerHTML = `<p class="text-[11px] text-ink-light text-center py-1">尚未上傳 Day ${activeJournalDay} 照片</p>`;
      return;
    }

    managerEl.innerHTML = photos
      .map(
        (photo, idx) => {
          const ref = photo.imageRef || '';
          const fallback = photo.dataUrl || '';
          const needsAsync = Boolean(ref && !fallback);
          return `
        <div class="flex items-center gap-2.5 p-2 rounded-2xl bg-cream-100 border border-cream-200">
          <div class="w-12 h-12 rounded-xl overflow-hidden shrink-0 border border-cream-300 bg-cream-200 ${needsAsync ? 'animate-pulse' : ''}">
            <img
              ${ref ? `data-idb-ref="${app().escapeHtml(ref)}"` : ''}
              ${fallback ? `data-fallback-src="${fallback}" src="${fallback}"` : ''}
              alt="已上傳照片 ${idx + 1}"
              class="w-full h-full object-cover transition-opacity duration-200 ${needsAsync ? 'opacity-0' : ''}"
            />
          </div>
          <input
            type="text"
            data-photo-caption="${photo.id}"
            value="${app().escapeHtml(photo.caption || '')}"
            maxlength="24"
            placeholder="輸入拍立得手寫註解..."
            class="flex-1 min-w-0 px-2.5 py-1.5 rounded-xl bg-cream-50 border border-cream-300 text-xs text-ink placeholder:text-ink-light focus:outline-none focus:border-forest-rose"
          />
          <button
            type="button"
            data-delete-photo="${photo.id}"
            title="移除照片"
            class="p-1.5 rounded-lg text-ink-light hover:text-forest-rose-dark hover:bg-forest-rose-soft transition-colors shrink-0"
          >
            <svg class="w-4 h-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">
              <line x1="18" y1="6" x2="6" y2="18" />
              <line x1="6" y1="6" x2="18" y2="18" />
            </svg>
          </button>
        </div>
      `;
        }
      )
      .join('');

    hydrateImagesInContainer(managerEl, journalRenderVersion);
  }

  function renderStickerPalette() {
    const paletteEl = document.getElementById('journal-sticker-palette');
    if (!paletteEl) return;

    paletteEl.innerHTML = STICKER_LIBRARY.map(
      (st) => `
        <button
          type="button"
          data-add-sticker="${st.id}"
          title="加入「${st.label}」貼紙"
          class="group flex flex-col items-center justify-center gap-1 p-2 rounded-2xl bg-cream-100 hover:bg-cream-200 border border-cream-200 hover:border-forest-sage/50 transition-all"
        >
          <span class="w-9 h-9 block transition-transform group-hover:scale-110">${st.svg}</span>
          <span class="text-[10px] text-ink-muted">${st.label}</span>
        </button>
      `
    ).join('');
  }

  function buildPolaroidGalleryHtml(photos, theme) {
    if (!photos || photos.length === 0) return '';

    const gridCols =
      photos.length === 1
        ? 'grid-cols-1 max-w-[260px] mx-auto'
        : photos.length === 2
        ? 'grid-cols-2 max-w-[460px] mx-auto gap-5'
        : 'grid-cols-3 gap-3.5';

    const tapeClasses = ['washi-tape-rose', 'washi-tape-sage', 'washi-tape-ochre'];
    const morandiTapeClasses = [
      'washi-tape-morandi-sage',
      'washi-tape-morandi-blue',
      'washi-tape-morandi-rose',
    ];

    return `
      <div class="my-5 grid ${gridCols} items-center">
        ${photos
          .map((photo, idx) => {
            const tiltClass = `polaroid-tilt-${idx % 3}`;
            const tapeHtml =
              theme === 'japanese'
                ? `<span class="washi-tape ${tapeClasses[idx % 3]} absolute -top-2.5 left-1/2 -translate-x-1/2 w-14 h-4 -rotate-2"></span>`
                : theme === 'vintage'
                ? `<span class="washi-tape washi-tape-ochre absolute -top-2.5 left-1/2 -translate-x-1/2 w-12 h-3.5 rotate-2 opacity-75"></span>`
                : theme === 'morandi'
                ? `<span class="washi-tape ${morandiTapeClasses[idx % 3]} absolute -top-2.5 left-1/2 -translate-x-1/2 w-14 h-3.5 -rotate-1 opacity-85"></span>`
                : '';

            const captionFont =
              theme === 'japanese'
                ? 'journal-hand-accent text-xs text-[#64756C]'
                : theme === 'vintage'
                ? 'font-serif italic text-[11px] text-[#6B543E]'
                : theme === 'morandi'
                ? 'font-serif italic text-[11px] text-[#7D766F]'
                : 'font-sans text-[10px] tracking-wider uppercase text-ink-muted';

            const imgToneClass =
              theme === 'vintage'
                ? 'sepia-[0.22] contrast-[0.96]'
                : theme === 'morandi'
                ? 'saturate-[0.82] contrast-[0.96]'
                : '';

            const ref = photo.imageRef || '';
            const fallback = photo.dataUrl || '';
            const needsAsync = Boolean(ref && !fallback);

            return `
              <figure class="polaroid-card ${tiltClass} relative">
                ${tapeHtml}
                <div class="aspect-[4/3] w-full overflow-hidden bg-cream-200 ${needsAsync ? 'animate-pulse' : ''}">
                  <img
                    ${ref ? `data-idb-ref="${app().escapeHtml(ref)}"` : ''}
                    ${fallback ? `data-fallback-src="${fallback}" src="${fallback}"` : ''}
                    alt="${app().escapeHtml(photo.caption || `Day ${activeJournalDay} 旅途照片`)}"
                    class="w-full h-full object-cover transition-opacity duration-200 ${imgToneClass} ${needsAsync ? 'opacity-0' : ''}"
                  />
                </div>
                <figcaption class="mt-2 text-center truncate px-1 min-h-[16px] ${captionFont}">
                  ${app().escapeHtml(photo.caption || `Moment #0${idx + 1}`)}
                </figcaption>
              </figure>
            `;
          })
          .join('')}
      </div>
    `;
  }

  function buildJournalPageInnerHtml(pageEntry, theme) {
    const state = app().getState();
    const dayNum = pageEntry.dayNum;
    const dayData = ensureDayJournalData(dayNum);
    const dateLabel = app().getDateForDay(dayNum);
    const tripTitle = state.title || state.trip?.title || '我的旅行手帳';

    const polaroidHtml = pageEntry.showPolaroids ? buildPolaroidGalleryHtml(dayData.photos, theme) : '';
    const dayBasePadded = String(dayNum).padStart(2, '0');
    const dayNumPadded = pageEntry.subPageIndex > 0 ? `${dayBasePadded}（續）` : dayBasePadded;
    const pageNumPadded = String(pageEntry.globalPage).padStart(2, '0');
    const totalPagesPadded = String(pageEntry.totalBookPages).padStart(2, '0');
    const resolvedWeather = pageEntry.showMeta ? getEffectiveJournalWeather(dayNum, dayData) : '';
    const weatherMeta = WEATHER_OPTIONS[resolvedWeather] || null;
    const moodMeta = pageEntry.showMeta ? MOOD_OPTIONS[dayData.mood] || null : null;
    const summaryText = pageEntry.showMeta ? (dayData.summary || '').trim() : '';

    const payload = {
      tripTitle,
      dayNumPadded,
      pageNumPadded,
      totalPagesPadded,
      dateLabel,
      totalDays: pageEntry.totalBookPages,
      spots: pageEntry.spots,
      polaroidHtml,
      weatherMeta,
      moodMeta,
      summaryText,
    };

    if (theme === 'japanese') return renderJapaneseLayout(payload);
    if (theme === 'vintage') return renderVintageLayout(payload);
    if (theme === 'morandi') return renderMorandiLayout(payload);
    return renderMagazineLayout(payload);
  }

  function renderJournalPage(pageEntry = null) {
    const canvas = document.getElementById('journal-page-canvas');
    const contentEl = document.getElementById('journal-page-content');
    if (!canvas || !contentEl) return;

    const bookPages = buildJournalBookPages();
    const activePage = pageEntry || getActiveBookPage(bookPages);
    const state = app().getState();
    const theme = state.journal?.theme || 'japanese';

    // Sync theme class on canvas
    canvas.classList.remove(
      'journal-theme-japanese',
      'journal-theme-vintage',
      'journal-theme-magazine',
      'journal-theme-morandi'
    );
    canvas.classList.add(`journal-theme-${theme}`);

    journalRenderVersion++;
    const currentVersion = journalRenderVersion;
    contentEl.innerHTML = buildJournalPageInnerHtml(activePage, theme);
    hydrateImagesInContainer(contentEl, currentVersion);
  }

  function buildDailyMetaAndSummaryHtml({ weatherMeta, moodMeta, summaryText }, theme) {
    if (!weatherMeta && !moodMeta && !summaryText) return '';

    const badgesHtml = [
      weatherMeta ? `${weatherMeta.icon} ${weatherMeta.label}` : '',
      moodMeta ? `${moodMeta.icon} ${moodMeta.label}` : '',
    ]
      .filter(Boolean)
      .map((text) => {
        if (theme === 'vintage') {
          return `<span class="px-2.5 py-0.5 rounded-xs bg-[#EFE4D0] border border-[#CDB998] text-[11px] font-serif text-[#5C4530]">${text}</span>`;
        }
        if (theme === 'magazine') {
          return `<span class="px-2.5 py-0.5 border border-[#DCE3DE] text-[11px] tracking-wider text-[#43564D]">${text}</span>`;
        }
        if (theme === 'morandi') {
          return `<span class="px-2.5 py-0.5 rounded-full bg-[#E6EBE6] text-[11px] text-[#58665A]">${text}</span>`;
        }
        return `<span class="px-2.5 py-0.5 rounded-full bg-[#E6EDE8] text-[11px] text-[#2C3E35]">${text}</span>`;
      })
      .join('');

    let summaryHtml = '';
    if (summaryText) {
      const escaped = app().escapeHtml(summaryText);
      if (theme === 'vintage') {
        summaryHtml = `<blockquote class="vintage-scrap-card px-4 py-2.5 rounded-xs text-xs sm:text-sm italic text-[#4B392A] leading-relaxed">「${escaped}」</blockquote>`;
      } else if (theme === 'magazine') {
        summaryHtml = `<blockquote class="pl-3.5 border-l-2 border-[#2C3E35] font-serif italic text-xs sm:text-sm text-[#2C3E35] leading-relaxed">“${escaped}”</blockquote>`;
      } else if (theme === 'morandi') {
        summaryHtml = `<blockquote class="morandi-art-card rounded-xl px-4 py-2.5 text-xs sm:text-sm italic text-[#5E5954] border-l-4 border-l-[#C9A9A6] leading-relaxed">「${escaped}」</blockquote>`;
      } else {
        summaryHtml = `<blockquote class="bg-[#FFFFFF]/85 border border-dashed border-[#6B8E78]/50 rounded-2xl px-4 py-2.5 text-xs sm:text-sm text-[#2C3E35] leading-relaxed">✎「${escaped}」</blockquote>`;
      }
    }

    return `
      <div class="mt-4 space-y-2">
        ${badgesHtml ? `<div class="flex flex-wrap items-center gap-1.5">${badgesHtml}</div>` : ''}
        ${summaryHtml}
      </div>
    `;
  }

  // -------------------- LAYOUT A (Default): 森林棉紙手繪風 --------------------
  function renderJapaneseLayout(payload) {
    const { tripTitle, dayNumPadded, dateLabel, totalDays, spots, polaroidHtml } = payload;
    const metaBlockHtml = buildDailyMetaAndSummaryHtml(payload, 'japanese');
    const spotsHtml =
      spots.length === 0
        ? `<div class="my-auto py-12 text-center text-sm text-[#64756C] border border-dashed border-[#DCE3DE] rounded-2xl bg-[#FFFFFF]/80">
            今天還沒有行程筆記，回到「旅行管家」新增景點就會自動出現在手帳裡囉 ✎
          </div>`
        : `<div class="space-y-4 mt-2">
            ${spots
              .map(
                (spot) => `
                <div class="relative pl-5 border-l-2 border-dashed border-[#6B8E78]/65">
                  <span class="absolute -left-[6px] top-1.5 w-2.5 h-2.5 rounded-full bg-[#6B8E78] ring-4 ring-[#F7F8F5]"></span>
                  <div class="flex flex-wrap items-baseline gap-2">
                    <span class="journal-hand-accent text-base font-semibold text-[#D98A6C]">${app().escapeHtml(spot.time || '--:--')}</span>
                    <h4 class="text-base font-bold text-[#2C3E35]">${app().escapeHtml(spot.name)}</h4>
                    <span class="text-[10px] px-2 py-0.5 rounded-full bg-[#E6EDE8] text-[#2C3E35]">${app().escapeHtml(spot.category || '景點')}</span>
                  </div>
                  ${
                    spot.location
                      ? `<div class="text-xs text-[#64756C] mt-0.5 flex items-center gap-1">
                          <span class="text-[#D98A6C]">⌖</span><span>${app().escapeHtml(spot.location)}</span>
                        </div>`
                      : ''
                  }
                  ${
                    spot.notes
                      ? `<p class="mt-1.5 text-sm leading-relaxed text-[#2C3E35]/90 bg-[#FFFFFF]/90 rounded-xl px-3.5 py-2 border border-[#DCE3DE] whitespace-pre-line">
                          ${app().escapeHtml(spot.notes)}
                        </p>`
                      : ''
                  }
                </div>
              `
              )
              .join('')}
          </div>`;

    return `
      <!-- Corner Washi Tapes -->
      <span class="washi-tape washi-tape-sage absolute -top-2 -left-6 w-28 h-6 -rotate-[28deg] pointer-events-none"></span>
      <span class="washi-tape washi-tape-rose absolute -top-2 -right-6 w-28 h-6 rotate-[28deg] pointer-events-none"></span>

      <div class="journal-page-inner">
        <!-- Header -->
        <header class="shrink-0 pb-4 border-b-2 border-dashed border-[#DCE3DE] flex items-end justify-between gap-3">
          <div>
            <div class="inline-flex items-center gap-2">
              <span class="journal-hand-accent text-2xl sm:text-3xl font-semibold text-[#6B8E78]">Day ${dayNumPadded}</span>
              ${dateLabel ? `<span class="text-xs px-2.5 py-0.5 rounded-full bg-[#E6EDE8] text-[#2C3E35]">${app().escapeHtml(dateLabel)}</span>` : ''}
            </div>
            <h3 class="text-xl sm:text-2xl font-bold text-[#2C3E35] mt-1 tracking-wide">${app().escapeHtml(tripTitle)}</h3>
          </div>
          <div class="text-right shrink-0">
            <span class="journal-hand-accent text-sm text-[#D98A6C] block">Forest Journal</span>
            <span class="text-[11px] text-[#64756C]">p.${payload.pageNumPadded} / ${payload.totalPagesPadded}</span>
          </div>
        </header>

        <!-- Body -->
        <div class="journal-page-body">
          <!-- Weather, Mood & Daily Summary -->
          ${metaBlockHtml}

          <!-- Polaroid Photos -->
          ${polaroidHtml}

          <!-- Itinerary Entries -->
          <div class="mt-2">
            <div class="inline-flex items-center gap-1.5 mb-3">
              <span class="washi-tape washi-tape-sage px-3 py-0.5 text-xs font-bold text-[#2C3E35] rounded-xs">✦ 今日森林散步筆記</span>
            </div>
            ${spotsHtml}
          </div>
        </div>

        <!-- Footer -->
        <footer class="journal-page-footer border-t border-dashed border-[#DCE3DE] flex items-center justify-between text-[11px] text-[#64756C]">
          <span class="journal-hand-accent text-sm text-[#6B8E78]">Keep collecting quiet forest moments ✿</span>
          <span>PAGE ${payload.pageNumPadded} / ${payload.totalPagesPadded}</span>
        </footer>
      </div>
    `;
  }

  // -------------------- LAYOUT B: 復古牛皮紙拼貼風 --------------------
  function renderVintageLayout(payload) {
    const { tripTitle, dayNumPadded, dateLabel, totalDays, spots, polaroidHtml } = payload;
    const metaBlockHtml = buildDailyMetaAndSummaryHtml(payload, 'vintage');
    const spotsHtml =
      spots.length === 0
        ? `<div class="vintage-scrap-card p-8 text-center text-sm text-[#6E563F] rounded-sm">
            此日尚未留下行程足跡，請於「旅行管家」填寫景點與筆記。
          </div>`
        : `<div class="space-y-3.5">
            ${spots
              .map(
                (spot) => `
                <div class="vintage-scrap-card p-3.5 sm:p-4 rounded-xs relative">
                  <div class="flex items-center justify-between gap-2 border-b border-[#DFD0B8] pb-1.5 mb-2">
                    <div class="flex items-center gap-2 min-w-0">
                      <span class="font-mono text-xs font-semibold px-2 py-0.5 bg-[#4B392A] text-[#F5ECD9] rounded-xs shrink-0">
                        ${app().escapeHtml(spot.time || '--:--')}
                      </span>
                      <h4 class="font-serif text-base font-semibold text-[#3C2D21] truncate">${app().escapeHtml(spot.name)}</h4>
                    </div>
                    <span class="text-[10px] tracking-widest text-[#7E6247] shrink-0">${app().escapeHtml(spot.category || '景點')}</span>
                  </div>
                  ${
                    spot.location
                      ? `<div class="text-xs text-[#735A43] mb-1.5">⌖ ${app().escapeHtml(spot.location)}</div>`
                      : ''
                  }
                  ${
                    spot.notes
                      ? `<p class="text-xs sm:text-sm leading-relaxed text-[#4C3B2D] whitespace-pre-line">${app().escapeHtml(spot.notes)}</p>`
                      : ''
                  }
                </div>
              `
              )
              .join('')}
          </div>`;

    return `
      <!-- Vintage Postmark SVG in Upper Right -->
      <div class="absolute top-3 right-3 pointer-events-none z-0">
        ${getVintagePostmarkSvg(dateLabel || `DAY ${dayNumPadded}`)}
      </div>

      <div class="journal-page-inner relative">
        <!-- Header Scrap Card -->
        <header class="shrink-0 vintage-scrap-card p-4 sm:p-5 rounded-xs max-w-[78%] relative -rotate-[0.6deg] mb-4">
          <span class="washi-tape washi-tape-ochre absolute -top-2.5 left-6 w-16 h-4 rotate-2"></span>
          <div class="text-[10px] font-mono tracking-[0.22em] uppercase text-[#8A6949]">
            TRAVEL LOGBOOK · DAY ${dayNumPadded} ${dateLabel ? `// ${app().escapeHtml(dateLabel)}` : ''}
          </div>
          <h3 class="font-serif text-xl sm:text-2xl font-bold text-[#3B2B1E] mt-1 tracking-wide">
            ${app().escapeHtml(tripTitle)}
          </h3>
        </header>

        <!-- Body -->
        <div class="journal-page-body">
          <!-- Weather, Mood & Daily Summary -->
          ${metaBlockHtml}

          <!-- Polaroid Photos -->
          ${polaroidHtml}

          <!-- Scrapbook Itinerary Notes -->
          <div class="mt-2">
            <div class="flex items-center gap-2 mb-3">
              <span class="text-[11px] font-mono tracking-[0.2em] uppercase text-[#6D5137] font-semibold">FIELD NOTES</span>
              <span class="flex-1 h-[1px] bg-[#B89B75]"></span>
            </div>
            ${spotsHtml}
          </div>
        </div>

        <!-- Footer -->
        <footer class="journal-page-footer border-t border-[#BEA27D] flex items-center justify-between text-[11px] font-mono text-[#6F553C]">
          <span>ARCHIVE NO. ${payload.pageNumPadded} / ${payload.totalPagesPadded}</span>
          <span>POSTCARD MEMORIES</span>
        </footer>
      </div>
    `;
  }

  // -------------------- LAYOUT C: 極簡雜誌風 --------------------
  function renderMagazineLayout(payload) {
    const { tripTitle, dayNumPadded, dateLabel, totalDays, spots, polaroidHtml } = payload;
    const metaBlockHtml = buildDailyMetaAndSummaryHtml(payload, 'magazine');
    const spotsHtml =
      spots.length === 0
        ? `<div class="py-14 text-center text-xs tracking-wider text-ink-light border-y border-[#DCE3DE]">
            NO ITINERARY ENTRIES RECORDED FOR DAY ${dayNumPadded}
          </div>`
        : `<div class="divide-y divide-[#E6EDE8] border-t border-[#2C3E35]">
            ${spots
              .map(
                (spot) => `
                <div class="py-4 grid grid-cols-12 gap-3 items-start">
                  <div class="col-span-3 sm:col-span-2">
                    <div class="font-mono text-xs font-medium text-[#2C3E35]">${app().escapeHtml(spot.time || '--:--')}</div>
                    <div class="text-[10px] tracking-wider text-[#6B8E78] mt-0.5">${app().escapeHtml(spot.category || '景點')}</div>
                  </div>
                  <div class="col-span-9 sm:col-span-10 space-y-1">
                    <h4 class="font-serif text-base font-semibold text-[#2C3E35] tracking-wide">${app().escapeHtml(spot.name)}</h4>
                    ${
                      spot.location
                        ? `<div class="text-[11px] text-[#64756C] tracking-wide">${app().escapeHtml(spot.location)}</div>`
                        : ''
                    }
                    ${
                      spot.notes
                        ? `<p class="text-xs sm:text-sm text-[#43564D] leading-relaxed pt-1 whitespace-pre-line">${app().escapeHtml(spot.notes)}</p>`
                        : ''
                    }
                  </div>
                </div>
              `
              )
              .join('')}
          </div>`;

    return `
      <div class="journal-page-inner">
        <!-- Editorial Masthead -->
        <header class="shrink-0 space-y-4 pb-5 border-b border-[#2C3E35]">
          <div class="flex items-center justify-between text-[10px] tracking-[0.25em] uppercase text-[#64756C]">
            <span>VOYAGE EDITORIAL</span>
            <span>ISSUE ${payload.pageNumPadded} / ${payload.totalPagesPadded}</span>
          </div>

          <div class="flex items-end justify-between gap-4 pt-1">
            <div class="space-y-1">
              <div class="font-display italic text-4xl sm:text-5xl leading-none text-[#2C3E35]">
                Day ${dayNumPadded}
              </div>
              <h3 class="font-serif text-lg sm:text-xl font-semibold text-[#2C3E35] tracking-wider pt-1">
                ${app().escapeHtml(tripTitle)}
              </h3>
            </div>
            ${
              dateLabel
                ? `<div class="text-right shrink-0">
                    <div class="text-[10px] tracking-[0.2em] uppercase text-[#6B8E78]">DATE</div>
                    <div class="font-serif text-sm text-[#2C3E35] mt-0.5">${app().escapeHtml(dateLabel)}</div>
                  </div>`
                : ''
            }
          </div>
        </header>

        <!-- Body -->
        <div class="journal-page-body">
          <!-- Weather, Mood & Daily Summary -->
          ${metaBlockHtml}

          <!-- Polaroid Showcase -->
          ${polaroidHtml}

          <!-- Minimalist Editorial Itinerary -->
          <div class="mt-3">
            <div class="text-[10px] tracking-[0.24em] uppercase text-[#64756C] mb-2.5">
              ITINERARY &amp; REFLECTIONS
            </div>
            ${spotsHtml}
          </div>
        </div>

        <!-- Editorial Footer -->
        <footer class="journal-page-footer border-t border-[#DCE3DE] flex items-center justify-between text-[10px] tracking-[0.2em] uppercase text-[#64756C]">
          <span>CURATED JOURNEY</span>
          <span>PAGE ${payload.pageNumPadded} / ${payload.totalPagesPadded}</span>
        </footer>
      </div>
    `;
  }

  // -------------------- LAYOUT D: 莫蘭迪色系風 (Morandi Art) --------------------
  function renderMorandiLayout(payload) {
    const { tripTitle, dayNumPadded, dateLabel, totalDays, spots, polaroidHtml } = payload;
    const metaBlockHtml = buildDailyMetaAndSummaryHtml(payload, 'morandi');
    const morandiPalette = [
      { bar: '#9EA99F', pillBg: '#E6EBE6', pillText: '#58665A' }, // Dusty Sage
      { bar: '#95A3B0', pillBg: '#E4E9EE', pillText: '#556472' }, // Muted Slate Blue
      { bar: '#C9A9A6', pillBg: '#F1E7E6', pillText: '#7D5E5B' }, // Misty Dusty Rose
      { bar: '#BFAEA0', pillBg: '#EFEAE4', pillText: '#756558' }, // Warm Taupe
    ];

    const spotsHtml =
      spots.length === 0
        ? `<div class="morandi-art-card rounded-2xl py-12 px-5 text-center text-sm text-[#7D766F]">
            今日畫布尚留白，回到「旅行管家」加入景點後將以莫蘭迪色塊呈現 ✦
          </div>`
        : `<div class="space-y-3.5">
            ${spots
              .map((spot, idx) => {
                const tone = morandiPalette[idx % morandiPalette.length];
                return `
                <div class="morandi-art-card rounded-2xl p-4 relative overflow-hidden">
                  <span class="absolute left-0 top-0 bottom-0 w-1.5" style="background-color: ${tone.bar};"></span>
                  <div class="pl-2.5 space-y-1.5">
                    <div class="flex flex-wrap items-center justify-between gap-2">
                      <div class="flex flex-wrap items-center gap-2 min-w-0">
                        <span class="font-mono text-xs font-medium px-2 py-0.5 rounded-md" style="background-color: ${tone.pillBg}; color: ${tone.pillText};">
                          ${app().escapeHtml(spot.time || '--:--')}
                        </span>
                        <h4 class="font-serif text-base font-semibold text-[#4A4744]">
                          ${app().escapeHtml(spot.name)}
                        </h4>
                      </div>
                      <span class="text-[10px] px-2 py-0.5 rounded-full shrink-0" style="background-color: ${tone.pillBg}; color: ${tone.pillText};">
                        ${app().escapeHtml(spot.category || '景點')}
                      </span>
                    </div>
                    ${
                      spot.location
                        ? `<div class="text-xs text-[#7D766F] flex items-center gap-1">
                            <span style="color: ${tone.bar};">●</span>
                            <span>${app().escapeHtml(spot.location)}</span>
                          </div>`
                        : ''
                    }
                    ${
                      spot.notes
                        ? `<p class="text-xs sm:text-sm leading-relaxed text-[#5E5954] pt-1 border-t border-[#EAE4DC] whitespace-pre-line">
                            ${app().escapeHtml(spot.notes)}
                          </p>`
                        : ''
                    }
                  </div>
                </div>
              `;
              })
              .join('')}
          </div>`;

    return `
      <!-- Top Subtle Morandi Color Palette Bar -->
      <div class="grid grid-cols-4 h-1.5 w-full pointer-events-none">
        <span style="background-color: #9EA99F;"></span>
        <span style="background-color: #95A3B0;"></span>
        <span style="background-color: #C9A9A6;"></span>
        <span style="background-color: #BFAEA0;"></span>
      </div>

      <div class="journal-page-inner">
        <!-- Morandi Art Header -->
        <header class="shrink-0 pb-5 border-b border-[#D8D2C8] flex items-end justify-between gap-4">
          <div class="space-y-1.5">
            <div class="inline-flex items-center gap-2 text-[10px] tracking-[0.26em] uppercase text-[#8A8279]">
              <span>MORANDI ATELIER</span>
              <span>·</span>
              <span>NO. ${dayNumPadded}</span>
            </div>
            <h3 class="font-serif text-xl sm:text-2xl font-semibold text-[#4A4744] tracking-wide">
              ${app().escapeHtml(tripTitle)}
            </h3>
          </div>

          <div class="text-right shrink-0 space-y-1">
            <div class="font-display italic text-3xl sm:text-4xl leading-none text-[#7E8C84]">
              Day ${dayNumPadded}
            </div>
            ${
              dateLabel
                ? `<span class="inline-block text-[11px] px-2.5 py-0.5 rounded-full bg-[#E4E9EE] text-[#556472]">
                    ${app().escapeHtml(dateLabel)}
                  </span>`
                : ''
            }
          </div>
        </header>

        <!-- Body -->
        <div class="journal-page-body">
          <!-- Weather, Mood & Daily Summary -->
          ${metaBlockHtml}

          <!-- Polaroid Showcase -->
          ${polaroidHtml}

          <!-- Morandi Palette Itinerary Cards -->
          <div class="mt-2">
            <div class="flex items-center gap-2.5 mb-3">
              <span class="inline-flex items-center gap-1">
                <span class="w-2 h-2 rounded-full bg-[#9EA99F]"></span>
                <span class="w-2 h-2 rounded-full bg-[#95A3B0]"></span>
                <span class="w-2 h-2 rounded-full bg-[#C9A9A6]"></span>
              </span>
              <span class="text-[11px] tracking-[0.18em] uppercase text-[#7D766F] font-medium">
                QUIET MOMENTS &amp; NOTES
              </span>
              <span class="flex-1 h-[1px] bg-[#DDD7CE]"></span>
            </div>
            ${spotsHtml}
          </div>
        </div>

        <!-- Calm Art-Book Footer -->
        <footer class="journal-page-footer border-t border-[#D8D2C8] flex items-center justify-between text-[10px] tracking-[0.2em] uppercase text-[#8A8279]">
          <span>STILLNESS &amp; LIGHT</span>
          <span>PAGE ${payload.pageNumPadded} / ${payload.totalPagesPadded}</span>
        </footer>
      </div>
    `;
  }

  // ==================== STICKERS LAYER & DRAG INTERACTION ====================
  function buildPlacedStickersHtml(dayNum, interactive = true, subPageIndex = 0) {
    const dayData = ensureDayJournalData(dayNum);
    return dayData.stickers
      .filter((st) => (Number(st.pageIndex) || 0) === subPageIndex)
      .map((st) => {
        const def = STICKER_LIBRARY.find((item) => item.id === st.type);
        if (!def) return '';
        const isSelected = interactive && st.id === selectedStickerId;
        const sizePx = st.size || 62;
        const rotation = st.rotation || 0;

        return `
          <div
            class="placed-sticker ${isSelected ? 'selected' : ''}"
            ${interactive ? `data-placed-sticker="${st.id}"` : ''}
            style="left: ${st.x}%; top: ${st.y}%;"
          >
            ${
              interactive
                ? `<div class="sticker-controls" data-sticker-controls="true">
                    <button type="button" data-sticker-action="rotate" data-sticker-id="${st.id}" title="旋轉" class="px-1.5 py-0.5 text-[11px] hover:text-forest-ochre">↻</button>
                    <button type="button" data-sticker-action="smaller" data-sticker-id="${st.id}" title="縮小" class="px-1.5 py-0.5 text-[11px] hover:text-forest-sage">－</button>
                    <button type="button" data-sticker-action="larger" data-sticker-id="${st.id}" title="放大" class="px-1.5 py-0.5 text-[11px] hover:text-forest-sage">＋</button>
                    <button type="button" data-sticker-action="delete" data-sticker-id="${st.id}" title="移除" class="px-1.5 py-0.5 text-[11px] hover:text-forest-rose">✕</button>
                  </div>`
                : ''
            }
            <div class="placed-sticker-ring">
              <div
                class="placed-sticker-inner"
                style="width: ${sizePx}px; height: ${sizePx}px; transform: rotate(${rotation}deg);"
              >
                ${def.svg}
              </div>
            </div>
          </div>
        `;
      })
      .join('');
  }

  function renderPlacedStickers() {
    const layer = document.getElementById('journal-stickers-layer');
    if (!layer) return;
    layer.innerHTML = buildPlacedStickersHtml(activeJournalDay, true, activeSubPageIndex);
  }

  // ==================== EXPORT: MULTI-PAGE PRINT & HIGH-RES PNG ====================
  async function populatePrintAllPages() {
    const printContainer = document.getElementById('journal-print-all-pages');
    if (!printContainer || !app()) return;

    const state = app().getState();
    const theme = state.journal?.theme || 'japanese';
    const bookPages = buildJournalBookPages();

    let pagesHtml = '';
    for (const pageEntry of bookPages) {
      pagesHtml += `
        <article class="journal-print-sheet journal-theme-${theme} relative flex flex-col">
          <div class="relative z-10 h-full flex flex-col flex-1">
            ${buildJournalPageInnerHtml(pageEntry, theme)}
          </div>
          <div class="absolute inset-0 z-20 pointer-events-none">
            ${buildPlacedStickersHtml(pageEntry.dayNum, false, pageEntry.subPageIndex)}
          </div>
        </article>
      `;
    }
    printContainer.innerHTML = pagesHtml;
    await hydrateImagesInContainer(printContainer);
    await waitForImagesLoaded(printContainer);
  }

  async function exportCurrentPageAsPng() {
    const btn = document.getElementById('btn-export-png');
    const canvasEl = document.getElementById('journal-page-canvas');
    if (!canvasEl) return;

    if (typeof window.html2canvas !== 'function') {
      app().showToast('圖片匯出元件載入失敗，請確認網路連線後重新整理頁面', 'error');
      return;
    }

    // Deselect active sticker so selection outline & toolbar won't appear in PNG
    selectedStickerId = null;
    renderPlacedStickers();

    const originalHtml = btn ? btn.innerHTML : '';
    if (btn) {
      btn.disabled = true;
      btn.innerHTML = `
        <svg class="w-4 h-4 animate-spin" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
          <circle cx="12" cy="12" r="9" stroke-opacity="0.25" />
          <path d="M21 12a9 9 0 0 0-9-9" stroke-linecap="round" />
        </svg>
        <span>產生圖片中...</span>
      `;
    }

    try {
      await hydrateImagesInContainer(canvasEl);
      await waitForImagesLoaded(canvasEl);
      if (document.fonts && document.fonts.ready) {
        await document.fonts.ready;
      }

      const renderedCanvas = await window.html2canvas(canvasEl, {
        scale: 2.5,
        useCORS: true,
        allowTaint: true,
        backgroundColor: null,
        logging: false,
      });

      const state = app().getState();
      const safeTitle = (state.title || state.trip?.title || '旅行手帳').replace(/[\\/:*?"<>|]/g, '').slice(0, 24);
      const dayPadded = String(activeJournalDay).padStart(2, '0');
      const subSuffix = activeSubPageIndex > 0 ? `_p${activeSubPageIndex + 1}` : '';
      const filename = `${safeTitle}_Day${dayPadded}${subSuffix}.png`;

      const link = document.createElement('a');
      link.download = filename;
      link.href = renderedCanvas.toDataURL('image/png', 1.0);
      document.body.appendChild(link);
      link.click();
      link.remove();

      app().showToast(`已下載 Day ${activeJournalDay} 手帳圖片！`, 'success');
    } catch (err) {
      console.error('匯出 PNG 失敗：', err);
      app().showToast('匯出圖片失敗，請稍後再試', 'error');
    } finally {
      if (btn) {
        btn.disabled = false;
        btn.innerHTML = originalHtml;
      }
    }
  }

  function addStickerToCurrentDay(stickerType) {
    const dayData = ensureDayJournalData(activeJournalDay);
    const count = dayData.stickers.length;
    // Spread new stickers nicely around the corners/margins
    const presets = [
      { x: 82, y: 18, rot: 8 },
      { x: 16, y: 24, rot: -10 },
      { x: 84, y: 78, rot: -6 },
      { x: 18, y: 82, rot: 12 },
      { x: 50, y: 16, rot: -4 },
      { x: 76, y: 50, rot: 6 },
    ];
    const p = presets[count % presets.length];
    const jitterX = ((count * 7) % 11) - 5;
    const jitterY = ((count * 5) % 9) - 4;

    const newSticker = {
      id: app().uid('stk'),
      type: stickerType,
      pageIndex: activeSubPageIndex,
      x: Math.min(90, Math.max(10, p.x + jitterX)),
      y: Math.min(90, Math.max(10, p.y + jitterY)),
      rotation: p.rot,
      size: 62,
    };

    dayData.stickers.push(newSticker);
    selectedStickerId = newSticker.id;
    app().saveState();
    renderPlacedStickers();
    app().showToast('已加入貼紙，可按住自由拖曳位置', 'success');
  }

  function setupStickerDrag() {
    const layer = document.getElementById('journal-stickers-layer');
    const canvas = document.getElementById('journal-page-canvas');
    if (!layer || !canvas) return;

    let dragging = null;

    layer.addEventListener('pointerdown', (e) => {
      // Ignore clicks on control buttons
      if (e.target.closest('[data-sticker-controls]')) return;

      const stickerEl = e.target.closest('[data-placed-sticker]');
      if (!stickerEl) return;

      e.preventDefault();
      const id = stickerEl.dataset.placedSticker;
      selectedStickerId = id;

      // Update selection ring immediately without re-mounting DOM
      layer.querySelectorAll('.placed-sticker').forEach((el) => {
        el.classList.toggle('selected', el.dataset.placedSticker === id);
      });

      const dayData = ensureDayJournalData(activeJournalDay);
      const stickerObj = dayData.stickers.find((s) => s.id === id);
      if (!stickerObj) return;

      const rect = canvas.getBoundingClientRect();
      dragging = {
        id,
        el: stickerEl,
        stickerObj,
        rect,
      };

      stickerEl.setPointerCapture?.(e.pointerId);
    });

    window.addEventListener('pointermove', (e) => {
      if (!dragging) return;
      const { rect, el, stickerObj } = dragging;
      const xPct = ((e.clientX - rect.left) / rect.width) * 100;
      const yPct = ((e.clientY - rect.top) / rect.height) * 100;

      const clampedX = Math.round(Math.min(95, Math.max(5, xPct)) * 10) / 10;
      const clampedY = Math.round(Math.min(95, Math.max(5, yPct)) * 10) / 10;

      stickerObj.x = clampedX;
      stickerObj.y = clampedY;
      el.style.left = `${clampedX}%`;
      el.style.top = `${clampedY}%`;
    });

    window.addEventListener('pointerup', () => {
      if (!dragging) return;
      dragging = null;
      app().saveState();
    });

    // Click on sticker toolbar actions (rotate / resize / delete)
    layer.addEventListener('click', (e) => {
      const btn = e.target.closest('[data-sticker-action]');
      if (!btn) return;
      e.stopPropagation();

      const action = btn.dataset.stickerAction;
      const id = btn.dataset.stickerId;
      const dayData = ensureDayJournalData(activeJournalDay);
      const st = dayData.stickers.find((item) => item.id === id);
      if (!st) return;

      if (action === 'rotate') {
        st.rotation = ((st.rotation || 0) + 15) % 360;
      } else if (action === 'smaller') {
        st.size = Math.max(36, (st.size || 62) - 10);
      } else if (action === 'larger') {
        st.size = Math.min(120, (st.size || 62) + 10);
      } else if (action === 'delete') {
        dayData.stickers = dayData.stickers.filter((item) => item.id !== id);
        selectedStickerId = null;
      }

      app().saveState();
      renderPlacedStickers();
    });

    // Deselect sticker when clicking empty area of canvas
    canvas.addEventListener('click', (e) => {
      if (!e.target.closest('[data-placed-sticker]') && selectedStickerId) {
        selectedStickerId = null;
        renderPlacedStickers();
      }
    });
  }

  // ==================== EVENT BINDINGS ====================
  function bindJournalEvents() {
    // Mobile / Tablet Collapsible Toolbox Toggle
    document.getElementById('btn-toggle-journal-toolbox')?.addEventListener('click', () => {
      const panel = document.getElementById('journal-toolbox-panel');
      const btn = document.getElementById('btn-toggle-journal-toolbox');
      const label = document.getElementById('journal-toolbox-toggle-label');
      if (!panel || !btn) return;
      const isHidden = panel.classList.toggle('hidden');
      btn.setAttribute('aria-expanded', String(!isHidden));
      if (label) label.textContent = isHidden ? '展開 ▾' : '收合 ▴';
    });

    // Weather Picker (toggleable; marks weatherManual so auto-weather never overrides manual choice)
    document.getElementById('journal-weather-picker')?.addEventListener('click', (e) => {
      const btn = e.target.closest('[data-journal-weather]');
      if (!btn) return;
      const dayData = ensureDayJournalData(activeJournalDay);
      const val = btn.dataset.journalWeather;
      const currentWeather = getEffectiveJournalWeather(activeJournalDay, dayData);
      dayData.weather = currentWeather === val ? '' : val;
      dayData.weatherManual = true;
      app().saveState();
      renderDayMetaControls();
      renderJournalPage();
    });

    // Mood Picker (toggleable)
    document.getElementById('journal-mood-picker')?.addEventListener('click', (e) => {
      const btn = e.target.closest('[data-journal-mood]');
      if (!btn) return;
      const dayData = ensureDayJournalData(activeJournalDay);
      const val = btn.dataset.journalMood;
      dayData.mood = dayData.mood === val ? '' : val;
      app().saveState();
      renderDayMetaControls();
      renderJournalPage();
    });

    // One-Line Daily Summary Input
    document.getElementById('journal-day-summary-input')?.addEventListener('input', (e) => {
      const dayData = ensureDayJournalData(activeJournalDay);
      dayData.summary = e.target.value;
      app().saveState();
      renderJournalPage();
    });

    // Theme Switcher
    document.getElementById('journal-theme-switcher')?.addEventListener('click', (e) => {
      const btn = e.target.closest('[data-journal-theme]');
      if (!btn) return;
      const theme = btn.dataset.journalTheme;
      const state = app().getState();
      if (!state.journal) state.journal = { theme, days: {} };
      state.journal.theme = theme;
      app().saveState();
      render();
    });

    // Day Switcher (jumps to page 1 of selected day)
    document.getElementById('journal-day-tabs')?.addEventListener('click', (e) => {
      const btn = e.target.closest('[data-journal-day]');
      if (!btn) return;
      activeJournalDay = Number(btn.dataset.journalDay);
      activeSubPageIndex = 0;
      selectedStickerId = null;
      render();
    });

    // Pagination Prev / Next & Direct Page Number Pills
    const stepPage = (delta, scrollToTop) => {
      const bookPages = buildJournalBookPages();
      const cur = getActiveBookPage(bookPages);
      goToBookPage(cur.globalPage + delta, scrollToTop);
    };
    document.getElementById('btn-journal-prev-top')?.addEventListener('click', () => stepPage(-1, false));
    document.getElementById('btn-journal-next-top')?.addEventListener('click', () => stepPage(1, false));
    document.getElementById('btn-journal-prev-bottom')?.addEventListener('click', () => stepPage(-1, true));
    document.getElementById('btn-journal-next-bottom')?.addEventListener('click', () => stepPage(1, true));
    document.getElementById('journal-page-pills-bottom')?.addEventListener('click', (e) => {
      const btn = e.target.closest('[data-journal-go-page]');
      if (!btn) return;
      goToBookPage(Number(btn.dataset.journalGoPage), true);
    });

    // Photo Upload (auto-compress <=1600px / <=300KB Blob into IndexedDB)
    document.getElementById('journal-photo-input')?.addEventListener('change', async (e) => {
      const files = Array.from(e.target.files || []);
      e.target.value = '';
      if (files.length === 0) return;

      const trip = app().getState();
      const dayData = ensureDayJournalData(activeJournalDay);
      const remaining = MAX_PHOTOS_PER_DAY - dayData.photos.length;
      if (remaining <= 0) {
        app().showToast(`Day ${activeJournalDay} 最多只能上傳 ${MAX_PHOTOS_PER_DAY} 張照片`, 'error');
        return;
      }

      const toProcess = files.slice(0, remaining);
      let addedCount = 0;

      for (const file of toProcess) {
        if (!file.type.startsWith('image/')) continue;
        try {
          const photoId = app().uid('img');
          const blob = await window.TravelStorage.compressImageToBlob(file, {
            maxEdge: 1600,
            targetBytes: 300 * 1024,
          });
          const saved = await window.TravelStorage.saveImage(trip.id, photoId, blob, 'journal_photo');
          const photoEntry = {
            id: photoId,
            imageRef: saved.key,
            caption: '',
          };
          if (!saved.storedInIdb && saved.fallbackDataUrl) {
            photoEntry.dataUrl = saved.fallbackDataUrl;
          }
          dayData.photos.push(photoEntry);
          addedCount++;
        } catch (err) {
          console.error(err);
          app().showToast('部分照片處理失敗，請嘗試其他圖片', 'error');
        }
      }

      if (addedCount > 0) {
        app().saveState();
        render();
        app().refreshStorageWarning?.();
        app().showToast(`已壓縮並貼上 ${addedCount} 張拍立得照片`, 'success');
      }
      if (files.length > remaining) {
        app().showToast(`每日上限 ${MAX_PHOTOS_PER_DAY} 張，僅匯入前 ${remaining} 張`, 'info');
      }
    });

    // Photo Caption Edit & Delete
    const photoManager = document.getElementById('journal-photo-manager');
    photoManager?.addEventListener('input', (e) => {
      const input = e.target.closest('[data-photo-caption]');
      if (!input) return;
      const dayData = ensureDayJournalData(activeJournalDay);
      const photo = dayData.photos.find((p) => p.id === input.dataset.photoCaption);
      if (photo) {
        photo.caption = input.value;
        app().saveState();
        renderJournalPage();
      }
    });

    photoManager?.addEventListener('click', async (e) => {
      const delBtn = e.target.closest('[data-delete-photo]');
      if (!delBtn) return;
      const dayData = ensureDayJournalData(activeJournalDay);
      const target = dayData.photos.find((p) => p.id === delBtn.dataset.deletePhoto);
      if (target?.imageRef && window.TravelStorage) {
        await window.TravelStorage.deleteImage(target.imageRef);
      }
      dayData.photos = dayData.photos.filter((p) => p.id !== delBtn.dataset.deletePhoto);
      app().saveState();
      render();
      app().refreshStorageWarning?.();
      app().showToast('已移除該張拍立得照片', 'info');
    });

    // Sticker Palette Click
    document.getElementById('journal-sticker-palette')?.addEventListener('click', (e) => {
      const btn = e.target.closest('[data-add-sticker]');
      if (!btn) return;
      addStickerToCurrentDay(btn.dataset.addSticker);
    });

    // Clear Current Page Stickers
    document.getElementById('btn-clear-day-stickers')?.addEventListener('click', () => {
      const dayData = ensureDayJournalData(activeJournalDay);
      const currentPageStickers = dayData.stickers.filter(
        (st) => (Number(st.pageIndex) || 0) === activeSubPageIndex
      );
      if (currentPageStickers.length === 0) {
        app().showToast('本頁目前沒有貼紙', 'info');
        return;
      }
      dayData.stickers = dayData.stickers.filter(
        (st) => (Number(st.pageIndex) || 0) !== activeSubPageIndex
      );
      selectedStickerId = null;
      app().saveState();
      renderPlacedStickers();
      app().showToast('已清除本頁所有貼紙', 'info');
    });

    // Download High-Res PNG
    document.getElementById('btn-export-png')?.addEventListener('click', exportCurrentPageAsPng);

    // Print / Save PDF (All Days, 1 Day per Page — await IndexedDB images before print)
    document.getElementById('btn-print-journal')?.addEventListener('click', async () => {
      selectedStickerId = null;
      renderPlacedStickers();
      await populatePrintAllPages();
      window.print();
    });

    // Also support browser Ctrl+P directly
    window.addEventListener('beforeprint', () => {
      populatePrintAllPages();
    });

    setupStickerDrag();
  }

  // ==================== INIT ====================
  function resetForTrip() {
    activeJournalDay = 1;
    selectedStickerId = null;
  }

  window.TravelJournal = { render, resetForTrip };

  document.addEventListener('DOMContentLoaded', () => {
    bindJournalEvents();
    render();
  });
})();
