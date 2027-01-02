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
          img.classList.remove('opacity-0', 'hidden');
          img.parentElement?.classList.remove('animate-pulse');
          const oldMissing = img.parentElement?.querySelector('[data-journal-img-missing]');
          if (oldMissing) oldMissing.remove();
        } else {
          img.parentElement?.classList.remove('animate-pulse');
          img.classList.remove('opacity-0');
          img.classList.add('hidden');
          if (img.parentElement && !img.parentElement.querySelector('[data-journal-img-missing]')) {
            const placeholder = document.createElement('div');
            placeholder.dataset.journalImgMissing = '1';
            placeholder.className =
              'w-full h-full flex flex-col items-center justify-center bg-cream-100 text-ink-light text-[10px] leading-tight px-1 text-center';
            placeholder.title = '此照片僅存於原上傳裝置的本機儲存空間';
            placeholder.innerHTML = '<span class="text-sm">🖼️</span><span>僅存原機</span>';
            img.parentElement.appendChild(placeholder);
          }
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
  const VALID_FONTS = ['default', 'wenkai', 'cute', 'ink'];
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
    'journal-font-wenkai',
    'journal-font-cute',
    'journal-font-ink',
    'journal-density-compact',
  ];

  const JOURNAL_THEME_LABELS = {
    japanese: '森林棉紙',
    vintage: '復古牛皮',
    magazine: '極簡雜誌',
  };

  const JOURNAL_FONT_LABELS = {
    default: '清秀標準體',
    wenkai: '文楷隨筆體',
    cute: '圓潤可愛體',
    ink: '復古墨水體',
  };

  function getJournalMode() {
    const state = app()?.getState?.();
    const raw = state?.journal?.mode;
    if (raw === 'guide' || raw === 'memory') return raw;
    return 'memory';
  }

  function getJournalDensity() {
    const state = app()?.getState?.();
    return state?.journal?.density === 'compact' ? 'compact' : 'standard';
  }

  function getJournalAppearance() {
    const state = app()?.getState?.();
    const j = state?.journal || {};
    const theme = VALID_LAYOUTS.includes(j.theme) ? j.theme : 'japanese';
    const palette = VALID_PALETTES.includes(j.palette) ? j.palette : 'sage';
    const customColor =
      typeof j.customColor === 'string' && /^#[0-9a-fA-F]{6}$/.test(j.customColor) ? j.customColor : '#6B8E78';
    const rawFont = j.font === 'pen' || j.font === 'sketch' ? 'wenkai' : j.font;
    const font = VALID_FONTS.includes(rawFont) ? rawFont : 'default';
    const mode = getJournalMode();
    const density = getJournalDensity();
    return { theme, palette, customColor, font, mode, density };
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
    const classes = [`journal-theme-${a.theme}`, `journal-palette-${a.palette}`, `journal-font-${a.font}`];
    if (a.density === 'compact') classes.push('journal-density-compact');
    return classes;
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
      const frameExtraH = 0;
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
      const isCompact = getJournalDensity() === 'compact';
      const cardGapPx = isCompact ? (theme === 'magazine' ? 0 : 8) : theme === 'magazine' ? 2 : 14;
      const safetyPx = isCompact ? 14 : 22;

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

  const JOURNAL_OVERVIEW_DAY = -1;
  const JOURNAL_EXPENSES_DAY = 9999;

  function isSpecialNonDailyPage(dayNum) {
    const n = Number(dayNum);
    return n === 0 || n === JOURNAL_OVERVIEW_DAY || n === JOURNAL_EXPENSES_DAY;
  }

  function isJournalCoverEnabled() {
    const state = app()?.getState?.();
    return state?.journal?.showCover !== false;
  }

  function isJournalOverviewEnabled() {
    const state = app()?.getState?.();
    if (typeof state?.journal?.showOverview === 'boolean') {
      return state.journal.showOverview;
    }
    return getJournalMode() === 'guide';
  }

  function isJournalExpensesEnabled() {
    const state = app()?.getState?.();
    if (typeof state?.journal?.showExpenseSummary === 'boolean') {
      return state.journal.showExpenseSummary;
    }
    return getJournalMode() === 'memory' && Array.isArray(state?.expenses) && state.expenses.length > 0;
  }

  function getJournalCoverPhoto() {
    const state = app()?.getState?.();
    const j = state?.journal || {};
    return {
      ref: typeof j.coverPhotoRef === 'string' ? j.coverPhotoRef : '',
      fallback: typeof j.coverPhotoFallback === 'string' ? j.coverPhotoFallback : '',
      fromDay: Boolean(j.coverPhotoFromDay),
    };
  }

  function collectAllTripJournalPhotos() {
    const state = app()?.getState?.();
    const days = state?.journal?.days;
    if (!days || typeof days !== 'object') return [];
    const results = [];
    const keys = Object.keys(days)
      .map((k) => Number(k))
      .filter((n) => Number.isFinite(n) && n >= 1)
      .sort((a, b) => a - b);
    for (const dayNum of keys) {
      const arr = days[String(dayNum)]?.photos;
      if (!Array.isArray(arr)) continue;
      for (const p of arr) {
        if (p && (p.imageRef || p.dataUrl)) {
          results.push({
            dayNum,
            id: p.id || '',
            imageRef: p.imageRef || '',
            dataUrl: p.dataUrl || '',
            caption: p.caption || '',
          });
        }
      }
    }
    return results;
  }

  function getJournalCoverMotto() {
    const state = app()?.getState?.();
    const raw = typeof state?.journal?.coverMotto === 'string' ? state.journal.coverMotto.trim() : '';
    return raw || 'keep optimistic';
  }

  function buildJournalBookPages() {
    const state = app().getState();
    const { theme, mode } = getJournalAppearance();
    const isGuideMode = mode === 'guide';
    const totalDays = app().getTripDays();
    const pages = [];

    if (isJournalCoverEnabled()) {
      pages.push({
        globalPage: pages.length + 1,
        totalBookPages: 0,
        dayNum: 0,
        isCover: true,
        subPageIndex: 0,
        subPageCount: 1,
        spots: [],
        showPolaroids: false,
        showMeta: false,
      });
    }

    if (isJournalOverviewEnabled()) {
      pages.push({
        globalPage: pages.length + 1,
        totalBookPages: 0,
        dayNum: JOURNAL_OVERVIEW_DAY,
        isOverview: true,
        subPageIndex: 0,
        subPageCount: 1,
        spots: [],
        showPolaroids: false,
        showMeta: false,
      });
    }

    for (let d = 1; d <= totalDays; d++) {
      const dayData = ensureDayJournalData(d);
      const rawSpots =
        typeof app().getSortedDaySpots === 'function'
          ? app().getSortedDaySpots(d)
          : (state.itinerary || [])
              .filter((s) => Number(s.day) === d)
              .sort((a, b) => (a.time || '').localeCompare(b.time || ''));
      // 旅後紀念版自動隱藏備案 Plan B 卡片，保持紀念冊簡潔
      const spots = isGuideMode ? rawSpots : rawSpots.filter((s) => !s.isPlanB);
      const photoCount = isGuideMode ? 0 : Array.isArray(dayData.photos) ? dayData.photos.length : 0;
      const effectiveWeather = getEffectiveJournalWeather(d, dayData);
      const hasWeatherOrMood = Boolean(
        WEATHER_OPTIONS[effectiveWeather] || (!isGuideMode && MOOD_OPTIONS[dayData.mood])
      );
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
          showPolaroids: !isGuideMode && subIdx === 0,
          showMeta: subIdx === 0,
        });
      });
    }

    if (isJournalExpensesEnabled()) {
      pages.push({
        globalPage: pages.length + 1,
        totalBookPages: 0,
        dayNum: JOURNAL_EXPENSES_DAY,
        isExpenses: true,
        subPageIndex: 0,
        subPageCount: 1,
        spots: [],
        showPolaroids: false,
        showMeta: false,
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
      activeJournalDay = bookPages[0]?.dayNum ?? 1;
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
      const subTag = currentPage.isCover
        ? '（封面頁）'
        : currentPage.isOverview
          ? '（行前總覽頁）'
          : currentPage.isExpenses
            ? '（旅費總覽封底頁）'
            : currentPage.subPageCount > 1
              ? `（Day ${currentPage.dayNum} 第 ${currentPage.subPageIndex + 1}/${currentPage.subPageCount} 頁）`
              : `（Day ${currentPage.dayNum}）`;
      indicatorTop.textContent = `第 ${idx} / ${total} 頁 ${subTag}`;
    }

    if (pillsBottom) {
      pillsBottom.innerHTML = bookPages
        .map((p) => {
          const isAct = p.globalPage === idx;
          const tip = p.isCover
            ? '封面頁'
            : p.isOverview
              ? '行前總覽頁'
              : p.isExpenses
                ? '旅費總覽封底頁'
                : p.subPageCount > 1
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
    const isValidCover = activeJournalDay === 0 && isJournalCoverEnabled();
    const isValidOverview = activeJournalDay === JOURNAL_OVERVIEW_DAY && isJournalOverviewEnabled();
    const isValidExpenses = activeJournalDay === JOURNAL_EXPENSES_DAY && isJournalExpensesEnabled();
    if (!isValidCover && !isValidOverview && !isValidExpenses) {
      if (activeJournalDay > totalDays) {
        activeJournalDay = totalDays;
        activeSubPageIndex = 0;
      }
      if (activeJournalDay < 1) {
        activeJournalDay = isJournalCoverEnabled() ? 0 : isJournalOverviewEnabled() ? JOURNAL_OVERVIEW_DAY : 1;
        activeSubPageIndex = 0;
      }
    }

    const bookPages = buildJournalBookPages();
    const currentPage = getActiveBookPage(bookPages);

    renderThemeButtons();
    renderModeAndDensityControls();
    renderDayTabs(bookPages);
    renderDayMetaControls();
    renderPhotoManager();
    renderStickerPalette();
    renderJournalPage(currentPage);
    renderPaginationControls(bookPages, currentPage);
    renderPlacedStickers();
    schedulePrintPagesPrewarm();
  }

  function renderModeAndDensityControls() {
    const { theme, font, mode, density } = getJournalAppearance();
    document.querySelectorAll('#journal-mode-switcher [data-journal-mode]').forEach((btn) => {
      const act = btn.dataset.journalMode === mode;
      btn.setAttribute('aria-pressed', act ? 'true' : 'false');
      btn.className = act
        ? 'px-2.5 py-1 rounded-lg font-medium bg-cream-50 text-ink shadow-xs transition-colors whitespace-nowrap'
        : 'px-2.5 py-1 rounded-lg font-medium text-ink-muted hover:text-ink transition-colors whitespace-nowrap';
    });
    document.querySelectorAll('#journal-density-switcher [data-journal-density]').forEach((btn) => {
      const act = btn.dataset.journalDensity === density;
      btn.setAttribute('aria-pressed', act ? 'true' : 'false');
      btn.className = act
        ? 'px-2 py-1 rounded-lg font-medium bg-cream-50 text-ink shadow-xs transition-colors whitespace-nowrap'
        : 'px-2 py-1 rounded-lg font-medium text-ink-muted hover:text-ink transition-colors whitespace-nowrap';
    });
    const summaryLabel = document.getElementById('journal-style-summary-label');
    if (summaryLabel) {
      const tLabel = JOURNAL_THEME_LABELS[theme] || '森林棉紙';
      const fLabel = JOURNAL_FONT_LABELS[font] || '清秀標準體';
      summaryLabel.textContent = `${tLabel}・${fLabel}`;
    }
  }

  let printPrewarmTimer = null;
  function schedulePrintPagesPrewarm() {
    clearTimeout(printPrewarmTimer);
    printPrewarmTimer = setTimeout(() => {
      const journalView = document.getElementById('view-journal');
      if (journalView && !journalView.classList.contains('hidden')) {
        populatePrintAllPages();
      }
    }, 350);
  }

  let livePageRenderTimer = null;
  function scheduleDebouncedJournalPageRender(delayMs = 220) {
    if (livePageRenderTimer) clearTimeout(livePageRenderTimer);
    livePageRenderTimer = setTimeout(() => {
      livePageRenderTimer = null;
      renderJournalPage();
    }, delayMs);
  }

  function getEffectiveJournalWeather(dayNum, dayData) {
    if (dayData?.weatherManual === true) return dayData.weather || '';
    if (dayData?.weather) return dayData.weather;
    return window.TravelWeather?.getJournalWeatherForDay?.(app().getState(), dayNum) || '';
  }

  function renderDayMetaControls() {
    const isCoverPage = activeJournalDay === 0 && isJournalCoverEnabled();
    const isOverviewPage = activeJournalDay === JOURNAL_OVERVIEW_DAY && isJournalOverviewEnabled();
    const isExpensesPage = activeJournalDay === JOURNAL_EXPENSES_DAY && isJournalExpensesEnabled();
    const isSpecialPage = isCoverPage || isOverviewPage || isExpensesPage;
    const isGuideMode = getJournalMode() === 'guide';
    const dailySections = document.getElementById('journal-daily-editor-sections');
    const coverHint = document.getElementById('journal-cover-editor-hint');
    if (dailySections) dailySections.classList.toggle('hidden', isSpecialPage);
    if (coverHint) {
      coverHint.classList.toggle('hidden', !isSpecialPage);
      if (isCoverPage) {
        coverHint.textContent = '目前正在預覽封面頁，可於上方編輯封面座右銘與封面主圖，或展開下方「裝飾貼紙」自由佈置封面。';
      } else if (isOverviewPage) {
        coverHint.textContent = '目前正在預覽「行前總覽頁」，內容自動彙整自「憑證夾」的航班、高鐵、酒店與票券；修改憑證後將自動同步。';
      } else if (isExpensesPage) {
        coverHint.textContent = '目前正在預覽「旅費總覽封底頁」，內容自動彙整自「旅費記帳本」的支出分佈與同行結算摘要。';
      }
    }

    const guideHint = document.getElementById('journal-guide-mode-hint');
    const moodWrap = document.getElementById('journal-mood-picker-wrap');
    const polaroidSec = document.getElementById('journal-polaroid-editor-section');
    if (guideHint) guideHint.classList.toggle('hidden', isSpecialPage || !isGuideMode);
    if (moodWrap) moodWrap.classList.toggle('hidden', isGuideMode);
    if (polaroidSec) polaroidSec.classList.toggle('hidden', isGuideMode);

    const coverToggle = document.getElementById('journal-show-cover-toggle');
    if (coverToggle) {
      coverToggle.checked = isJournalCoverEnabled();
    }
    const overviewToggle = document.getElementById('journal-show-overview-toggle');
    if (overviewToggle) {
      overviewToggle.checked = isJournalOverviewEnabled();
    }
    const expensesToggle = document.getElementById('journal-show-expenses-toggle');
    if (expensesToggle) {
      expensesToggle.checked = isJournalExpensesEnabled();
    }
    const mottoInput = document.getElementById('journal-cover-motto-input');
    if (mottoInput && document.activeElement !== mottoInput) {
      const st = app()?.getState?.();
      mottoInput.value = st?.journal?.coverMotto ?? '';
    }

    // Cover Hero Photo controls
    const coverPhoto = getJournalCoverPhoto();
    const hasCoverPhoto = Boolean(coverPhoto.ref || coverPhoto.fallback);
    const coverPhotoLabel = document.getElementById('journal-cover-photo-btn-label');
    if (coverPhotoLabel) {
      coverPhotoLabel.textContent = hasCoverPhoto ? '更換封面主圖' : '上傳封面主圖';
    }
    const removeCoverBtn = document.getElementById('btn-journal-remove-cover-photo');
    if (removeCoverBtn) {
      removeCoverBtn.classList.toggle('hidden', !hasCoverPhoto);
    }
    const allPhotos = collectAllTripJournalPhotos();
    const pickFromPhotosBtn = document.getElementById('btn-journal-pick-cover-from-photos');
    if (pickFromPhotosBtn) {
      pickFromPhotosBtn.classList.toggle('hidden', allPhotos.length === 0);
    }
    if (allPhotos.length === 0) {
      document.getElementById('journal-cover-photo-picker-strip')?.classList.add('hidden');
    }

    if (isSpecialPage) return;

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
    if (isJournalCoverEnabled()) {
      const isCovAct = activeJournalDay === 0;
      html += `
        <button
          type="button"
          data-journal-day="0"
          class="px-2 py-1 rounded-lg text-[11px] font-medium border transition-all whitespace-nowrap flex items-center gap-1 ${
            isCovAct
              ? 'bg-forest-sage text-white border-forest-sage shadow-xs'
              : 'bg-cream-100 text-ink-muted border-cream-300/80 hover:bg-cream-200 hover:text-ink'
          }"
        >
          <span>📖 封面</span>
        </button>
      `;
    }

    if (isJournalOverviewEnabled()) {
      const isOvAct = activeJournalDay === JOURNAL_OVERVIEW_DAY;
      html += `
        <button
          type="button"
          data-journal-day="${JOURNAL_OVERVIEW_DAY}"
          class="px-2 py-1 rounded-lg text-[11px] font-medium border transition-all whitespace-nowrap flex items-center gap-1 ${
            isOvAct
              ? 'bg-forest-sage text-white border-forest-sage shadow-xs'
              : 'bg-cream-100 text-ink-muted border-cream-300/80 hover:bg-cream-200 hover:text-ink'
          }"
        >
          <span>🗺️ 總覽</span>
        </button>
      `;
    }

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

    if (isJournalExpensesEnabled()) {
      const isExpAct = activeJournalDay === JOURNAL_EXPENSES_DAY;
      html += `
        <button
          type="button"
          data-journal-day="${JOURNAL_EXPENSES_DAY}"
          class="px-2 py-1 rounded-lg text-[11px] font-medium border transition-all whitespace-nowrap flex items-center gap-1 ${
            isExpAct
              ? 'bg-forest-sage text-white border-forest-sage shadow-xs'
              : 'bg-cream-100 text-ink-muted border-cream-300/80 hover:bg-cream-200 hover:text-ink'
          }"
        >
          <span>💰 旅費</span>
        </button>
      `;
    }

    container.innerHTML = html;
  }

  function renderPhotoManager() {
    if (isSpecialNonDailyPage(activeJournalDay)) return;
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
        : 'grid-cols-3 gap-2 sm:gap-3.5';

    const tapeClasses = ['washi-tape-rose', 'washi-tape-sage', 'washi-tape-ochre'];

    return `
      <div class="my-5 grid ${gridCols} items-center">
        ${photos
          .map((photo, idx) => {
            const tiltClass = `polaroid-tilt-${idx % 3}`;
            const tapeHtml =
              theme === 'japanese'
                ? `<span class="washi-tape ${tapeClasses[idx % 3]} absolute -top-2.5 left-1/2 -translate-x-1/2 w-14 h-4 -rotate-2"></span>`
                : theme === 'vintage'
                ? `<span class="washi-tape ${tapeClasses[(idx + 2) % 3]} absolute -top-2.5 left-1/2 -translate-x-1/2 w-12 h-3.5 rotate-2 opacity-80"></span>`
                : '';

            const captionFont =
              theme === 'japanese'
                ? 'journal-hand-accent text-xs text-[#526058]'
                : theme === 'vintage'
                ? 'font-serif italic text-[11px] text-[#6B543E]'
                : 'font-sans text-[10px] tracking-wider uppercase text-[#5A6560]';

            const imgToneClass = theme === 'vintage' ? 'sepia-[0.22] contrast-[0.96]' : '';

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

  function getWeekdayIndexForDay(dayNum) {
    const state = app()?.getState?.();
    if (!state?.startDate || dayNum < 1) return -1;
    const parts = String(state.startDate).split('-').map(Number);
    if (parts.length !== 3 || parts.some((n) => !Number.isFinite(n))) return -1;
    const d = new Date(parts[0], parts[1] - 1, parts[2] + (dayNum - 1));
    return d.getDay(); // 0 = Sun, 1 = Mon ... 6 = Sat
  }

  function buildWeekdayHighlightStripHtml(dayNum, theme = 'japanese') {
    const activeDay = getWeekdayIndexForDay(dayNum);
    if (activeDay < 0) return '';
    // Order: MON TUE WED THU FRI SAT SUN (JS getDay: 1,2,3,4,5,6,0)
    const days = [
      { idx: 1, short: 'MON', mini: 'M' },
      { idx: 2, short: 'TUE', mini: 'T' },
      { idx: 3, short: 'WED', mini: 'W' },
      { idx: 4, short: 'THU', mini: 'T' },
      { idx: 5, short: 'FRI', mini: 'F' },
      { idx: 6, short: 'SAT', mini: 'S' },
      { idx: 0, short: 'SUN', mini: 'S' },
    ];
    const pills = days
      .map((item) => {
        const isOn = item.idx === activeDay;
        const label = theme === 'magazine' ? item.mini : item.short;
        return `<span class="inline-flex items-center justify-center px-1.5 py-0.5 rounded-full text-[9px] font-mono tracking-wider ${
          isOn ? 'font-bold' : 'opacity-40'
        }" style="${
          isOn
            ? 'background-color: var(--j-primary); color: #ffffff;'
            : 'color: var(--j-muted);'
        }">${label}</span>`;
      })
      .join('');
    return `<div class="mt-1.5 flex flex-wrap items-center gap-1">${pills}</div>`;
  }

  function buildCoverHeroPhotoHtml(theme) {
    const coverPhoto = getJournalCoverPhoto();
    if (!coverPhoto.ref && !coverPhoto.fallback) return '';
    const refAttr = coverPhoto.ref ? `data-idb-ref="${app().escapeHtml(coverPhoto.ref)}"` : '';
    const fbAttr = coverPhoto.fallback ? `data-fallback-src="${app().escapeHtml(coverPhoto.fallback)}"` : '';
    const initialSrc = !coverPhoto.ref && coverPhoto.fallback ? `src="${app().escapeHtml(coverPhoto.fallback)}"` : '';

    if (theme === 'vintage') {
      return `
        <div class="w-full overflow-hidden rounded-sm border-4 border-white shadow-sm mb-3" style="height: 210px; background-color: var(--j-soft); transform: rotate(-0.8deg);">
          <img ${refAttr} ${fbAttr} ${initialSrc} alt="封面主圖" class="w-full h-full object-cover ${coverPhoto.ref ? 'opacity-0' : ''} transition-opacity duration-300" />
        </div>
      `;
    }
    if (theme === 'magazine') {
      return `
        <div class="w-full overflow-hidden mb-5 border" style="height: 250px; border-color: var(--j-surface-border); background-color: var(--j-soft);">
          <img ${refAttr} ${fbAttr} ${initialSrc} alt="封面主圖" class="w-full h-full object-cover ${coverPhoto.ref ? 'opacity-0' : ''} transition-opacity duration-300" />
        </div>
      `;
    }
    // japanese
    return `
      <div class="w-full overflow-hidden rounded-2xl border mb-3" style="height: 215px; border-color: var(--j-divider); background-color: var(--j-soft);">
        <img ${refAttr} ${fbAttr} ${initialSrc} alt="封面主圖" class="w-full h-full object-cover ${coverPhoto.ref ? 'opacity-0' : ''} transition-opacity duration-300" />
      </div>
    `;
  }

  function renderJournalCoverPage(theme) {
    const state = app().getState();
    const tripTitle = state.title || state.trip?.title || '我的旅行手帳';
    const dest = [state.destinationCity, state.country].filter(Boolean).join(' · ');
    const dateRange = [state.startDate, state.endDate].filter(Boolean).join(' — ');
    const totalDays = app().getTripDays();
    const motto = getJournalCoverMotto();
    const t = state.travelers;
    const tTotal = (Number(t?.adults) || 1) + (Number(t?.students) || 0) + (Number(t?.children) || 0);
    const travelersText = tTotal > 1 ? ` · ${tTotal}位同行` : '';
    const heroPhotoHtml = buildCoverHeroPhotoHtml(theme);

    if (theme === 'vintage') {
      return `
        <div class="journal-page-inner flex flex-col justify-between items-center text-center py-8 px-6 relative">
          <span class="washi-tape washi-tape-ochre absolute top-3 left-10 w-24 h-5 -rotate-6"></span>
          <span class="washi-tape washi-tape-sage absolute bottom-4 right-10 w-24 h-5 rotate-6"></span>
          <div class="text-[11px] font-mono tracking-[0.3em] uppercase" style="color: var(--j-secondary);">TRAVEL ARCHIVE · ${totalDays} DAYS${travelersText}</div>
          <div class="vintage-scrap-card px-7 py-7 max-w-md w-full space-y-3">
            ${heroPhotoHtml}
            ${dest ? `<div class="text-xs tracking-[0.2em] uppercase" style="color: var(--j-muted);">⌖ ${app().escapeHtml(dest)}</div>` : ''}
            <h2 class="font-serif text-3xl sm:text-4xl font-bold tracking-wide leading-snug" style="color: var(--j-ink);">${app().escapeHtml(tripTitle)}</h2>
            ${dateRange ? `<div class="font-mono text-xs pt-1" style="color: var(--j-secondary);">${app().escapeHtml(dateRange)}</div>` : ''}
            <div class="pt-3 border-t border-dashed" style="border-color: var(--j-divider);">
              <p class="journal-hand-accent text-xl italic" style="color: var(--j-primary);">“ ${app().escapeHtml(motto)} ”</p>
            </div>
          </div>
          <div class="text-[10px] font-mono tracking-widest uppercase" style="color: var(--j-muted);">旅途拾光 · PERSONAL TRAVELOGUE</div>
        </div>
      `;
    }

    if (theme === 'magazine') {
      return `
        <div class="journal-page-inner flex flex-col justify-between py-8 px-6">
          <div class="flex items-center justify-between text-[10px] tracking-[0.28em] uppercase border-b pb-3" style="border-color: var(--j-primary); color: var(--j-muted);">
            <span>VOYAGE EDITORIAL</span>
            <span>${totalDays} DAYS${travelersText}</span>
          </div>
          <div class="my-auto space-y-4 py-5">
            ${heroPhotoHtml}
            ${dest ? `<div class="text-xs tracking-[0.25em] uppercase font-medium" style="color: var(--j-secondary);">${app().escapeHtml(dest)}</div>` : ''}
            <h2 class="font-serif text-4xl sm:text-5xl font-bold tracking-tight leading-tight" style="color: var(--j-ink);">${app().escapeHtml(tripTitle)}</h2>
            <p class="font-display italic text-2xl sm:text-3xl pt-1" style="color: var(--j-primary);">${app().escapeHtml(motto)}</p>
          </div>
          <div class="flex items-center justify-between text-xs border-t pt-3" style="border-color: var(--j-surface-border); color: var(--j-muted);">
            <span class="font-mono">${app().escapeHtml(dateRange || 'TRAVEL JOURNAL')}</span>
            <span class="tracking-widest uppercase text-[10px]">COVER PAGE</span>
          </div>
        </div>
      `;
    }

    // Default: japanese
    return `
      <span class="washi-tape washi-tape-sage absolute -top-2 -left-6 w-28 h-6 -rotate-[28deg] pointer-events-none"></span>
      <span class="washi-tape washi-tape-rose absolute -top-2 -right-6 w-28 h-6 rotate-[28deg] pointer-events-none"></span>
      <div class="journal-page-inner flex flex-col justify-between items-center text-center py-8 px-6">
        <div class="text-xs tracking-[0.25em] uppercase" style="color: var(--j-secondary);">Travel Journal · ${totalDays} Days${travelersText}</div>
        <div class="my-auto max-w-md w-full rounded-3xl border-2 border-dashed p-6 sm:p-7 space-y-3" style="border-color: var(--j-divider); background-color: var(--j-surface);">
          ${heroPhotoHtml}
          ${dest ? `<div class="inline-flex items-center gap-1 px-3 py-1 rounded-full text-xs" style="background-color: var(--j-soft); color: var(--j-soft-text);">📍 ${app().escapeHtml(dest)}</div>` : ''}
          <h2 class="text-3xl sm:text-4xl font-bold tracking-wide leading-snug" style="color: var(--j-ink);">${app().escapeHtml(tripTitle)}</h2>
          ${dateRange ? `<div class="text-xs font-mono" style="color: var(--j-muted);">${app().escapeHtml(dateRange)}</div>` : ''}
          <div class="pt-3 border-t border-dashed" style="border-color: var(--j-divider);">
            <p class="journal-hand-accent text-2xl" style="color: var(--j-primary);">${app().escapeHtml(motto)}</p>
          </div>
        </div>
        <div class="text-[11px]" style="color: var(--j-muted);">旅途拾光 · 專屬旅行手帳</div>
      </div>
    `;
  }

  function calcOverviewNights(startIso, endIso) {
    if (!startIso || !endIso) return 0;
    const s = new Date(`${String(startIso).slice(0, 10)}T00:00:00`);
    const e = new Date(`${String(endIso).slice(0, 10)}T00:00:00`);
    if (Number.isNaN(s.getTime()) || Number.isNaN(e.getTime())) return 0;
    return Math.max(0, Math.round((e - s) / 86400000));
  }

  function renderJournalOverviewPage(pageEntry, theme) {
    const state = app().getState();
    const esc = app().escapeHtml;
    const tripTitle = state.title || state.trip?.title || '我的旅行手帳';
    const dest = [state.destinationCity, state.country].filter(Boolean).join(' · ');
    const dateRange = [state.startDate, state.endDate].filter(Boolean).join(' — ');
    const totalDays = app().getTripDays();
    const pageNumPadded = String(pageEntry.globalPage).padStart(2, '0');
    const totalPagesPadded = String(pageEntry.totalBookPages).padStart(2, '0');

    const vouchers = Array.isArray(state.vouchers) ? state.vouchers : [];
    const transitVouchers = vouchers.filter((v) => v && (v.type === 'flight' || v.type === 'train'));
    const hotelVouchers = vouchers.filter((v) => v && v.type === 'hotel');
    const otherVouchers = vouchers.filter(
      (v) => v && (v.type === 'pass' || v.type === 'ticket' || v.type === 'car_rental')
    );

    const cardRadius = theme === 'vintage' ? 'rounded-sm' : theme === 'magazine' ? 'rounded-none' : 'rounded-2xl';
    const sectionBorder = theme === 'vintage' ? 'border border-dashed' : 'border';

    const buildTransitSection = () => {
      if (transitVouchers.length === 0) return '';
      const rows = transitVouchers
        .map((v) => {
          const isFlight = v.type === 'flight';
          const icon = isFlight ? '✈️' : '🚄';
          const isRT = (v.tripMode === 'roundtrip' || v.tripType === 'roundtrip') && v.returnLeg && (v.returnLeg.date || v.returnLeg.codeNumber || v.returnLeg.startTime);
          const timeRange = [v.startTime, v.endTime].filter(Boolean).join(' – ') || '--';
          const ret = v.returnLeg || {};
          const retTimeRange = [ret.startTime, ret.endTime].filter(Boolean).join(' – ') || '--';
          const retOrigin = ret.origin || v.destination || '';
          const retDest = ret.destination || v.origin || '';
          return `
            <div class="${cardRadius} ${sectionBorder} p-2.5 space-y-1.5" style="background-color: var(--j-surface); border-color: var(--j-surface-border);">
              <div class="flex flex-wrap items-center justify-between gap-1.5">
                <div class="flex items-center gap-1.5 min-w-0">
                  <span class="text-xs">${icon}</span>
                  <span class="text-xs font-bold" style="color: var(--j-ink);">${esc(v.origin || '出發地')} ➔ ${esc(v.destination || '目的地')}</span>
                  ${v.codeNumber ? `<span class="font-mono text-[10px] font-semibold px-1.5 py-0.5 rounded-md" style="background-color: var(--j-soft); color: var(--j-soft-text);">${esc(v.codeNumber)}</span>` : ''}
                </div>
                ${v.bookingRef ? `<span class="font-mono text-[10px] font-semibold" style="color: var(--j-primary);">PNR ${esc(v.bookingRef)}</span>` : ''}
              </div>
              <div class="flex flex-wrap items-center gap-x-3 gap-y-0.5 text-[11px]" style="color: var(--j-muted);">
                <span class="font-mono">${isRT ? '🛫 去程 ' : ''}${esc(v.date || '--')} ${esc(timeRange)}</span>
                ${v.terminal ? `<span>📍 ${esc(v.terminal)}</span>` : ''}
                ${v.seat ? `<span class="font-mono">座位 ${esc(v.seat)}</span>` : ''}
              </div>
              ${
                isRT
                  ? `<div class="flex flex-wrap items-center gap-x-3 gap-y-0.5 text-[11px] pt-1 border-t border-dashed" style="border-color: var(--j-divider); color: var(--j-muted);">
                      <span class="font-mono">↩️ 回程 ${ret.codeNumber ? `${esc(ret.codeNumber)} · ` : ''}${esc(ret.date || '--')} ${esc(retTimeRange)}</span>
                      ${retOrigin || retDest ? `<span>${esc(retOrigin)} ➔ ${esc(retDest)}</span>` : ''}
                      ${ret.terminal ? `<span>📍 ${esc(ret.terminal)}</span>` : ''}
                      ${ret.seat ? `<span class="font-mono">座位 ${esc(ret.seat)}</span>` : ''}
                    </div>`
                  : ''
              }
            </div>
          `;
        })
        .join('');
      return `
        <section class="space-y-1.5">
          <div class="flex items-center justify-between text-[11px] font-bold tracking-wider uppercase pb-1 border-b" style="color: var(--j-primary); border-color: var(--j-divider);">
            <span>✈️ 交通班次與訂位代號</span>
            <span class="font-mono text-[10px]" style="color: var(--j-muted);">${transitVouchers.length} 筆</span>
          </div>
          <div class="space-y-1.5">${rows}</div>
        </section>
      `;
    };

    const buildHotelSection = () => {
      if (hotelVouchers.length === 0) return '';
      const rows = hotelVouchers
        .map((v) => {
          const nights = calcOverviewNights(v.date, v.endDate);
          const badge = [nights > 0 ? `共 ${nights} 晚` : '', v.includesBreakfast ? '🍳 含早' : ''].filter(Boolean).join(' · ');
          return `
            <div class="${cardRadius} ${sectionBorder} p-2.5 space-y-1" style="background-color: var(--j-surface); border-color: var(--j-surface-border);">
              <div class="flex flex-wrap items-center justify-between gap-1.5">
                <div class="flex items-center gap-1.5 min-w-0">
                  <span class="text-xs">🏨</span>
                  <span class="text-xs font-bold" style="color: var(--j-ink);">${esc(v.hotelName || '未命名酒店')}</span>
                  ${badge ? `<span class="text-[10px] px-1.5 py-0.5 rounded-md font-medium" style="background-color: var(--j-soft); color: var(--j-soft-text);">${esc(badge)}</span>` : ''}
                </div>
                ${v.bookingRef ? `<span class="font-mono text-[10px] font-semibold" style="color: var(--j-primary);">#${esc(v.bookingRef)}</span>` : ''}
              </div>
              <div class="flex flex-wrap items-center gap-x-3 gap-y-0.5 text-[11px] font-mono" style="color: var(--j-muted);">
                <span>入住 ${esc(v.date || '--')}${v.startTime ? ` ${esc(v.startTime)}` : ''}</span>
                <span>退房 ${esc(v.endDate || '--')}${v.endTime ? ` ${esc(v.endTime)}` : ''}</span>
                ${v.roomType ? `<span class="font-sans">🛏️ ${esc(v.roomType)}</span>` : ''}
              </div>
              ${v.address ? `<div class="text-[10px] leading-snug" style="color: var(--j-muted);">📍 ${esc(v.address)}</div>` : ''}
            </div>
          `;
        })
        .join('');
      return `
        <section class="space-y-1.5">
          <div class="flex items-center justify-between text-[11px] font-bold tracking-wider uppercase pb-1 border-b" style="color: var(--j-primary); border-color: var(--j-divider);">
            <span>🏨 住宿速查清單</span>
            <span class="font-mono text-[10px]" style="color: var(--j-muted);">${hotelVouchers.length} 間</span>
          </div>
          <div class="space-y-1.5">${rows}</div>
        </section>
      `;
    };

    const buildOtherSection = () => {
      if (otherVouchers.length === 0) return '';
      const rows = otherVouchers
        .map((v) => {
          const isPass = v.type === 'pass';
          const isCar = v.type === 'car_rental';
          const icon = isPass ? '🎫' : isCar ? '🚗' : '🎟️';
          const title = isPass
            ? v.passTitle || v.ticketTitle || '旅遊周遊券'
            : isCar
              ? v.rentalCompany || v.hotelName || v.ticketTitle || '租車憑證'
              : v.ticketTitle || '門票／體驗憑證';
          const metaParts = [];
          if (v.date) metaParts.push(v.date + (v.startTime ? ` ${v.startTime}` : ''));
          if (isPass && v.passHours) metaParts.push(`${Number(v.passHours)} 小時制`);
          if (isCar && v.endDate) metaParts.push(`至 ${v.endDate}${v.endTime ? ` ${v.endTime}` : ''}`);
          if (v.venue || v.address) metaParts.push(`📍 ${v.venue || v.address}`);
          return `
            <div class="${cardRadius} ${sectionBorder} px-2.5 py-2 flex flex-wrap items-center justify-between gap-1.5" style="background-color: var(--j-surface); border-color: var(--j-surface-border);">
              <div class="min-w-0 space-y-0.5">
                <div class="text-xs font-bold" style="color: var(--j-ink);">${icon} ${esc(title)}</div>
                ${metaParts.length > 0 ? `<div class="text-[10px]" style="color: var(--j-muted);">${esc(metaParts.join(' · '))}</div>` : ''}
              </div>
              ${v.bookingRef ? `<span class="font-mono text-[10px] font-semibold shrink-0" style="color: var(--j-primary);">#${esc(v.bookingRef)}</span>` : ''}
            </div>
          `;
        })
        .join('');
      return `
        <section class="space-y-1.5">
          <div class="flex items-center justify-between text-[11px] font-bold tracking-wider uppercase pb-1 border-b" style="color: var(--j-primary); border-color: var(--j-divider);">
            <span>🎫 周遊券、門票與租車</span>
            <span class="font-mono text-[10px]" style="color: var(--j-muted);">${otherVouchers.length} 筆</span>
          </div>
          <div class="space-y-1.5">${rows}</div>
        </section>
      `;
    };

    const hasAnyVouchers = transitVouchers.length + hotelVouchers.length + otherVouchers.length > 0;
    const bodyHtml = hasAnyVouchers
      ? `<div class="space-y-3.5">${buildTransitSection()}${buildHotelSection()}${buildOtherSection()}</div>`
      : `
        <div class="my-auto py-12 px-6 text-center ${cardRadius} border border-dashed space-y-2" style="border-color: var(--j-divider); background-color: var(--j-surface);">
          <div class="text-2xl">🗂️</div>
          <div class="text-sm font-semibold" style="color: var(--j-ink);">尚未登記交通或住宿憑證</div>
          <p class="text-xs leading-relaxed" style="color: var(--j-muted);">於「旅行管家 → 憑證夾」新增航班、高鐵、酒店或周遊券後，此頁將自動彙整為行前速查總覽。</p>
        </div>
      `;

    return `
      <div class="journal-page-inner flex flex-col justify-between py-6 px-6 gap-4">
        <header class="pb-3 border-b" style="border-color: var(--j-divider);">
          <div class="flex items-center justify-between gap-2 text-[10px] font-mono tracking-[0.2em] uppercase" style="color: var(--j-secondary);">
            <span>PRE-TRIP QUICK REFERENCE</span>
            <span>${totalDays} DAYS${dest ? ` · ${esc(dest)}` : ''}</span>
          </div>
          <div class="flex flex-wrap items-baseline justify-between gap-2 mt-1">
            <h2 class="font-serif text-xl sm:text-2xl font-bold" style="color: var(--j-ink);">行前總覽：交通與住宿速查</h2>
            ${dateRange ? `<span class="font-mono text-[11px]" style="color: var(--j-muted);">${esc(dateRange)}</span>` : ''}
          </div>
        </header>
        <div class="flex-1 flex flex-col">${bodyHtml}</div>
        <footer class="pt-2.5 border-t flex items-center justify-between text-[10px] font-mono" style="border-color: var(--j-divider); color: var(--j-muted);">
          <span class="truncate">${esc(tripTitle)}</span>
          <span class="shrink-0">P.${pageNumPadded} / ${totalPagesPadded}</span>
        </footer>
      </div>
    `;
  }

  function renderJournalExpenseSummaryPage(pageEntry, theme) {
    const state = app().getState();
    const esc = app().escapeHtml;
    const tripTitle = state.title || state.trip?.title || '我的旅行手帳';
    const dateRange = [state.startDate, state.endDate].filter(Boolean).join(' — ');
    const pageNumPadded = String(pageEntry.globalPage).padStart(2, '0');
    const totalPagesPadded = String(pageEntry.totalBookPages).padStart(2, '0');

    const expenses = Array.isArray(state.expenses) ? state.expenses : [];
    const homeCurrency = typeof app().getHomeCurrency === 'function' ? app().getHomeCurrency() : 'MOP';
    const fmtMoney = (amt) =>
      typeof app().formatCurrency === 'function'
        ? app().formatCurrency(amt, homeCurrency)
        : `${homeCurrency} ${Math.round(Number(amt) || 0).toLocaleString('en-US')}`;
    const toHome = (item) =>
      typeof app().getExpenseInHomeCurrency === 'function'
        ? Number(app().getExpenseInHomeCurrency(item)) || 0
        : Number(item?.amount) || 0;
    const getPhase = (item) => {
      if (typeof window.TravelExpenses?.resolveExpensePhase === 'function') {
        return window.TravelExpenses.resolveExpensePhase(item, state);
      }
      if (item?.phase === 'pre_trip' || item?.phase === 'on_trip') return item.phase;
      if (item?.date && state.startDate && String(item.date).slice(0, 10) < String(state.startDate).slice(0, 10)) {
        return 'pre_trip';
      }
      return 'on_trip';
    };

    let totalHome = 0;
    let preTripHome = 0;
    let onTripHome = 0;
    const catMap = new Map();

    for (const item of expenses) {
      const val = toHome(item);
      if (!(val > 0)) continue;
      totalHome += val;
      if (getPhase(item) === 'pre_trip') preTripHome += val;
      else onTripHome += val;
      const cat = String(item.category || '其他').trim() || '其他';
      catMap.set(cat, (catMap.get(cat) || 0) + val);
    }

    const categories = Array.from(catMap.entries())
      .map(([name, amount]) => ({
        name,
        amount,
        pct: totalHome > 0 ? Math.round((amount / totalHome) * 100) : 0,
      }))
      .sort((a, b) => b.amount - a.amount)
      .slice(0, 7);

    const budgetTotal = Number(state.budgetTotal || state.budget || 0);
    const budgetPct = budgetTotal > 0 ? Math.round((totalHome / budgetTotal) * 100) : 0;

    const settlement =
      typeof window.TravelExpenses?.computeTripSettlement === 'function'
        ? window.TravelExpenses.computeTripSettlement(state)
        : null;
    const isMulti = settlement && Array.isArray(settlement.members) && settlement.members.length > 1;

    const cardRadius = theme === 'vintage' ? 'rounded-sm' : theme === 'magazine' ? 'rounded-none' : 'rounded-2xl';
    const sectionBorder = theme === 'vintage' ? 'border border-dashed' : 'border';

    const bodyHtml =
      expenses.length === 0 || totalHome <= 0
        ? `
          <div class="my-auto py-12 px-6 text-center ${cardRadius} border border-dashed space-y-2" style="border-color: var(--j-divider); background-color: var(--j-surface);">
            <div class="text-2xl">📒</div>
            <div class="text-sm font-semibold" style="color: var(--j-ink);">尚未記錄本趟旅費支出</div>
            <p class="text-xs leading-relaxed" style="color: var(--j-muted);">於「旅行管家 → 旅費記帳本」新增花費後，此封底頁將自動生成總花費、分類佔比與同行結算摘要。</p>
          </div>
        `
        : `
          <div class="space-y-4">
            <!-- Hero KPI Row -->
            <div class="${cardRadius} ${sectionBorder} p-4 space-y-3" style="background-color: var(--j-surface); border-color: var(--j-surface-border);">
              <div class="flex flex-wrap items-end justify-between gap-2">
                <div>
                  <div class="text-[10px] tracking-wider uppercase" style="color: var(--j-muted);">旅程總支出（${esc(homeCurrency)} · 共 ${expenses.length} 筆）</div>
                  <div class="font-mono text-2xl sm:text-3xl font-bold mt-0.5" style="color: var(--j-primary);">${esc(fmtMoney(totalHome))}</div>
                </div>
                ${
                  budgetTotal > 0
                    ? `<div class="text-right text-[11px]" style="color: var(--j-muted);">
                        <div>總預算 ${esc(fmtMoney(budgetTotal))}</div>
                        <div class="font-mono font-semibold" style="color: ${budgetPct > 100 ? '#B85D5D' : 'var(--j-secondary)'};">已用 ${budgetPct}%</div>
                      </div>`
                    : ''
                }
              </div>
              <div class="grid grid-cols-2 gap-2 pt-2.5 border-t border-dashed text-xs" style="border-color: var(--j-divider);">
                <div>
                  <div class="text-[10px]" style="color: var(--j-muted);">🗓️ 行前預付</div>
                  <div class="font-mono font-semibold mt-0.5" style="color: var(--j-ink);">${esc(fmtMoney(preTripHome))}</div>
                </div>
                <div class="border-l pl-3" style="border-color: var(--j-divider);">
                  <div class="text-[10px]" style="color: var(--j-muted);">📍 當地消費</div>
                  <div class="font-mono font-semibold mt-0.5" style="color: var(--j-ink);">${esc(fmtMoney(onTripHome))}</div>
                </div>
              </div>
            </div>

            <!-- Category Breakdown -->
            <section class="space-y-2">
              <div class="flex items-center justify-between text-[11px] font-bold tracking-wider uppercase pb-1 border-b" style="color: var(--j-primary); border-color: var(--j-divider);">
                <span>📊 分類支出佔比</span>
                <span class="font-mono text-[10px]" style="color: var(--j-muted);">折合 ${esc(homeCurrency)}</span>
              </div>
              <div class="space-y-2">
                ${categories
                  .map(
                    (c) => `
                    <div class="space-y-0.5">
                      <div class="flex items-center justify-between text-xs">
                        <span class="font-medium" style="color: var(--j-ink);">${esc(c.name)}</span>
                        <span class="font-mono text-[11px]" style="color: var(--j-muted);">${esc(fmtMoney(c.amount))}（${c.pct}%）</span>
                      </div>
                      <div class="w-full h-1.5 rounded-full overflow-hidden" style="background-color: var(--j-soft);">
                        <div class="h-full rounded-full" style="width: ${Math.max(4, Math.min(100, c.pct))}%; background-color: var(--j-primary);"></div>
                      </div>
                    </div>
                  `
                  )
                  .join('')}
              </div>
            </section>

            <!-- Multi-Traveler Settlement Summary -->
            ${
              isMulti
                ? `
                  <section class="space-y-2">
                    <div class="flex items-center justify-between text-[11px] font-bold tracking-wider uppercase pb-1 border-b" style="color: var(--j-primary); border-color: var(--j-divider);">
                      <span>🤝 同行結算摘要</span>
                      <span class="font-mono text-[10px]" style="color: var(--j-muted);">共用 ${esc(fmtMoney(settlement.sharedTotalHome))}</span>
                    </div>
                    <div class="${cardRadius} ${sectionBorder} p-3 space-y-2" style="background-color: var(--j-surface); border-color: var(--j-surface-border);">
                      <div class="grid grid-cols-2 gap-1.5 text-[11px]">
                        ${settlement.balances
                          .map((b) => {
                            const netLabel =
                              b.netHome > 0
                                ? `應收 ${fmtMoney(b.netHome)}`
                                : b.netHome < 0
                                  ? `應付 ${fmtMoney(Math.abs(b.netHome))}`
                                  : '已平衡';
                            return `
                              <div class="flex items-center justify-between gap-1 px-2 py-1 rounded-lg" style="background-color: var(--j-soft);">
                                <span class="font-medium truncate" style="color: var(--j-ink);">${esc(b.name)}</span>
                                <span class="font-mono text-[10px] shrink-0" style="color: var(--j-soft-text);">${esc(netLabel)}</span>
                              </div>
                            `;
                          })
                          .join('')}
                      </div>
                      <div class="pt-1.5 border-t border-dashed space-y-1 text-[11px]" style="border-color: var(--j-divider);">
                        ${
                          settlement.transfers.length > 0
                            ? settlement.transfers
                                .map(
                                  (tr) => `
                                  <div class="flex items-center justify-between">
                                    <span style="color: var(--j-ink);">${esc(tr.from)} ➔ ${esc(tr.to)}</span>
                                    <span class="font-mono font-semibold" style="color: var(--j-primary);">${esc(fmtMoney(tr.amount))}</span>
                                  </div>
                                `
                                )
                                .join('')
                            : `<div class="text-center" style="color: var(--j-muted);">✨ 全員已結清，無需轉帳</div>`
                        }
                      </div>
                    </div>
                  </section>
                `
                : ''
            }
          </div>
        `;

    return `
      <div class="journal-page-inner flex flex-col justify-between py-6 px-6 gap-4">
        <header class="pb-3 border-b" style="border-color: var(--j-divider);">
          <div class="flex items-center justify-between gap-2 text-[10px] font-mono tracking-[0.2em] uppercase" style="color: var(--j-secondary);">
            <span>TRIP EXPENSE SUMMARY</span>
            <span>BACK COVER</span>
          </div>
          <div class="flex flex-wrap items-baseline justify-between gap-2 mt-1">
            <h2 class="font-serif text-xl sm:text-2xl font-bold" style="color: var(--j-ink);">旅費總覽與結算封底</h2>
            ${dateRange ? `<span class="font-mono text-[11px]" style="color: var(--j-muted);">${esc(dateRange)}</span>` : ''}
          </div>
        </header>
        <div class="flex-1 flex flex-col">${bodyHtml}</div>
        <footer class="pt-2.5 border-t flex items-center justify-between text-[10px] font-mono" style="border-color: var(--j-divider); color: var(--j-muted);">
          <span class="truncate">${esc(tripTitle)}</span>
          <span class="shrink-0">P.${pageNumPadded} / ${totalPagesPadded}</span>
        </footer>
      </div>
    `;
  }

  function buildJournalPageInnerHtml(pageEntry, theme) {
    if (pageEntry?.isCover) return renderJournalCoverPage(theme);
    if (pageEntry?.isOverview) return renderJournalOverviewPage(pageEntry, theme);
    if (pageEntry?.isExpenses) return renderJournalExpenseSummaryPage(pageEntry, theme);
    const state = app().getState();
    const dayNum = pageEntry.dayNum;
    const dayData = ensureDayJournalData(dayNum);
    const dateLabel = app().getDateForDay(dayNum);
    const tripTitle = state.title || state.trip?.title || '我的旅行手帳';

    const isGuideMode = getJournalMode() === 'guide';
    const polaroidHtml = !isGuideMode && pageEntry.showPolaroids ? buildPolaroidGalleryHtml(dayData.photos, theme) : '';
    const dayBaseText = String(dayNum);
    const dayNumPadded = pageEntry.subPageIndex > 0 ? `${dayBaseText}（續）` : dayBaseText;
    const pageNumPadded = String(pageEntry.globalPage).padStart(2, '0');
    const totalPagesPadded = String(pageEntry.totalBookPages).padStart(2, '0');
    const resolvedWeather = pageEntry.showMeta ? getEffectiveJournalWeather(dayNum, dayData) : '';
    const weatherMeta = WEATHER_OPTIONS[resolvedWeather] || null;
    const moodMeta = !isGuideMode && pageEntry.showMeta ? MOOD_OPTIONS[dayData.mood] || null : null;
    const summaryText = pageEntry.showMeta ? (dayData.summary || '').trim() : '';

    const payload = {
      dayNum,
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

  function buildGeneralLegEstimateText(spot, nextSpot) {
    if (!spot || !nextSpot || nextSpot.isPlanB) return '';
    if (app()?.shouldSkipIntracityLeg?.(spot, nextSpot)) return '';
    const hasCoords =
      typeof spot.lat === 'number' &&
      typeof spot.lon === 'number' &&
      Number.isFinite(spot.lat) &&
      Number.isFinite(spot.lon) &&
      typeof nextSpot.lat === 'number' &&
      typeof nextSpot.lon === 'number' &&
      Number.isFinite(nextSpot.lat) &&
      Number.isFinite(nextSpot.lon);
    if (!hasCoords) return '';
    const km = window.TravelGeo?.haversineMeters
      ? window.TravelGeo.haversineMeters(spot.lat, spot.lon, nextSpot.lat, nextSpot.lon) / 1000
      : 0;
    if (!(km > 0)) return '';
    const mode = app()?.resolveLegTransportMode?.(spot, km) || (km <= 1.2 ? 'walk' : 'transit');
    const icon = mode === 'walk' ? '🚶' : mode === 'drive' ? '🚗' : '🚇';
    const isMainland = Boolean(window.TravelGeo?.isInChinaMainland?.(spot.lat, spot.lon));
    const text =
      typeof app()?.formatLegDistanceText === 'function'
        ? app().formatLegDistanceText(km, mode, isMainland)
        : `${mode === 'walk' ? '步行' : mode === 'drive' ? '駕車' : '大眾運輸'}約 ${Math.max(2, Math.round((km / (mode === 'walk' ? 4.5 : 22)) * 60))} 分鐘（${km.toFixed(1)} 公里）`;
    return `${icon} 下一站：${text}`;
  }

  function buildJournalSpotExtraHtml(spot, theme = 'japanese', nextSpot = null) {
    const isGuideMode = getJournalMode() === 'guide';
    const statusMeta = spot.bookingStatus && app()?.BOOKING_STATUS_META?.[spot.bookingStatus];
    const pillRadius = theme === 'magazine' ? 'rounded-none' : theme === 'vintage' ? 'rounded-xs' : 'rounded-full';
    const boxRadius = theme === 'magazine' ? 'rounded-none' : theme === 'vintage' ? 'rounded-xs' : 'rounded-lg';
    const pills = [];
    if (isGuideMode) {
      if (statusMeta) {
        pills.push(
          `<span class="inline-flex items-center px-2 py-0.5 ${pillRadius} text-[10px] font-medium" style="background-color: var(--j-soft); color: var(--j-soft-text);">${statusMeta.label}</span>`
        );
      }
      const cutoffText = spot.cutoffAlert || spot.closingNote;
      if (cutoffText) {
        pills.push(
          `<span class="inline-flex items-center px-2 py-0.5 ${pillRadius} text-[10px] font-medium border" style="border-color: var(--j-secondary); color: var(--j-secondary);">⏰ ${app().escapeHtml(cutoffText)}</span>`
        );
      }
      if (spot.isPlanB) {
        pills.push(
          `<span class="inline-flex items-center px-2 py-0.5 ${pillRadius} text-[10px] font-medium border border-dashed" style="border-color: var(--j-divider); color: var(--j-muted);">🔄 備案 Plan B</span>`
        );
      }
      if (spot.alertNote) {
        pills.push(
          `<span class="inline-flex items-center px-2 py-0.5 ${pillRadius} text-[10px] font-medium" style="background-color: var(--j-soft); color: var(--j-secondary);">※ ${app().escapeHtml(spot.alertNote)}</span>`
        );
      }
      if (spot.parkingInfo) {
        pills.push(
          `<span class="inline-flex items-center px-2 py-0.5 ${pillRadius} text-[10px]" style="background-color: var(--j-soft); color: var(--j-soft-text);">🅿️ ${app().escapeHtml(spot.parkingInfo)}</span>`
        );
      }
    }

    const pillsHtml =
      pills.length > 0 ? `<div class="mt-1.5 flex flex-wrap items-center gap-1">${pills.join('')}</div>` : '';

    let transitHtml = '';
    if (shouldShowTransitInJournal()) {
      if (app()?.hasTransitLeg?.(spot)) {
        transitHtml = `<div class="mt-1.5 text-[11px] leading-snug px-2.5 py-1 ${boxRadius} border" style="border-color: var(--j-divider); background-color: var(--j-soft); color: var(--j-soft-text);">${app().escapeHtml(
          app().formatTransitLegSummary(spot.transitLeg, { compact: true, includeMinutes: true })
        )}</div>`;
      } else {
        const generalEst = buildGeneralLegEstimateText(spot, nextSpot);
        if (generalEst) {
          transitHtml = `<div class="mt-1.5 text-[10px] leading-snug px-2 py-0.5 ${boxRadius} border border-dashed" style="border-color: var(--j-divider); color: var(--j-muted);">${app().escapeHtml(
            generalEst
          )}</div>`;
        }
      }
    }

    const planBHtml =
      isGuideMode && spot.planB
        ? `<div class="mt-1.5 text-[11px] leading-snug px-2.5 py-1 ${boxRadius} border border-dashed" style="border-color: var(--j-divider); color: var(--j-muted);"><strong style="color: var(--j-ink);">🔄 Plan B：</strong>${app().escapeHtml(spot.planB)}</div>`
        : '';
    const refImgHtml =
      spot.includeRefInJournal && spot.refImageRef
        ? `<div class="mt-2 w-28 h-20 ${boxRadius} overflow-hidden border bg-cream-100 animate-pulse" style="border-color: var(--j-divider);">
            <img data-idb-ref="${app().escapeHtml(spot.refImageRef)}" data-fallback-src="${app().escapeHtml(spot.refImageFallback || '')}" alt="景點參考圖" class="w-full h-full object-cover opacity-0 transition-opacity duration-200" />
          </div>`
        : '';
    return pillsHtml + transitHtml + planBHtml + refImgHtml;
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
                (spot, idx) => `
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
                  ${buildJournalSpotExtraHtml(spot, 'japanese', spots[idx + 1] || null)}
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
            ${buildWeekdayHighlightStripHtml(payload.dayNum, 'japanese')}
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
                (spot, idx) => `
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
                  ${buildJournalSpotExtraHtml(spot, 'vintage', spots[idx + 1] || null)}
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
          ${buildWeekdayHighlightStripHtml(payload.dayNum, 'vintage')}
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
                    ${buildJournalSpotExtraHtml(spot, 'magazine', spots[idx + 1] || null)}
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
              ${buildWeekdayHighlightStripHtml(payload.dayNum, 'magazine')}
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
                    <button type="button" data-sticker-action="rotate" data-sticker-id="${st.id}" title="旋轉" class="min-w-[32px] min-h-[32px] sm:min-w-[26px] sm:min-h-[26px] inline-flex items-center justify-center text-xs sm:text-[11px] hover:text-forest-ochre">↻</button>
                    <button type="button" data-sticker-action="smaller" data-sticker-id="${st.id}" title="縮小" class="min-w-[32px] min-h-[32px] sm:min-w-[26px] sm:min-h-[26px] inline-flex items-center justify-center text-xs sm:text-[11px] hover:text-forest-sage">－</button>
                    <button type="button" data-sticker-action="larger" data-sticker-id="${st.id}" title="放大" class="min-w-[32px] min-h-[32px] sm:min-w-[26px] sm:min-h-[26px] inline-flex items-center justify-center text-xs sm:text-[11px] hover:text-forest-sage">＋</button>
                    <button type="button" data-sticker-action="delete" data-sticker-id="${st.id}" title="移除" class="min-w-[32px] min-h-[32px] sm:min-w-[26px] sm:min-h-[26px] inline-flex items-center justify-center text-xs sm:text-[11px] hover:text-forest-rose">✕</button>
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

    let renderedCanvas = null;
    try {
      await hydrateImagesInContainer(canvasEl);
      await waitForImagesLoaded(canvasEl);
      if (typeof app()?.ensureActiveJournalFontReady === 'function') {
        await app().ensureActiveJournalFontReady();
      }
      if (document.fonts && document.fonts.ready) {
        await document.fonts.ready;
      }

      // 依畫布尺寸動態限制匯出倍率（上限 ~12MP），避免手機 Safari 超出 16MP 記憶體限制導致空白或閃退
      const rect = canvasEl.getBoundingClientRect();
      const baseW = Math.max(1, Math.ceil(rect.width || canvasEl.scrollWidth || 800));
      const baseH = Math.max(1, Math.ceil(rect.height || canvasEl.scrollHeight || 1100));
      const isNarrowDevice = window.innerWidth <= 768;
      const preferredScale = isNarrowDevice ? 2 : 2.5;
      const maxScaleByPixels = Math.sqrt(12000000 / (baseW * baseH));
      const safeScale = Math.max(1, Math.min(preferredScale, maxScaleByPixels));

      renderedCanvas = await window.html2canvas(canvasEl, {
        scale: safeScale,
        useCORS: true,
        allowTaint: false,
        backgroundColor: null,
        logging: false,
      });

      const state = app().getState();
      const safeTitle = (state.title || state.trip?.title || '旅行手帳').replace(/[\\/:*?"<>|]/g, '').slice(0, 24);
      const isCoverExport = activeJournalDay === 0 && isJournalCoverEnabled();
      const isOverviewExport = activeJournalDay === JOURNAL_OVERVIEW_DAY && isJournalOverviewEnabled();
      const isExpensesExport = activeJournalDay === JOURNAL_EXPENSES_DAY && isJournalExpensesEnabled();
      const dayPadded = String(activeJournalDay).padStart(2, '0');
      const subSuffix = activeSubPageIndex > 0 ? `_p${activeSubPageIndex + 1}` : '';
      const filename = isCoverExport
        ? `${safeTitle}_Cover.png`
        : isOverviewExport
          ? `${safeTitle}_Overview.png`
          : isExpensesExport
            ? `${safeTitle}_Expenses.png`
            : `${safeTitle}_Day${dayPadded}${subSuffix}.png`;

      const blob = await new Promise((resolve) => {
        if (typeof renderedCanvas.toBlob === 'function') {
          renderedCanvas.toBlob((b) => resolve(b), 'image/png', 1.0);
        } else {
          resolve(null);
        }
      });

      const link = document.createElement('a');
      link.download = filename;
      let objectUrl = '';
      if (blob) {
        objectUrl = URL.createObjectURL(blob);
        link.href = objectUrl;
      } else {
        link.href = renderedCanvas.toDataURL('image/png', 1.0);
      }
      document.body.appendChild(link);
      link.click();
      link.remove();
      if (objectUrl) {
        setTimeout(() => URL.revokeObjectURL(objectUrl), 10000);
      }

      const toastLabel = isCoverExport
        ? '已下載手帳封面圖片！'
        : isOverviewExport
          ? '已下載行前總覽頁圖片！'
          : isExpensesExport
            ? '已下載旅費總覽封底圖片！'
            : `已下載 Day ${activeJournalDay} 手帳圖片！`;
      app().showToast(toastLabel, 'success');
    } catch (err) {
      console.error('匯出 PNG 失敗：', err);
      app().showToast('匯出圖片失敗，請稍後再試', 'error');
    } finally {
      if (renderedCanvas) {
        renderedCanvas.width = 0;
        renderedCanvas.height = 0;
        renderedCanvas = null;
      }
      if (btn) {
        btn.disabled = false;
        btn.innerHTML = originalHtml;
      }
    }
  }

  async function exportAllPagesAsPng() {
    const btn = document.getElementById('btn-export-all-png');
    const canvasEl = document.getElementById('journal-page-canvas');
    if (!canvasEl) return;

    if (typeof window.html2canvas !== 'function') {
      app().showToast('圖片匯出元件載入失敗，請確認網路連線後重新整理頁面', 'error');
      return;
    }

    const bookPages = buildJournalBookPages();
    if (!Array.isArray(bookPages) || bookPages.length === 0) return;

    const origDay = activeJournalDay;
    const origSub = activeSubPageIndex;
    const originalHtml = btn ? btn.innerHTML : '';
    const singleBtn = document.getElementById('btn-export-png');
    if (btn) btn.disabled = true;
    if (singleBtn) singleBtn.disabled = true;
    selectedStickerId = null;

    const state = app().getState();
    const safeTitle = (state.title || state.trip?.title || '旅行手帳').replace(/[\\/:*?"<>|]/g, '').slice(0, 24);
    let exportedCount = 0;

    try {
      if (typeof app()?.ensureActiveJournalFontReady === 'function') {
        await app().ensureActiveJournalFontReady();
      }
      if (document.fonts && document.fonts.ready) {
        await document.fonts.ready;
      }

      for (let i = 0; i < bookPages.length; i++) {
        const page = bookPages[i];
        if (btn) {
          btn.textContent = `匯出中 ${i + 1}/${bookPages.length}…`;
        }
        activeJournalDay = page.dayNum;
        activeSubPageIndex = page.subPageIndex;
        renderJournalPage(page);
        renderPlacedStickers();
        await hydrateImagesInContainer(canvasEl);
        await waitForImagesLoaded(canvasEl);
        await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)));

        const rect = canvasEl.getBoundingClientRect();
        const baseW = Math.max(1, Math.ceil(rect.width || canvasEl.scrollWidth || 800));
        const baseH = Math.max(1, Math.ceil(rect.height || canvasEl.scrollHeight || 1100));
        const isNarrowDevice = window.innerWidth <= 768;
        const preferredScale = isNarrowDevice ? 1.8 : 2;
        const maxScaleByPixels = Math.sqrt(12000000 / (baseW * baseH));
        const safeScale = Math.max(1, Math.min(preferredScale, maxScaleByPixels));

        let renderedCanvas = await window.html2canvas(canvasEl, {
          scale: safeScale,
          useCORS: true,
          allowTaint: false,
          backgroundColor: null,
          logging: false,
        });

        try {
          const pageTag = String(page.globalPage).padStart(2, '0');
          const labelTag = page.isCover
            ? 'Cover'
            : page.isOverview
              ? 'Overview'
              : page.isExpenses
                ? 'Expenses'
                : `Day${String(page.dayNum).padStart(2, '0')}${page.subPageIndex > 0 ? `_p${page.subPageIndex + 1}` : ''}`;
          const filename = `${safeTitle}_P${pageTag}_${labelTag}.png`;

          const blob = await new Promise((resolve) => {
            if (typeof renderedCanvas.toBlob === 'function') {
              renderedCanvas.toBlob((b) => resolve(b), 'image/png', 1.0);
            } else {
              resolve(null);
            }
          });

          const link = document.createElement('a');
          link.download = filename;
          let objectUrl = '';
          if (blob) {
            objectUrl = URL.createObjectURL(blob);
            link.href = objectUrl;
          } else {
            link.href = renderedCanvas.toDataURL('image/png', 1.0);
          }
          document.body.appendChild(link);
          link.click();
          link.remove();
          if (objectUrl) {
            setTimeout(() => URL.revokeObjectURL(objectUrl), 10000);
          }
          exportedCount += 1;
        } finally {
          renderedCanvas.width = 0;
          renderedCanvas.height = 0;
          renderedCanvas = null;
        }

        if (i < bookPages.length - 1) {
          await new Promise((r) => setTimeout(r, 320));
        }
      }

      app().showToast(`已批次下載全書共 ${exportedCount} 頁手帳圖片！`, 'success');
    } catch (err) {
      console.error('批次匯出 PNG 失敗：', err);
      app().showToast(`批次匯出中斷（已匯出 ${exportedCount} 頁），可改用「列印／PDF」存成全書`, 'error');
    } finally {
      activeJournalDay = origDay;
      activeSubPageIndex = origSub;
      render();
      if (btn) {
        btn.disabled = false;
        btn.innerHTML = originalHtml;
      }
      if (singleBtn) singleBtn.disabled = false;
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
    document.getElementById('journal-show-cover-toggle')?.addEventListener('change', (e) => {
      const state = app().getState();
      if (!state.journal) state.journal = { days: {} };
      state.journal.showCover = Boolean(e.target.checked);
      if (!state.journal.showCover && activeJournalDay === 0) {
        activeJournalDay = 1;
        activeSubPageIndex = 0;
      } else if (state.journal.showCover) {
        activeJournalDay = 0;
        activeSubPageIndex = 0;
      }
      app().saveState();
      render();
    });

    document.getElementById('journal-cover-motto-input')?.addEventListener('input', (e) => {
      const state = app().getState();
      if (!state.journal) state.journal = { days: {} };
      state.journal.coverMotto = e.target.value;
      app().saveState();
      if (isJournalCoverEnabled() && activeJournalDay === 0) {
        scheduleDebouncedJournalPageRender(180);
      }
    });

    // Pre-Trip Overview Page Toggle
    document.getElementById('journal-show-overview-toggle')?.addEventListener('change', (e) => {
      const state = app().getState();
      if (!state.journal) state.journal = { days: {} };
      state.journal.showOverview = Boolean(e.target.checked);
      if (!state.journal.showOverview && activeJournalDay === JOURNAL_OVERVIEW_DAY) {
        activeJournalDay = 1;
        activeSubPageIndex = 0;
      } else if (state.journal.showOverview) {
        activeJournalDay = JOURNAL_OVERVIEW_DAY;
        activeSubPageIndex = 0;
      }
      app().saveState();
      render();
    });

    // Expense Summary Back-Cover Page Toggle
    document.getElementById('journal-show-expenses-toggle')?.addEventListener('change', (e) => {
      const state = app().getState();
      if (!state.journal) state.journal = { days: {} };
      state.journal.showExpenseSummary = Boolean(e.target.checked);
      if (!state.journal.showExpenseSummary && activeJournalDay === JOURNAL_EXPENSES_DAY) {
        activeJournalDay = 1;
        activeSubPageIndex = 0;
      } else if (state.journal.showExpenseSummary) {
        activeJournalDay = JOURNAL_EXPENSES_DAY;
        activeSubPageIndex = 0;
      }
      app().saveState();
      render();
    });

    // Cover Hero Photo Upload (auto-compress <=1600px / <=300KB into IndexedDB + Cloud Sync)
    document.getElementById('journal-cover-photo-input')?.addEventListener('change', async (e) => {
      const file = (e.target.files || [])[0];
      e.target.value = '';
      if (!file || !file.type.startsWith('image/')) return;
      const trip = app().getState();
      if (!trip.journal) trip.journal = { days: {} };
      try {
        // Delete previous owned cover photo if any
        if (trip.journal.coverPhotoRef && !trip.journal.coverPhotoFromDay && window.TravelStorage) {
          await window.TravelStorage.deleteImage(trip.journal.coverPhotoRef);
        }
        const photoId = app().uid('cov');
        const blob = await window.TravelStorage.compressImageToBlob(file, {
          maxEdge: 1600,
          targetBytes: 300 * 1024,
        });
        const saved = await window.TravelStorage.saveImage(trip.id, photoId, blob, 'journal_cover');
        trip.journal.coverPhotoRef = saved.key;
        trip.journal.coverPhotoFallback = !saved.storedInIdb && saved.fallbackDataUrl ? saved.fallbackDataUrl : '';
        trip.journal.coverPhotoFromDay = false;
        trip.journal.showCover = true;
        activeJournalDay = 0;
        activeSubPageIndex = 0;
        app().saveState();
        render();
        app().refreshStorageWarning?.();
        app().showToast('已更新手帳封面主圖！', 'success');
      } catch (err) {
        console.error('上傳封面主圖失敗：', err);
        app().showToast('封面主圖處理失敗，請嘗試其他圖片', 'error');
      }
    });

    // Pick Cover Hero Photo from Existing Day Polaroids
    document.getElementById('btn-journal-pick-cover-from-photos')?.addEventListener('click', () => {
      const strip = document.getElementById('journal-cover-photo-picker-strip');
      if (!strip) return;
      const willOpen = strip.classList.contains('hidden');
      if (!willOpen) {
        strip.classList.add('hidden');
        return;
      }
      const photos = collectAllTripJournalPhotos();
      if (photos.length === 0) {
        app().showToast('尚未上傳任何每日拍立得照片', 'info');
        return;
      }
      strip.innerHTML = photos
        .slice(0, 12)
        .map((p, idx) => {
          const refAttr = p.imageRef ? `data-idb-ref="${app().escapeHtml(p.imageRef)}"` : '';
          const fbAttr = p.dataUrl ? `data-fallback-src="${app().escapeHtml(p.dataUrl)}"` : '';
          const srcAttr = !p.imageRef && p.dataUrl ? `src="${app().escapeHtml(p.dataUrl)}"` : '';
          return `
            <button
              type="button"
              data-pick-cover-idx="${idx}"
              title="Day ${p.dayNum}${p.caption ? ` · ${app().escapeHtml(p.caption)}` : ''}"
              class="relative aspect-square rounded-lg overflow-hidden border border-cream-300 hover:border-forest-sage bg-cream-200 transition-colors"
            >
              <img ${refAttr} ${fbAttr} ${srcAttr} alt="Day ${p.dayNum}" class="w-full h-full object-cover ${p.imageRef ? 'opacity-0' : ''} transition-opacity" />
              <span class="absolute bottom-0.5 right-0.5 px-1 rounded bg-black/55 text-white text-[9px] font-mono">D${p.dayNum}</span>
            </button>
          `;
        })
        .join('');
      strip.classList.remove('hidden');
      hydrateImagesInContainer(strip);
    });

    document.getElementById('journal-cover-photo-picker-strip')?.addEventListener('click', async (e) => {
      const btn = e.target.closest('[data-pick-cover-idx]');
      if (!btn) return;
      const idx = Number(btn.dataset.pickCoverIdx);
      const photos = collectAllTripJournalPhotos();
      const chosen = photos[idx];
      if (!chosen) return;
      const trip = app().getState();
      if (!trip.journal) trip.journal = { days: {} };
      if (trip.journal.coverPhotoRef && !trip.journal.coverPhotoFromDay && window.TravelStorage) {
        await window.TravelStorage.deleteImage(trip.journal.coverPhotoRef);
      }
      trip.journal.coverPhotoRef = chosen.imageRef || '';
      trip.journal.coverPhotoFallback = chosen.dataUrl || '';
      trip.journal.coverPhotoFromDay = true;
      trip.journal.showCover = true;
      activeJournalDay = 0;
      activeSubPageIndex = 0;
      document.getElementById('journal-cover-photo-picker-strip')?.classList.add('hidden');
      app().saveState();
      render();
      app().showToast(`已套用 Day ${chosen.dayNum} 照片為封面主圖！`, 'success');
    });

    // Remove Cover Hero Photo
    document.getElementById('btn-journal-remove-cover-photo')?.addEventListener('click', async () => {
      const trip = app().getState();
      if (!trip.journal) return;
      if (trip.journal.coverPhotoRef && !trip.journal.coverPhotoFromDay && window.TravelStorage) {
        await window.TravelStorage.deleteImage(trip.journal.coverPhotoRef);
      }
      trip.journal.coverPhotoRef = '';
      trip.journal.coverPhotoFallback = '';
      trip.journal.coverPhotoFromDay = false;
      app().saveState();
      render();
      app().refreshStorageWarning?.();
      app().showToast('已移除封面主圖', 'info');
    });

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

    // One-Line Daily Summary Input (debounced page re-pagination to avoid full-book DOM probes per keystroke)
    document.getElementById('journal-day-summary-input')?.addEventListener('input', (e) => {
      const dayData = ensureDayJournalData(activeJournalDay);
      dayData.summary = e.target.value;
      app().saveState();
      scheduleDebouncedJournalPageRender(220);
    });

    // One-Click Auto-Fill Daily Weather & Draft Summary from Itinerary + Weather Cache
    document.getElementById('btn-journal-auto-fill-meta')?.addEventListener('click', () => {
      const a = app();
      if (!a || activeJournalDay < 1) return;
      const trip = a.getState();
      const dayData = ensureDayJournalData(activeJournalDay);

      // 1. Weather from cached forecast (WMO code -> sunny / cloudy / rainy / breeze)
      const forecast = window.TravelWeather?.getWeatherForDay?.(trip, activeJournalDay);
      let weatherUpdated = false;
      if (forecast && Number.isFinite(Number(forecast.code))) {
        const code = Number(forecast.code);
        if (code <= 1) dayData.weather = 'sunny';
        else if (code <= 3 || (code >= 45 && code <= 48)) dayData.weather = 'cloudy';
        else if (code >= 51) dayData.weather = 'rainy';
        else dayData.weather = 'breeze';
        dayData.weatherManual = true;
        weatherUpdated = true;
      } else if (!dayData.weather) {
        dayData.weather = 'sunny';
        dayData.weatherManual = true;
      }

      // 2. Draft concise one-line summary from day's spots (completed spots first, fallback to main spots)
      const daySpots = (trip.itinerary || []).filter(
        (s) => Number(s.day) === Number(activeJournalDay) && !s.isPlanB && String(s.name || '').trim()
      );
      const completed = daySpots.filter((s) => s.completed);
      const source = completed.length > 0 ? completed : daySpots;
      const names = source
        .map((s) => String(s.name || '').trim())
        .filter((n, idx, arr) => n && arr.indexOf(n) === idx)
        .slice(0, 3);

      let draftSummary = '';
      if (names.length === 1) {
        draftSummary = `走訪${names[0]}，度過悠閒自在的一天。`;
      } else if (names.length === 2) {
        draftSummary = `走訪${names[0]}與${names[1]}，留下滿滿旅途回憶。`;
      } else if (names.length >= 3) {
        draftSummary = `依序造訪${names[0]}、${names[1]}與${names[2]}，充實又難忘。`;
      } else {
        draftSummary = `Day ${activeJournalDay} 漫步放空，細細感受旅途中的風景。`;
      }
      dayData.summary = draftSummary.slice(0, 60);

      a.saveState();
      renderDayMetaControls();
      renderJournalPage();
      a.showToast(
        weatherUpdated ? '已自動帶入當日預報天氣與一句話總結 ✨' : '已依當日行程自動草擬一句話總結 ✨',
        'success'
      );
    });

    // Safe Mobile Horizontal Swipe to Turn Journal Pages
    const journalSwipeRoot = document.getElementById('journal-canvas-preview') || document.getElementById('journal-preview-shell');
    if (journalSwipeRoot) {
      let sx = 0;
      let sy = 0;
      let st = 0;
      let ignoreSwipe = false;
      journalSwipeRoot.addEventListener(
        'touchstart',
        (e) => {
          if (e.touches.length !== 1) {
            ignoreSwipe = true;
            return;
          }
          const target = e.target;
          if (target?.closest?.('input, textarea, select, button, a, [data-placed-sticker-id], .sticker-delete-btn')) {
            ignoreSwipe = true;
            return;
          }
          ignoreSwipe = false;
          sx = e.touches[0].clientX;
          sy = e.touches[0].clientY;
          st = Date.now();
        },
        { passive: true }
      );
      journalSwipeRoot.addEventListener(
        'touchend',
        (e) => {
          if (ignoreSwipe || !e.changedTouches.length) return;
          const dx = e.changedTouches[0].clientX - sx;
          const dy = e.changedTouches[0].clientY - sy;
          const dt = Date.now() - st;
          if (dt > 550 || Math.abs(dx) < 64 || Math.abs(dx) < Math.abs(dy) * 1.8) return;
          if (dx < 0) {
            document.getElementById('btn-journal-next-top')?.click();
          } else {
            document.getElementById('btn-journal-prev-top')?.click();
          }
        },
        { passive: true }
      );
    }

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
        scheduleDebouncedJournalPageRender(220);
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

    // Mode Toggle: Guide vs Memory
    document.getElementById('journal-mode-switcher')?.addEventListener('click', (e) => {
      const btn = e.target.closest('[data-journal-mode]');
      if (!btn) return;
      const mode = btn.dataset.journalMode === 'guide' ? 'guide' : 'memory';
      const state = app().getState();
      if (!state.journal) state.journal = { theme: 'japanese', palette: 'sage', customColor: '#6B8E78', font: 'default', days: {} };
      state.journal.mode = mode;
      if (mode === 'guide') {
        state.journal.showOverview = true;
        state.journal.showExpenseSummary = false;
        if (activeJournalDay === JOURNAL_EXPENSES_DAY) activeJournalDay = JOURNAL_OVERVIEW_DAY;
      } else {
        state.journal.showOverview = false;
        state.journal.showExpenseSummary = true;
        if (activeJournalDay === JOURNAL_OVERVIEW_DAY) activeJournalDay = 1;
      }
      activeSubPageIndex = 0;
      app().saveState();
      render();
      app().showToast(
        mode === 'guide'
          ? '已切換為「行前攻略版」（自動開啟行前總覽頁）'
          : '已切換為「旅後紀念版」（自動開啟旅費封底頁）',
        'info'
      );
    });

    // Density Toggle: Standard vs Compact
    document.getElementById('journal-density-switcher')?.addEventListener('click', (e) => {
      const btn = e.target.closest('[data-journal-density]');
      if (!btn) return;
      const density = btn.dataset.journalDensity === 'compact' ? 'compact' : 'standard';
      const state = app().getState();
      if (!state.journal) state.journal = { theme: 'japanese', palette: 'sage', customColor: '#6B8E78', font: 'default', days: {} };
      state.journal.density = density;
      activeSubPageIndex = 0;
      app().saveState();
      render();
    });

    // Collapsible Appearance Drawer Toggle
    document.getElementById('btn-toggle-journal-style-panel')?.addEventListener('click', () => {
      const drawer = document.getElementById('journal-style-drawer');
      const btn = document.getElementById('btn-toggle-journal-style-panel');
      const caret = document.getElementById('journal-style-toggle-caret');
      if (!drawer || !btn) return;
      const willOpen = drawer.classList.contains('hidden');
      drawer.classList.toggle('hidden', !willOpen);
      btn.setAttribute('aria-expanded', willOpen ? 'true' : 'false');
      if (caret) caret.textContent = willOpen ? '▴' : '▾';
    });

    // Download High-Res PNG (Current Page & Batch All Pages)
    document.getElementById('btn-export-png')?.addEventListener('click', exportCurrentPageAsPng);
    document.getElementById('btn-export-all-png')?.addEventListener('click', exportAllPagesAsPng);

    // Print / Save PDF (All Days, 1 Day per Page — await IndexedDB images before print)
    document.getElementById('btn-print-journal')?.addEventListener('click', async () => {
      selectedStickerId = null;
      renderPlacedStickers();
      await populatePrintAllPages();
      window.print();
    });

    // Also support browser Ctrl+P directly (pre-warmed when rendering journal; re-hydrate on beforeprint)
    window.addEventListener('beforeprint', () => {
      selectedStickerId = null;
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