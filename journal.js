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

  // ==================== CURATED SVG TRAVEL STICKERS (THEME-LINKED + CLASSIC) ====================
  const THEME_TO_STICKER_CATEGORY = {
    starlight: 'film',
    terracotta: 'stationery',
    skycloud: 'island',
    iceblue: 'architecture',
  };

  const STICKER_CATEGORY_META = [
    { id: 'recommended', label: '專屬推薦' },
    { id: 'all', label: '全部' },
    { id: 'film', label: '膠片與夜景', linkedThemeName: '星夜微光' },
    { id: 'stationery', label: '日系方眼', linkedThemeName: '暖陽陶土' },
    { id: 'island', label: '海島度假', linkedThemeName: '晴空雲朵' },
    { id: 'architecture', label: '建築旅途', linkedThemeName: '雪花冰藍' },
    { id: 'classic', label: '森林經典', linkedThemeName: '森林手繪' },
  ];

  const STICKER_LIBRARY = [
    // ---------- 1. 膠片與夜景（↔ 星夜微光 #D9B69A / #F9F5C8 / #BCBECA / #665A74） ----------
    {
      id: 'film_frame',
      category: 'film',
      label: '底片框',
      svg: `<svg viewBox="0 0 64 64" fill="none" xmlns="http://www.w3.org/2000/svg">
        <rect x="8" y="13" width="48" height="38" rx="4" fill="#403D38" stroke="#D9B69A" stroke-width="2.2"/>
        <rect x="16" y="19" width="32" height="26" rx="2" fill="#665A74" stroke="#F9F5C8" stroke-width="1.6"/>
        <rect x="10.5" y="17" width="3" height="4" rx="0.8" fill="#F9F5C8"/>
        <rect x="10.5" y="25" width="3" height="4" rx="0.8" fill="#F9F5C8"/>
        <rect x="10.5" y="33" width="3" height="4" rx="0.8" fill="#F9F5C8"/>
        <rect x="10.5" y="41" width="3" height="4" rx="0.8" fill="#F9F5C8"/>
        <rect x="50.5" y="17" width="3" height="4" rx="0.8" fill="#F9F5C8"/>
        <rect x="50.5" y="25" width="3" height="4" rx="0.8" fill="#F9F5C8"/>
        <rect x="50.5" y="33" width="3" height="4" rx="0.8" fill="#F9F5C8"/>
        <rect x="50.5" y="41" width="3" height="4" rx="0.8" fill="#F9F5C8"/>
        <path d="M22 39L29 30L35 36L40 31L45 39H22Z" fill="#D9B69A" fill-opacity="0.85"/>
        <circle cx="38" cy="25" r="2.6" fill="#F9F5C8"/>
      </svg>`,
    },
    {
      id: 'film_roll',
      category: 'film',
      label: '底片捲',
      svg: `<svg viewBox="0 0 64 64" fill="none" xmlns="http://www.w3.org/2000/svg">
        <rect x="14" y="15" width="22" height="35" rx="3" fill="#665A74" stroke="#D9B69A" stroke-width="2.2"/>
        <rect x="19" y="10" width="12" height="5" rx="1.5" fill="#D9B69A" stroke="#F9F5C8" stroke-width="1.4"/>
        <rect x="14" y="22" width="22" height="16" fill="#403D38" stroke="#BCBECA" stroke-width="1.4"/>
        <text x="25" y="33" text-anchor="middle" fill="#F9F5C8" font-size="8" font-family="monospace" font-weight="bold">400</text>
        <path d="M36 22H52C53.5 22 54.5 23 54.5 24.5V41.5C54.5 43 53.5 44 52 44H36V22Z" fill="#D9B69A" fill-opacity="0.9" stroke="#F9F5C8" stroke-width="1.8"/>
        <rect x="40" y="25" width="4" height="3" rx="0.6" fill="#403D38"/>
        <rect x="47" y="25" width="4" height="3" rx="0.6" fill="#403D38"/>
        <rect x="40" y="38" width="4" height="3" rx="0.6" fill="#403D38"/>
        <rect x="47" y="38" width="4" height="3" rx="0.6" fill="#403D38"/>
      </svg>`,
    },
    {
      id: 'night_flash',
      category: 'film',
      label: '閃光燈',
      svg: `<svg viewBox="0 0 64 64" fill="none" xmlns="http://www.w3.org/2000/svg">
        <path d="M34 9L17 34H31L27 55L47 28H33L34 9Z" fill="#F9F5C8" stroke="#D9B69A" stroke-width="2.2" stroke-linejoin="round"/>
        <path d="M12 18L17 21M49 16L45 20M52 38L47 36M14 45L19 42" stroke="#BCBECA" stroke-width="2" stroke-linecap="round"/>
        <circle cx="48" cy="48" r="2.2" fill="#D9B69A"/>
        <circle cx="15" cy="12" r="2" fill="#F9F5C8"/>
      </svg>`,
    },
    {
      id: 'star_sparkle',
      category: 'film',
      label: '星芒光點',
      svg: `<svg viewBox="0 0 64 64" fill="none" xmlns="http://www.w3.org/2000/svg">
        <path d="M27 14C20 17 16 25 18 34C20 43 29 49 38 47C43 46 47 43 49 39C42 41 34 38 30 32C26 26 25 19 27 14Z" fill="#F9F5C8" stroke="#D9B69A" stroke-width="2" stroke-linejoin="round"/>
        <path d="M44 12L46.4 19.6L54 22L46.4 24.4L44 32L41.6 24.4L34 22L41.6 19.6L44 12Z" fill="#D9B69A" stroke="#F9F5C8" stroke-width="1.4" stroke-linejoin="round"/>
        <circle cx="15" cy="18" r="2.3" fill="#BCBECA"/>
        <circle cx="51" cy="48" r="2" fill="#F9F5C8"/>
        <circle cx="21" cy="51" r="1.8" fill="#D9B69A"/>
      </svg>`,
    },

    // ---------- 2. 日系方眼與文具（↔ 暖陽陶土 #C6825E / #D8B89A / #EFDEB6 / #CFBAA7） ----------
    {
      id: 'washi_tape',
      category: 'stationery',
      label: '紙膠帶',
      svg: `<svg viewBox="0 0 64 64" fill="none" xmlns="http://www.w3.org/2000/svg">
        <g transform="rotate(-14 32 32)">
          <path d="M9 22L12 25L9 28L12 31L9 34L12 37L9 40H55L52 37L55 34L52 31L55 28L52 25L55 22H9Z" fill="#EFDEB6" stroke="#C6825E" stroke-width="2" stroke-linejoin="round"/>
          <path d="M18 22L14 40M28 22L24 40M38 22L34 40M48 22L44 40" stroke="#D8B89A" stroke-width="3" stroke-linecap="round"/>
          <circle cx="21" cy="31" r="2" fill="#C6825E"/>
          <circle cx="31" cy="31" r="2" fill="#C6825E"/>
          <circle cx="41" cy="31" r="2" fill="#C6825E"/>
        </g>
      </svg>`,
    },
    {
      id: 'index_tab',
      category: 'stationery',
      label: '索引標籤',
      svg: `<svg viewBox="0 0 64 64" fill="none" xmlns="http://www.w3.org/2000/svg">
        <rect x="11" y="16" width="42" height="36" rx="4" fill="#FAF6F0" stroke="#C6825E" stroke-width="2.2"/>
        <path d="M18 16V11C18 9.8 19 9 20.2 9H33.8C35 9 36 9.8 36 11V16" fill="#C6825E" stroke="#C6825E" stroke-width="1.8"/>
        <path d="M19 25H45M19 33H45M19 41H38" stroke="#CFBAA7" stroke-width="1.6" stroke-linecap="round"/>
        <path d="M27 21V46M37 21V46" stroke="#EFDEB6" stroke-width="1.4" stroke-dasharray="2 2"/>
        <circle cx="44" cy="43" r="3.2" fill="#D8B89A" stroke="#C6825E" stroke-width="1.4"/>
      </svg>`,
    },
    {
      id: 'fountain_pen',
      category: 'stationery',
      label: '書寫筆',
      svg: `<svg viewBox="0 0 64 64" fill="none" xmlns="http://www.w3.org/2000/svg">
        <path d="M47 11L53 17L26 44L16 48L20 38L47 11Z" fill="#C6825E" stroke="#5C4030" stroke-width="2" stroke-linejoin="round"/>
        <path d="M20 38L26 44L16 48L20 38Z" fill="#EFDEB6" stroke="#5C4030" stroke-width="1.8" stroke-linejoin="round"/>
        <path d="M40 18L46 24" stroke="#EFDEB6" stroke-width="2.4" stroke-linecap="round"/>
        <path d="M35 16L43 8" stroke="#D8B89A" stroke-width="2.2" stroke-linecap="round"/>
        <path d="M13 52C20 50 28 54 37 51C43 49 47 51 51 52" stroke="#D8B89A" stroke-width="2.2" stroke-linecap="round"/>
      </svg>`,
    },
    {
      id: 'bento_cutlery',
      category: 'stationery',
      label: '餐具便當',
      svg: `<svg viewBox="0 0 64 64" fill="none" xmlns="http://www.w3.org/2000/svg">
        <rect x="11" y="19" width="42" height="30" rx="7" fill="#D8B89A" stroke="#5C4030" stroke-width="2.2"/>
        <rect x="16" y="24" width="16" height="20" rx="3" fill="#EFDEB6" stroke="#C6825E" stroke-width="1.6"/>
        <rect x="35" y="24" width="13" height="9" rx="2.5" fill="#C6825E"/>
        <rect x="35" y="35" width="13" height="9" rx="2.5" fill="#FAF6F0" stroke="#C6825E" stroke-width="1.5"/>
        <circle cx="24" cy="34" r="3.2" fill="#C6825E"/>
        <path d="M20 12H44" stroke="#C6825E" stroke-width="2.4" stroke-linecap="round"/>
        <path d="M24 9V15M40 9V15" stroke="#5C4030" stroke-width="1.8" stroke-linecap="round"/>
      </svg>`,
    },

    // ---------- 3. 海島與度假（↔ 晴空雲朵 #546F89 / #7597BA / #A2C0C8 / #D9CDBF） ----------
    {
      id: 'ocean_wave',
      category: 'island',
      label: '海浪',
      svg: `<svg viewBox="0 0 64 64" fill="none" xmlns="http://www.w3.org/2000/svg">
        <circle cx="46" cy="18" r="6" fill="#D9CDBF"/>
        <path d="M9 36C15 26 24 23 31 28C35 31 35 36 31 37C27 38 25 34 27 31" stroke="#546F89" stroke-width="2.6" stroke-linecap="round"/>
        <path d="M8 42C15 37 22 37 29 42C36 47 43 47 56 40V51H8V42Z" fill="#7597BA" fill-opacity="0.88" stroke="#546F89" stroke-width="2" stroke-linejoin="round"/>
        <path d="M12 47C19 44 25 45 32 48C39 51 46 50 54 47" stroke="#D1E1EE" stroke-width="2" stroke-linecap="round"/>
        <circle cx="19" cy="24" r="2" fill="#A2C0C8"/>
        <circle cx="37" cy="24" r="1.8" fill="#A2C0C8"/>
      </svg>`,
    },
    {
      id: 'palm_leaf',
      category: 'island',
      label: '棕櫚葉',
      svg: `<svg viewBox="0 0 64 64" fill="none" xmlns="http://www.w3.org/2000/svg">
        <path d="M16 53C22 40 33 27 49 14" stroke="#546F89" stroke-width="2.4" stroke-linecap="round"/>
        <path d="M49 14C39 14 31 18 25 26L33 27L22 33C29 33 36 30 41 26L35 33L46 28C48 23 49 18 49 14Z" fill="#A2C0C8" stroke="#546F89" stroke-width="1.8" stroke-linejoin="round"/>
        <path d="M29 38C36 39 44 37 50 32C44 30 37 31 31 35" fill="#7597BA" fill-opacity="0.7" stroke="#546F89" stroke-width="1.8" stroke-linejoin="round"/>
        <path d="M24 27C20 22 18 17 19 12C24 15 28 19 30 24" fill="#D1E1EE" stroke="#546F89" stroke-width="1.8" stroke-linejoin="round"/>
      </svg>`,
    },
    {
      id: 'sunglasses',
      category: 'island',
      label: '太陽眼鏡',
      svg: `<svg viewBox="0 0 64 64" fill="none" xmlns="http://www.w3.org/2000/svg">
        <path d="M10 27H54" stroke="#546F89" stroke-width="2.4" stroke-linecap="round"/>
        <path d="M12 27H28V35C28 39.5 24.4 43 20 43C15.6 43 12 39.5 12 35V27Z" fill="#7597BA" stroke="#546F89" stroke-width="2.2"/>
        <path d="M36 27H52V35C52 39.5 48.4 43 44 43C39.6 43 36 39.5 36 35V27Z" fill="#7597BA" stroke="#546F89" stroke-width="2.2"/>
        <path d="M28 30C30 28.5 34 28.5 36 30" stroke="#D9CDBF" stroke-width="2.4" stroke-linecap="round"/>
        <path d="M15 32L20 37M39 32L44 37" stroke="#D1E1EE" stroke-width="2" stroke-linecap="round"/>
        <path d="M12 27L16 19M52 27L48 19" stroke="#546F89" stroke-width="2" stroke-linecap="round"/>
      </svg>`,
    },
    {
      id: 'seashell',
      category: 'island',
      label: '貝殼',
      svg: `<svg viewBox="0 0 64 64" fill="none" xmlns="http://www.w3.org/2000/svg">
        <path d="M12 36C12 23 21 15 32 15C43 15 52 23 52 36C52 43 46 47 39 48H25C18 47 12 43 12 36Z" fill="#D9CDBF" stroke="#546F89" stroke-width="2.2" stroke-linejoin="round"/>
        <path d="M24 48L22 52H42L40 48" fill="#A2C0C8" stroke="#546F89" stroke-width="2" stroke-linejoin="round"/>
        <path d="M32 16V47M24 18L29 47M40 18L35 47M17 24L26 47M47 24L38 47" stroke="#546F89" stroke-width="1.6" stroke-linecap="round"/>
        <circle cx="32" cy="40" r="3" fill="#D1E1EE" stroke="#546F89" stroke-width="1.4"/>
      </svg>`,
    },
    {
      id: 'anchor',
      category: 'island',
      label: '船錨',
      svg: `<svg viewBox="0 0 64 64" fill="none" xmlns="http://www.w3.org/2000/svg">
        <circle cx="32" cy="15" r="4.5" fill="#D9CDBF" stroke="#546F89" stroke-width="2.2"/>
        <path d="M32 20V51M22 26H42" stroke="#546F89" stroke-width="2.6" stroke-linecap="round"/>
        <path d="M15 37C16 46 23 52 32 52C41 52 48 46 49 37" stroke="#7597BA" stroke-width="2.8" stroke-linecap="round"/>
        <path d="M12 39L15 35L19 39M45 39L49 35L52 39" stroke="#546F89" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/>
        <circle cx="32" cy="26" r="2.2" fill="#A2C0C8"/>
      </svg>`,
    },

    // ---------- 4. 建築與旅途（↔ 雪花冰藍 #1E5492 / #708CB4 / #86BBF6 / #CBE3EF / #DED3BA） ----------
    {
      id: 'arch_landmark',
      category: 'architecture',
      label: '拱門地標',
      svg: `<svg viewBox="0 0 64 64" fill="none" xmlns="http://www.w3.org/2000/svg">
        <path d="M10 52H54" stroke="#1E5492" stroke-width="2.4" stroke-linecap="round"/>
        <path d="M14 52V20H50V52H40V37C40 32.6 36.4 29 32 29C27.6 29 24 32.6 24 37V52H14Z" fill="#CBE3EF" stroke="#1E5492" stroke-width="2.2" stroke-linejoin="round"/>
        <rect x="11" y="14" width="42" height="6" rx="1.5" fill="#708CB4" stroke="#1E5492" stroke-width="2"/>
        <path d="M24 20V25M40 20V25" stroke="#1E5492" stroke-width="1.6"/>
        <circle cx="32" cy="23.5" r="2" fill="#86BBF6"/>
        <path d="M19 32V46M45 32V46" stroke="#708CB4" stroke-width="1.6" stroke-linecap="round"/>
      </svg>`,
    },
    {
      id: 'ice_compass',
      category: 'architecture',
      label: '冰藍指南針',
      svg: `<svg viewBox="0 0 64 64" fill="none" xmlns="http://www.w3.org/2000/svg">
        <circle cx="32" cy="32" r="21" fill="#CBE3EF" stroke="#1E5492" stroke-width="2.2"/>
        <circle cx="32" cy="32" r="16" stroke="#708CB4" stroke-width="1.5" stroke-dasharray="2 3"/>
        <path d="M41 23L35 35L23 41L29 29L41 23Z" fill="#FFFFFF" stroke="#1E5492" stroke-width="1.8" stroke-linejoin="round"/>
        <path d="M41 23L35 35L29 29L41 23Z" fill="#86BBF6"/>
        <circle cx="32" cy="32" r="2.5" fill="#1E5492"/>
        <circle cx="32" cy="14" r="1.5" fill="#DED3BA"/>
      </svg>`,
    },
    {
      id: 'highspeed_rail',
      category: 'architecture',
      label: '高鐵地鐵',
      svg: `<svg viewBox="0 0 64 64" fill="none" xmlns="http://www.w3.org/2000/svg">
        <rect x="16" y="12" width="32" height="35" rx="9" fill="#CBE3EF" stroke="#1E5492" stroke-width="2.2"/>
        <rect x="21" y="18" width="22" height="12" rx="3" fill="#708CB4" stroke="#1E5492" stroke-width="1.8"/>
        <path d="M16 35H48" stroke="#1E5492" stroke-width="2.2"/>
        <circle cx="23" cy="41" r="2.2" fill="#86BBF6" stroke="#1E5492" stroke-width="1.3"/>
        <circle cx="41" cy="41" r="2.2" fill="#86BBF6" stroke="#1E5492" stroke-width="1.3"/>
        <path d="M22 47L17 55M42 47L47 55M20 52H44" stroke="#1E5492" stroke-width="2" stroke-linecap="round"/>
      </svg>`,
    },
    {
      id: 'shopping_bag',
      category: 'architecture',
      label: '購物袋',
      svg: `<svg viewBox="0 0 64 64" fill="none" xmlns="http://www.w3.org/2000/svg">
        <path d="M23 23V18C23 13 27 10 32 10C37 10 41 13 41 18V23" stroke="#1E5492" stroke-width="2.2" stroke-linecap="round"/>
        <path d="M15 23H49L52 52H12L15 23Z" fill="#708CB4" stroke="#1E5492" stroke-width="2.2" stroke-linejoin="round"/>
        <rect x="21" y="30" width="22" height="14" rx="2.5" fill="#CBE3EF" stroke="#1E5492" stroke-width="1.5"/>
        <path d="M32 33L34 37L38 37.5L35 40L35.8 43.5L32 41.6L28.2 43.5L29 40L26 37.5L30 37L32 33Z" fill="#DED3BA" stroke="#1E5492" stroke-width="1.2" stroke-linejoin="round"/>
      </svg>`,
    },
    {
      id: 'heart_postmark',
      category: 'architecture',
      label: '愛心郵戳',
      svg: `<svg viewBox="0 0 64 64" fill="none" xmlns="http://www.w3.org/2000/svg">
        <circle cx="32" cy="32" r="21" fill="#CBE3EF" fill-opacity="0.72" stroke="#1E5492" stroke-width="2.2" stroke-dasharray="4 3"/>
        <circle cx="32" cy="32" r="15.5" stroke="#708CB4" stroke-width="1.5"/>
        <path d="M32 41C32 41 22 34.8 22 28.5C22 25.4 24.4 23 27.3 23C29.3 23 31 24.1 32 25.8C33 24.1 34.7 23 36.7 23C39.6 23 42 25.4 42 28.5C42 34.8 32 41 32 41Z" fill="#86BBF6" stroke="#1E5492" stroke-width="1.8" stroke-linejoin="round"/>
        <path d="M12 22H20M44 42H52" stroke="#1E5492" stroke-width="1.6" stroke-linecap="round"/>
      </svg>`,
    },

    // ---------- 5. 森林經典（既有 12 款，完整相容既有手帳資料） ----------
    {
      id: 'leaf',
      category: 'classic',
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
      category: 'classic',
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
      category: 'classic',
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
      category: 'classic',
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
      category: 'classic',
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
      category: 'classic',
      label: '飛機',
      svg: `<svg viewBox="0 0 64 64" fill="none" xmlns="http://www.w3.org/2000/svg">
        <path d="M10 48C16 44 20 40 24 36" stroke="#6B8E78" stroke-width="2" stroke-dasharray="3 4" stroke-linecap="round"/>
        <path d="M54 12L21 26L30 33L37 42L54 12Z" fill="#E6EDE8" stroke="#2C3E35" stroke-width="2.2" stroke-linejoin="round"/>
        <path d="M54 12L30 33L31 44L36 39" stroke="#2C3E35" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/>
      </svg>`,
    },
    {
      id: 'food',
      category: 'classic',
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
      category: 'classic',
      label: '地圖座標',
      svg: `<svg viewBox="0 0 64 64" fill="none" xmlns="http://www.w3.org/2000/svg">
        <ellipse cx="32" cy="54" rx="12" ry="3.5" fill="#6B8E78" fill-opacity="0.3"/>
        <path d="M32 52C32 52 48 37.2 48 25C48 16.2 40.8 9 32 9C23.2 9 16 16.2 16 25C16 37.2 32 52 32 52Z" fill="#D98A6C" stroke="#2C3E35" stroke-width="2.2" stroke-linejoin="round"/>
        <circle cx="32" cy="25" r="6.5" fill="#F7F8F5" stroke="#2C3E35" stroke-width="2"/>
      </svg>`,
    },
    {
      id: 'camera',
      category: 'classic',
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
      category: 'classic',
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
      category: 'classic',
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
      category: 'classic',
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
  let activeStickerCategory = 'recommended'; // 'recommended' | 'all' | 'film' | 'stationery' | 'island' | 'architecture' | 'classic'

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
  const VALID_LAYOUTS = ['japanese', 'vintage', 'magazine'];
  const VALID_PALETTES = ['sage', 'morandi', 'skycloud', 'terracotta', 'iceblue', 'starlight', 'custom'];
  const VALID_FONTS = ['default', 'pen', 'wenkai', 'cute', 'ink', 'sketch'];
  const PALETTE_LABELS = {
    sage: '鼠尾草綠',
    morandi: '莫蘭迪灰粉',
    skycloud: '晴空雲朵',
    terracotta: '暖陽陶土',
    iceblue: '雪花冰藍',
    starlight: '星夜微光（深色夜幕）',
    custom: '自訂主色',
  };
  const ALL_JOURNAL_APPEARANCE_CLASSES = [
    'journal-theme-japanese',
    'journal-theme-vintage',
    'journal-theme-magazine',
    'journal-palette-sage',
    'journal-palette-morandi',
    'journal-palette-skycloud',
    'journal-palette-terracotta',
    'journal-palette-iceblue',
    'journal-palette-starlight',
    'journal-palette-custom',
    'journal-font-default',
    'journal-font-pen',
    'journal-font-wenkai',
    'journal-font-cute',
    'journal-font-ink',
    'journal-font-sketch',
  ];

  function getJournalAppearance() {
    const state = app()?.getState?.();
    const j = state?.journal || {};
    const theme = VALID_LAYOUTS.includes(j.theme) ? j.theme : 'japanese';
    const palette = VALID_PALETTES.includes(j.palette) ? j.palette : 'sage';
    const customColor =
      typeof j.customColor === 'string' && /^#[0-9a-fA-F]{6}$/.test(j.customColor) ? j.customColor : '#6B8E78';
    const font = VALID_FONTS.includes(j.font) ? j.font : 'default';
    return { theme, palette, customColor, font };
  }

  function hexToRgb(hex) {
    const clean = String(hex || '#6B8E78').replace('#', '');
    const n = parseInt(clean.length === 6 ? clean : '6B8E78', 16);
    return { r: (n >> 16) & 255, g: (n >> 8) & 255, b: n & 255 };
  }

  function buildCustomPaletteCssVars(hex) {
    const { r, g, b } = hexToRgb(hex);
    const mixWithWhite = (ratio) =>
      `rgb(${Math.round(r + (255 - r) * ratio)}, ${Math.round(g + (255 - g) * ratio)}, ${Math.round(b + (255 - b) * ratio)})`;
    const darken = (ratio) =>
      `rgb(${Math.round(r * ratio)}, ${Math.round(g * ratio)}, ${Math.round(b * ratio)})`;
    return {
      '--j-primary': hex,
      '--j-secondary': darken(0.84),
      '--j-soft': mixWithWhite(0.84),
      '--j-soft-text': darken(0.55),
      '--j-bg': mixWithWhite(0.95),
      '--j-dot': `rgba(${r}, ${g}, ${b}, 0.24)`,
      '--j-border': mixWithWhite(0.68),
      '--j-surface': 'rgba(255, 255, 255, 0.94)',
      '--j-surface-border': mixWithWhite(0.75),
      '--j-divider': mixWithWhite(0.62),
      '--j-ink': '#2C3430',
      '--j-muted': '#5F6B64',
      '--j-tape-1': `rgba(${r}, ${g}, ${b}, 0.5)`,
      '--j-tape-2': `rgba(${r}, ${g}, ${b}, 0.34)`,
      '--j-tape-3': `rgba(${r}, ${g}, ${b}, 0.42)`,
    };
  }

  const CUSTOM_VAR_KEYS = [
    '--j-primary',
    '--j-secondary',
    '--j-soft',
    '--j-soft-text',
    '--j-bg',
    '--j-dot',
    '--j-border',
    '--j-surface',
    '--j-surface-border',
    '--j-divider',
    '--j-ink',
    '--j-muted',
    '--j-tape-1',
    '--j-tape-2',
    '--j-tape-3',
  ];

  function getJournalAppearanceClasses(appearance) {
    const a = appearance || getJournalAppearance();
    return [`journal-theme-${a.theme}`, `journal-palette-${a.palette}`, `journal-font-${a.font}`];
  }

  function applyJournalAppearanceToElement(el, appearance) {
    if (!el) return;
    const a = appearance || getJournalAppearance();
    el.classList.remove(...ALL_JOURNAL_APPEARANCE_CLASSES);
    el.classList.add(...getJournalAppearanceClasses(a));
    if (a.palette === 'custom') {
      const vars = buildCustomPaletteCssVars(a.customColor);
      Object.entries(vars).forEach(([k, v]) => el.style.setProperty(k, v));
    } else {
      CUSTOM_VAR_KEYS.forEach((k) => el.style.removeProperty(k));
    }
  }

  function getCustomPaletteInlineStyle(appearance) {
    const a = appearance || getJournalAppearance();
    if (a.palette !== 'custom') return '';
    return Object.entries(buildCustomPaletteCssVars(a.customColor))
      .map(([k, v]) => `${k}: ${v};`)
      .join(' ');
  }

  const PALETTE_THEME_CONFIGS = {
    skycloud: {
      cardClass: 'cloud-note-card',
      topBar: ['#546F89', '#7597BA', '#A2C0C8', '#D9CDBF'],
      kicker: 'SKY & CLOUD JOURNAL',
      sectionTitle: 'DAILY NOTES & BREEZE',
      footerLeft: 'DRIFTING CLOUDS & BREEZE',
      emptyHint: '今日晴空尚留白，回到「旅行管家」加入景點後將以晴空雲朵配色呈現 ✦',
      headerBorder: '#C4D4E4',
      kickerColor: '#546F89',
      titleColor: '#2B3B4B',
      dayAccentColor: '#546F89',
      datePillBg: '#D1E1EE',
      datePillText: '#2B445E',
      sectionTextColor: '#546F89',
      sectionDividerColor: '#C4D4E4',
      cardTitleColor: '#2B3B4B',
      cardLocationColor: '#546F89',
      cardNotesColor: '#36495B',
      cardNotesBorder: '#D1E1EE',
      footerBorder: '#C4D4E4',
      footerTextColor: '#546F89',
      metaBadgeBg: '#D1E1EE',
      metaBadgeText: '#2B445E',
      summaryBorderColor: '#7597BA',
      summaryTextColor: '#36495B',
      tapeClasses: ['washi-tape-sky-blue', 'washi-tape-sky-mist', 'washi-tape-sky-sand'],
      captionColor: '#546F89',
      cardPalette: [
        { bar: '#546F89', pillBg: '#E6EFF6', pillText: '#334C66' },
        { bar: '#7597BA', pillBg: '#EAF2F9', pillText: '#3A5878' },
        { bar: '#A2C0C8', pillBg: '#EBF4F6', pillText: '#3A5C66' },
        { bar: '#D9CDBF', pillBg: '#F4EFE8', pillText: '#5C5042' },
      ],
    },
    terracotta: {
      cardClass: 'sunshine-collage-card',
      topBar: ['#C6825E', '#D8B89A', '#EFDEB6', '#C0D5E0'],
      kicker: 'WARM SUN & TERRACOTTA',
      sectionTitle: 'SUNLIT MOMENTS & FLAVORS',
      footerLeft: 'SUNLIT FLAVORS & WARMTH',
      emptyHint: '今日暖陽尚留白，回到「旅行管家」加入景點後將以暖陽陶土配色呈現 ✦',
      headerBorder: '#DFCDBB',
      kickerColor: '#A16241',
      titleColor: '#3E2E24',
      dayAccentColor: '#C6825E',
      datePillBg: '#EFDEB6',
      datePillText: '#6B492A',
      sectionTextColor: '#8C5B3E',
      sectionDividerColor: '#DFCDBB',
      cardTitleColor: '#3E2E24',
      cardLocationColor: '#7A5B47',
      cardNotesColor: '#4A382D',
      cardNotesBorder: '#EDE0CE',
      footerBorder: '#DFCDBB',
      footerTextColor: '#8C5B3E',
      metaBadgeBg: '#EFDEB6',
      metaBadgeText: '#6B492A',
      summaryBorderColor: '#C6825E',
      summaryTextColor: '#4A382D',
      tapeClasses: ['washi-tape-terra-clay', 'washi-tape-terra-sand', 'washi-tape-terra-mist'],
      captionColor: '#7A5B47',
      cardPalette: [
        { bar: '#C6825E', pillBg: '#F8EAE2', pillText: '#8A4B2B' },
        { bar: '#D8B89A', pillBg: '#F7EFE4', pillText: '#755336' },
        { bar: '#C0D5E0', pillBg: '#ECF3F7', pillText: '#3E5E70' },
        { bar: '#CFBAA7', pillBg: '#F4ECE4', pillText: '#695341' },
      ],
    },
    iceblue: {
      cardClass: 'snowflake-wire-card',
      topBar: ['#1E5492', '#708CB4', '#86BBF6', '#DED3BA'],
      kicker: 'WINTER FROST & ICE BLUE',
      sectionTitle: 'CRISP WINTER LOGBOOK',
      footerLeft: 'CLEAR SKIES & WINTER LIGHT',
      emptyHint: '今日雪頁尚留白，回到「旅行管家」加入景點後將以雪花冰藍配色呈現 ✦',
      headerBorder: '#C1D7E8',
      kickerColor: '#1E5492',
      titleColor: '#1C314A',
      dayAccentColor: '#1E5492',
      datePillBg: '#CBE3EF',
      datePillText: '#1E4C80',
      sectionTextColor: '#3B5E86',
      sectionDividerColor: '#C1D7E8',
      cardTitleColor: '#1C314A',
      cardLocationColor: '#48678A',
      cardNotesColor: '#2B425C',
      cardNotesBorder: '#D5E7F2',
      footerBorder: '#C1D7E8',
      footerTextColor: '#48678A',
      metaBadgeBg: '#CBE3EF',
      metaBadgeText: '#1E4C80',
      summaryBorderColor: '#708CB4',
      summaryTextColor: '#2B425C',
      tapeClasses: ['washi-tape-ice-deep', 'washi-tape-ice-sky', 'washi-tape-ice-warm'],
      captionColor: '#48678A',
      cardPalette: [
        { bar: '#1E5492', pillBg: '#E6EFF9', pillText: '#1E5492' },
        { bar: '#708CB4', pillBg: '#EAF1F8', pillText: '#37547B' },
        { bar: '#86BBF6', pillBg: '#E8F3FE', pillText: '#235B96' },
        { bar: '#DED3BA', pillBg: '#F5F0E4', pillText: '#665A40' },
      ],
    },
    starlight: {
      cardClass: 'moonstars-night-card',
      topBar: ['#665A74', '#D9B69A', '#F9F5C8', '#BCBECA'],
      kicker: 'STARLIGHT & TWILIGHT',
      sectionTitle: 'NIGHTFALL NOTES & GLOW',
      footerLeft: 'QUIET STARS & NIGHT GLOW',
      emptyHint: '今日星夜尚留白，回到「旅行管家」加入景點後將以星夜微光配色呈現 ✦',
      headerBorder: 'rgba(188, 190, 202, 0.32)',
      kickerColor: '#D9B69A',
      titleColor: '#FAF7F0',
      dayAccentColor: '#F9F5C8',
      datePillBg: 'rgba(102, 90, 116, 0.72)',
      datePillText: '#F9F5C8',
      sectionTextColor: '#BCBECA',
      sectionDividerColor: 'rgba(188, 190, 202, 0.28)',
      cardTitleColor: '#FAF7F0',
      cardLocationColor: '#BCBECA',
      cardNotesColor: '#EAE6DF',
      cardNotesBorder: 'rgba(188, 190, 202, 0.22)',
      footerBorder: 'rgba(188, 190, 202, 0.32)',
      footerTextColor: '#BCBECA',
      metaBadgeBg: 'rgba(102, 90, 116, 0.72)',
      metaBadgeText: '#F9F5C8',
      summaryBorderColor: '#D9B69A',
      summaryTextColor: '#F3EFE6',
      tapeClasses: ['washi-tape-star-plum', 'washi-tape-star-gold', 'washi-tape-star-silver'],
      captionColor: '#4A4640', // dark ink on white Polaroid paper
      cardPalette: [
        { bar: '#D9B69A', pillBg: 'rgba(217, 182, 154, 0.22)', pillText: '#F9F5C8' },
        { bar: '#F9F5C8', pillBg: 'rgba(249, 245, 200, 0.18)', pillText: '#FAF7DC' },
        { bar: '#BCBECA', pillBg: 'rgba(188, 190, 202, 0.22)', pillText: '#EEF0F7' },
        { bar: '#8A7B9C', pillBg: 'rgba(102, 90, 116, 0.55)', pillText: '#F2E8FF' },
      ],
    },
  };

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
    // Base card chrome + vertical spacing between cards (conservative to prevent any footer crowding)
    const baseByTheme = {
      japanese: 66,
      vintage: 82,
      magazine: 72,
      morandi: 82,
      skycloud: 82,
      terracotta: 82,
      iceblue: 82,
      starlight: 82,
    };
    let h = baseByTheme[theme] || 76;

    // Title wrapping (titles longer than ~16 CJK units wrap onto extra lines)
    const nameLines = Math.max(1, Math.ceil(estimateEffectiveCharUnits(spot?.name || '') / 16));
    if (nameLines > 1) h += (nameLines - 1) * 25;

    // Location row
    const loc = String(spot?.location || '').trim();
    if (loc) {
      const locLines = Math.max(1, Math.ceil(estimateEffectiveCharUnits(loc) / 28));
      h += 8 + locLines * 19;
    }

    // Notes block (explicit line breaks + conservative wrapped line count)
    const notesLines = estimateWrappedLines(spot?.notes || '', theme === 'magazine' ? 21 : 22);
    if (notesLines > 0) {
      h += 32 + notesLines * 24;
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
      japanese: 102,
      vintage: 122,
      magazine: 148,
      morandi: 122, // includes 6px top palette bar
      skycloud: 122,
      terracotta: 122,
      iceblue: 122,
      starlight: 122,
    };
    const paddingVerticalPx = 58; // 30px top + 28px bottom
    const footerPx = 58; // margin-top + border + padding + text
    const sectionTitlePx = 40;
    const safetyBufferPx = 56; // generous breathing room so cards never touch footer

    let usedPx =
      paddingVerticalPx + (headerByTheme[theme] || 118) + footerPx + sectionTitlePx + safetyBufferPx;

    if (isFirstPage) {
      if (hasWeatherOrMood || summaryText) {
        usedPx += hasWeatherOrMood ? 48 : 18;
        if (summaryText) {
          const summaryLines = estimateWrappedLines(summaryText, 24);
          usedPx += 32 + summaryLines * 23;
        }
      }
      if (photoCount > 0) {
        usedPx += photoCount === 1 ? 260 : photoCount === 2 ? 236 : 216;
      }
    }

    return Math.max(200, JOURNAL_STANDARD_PAGE_HEIGHT_PX - usedPx);
  }

  // Real DOM height measurement for exact pixel-accurate pagination when canvas is visible
  function measureDaySpotsIntoPagesDom(dayNum, spots, theme, options = {}) {
    if (!Array.isArray(spots) || spots.length === 0) return [[]];
    const liveCanvas = document.getElementById('journal-page-canvas');
    const measuredWidth = liveCanvas?.clientWidth || 0;
    if (measuredWidth < 320 || !document.body) return null;

    const probe = document.createElement('article');
    const appearance = getJournalAppearance();
    probe.className = `journal-page ${getJournalAppearanceClasses(appearance).join(' ')} relative overflow-hidden rounded-xl`;
    if (appearance.palette === 'custom') {
      Object.entries(buildCustomPaletteCssVars(appearance.customColor)).forEach(([k, v]) =>
        probe.style.setProperty(k, v)
      );
    }
    probe.style.position = 'fixed';
    probe.style.left = '-99999px';
    probe.style.top = '0';
    probe.style.width = `${measuredWidth}px`;
    probe.style.height = `${JOURNAL_STANDARD_PAGE_HEIGHT_PX}px`;
    probe.style.minHeight = `${JOURNAL_STANDARD_PAGE_HEIGHT_PX}px`;
    probe.style.visibility = 'hidden';
    probe.style.pointerEvents = 'none';
    probe.style.zIndex = '-1';

    try {
      const dummyFirst = {
        dayNum,
        subPageIndex: 0,
        subPageCount: 1,
        globalPage: 1,
        totalBookPages: 1,
        spots,
        showPolaroids: true,
        showMeta: true,
      };
      probe.innerHTML = `<div class="relative z-10 flex-1 flex flex-col min-h-0">${buildJournalPageInnerHtml(dummyFirst, theme)}</div>`;
      document.body.appendChild(probe);

      const inner = probe.querySelector('.journal-page-inner');
      const header = probe.querySelector('header');
      const footer = probe.querySelector('footer');
      const body = probe.querySelector('.journal-page-body');
      if (!inner || !header || !footer || !body) return null;

      const innerStyle = window.getComputedStyle(inner);
      const padTop = parseFloat(innerStyle.paddingTop) || 30;
      const padBottom = parseFloat(innerStyle.paddingBottom) || 28;
      const topBarEl = probe.querySelector(':scope > div > div.grid.h-1\\.5');
      const topBarH = topBarEl ? topBarEl.offsetHeight : 0;
      const cloudFrameEl = probe.querySelector('.theme-cloud-frame');
      const frameExtraH = cloudFrameEl ? 28 : 0; // 12px*2 margin + 2px*2 dotted border
      const footerStyle = window.getComputedStyle(footer);
      const footerTotalH =
        footer.offsetHeight + (parseFloat(footerStyle.marginTop) || 14) + (parseFloat(footerStyle.marginBottom) || 0);
      const headerTotalH = header.offsetHeight + (parseFloat(window.getComputedStyle(header).marginBottom) || 0);

      // Measure first-page extras (meta + polaroids) and section heading
      const bodyChildren = Array.from(body.children);
      const entriesWrap = bodyChildren[bodyChildren.length - 1];
      let firstPageExtrasH = 0;
      for (let i = 0; i < bodyChildren.length - 1; i++) {
        const st = window.getComputedStyle(bodyChildren[i]);
        firstPageExtrasH +=
          bodyChildren[i].offsetHeight + (parseFloat(st.marginTop) || 0) + (parseFloat(st.marginBottom) || 0);
      }

      const sectionHeadingEl = entriesWrap ? entriesWrap.firstElementChild : null;
      const sectionHeadingH = sectionHeadingEl
        ? sectionHeadingEl.offsetHeight +
          (parseFloat(window.getComputedStyle(sectionHeadingEl).marginBottom) || 12) +
          (parseFloat(window.getComputedStyle(entriesWrap).marginTop) || 8)
        : 40;

      const listContainer = entriesWrap ? entriesWrap.lastElementChild : null;
      const cardEls = listContainer ? Array.from(listContainer.children) : [];
      if (cardEls.length !== spots.length) return null;

      const cardHeights = cardEls.map((el) => el.offsetHeight || 80);
      const cardGapPx = theme === 'magazine' ? 2 : 14;
      const safetyPx = 22;

      const baseBodyBudget =
        JOURNAL_STANDARD_PAGE_HEIGHT_PX - topBarH - frameExtraH - padTop - padBottom - headerTotalH - footerTotalH - sectionHeadingH - safetyPx;
      const firstPageBudget = Math.max(180, baseBodyBudget - firstPageExtrasH);
      const contPageBudget = Math.max(240, baseBodyBudget);

      const pages = [];
      let current = [];
      let currentH = 0;

      for (let i = 0; i < spots.length; i++) {
        const budget = pages.length === 0 ? firstPageBudget : contPageBudget;
        const itemH = cardHeights[i] + (current.length > 0 ? cardGapPx : 0);

        if (current.length > 0 && currentH + itemH > budget) {
          pages.push(current);
          current = [spots[i]];
          currentH = cardHeights[i];
        } else {
          current.push(spots[i]);
          currentH += itemH;
        }
      }
      if (current.length > 0) pages.push(current);
      return pages;
    } catch {
      return null;
    } finally {
      probe.remove();
    }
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
    const { theme } = getJournalAppearance();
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
      const splitOptions = {
        theme,
        photoCount,
        hasWeatherOrMood,
        summaryText,
      };
      const chunks =
        measureDaySpotsIntoPagesDom(d, spots, theme, splitOptions) ||
        splitSpotsIntoPages(spots, splitOptions);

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
    const { theme, palette, customColor, font } = getJournalAppearance();
    document.querySelectorAll('[data-journal-theme]').forEach((btn) => {
      btn.classList.toggle('active', btn.dataset.journalTheme === theme);
    });
    document.querySelectorAll('#journal-palette-switcher [data-journal-palette]').forEach((btn) => {
      btn.classList.toggle('active', btn.dataset.journalPalette === palette);
    });
    const customWrap = document.getElementById('journal-custom-color-wrap');
    if (customWrap) customWrap.classList.toggle('active', palette === 'custom');
    const customInput = document.getElementById('journal-custom-color-input');
    if (customInput && customInput.value.toLowerCase() !== customColor.toLowerCase()) {
      customInput.value = customColor;
    }
    const paletteLabel = document.getElementById('journal-palette-active-label');
    if (paletteLabel) {
      paletteLabel.textContent =
        palette === 'custom' ? `自訂主色 (${customColor.toUpperCase()})` : PALETTE_LABELS[palette] || '鼠尾草綠';
    }
    document.querySelectorAll('#journal-handwriting-switcher [data-font-id]').forEach((btn) => {
      const isAct = btn.dataset.fontId === font;
      btn.classList.toggle('active', isAct);
      btn.setAttribute('aria-pressed', isAct ? 'true' : 'false');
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
          class="px-2 py-1 rounded-lg text-[11px] font-medium border transition-all whitespace-nowrap flex items-center gap-1 ${
            isActive
              ? 'bg-forest-sage text-white border-forest-sage shadow-xs'
              : 'bg-cream-100 text-ink-muted border-cream-300/80 hover:bg-cream-200 hover:text-ink'
          }"
        >
          <span>Day ${d}</span>
          ${dateStr ? `<span class="text-[10px] ${isActive ? 'text-white/85' : 'text-ink-light'}">${app().escapeHtml(dateStr)}</span>` : ''}
          ${dayPageCount > 1 ? `<span class="text-[9px] px-1 py-0.2 rounded-full ${isActive ? 'bg-white/25 text-white' : 'bg-forest-sage-soft text-forest-sage-dark'}">${dayPageCount}頁</span>` : ''}
          ${photoCount > 0 ? `<span class="text-[9px] px-1 py-0.2 rounded-full ${isActive ? 'bg-white/25 text-white' : 'bg-cream-200 text-ink-muted'}">📷${photoCount}</span>` : ''}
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

  function getRecommendedStickerCategoryForTheme(theme) {
    return THEME_TO_STICKER_CATEGORY[theme] || 'classic';
  }

  function renderStickerPalette() {
    const paletteEl = document.getElementById('journal-sticker-palette');
    const categoriesEl = document.getElementById('journal-sticker-categories');
    const hintEl = document.getElementById('journal-sticker-link-hint');
    if (!paletteEl) return;

    const { palette: currentPalette } = getJournalAppearance();
    const recCat = getRecommendedStickerCategoryForTheme(currentPalette);
    const recMeta = STICKER_CATEGORY_META.find((c) => c.id === recCat);

    if (hintEl) {
      if (THEME_TO_STICKER_CATEGORY[currentPalette] && recMeta) {
        hintEl.textContent = `已為「${recMeta.linkedThemeName}」配色聯動「${recMeta.label}」專屬貼紙，亦可自由混搭`;
      } else {
        hintEl.textContent = '點擊加入手帳，並可自由切換分類、拖曳與旋轉';
      }
    }

    if (categoriesEl) {
      categoriesEl.innerHTML = STICKER_CATEGORY_META.map((cat) => {
        const isActive = activeStickerCategory === cat.id;
        const isLinkedRec = cat.id === recCat && Boolean(THEME_TO_STICKER_CATEGORY[currentPalette]);
        return `
          <button
            type="button"
            data-sticker-category="${cat.id}"
            class="px-2.5 py-1 rounded-full text-[11px] font-medium transition-colors ${
              isActive
                ? 'bg-forest-sage text-white shadow-xs'
                : 'bg-cream-100 hover:bg-forest-sage-soft text-ink-muted hover:text-forest-sage-dark border border-cream-300/80'
            }"
          >
            ${cat.label}${isLinkedRec ? ' ✦' : ''}
          </button>
        `;
      }).join('');
    }

    const effectiveCat = activeStickerCategory === 'recommended' ? recCat : activeStickerCategory;
    const filteredStickers =
      effectiveCat === 'all'
        ? STICKER_LIBRARY
        : STICKER_LIBRARY.filter((st) => st.category === effectiveCat);

    paletteEl.innerHTML = filteredStickers
      .map((st) => {
        const useDarkTile = st.category === 'film';
        return `
          <button
            type="button"
            data-add-sticker="${st.id}"
            title="加入「${st.label}」貼紙"
            class="group flex flex-col items-center justify-center gap-1 p-2 rounded-2xl border transition-all ${
              useDarkTile
                ? 'bg-[#403D38] hover:bg-[#4C4742] border-[#665A74] hover:border-[#D9B69A]'
                : 'bg-cream-100 hover:bg-cream-200 border-cream-200 hover:border-forest-sage/50'
            }"
          >
            <span class="w-9 h-9 block transition-transform group-hover:scale-110">${st.svg}</span>
            <span class="text-[10px] truncate max-w-full ${useDarkTile ? 'text-[#F9F5C8]' : 'text-ink-muted'}">${st.label}</span>
          </button>
        `;
      })
      .join('');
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
    const paletteCfg = PALETTE_THEME_CONFIGS[theme] || null;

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
                : paletteCfg
                ? `<span class="washi-tape ${paletteCfg.tapeClasses[idx % 3]} absolute -top-2.5 left-1/2 -translate-x-1/2 w-14 h-3.5 -rotate-1 opacity-85"></span>`
                : '';

            const captionFont =
              theme === 'japanese'
                ? 'journal-hand-accent text-xs text-[#64756C]'
                : theme === 'vintage'
                ? 'font-serif italic text-[11px] text-[#6B543E]'
                : theme === 'morandi'
                ? 'font-serif italic text-[11px] text-[#7D766F]'
                : paletteCfg
                ? `font-serif italic text-[11px]`
                : 'font-sans text-[10px] tracking-wider uppercase text-ink-muted';
            const captionStyle = paletteCfg ? `style="color: ${paletteCfg.captionColor};"` : '';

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
                <figcaption class="mt-2 text-center truncate px-1 min-h-[16px] ${captionFont}" ${captionStyle}>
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
    const dayBaseText = String(dayNum);
    const dayNumPadded = pageEntry.subPageIndex > 0 ? `${dayBaseText}（續）` : dayBaseText;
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
    return renderMagazineLayout(payload);
  }

  function renderJournalPage(pageEntry = null) {
    const canvas = document.getElementById('journal-page-canvas');
    const contentEl = document.getElementById('journal-page-content');
    if (!canvas || !contentEl) return;

    const bookPages = buildJournalBookPages();
    const activePage = pageEntry || getActiveBookPage(bookPages);
    const appearance = getJournalAppearance();

    // Sync layout, palette (including custom CSS vars & starlight dark mode) & handwritten font
    applyJournalAppearanceToElement(canvas, appearance);

    journalRenderVersion++;
    const currentVersion = journalRenderVersion;
    contentEl.innerHTML = buildJournalPageInnerHtml(activePage, appearance.theme);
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
          return `<span class="px-2.5 py-0.5 rounded-xs text-[11px] font-serif" style="background-color: var(--j-soft); border: 1px solid var(--j-divider); color: var(--j-soft-text);">${text}</span>`;
        }
        if (theme === 'magazine') {
          return `<span class="px-2.5 py-0.5 text-[11px] tracking-wider" style="border: 1px solid var(--j-surface-border); color: var(--j-muted);">${text}</span>`;
        }
        return `<span class="px-2.5 py-0.5 rounded-full text-[11px]" style="background-color: var(--j-soft); color: var(--j-soft-text);">${text}</span>`;
      })
      .join('');

    let summaryHtml = '';
    if (summaryText) {
      const escaped = app().escapeHtml(summaryText);
      if (theme === 'vintage') {
        summaryHtml = `<blockquote class="vintage-scrap-card px-4 py-2.5 rounded-xs text-xs sm:text-sm italic leading-relaxed" style="color: var(--j-ink);">「${escaped}」</blockquote>`;
      } else if (theme === 'magazine') {
        summaryHtml = `<blockquote class="pl-3.5 border-l-2 font-serif italic text-xs sm:text-sm leading-relaxed" style="border-color: var(--j-primary); color: var(--j-ink);">“${escaped}”</blockquote>`;
      } else {
        summaryHtml = `<blockquote class="border border-dashed rounded-2xl px-4 py-2.5 text-xs sm:text-sm leading-relaxed" style="background-color: var(--j-surface); border-color: var(--j-primary); color: var(--j-ink);">✎「${escaped}」</blockquote>`;
      }
    }

    return `
      <div class="mt-4 space-y-2">
        ${badgesHtml ? `<div class="flex flex-wrap items-center gap-1.5">${badgesHtml}</div>` : ''}
        ${summaryHtml}
      </div>
    `;
  }

  // Compact field-ready badges for Journal pages (Status / Cutoff / Parking / Toll / Plan B)
  const JOURNAL_SHOW_TRANSIT_KEY = 'voyage_journal_show_transit_v1';

  function shouldShowTransitInJournal() {
    try {
      const v = localStorage.getItem(JOURNAL_SHOW_TRANSIT_KEY);
      return v === null ? true : v !== 'false';
    } catch {
      return true;
    }
  }

  function buildJournalSpotExtraHtml(spot) {
    const statusMeta = spot.bookingStatus && app()?.BOOKING_STATUS_META?.[spot.bookingStatus];
    const pills = [];
    if (statusMeta) {
      pills.push(
        `<span class="inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-medium" style="background-color: var(--j-soft); color: var(--j-soft-text);">${statusMeta.label}</span>`
      );
    }
    if (spot.costSplitNote) {
      pills.push(
        `<span class="inline-flex items-center px-2 py-0.5 rounded-full text-[10px]" style="background-color: var(--j-soft); color: var(--j-muted);">👥 ${app().escapeHtml(spot.costSplitNote)}</span>`
      );
    }
    if (spot.cutoffAlert) {
      pills.push(
        `<span class="inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-medium border" style="border-color: var(--j-secondary); color: var(--j-secondary);">⏰ ${app().escapeHtml(spot.cutoffAlert)}</span>`
      );
    }
    if (spot.parkingInfo) {
      pills.push(
        `<span class="inline-flex items-center px-2 py-0.5 rounded-full text-[10px]" style="background-color: var(--j-soft); color: var(--j-soft-text);">🅿️ ${app().escapeHtml(spot.parkingInfo)}</span>`
      );
    }
    if (spot.tollInfo) {
      pills.push(
        `<span class="inline-flex items-center px-2 py-0.5 rounded-full text-[10px]" style="background-color: var(--j-soft); color: var(--j-soft-text);">🛣️ ${app().escapeHtml(spot.tollInfo)}</span>`
      );
    }

    const pillsHtml =
      pills.length > 0 ? `<div class="mt-1.5 flex flex-wrap items-center gap-1">${pills.join('')}</div>` : '';
    const transitHtml =
      shouldShowTransitInJournal() && app()?.hasTransitLeg?.(spot)
        ? `<div class="mt-1.5 text-[11px] leading-snug px-2.5 py-1 rounded-lg border" style="border-color: var(--j-divider); background-color: var(--j-soft); color: var(--j-soft-text);">${app().escapeHtml(
            app().formatTransitLegSummary(spot.transitLeg, { compact: true, includeMinutes: true })
          )}</div>`
        : '';
    const planBHtml = spot.planB
      ? `<div class="mt-1.5 text-[11px] leading-snug px-2.5 py-1 rounded-lg border border-dashed" style="border-color: var(--j-divider); color: var(--j-muted);"><strong style="color: var(--j-ink);">🔄 Plan B：</strong>${app().escapeHtml(spot.planB)}</div>`
      : '';
    return pillsHtml + transitHtml + planBHtml;
  }

  // -------------------- LAYOUT A (Default): 森林棉紙手繪風 --------------------
  function renderJapaneseLayout(payload) {
    const { tripTitle, dayNumPadded, dateLabel, spots, polaroidHtml } = payload;
    const metaBlockHtml = buildDailyMetaAndSummaryHtml(payload, 'japanese');
    const spotsHtml =
      spots.length === 0
        ? `<div class="my-auto py-12 text-center text-sm border border-dashed rounded-2xl" style="color: var(--j-muted); border-color: var(--j-divider); background-color: var(--j-surface);">
            今天還沒有行程筆記，回到「旅行管家」新增景點就會自動出現在手帳裡囉 ✎
          </div>`
        : `<div class="space-y-4 mt-2">
            ${spots
              .map(
                (spot) => `
                <div class="relative pl-5 border-l-2 border-dashed" style="border-color: var(--j-primary);">
                  <span class="absolute -left-[6px] top-1.5 w-2.5 h-2.5 rounded-full" style="background-color: var(--j-primary); box-shadow: 0 0 0 4px var(--j-bg);"></span>
                  <div class="flex flex-wrap items-baseline gap-2">
                    <span class="journal-hand-accent text-base font-semibold" style="color: var(--j-secondary);">${app().escapeHtml(spot.time || '--:--')}</span>
                    <h4 class="text-base font-bold" style="color: var(--j-ink);">${app().escapeHtml(spot.name)}</h4>
                    <span class="text-[10px] px-2 py-0.5 rounded-full" style="background-color: var(--j-soft); color: var(--j-soft-text);">${app().escapeHtml(spot.category || '景點')}</span>
                  </div>
                  ${
                    spot.location
                      ? `<div class="text-xs mt-0.5 flex items-center gap-1" style="color: var(--j-muted);">
                          <span style="color: var(--j-secondary);">⌖</span><span>${app().escapeHtml(spot.location)}</span>
                        </div>`
                      : ''
                  }
                  ${
                    spot.notes
                      ? `<p class="mt-1.5 text-sm leading-relaxed rounded-xl px-3.5 py-2 border whitespace-pre-line" style="color: var(--j-ink); background-color: var(--j-surface); border-color: var(--j-surface-border);">
                          ${app().escapeHtml(spot.notes)}
                        </p>`
                      : ''
                  }
                  ${buildJournalSpotExtraHtml(spot)}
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
        <header class="shrink-0 pb-4 border-b-2 border-dashed flex items-end justify-between gap-3" style="border-color: var(--j-divider);">
          <div>
            <div class="inline-flex items-center gap-2">
              <span class="journal-hand-accent text-2xl sm:text-3xl font-semibold" style="color: var(--j-primary);">Day ${dayNumPadded}</span>
              ${dateLabel ? `<span class="text-xs px-2.5 py-0.5 rounded-full" style="background-color: var(--j-soft); color: var(--j-soft-text);">${app().escapeHtml(dateLabel)}</span>` : ''}
            </div>
            <h3 class="text-xl sm:text-2xl font-bold mt-1 tracking-wide" style="color: var(--j-ink);">${app().escapeHtml(tripTitle)}</h3>
          </div>
          <div class="text-right shrink-0">
            <span class="journal-hand-accent text-sm block" style="color: var(--j-secondary);">Travel Journal</span>
            <span class="text-[11px]" style="color: var(--j-muted);">p.${payload.pageNumPadded} / ${payload.totalPagesPadded}</span>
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
              <span class="washi-tape washi-tape-sage px-3 py-0.5 text-xs font-bold rounded-xs" style="color: var(--j-ink);">✦ 今日散步筆記</span>
            </div>
            ${spotsHtml}
          </div>
        </div>

        <!-- Footer -->
        <footer class="journal-page-footer border-t border-dashed flex items-center justify-between text-[11px]" style="border-color: var(--j-divider); color: var(--j-muted);">
          <span class="journal-hand-accent text-sm" style="color: var(--j-primary);">Keep collecting quiet moments ✿</span>
          <span>PAGE ${payload.pageNumPadded} / ${payload.totalPagesPadded}</span>
        </footer>
      </div>
    `;
  }

  // -------------------- LAYOUT B: 復古牛皮紙拼貼風 --------------------
  function renderVintageLayout(payload) {
    const { tripTitle, dayNumPadded, dateLabel, spots, polaroidHtml } = payload;
    const metaBlockHtml = buildDailyMetaAndSummaryHtml(payload, 'vintage');
    const spotsHtml =
      spots.length === 0
        ? `<div class="vintage-scrap-card p-8 text-center text-sm rounded-sm" style="color: var(--j-muted);">
            此日尚未留下行程足跡，請於「旅行管家」填寫景點與筆記。
          </div>`
        : `<div class="space-y-3.5">
            ${spots
              .map(
                (spot) => `
                <div class="vintage-scrap-card p-3.5 sm:p-4 rounded-xs relative">
                  <div class="flex items-center justify-between gap-2 pb-1.5 mb-2 border-b" style="border-color: var(--j-surface-border);">
                    <div class="flex items-center gap-2 min-w-0">
                      <span class="font-mono text-xs font-semibold px-2 py-0.5 rounded-xs shrink-0" style="background-color: var(--j-soft); color: var(--j-soft-text); border: 1px solid var(--j-divider);">
                        ${app().escapeHtml(spot.time || '--:--')}
                      </span>
                      <h4 class="font-serif text-base font-semibold truncate" style="color: var(--j-ink);">${app().escapeHtml(spot.name)}</h4>
                    </div>
                    <span class="text-[10px] tracking-widest shrink-0" style="color: var(--j-muted);">${app().escapeHtml(spot.category || '景點')}</span>
                  </div>
                  ${
                    spot.location
                      ? `<div class="text-xs mb-1.5" style="color: var(--j-muted);">⌖ ${app().escapeHtml(spot.location)}</div>`
                      : ''
                  }
                  ${
                    spot.notes
                      ? `<p class="text-xs sm:text-sm leading-relaxed whitespace-pre-line" style="color: var(--j-ink);">${app().escapeHtml(spot.notes)}</p>`
                      : ''
                  }
                  ${buildJournalSpotExtraHtml(spot)}
                </div>
              `
              )
              .join('')}
          </div>`;

    return `
      <!-- Vintage Postmark SVG in Upper Right -->
      <div class="absolute top-3 right-3 pointer-events-none z-0" style="color: var(--j-primary);">
        ${getVintagePostmarkSvg(dateLabel || `DAY ${dayNumPadded}`)}
      </div>

      <div class="journal-page-inner relative">
        <!-- Header Scrap Card -->
        <header class="shrink-0 vintage-scrap-card p-4 sm:p-5 rounded-xs max-w-[78%] relative -rotate-[0.6deg] mb-4">
          <span class="washi-tape washi-tape-ochre absolute -top-2.5 left-6 w-16 h-4 rotate-2"></span>
          <div class="text-[10px] font-mono tracking-[0.22em] uppercase" style="color: var(--j-secondary);">
            TRAVEL LOGBOOK · DAY ${dayNumPadded} ${dateLabel ? `// ${app().escapeHtml(dateLabel)}` : ''}
          </div>
          <h3 class="font-serif text-xl sm:text-2xl font-bold mt-1 tracking-wide" style="color: var(--j-ink);">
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
              <span class="text-[11px] font-mono tracking-[0.2em] uppercase font-semibold" style="color: var(--j-primary);">FIELD NOTES</span>
              <span class="flex-1 h-[1px]" style="background-color: var(--j-divider);"></span>
            </div>
            ${spotsHtml}
          </div>
        </div>

        <!-- Footer -->
        <footer class="journal-page-footer border-t flex items-center justify-between text-[11px] font-mono" style="border-color: var(--j-divider); color: var(--j-muted);">
          <span>ARCHIVE NO. ${payload.pageNumPadded} / ${payload.totalPagesPadded}</span>
          <span>POSTCARD MEMORIES</span>
        </footer>
      </div>
    `;
  }

  // -------------------- LAYOUT C: 極簡雜誌風 --------------------
  function renderMagazineLayout(payload) {
    const { tripTitle, dayNumPadded, dateLabel, spots, polaroidHtml } = payload;
    const metaBlockHtml = buildDailyMetaAndSummaryHtml(payload, 'magazine');
    const spotsHtml =
      spots.length === 0
        ? `<div class="py-14 text-center text-xs tracking-wider border-y" style="color: var(--j-muted); border-color: var(--j-surface-border);">
            NO ITINERARY ENTRIES RECORDED FOR DAY ${dayNumPadded}
          </div>`
        : `<div class="border-t" style="border-color: var(--j-primary);">
            ${spots
              .map(
                (spot, idx) => `
                <div class="py-4 grid grid-cols-12 gap-3 items-start ${idx > 0 ? 'border-t' : ''}" style="${idx > 0 ? 'border-color: var(--j-surface-border);' : ''}">
                  <div class="col-span-3 sm:col-span-2">
                    <div class="font-mono text-xs font-medium" style="color: var(--j-primary);">${app().escapeHtml(spot.time || '--:--')}</div>
                    <div class="text-[10px] tracking-wider mt-0.5" style="color: var(--j-secondary);">${app().escapeHtml(spot.category || '景點')}</div>
                  </div>
                  <div class="col-span-9 sm:col-span-10 space-y-1">
                    <h4 class="font-serif text-base font-semibold tracking-wide" style="color: var(--j-ink);">${app().escapeHtml(spot.name)}</h4>
                    ${
                      spot.location
                        ? `<div class="text-[11px] tracking-wide" style="color: var(--j-muted);">${app().escapeHtml(spot.location)}</div>`
                        : ''
                    }
                    ${
                      spot.notes
                        ? `<p class="text-xs sm:text-sm leading-relaxed pt-1 whitespace-pre-line" style="color: var(--j-ink); opacity: 0.9;">${app().escapeHtml(spot.notes)}</p>`
                        : ''
                    }
                    ${buildJournalSpotExtraHtml(spot)}
                  </div>
                </div>
              `
              )
              .join('')}
          </div>`;

    return `
      <div class="journal-page-inner">
        <!-- Editorial Masthead -->
        <header class="shrink-0 space-y-4 pb-5 border-b" style="border-color: var(--j-primary);">
          <div class="flex items-center justify-between text-[10px] tracking-[0.25em] uppercase" style="color: var(--j-muted);">
            <span>VOYAGE EDITORIAL</span>
            <span>ISSUE ${payload.pageNumPadded} / ${payload.totalPagesPadded}</span>
          </div>

          <div class="flex items-end justify-between gap-4 pt-1">
            <div class="space-y-1">
              <div class="font-display italic text-4xl sm:text-5xl leading-none" style="color: var(--j-primary);">
                Day ${dayNumPadded}
              </div>
              <h3 class="font-serif text-lg sm:text-xl font-semibold tracking-wider pt-1" style="color: var(--j-ink);">
                ${app().escapeHtml(tripTitle)}
              </h3>
            </div>
            ${
              dateLabel
                ? `<div class="text-right shrink-0">
                    <div class="text-[10px] tracking-[0.2em] uppercase" style="color: var(--j-secondary);">DATE</div>
                    <div class="font-serif text-sm mt-0.5" style="color: var(--j-ink);">${app().escapeHtml(dateLabel)}</div>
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
            <div class="text-[10px] tracking-[0.24em] uppercase mb-2.5" style="color: var(--j-muted);">
              ITINERARY &amp; REFLECTIONS
            </div>
            ${spotsHtml}
          </div>
        </div>

        <!-- Editorial Footer -->
        <footer class="journal-page-footer border-t flex items-center justify-between text-[10px] tracking-[0.2em] uppercase" style="border-color: var(--j-divider); color: var(--j-muted);">
          <span>STILLNESS &amp; LIGHT</span>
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
      <div class="grid grid-cols-4 h-1.5 w-full pointer-events-none shrink-0">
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

  // -------------------- LAYOUT E: 晴空雲朵 (theme-cloud — 橫線筆記＋點線內框＋手繪雙層雲朵) --------------------
  function renderCloudLayout(payload) {
    const { tripTitle, dayNumPadded, dateLabel, spots, polaroidHtml } = payload;
    const metaBlockHtml = buildDailyMetaAndSummaryHtml(payload, 'skycloud');

    const cloudStampSvg = `
      <svg class="w-16 h-11 shrink-0 pointer-events-none select-none" viewBox="0 0 88 56" fill="none" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
        <path d="M24 44H66C73.2 44 79 38.6 79 32C79 25.8 74 20.8 67.6 20.2C65.4 13.4 59 8.5 51.4 8.5C43.2 8.5 36.4 14.2 34.8 21.8C33.4 21.2 31.8 21 30.2 21C22.4 21 16 26.8 16 34C16 39.6 19.6 44 24 44Z" fill="#D1E1EE" stroke="#7597BA" stroke-width="1.8" stroke-linejoin="round"/>
        <path d="M16 49H56C62 49 67 44.5 67 39C67 33.8 62.8 29.6 57.4 29.2C55.4 23.6 50 19.6 43.6 19.6C36.8 19.6 31.2 24.4 29.8 30.6C28.6 30.2 27.3 30 26 30C19.6 30 14.5 34.8 14.5 40.6C14.5 45.2 15.2 49 16 49Z" fill="#FFFFFF" stroke="#546F89" stroke-width="2" stroke-linejoin="round"/>
        <circle cx="72" cy="12" r="2.2" fill="#D9CDBF"/>
        <circle cx="11" cy="22" r="1.8" fill="#A2C0C8"/>
      </svg>
    `;

    const spotsHtml =
      spots.length === 0
        ? `<div class="cloud-note-card py-10 px-5 text-center text-sm text-[#546F89]">
            今日晴空尚留白，回到「旅行管家」加入景點後將以晴空筆記呈現 ☁️
          </div>`
        : `<div class="space-y-3.5">
            ${spots
              .map(
                (spot) => `
                <div class="cloud-note-card p-3.5 sm:p-4">
                  <div class="flex flex-wrap items-center justify-between gap-2">
                    <div class="flex flex-wrap items-center gap-2 min-w-0">
                      <span class="font-mono text-xs font-semibold px-2.5 py-0.5 rounded-full bg-[#D1E1EE] text-[#2B445E]">
                        ${app().escapeHtml(spot.time || '--:--')}
                      </span>
                      <h4 class="text-base font-bold text-[#2B3B4B]">${app().escapeHtml(spot.name)}</h4>
                    </div>
                    <span class="text-[10px] px-2.5 py-0.5 rounded-full bg-[#F2ECE3] text-[#5C5042] border border-[#D9CDBF] shrink-0">
                      ${app().escapeHtml(spot.category || '景點')}
                    </span>
                  </div>
                  ${
                    spot.location
                      ? `<div class="text-xs text-[#546F89] mt-1 flex items-center gap-1">
                          <span>☁</span><span>${app().escapeHtml(spot.location)}</span>
                        </div>`
                      : ''
                  }
                  ${
                    spot.notes
                      ? `<p class="mt-2 pt-1.5 border-t border-dotted border-[#C4D4E4] text-xs sm:text-sm leading-relaxed text-[#36495B] whitespace-pre-line">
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
      <div class="theme-cloud-frame">
        <div class="journal-page-inner">
          <!-- Cloud Capsule Header -->
          <header class="shrink-0 pb-4 border-b-2 border-dotted border-[#A2C0C8] flex items-center justify-between gap-3">
            <div class="space-y-2 min-w-0">
              <div class="flex flex-wrap items-center gap-2">
                <span class="inline-flex items-center px-3.5 py-1 rounded-full bg-white/95 border border-[#7597BA] text-sm font-bold text-[#546F89] shadow-xs">
                  Day ${dayNumPadded}
                </span>
                ${
                  dateLabel
                    ? `<span class="inline-flex items-center px-3 py-1 rounded-full bg-white/95 border border-[#C4D4E4] text-xs font-medium text-[#546F89]">
                        ${app().escapeHtml(dateLabel)}
                      </span>`
                    : ''
                }
              </div>
              <div class="inline-block max-w-full px-4 py-1.5 rounded-full bg-white/95 border border-[#C4D4E4] shadow-xs">
                <h3 class="text-base sm:text-lg font-bold text-[#2B3B4B] truncate">
                  ${app().escapeHtml(tripTitle)}
                </h3>
              </div>
            </div>
            ${cloudStampSvg}
          </header>

          <!-- Body -->
          <div class="journal-page-body">
            ${metaBlockHtml}
            ${polaroidHtml}
            <div class="mt-2">
              <div class="inline-flex items-center gap-1.5 px-3 py-0.5 rounded-full bg-[#D1E1EE]/80 text-[11px] font-semibold text-[#334C66] mb-3">
                <span>☁</span><span>SKY &amp; CLOUD NOTES</span>
              </div>
              ${spotsHtml}
            </div>
          </div>

          <!-- Fixed Bottom Footer -->
          <footer class="journal-page-footer border-t-2 border-dotted border-[#A2C0C8] flex items-center justify-between text-[10px] tracking-[0.2em] uppercase text-[#546F89]">
            <span>STILLNESS &amp; LIGHT</span>
            <span>PAGE ${payload.pageNumPadded} / ${payload.totalPagesPadded}</span>
          </footer>
        </div>
      </div>
    `;
  }

  // -------------------- LAYOUT F: 暖陽陶土 (theme-sunshine — 20px 方格紋＋斜貼紙膠帶拼貼卡) --------------------
  function renderSunshineLayout(payload) {
    const { tripTitle, dayNumPadded, dateLabel, spots, polaroidHtml } = payload;
    const metaBlockHtml = buildDailyMetaAndSummaryHtml(payload, 'terracotta');

    const spotsHtml =
      spots.length === 0
        ? `<div class="sunshine-collage-card py-10 px-5 text-center text-sm text-[#7A5B47]">
            今日方格頁尚留白，回到「旅行管家」加入景點後將以暖陽拼貼呈現 ✦
          </div>`
        : `<div class="space-y-4">
            ${spots
              .map(
                (spot) => `
                <div class="sunshine-collage-card p-3.5 sm:p-4">
                  <div class="flex flex-wrap items-center justify-between gap-2 pr-12">
                    <div class="flex flex-wrap items-center gap-2 min-w-0">
                      <span class="font-mono text-xs font-semibold px-2 py-0.5 rounded-xs bg-[#EFDEB6] text-[#6B492A] border border-[#D8B89A]">
                        ${app().escapeHtml(spot.time || '--:--')}
                      </span>
                      <h4 class="font-serif text-base font-semibold text-[#3E2E24]">${app().escapeHtml(spot.name)}</h4>
                    </div>
                    <span class="text-[10px] px-2 py-0.5 rounded-xs bg-[#F5E8DC] text-[#8A4B2B] shrink-0">
                      ${app().escapeHtml(spot.category || '景點')}
                    </span>
                  </div>
                  ${
                    spot.location
                      ? `<div class="text-xs text-[#7A5B47] mt-1.5 flex items-center gap-1">
                          <span class="text-[#C6825E]">▪</span><span>${app().escapeHtml(spot.location)}</span>
                        </div>`
                      : ''
                  }
                  ${
                    spot.notes
                      ? `<p class="mt-2 pt-1.5 border-t border-dashed border-[#DFCDBB] text-xs sm:text-sm leading-relaxed text-[#4A382D] whitespace-pre-line">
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
      <div class="journal-page-inner">
        <!-- Grid Stationery Header -->
        <header class="shrink-0 pb-4 border-b-2 border-[#C6825E]/60 flex items-end justify-between gap-3">
          <div class="space-y-1.5 min-w-0">
            <div class="inline-flex items-center gap-2">
              <span class="px-2.5 py-0.5 bg-[#C6825E] text-[#FFFDF8] text-[10px] font-mono tracking-[0.2em] uppercase rounded-xs">
                SUNSHINE GRID · DAY ${dayNumPadded}
              </span>
              ${
                dateLabel
                  ? `<span class="text-xs font-mono text-[#7A5B47] bg-[#EFDEB6]/80 px-2 py-0.5 rounded-xs">${app().escapeHtml(dateLabel)}</span>`
                  : ''
              }
            </div>
            <h3 class="font-serif text-xl sm:text-2xl font-bold text-[#3E2E24] tracking-wide">
              ${app().escapeHtml(tripTitle)}
            </h3>
          </div>
          <div class="shrink-0 text-right">
            <span class="inline-block w-14 h-3.5 bg-[#D8B89A]/65 -rotate-3 border-x border-dashed border-[#C6825E]/50"></span>
            <div class="text-[10px] font-mono tracking-widest text-[#8C5B3E] mt-1">NO.${payload.pageNumPadded}</div>
          </div>
        </header>

        <!-- Body -->
        <div class="journal-page-body">
          ${metaBlockHtml}
          ${polaroidHtml}
          <div class="mt-3">
            <div class="flex items-center gap-2 mb-3.5">
              <span class="w-2.5 h-2.5 bg-[#C6825E] rotate-45 inline-block"></span>
              <span class="text-[11px] font-mono tracking-[0.18em] uppercase text-[#8C5B3E] font-semibold">
                WARM SUN COLLAGE NOTES
              </span>
              <span class="flex-1 h-[1px] bg-[#D8B89A]"></span>
            </div>
            ${spotsHtml}
          </div>
        </div>

        <!-- Fixed Bottom Footer -->
        <footer class="journal-page-footer border-t border-[#D8B89A] flex items-center justify-between text-[10px] tracking-[0.2em] uppercase text-[#8C5B3E]">
          <span>STILLNESS &amp; LIGHT</span>
          <span>PAGE ${payload.pageNumPadded} / ${payload.totalPagesPadded}</span>
        </footer>
      </div>
    `;
  }

  // -------------------- LAYOUT G: 雪花冰藍 (theme-snowflake — 16px 點陣＋雙線冰晶外框＋幾何雪花＋無陰影細線卡) --------------------
  function renderSnowflakeLayout(payload) {
    const { tripTitle, dayNumPadded, dateLabel, spots, polaroidHtml } = payload;
    const metaBlockHtml = buildDailyMetaAndSummaryHtml(payload, 'iceblue');

    const snowflakeSvg = `
      <svg class="w-12 h-12 shrink-0 pointer-events-none select-none" viewBox="0 0 64 64" fill="none" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
        <g stroke="#1E5492" stroke-width="1.8" stroke-linecap="round">
          <line x1="32" y1="6" x2="32" y2="58"/>
          <line x1="9.5" y1="19" x2="54.5" y2="45"/>
          <line x1="54.5" y1="19" x2="9.5" y2="45"/>
          <path d="M27 12L32 17L37 12M27 52L32 47L37 52"/>
          <path d="M13 26L19 24.5L17.5 18.5M51 38L45 39.5L46.5 45.5"/>
          <path d="M46.5 18.5L45 24.5L51 26M17.5 45.5L19 39.5L13 38"/>
        </g>
        <polygon points="32,23 39.8,27.5 39.8,36.5 32,41 24.2,36.5 24.2,27.5" fill="#CBE3EF" stroke="#708CB4" stroke-width="1.6"/>
        <circle cx="32" cy="32" r="2.8" fill="#86BBF6"/>
      </svg>
    `;

    const spotsHtml =
      spots.length === 0
        ? `<div class="snowflake-wire-card py-10 px-5 text-center text-sm text-[#48678A]">
            今日冰藍點陣尚留白，回到「旅行管家」加入景點後將以冬日線框呈現 ❄
          </div>`
        : `<div class="space-y-3">
            ${spots
              .map(
                (spot) => `
                <div class="snowflake-wire-card p-3.5 sm:p-4">
                  <div class="flex flex-wrap items-center justify-between gap-2">
                    <div class="flex flex-wrap items-center gap-2 min-w-0">
                      <span class="font-mono text-xs font-semibold px-2.5 py-0.5 rounded-full bg-[#1E5492] text-white">
                        ${app().escapeHtml(spot.time || '--:--')}
                      </span>
                      <h4 class="text-base font-semibold text-[#1C314A]">${app().escapeHtml(spot.name)}</h4>
                    </div>
                    <span class="text-[10px] px-2 py-0.5 rounded-sm border border-[#96B7D4] bg-[#CBE3EF]/55 text-[#1E5492] shrink-0">
                      ${app().escapeHtml(spot.category || '景點')}
                    </span>
                  </div>
                  ${
                    spot.location
                      ? `<div class="text-xs text-[#48678A] mt-1.5 flex items-center gap-1">
                          <span class="text-[#708CB4]">◇</span><span>${app().escapeHtml(spot.location)}</span>
                        </div>`
                      : ''
                  }
                  ${
                    spot.notes
                      ? `<p class="mt-2 pt-1.5 border-t border-[#CBE3EF] text-xs sm:text-sm leading-relaxed text-[#2B425C] whitespace-pre-line">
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
      <div class="journal-page-inner">
        <!-- Geometric Snowflake Crystal Header -->
        <header class="shrink-0 pb-4 border-b border-[#708CB4] flex items-center justify-between gap-3">
          <div class="flex items-center gap-3 min-w-0">
            ${snowflakeSvg}
            <div class="min-w-0 space-y-1">
              <div class="text-[10px] font-mono tracking-[0.24em] uppercase text-[#708CB4]">
                WINTER CRYSTAL · DAY ${dayNumPadded}
              </div>
              <h3 class="text-lg sm:text-xl font-bold text-[#1C314A] tracking-wide truncate">
                ${app().escapeHtml(tripTitle)}
              </h3>
            </div>
          </div>
          ${
            dateLabel
              ? `<span class="shrink-0 px-3 py-1 rounded-full bg-[#1E5492] text-white text-[11px] font-mono">
                  ${app().escapeHtml(dateLabel)}
                </span>`
              : ''
          }
        </header>

        <!-- Body -->
        <div class="journal-page-body">
          ${metaBlockHtml}
          ${polaroidHtml}
          <div class="mt-2.5">
            <div class="flex items-center gap-2 mb-3">
              <span class="text-[#1E5492] text-xs">❄</span>
              <span class="text-[11px] font-mono tracking-[0.2em] uppercase text-[#3B5E86] font-semibold">
                ICE BLUE DOT LOG
              </span>
              <span class="flex-1 h-[1px] bg-[#96B7D4]"></span>
            </div>
            ${spotsHtml}
          </div>
        </div>

        <!-- Fixed Bottom Footer -->
        <footer class="journal-page-footer border-t border-[#708CB4] flex items-center justify-between text-[10px] tracking-[0.2em] uppercase text-[#48678A]">
          <span>STILLNESS &amp; LIGHT</span>
          <span>PAGE ${payload.pageNumPadded} / ${payload.totalPagesPadded}</span>
        </footer>
      </div>
    `;
  }

  // -------------------- LAYOUT H: 星夜微光 (theme-moonstars — 深炭夜幕 #2E2B2A ＋彎月三星金線＋高對比暗色卡片) --------------------
  function renderMoonstarsLayout(payload) {
    const { tripTitle, dayNumPadded, dateLabel, spots, polaroidHtml } = payload;
    const metaBlockHtml = buildDailyMetaAndSummaryHtml(payload, 'starlight');

    const moonStarsSvg = `
      <svg class="w-14 h-12 shrink-0 pointer-events-none select-none" viewBox="0 0 72 56" fill="none" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
        <path d="M29 10C21.2 12.6 16.5 21 18.6 29.6C20.7 38.2 29.2 43.8 38 41.8C42.2 40.8 45.6 38.2 47.6 34.8C41.2 36.4 34.2 33.4 30.8 27.6C27.4 21.8 26.8 15.2 29 10Z" stroke="#F9F5C8" stroke-width="1.8" stroke-linejoin="round" fill="rgba(249,245,200,0.12)"/>
        <path d="M51 10L52.6 15.4L58 17L52.6 18.6L51 24L49.4 18.6L44 17L49.4 15.4L51 10Z" stroke="#D9B69A" stroke-width="1.3" fill="#F9F5C8"/>
        <path d="M61 25L62 28L65 29L62 30L61 33L60 30L57 29L60 28L61 25Z" fill="#D9B69A"/>
        <path d="M12 16L13 18.8L15.8 19.8L13 20.8L12 23.6L11 20.8L8.2 19.8L11 18.8L12 16Z" fill="#BCBECA"/>
      </svg>
    `;

    const spotsHtml =
      spots.length === 0
        ? `<div class="moonstars-night-card py-10 px-5 text-center text-sm text-[#BCBECA]">
            今日星夜尚留白，回到「旅行管家」加入景點後將以星月金線呈現 ✦
          </div>`
        : `<div class="space-y-3.5">
            ${spots
              .map(
                (spot) => `
                <div class="moonstars-night-card p-3.5 sm:p-4">
                  <div class="flex flex-wrap items-center justify-between gap-2">
                    <div class="flex flex-wrap items-center gap-2 min-w-0">
                      <span class="font-mono text-xs font-semibold px-2.5 py-0.5 rounded-md bg-[#2E2B2A]/85 border border-[#D9B69A]/45 text-[#F9F5C8]">
                        ${app().escapeHtml(spot.time || '--:--')}
                      </span>
                      <h4 class="font-serif text-base font-semibold text-[#F5F2EB]">${app().escapeHtml(spot.name)}</h4>
                    </div>
                    <span class="text-[10px] px-2 py-0.5 rounded-full bg-[#665A74]/65 border border-[#BCBECA]/35 text-[#F9F5C8] shrink-0">
                      ${app().escapeHtml(spot.category || '景點')}
                    </span>
                  </div>
                  ${
                    spot.location
                      ? `<div class="text-xs text-[#D9B69A] mt-1.5 flex items-center gap-1">
                          <span>✦</span><span>${app().escapeHtml(spot.location)}</span>
                        </div>`
                      : ''
                  }
                  ${
                    spot.notes
                      ? `<p class="mt-2 pt-1.5 border-t border-[#D9B69A]/30 text-xs sm:text-sm leading-relaxed text-[#F5F2EB] whitespace-pre-line">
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
      <div class="journal-page-inner">
        <!-- Crescent Moon & Three Stars Gold-Line Header -->
        <header class="shrink-0 pb-4 border-b border-[#F9F5C8]/65 flex items-center justify-between gap-3">
          <div class="space-y-1.5 min-w-0">
            <div class="inline-flex items-center gap-2 text-[10px] tracking-[0.26em] uppercase text-[#D9B69A]">
              <span>MOON &amp; STARS</span>
              <span>·</span>
              <span>DAY ${dayNumPadded}</span>
            </div>
            <h3 class="font-serif text-xl sm:text-2xl font-semibold tracking-wide text-[#F5F2EB]">
              ${app().escapeHtml(tripTitle)}
            </h3>
            ${
              dateLabel
                ? `<span class="inline-block text-[11px] px-2.5 py-0.5 rounded-full bg-[#665A74]/70 border border-[#D9B69A]/40 text-[#F9F5C8]">
                    ${app().escapeHtml(dateLabel)}
                  </span>`
                : ''
            }
          </div>
          ${moonStarsSvg}
        </header>

        <!-- Body -->
        <div class="journal-page-body">
          ${metaBlockHtml}
          ${polaroidHtml}
          <div class="mt-2.5">
            <div class="flex items-center gap-2 mb-3">
              <span class="text-[#F9F5C8] text-xs">✦</span>
              <span class="text-[11px] tracking-[0.2em] uppercase text-[#D9B69A] font-medium">
                STARLIGHT CHRONICLE
              </span>
              <span class="flex-1 h-[1px] bg-[#F9F5C8]/45"></span>
            </div>
            ${spotsHtml}
          </div>
        </div>

        <!-- Fixed Bottom Footer (Starlight Yellow & Warm Gold) -->
        <footer class="journal-page-footer border-t border-[#F9F5C8]/60 flex items-center justify-between text-[10px] tracking-[0.2em] uppercase text-[#F9F5C8]">
          <span class="text-[#D9B69A]">STILLNESS &amp; LIGHT</span>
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

    const appearance = getJournalAppearance();
    const bookPages = buildJournalBookPages();
    const sheetClasses = getJournalAppearanceClasses(appearance).join(' ');
    const inlineStyle = getCustomPaletteInlineStyle(appearance);

    let pagesHtml = '';
    for (const pageEntry of bookPages) {
      pagesHtml += `
        <article class="journal-print-sheet ${sheetClasses} relative flex flex-col" ${inlineStyle ? `style="${inlineStyle}"` : ''}>
          <div class="relative z-10 h-full flex flex-col flex-1">
            ${buildJournalPageInnerHtml(pageEntry, appearance.theme)}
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
    if (typeof app()?.ensureActiveJournalFontReady === 'function') {
      await app().ensureActiveJournalFontReady();
    }
    if (document.fonts && document.fonts.ready) {
      await document.fonts.ready;
    }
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
      if (typeof app()?.ensureActiveJournalFontReady === 'function') {
        await app().ensureActiveJournalFontReady();
      }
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

    // Transit Leg Display Toggle in Journal Generator
    const showTransitToggle = document.getElementById('journal-show-transit-toggle');
    if (showTransitToggle) {
      showTransitToggle.checked = shouldShowTransitInJournal();
      showTransitToggle.addEventListener('change', () => {
        try {
          localStorage.setItem(JOURNAL_SHOW_TRANSIT_KEY, showTransitToggle.checked ? 'true' : 'false');
        } catch {}
        renderJournalPage();
      });
    }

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

    // Layout Switcher (3 Core Layouts: japanese / vintage / magazine)
    document.getElementById('journal-theme-switcher')?.addEventListener('click', (e) => {
      const btn = e.target.closest('[data-journal-theme]');
      if (!btn) return;
      const theme = VALID_LAYOUTS.includes(btn.dataset.journalTheme) ? btn.dataset.journalTheme : 'japanese';
      const state = app().getState();
      if (!state.journal) state.journal = { theme, palette: 'sage', customColor: '#6B8E78', font: 'default', days: {} };
      state.journal.theme = theme;
      app().saveState();
      render();
    });

    // Independent Color Palette Switcher (auto-links matching sticker category)
    document.getElementById('journal-palette-switcher')?.addEventListener('click', (e) => {
      const btn = e.target.closest('[data-journal-palette]');
      if (!btn) return;
      const palette = VALID_PALETTES.includes(btn.dataset.journalPalette) ? btn.dataset.journalPalette : 'sage';
      const state = app().getState();
      if (!state.journal) state.journal = { theme: 'japanese', palette, customColor: '#6B8E78', font: 'default', days: {} };
      state.journal.palette = palette;
      if (THEME_TO_STICKER_CATEGORY[palette]) {
        activeStickerCategory = THEME_TO_STICKER_CATEGORY[palette];
      }
      app().saveState();
      render();
    });

    // Custom Primary Color Picker
    document.getElementById('journal-custom-color-input')?.addEventListener('input', (e) => {
      const hex = String(e.target.value || '#6B8E78');
      if (!/^#[0-9a-fA-F]{6}$/.test(hex)) return;
      const state = app().getState();
      if (!state.journal) state.journal = { theme: 'japanese', palette: 'custom', customColor: hex, font: 'default', days: {} };
      state.journal.palette = 'custom';
      state.journal.customColor = hex;
      app().saveState();
      render();
    });

    // Sticker Category Filter Tabs (manual override / mix-and-match)
    document.getElementById('journal-sticker-categories')?.addEventListener('click', (e) => {
      const btn = e.target.closest('[data-sticker-category]');
      if (!btn) return;
      activeStickerCategory = btn.dataset.stickerCategory || 'all';
      renderStickerPalette();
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
    activeSubPageIndex = 0;
    selectedStickerId = null;
    activeStickerCategory = 'recommended';
  }

  window.TravelJournal = { render, resetForTrip };

  document.addEventListener('DOMContentLoaded', () => {
    bindJournalEvents();
    render();
  });
})();
