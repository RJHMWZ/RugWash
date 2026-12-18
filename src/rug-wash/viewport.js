// Fractions of the sample rug. The wash line runs from x + tilt to x - tilt.
export const HOME_SWEEP = { travel: .32, tilt: .11 };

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

// Use the same portrait coordinates for the DOM and TT, including on short windows.
export function portraitFrame(width, height, safe) {
  if (width < height) return { width, height, x: 0, scale: 1, insets: safe };
  const scale = height / 720;
  const x = (width - 405 * scale) / 2;
  return { width: 405, height: 720, x, scale, insets: {
    top: safe.top / scale, bottom: safe.bottom / scale,
    left: Math.max(0, safe.left - x) / scale, right: Math.max(0, safe.right - x) / scale
  } };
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
    const w = Math.round(visual?.width || window.innerWidth);
    const h = Math.round(visual?.height || window.innerHeight);
    if (!w || !h) return;
    const {width,height,x,scale,insets} = portraitFrame(w,h,hostInsets(w,h,apis()));
    host.style.transform = scale === 1 ? 'none' : 'scale(' + scale + ')';
    host.style.setProperty('--view-scale', String(scale));
    host.style.setProperty('--side-gap', x + 'px');
    host.style.setProperty('--view-width', width + 'px');
    host.style.setProperty('--view-height', height + 'px');
    host.style.setProperty('--dialog-scale', String(Math.max(1, Math.min(width / 430, height / 750))));
    host.style.width = width + 'px';
    host.style.height = height + 'px';
    host.style.left = (x + (visual?.offsetLeft || 0)) + 'px';
    host.style.top = (visual?.offsetTop || 0) + 'px';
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
  const traySpace = Math.min(h * .20, w * .29);
  const availableW = w - 2 * edge;
  const availableH = h - top - bottom - traySpace - gap;
  const rugSize = Math.max(8, Math.floor(Math.min(availableW, availableH) / 8) * 8);
  const extra = Math.max(0, availableH - rugSize);
  const growth = Math.min(extra * .5, w * .37 - traySpace);
  const free = extra - growth;
  const rugX = Math.round(edge + (availableW - rugSize) / 2);
  const rugY = Math.round(top + free * .38);
  const dockW = Math.min(w - 16, Math.max(256, rugSize + w * .03));
  const dockH = traySpace + growth;
  const dockX = (w - dockW) / 2;
  const dockY = rugY + rugSize + gap + free * .38;
  const slotW = dockW / 3;
  const slots = [0, 1, 2].map(i => ({
    cx: dockX + slotW * (i + .5), cy: dockY + dockH / 2,
    w: slotW, h: dockH
  }));
  return { w, h, dpr, rinsing, rugX, rugY, rugSize, cell: rugSize / 8, dockX, dockY, dockW, dockH, slots };
}
