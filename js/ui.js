/* 冬至 · UI 层：倒计时、昼夜按钮、滚动显现、浏览器内 Python。
   这一层不依赖 Three.js；即使 3D 初始化失败，页面文字与 Python 小实验仍然可用。 */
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

  let lastPythonSignature = '';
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

    const signature = `${now.getFullYear()}-${now.getMonth()}-${now.getDate()}|${next.timestampMs}`;
    if (signature !== lastPythonSignature) {
      lastPythonSignature = signature;
      renderPythonSource(next);
    }
  }

  /* ---------- Python 小实验 ---------- */
  const runBtn = $('run-python');
  const outEl = $('py-output');
  const codeEl = $('py-code');
  let basePythonSource = '';
  let skulptLoading = null;

  const fallbackPython = `def is_leap(year):
    return year % 4 == 0 and (year % 100 != 0 or year % 400 == 0)

TODAY = (2026, 12, 23)
TARGET = (2027, 12, 22)
TARGET_HHMM = "10:42"

days = 364
print("下一个冬至：2027-12-22 10:42（北京时间）")
print("距离下一个冬至还有 %d 天" % days)
print("长夜将尽，一阳初生。")
`;

  function makePythonSource(next) {
    const today = beijingParts(new Date());
    const targetDate = next && next.date ? next.date : new Date();
    const target = beijingParts(targetDate);
    const base = basePythonSource || fallbackPython;
    return base
      .replace(/^TODAY = .*$/m, `TODAY = (${Number(today.year)}, ${Number(today.month)}, ${Number(today.day)})`)
      .replace(/^TARGET = .*$/m, `TARGET = (${Number(target.year)}, ${Number(target.month)}, ${Number(target.day)})`)
      .replace(/^TARGET_HHMM = .*$/m, `TARGET_HHMM = "${target.hour}:${target.minute}"`);
  }

  function renderPythonSource(next) {
    if (!codeEl) return;
    const nextEntry = next || findNext(Date.now());
    const source = makePythonSource(nextEntry);
    codeEl.textContent = source;
  }

  async function loadPythonFile() {
    try {
      const response = await fetch('./py/demo.py', { cache: 'no-cache' });
      if (!response.ok) throw new Error('HTTP ' + response.status);
      basePythonSource = await response.text();
    } catch (error) {
      basePythonSource = fallbackPython;
    }
    renderPythonSource();
  }

  function loadScriptOnce(src) {
    return new Promise((resolve, reject) => {
      const existing = Array.from(document.scripts).find((script) => script.src && script.src.endsWith(src.replace('./', '')));
      if (existing && existing.dataset.loaded === 'true') {
        resolve();
        return;
      }
      if (existing) {
        existing.addEventListener('load', () => resolve(), { once: true });
        existing.addEventListener('error', () => reject(new Error('无法加载 ' + src)), { once: true });
        return;
      }
      const script = document.createElement('script');
      script.src = src;
      script.async = false;
      script.addEventListener('load', () => {
        script.dataset.loaded = 'true';
        resolve();
      });
      script.addEventListener('error', () => reject(new Error('无法加载 ' + src)), { once: true });
      document.head.appendChild(script);
    });
  }

  function ensureSkulpt() {
    if (window.Sk && window.Sk.builtinFiles) return Promise.resolve();
    if (skulptLoading) return skulptLoading;
    skulptLoading = (async () => {
      await loadScriptOnce('./vendor/skulpt.min.js');
      await loadScriptOnce('./vendor/skulpt-stdlib.js');
      if (!window.Sk) throw new Error('Skulpt 未初始化');
    })();
    return skulptLoading;
  }

  function builtinRead(filename) {
    if (typeof Sk.builtinFiles === 'undefined' || typeof Sk.builtinFiles.files[filename] === 'undefined') {
      throw new Error("File not found: '" + filename + "'");
    }
    return Sk.builtinFiles.files[filename];
  }

  async function runPython() {
    if (!runBtn || !outEl) return;
    const next = findNext(Date.now());
    const source = makePythonSource(next);
    runBtn.disabled = true;
    const originalHtml = runBtn.innerHTML;
    runBtn.innerHTML = '<span class="play-mark" aria-hidden="true">…</span> 正在运行 Python';
    outEl.classList.remove('is-error');
    outEl.classList.add('is-running');
    outEl.textContent = '正在加载浏览器内的 Python 解释器（Skulpt）…';

    try {
      await ensureSkulpt();
      let output = '';
      Sk.configure({
        output: (text) => {
          output += text;
        },
        read: builtinRead,
        __future__: Sk.python3,
        execLimit: 8000,
      });
      outEl.textContent = 'Python 正在计算…';
      Sk.importMainWithBody('<stdin>', false, source, false);
      outEl.classList.remove('is-running');
      outEl.textContent = (output || '（Python 没有输出）').trimEnd();
    } catch (error) {
      outEl.classList.remove('is-running');
      outEl.classList.add('is-error');
      outEl.textContent =
        'Python 运行失败：' + (error && error.message ? error.message : String(error)) +
        '\n\n你仍然可以在本地终端运行：python py/demo.py';
    } finally {
      runBtn.disabled = false;
      runBtn.innerHTML = originalHtml;
    }
  }

  if (runBtn) runBtn.addEventListener('click', runPython);
  loadPythonFile();
  updateCountdown();
  window.setInterval(updateCountdown, 1000);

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
