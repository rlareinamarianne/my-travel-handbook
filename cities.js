(() => {
  'use strict';

  const CUSTOM_CITIES_STORAGE_KEY = 'voyage_custom_cities_v1';

  const COUNTRY_OPTIONS = [
    '日本',
    '韓國',
    '中國內地',
    '澳門',
    '香港',
    '台灣',
    '泰國',
    '新加坡',
    '馬來西亞',
    '越南',
    '印尼',
    '英國',
    '法國',
    '義大利',
    '西班牙',
    '德國',
    '荷蘭',
    '瑞士',
    '奧地利',
    '捷克',
    '葡萄牙',
    '希臘',
    '澳洲',
    '紐西蘭',
    '美國',
    '加拿大',
    '其他地區',
  ];

  // Comprehensive built-in City -> Country + Currency database (offline-ready, zero API key)
  const CITY_DATABASE = [
    // 港澳台
    { city: '澳門', country: '澳門', currency: 'MOP', symbol: 'MOP$', aliases: ['澳门', 'Macau', 'Macao', 'aomen', 'MFM'] },
    { city: '香港', country: '香港', currency: 'HKD', symbol: 'HK$', aliases: ['Hong Kong', 'xianggang', 'HKG', 'HK'] },
    { city: '台北', country: '台灣', currency: 'TWD', symbol: 'NT$', aliases: ['臺北', 'Taipei', 'taibei', 'TPE', 'TSA'] },
    { city: '台中', country: '台灣', currency: 'TWD', symbol: 'NT$', aliases: ['臺中', 'Taichung', 'taizhong', 'RMQ'] },
    { city: '高雄', country: '台灣', currency: 'TWD', symbol: 'NT$', aliases: ['Kaohsiung', 'gaoxiong', 'KHH'] },
    { city: '台南', country: '台灣', currency: 'TWD', symbol: 'NT$', aliases: ['臺南', 'Tainan', 'tainan'] },
    { city: '花蓮', country: '台灣', currency: 'TWD', symbol: 'NT$', aliases: ['花莲', 'Hualien', 'hualian'] },
    { city: '宜蘭', country: '台灣', currency: 'TWD', symbol: 'NT$', aliases: ['宜兰', 'Yilan', 'yilan'] },

    // 中國內地主要城市
    { city: '廣州', country: '中國內地', currency: 'CNY', symbol: '¥', aliases: ['广州', 'Guangzhou', 'guangzhou', 'CAN', '羊城'] },
    { city: '深圳', country: '中國內地', currency: 'CNY', symbol: '¥', aliases: ['Shenzhen', 'shenzhen', 'SZX'] },
    { city: '珠海', country: '中國內地', currency: 'CNY', symbol: '¥', aliases: ['Zhuhai', 'zhuhai', 'ZUH', '橫琴', '横琴'] },
    { city: '上海', country: '中國內地', currency: 'CNY', symbol: '¥', aliases: ['Shanghai', 'shanghai', 'PVG', 'SHA'] },
    { city: '北京', country: '中國內地', currency: 'CNY', symbol: '¥', aliases: ['Beijing', 'beijing', 'PEK', 'PKX'] },
    { city: '成都', country: '中國內地', currency: 'CNY', symbol: '¥', aliases: ['Chengdu', 'chengdu', 'CTU', 'TFU'] },
    { city: '重慶', country: '中國內地', currency: 'CNY', symbol: '¥', aliases: ['重庆', 'Chongqing', 'chongqing', 'CKG'] },
    { city: '西安', country: '中國內地', currency: 'CNY', symbol: '¥', aliases: ['Xian', "Xi'an", 'xian', 'XIY'] },
    { city: '杭州', country: '中國內地', currency: 'CNY', symbol: '¥', aliases: ['Hangzhou', 'hangzhou', 'HGH'] },
    { city: '蘇州', country: '中國內地', currency: 'CNY', symbol: '¥', aliases: ['苏州', 'Suzhou', 'suzhou'] },
    { city: '南京', country: '中國內地', currency: 'CNY', symbol: '¥', aliases: ['Nanjing', 'nanjing', 'NKG'] },
    { city: '廈門', country: '中國內地', currency: 'CNY', symbol: '¥', aliases: ['厦门', 'Xiamen', 'xiamen', 'XMN'] },
    { city: '武漢', country: '中國內地', currency: 'CNY', symbol: '¥', aliases: ['武汉', 'Wuhan', 'wuhan', 'WUH'] },
    { city: '長沙', country: '中國內地', currency: 'CNY', symbol: '¥', aliases: ['长沙', 'Changsha', 'changsha', 'CSX'] },
    { city: '青島', country: '中國內地', currency: 'CNY', symbol: '¥', aliases: ['青岛', 'Qingdao', 'qingdao', 'TAO'] },
    { city: '桂林', country: '中國內地', currency: 'CNY', symbol: '¥', aliases: ['Guilin', 'guilin', 'KWL'] },
    { city: '麗江', country: '中國內地', currency: 'CNY', symbol: '¥', aliases: ['丽江', 'Lijiang', 'lijiang', 'LJG'] },
    { city: '三亞', country: '中國內地', currency: 'CNY', symbol: '¥', aliases: ['三亚', 'Sanya', 'sanya', 'SYX'] },
    { city: '哈爾濱', country: '中國內地', currency: 'CNY', symbol: '¥', aliases: ['哈尔滨', 'Harbin', 'haerbin', 'HRB'] },

    // 日本
    { city: '東京', country: '日本', currency: 'JPY', symbol: '¥', aliases: ['东京', 'Tokyo', 'dongjing', 'TYO', 'NRT', 'HND'] },
    { city: '大阪', country: '日本', currency: 'JPY', symbol: '¥', aliases: ['Osaka', 'daban', 'OSA', 'KIX', '關西', '关西'] },
    { city: '京都', country: '日本', currency: 'JPY', symbol: '¥', aliases: ['Kyoto', 'jingdu'] },
    { city: '神戶', country: '日本', currency: 'JPY', symbol: '¥', aliases: ['神户', 'Kobe', 'shenhu', 'UKB'] },
    { city: '奈良', country: '日本', currency: 'JPY', symbol: '¥', aliases: ['Nara', 'nailiang'] },
    { city: '福岡', country: '日本', currency: 'JPY', symbol: '¥', aliases: ['福冈', 'Fukuoka', 'fugang', 'FUK', '九州'] },
    { city: '札幌', country: '日本', currency: 'JPY', symbol: '¥', aliases: ['Sapporo', 'zhahuang', 'CTS', '北海道'] },
    { city: '沖繩', country: '日本', currency: 'JPY', symbol: '¥', aliases: ['冲绳', 'Okinawa', 'Naha', '那霸', 'chongsheng', 'OKA'] },
    { city: '名古屋', country: '日本', currency: 'JPY', symbol: '¥', aliases: ['Nagoya', 'mingguwu', 'NGO'] },
    { city: '橫濱', country: '日本', currency: 'JPY', symbol: '¥', aliases: ['横滨', 'Yokohama', 'hengbin'] },
    { city: '箱根', country: '日本', currency: 'JPY', symbol: '¥', aliases: ['Hakone', 'xianggen'] },
    { city: '金澤', country: '日本', currency: 'JPY', symbol: '¥', aliases: ['金泽', 'Kanazawa', 'jinze'] },
    { city: '廣島', country: '日本', currency: 'JPY', symbol: '¥', aliases: ['广岛', 'Hiroshima', 'guangdao', 'HIJ'] },

    // 韓國
    { city: '首爾', country: '韓國', currency: 'KRW', symbol: '₩', aliases: ['首尔', 'Seoul', 'shouer', 'SEL', 'ICN', 'GMP'] },
    { city: '釜山', country: '韓國', currency: 'KRW', symbol: '₩', aliases: ['Busan', 'fushan', 'PUS'] },
    { city: '濟州島', country: '韓國', currency: 'KRW', symbol: '₩', aliases: ['济州岛', '濟州', '济州', 'Jeju', 'jizhou', 'CJU'] },
    { city: '大邱', country: '韓國', currency: 'KRW', symbol: '₩', aliases: ['Daegu', 'daqiu', 'TAE'] },

    // 東南亞
    { city: '曼谷', country: '泰國', currency: 'THB', symbol: '฿', aliases: ['Bangkok', 'mangu', 'BKK', 'DMK'] },
    { city: '清邁', country: '泰國', currency: 'THB', symbol: '฿', aliases: ['清迈', 'Chiang Mai', 'qingmai', 'CNX'] },
    { city: '普吉島', country: '泰國', currency: 'THB', symbol: '฿', aliases: ['普吉岛', '布吉', 'Phuket', 'puji', 'HKT'] },
    { city: '新加坡', country: '新加坡', currency: 'SGD', symbol: 'S$', aliases: ['Singapore', 'xinjiapo', 'SIN', '獅城'] },
    { city: '吉隆坡', country: '馬來西亞', currency: 'MYR', symbol: 'RM', aliases: ['Kuala Lumpur', 'jilongpo', 'KUL'] },
    { city: '檳城', country: '馬來西亞', currency: 'MYR', symbol: 'RM', aliases: ['槟城', 'Penang', 'bincheng', 'PEN'] },
    { city: '河內', country: '越南', currency: 'VND', symbol: '₫', aliases: ['河内', 'Hanoi', 'henei', 'HAN'] },
    { city: '胡志明市', country: '越南', currency: 'VND', symbol: '₫', aliases: ['Ho Chi Minh', 'Saigon', '西貢', 'huzhiming', 'SGN'] },
    { city: '峴港', country: '越南', currency: 'VND', symbol: '₫', aliases: ['岘港', 'Da Nang', 'Danang', 'xiangang', 'DAD'] },
    { city: '峇里島', country: '印尼', currency: 'USD', symbol: 'US$', aliases: ['巴厘岛', 'Bali', 'balidao', 'DPS'] },

    // 歐洲主要城市
    { city: '倫敦', country: '英國', currency: 'GBP', symbol: '£', aliases: ['伦敦', 'London', 'lundun', 'LHR', 'LGW', 'LON'] },
    { city: '愛丁堡', country: '英國', currency: 'GBP', symbol: '£', aliases: ['爱丁堡', 'Edinburgh', 'aidingbao', 'EDI'] },
    { city: '巴黎', country: '法國', currency: 'EUR', symbol: '€', aliases: ['Paris', 'bali', 'CDG', 'ORY', 'PAR'] },
    { city: '尼斯', country: '法國', currency: 'EUR', symbol: '€', aliases: ['Nice', 'nisi', 'NCE'] },
    { city: '羅馬', country: '義大利', currency: 'EUR', symbol: '€', aliases: ['罗马', 'Rome', 'Roma', 'luoma', 'FCO'] },
    { city: '米蘭', country: '義大利', currency: 'EUR', symbol: '€', aliases: ['米兰', 'Milan', 'Milano', 'milan', 'MXP'] },
    { city: '威尼斯', country: '義大利', currency: 'EUR', symbol: '€', aliases: ['Venice', 'Venezia', 'weinisi', 'VCE'] },
    { city: '佛羅倫斯', country: '義大利', currency: 'EUR', symbol: '€', aliases: ['佛罗伦萨', 'Florence', 'Firenze', 'foluolunsi', 'FLR'] },
    { city: '巴塞隆納', country: '西班牙', currency: 'EUR', symbol: '€', aliases: ['巴塞罗那', 'Barcelona', 'basailongna', 'BCN'] },
    { city: '馬德里', country: '西班牙', currency: 'EUR', symbol: '€', aliases: ['马德里', 'Madrid', 'madeli', 'MAD'] },
    { city: '阿姆斯特丹', country: '荷蘭', currency: 'EUR', symbol: '€', aliases: ['Amsterdam', 'amusitedan', 'AMS'] },
    { city: '柏林', country: '德國', currency: 'EUR', symbol: '€', aliases: ['Berlin', 'bolin', 'BER'] },
    { city: '慕尼黑', country: '德國', currency: 'EUR', symbol: '€', aliases: ['Munich', 'munihei', 'MUC'] },
    { city: '維也納', country: '奧地利', currency: 'EUR', symbol: '€', aliases: ['维也纳', 'Vienna', 'Wien', 'weiyena', 'VIE'] },
    { city: '布拉格', country: '捷克', currency: 'EUR', symbol: '€', aliases: ['Prague', 'Praha', 'bulage', 'PRG'] },
    { city: '里斯本', country: '葡萄牙', currency: 'EUR', symbol: '€', aliases: ['Lisbon', 'Lisboa', 'lisiben', 'LIS'] },
    { city: '雅典', country: '希臘', currency: 'EUR', symbol: '€', aliases: ['Athens', 'yadian', 'ATH'] },
    { city: '蘇黎世', country: '瑞士', currency: 'CHF', symbol: 'CHF', aliases: ['苏黎世', 'Zurich', 'sulishi', 'ZRH'] },
    { city: '日內瓦', country: '瑞士', currency: 'CHF', symbol: 'CHF', aliases: ['日内瓦', 'Geneva', 'rineiwa', 'GVA'] },

    // 澳紐
    { city: '雪梨', country: '澳洲', currency: 'AUD', symbol: 'A$', aliases: ['悉尼', 'Sydney', 'xueli', 'xini', 'SYD'] },
    { city: '墨爾本', country: '澳洲', currency: 'AUD', symbol: 'A$', aliases: ['墨尔本', 'Melbourne', 'moerben', 'MEL'] },
    { city: '布里斯本', country: '澳洲', currency: 'AUD', symbol: 'A$', aliases: ['布里斯班', 'Brisbane', 'bulisiben', 'BNE'] },
    { city: '黃金海岸', country: '澳洲', currency: 'AUD', symbol: 'A$', aliases: ['黄金海岸', 'Gold Coast', 'OOL'] },
    { city: '奧克蘭', country: '紐西蘭', currency: 'NZD', symbol: 'NZ$', aliases: ['奥克兰', 'Auckland', 'aokelan', 'AKL'] },
    { city: '皇后鎮', country: '紐西蘭', currency: 'NZD', symbol: 'NZ$', aliases: ['皇后镇', 'Queenstown', 'huanghouzhen', 'ZQN'] },

    // 美加
    { city: '紐約', country: '美國', currency: 'USD', symbol: 'US$', aliases: ['纽约', 'New York', 'NYC', 'JFK', 'EWR', 'niuyue'] },
    { city: '洛杉磯', country: '美國', currency: 'USD', symbol: 'US$', aliases: ['洛杉矶', 'Los Angeles', 'LA', 'LAX', 'luoshanji'] },
    { city: '舊金山', country: '美國', currency: 'USD', symbol: 'US$', aliases: ['旧金山', '三藩市', 'San Francisco', 'SF', 'SFO', 'jiujinshan'] },
    { city: '拉斯維加斯', country: '美國', currency: 'USD', symbol: 'US$', aliases: ['拉斯维加斯', 'Las Vegas', 'LAS'] },
    { city: '西雅圖', country: '美國', currency: 'USD', symbol: 'US$', aliases: ['西雅图', 'Seattle', 'SEA', 'xiyatu'] },
    { city: '夏威夷', country: '美國', currency: 'USD', symbol: 'US$', aliases: ['Hawaii', 'Honolulu', '檀香山', 'HNL', 'xiaweiyi'] },
    { city: '溫哥華', country: '加拿大', currency: 'CAD', symbol: 'CA$', aliases: ['温哥华', 'Vancouver', 'YVR', 'wengehua'] },
    { city: '多倫多', country: '加拿大', currency: 'CAD', symbol: 'CA$', aliases: ['多伦多', 'Toronto', 'YYZ', 'duolunduo'] },
  ];

  // ==================== CUSTOM CITY MEMORY (localStorage) ====================
  function loadCustomCities() {
    try {
      const raw = localStorage.getItem(CUSTOM_CITIES_STORAGE_KEY);
      if (!raw) return [];
      const parsed = JSON.parse(raw);
      return Array.isArray(parsed) ? parsed.filter((c) => c && c.city && c.currency) : [];
    } catch {
      return [];
    }
  }

  function saveCustomCityMapping({ city, country, currency, symbol }) {
    const cleanCity = String(city || '').trim();
    const cleanCountry = String(country || '').trim();
    const cleanCurrency = String(currency || '').trim().toUpperCase();
    if (!cleanCity || !cleanCurrency) return false;

    // Skip saving if already identical to a built-in city entry
    const builtInMatch = CITY_DATABASE.find(
      (c) => c.city.toLowerCase() === cleanCity.toLowerCase()
    );
    if (
      builtInMatch &&
      builtInMatch.country === cleanCountry &&
      builtInMatch.currency === cleanCurrency
    ) {
      return false;
    }

    const customList = loadCustomCities();
    const idx = customList.findIndex(
      (c) => c.city.toLowerCase() === cleanCity.toLowerCase()
    );
    const entry = {
      city: cleanCity,
      country: cleanCountry || '其他地區',
      currency: cleanCurrency,
      symbol: symbol || cleanCurrency,
      aliases: [],
      isCustom: true,
    };

    if (idx !== -1) {
      customList[idx] = entry;
    } else {
      customList.unshift(entry);
    }

    try {
      localStorage.setItem(CUSTOM_CITIES_STORAGE_KEY, JSON.stringify(customList.slice(0, 100)));
      return true;
    } catch {
      return false;
    }
  }

  function getAllCities() {
    const custom = loadCustomCities();
    const customNames = new Set(custom.map((c) => c.city.toLowerCase()));
    const builtIn = CITY_DATABASE.filter((c) => !customNames.has(c.city.toLowerCase()));
    return [...custom, ...builtIn];
  }

  function searchCities(query, limit = 8) {
    const q = String(query || '').trim().toLowerCase();
    const all = getAllCities();
    if (!q) return all.slice(0, limit);

    const scored = [];
    for (const item of all) {
      const cityL = item.city.toLowerCase();
      const countryL = (item.country || '').toLowerCase();
      const currencyL = (item.currency || '').toLowerCase();
      const aliasesL = (item.aliases || []).map((a) => String(a).toLowerCase());

      let score = 0;
      if (cityL === q || aliasesL.includes(q)) score = 100;
      else if (cityL.startsWith(q) || aliasesL.some((a) => a.startsWith(q))) score = 80;
      else if (cityL.includes(q) || aliasesL.some((a) => a.includes(q))) score = 60;
      else if (countryL.includes(q) || currencyL === q) score = 40;

      if (score > 0) {
        if (item.isCustom) score += 5;
        scored.push({ item, score });
      }
    }

    scored.sort((a, b) => b.score - a.score);
    return scored.slice(0, limit).map((s) => s.item);
  }

  function findExactCity(query) {
    const q = String(query || '').trim().toLowerCase();
    if (!q) return null;
    return (
      getAllCities().find(
        (item) =>
          item.city.toLowerCase() === q ||
          (item.aliases || []).some((a) => String(a).toLowerCase() === q)
      ) || null
    );
  }

  window.TravelCities = {
    CITY_DATABASE,
    COUNTRY_OPTIONS,
    getAllCities,
    searchCities,
    findExactCity,
    loadCustomCities,
    saveCustomCityMapping,
  };
})();
