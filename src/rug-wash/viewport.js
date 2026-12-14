// Host APIs report logical window coordinates. DOM layout and input use CSS pixels.
function read(api, method) {
  try { return api[method]?.() || {}; } catch { return {}; }
}

export function hostInsets(width, height, apis) {
  const insets = { top: 0, bottom: 0, left: 0, right: 0 };
  const sources = Array.from(new Set(apis.filter(Boolean)), api => ({
    info: { ...read(api, 'getSystemInfoSync'), ...read(api, 'getWindowInfo') },
    device: read(api, 'getDeviceInfo'),
    menu: read(api, 'getMenuButtonBoundingClientRect')
  }));
  const base = sources.find(s => s.info.windowWidth && s.info.windowHeight)?.info || {};
  for (const {info, device, menu} of sources) {
    const w = info.windowWidth || base.windowWidth || info.screenWidth || width;
    const h = info.windowHeight || base.windowHeight || info.screenHeight || height;
    const top = info.screenTop ?? base.screenTop ?? 0;
    const left = info.screenLeft ?? base.screenLeft ?? 0;
    const area = info.safeArea || {};
    function include(edge, value, extent, cssSize) {
      if (Number.isFinite(value) && value > 0 && value <= extent * .32)
        insets[edge] = Math.max(insets[edge], Math.ceil(value * cssSize / extent));
    }
    for (const y of [area.top, info.statusBarHeight, device.topHeight, menu.bottom ?? menu.top + menu.height])
      include('top', y - top, h, height);
    const bottom = area.bottom ?? (area.top + area.height);
    const right = area.right ?? (area.left + area.width);
    include('bottom', top + h - bottom, h, height);
    include('bottom', device.bottomHeight - ((info.screenHeight || base.screenHeight || h) - top - h), h, height);
    include('left', area.left - left, w, width);
    include('right', left + w - right, w, width);
  }
  return insets;
}

export function bindViewport(host, signal) {
  const old = document.querySelector('meta[name="viewport"]');
  const meta = old || document.createElement('meta');
  const original = meta.content;
  meta.name = 'viewport';
  meta.content = (original || 'width=device-width,initial-scale=1')
    .replace(/,?\s*viewport-fit\s*=\s*[^,\s]+/gi, '') + ',viewport-fit=cover';
  if (!old) document.head.appendChild(meta);

  const visual = window.visualViewport;
  const apis = () => [window.TTMinis?.game, window.tt, window.TTMinis, window.jssdk];
  function refresh() {
    const width = Math.round(visual?.width || window.innerWidth);
    const height = Math.round(visual?.height || window.innerHeight);
    if (!width || !height) return;
    host.style.setProperty('--view-width', width + 'px');
    host.style.setProperty('--view-height', height + 'px');
    host.style.setProperty('--dialog-scale', String(Math.max(1, Math.min(width / 430, height / 750))));
    host.style.width = width + 'px';
    host.style.height = height + 'px';
    host.style.left = (visual?.offsetLeft || 0) + 'px';
    host.style.top = (visual?.offsetTop || 0) + 'px';
    const insets = hostInsets(width, height, apis());
    for (const edge of Object.keys(insets))
      host.style.setProperty('--host-' + edge, insets[edge] + 'px');
  }
  let frame;
  function schedule() {
    cancelAnimationFrame(frame);
    frame = requestAnimationFrame(refresh);
  }
  refresh();
  for (const event of ['resize', 'orientationchange', 'pageshow', 'focus'])
    window.addEventListener(event, schedule, { signal });
  visual?.addEventListener('resize', schedule, { signal });
  visual?.addEventListener('scroll', schedule, { signal });
  document.addEventListener('visibilitychange', schedule, { signal });
  for (const api of new Set(apis().filter(Boolean))) {
    if (api.onWindowResize && api.offWindowResize) {
      try {
        api.onWindowResize(schedule);
        signal.addEventListener('abort', () => api.offWindowResize(schedule), { once: true });
      } catch { /* The browser still reports viewport changes. */ }
    }
  }
  signal.addEventListener('abort', () => {
    cancelAnimationFrame(frame);
    if (old) meta.content = original;
    else meta.remove();
  }, { once: true });
}

// Work in CSS pixels, including for pointer hit tests. Only the backing store uses DPR.
export function boardLayout(w, h, ratio, rinsing = false) {
  const verticalTray = w >= h * 1.06;
  const dpr = Math.min(ratio || 1, 2.5, 4096 / Math.max(w, h), Math.sqrt(2500000 / (w * h)));
  // First reserve the compact tray and margins. Spend extra portrait height
  // on the three touch targets before adding space around the square rug.
  const edge = Math.max(16, w * .035);
  if (rinsing) {
    // No tray during the final spray. Leave enough room for the nozzle below the rug.
    const rugSize = Math.max(8, Math.floor(Math.min(w - 2 * edge, h * .84) / 8) * 8);
    return { w, h, dpr, rinsing, rugSize, cell: rugSize / 8,
      rugX: Math.round((w - rugSize) / 2), rugY: Math.round((h - rugSize) * .4), slots: [] };
  }
  const top = Math.max(36, Math.min(w, h) * .06);
  const bottom = Math.max(8, Math.min(w, h) * .026);
  const gap = Math.max(26, Math.min(w, h) * .064);
  const traySpace = verticalTray ? Math.min(w * .24, h * .31) : Math.min(h * .20, w * .29);
  const availableW = w - 2 * edge - (verticalTray ? traySpace + gap : 0);
  const availableH = h - top - bottom - (verticalTray ? h * .04 : traySpace + gap);
  const rugSize = Math.max(8, Math.floor(Math.min(availableW, availableH) / 8) * 8);
  const extra = Math.max(0, availableH - rugSize);
  const growth = verticalTray ? 0 : Math.min(extra * .5, w * .37 - traySpace);
  const free = extra - growth;
  const rugX = Math.round(edge + (availableW - rugSize) / 2);
  const rugY = Math.round(top + free * (verticalTray ? .45 : .38));
  const dockW = verticalTray ? traySpace : Math.min(w - 16, Math.max(256, rugSize + w * .03));
  const dockH = verticalTray ? Math.min(h - 20, rugSize + 12) : traySpace + growth;
  const dockX = verticalTray ? rugX + rugSize + gap : (w - dockW) / 2;
  const dockY = verticalTray ? rugY - 6 : rugY + rugSize + gap + free * .38;
  const slotW = verticalTray ? dockW : dockW / 3;
  const slotH = verticalTray ? dockH / 3 : dockH;
  const slots = [0, 1, 2].map(i => ({
    cx: dockX + slotW * (verticalTray ? .5 : i + .5),
    cy: dockY + slotH * (verticalTray ? i + .5 : .5),
    w: slotW, h: slotH
  }));
  return { w, h, dpr, rinsing, rugX, rugY, rugSize, cell: rugSize / 8, dockX, dockY, dockW, dockH, slots, verticalTray };
}
