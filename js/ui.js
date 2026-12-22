/* 冬至 · UI 层：倒计时、昼夜按钮、滚动显现、冬至关心语。
   这一层不依赖 Three.js；即使 3D 初始化失败，页面文字内容仍然可用。 */
(function () {
  'use strict';

  const $ = (id) => document.getElementById(id);
  const reduceMotion = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const solsticeData = window.SOLSTICE_DATA || { solstices: [], featured: null };

  const pad = (value, length = 2) => String(value).padStart(length, '0');

  /* ---------- 冬至时刻 ---------- */
  function approxSolsticeCST(year) {
    const y = (year - 2000) / 1000;
    const jde0 =
      2451900.05952 +
      365242.74049 * y -
      0.06223 * y * y -
      0.00823 * y * y * y +
      0.00032 * y * y * y * y;
    const epoch = Date.UTC(2000, 0, 1, 12, 0, 0);
    return new Date(epoch + (jde0 - 2451545.0) * 86400000);
  }

  function beijingParts(date) {
    const formatter = new Intl.DateTimeFormat('en-CA', {
      timeZone: 'Asia/Shanghai',
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
      hour: '2-digit',
      minute: '2-digit',
      hour12: false,
    });
    const obj = {};
    for (const part of formatter.formatToParts(date)) {
      if (part.type !== 'literal') obj[part.type] = part.value;
    }
    if (obj.hour === '24') obj.hour = '00';
    return obj;
  }

  function formatBeijingLabel(year, date, exact) {
    const p = beijingParts(date);
    return `${year} 冬至 · ${exact ? '' : '约 '}${Number(p.month)}月${Number(p.day)}日 ${p.hour}:${p.minute}`;
  }

  function normaliseEntries() {
    const fromData = Array.isArray(solsticeData.solstices) ? solsticeData.solstices : [];
    const entries = fromData
      .map((entry) => {
        const date = new Date(entry.iso);
        return {
          ...entry,
          date,
          timestampMs: typeof entry.timestamp === 'number' ? entry.timestamp * 1000 : date.getTime(),
          label: entry.label || formatBeijingLabel(entry.year, date, entry.exact !== false),
        };
      })
      .filter((entry) => Number.isFinite(entry.timestampMs));
    if (!entries.length) {
      const nowYear = new Date().getFullYear();
      for (let year = nowYear - 1; year <= nowYear + 8; year += 1) {
        const date = approxSolsticeCST(year);
        entries.push({
          year,
          iso: date.toISOString(),
          exact: false,
          date,
          timestampMs: date.getTime(),
          label: formatBeijingLabel(year, date, false),
        });
      }
    }
    return entries.sort((a, b) => a.timestampMs - b.timestampMs);
  }

  const entries = normaliseEntries();

  function findNext(nowMs) {
    let next = entries.find((entry) => entry.timestampMs > nowMs);
    if (next) return next;
    const lastYear = entries.length ? entries[entries.length - 1].year : new Date().getFullYear();
    for (let year = lastYear + 1; year <= lastYear + 6; year += 1) {
      const date = approxSolsticeCST(year);
      const entry = {
        year,
        iso: date.toISOString(),
        exact: false,
        date,
        timestampMs: date.getTime(),
        label: formatBeijingLabel(year, date, false),
      };
      if (entry.timestampMs > nowMs) return entry;
    }
    return entries[entries.length - 1];
  }

  function getFeatured(now) {
    const featuredFromData = solsticeData.featured;
    if (featuredFromData && featuredFromData.iso) {
      return {
        ...featuredFromData,
        date: new Date(featuredFromData.iso),
        label: featuredFromData.label || formatBeijingLabel(featuredFromData.year, new Date(featuredFromData.iso), featuredFromData.exact !== false),
      };
    }
    const parts = beijingParts(now);
    const year = Number(parts.year);
    const date = approxSolsticeCST(year);
    return { year, date, exact: false, label: formatBeijingLabel(year, date, false) };
  }

  const elCurrent = $('current-solstice');
  const elNextShort = $('next-solstice-short');
  const elNextLong = $('next-solstice-long');
  const cd = {
    days: $('cd-days'),
    hours: $('cd-hours'),
    minutes: $('cd-minutes'),
    seconds: $('cd-seconds'),
  };

  const featured = getFeatured(new Date());
  if (elCurrent) elCurrent.textContent = featured.label;

  function updateCountdown() {
    const now = new Date();
    const next = findNext(now.getTime());
    if (!next) return;
    let remaining = Math.max(0, next.timestampMs - now.getTime());
    const days = Math.floor(remaining / 86400000);
    remaining -= days * 86400000;
    const hours = Math.floor(remaining / 3600000);
    remaining -= hours * 3600000;
    const minutes = Math.floor(remaining / 60000);
    remaining -= minutes * 60000;
    const seconds = Math.floor(remaining / 1000);

    if (cd.days) cd.days.textContent = pad(days, 3);
    if (cd.hours) cd.hours.textContent = pad(hours, 2);
    if (cd.minutes) cd.minutes.textContent = pad(minutes, 2);
    if (cd.seconds) cd.seconds.textContent = pad(seconds, 2);
    if (elNextShort) elNextShort.textContent = next.label;
    if (elNextLong) elNextLong.textContent = `下一个冬至：${next.label}（北京时间）`;

  }

  updateCountdown();
  window.setInterval(updateCountdown, 1000);

  /* ---------- 冬至关心语 ---------- */
  const careQuotes = [
    '最长的夜，把想说的话说给在乎的人听。冬至安康。',
    '天冷了，记得添衣；夜长了，记得早点回家。',
    '愿你有热汤暖胃，有灯火照路，也有人问你粥可温。',
    '冬至大如年，人间小团圆。再忙，也别忘了给家里打个电话。',
    '长夜终会过去。从明天起，光会一天比一天多一点。',
    '吃一碗饺子或汤圆，把这一年的辛苦慢慢咽下，把来年的期盼轻轻包好。',
    '愿你三冬暖，愿你春不寒；愿你天黑有灯，下雨有伞。',
    '这一年你也辛苦了。今晚早点睡，把疲惫交给长夜，把希望留给明天。',
    '不管你在北方还是南方，记得吃口热的。冬至快乐。'
  ];
  const careQuoteEl = $('care-quote');
  const nextCareBtn = $('next-care');
  let careIndex = 0;
  if (careQuoteEl && nextCareBtn) {
    nextCareBtn.addEventListener('click', () => {
      careIndex = (careIndex + 1) % careQuotes.length;
      careQuoteEl.classList.remove('is-switching');
      void careQuoteEl.offsetWidth;
      careQuoteEl.textContent = careQuotes[careIndex];
      careQuoteEl.classList.add('is-switching');
      nextCareBtn.blur();
    });
  }

  /* ---------- 昼夜切换 ---------- */
  const dawnButtons = Array.from(document.querySelectorAll('#dawn-toggle, #dawn-toggle-hero'));
  let dawnState = false;

  function applyDawn(next) {
    dawnState = Boolean(next);
    document.body.classList.toggle('dawn-mode', dawnState);
    dawnButtons.forEach((button) => {
      button.setAttribute('aria-pressed', String(dawnState));
      const label = button.querySelector('.btn-label');
      if (label) label.textContent = dawnState ? '回到长夜' : '点亮一阳';
    });
    document.dispatchEvent(new CustomEvent('solstice:dawn', { detail: { dawn: dawnState } }));
  }

  dawnButtons.forEach((button) => {
    button.addEventListener('click', () => applyDawn(!dawnState));
  });

  /* ---------- 页面显现 / 顶栏 ---------- */
  function initReveal() {
    if (reduceMotion || !('IntersectionObserver' in window)) return;
    const items = Array.from(document.querySelectorAll('.reveal'));
    if (!items.length) return;
    items.forEach((item) => item.classList.add('reveal-init'));
    const observer = new IntersectionObserver(
      (entriesList) => {
        entriesList.forEach((entry) => {
          if (entry.isIntersecting) {
            entry.target.classList.add('is-visible');
            observer.unobserve(entry.target);
          }
        });
      },
      { threshold: 0.12, rootMargin: '0px 0px -6% 0px' }
    );
    items.forEach((item) => observer.observe(item));
  }

  function initTopbar() {
    const bar = $('topbar');
    if (!bar) return;
    const onScroll = () => bar.classList.toggle('scrolled', window.scrollY > 24);
    window.addEventListener('scroll', onScroll, { passive: true });
    onScroll();
  }

  function hideLoader() {
    const loader = $('loader');
    if (loader) loader.classList.add('done');
  }
  document.addEventListener('solstice:ready', hideLoader);
  window.addEventListener('load', () => window.setTimeout(hideLoader, 900));

  initReveal();
  initTopbar();
})();
