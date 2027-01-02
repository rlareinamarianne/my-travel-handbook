(() => {
  'use strict';

  /**
   * itinerary.js — 行程時間線、拖曳排序、順路預覽與酒店排程模組（window.TravelItinerary）
   * 負責每日時間線渲染、當日憑證條配對、Pointer Events 拖曳排序、順路確認預覽彈窗及酒店排程器。
   */

  let uiState,
    buildBookingStatusBadgeHtml,
    buildDualMapButtonsHtml,
    buildLegBadgeHtml,
    buildNoCoordTransitConnectorHtml,
    escapeHtml,
    extractFlightArrivalMinutes,
    formatDurationBadgeText,
    formatExactMinutesToTime,
    formatMinutesToTime,
    getActiveTrip,
    getConfiguredTravelMinutesBetween,
    getDateForDay,
    getIsoDateForDay,
    getSchedulePrefs,
    getSortedDaySpots,
    getSpotCategoryMeta,
    getTripDays,
    hasValidCoords,
    haversineKm,
    isAirportTransferSpot,
    isDayManuallyOrdered,
    isFixedTimeAnchor,
    isFlightOrIntercitySpot,
    isFlightOrTransitMoveCategory,
    isHotelCategory,
    isHubOrTransitCategory,
    isLocationRedundantWithTitle,
    isPlanBSpot,
    isRouteAnchorSpot,
    isTimeEarlier,
    moveSpotToAnotherDay,
    normalizeDurationMins,
    parseStayMinutes,
    parseTimeToMinutes,
    recalculateDayTimeline,
    reorderSpotWithinDay,
    shouldSkipIntracityLeg,
    showToast,
    spotNeedsLocation,
    switchMainTab,
    uid;

  function attach(deps) {
    if (!deps) return;
    ({
      uiState,
      buildBookingStatusBadgeHtml,
      buildDualMapButtonsHtml,
      buildLegBadgeHtml,
      buildNoCoordTransitConnectorHtml,
      escapeHtml,
      extractFlightArrivalMinutes,
      formatDurationBadgeText,
      formatExactMinutesToTime,
      formatMinutesToTime,
      getActiveTrip,
      getConfiguredTravelMinutesBetween,
      getDateForDay,
      getIsoDateForDay,
      getSchedulePrefs,
      getSortedDaySpots,
      getSpotCategoryMeta,
      getTripDays,
      hasValidCoords,
      haversineKm,
      isAirportTransferSpot,
      isDayManuallyOrdered,
      isFixedTimeAnchor,
      isFlightOrIntercitySpot,
      isFlightOrTransitMoveCategory,
      isHotelCategory,
      isHubOrTransitCategory,
      isLocationRedundantWithTitle,
      isPlanBSpot,
      isRouteAnchorSpot,
      isTimeEarlier,
      moveSpotToAnotherDay,
      normalizeDurationMins,
      parseStayMinutes,
      parseTimeToMinutes,
      recalculateDayTimeline,
      reorderSpotWithinDay,
      shouldSkipIntracityLeg,
      showToast,
      spotNeedsLocation,
      switchMainTab,
      uid,
    } = deps);
  }

  // ==================== HOTEL DEPART / RETURN & CHECK-IN / CHECK-OUT SCHEDULER ====================
  function resolveDayHotelPlan(trip, dayNum, totalDays, fallbackName) {
    const dayIso = getIsoDateForDay(dayNum);
    const hotelVouchers = (trip.vouchers || []).filter((v) => v && v.type === 'hotel');

    const toHotelObj = (v) => ({
      name: String(v.hotelName || fallbackName || '酒店（待定）').trim(),
      address: String(v.address || '').trim(),
      checkInTime: v.startTime || '15:00',
      checkOutTime: v.endTime || '11:00',
      includesBreakfast: Boolean(v.includesBreakfast),
      isPlaceholder: false,
    });

    let checkInHotel = null;
    let checkOutHotel = null;
    let stayingHotel = null;

    if (dayIso && hotelVouchers.length > 0) {
      for (const v of hotelVouchers) {
        if (v.date === dayIso) checkInHotel = toHotelObj(v);
        if (v.endDate === dayIso) checkOutHotel = toHotelObj(v);
        if (v.date && v.endDate && dayIso > v.date && dayIso < v.endDate) {
          stayingHotel = toHotelObj(v);
        }
      }
    }

    // 若憑證夾無對應酒店，使用「酒店（待定）」占位（單日輕旅行不插入過夜酒店）
    if (!checkInHotel && !checkOutHotel && !stayingHotel && totalDays > 1) {
      const placeholder = {
        name: String(fallbackName || '').trim() || '酒店（待定）',
        address: '',
        checkInTime: '15:00',
        checkOutTime: '11:00',
        isPlaceholder: true,
      };
      if (dayNum === 1) {
        checkInHotel = placeholder;
      } else if (dayNum === totalDays) {
        checkOutHotel = placeholder;
      } else {
        stayingHotel = placeholder;
      }
    }

    return { checkInHotel, checkOutHotel, stayingHotel };
  }

  function isSpotMatchingHotelRole(s, role) {
    if (!s) return false;
    if (s.hotelRole === role) return true;
    if (!isHotelCategory(s.category)) return false;
    const n = s.name || '';
    if (role === 'checkout') return /退房|check[\s-]*out/i.test(n);
    if (role === 'checkin') return /入住|check[\s-]*in/i.test(n);
    if (role === 'depart') return /出發|出发/.test(n);
    if (role === 'return') return /返回|回酒店/.test(n);
    if (role === 'breakfast') return /酒店早餐|含早餐/.test(n);
    return false;
  }

  function findExistingHotelRoleSpot(daySpots, role) {
    const byRole = daySpots.find((s) => s.hotelRole === role);
    if (byRole) return byRole;
    return daySpots.find((s) => isSpotMatchingHotelRole(s, role)) || null;
  }

  function applyHotelScheduleForDay(trip, dayNum, totalDays, fallbackName, forceBreakfast = null) {
    const { checkInHotel, checkOutHotel, stayingHotel } = resolveDayHotelPlan(trip, dayNum, totalDays, fallbackName);
    if (!checkInHotel && !checkOutHotel && !stayingHotel) {
      return { added: 0, updated: 0, removed: 0 };
    }

    const daySpots = getSortedDaySpots(dayNum, trip);
    const planBSpots = daySpots.filter((s) => isPlanBSpot(s));
    const nextOrder = daySpots.filter((s) => !isPlanBSpot(s));
    let added = 0;
    let updated = 0;
    let removed = 0;

    const mergeNotesUnique = (oldNotes, newNotes) => {
      const a = String(oldNotes || '').trim();
      const b = String(newNotes || '').trim();
      if (!a) return b;
      if (!b) return a;
      if (a.includes(b)) return a;
      if (b.includes(a)) return b;
      return `${a}\n${b}`;
    };

    const upsertRoleSpot = (role, { name, location, notes, defaultTime }) => {
      const existing = findExistingHotelRoleSpot(nextOrder, role);
      if (existing) {
        existing.hotelRole = role;
        // 若原卡片已由憑證同步建立，保留原名稱與備註重點，僅補齊缺漏資訊
        if (!existing.voucherId || /待定/.test(existing.name || '')) {
          existing.name = name;
        }
        if (location && !existing.location) existing.location = location;
        existing.notes = existing.voucherId ? mergeNotesUnique(existing.notes, notes) : notes;
        updated++;
        return { spot: existing, isNew: false };
      }
      const created = {
        id: uid('spot'),
        day: dayNum,
        time: defaultTime,
        name,
        category: '住宿入住',
        location: location || '',
        notes,
        hotelRole: role,
      };
      trip.itinerary.push(created);
      added++;
      return { spot: created, isNew: true };
    };

    // 0. 早餐：僅當「酒店有提供早餐」時才於早晨標註含早；取消勾選時自動清除舊有酒店早餐卡片
    const morningHotel = checkOutHotel || stayingHotel;
    const hasHotelBreakfast =
      morningHotel && (typeof forceBreakfast === 'boolean' ? forceBreakfast : Boolean(morningHotel.includesBreakfast));
    if (hasHotelBreakfast) {
      const { spot, isNew } = upsertRoleSpot('breakfast', {
        name: `🍳 ${morningHotel.name} 早餐（酒店提供）`,
        location: morningHotel.address,
        notes: '已含於住宿方案內（無需額外早餐費用）',
        defaultTime: '08:00',
      });
      spot.mealType = '早餐';
      spot.category = '美食餐飲';
      if (isNew) {
        const firstNonFlightIdx = nextOrder.findIndex((s) => !isFlightOrIntercitySpot(s));
        nextOrder.splice(firstNonFlightIdx === -1 ? 0 : firstNonFlightIdx, 0, spot);
      }
    } else if (forceBreakfast === false) {
      const staleBreakfasts = nextOrder.filter((s) => s.hotelRole === 'breakfast');
      for (const stale of staleBreakfasts) {
        const rmIdx = nextOrder.findIndex((s) => s.id === stale.id);
        if (rmIdx !== -1) nextOrder.splice(rmIdx, 1);
        trip.itinerary = trip.itinerary.filter((s) => s.id !== stale.id);
        removed++;
      }
    }

    // 1. 早晨：退房（Check-out）或從酒店出發
    const prefs = typeof getSchedulePrefs === 'function'
      ? getSchedulePrefs(trip)
      : { checkinBufferMins: 25, fallbackTravelMins: 25, pace: 'balanced', travelMode: 'transit', onlineRouting: true, fallbackHotelName: '' };
    const checkinBuf = prefs.checkinBufferMins;
    const fallbackTravel = prefs.fallbackTravelMins;

    if (checkOutHotel) {
      const { spot, isNew } = upsertRoleSpot('checkout', {
        name: `🏨 ${checkOutHotel.name} 退房／寄放行李`,
        location: checkOutHotel.address,
        notes: checkOutHotel.isPlaceholder
          ? `預留退房與寄放行李緩衝約 ${checkinBuf} 分鐘（日後預訂酒店後可隨時更新名稱與地址）`
          : `預計 ${checkOutHotel.checkOutTime} 前辦理退房，預留退房／寄放行李約 ${checkinBuf} 分鐘`,
        defaultTime: '08:30',
      });
      if (isNew) {
        const afterBreakfastIdx = nextOrder.findIndex((s) => !isFlightOrIntercitySpot(s) && s.hotelRole !== 'breakfast');
        nextOrder.splice(afterBreakfastIdx === -1 ? nextOrder.length : afterBreakfastIdx, 0, spot);
      }
    } else if (stayingHotel) {
      const firstSpotTime = parseTimeToMinutes(nextOrder[0]?.time);
      const departDefault = firstSpotTime !== null ? formatMinutesToTime(Math.max(360, firstSpotTime - fallbackTravel)) : '08:30';
      const { spot, isNew } = upsertRoleSpot('depart', {
        name: `🏨 從 ${stayingHotel.name} 出發`,
        location: stayingHotel.address,
        notes: stayingHotel.isPlaceholder
          ? `每日出發起點占位，已預留往返市區約 ${fallbackTravel} 分鐘車程緩衝`
          : '從住宿酒店出發，已預留前往首站之交通時間',
        defaultTime: departDefault,
      });
      if (isNew) {
        const afterBreakfastIdx = nextOrder.findIndex((s) => s.hotelRole !== 'breakfast');
        nextOrder.splice(afterBreakfastIdx === -1 ? nextOrder.length : afterBreakfastIdx, 0, spot);
      }
    }

    // 2. 下午：Check-in 入住（入住日或換宿日）
    if (checkInHotel) {
      const checkInTargetMins = parseTimeToMinutes(checkInHotel.checkInTime) ?? 15 * 60;
      const { spot, isNew } = upsertRoleSpot('checkin', {
        name: `🏨 ${checkInHotel.name} Check-in 入住`,
        location: checkInHotel.address,
        notes: checkInHotel.isPlaceholder
          ? `預留 Check-in 辦理與放行李約 ${checkinBuf} 分鐘（待預訂酒店後可替換為實際酒店名稱與地址）`
          : `辦理入住（${checkInHotel.checkInTime} 起），預留辦理與整理行李約 ${checkinBuf} 分鐘`,
        defaultTime: formatMinutesToTime(checkInTargetMins),
      });
      if (isNew) {
        // 優先插入在抵達航班／抵達機場卡片之後，或第一個時間 >= Check-in 時段之前
        let insertIdx = nextOrder.length;
        const arrivalIdx = nextOrder.findIndex((s) => extractFlightArrivalMinutes(s) !== null);
        if (arrivalIdx !== -1) {
          insertIdx =
            nextOrder[arrivalIdx + 1] && isAirportTransferSpot(nextOrder[arrivalIdx + 1])
              ? arrivalIdx + 2
              : arrivalIdx + 1;
        } else {
          const afternoonIdx = nextOrder.findIndex((s) => {
            const m = parseTimeToMinutes(s.time);
            return m !== null && m >= checkInTargetMins;
          });
          if (afternoonIdx !== -1) insertIdx = afternoonIdx;
        }
        nextOrder.splice(insertIdx, 0, spot);
      }
    }

    // 3. 晚間：返回酒店（當晚有住宿時，一律排於主時間軸末端、Plan B 備案之前）
    const nightHotel = checkInHotel || stayingHotel;
    if (nightHotel) {
      const { spot, isNew } = upsertRoleSpot('return', {
        name: `🏨 返回 ${nightHotel.name}`,
        location: nightHotel.address,
        notes: nightHotel.isPlaceholder
          ? '當日行程結束返回住宿占位，已計入返程交通時間'
          : '當日行程結束返回酒店休息',
        defaultTime: '21:00',
      });
      if (isNew) {
        nextOrder.push(spot);
      }
    }

    // 3.4 合併清除當日所有角色多餘的重複酒店卡片（保留主卡片並整合備註）
    const allHotelRoles = ['breakfast', 'checkout', 'depart', 'checkin', 'return'];
    for (const role of allHotelRoles) {
      const matches = nextOrder.filter((s) => isSpotMatchingHotelRole(s, role));
      if (matches.length <= 1) continue;
      const primary = matches.find((s) => s.voucherId) || matches.find((s) => s.hotelRole === role) || matches[0];
      primary.hotelRole = role;
      for (const dup of matches) {
        if (dup.id === primary.id) continue;
        primary.notes = mergeNotesUnique(primary.notes, dup.notes);
        if (!primary.location && dup.location) primary.location = dup.location;
        if (!primary.voucherId && dup.voucherId) primary.voucherId = dup.voucherId;
        const rmIdx = nextOrder.findIndex((s) => s.id === dup.id);
        if (rmIdx !== -1) nextOrder.splice(rmIdx, 1);
        trip.itinerary = trip.itinerary.filter((s) => s.id !== dup.id);
        removed++;
      }
    }

    // 3.5 若當日有抵達航班，確保 Check-in 節點排在「抵達航班＋抵達機場」之後，不出現人還在飛機上或未到機場就入住的情況
    const arrivalFlightIdx = nextOrder.findIndex((s) => extractFlightArrivalMinutes(s) !== null);
    if (arrivalFlightIdx !== -1) {
      const checkinIdx = nextOrder.findIndex((s) => s.hotelRole === 'checkin');
      // 找出抵達航班後方所有連續的抵達機場／機場接駁節點終點
      let afterAirportIdx = arrivalFlightIdx + 1;
      while (afterAirportIdx < nextOrder.length && isAirportTransferSpot(nextOrder[afterAirportIdx])) {
        afterAirportIdx++;
      }
      if (checkinIdx !== -1 && checkinIdx < afterAirportIdx) {
        const [checkinSpot] = nextOrder.splice(checkinIdx, 1);
        const newFlightIdx = nextOrder.findIndex((s) => extractFlightArrivalMinutes(s) !== null);
        let insertAfterAirport = newFlightIdx + 1;
        while (insertAfterAirport < nextOrder.length && isAirportTransferSpot(nextOrder[insertAfterAirport])) {
          insertAfterAirport++;
        }
        nextOrder.splice(insertAfterAirport, 0, checkinSpot);
      }
    }

    // 4. 統一以共用引擎重算主時間軸（不含 Plan B），並將 Plan B 備案保持於主時間軸之後
    recalculateDayTimeline(nextOrder, trip);
    nextOrder.forEach((s, idx) => {
      s.order = idx;
    });
    planBSpots.forEach((s, offset) => {
      s.order = nextOrder.length + offset;
    });

    return { added, updated: updated + removed, removed };
  }

  function openHotelScheduleModal() {
    const modal = document.getElementById('hotel-schedule-modal');
    if (!modal) return;
    const trip = getActiveTrip();
    const hotelVouchers = (trip.vouchers || []).filter((v) => v && v.type === 'hotel');
    const prefs = typeof getSchedulePrefs === 'function'
      ? getSchedulePrefs(trip)
      : { pace: 'balanced', checkinBufferMins: 25, travelMode: 'transit', fallbackTravelMins: 25, onlineRouting: true, fallbackHotelName: '' };

    const dayLabel = document.getElementById('hotel-schedule-day-radio-label');
    if (dayLabel) dayLabel.textContent = `僅套用 Day ${uiState.activeDay}`;

    const summaryEl = document.getElementById('hotel-schedule-voucher-summary');
    if (summaryEl) {
      if (hotelVouchers.length > 0) {
        const names = hotelVouchers.map((v) => `${v.hotelName || '住宿'}（${v.date || '?'}→${v.endDate || '?'}）`).join('、');
        summaryEl.textContent = `✓ 已從憑證夾偵測到 ${hotelVouchers.length} 筆住宿：${names}；未涵蓋日期將使用下方占位名稱。`;
      } else {
        summaryEl.textContent = '目前憑證夾尚無酒店預訂，將自動建立「酒店（待定）」占位並計入往返車程，日後訂好酒店可隨時更新。';
      }
    }

    const fallbackInput = document.getElementById('hotel-schedule-fallback-name');
    if (fallbackInput) {
      fallbackInput.value = prefs.fallbackHotelName || fallbackInput.value.trim() || '酒店（待定）';
    }
    const breakfastCb = document.getElementById('hotel-schedule-includes-breakfast');
    if (breakfastCb) {
      const hasExistingBreakfastSpot = (trip.itinerary || []).some((s) => s?.hotelRole === 'breakfast');
      breakfastCb.checked = hasExistingBreakfastSpot || hotelVouchers.some((v) => Boolean(v.includesBreakfast));
    }

    const paceEl = document.getElementById('hotel-schedule-pace');
    if (paceEl) paceEl.value = prefs.pace;
    const checkinBufEl = document.getElementById('hotel-schedule-checkin-buffer');
    if (checkinBufEl) checkinBufEl.value = String(prefs.checkinBufferMins);
    const travelModeEl = document.getElementById('hotel-schedule-travel-mode');
    if (travelModeEl) travelModeEl.value = prefs.travelMode;
    const fallbackTravelEl = document.getElementById('hotel-schedule-fallback-travel');
    if (fallbackTravelEl) fallbackTravelEl.value = String(prefs.fallbackTravelMins);
    const onlineRoutingEl = document.getElementById('hotel-schedule-online-routing');
    if (onlineRoutingEl) {
      onlineRoutingEl.checked =
        typeof trip.schedulePrefs?.onlineRouting === 'boolean'
          ? prefs.onlineRouting
          : window.TravelMapCore?.isOnlineRoutingEnabled?.() ?? prefs.onlineRouting;
    }

    modal.classList.remove('hidden');
    modal.classList.add('flex');
  }

  function closeHotelScheduleModal() {
    const modal = document.getElementById('hotel-schedule-modal');
    if (!modal) return;
    modal.classList.add('hidden');
    modal.classList.remove('flex');
  }

  // -------------------- A. ITINERARY --------------------
  function getDayVoucherItems(trip, dayNumber) {
    const dayIso = getIsoDateForDay(dayNumber);
    const vouchers = Array.isArray(trip.vouchers) ? trip.vouchers : [];
    if (!dayIso || vouchers.length === 0) return [];

    const matched = [];
    for (const v of vouchers) {
      if (v.type === 'hotel') {
        const hasQr = Array.isArray(v.images) && v.images.length > 0;
        if (v.date === dayIso) {
          matched.push({
            voucherId: v.id,
            leg: 'outbound',
            kind: 'hotel_checkin',
            icon: '🏨',
            tag: '今日入住',
            time: v.startTime || '15:00',
            label: v.hotelName || '酒店住宿',
            ref: v.bookingRef || '',
            detail: [v.roomType, v.address].filter(Boolean).join(' · '),
            hasQr,
          });
        } else if (v.endDate && v.endDate === dayIso) {
          matched.push({
            voucherId: v.id,
            leg: 'outbound',
            kind: 'hotel_checkout',
            icon: '🏨',
            tag: '今日退房',
            time: v.endTime || '11:00',
            label: v.hotelName || '酒店住宿',
            ref: v.bookingRef || '',
            detail: v.address || '',
            hasQr,
          });
        } else if (v.date && v.endDate && v.date < dayIso && v.endDate > dayIso) {
          matched.push({
            voucherId: v.id,
            leg: 'outbound',
            kind: 'hotel_stay',
            icon: '🏨',
            tag: '今晚續住',
            time: '',
            label: v.hotelName || '酒店住宿',
            ref: v.bookingRef || '',
            detail: v.address || '',
            hasQr,
          });
        }
      } else if (v.type === 'flight' || v.type === 'train') {
        const icon = v.type === 'flight' ? '✈️' : '🚂';
        const isRT = v.tripMode === 'roundtrip' && v.returnLeg;
        if (v.date === dayIso) {
          const route = [v.origin, v.destination].filter(Boolean).join(' ➔ ');
          const title = [v.codeNumber, route].filter(Boolean).join(' ');
          matched.push({
            voucherId: v.id,
            leg: 'outbound',
            kind: 'transport',
            icon,
            tag: isRT ? (v.type === 'flight' ? '去程航班' : '去程車次') : (v.type === 'flight' ? '航班' : '車次'),
            time: v.startTime || '',
            label: title || '交通票券',
            ref: v.bookingRef || '',
            detail: [v.terminal, v.seat ? `座位 ${v.seat}` : ''].filter(Boolean).join(' · '),
            hasQr: Array.isArray(v.images) && v.images.length > 0,
            codeNumber: v.codeNumber || '',
          });
        }
        if (isRT && v.returnLeg.date === dayIso) {
          const ret = v.returnLeg;
          const retOrigin = ret.origin || v.destination;
          const retDest = ret.destination || v.origin;
          const route = [retOrigin, retDest].filter(Boolean).join(' ➔ ');
          const title = [ret.codeNumber, route].filter(Boolean).join(' ');
          matched.push({
            voucherId: v.id,
            leg: 'return',
            kind: 'transport',
            icon,
            tag: v.type === 'flight' ? '回程航班' : '回程車次',
            time: ret.startTime || '',
            label: title || '回程交通票券',
            ref: v.bookingRef || '',
            detail: [ret.terminal, ret.seat ? `座位 ${ret.seat}` : ''].filter(Boolean).join(' · '),
            hasQr: Array.isArray(ret.images) && ret.images.length > 0,
            codeNumber: ret.codeNumber || '',
          });
        }
      } else if (v.date === dayIso) {
        matched.push({
          voucherId: v.id,
          leg: 'outbound',
          kind: 'ticket',
          icon: '🎟️',
          tag: '門票憑證',
          time: v.startTime || '',
          label: v.ticketTitle || '門票憑證',
          ref: v.bookingRef || '',
          detail: v.venue || '',
          hasQr: Array.isArray(v.images) && v.images.length > 0,
        });
      }
    }
    return matched;
  }

  function matchDayVouchersToSpots(spots, dayVouchers) {
    const bySpotId = new Map();
    const unmatched = [];
    if (!Array.isArray(dayVouchers) || dayVouchers.length === 0) return { bySpotId, unmatched };
    if (!Array.isArray(spots) || spots.length === 0) return { bySpotId, unmatched: dayVouchers };

    const attach = (spotId, item) => {
      if (!bySpotId.has(spotId)) bySpotId.set(spotId, []);
      bySpotId.get(spotId).push(item);
    };

    for (const item of dayVouchers) {
      let targetSpot = null;

      // 1. Direct voucherId link
      targetSpot = spots.find(
        (s) => s.voucherId === item.voucherId && (!s.voucherLeg || s.voucherLeg === item.leg)
      );

      // 2. Hotel matching (check-in / check-out / staying)
      if (!targetSpot && item.kind.startsWith('hotel_')) {
        if (item.kind === 'hotel_checkin') {
          targetSpot =
            spots.find((s) => s.hotelRole === 'checkin' || (isHotelCategory(s.category) && /入住|check[\s-]*in/i.test(s.name || ''))) ||
            spots.find((s) => isHotelCategory(s.category));
        } else if (item.kind === 'hotel_checkout') {
          targetSpot =
            spots.find((s) => s.hotelRole === 'checkout' || (isHotelCategory(s.category) && /退房|check[\s-]*out/i.test(s.name || ''))) ||
            spots.find((s) => isHotelCategory(s.category));
        } else {
          targetSpot =
            spots.find((s) => s.hotelRole === 'return' || s.hotelRole === 'depart') ||
            spots.find((s) => isHotelCategory(s.category));
        }
      }

      // 3. Transport matching (codeNumber or category 交通/交通移動/辦理手續)
      if (!targetSpot && item.kind === 'transport') {
        if (item.codeNumber) {
          targetSpot = spots.find((s) => String(s.name || '').toUpperCase().includes(item.codeNumber.toUpperCase()));
        }
        if (!targetSpot) {
          targetSpot = spots.find(
            (s) =>
              isFlightOrTransitMoveCategory(s.category) ||
              isHubOrTransitCategory(s.category) ||
              isFlightOrIntercitySpot(s) ||
              ['交通', '交通移動', '辦理手續'].includes(s.category)
          );
        }
      }

      // 4. Ticket matching (title overlap)
      if (!targetSpot && item.kind === 'ticket') {
        const kw = String(item.label || '').slice(0, 4);
        if (kw) {
          targetSpot = spots.find((s) => String(s.name || '').includes(kw));
        }
      }

      if (targetSpot) {
        attach(targetSpot.id, item);
      } else {
        unmatched.push(item);
      }
    }

    return { bySpotId, unmatched };
  }

  function buildInlineVoucherCapsulesHtml(items) {
    if (!Array.isArray(items) || items.length === 0) return '';
    return `
      <div class="mt-2.5 flex flex-wrap gap-1.5">
        ${items
          .map(
            (m) => `
            <div class="inline-flex flex-wrap items-center gap-1.5 px-2.5 py-1 rounded-xl bg-forest-sage-soft/75 border border-forest-sage/25 text-[11px] text-ink max-w-full">
              <span>${m.icon}</span>
              <span class="px-1.5 py-0.5 rounded-md bg-cream-50 text-forest-sage-dark font-semibold text-[10px]">${escapeHtml(m.tag)}</span>
              ${m.time ? `<span class="font-mono font-semibold text-forest-sage-dark">${escapeHtml(m.time)}</span>` : ''}
              <span class="font-medium truncate max-w-[180px]">${escapeHtml(m.label)}</span>
              ${m.detail ? `<span class="text-ink-muted truncate max-w-[160px]">· ${escapeHtml(m.detail)}</span>` : ''}
              ${
                m.ref
                  ? `<button type="button" data-copy-day-ref="${escapeHtml(m.ref)}" title="點擊複製訂位代號" class="inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded-md bg-cream-50 hover:bg-forest-sage hover:text-white font-mono text-[10px] text-ink-muted border border-cream-300/80 transition-colors">
                      <span>${escapeHtml(m.ref)}</span>
                      <span>📋</span>
                    </button>`
                  : ''
              }
              ${
                m.hasQr
                  ? `<button type="button" data-open-inline-qr="${escapeHtml(m.voucherId)}" data-inline-qr-leg="${escapeHtml(m.leg || 'outbound')}" title="開啟高對比電子票券／QR Code" class="inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded-md bg-forest-sage hover:bg-forest-sage-dark text-white font-medium text-[10px] transition-colors">
                      <span>🔍 QR</span>
                    </button>`
                  : ''
              }
            </div>
          `
          )
          .join('')}
      </div>
    `;
  }

  function renderDayVouchersBar(trip, dayNumber, unmatchedItems = null) {
    const barEl = document.getElementById('itinerary-day-vouchers-bar');
    if (!barEl) return;

    const matched = Array.isArray(unmatchedItems) ? unmatchedItems : getDayVoucherItems(trip, dayNumber);
    if (matched.length === 0) {
      barEl.classList.add('hidden');
      barEl.innerHTML = '';
      return;
    }

    barEl.classList.remove('hidden');
    barEl.innerHTML = `
      <div class="flex items-center justify-between gap-2">
        <span class="text-xs font-semibold text-forest-sage-dark flex items-center gap-1.5">
          <span>🎫</span>
          <span>當日其他憑證與住宿提示（${matched.length}）</span>
        </span>
        <button
          type="button"
          data-jump-vouchers="true"
          class="text-[11px] font-medium text-forest-sage-dark hover:text-ink underline underline-offset-2 transition-colors"
        >
          查看憑證夾 →
        </button>
      </div>
      <div class="flex flex-wrap gap-2">
        ${matched
          .map(
            (m) => `
            <div class="inline-flex flex-wrap items-center gap-1.5 px-2.5 py-1.5 rounded-xl bg-cream-50/95 border border-forest-sage/25 text-xs text-ink">
              <span>${m.icon}</span>
              <span class="text-[10px] px-1.5 py-0.5 rounded-md bg-forest-sage-soft text-forest-sage-dark font-medium">${escapeHtml(m.tag)}</span>
              ${m.time ? `<span class="font-mono text-[11px] text-forest-sage-dark font-semibold">${escapeHtml(m.time)}</span>` : ''}
              <span class="font-medium">${escapeHtml(m.label)}</span>
              ${
                m.ref
                  ? `<button type="button" data-copy-day-ref="${escapeHtml(m.ref)}" title="點擊複製訂位代號" class="ml-0.5 inline-flex items-center gap-1 px-1.5 py-0.5 rounded-md bg-cream-200 hover:bg-forest-sage hover:text-white font-mono text-[11px] text-ink-muted transition-colors">
                      <span>${escapeHtml(m.ref)}</span>
                      <span class="text-[10px]">📋</span>
                    </button>`
                  : ''
              }
              ${
                m.hasQr
                  ? `<button type="button" data-open-inline-qr="${escapeHtml(m.voucherId)}" data-inline-qr-leg="${escapeHtml(m.leg || 'outbound')}" title="開啟高對比電子票券／QR Code" class="inline-flex items-center gap-0.5 px-2 py-0.5 rounded-md bg-forest-sage hover:bg-forest-sage-dark text-white font-medium text-[11px] transition-colors">
                      <span>🔍 QR</span>
                    </button>`
                  : ''
              }
            </div>
          `
          )
          .join('')}
      </div>
    `;
  }

  function renderDayHealthBar(trip, spots) {
    const barEl = document.getElementById('itinerary-health-bar');
    if (!barEl) return;
    const health = window.TravelRouting?.evaluateDayScheduleHealth?.(spots, trip);
    if (!health || health.status === 'empty') {
      barEl.className = 'hidden';
      barEl.innerHTML = '';
      return;
    }

    const pacePillClass = health.isOvertime
      ? 'bg-forest-rose-soft text-forest-rose-dark border-forest-rose/35'
      : 'bg-cream-100 text-ink-muted border-cream-300/80 hover:border-forest-sage/50';
    const pacePill = `
      <button
        type="button"
        data-open-hotel-from-health
        title="點擊調整旅行節奏、緩衝與車程參數"
        class="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-medium border transition-colors ${pacePillClass}"
      >
        <span>⏱️ ${escapeHtml(health.paceMeta.label)} · ${escapeHtml(health.spanHoursText)}h / ${escapeHtml(String(health.paceMeta.maxHours))}h</span>
      </button>
    `;

    const missingPill =
      health.missingCoordsCount > 0
        ? `
          <button
            type="button"
            data-goto-geocode-from-health
            title="前往「地圖探索」分頁補齊未定位景點的座標"
            class="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-medium bg-cream-100 text-ink-muted border border-cream-300/80 hover:border-forest-sage/50 hover:text-ink transition-colors"
          >
            <span>📍 ${health.missingCoordsCount} 站未定位 →</span>
          </button>
        `
        : '';

    const closedConflicts = Array.isArray(health.closedDayConflicts) ? health.closedDayConflicts : [];
    const movableClosed = closedConflicts.filter((c) => Number.isInteger(c.altDay));
    const closedFixPill =
      movableClosed.length > 0
        ? `
          <button
            type="button"
            data-fix-closed-days
            title="${escapeHtml(movableClosed.map((c) => `${c.spotName}（${c.weekdayLabel}公休 → 建議 Day ${c.altDay}）`).join('；'))}"
            class="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-semibold bg-forest-rose-soft text-forest-rose-dark border border-forest-rose/35 hover:brightness-95 transition-all"
          >
            <span>🚫 ${movableClosed.length} 站公休 · 一鍵移日 →</span>
          </button>
        `
        : '';

    const autoFixPill = health.hasOverlapOrOvertime
      ? `
        <button
          type="button"
          data-autofix-schedule
          title="自動壓縮彈性景點停留時間以消除時間重疊與超時（支援一鍵復原）"
          class="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-semibold bg-forest-sage-soft text-forest-sage-dark border border-forest-sage/35 hover:bg-forest-sage hover:text-white transition-all"
        >
          <span>🪄 一鍵微調停留</span>
        </button>
      `
      : '';

    let statusPill = '';
    if (health.warnings.length > 0) {
      statusPill = `
        <button
          type="button"
          data-open-optimize-from-health
          title="${escapeHtml(health.warnings.join('；'))}"
          class="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-semibold bg-forest-ochre-soft text-forest-ochre-dark border border-forest-ochre/35 hover:brightness-95 transition-all"
        >
          <span>⚠️ ${health.warnings.length} 項提醒 · 檢視建議 →</span>
        </button>
      `;
    } else {
      statusPill = `
        <span class="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-medium bg-forest-sage-soft/75 text-forest-sage-dark border border-forest-sage/25">
          ✓ 排程節奏良好
        </span>
      `;
    }

    const rainSwap = window.TravelRouting?.getRainPlanBSuggestion?.(trip, uiState.activeDay) || null;
    const rainSwapPill = rainSwap
      ? `
        <button
          type="button"
          data-swap-rain-planb
          title="${escapeHtml(`預報${rainSwap.weatherLabel}${typeof rainSwap.precipProb === 'number' ? `（降雨 ${rainSwap.precipProb}%）` : ''}：一鍵將「${rainSwap.outdoorSpot.name}」與備案「${rainSwap.planBSpot.name}」互換`)}"
          class="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-semibold bg-forest-slate-soft text-forest-slate-dark border border-forest-slate/35 hover:brightness-95 transition-all"
        >
          <span>${escapeHtml(rainSwap.weatherIcon)} 降雨偏高 · 啟用備案 →</span>
        </button>
      `
      : '';

    const decomp = health.isOvertime
      ? window.TravelRouting?.findCrossDayDecompressionSuggestion?.(trip, uiState.activeDay) || null
      : null;
    const decompShortName = decomp?.spot?.name
      ? decomp.spot.name.length > 7
        ? `${decomp.spot.name.slice(0, 7)}…`
        : decomp.spot.name
      : '';
    const decompPill = decomp
      ? `
        <button
          type="button"
          data-decompress-day
          title="${escapeHtml(`將「${decomp.spot.name}」移至較寬鬆的 Day ${decomp.toDay}，預計減壓約 ${decomp.savedMins} 分鐘（支援復原）`)}"
          class="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-semibold bg-forest-ochre-soft text-forest-ochre-dark border border-forest-ochre/35 hover:brightness-95 transition-all"
        >
          <span>🧳 移「${escapeHtml(decompShortName)}」至 D${decomp.toDay} 減壓 →</span>
        </button>
      `
      : '';

    // 同一時間最多只顯示 1 個最高優先級行動膠囊，避免手機端橫向擁擠
    const primaryActionPill = closedFixPill || rainSwapPill || autoFixPill || decompPill || statusPill;

    barEl.className = 'flex flex-wrap items-center gap-1.5 px-1';
    barEl.innerHTML = `${pacePill}${missingPill}${primaryActionPill}`;
  }

  function renderItinerary() {
    window.TravelWeather?.refresh?.();
    const trip = getActiveTrip();
    const totalDays = getTripDays();
    const daySelectEl = document.getElementById('day-select-dropdown');
    const prevDayBtn = document.getElementById('btn-prev-day');
    const nextDayBtn = document.getElementById('btn-next-day');
    const timelineEl = document.getElementById('itinerary-timeline');

    const dayVouchers = getDayVoucherItems(trip, uiState.activeDay);

    // Populate Single-Row Day Dropdown with Whole-Trip Health Indicator (⚠️)
    if (daySelectEl) {
      let optsHtml = '';
      for (let d = 1; d <= totalDays; d++) {
        const dayAllSpots = getSortedDaySpots(d, trip);
        const count = dayAllSpots.length;
        const dateLabel = getDateForDay(d);
        const dayHealth =
          count > 0 ? window.TravelRouting?.evaluateDayScheduleHealth?.(dayAllSpots, trip) : null;
        const hasWarn = dayHealth?.status === 'warn';
        const label = `Day ${d}${dateLabel ? ` · ${dateLabel}` : ''}${count > 0 ? ` (${count})` : ''}${hasWarn ? ' ⚠️' : ''}`;
        optsHtml += `<option value="${d}" ${d === uiState.activeDay ? 'selected' : ''}>${escapeHtml(label)}</option>`;
      }
      daySelectEl.innerHTML = optsHtml;
      daySelectEl.value = String(uiState.activeDay);
    }
    if (prevDayBtn) prevDayBtn.disabled = uiState.activeDay <= 1;
    if (nextDayBtn) nextDayBtn.disabled = uiState.activeDay >= totalDays;

    // Heading (if present)
    const headingEl = document.getElementById('current-day-heading');
    if (headingEl) {
      const activeDateStr = getDateForDay(uiState.activeDay);
      headingEl.textContent = activeDateStr
        ? `Day ${uiState.activeDay}・${activeDateStr}`
        : `Day ${uiState.activeDay}`;
    }

    // Spots for current day sorted by manual order / time
    const spots = getSortedDaySpots(uiState.activeDay, trip);
    const { bySpotId: vouchersBySpotId, unmatched: unmatchedDayVouchers } = matchDayVouchersToSpots(spots, dayVouchers);
    renderDayVouchersBar(trip, uiState.activeDay, unmatchedDayVouchers);
    renderDayHealthBar(trip, spots);

    const completedCount = spots.filter((s) => Boolean(s.completed)).length;
    const remainingCount = spots.length - completedCount;
    const filterActive = uiState.itineraryFilter === 'incomplete';
    const countBtn = document.getElementById('current-day-count');
    if (countBtn) {
      if (spots.length === 0) {
        countBtn.textContent = '0 個行程';
        countBtn.setAttribute('aria-pressed', 'false');
        countBtn.title = '本日尚無行程';
        countBtn.className =
          'text-xs px-3 py-1 rounded-full bg-cream-200 text-ink-muted border border-transparent font-medium shrink-0';
      } else if (filterActive) {
        countBtn.textContent = `僅看未完成（剩 ${remainingCount} 項）✕`;
        countBtn.setAttribute('aria-pressed', 'true');
        countBtn.title = '目前僅顯示未完成行程，點擊恢復顯示全部';
        countBtn.className =
          'text-xs px-3 py-1 rounded-full bg-forest-sage-soft text-forest-sage-dark border border-forest-sage/35 hover:bg-forest-sage hover:text-white transition-colors font-medium shrink-0 cursor-pointer';
      } else {
        countBtn.textContent = `已完成 ${completedCount} / ${spots.length} 個行程`;
        countBtn.setAttribute('aria-pressed', 'false');
        countBtn.title = '點擊切換：僅看未完成行程';
        countBtn.className =
          'text-xs px-3 py-1 rounded-full bg-cream-200 hover:bg-forest-sage-soft text-ink-muted hover:text-forest-sage-dark border border-transparent hover:border-forest-sage/25 transition-colors font-medium shrink-0 cursor-pointer';
      }
    }

    if (spots.length === 0) {
      timelineEl.className = 'relative';
      timelineEl.innerHTML = `
        <div class="text-center py-12 px-4 rounded-2xl bg-cream-100/70 border border-dashed border-cream-300 space-y-3">
          <div class="w-12 h-12 mx-auto rounded-2xl bg-forest-sage-soft flex items-center justify-center text-forest-sage-dark">
            <svg class="w-6 h-6" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round">
              <path d="M21 10c0 7-9 13-9 13s-9-6-9-13a9 9 0 0 1 18 0z" />
              <circle cx="12" cy="10" r="3" />
            </svg>
          </div>
          <div>
            <p class="font-serif text-base text-ink font-medium">Day ${uiState.activeDay} 還沒有安排行程</p>
            <p class="text-xs text-ink-muted mt-1">點擊右上角「新增行程景點」，開始勾勒今天的旅行風景</p>
          </div>
        </div>
      `;
      return;
    }

    const displaySpots = filterActive ? spots.filter((s) => !s.completed) : spots;
    if (displaySpots.length === 0) {
      timelineEl.className = 'relative';
      timelineEl.innerHTML = `
        <div class="text-center py-10 px-4 rounded-2xl bg-forest-sage-soft/45 border border-dashed border-forest-sage/35 space-y-3">
          <div class="w-11 h-11 mx-auto rounded-2xl bg-forest-sage-soft flex items-center justify-center text-forest-sage-dark text-lg">✓</div>
          <div>
            <p class="font-serif text-base text-ink font-medium">Day ${uiState.activeDay} 的行程已全部完成</p>
            <p class="text-xs text-ink-muted mt-1">目前為「僅看未完成」檢視，共已完成 ${spots.length} 個行程</p>
          </div>
          <button
            type="button"
            data-reset-itinerary-filter
            class="inline-flex items-center gap-1 px-3.5 py-1.5 rounded-xl text-xs font-medium bg-cream-50 hover:bg-forest-sage text-forest-sage-dark hover:text-white border border-forest-sage/30 transition-colors"
          >
            顯示全部行程
          </button>
        </div>
      `;
      return;
    }

    let upNextSpotId = null;
    let upNextState = '';
    const activeDayIso = getIsoDateForDay(uiState.activeDay);
    if (activeDayIso) {
      const now = new Date();
      const todayIso = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`;
      if (activeDayIso === todayIso) {
        const nowMins = now.getHours() * 60 + now.getMinutes();
        for (const s of displaySpots) {
          if (s.completed || isPlanBSpot(s)) continue;
          const sStart = parseTimeToMinutes(s.time);
          if (sStart === null) continue;
          const sStay = window.TravelRouting?.parseStayMinutes
            ? window.TravelRouting.parseStayMinutes(s, trip)
            : (normalizeDurationMins(s.durationMins) ?? 60);
          if (nowMins >= sStart && nowMins < sStart + sStay) {
            upNextSpotId = s.id;
            upNextState = 'now';
            break;
          }
          if (sStart > nowMins) {
            upNextSpotId = s.id;
            upNextState = 'next';
            break;
          }
        }
      }
    }

    timelineEl.className = 'relative space-y-4 timeline-rail';
    timelineEl.innerHTML = displaySpots
      .map((spot, idx) => {
        const meta = getSpotCategoryMeta(spot.category);
        const isCompleted = Boolean(spot.completed);
        const isUpNext = Boolean(upNextSpotId && spot.id === upNextSpotId);
        const needsLoc = spotNeedsLocation(spot);
        const isIntercityCard = isFlightOrIntercitySpot(spot);
        const showIntercityLocation =
          isIntercityCard && Boolean(spot.location) && !isLocationRedundantWithTitle(spot.name, spot.location);
        const prevSpot = idx > 0 ? displaySpots[idx - 1] : null;
        const hasTimeInversion = prevSpot && isTimeEarlier(spot.time, prevSpot.time);
        const isZeroStayHotelBoundary =
          spot.hotelRole === 'depart' ||
          spot.hotelRole === 'return' ||
          (isHotelCategory(spot.category) &&
            /^(?:🏨\s*)?(?:從.+出發|从.+出发|出發酒店|出发酒店|返回|回酒店|回飯店|回民宿|回住宿)/.test(
              String(spot.name || '').trim()
            ));
        const explicitDurationMins = isZeroStayHotelBoundary ? null : normalizeDurationMins(spot.durationMins);
        const curStartMins = parseTimeToMinutes(spot.time);
        const timeRangeLabel =
          explicitDurationMins && curStartMins !== null
            ? `${escapeHtml(spot.time)} – ${formatExactMinutesToTime(curStartMins + explicitDurationMins, true)}`
            : escapeHtml(spot.time || '--:--');
        const durationBadgeText = explicitDurationMins ? formatDurationBadgeText(explicitDurationMins) : '';
        let hasFixedConflict = false;
        if (prevSpot && spot.isFixed === true && curStartMins !== null) {
          const prevStart = parseTimeToMinutes(prevSpot.time);
          if (prevStart !== null) {
            const prevLeave = prevStart + (normalizeDurationMins(prevSpot.durationMins) || 0);
            const prevTravel = getConfiguredTravelMinutesBetween(prevSpot, spot, trip);
            if (prevLeave + prevTravel > curStartMins) {
              hasFixedConflict = true;
            }
          }
        }
        const nextSpot = displaySpots[idx + 1];
        const skipLeg = nextSpot ? shouldSkipIntracityLeg(spot, nextSpot) : true;
        const legBadgeHtml =
          nextSpot && needsLoc && spotNeedsLocation(nextSpot) && !skipLeg
            ? hasValidCoords(spot) && hasValidCoords(nextSpot)
              ? buildLegBadgeHtml(spot, nextSpot)
              : buildNoCoordTransitConnectorHtml(spot)
            : '';

        const safeSpotId = escapeHtml(spot.id);
        let closedDayChipHtml = '';
        if (window.TravelRouting?.isSpotClosedOnDay?.(spot, uiState.activeDay, trip)) {
          const wd = window.TravelRouting?.getWeekdayForTripDay?.(uiState.activeDay, trip);
          const wdNames = ['日', '一', '二', '三', '四', '五', '六'];
          const wdLabel = wd !== null && wd !== undefined ? `週${wdNames[wd]}` : '當日';
          const alt = window.TravelRouting?.findOpenAlternativeDay?.(spot, uiState.activeDay, trip);
          if (alt && Number.isInteger(alt.day)) {
            closedDayChipHtml = `<button type="button" data-move-closed-spot="${safeSpotId}" data-target-day="${alt.day}" title="點擊一鍵移至有營業的 Day ${alt.day}${alt.weekdayLabel ? `（${alt.weekdayLabel}）` : ''}並自動找順路插位" class="inline-flex items-center gap-1 text-[10px] px-2 py-0.5 rounded-full bg-forest-rose text-white font-semibold hover:brightness-95 transition-all">🚫 ${escapeHtml(wdLabel)}公休 · 移至 Day ${alt.day} →</button>`;
          } else {
            closedDayChipHtml = `<span class="inline-flex items-center gap-1 text-[10px] px-2 py-0.5 rounded-full bg-forest-rose-soft text-forest-rose-dark border border-forest-rose/35 font-semibold" title="此景點逢${escapeHtml(wdLabel)}公休">🚫 ${escapeHtml(wdLabel)}公休</span>`;
          }
        }

        let advanceBookingChipHtml = '';
        if (trip.reminders?.advanceBookingEnabled !== false && window.TravelReminders?.computeSpotAdvanceBookingState) {
          const adv = window.TravelReminders.computeSpotAdvanceBookingState(trip, spot);
          if (adv) {
            const timeSuffix = adv.bookingOpenTime ? ` ${adv.bookingOpenTime}` : '';
            if (adv.diffToOpen === 0) {
              advanceBookingChipHtml = `<span class="inline-flex items-center gap-1 text-[10px] px-2 py-0.5 rounded-full bg-forest-rose text-white font-semibold" title="今日開放預約（提前 ${adv.advanceBookingDays} 天）">🔥 今日開放預約${adv.bookingOpenTime ? `（${escapeHtml(adv.bookingOpenTime)}）` : ''}</span>`;
            } else if (adv.diffToOpen < 0) {
              advanceBookingChipHtml = `<span class="inline-flex items-center gap-1 text-[10px] px-2 py-0.5 rounded-full bg-forest-rose-soft text-forest-rose-dark border border-forest-rose/35 font-semibold" title="已於 ${escapeHtml(adv.openLabel)} 開放預約，尚未標記已預訂">⚠️ 已開放預約・待預訂</span>`;
            } else {
              const cls =
                adv.diffToOpen <= 2
                  ? 'bg-forest-ochre-soft text-forest-ochre-dark border border-forest-ochre/35 font-semibold'
                  : 'bg-cream-200/80 text-ink-muted border border-cream-300 font-medium';
              advanceBookingChipHtml = `<span class="inline-flex items-center gap-1 text-[10px] px-2 py-0.5 rounded-full ${cls}" title="提前 ${adv.advanceBookingDays} 天開放預約">⏰ ${adv.diffToOpen}天後開放預約（${escapeHtml(adv.openLabel)}${escapeHtml(timeSuffix)}）</span>`;
            }
          }
        }

        const secondaryChipsHtml = [
          closedDayChipHtml,
          advanceBookingChipHtml,
          buildBookingStatusBadgeHtml(spot.bookingStatus, spot.costSplitNote),
          spot.cutoffAlert || spot.closingNote
            ? `<span class="inline-flex items-center gap-1 text-[10px] px-2 py-0.5 rounded-full bg-forest-rose-soft text-forest-rose-dark border border-forest-rose/25" title="關門／截止提醒">⏳ ${escapeHtml(spot.cutoffAlert || spot.closingNote)}</span>`
            : '',
          spot.alertNote
            ? `<span class="inline-flex items-center gap-1 text-[10px] px-2 py-0.5 rounded-full bg-forest-ochre-soft text-forest-ochre-dark border border-forest-ochre/30 font-medium" title="重點提醒">※ ${escapeHtml(spot.alertNote)}</span>`
            : '',
          spot.parkingInfo
            ? `<span class="inline-flex items-center gap-1 text-[10px] px-2 py-0.5 rounded-full bg-forest-slate-soft text-forest-slate-dark border border-forest-slate/25" title="停車資訊">🅿️ ${escapeHtml(spot.parkingInfo)}</span>`
            : '',
          spot.tollInfo
            ? `<span class="inline-flex items-center gap-1 text-[10px] px-2 py-0.5 rounded-full bg-forest-slate-soft text-forest-slate-dark border border-forest-slate/25" title="過路費／油費備忘">🛣️ ${escapeHtml(spot.tollInfo)}</span>`
            : '',
        ]
          .filter(Boolean)
          .join('');
        return `
          <article class="relative pl-9 sm:pl-12 group min-w-0 ${isPlanBSpot(spot) ? 'opacity-80' : ''}" data-spot-card="${safeSpotId}"${isUpNext ? ` data-up-next-spot="${upNextState}"` : ''}>
            <!-- Timeline Dot -->
            <div class="absolute left-[7px] sm:left-[11px] top-4 w-[18px] h-[18px] rounded-full ${isCompleted ? 'bg-forest-sage border-2 border-forest-sage text-white' : isUpNext ? 'bg-forest-sage-soft border-2 border-forest-sage ring-2 ring-forest-sage/25' : 'bg-cream-50 border-2 border-cream-300'} flex items-center justify-center z-10 transition-colors">
              ${isCompleted ? '<span class="text-[10px] font-bold leading-none">✓</span>' : `<span class="w-2.5 h-2.5 rounded-full ${meta.dot}"></span>`}
            </div>

            <!-- Card -->
            <div class="rounded-2xl ${isCompleted ? 'bg-forest-sage-soft/35 border-forest-sage/30' : isUpNext ? 'bg-cream-50 border-forest-sage/60 ring-2 ring-forest-sage/20 shadow-xs' : 'bg-cream-100/65 hover:bg-cream-100 border-cream-300/80'} border p-3.5 sm:p-4 transition-all">
              <!-- Tier 1: Compact Meta Row (Drag + Checkbox + Time + Category) & Actions -->
              <div class="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
                <div class="flex flex-wrap items-center gap-1.5 min-w-0 flex-1">
                  <button
                    type="button"
                    data-spot-drag-handle="${safeSpotId}"
                    title="按住拖曳調整當日順序"
                    aria-label="拖曳調整「${escapeHtml(spot.name)}」順序"
                    class="spot-drag-handle inline-flex items-center justify-center w-6 h-7 rounded-lg text-ink-light hover:text-forest-sage-dark hover:bg-forest-sage-soft/80 transition-colors shrink-0"
                  >
                    <svg class="w-3.5 h-3.5" viewBox="0 0 16 16" fill="currentColor" aria-hidden="true">
                      <circle cx="5.5" cy="3.5" r="1.2" />
                      <circle cx="10.5" cy="3.5" r="1.2" />
                      <circle cx="5.5" cy="8" r="1.2" />
                      <circle cx="10.5" cy="8" r="1.2" />
                      <circle cx="5.5" cy="12.5" r="1.2" />
                      <circle cx="10.5" cy="12.5" r="1.2" />
                    </svg>
                  </button>
                  <input
                    type="checkbox"
                    data-toggle-spot-completed="${safeSpotId}"
                    ${isCompleted ? 'checked' : ''}
                    title="${isCompleted ? '取消完成標記' : '標記為完成'}"
                    aria-label="標記「${escapeHtml(spot.name)}」為完成"
                    class="forest-checkbox shrink-0 cursor-pointer"
                  />
                  <span class="font-mono text-xs font-semibold px-2 py-0.5 rounded-lg bg-cream-50 border border-cream-300 ${isCompleted ? 'text-ink-muted' : 'text-ink'}">
                    ${timeRangeLabel}${durationBadgeText ? `<span class="font-sans font-normal text-[10px] text-ink-muted ml-1">· ${escapeHtml(durationBadgeText)}</span>` : ''}
                  </span>
                  <span class="text-[11px] font-medium px-2 py-0.5 rounded-full ${meta.bg} ${meta.text}">
                    ${escapeHtml(spot.category || '景點體驗')}
                  </span>
                  ${
                    isUpNext
                      ? `<span class="inline-flex items-center gap-0.5 text-[10px] font-semibold px-2 py-0.5 rounded-full bg-forest-sage text-white shadow-xs">${upNextState === 'now' ? '🟢 進行中' : '✨ 下一站'}</span>`
                      : ''
                  }
                  ${
                    spot.mealType
                      ? `<span class="text-[10px] font-medium px-2 py-0.5 rounded-full bg-forest-ochre-soft text-forest-ochre-dark border border-forest-ochre/25">🍽️ ${escapeHtml(spot.mealType)}</span>`
                      : ''
                  }
                  ${
                    spot.isFixed === true
                      ? '<span class="inline-flex items-center text-[10px] px-1.5 py-0.5 rounded-full bg-cream-200 text-ink-muted font-medium" title="固定時間：自動順推與排順路時不移動">🔒 固定</span>'
                      : ''
                  }
                  ${
                    isPlanBSpot(spot)
                      ? '<span class="inline-flex items-center gap-0.5 text-[10px] px-2 py-0.5 rounded-full bg-cream-200 text-ink-muted border border-dashed border-ink-light font-medium" title="備案行程：不計入主線路線與順推">🔄 Plan B</span>'
                      : ''
                  }
                </div>

                <!-- Actions: Reorder Up/Down + Photo + Expense + Edit + Delete -->
                <div class="flex flex-wrap items-center gap-1 sm:gap-0.5 pt-2 sm:pt-0 border-t border-cream-200/80 sm:border-t-0 shrink-0 sm:opacity-75 sm:group-hover:opacity-100 transition-opacity">
                  <button
                    type="button"
                    data-move-spot-up="${safeSpotId}"
                    title="上移"
                    ${idx === 0 ? 'disabled' : ''}
                    class="min-h-[36px] min-w-[36px] sm:min-h-0 sm:min-w-0 inline-flex items-center justify-center px-1.5 py-1 rounded-xl sm:rounded-lg text-xs sm:text-[11px] bg-cream-50/80 sm:bg-transparent border border-cream-300/70 sm:border-0 text-ink-muted hover:text-forest-sage-dark hover:bg-forest-sage-soft transition-colors disabled:opacity-30 disabled:pointer-events-none"
                  >
                    ▲
                  </button>
                  <button
                    type="button"
                    data-move-spot-down="${safeSpotId}"
                    title="下移"
                    ${idx === displaySpots.length - 1 ? 'disabled' : ''}
                    class="min-h-[36px] min-w-[36px] sm:min-h-0 sm:min-w-0 inline-flex items-center justify-center px-1.5 py-1 rounded-xl sm:rounded-lg text-xs sm:text-[11px] bg-cream-50/80 sm:bg-transparent border border-cream-300/70 sm:border-0 text-ink-muted hover:text-forest-sage-dark hover:bg-forest-sage-soft transition-colors disabled:opacity-30 disabled:pointer-events-none"
                  >
                    ▼
                  </button>
                  ${
                    spot.refImageRef
                      ? `<button
                          type="button"
                          data-view-spot-ref="${safeSpotId}"
                          title="檢視景點參考圖／截圖"
                          class="min-h-[36px] min-w-[36px] sm:min-h-0 sm:min-w-0 inline-flex items-center justify-center p-1.5 rounded-xl sm:rounded-lg bg-cream-50/80 sm:bg-transparent border border-cream-300/70 sm:border-0 text-ink-muted hover:text-forest-sage-dark hover:bg-forest-sage-soft transition-colors text-sm sm:text-xs leading-none"
                        >
                          📷
                        </button>`
                      : ''
                  }
                  <button
                    type="button"
                    data-spot-expense="${safeSpotId}"
                    title="以此項目快速記帳"
                    class="min-h-[36px] min-w-[36px] sm:min-h-0 sm:min-w-0 inline-flex items-center justify-center p-1.5 rounded-xl sm:rounded-lg bg-cream-50/80 sm:bg-transparent border border-cream-300/70 sm:border-0 text-ink-muted hover:text-forest-ochre-dark hover:bg-forest-ochre-soft transition-colors text-sm sm:text-xs leading-none"
                  >
                    💰
                  </button>
                  ${
                    !isPlanBSpot(spot) && spot.time
                      ? `<div class="relative inline-flex">
                          <button
                            type="button"
                            data-toggle-shift-menu="${safeSpotId}"
                            title="旅途中現場順延／提前後續行程時間"
                            aria-label="現場順延或提前時間"
                            class="min-h-[36px] min-w-[36px] sm:min-h-0 sm:min-w-0 inline-flex items-center justify-center p-1.5 rounded-xl sm:rounded-lg bg-cream-50/80 sm:bg-transparent border border-cream-300/70 sm:border-0 text-ink-muted hover:text-forest-sage-dark hover:bg-forest-sage-soft transition-colors text-sm sm:text-xs leading-none"
                          >
                            ⏱️
                          </button>
                          <div
                            data-shift-menu="${safeSpotId}"
                            class="hidden absolute right-0 top-full mt-1 z-30 w-36 rounded-2xl bg-cream-50 border border-cream-300 shadow-lg p-1.5 space-y-1 text-left"
                          >
                            <div class="px-2 py-0.5 text-[10px] font-semibold text-ink-muted">從此站起順推</div>
                            <button type="button" data-shift-spot="${safeSpotId}" data-shift-delta="15" class="w-full text-left px-2.5 py-1.5 rounded-xl text-xs font-medium text-ink hover:bg-forest-sage-soft hover:text-forest-sage-dark transition-colors">⏳ 順延 +15 分</button>
                            <button type="button" data-shift-spot="${safeSpotId}" data-shift-delta="30" class="w-full text-left px-2.5 py-1.5 rounded-xl text-xs font-medium text-ink hover:bg-forest-sage-soft hover:text-forest-sage-dark transition-colors">⏳ 順延 +30 分</button>
                            <button type="button" data-shift-spot="${safeSpotId}" data-shift-delta="-15" class="w-full text-left px-2.5 py-1.5 rounded-xl text-xs font-medium text-ink hover:bg-forest-sage-soft hover:text-forest-sage-dark transition-colors">⚡ 提前 -15 分</button>
                            <button type="button" data-shift-spot="${safeSpotId}" data-shift-delta="now" class="w-full text-left px-2.5 py-1.5 rounded-xl text-xs font-medium text-forest-sage-dark hover:bg-forest-sage-soft transition-colors border-t border-cream-200 pt-1.5">🕒 依現在重算</button>
                          </div>
                        </div>`
                      : ''
                  }
                  ${
                    totalDays > 1
                      ? `<select
                          data-quick-move-day="${safeSpotId}"
                          aria-label="快速改日"
                          title="快速移至其他天數"
                          class="min-h-[36px] sm:min-h-0 px-1.5 py-1 rounded-xl sm:rounded-lg text-[11px] font-medium bg-cream-50/80 sm:bg-cream-50 border border-cream-300/70 text-ink-muted hover:text-forest-sage-dark hover:border-forest-sage/50 focus:outline-none focus:border-forest-sage cursor-pointer transition-colors"
                        >${Array.from({ length: totalDays }, (_, i) => {
                          const dNum = i + 1;
                          return `<option value="${dNum}"${Number(spot.day) === dNum ? ' selected' : ''}>D${dNum}</option>`;
                        }).join('')}</select>`
                      : ''
                  }
                  <button
                    type="button"
                    data-edit-spot="${safeSpotId}"
                    title="編輯景點"
                    class="min-h-[36px] min-w-[36px] sm:min-h-0 sm:min-w-0 inline-flex items-center justify-center p-1.5 rounded-xl sm:rounded-lg bg-cream-50/80 sm:bg-transparent border border-cream-300/70 sm:border-0 text-ink-muted hover:text-ink hover:bg-cream-200 transition-colors"
                  >
                    <svg class="w-4 h-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">
                      <path d="M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7" />
                      <path d="M18.5 2.5a2.121 2.121 0 0 1 3 3L12 15l-4 1 1-4 9.5-9.5z" />
                    </svg>
                  </button>
                  <button
                    type="button"
                    data-delete-spot="${safeSpotId}"
                    title="刪除景點"
                    class="ml-auto sm:ml-1 min-h-[36px] min-w-[36px] sm:min-h-0 sm:min-w-0 inline-flex items-center justify-center p-1.5 rounded-xl sm:rounded-lg bg-cream-50/80 sm:bg-transparent border border-forest-rose/30 sm:border-0 text-ink-muted hover:text-forest-rose-dark hover:bg-forest-rose-soft transition-colors"
                  >
                    <svg class="w-4 h-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">
                      <polyline points="3 6 5 6 21 6" />
                      <path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2" />
                    </svg>
                  </button>
                </div>
              </div>

              <!-- Tier 2: Unobstructed Spot Title & Critical Timing Warnings -->
              <div class="mt-2 flex flex-wrap items-baseline gap-x-2 gap-y-1">
                <h3 class="font-serif text-base sm:text-lg font-semibold leading-snug ${isCompleted ? 'line-through text-ink-muted' : 'text-ink'} transition-colors">
                  ${escapeHtml(spot.name)}
                </h3>
                ${
                  hasFixedConflict
                    ? '<span class="inline-flex items-center gap-0.5 text-[10px] px-2 py-0.5 rounded-full bg-forest-rose-soft text-forest-rose-dark border border-forest-rose/30 font-medium" title="前一站離開加交通時間已晚於此固定行程開始時間">⚠️ 與前段時間重疊</span>'
                    : ''
                }
                ${
                  hasTimeInversion
                    ? '<span class="inline-flex items-center gap-0.5 text-[10px] px-2 py-0.5 rounded-full bg-forest-ochre-soft text-forest-ochre-dark border border-forest-ochre/25" title="此景點時間早於上一個景點，僅提示不自動改動時間">⏰ 順序與時間不一致</span>'
                    : ''
                }
              </div>

              <!-- Tier 3: Optional Secondary Detail Chips (Booking / Cutoff / Alert / Parking / Toll) -->
              ${secondaryChipsHtml ? `<div class="mt-1.5 flex flex-wrap items-center gap-1.5">${secondaryChipsHtml}</div>` : ''}

              ${
                !needsLoc
                  ? spot.location
                    ? `<div class="mt-2.5 flex flex-wrap items-center gap-2 text-xs text-ink-muted">
                        <div class="flex items-center gap-1.5 min-w-0">
                          <span class="text-[11px] shrink-0">📝</span>
                          <span class="truncate">${escapeHtml(spot.location)}</span>
                        </div>
                      </div>`
                    : ''
                  : isIntercityCard
                  ? showIntercityLocation
                    ? `<div class="mt-2.5 flex flex-wrap items-center gap-2 text-xs text-ink-muted">
                        <div class="flex items-center gap-1.5 min-w-0">
                          <svg class="w-3.5 h-3.5 text-forest-slate-dark shrink-0" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">
                            <path d="M21 10c0 7-9 13-9 13s-9-6-9-13a9 9 0 0 1 18 0z" />
                            <circle cx="12" cy="10" r="3" />
                          </svg>
                          <span class="truncate">${escapeHtml(spot.location)}</span>
                        </div>
                      </div>`
                    : ''
                  : spot.location
                  ? `<div class="mt-2.5 flex flex-wrap items-center justify-between gap-2 text-xs text-ink-muted">
                      <div class="flex items-center gap-1.5 min-w-0">
                        <svg class="w-3.5 h-3.5 text-forest-slate-dark shrink-0" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">
                          <path d="M21 10c0 7-9 13-9 13s-9-6-9-13a9 9 0 0 1 18 0z" />
                          <circle cx="12" cy="10" r="3" />
                        </svg>
                        <span class="truncate">${escapeHtml(spot.location)}</span>
                        ${
                          !hasValidCoords(spot)
                            ? '<span class="text-[10px] px-1.5 py-0.5 rounded-md bg-forest-ochre-soft text-forest-ochre-dark shrink-0" title="此景點尚無經緯度，可至「地圖與靈感探索」點「補齊座標」">⚠️ 未定位</span>'
                            : ''
                        }
                      </div>
                      ${buildDualMapButtonsHtml(`${spot.name} ${spot.location}`, {
                        name: spot.name,
                        location: spot.location,
                        lat: spot.lat,
                        lon: spot.lon,
                      })}
                    </div>`
                  : `<div class="mt-2.5 flex flex-wrap items-center ${hasValidCoords(spot) ? 'justify-end' : 'justify-between'} gap-2">
                      ${
                        !hasValidCoords(spot)
                          ? '<span class="text-[10px] px-1.5 py-0.5 rounded-md bg-forest-ochre-soft text-forest-ochre-dark" title="此景點尚無經緯度，可至「地圖與靈感探索」點「補齊座標」">⚠️ 未定位</span>'
                          : ''
                      }
                      ${buildDualMapButtonsHtml(spot.name, {
                        name: spot.name,
                        location: spot.location,
                        lat: spot.lat,
                        lon: spot.lon,
                      })}
                    </div>`
              }

              ${buildInlineVoucherCapsulesHtml(vouchersBySpotId.get(spot.id))}
              ${
                spot.actualMeal
                  ? `<div class="mt-2.5 px-3 py-2 rounded-xl bg-forest-sage-soft/75 border border-forest-sage/30 text-xs text-ink flex flex-wrap items-center justify-between gap-2">
                      <div>
                        <span class="font-semibold text-forest-sage-dark">✅ 實際用餐：</span>
                        <span class="font-medium">${escapeHtml(spot.actualMeal)}</span>
                        <span class="text-[11px] text-ink-muted ml-1.5">（原預計：${escapeHtml(spot.name)}）</span>
                      </div>
                      <button
                        type="button"
                        data-spot-expense="${safeSpotId}"
                        class="inline-flex items-center gap-1 px-2 py-0.5 rounded-lg text-[11px] font-medium bg-cream-50 hover:bg-forest-ochre hover:text-white text-forest-ochre-dark border border-forest-ochre/30 transition-colors shrink-0"
                      >
                        💰 以實際餐點記帳
                      </button>
                    </div>`
                  : ''
              }
              ${
                spot.planB
                  ? `<div class="mt-2.5 px-3 py-2 rounded-xl bg-forest-slate-soft/65 border border-forest-slate/20 text-xs text-ink">
                      <span class="font-semibold text-forest-slate-dark">🔀 備選方案：</span>
                      <span>${escapeHtml(spot.planB)}</span>
                    </div>`
                  : ''
              }
              ${
                spot.notes
                  ? `<div class="mt-3 pl-3 border-l-2 border-forest-rose/60 text-xs sm:text-sm text-ink/85 leading-relaxed whitespace-pre-line">
                      ${escapeHtml(spot.notes)}
                    </div>`
                  : ''
              }
            </div>
          </article>
          ${legBadgeHtml}
        `;
      })
      .join('');
  }

  let optimizePreviewMatrix = null;
  let optimizePreviewReqId = 0;
  let optimizeModalMode = 'route';

  function getOptimizeModalMode() {
    return optimizeModalMode;
  }

  function syncOptimizeModeToggleUi() {
    const group = document.getElementById('optimize-action-mode-group');
    if (!group) return;
    group.querySelectorAll('[data-optimize-mode]').forEach((btn) => {
      const isActive = btn.dataset.optimizeMode === optimizeModalMode;
      btn.setAttribute('aria-pressed', isActive ? 'true' : 'false');
      btn.className = isActive
        ? 'min-h-[36px] px-2.5 py-1.5 rounded-xl text-xs font-semibold transition-all bg-forest-sage text-white shadow-sm'
        : 'min-h-[36px] px-2.5 py-1.5 rounded-xl text-xs font-medium transition-all text-ink-muted hover:text-ink hover:bg-cream-50';
    });
  }

  function setOptimizeModalMode(mode) {
    const next = mode === 'time_only' ? 'time_only' : 'route';
    optimizeModalMode = next;
    syncOptimizeModeToggleUi();
    renderOptimizeConfirmPreview();
  }

  function buildOptimizeRoutePreview(daySpots, startMode = 'auto', customStartId = '', trip = null, travelMatrix = null, mode = 'route') {
    const sourceList = Array.isArray(daySpots) ? daySpots : [];
    if (mode === 'time_only') {
      const finalOrder = sourceList.map((s) => ({ ...s }));
      const beforeById = new Map(sourceList.map((s, idx) => [s.id, { idx, time: s.time || '' }]));
      const diag = recalculateDayTimeline(finalOrder, trip);
      let totalKm = 0;
      for (let i = 1; i < finalOrder.length; i++) {
        const prev = finalOrder[i - 1];
        const cur = finalOrder[i];
        if (!shouldSkipIntracityLeg(prev, cur) && hasValidCoords(prev) && hasValidCoords(cur)) {
          totalKm += haversineKm(prev.lat, prev.lon, cur.lat, cur.lon);
        }
      }
      const anchorCount = finalOrder.filter((s) => isFixedTimeAnchor(s)).length;
      const missingCoordsCount = finalOrder.filter((s) => !hasValidCoords(s) && spotNeedsLocation(s) && !isFlightOrIntercitySpot(s)).length;
      let timeChangedCount = 0;
      finalOrder.forEach((s) => {
        const prev = beforeById.get(s.id);
        if (prev && (prev.time || '') !== (s.time || '')) timeChangedCount++;
      });
      return {
        finalOrder,
        totalKm,
        anchorCount,
        optimizedBlocks: 0,
        conflicts: Array.isArray(diag?.allWarnings) ? diag.allWarnings : [],
        missingCoordsCount,
        orderChanged: false,
        timeChangedCount,
        totalSpanMins: 0,
        paceMeta: { maxHours: 11, bufferMins: 10, label: '標準平衡' },
        beforeById,
        matrixUsed: false,
        timeWindowSpotCount: 0,
      };
    }

    if (window.TravelRouting?.planOptimizedDayRoute) {
      const plan = window.TravelRouting.planOptimizedDayRoute(sourceList, {
        startMode,
        customStartId,
        trip,
        travelMatrix,
      });
      let timeChangedCount = 0;
      if (plan?.finalOrder && plan?.beforeById instanceof Map) {
        plan.finalOrder.forEach((s) => {
          const prev = plan.beforeById.get(s.id);
          if (prev && (prev.time || '') !== (s.time || '')) timeChangedCount++;
        });
      }
      return { ...plan, timeChangedCount };
    }
    const finalOrder = sourceList.map((s) => ({ ...s }));
    recalculateDayTimeline(finalOrder, trip);
    return {
      finalOrder,
      totalKm: 0,
      anchorCount: 0,
      optimizedBlocks: 0,
      conflicts: [],
      missingCoordsCount: 0,
      orderChanged: false,
      timeChangedCount: 0,
      totalSpanMins: 0,
      paceMeta: { maxHours: 11, bufferMins: 10, label: '標準平衡' },
      beforeById: new Map(),
      matrixUsed: false,
      timeWindowSpotCount: 0,
    };
  }

  function renderOptimizeConfirmPreview() {
    const trip = getActiveTrip();
    const prefs = typeof getSchedulePrefs === 'function' ? getSchedulePrefs(trip) : { onlineRouting: true };
    const daySpots = getSortedDaySpots(uiState.activeDay, trip).filter((s) => !isPlanBSpot(s));
    const startModeBox = document.getElementById('optimize-start-mode-box');
    const startModeEl = document.getElementById('optimize-start-mode');
    const customWrap = document.getElementById('optimize-custom-start-wrap');
    const customSpotEl = document.getElementById('optimize-custom-start-spot');
    const summaryEl = document.getElementById('optimize-summary-bar');
    const conflictsEl = document.getElementById('optimize-conflicts-box');
    const metaEl = document.getElementById('optimize-preview-meta');
    const listEl = document.getElementById('optimize-preview-list');
    const confirmBtn = document.getElementById('btn-confirm-optimize-route');

    const isTimeOnly = optimizeModalMode === 'time_only';
    if (startModeBox) {
      startModeBox.classList.toggle('hidden', isTimeOnly);
    }

    const startMode = startModeEl?.value || 'auto';
    if (customWrap) {
      const isCustom = !isTimeOnly && startMode === 'custom';
      customWrap.classList.toggle('hidden', !isCustom);
      customWrap.classList.toggle('flex', isCustom);
    }
    const customStartId = customSpotEl?.value || '';

    const {
      finalOrder,
      totalKm,
      anchorCount,
      conflicts,
      missingCoordsCount,
      beforeById,
      matrixUsed,
      timeWindowSpotCount,
      orderChanged,
      timeChangedCount,
    } = buildOptimizeRoutePreview(daySpots, startMode, customStartId, trip, optimizePreviewMatrix, optimizeModalMode);

    if (confirmBtn) {
      confirmBtn.textContent = isTimeOnly ? '套用順推時間（保留次序）' : '套用順路建議';
    }

    if (summaryEl) {
      const distLabel = isTimeOnly ? '維持原序距離' : matrixUsed ? '實際路網估算' : '市內直線參考';
      summaryEl.innerHTML = `
        <div class="rounded-2xl bg-cream-100 border border-cream-300/80 px-2.5 py-2">
          <div class="text-[10px] text-ink-muted">行程站點</div>
          <div class="font-serif text-sm font-semibold text-ink mt-0.5">${finalOrder.length} 站</div>
        </div>
        <div class="rounded-2xl bg-cream-100 border border-cream-300/80 px-2.5 py-2">
          <div class="text-[10px] text-ink-muted">${isTimeOnly ? '調整時間站數' : '保護錨點'}</div>
          <div class="font-serif text-sm font-semibold text-ink mt-0.5">${isTimeOnly ? `${timeChangedCount} 站` : `${anchorCount} 個`}</div>
        </div>
        <div class="rounded-2xl bg-forest-sage-soft/75 border border-forest-sage/25 px-2.5 py-2">
          <div class="text-[10px] text-forest-sage-dark">${distLabel}</div>
          <div class="font-serif text-sm font-semibold text-forest-sage-dark mt-0.5">${totalKm.toFixed(1)} km</div>
        </div>
      `;
    }

    if (conflictsEl) {
      const blocks = [];
      if (!isTimeOnly && !orderChanged) {
        blocks.push(`
          <div class="rounded-2xl bg-forest-sage-soft/65 border border-forest-sage/25 px-3.5 py-2 text-[11px] font-medium text-forest-sage-dark leading-relaxed">
            ✓ 目前順序已是最順路，無需重排；${timeChangedCount > 0 ? `下方將順帶校準 ${timeChangedCount} 站時間，或切換右側「僅順推時間」。` : '各站時間亦已銜接順暢。'}
          </div>
        `);
      } else if (isTimeOnly && timeChangedCount === 0) {
        blocks.push(`
          <div class="rounded-2xl bg-forest-sage-soft/65 border border-forest-sage/25 px-3.5 py-2 text-[11px] font-medium text-forest-sage-dark leading-relaxed">
            ✓ Day ${uiState.activeDay} 各站時間皆已符合節奏與車程估算，無需更動。
          </div>
        `);
      }
      if (!isTimeOnly && missingCoordsCount > 0) {
        blocks.push(`
          <div class="rounded-2xl bg-cream-100 border border-cream-300/90 px-3.5 py-2 text-[11px] text-ink-muted leading-relaxed">
            📍 其中 <strong class="text-ink">${missingCoordsCount}</strong> 個景點尚未定位；${
              prefs.onlineRouting !== false
                ? '按下「套用順路建議」時將自動嘗試補齊座標並重算最短順序。'
                : '目前已關閉線上路線，僅依現有座標與時間軸整理。'
            }
          </div>
        `);
      }
      if (conflicts.length > 0) {
        blocks.push(`
          <div class="rounded-2xl bg-forest-ochre-soft/85 border border-forest-ochre/35 px-3.5 py-2.5 text-xs text-forest-ochre-dark space-y-1">
            <div class="font-semibold">⚠️ 偵測到 ${conflicts.length} 項排程提醒</div>
            <ul class="list-disc pl-4 space-y-0.5 text-[11px]">
              ${conflicts.map((c) => `<li>${escapeHtml(c)}</li>`).join('')}
            </ul>
          </div>
        `);
      } else if (orderChanged || (isTimeOnly && timeChangedCount > 0)) {
        const smartNote = !isTimeOnly && timeWindowSpotCount > 0 ? '（已兼顧營業時間與餐期時段）' : '';
        blocks.push(`
          <div class="rounded-2xl bg-forest-sage-soft/65 border border-forest-sage/25 px-3.5 py-2 text-[11px] font-medium text-forest-sage-dark">
            ✓ 未偵測到與固定錨點、營業時間或節奏上限之衝突${smartNote}
          </div>
        `);
      }
      conflictsEl.innerHTML = blocks.join('');
    }

    if (metaEl) {
      const engineBadge = !isTimeOnly && matrixUsed ? ' · 🌐 實際路網' : isTimeOnly ? ' · 保留原次序' : '';
      metaEl.textContent = `Day ${uiState.activeDay} · 共 ${finalOrder.length} 站${engineBadge}`;
    }

    if (listEl) {
      listEl.innerHTML = finalOrder
        .map((s, idx) => {
          const locked = isFixedTimeAnchor(s);
          const prev = beforeById instanceof Map ? beforeById.get(s.id) : null;
          const timeChanged = Boolean(prev && prev.time && prev.time !== (s.time || ''));
          const timeHtml = timeChanged
            ? `<span class="font-mono text-[11px] text-ink-light line-through shrink-0">${escapeHtml(prev.time)}</span><span class="text-[10px] text-ink-muted shrink-0">→</span><span class="font-mono font-semibold text-forest-sage-dark shrink-0">${escapeHtml(s.time || '--:--')}</span>`
            : `<span class="font-mono font-semibold text-forest-sage-dark shrink-0">${escapeHtml(s.time || '--:--')}</span>`;
          return `
            <div class="px-3 py-2 flex items-center justify-between gap-2 text-xs">
              <div class="flex items-center gap-1.5 min-w-0">
                <span class="w-5 h-5 rounded-full bg-cream-200 text-ink-muted text-[10px] font-semibold inline-flex items-center justify-center shrink-0">${idx + 1}</span>
                ${timeHtml}
                <span class="font-medium text-ink truncate">${escapeHtml(s.name)}</span>
              </div>
              <span class="text-[10px] px-2 py-0.5 rounded-full shrink-0 ${
                locked ? 'bg-cream-200 text-ink-muted' : 'bg-forest-sage-soft text-forest-sage-dark'
              }">${locked ? '🔒 固定' : escapeHtml(s.category || '景點')}</span>
            </div>
          `;
        })
        .join('');
    }
  }

  function openOptimizeConfirmModal(initialMode = 'route') {
    const modal = document.getElementById('optimize-confirm-modal');
    if (!modal) return;
    const trip = getActiveTrip();
    const prefs = typeof getSchedulePrefs === 'function' ? getSchedulePrefs(trip) : { onlineRouting: true };
    const daySpots = getSortedDaySpots(uiState.activeDay, trip).filter((s) => !isPlanBSpot(s));
    const descEl = document.getElementById('optimize-confirm-desc');
    if (descEl) {
      const manuallyOrdered = typeof isDayManuallyOrdered === 'function' && isDayManuallyOrdered(trip, uiState.activeDay);
      descEl.textContent = manuallyOrdered
        ? `您已手動調整過 Day ${uiState.activeDay} 的行程順序，確認預覽無誤後才會套用（支援一鍵復原）。`
        : `已自動保護航班、預約與固定時間錨點，並兼顧營業／餐期與順路距離，確認預覽後才會套用（支援一鍵復原）。`;
    }
    const customSpotEl = document.getElementById('optimize-custom-start-spot');
    if (customSpotEl) {
      customSpotEl.innerHTML = daySpots
        .filter((s) => !isFlightOrIntercitySpot(s) && spotNeedsLocation(s))
        .map((s) => `<option value="${escapeHtml(s.id)}">${escapeHtml(`${s.time || '--:--'} ${s.name}`)}</option>`)
        .join('');
    }
    const startModeEl = document.getElementById('optimize-start-mode');
    if (startModeEl) startModeEl.value = 'auto';

    optimizeModalMode = initialMode === 'time_only' ? 'time_only' : 'route';
    syncOptimizeModeToggleUi();

    optimizePreviewMatrix = null;
    const reqId = ++optimizePreviewReqId;
    renderOptimizeConfirmPreview();
    modal.classList.remove('hidden');
    modal.classList.add('flex');

    // 背景非同步拉取實際路網矩陣（有 7 天快取，離線自動靜默退回直線距離）
    if (prefs.onlineRouting !== false && window.TravelMapCore?.getTravelMatrix) {
      const geoSpots = daySpots.filter((s) => hasValidCoords(s) && !isFlightOrIntercitySpot(s));
      if (geoSpots.length >= 2) {
        const mode = window.TravelRouting?.resolveMatrixModeForTrip?.(trip) || 'transit';
        window.TravelMapCore.getTravelMatrix(geoSpots, mode, { fullMatrix: true })
          .then((res) => {
            if (reqId !== optimizePreviewReqId || modal.classList.contains('hidden')) return;
            if (res?.pairs instanceof Map && res.pairs.size > 0) {
              optimizePreviewMatrix = res.pairs;
              renderOptimizeConfirmPreview();
            }
          })
          .catch(() => {});
      }
    }
  }

  function closeOptimizeConfirmModal() {
    const modal = document.getElementById('optimize-confirm-modal');
    if (!modal) return;
    modal.classList.add('hidden');
    modal.classList.remove('flex');
  }

  // ==================== POINTER EVENTS DRAG & DROP (SAME-DAY + CROSS-DAY) ====================
  function setupItineraryDragAndDrop() {
    const timelineEl = document.getElementById('itinerary-timeline');
    if (!timelineEl) return;

    let dragState = null;
    let autoScrollRaf = null;
    const EDGE_SCROLL_ZONE = 88; // 距視窗上下緣 88px 內觸發平滑自動滾動
    const MAX_SCROLL_STEP = 14;

    function stopAutoScroll() {
      if (autoScrollRaf !== null) {
        cancelAnimationFrame(autoScrollRaf);
        autoScrollRaf = null;
      }
    }

    function runAutoScrollStep() {
      if (!dragState) {
        stopAutoScroll();
        return;
      }
      const y = dragState.lastClientY;
      const vh = window.innerHeight;
      let deltaY = 0;

      if (y < EDGE_SCROLL_ZONE) {
        const ratio = Math.min(1, (EDGE_SCROLL_ZONE - y) / EDGE_SCROLL_ZONE);
        deltaY = -Math.ceil(MAX_SCROLL_STEP * ratio);
      } else if (y > vh - EDGE_SCROLL_ZONE) {
        const ratio = Math.min(1, (y - (vh - EDGE_SCROLL_ZONE)) / EDGE_SCROLL_ZONE);
        deltaY = Math.ceil(MAX_SCROLL_STEP * ratio);
      }

      if (deltaY !== 0) {
        window.scrollBy(0, deltaY);
        autoScrollRaf = requestAnimationFrame(runAutoScrollStep);
      } else {
        stopAutoScroll();
      }
    }

    function clearDropIndicators() {
      document.querySelectorAll('.spot-drop-before, .spot-drop-after').forEach((el) => {
        el.classList.remove('spot-drop-before', 'spot-drop-after');
      });
      document.querySelectorAll('[data-day-tab]').forEach((tab) => {
        tab.classList.remove('day-tab-drop-ready', 'day-tab-drop-hover');
      });
    }

    function cancelDrag() {
      stopAutoScroll();
      document.body.classList.remove('is-spot-dragging');
      if (!dragState) return;
      dragState.cardEl?.classList.remove('spot-card-dragging');
      dragState.ghostEl?.remove();
      clearDropIndicators();
      dragState = null;
    }

    timelineEl.addEventListener('pointerdown', (e) => {
      const handle = e.target.closest('[data-spot-drag-handle]');
      if (!handle) return;
      if (e.pointerType === 'mouse' && e.button !== 0) return;

      const spotId = handle.dataset.spotDragHandle;
      const cardEl = handle.closest('[data-spot-card]');
      const trip = getActiveTrip();
      const spot = trip.itinerary.find((s) => s.id === spotId);
      if (!cardEl || !spot) return;

      e.preventDefault();
      handle.setPointerCapture?.(e.pointerId);
      document.body.classList.add('is-spot-dragging');

      // Build floating ghost preview
      const ghost = document.createElement('div');
      ghost.className = 'spot-drag-ghost text-xs text-ink space-y-0.5';
      ghost.innerHTML = `
        <div class="flex items-center gap-2">
          <span class="font-mono font-semibold text-forest-sage-dark">${escapeHtml(spot.time || '--:--')}</span>
          <span class="font-serif font-semibold truncate">${escapeHtml(spot.name)}</span>
        </div>
        <div class="text-[10px] text-ink-muted" data-ghost-hint>拖曳至目標位置以調整順序</div>
      `;
      ghost.style.left = `${Math.min(window.innerWidth - 220, Math.max(12, e.clientX - 28))}px`;
      ghost.style.top = `${Math.max(12, e.clientY - 26)}px`;
      document.body.appendChild(ghost);

      cardEl.classList.add('spot-card-dragging');

      // Highlight other Day tabs as cross-day drop targets
      document.querySelectorAll('[data-day-tab]').forEach((tab) => {
        if (Number(tab.dataset.dayTab) !== uiState.activeDay) {
          tab.classList.add('day-tab-drop-ready');
        }
      });

      dragState = {
        spotId,
        cardEl,
        ghostEl: ghost,
        lastClientY: e.clientY,
        targetDay: null,
        targetSpotId: null,
        placeAfter: false,
      };
    });

    window.addEventListener('pointermove', (e) => {
      if (!dragState) return;
      const { ghostEl, spotId } = dragState;
      dragState.lastClientY = e.clientY;
      ghostEl.style.left = `${Math.min(window.innerWidth - 220, Math.max(12, e.clientX - 28))}px`;
      ghostEl.style.top = `${Math.max(12, e.clientY - 26)}px`;

      // Edge auto-scroll for long itineraries & dragging up to Day tabs
      if (e.clientY < EDGE_SCROLL_ZONE || e.clientY > window.innerHeight - EDGE_SCROLL_ZONE) {
        if (autoScrollRaf === null) {
          autoScrollRaf = requestAnimationFrame(runAutoScrollStep);
        }
      } else {
        stopAutoScroll();
      }

      // Reset current hover visuals (keep day-tab-drop-ready)
      document.querySelectorAll('.spot-drop-before, .spot-drop-after').forEach((el) => {
        el.classList.remove('spot-drop-before', 'spot-drop-after');
      });
      document.querySelectorAll('.day-tab-drop-hover').forEach((el) => {
        el.classList.remove('day-tab-drop-hover');
      });

      dragState.targetDay = null;
      dragState.targetSpotId = null;

      const elemUnder = document.elementFromPoint(e.clientX, e.clientY);
      const hintEl = ghostEl.querySelector('[data-ghost-hint]');

      // 1. Check cross-day drop over Day Tab
      const dayTab = elemUnder?.closest?.('[data-day-tab]');
      if (dayTab && Number(dayTab.dataset.dayTab) !== uiState.activeDay) {
        const d = Number(dayTab.dataset.dayTab);
        dayTab.classList.add('day-tab-drop-hover');
        dragState.targetDay = d;
        if (hintEl) hintEl.textContent = `放開移至 Day ${d}（原時間保留）`;
        return;
      }

      // 2. Check same-day drop over another spot card
      const overCard = elemUnder?.closest?.('[data-spot-card]');
      if (overCard && overCard.dataset.spotCard !== spotId) {
        const rect = overCard.getBoundingClientRect();
        const isAfter = e.clientY > rect.top + rect.height / 2;
        const innerBox = overCard.querySelector('.rounded-2xl') || overCard;
        innerBox.classList.add(isAfter ? 'spot-drop-after' : 'spot-drop-before');
        dragState.targetSpotId = overCard.dataset.spotCard;
        dragState.placeAfter = isAfter;
        if (hintEl) hintEl.textContent = isAfter ? '放開插在此景點下方' : '放開插在此景點上方';
        return;
      }

      if (hintEl) hintEl.textContent = '拖曳至目標位置以調整順序';
    });

    window.addEventListener('pointerup', () => {
      if (!dragState) return;
      const { spotId, targetDay, targetSpotId, placeAfter } = dragState;
      cancelDrag();

      if (targetDay !== null) {
        moveSpotToAnotherDay(spotId, targetDay);
      } else if (targetSpotId) {
        reorderSpotWithinDay(spotId, targetSpotId, placeAfter);
      }
    });

    window.addEventListener('pointercancel', cancelDrag);
    document.addEventListener('keydown', (e) => {
      if (e.key === 'Escape' && dragState) cancelDrag();
    });
  }

  let pendingClusterPlan = null;

  function renderClusterSchedulePreview(plan) {
    const summaryBar = document.getElementById('cluster-summary-bar');
    const listEl = document.getElementById('cluster-preview-list');
    const confirmBtn = document.getElementById('btn-confirm-cluster-schedule');
    if (!summaryBar || !listEl) return;

    if (!plan || !plan.ok) {
      summaryBar.innerHTML = '';
      listEl.innerHTML = `<div class="rounded-2xl border border-cream-300 bg-cream-100/70 p-4 text-xs text-ink-muted text-center">${escapeHtml(plan?.reason || '無法產生跨日分區預覽')}</div>`;
      if (confirmBtn) confirmBtn.disabled = true;
      return;
    }

    if (confirmBtn) confirmBtn.disabled = false;
    summaryBar.innerHTML = `
      <div class="rounded-2xl bg-cream-100 border border-cream-300/80 px-2.5 py-2">
        <div class="text-[10px] text-ink-muted">涵蓋天數</div>
        <div class="text-sm font-bold text-ink mt-0.5">${plan.totalDays} 天</div>
      </div>
      <div class="rounded-2xl bg-forest-sage-soft/75 border border-forest-sage/25 px-2.5 py-2">
        <div class="text-[10px] text-forest-sage-dark">重新分天站點</div>
        <div class="text-sm font-bold text-forest-sage-dark mt-0.5">${plan.totalMoved} 站</div>
      </div>
      <div class="rounded-2xl bg-cream-100 border border-cream-300/80 px-2.5 py-2">
        <div class="text-[10px] text-ink-muted">未定位保留</div>
        <div class="text-sm font-bold text-ink mt-0.5">${plan.skippedNoCoords} 站</div>
      </div>
    `;

    listEl.innerHTML = plan.days
      .map((d) => {
        const kmText = d.totalKm > 0 ? `約 ${d.totalKm.toFixed(1)} km` : '免估算';
        const rowsHtml =
          d.spots.length === 0
            ? '<div class="px-3 py-2 text-[11px] text-ink-light italic">當日尚無主線景點</div>'
            : d.spots
                .map((s) => {
                  const movedTag =
                    s.origDay !== d.day
                      ? `<span class="inline-flex items-center text-[10px] px-1.5 py-0.5 rounded-full bg-forest-ochre-soft text-forest-ochre-dark border border-forest-ochre/30 font-semibold shrink-0">Day ${s.origDay} → Day ${d.day}</span>`
                      : s.isPinned
                        ? '<span class="inline-flex items-center text-[10px] px-1.5 py-0.5 rounded-full bg-cream-200 text-ink-muted shrink-0">🔒 保留</span>'
                        : '';
                  return `
                    <div class="px-3 py-2 flex items-center justify-between gap-2 text-xs">
                      <div class="flex items-center gap-2 min-w-0">
                        <span class="font-mono text-[11px] text-ink-muted shrink-0">${escapeHtml(s.time || '--:--')}</span>
                        <span class="text-ink font-medium truncate">${escapeHtml(s.name)}</span>
                      </div>
                      ${movedTag}
                    </div>
                  `;
                })
                .join('');
        return `
          <div class="rounded-2xl border border-cream-300/80 bg-cream-100/50 overflow-hidden">
            <div class="px-3 py-2 bg-cream-100 border-b border-cream-200/80 flex items-center justify-between gap-2">
              <span class="text-xs font-semibold text-ink">Day ${d.day}${d.weekdayLabel ? ` · ${escapeHtml(d.weekdayLabel)}` : ''}</span>
              <span class="text-[11px] text-ink-muted">${d.spots.length} 站 · ${escapeHtml(kmText)}${d.planBCount > 0 ? ` · 含 ${d.planBCount} 備案` : ''}</span>
            </div>
            <div class="divide-y divide-cream-200/70">${rowsHtml}</div>
          </div>
        `;
      })
      .join('');
  }

  let clusterSelectedDays = new Set();

  function renderClusterDayCheckboxes(totalDays) {
    const box = document.getElementById('cluster-day-checkboxes');
    if (!box) return;
    let html = '';
    for (let d = 1; d <= totalDays; d++) {
      const checked = clusterSelectedDays.has(d);
      const dateStr = getDateForDay(d);
      html += `
        <button
          type="button"
          data-cluster-day-toggle="${d}"
          aria-pressed="${checked ? 'true' : 'false'}"
          class="min-h-[30px] px-2.5 py-1 rounded-full text-[11px] font-medium border transition-colors ${
            checked
              ? 'bg-forest-sage text-white border-forest-sage shadow-xs'
              : 'bg-cream-50 text-ink-muted border-cream-300 hover:border-forest-sage/50 hover:text-ink'
          }"
        >
          ${checked ? '✓ ' : ''}Day ${d}${dateStr ? ` (${escapeHtml(dateStr)})` : ''}
        </button>
      `;
    }
    box.innerHTML = html;
  }

  function replanClusterScheduleWithSelection() {
    const trip = getActiveTrip();
    const totalDays = Math.max(1, getTripDays());
    renderClusterDayCheckboxes(totalDays);
    const selectedArr = Array.from(clusterSelectedDays).sort((a, b) => a - b);
    const plan = window.TravelRouting?.planMultiDayClusterSchedule?.(trip, { selectedDays: selectedArr });
    pendingClusterPlan = plan?.ok ? plan : null;
    renderClusterSchedulePreview(plan);
  }

  function toggleClusterDay(dayNum) {
    const d = Number(dayNum);
    if (!Number.isInteger(d) || d < 1) return;
    if (clusterSelectedDays.has(d)) clusterSelectedDays.delete(d);
    else clusterSelectedDays.add(d);
    replanClusterScheduleWithSelection();
  }

  function selectAllClusterDays() {
    const totalDays = Math.max(1, getTripDays());
    clusterSelectedDays = new Set(Array.from({ length: totalDays }, (_, i) => i + 1));
    replanClusterScheduleWithSelection();
  }

  function openClusterScheduleModal() {
    const trip = getActiveTrip();
    const totalDays = Math.max(1, getTripDays());
    clusterSelectedDays = new Set(Array.from({ length: totalDays }, (_, i) => i + 1));
    const plan = window.TravelRouting?.planMultiDayClusterSchedule?.(trip, {
      selectedDays: Array.from(clusterSelectedDays),
    });
    if (!plan || !plan.ok) {
      const reason = plan?.reason || '目前行程條件不足，無法進行跨日地理分區排程';
      const needsCoords = /座標|定位/.test(reason);
      showToast?.(
        reason,
        'info',
        needsCoords && typeof switchMainTab === 'function'
          ? {
              actionLabel: '前往補齊座標',
              durationMs: 7000,
              onAction: () => switchMainTab('explore'),
            }
          : {}
      );
      return;
    }
    pendingClusterPlan = plan;
    renderClusterDayCheckboxes(totalDays);
    renderClusterSchedulePreview(plan);
    const modal = document.getElementById('cluster-schedule-modal');
    if (!modal) return;
    modal.classList.remove('hidden');
    modal.classList.add('flex');
  }

  function closeClusterScheduleModal() {
    const modal = document.getElementById('cluster-schedule-modal');
    if (modal) {
      modal.classList.add('hidden');
      modal.classList.remove('flex');
    }
    pendingClusterPlan = null;
  }

  function confirmClusterSchedule() {
    const plan = pendingClusterPlan;
    closeClusterScheduleModal();
    if (!plan || !plan.ok) return;
    window.TravelRouting?.applyMultiDayClusterSchedule?.(getActiveTrip(), plan);
  }

  window.TravelItinerary = {
    attach,
    render: renderItinerary,
    renderDayVouchersBar,
    setupDragAndDrop: setupItineraryDragAndDrop,
    getOptimizeModalMode,
    setOptimizeModalMode,
    buildOptimizeRoutePreview,
    renderOptimizeConfirmPreview,
    openOptimizeConfirmModal,
    closeOptimizeConfirmModal,
    openClusterScheduleModal,
    closeClusterScheduleModal,
    confirmClusterSchedule,
    toggleClusterDay,
    selectAllClusterDays,
    resolveDayHotelPlan,
    isSpotMatchingHotelRole,
    findExistingHotelRoleSpot,
    applyHotelScheduleForDay,
    openHotelScheduleModal,
    closeHotelScheduleModal,
  };

  if (window.TravelApp?._itineraryDeps) {
    attach(window.TravelApp._itineraryDeps);
  }
})();
