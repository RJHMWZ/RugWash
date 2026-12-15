/* Pure 8x8 Block Puzzle + Dual-Side ASMR Rug Cleaning Engine (Browser Global + Node UMD)
   Front: classic polyominoes + 2A Long-Handle Rotary Scrubber relay on multi/cross clear.
   Back:  same 8x8 rug backing + giant foam blocks + 2B Power Washer fan-jet on multi/cross clear. */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) {
    module.exports = factory();
  } else {
    root.RugWashEngine = factory();
  }
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  const GRID = 8;

  const FRONT_SHAPES = [
    { id: 'dot1', cells: [[0, 0]], weight: 1 },
    { id: 'domH', cells: [[0, 0], [0, 1]], weight: 2 },
    { id: 'domV', cells: [[0, 0], [1, 0]], weight: 2 },
    { id: 'bar3H', cells: [[0, 0], [0, 1], [0, 2]], weight: 3 },
    { id: 'bar3V', cells: [[0, 0], [1, 0], [2, 0]], weight: 3 },
    { id: 'sq2', cells: [[0, 0], [0, 1], [1, 0], [1, 1]], weight: 3 },
    { id: 'l3A', cells: [[0, 0], [1, 0], [1, 1]], weight: 3 },
    { id: 'l3B', cells: [[0, 0], [0, 1], [1, 0]], weight: 3 },
    { id: 'l3C', cells: [[0, 0], [0, 1], [1, 1]], weight: 2.5 },
    { id: 'l3D', cells: [[0, 1], [1, 0], [1, 1]], weight: 2.5 },
    { id: 'bar4H', cells: [[0, 0], [0, 1], [0, 2], [0, 3]], weight: 2 },
    { id: 'bar4V', cells: [[0, 0], [1, 0], [2, 0], [3, 0]], weight: 2 },
    { id: 'l4A', cells: [[0, 0], [1, 0], [2, 0], [2, 1]], weight: 2 },
    { id: 'j4A', cells: [[0, 1], [1, 1], [2, 0], [2, 1]], weight: 2 },
    { id: 't4', cells: [[0, 0], [0, 1], [0, 2], [1, 1]], weight: 2 },
    { id: 'rect23', cells: [[0, 0], [0, 1], [0, 2], [1, 0], [1, 1], [1, 2]], weight: 1 }
  ];

  // Back-side Frenzy Giant Foam Shapes (frequent multi-line Power Washer clears!)
  const BACK_BIG_SHAPES = [
    { id: 'rect24', cells: [[0, 0], [0, 1], [0, 2], [0, 3], [1, 0], [1, 1], [1, 2], [1, 3]], weight: 3 },
    { id: 'rect42', cells: [[0, 0], [0, 1], [1, 0], [1, 1], [2, 0], [2, 1], [3, 0], [3, 1]], weight: 3 },
    { id: 'rect23', cells: [[0, 0], [0, 1], [0, 2], [1, 0], [1, 1], [1, 2]], weight: 3.5 },
    { id: 'rect32', cells: [[0, 0], [0, 1], [1, 0], [1, 1], [2, 0], [2, 1]], weight: 3.5 },
    { id: 'sq3', cells: [[0, 0], [0, 1], [0, 2], [1, 0], [1, 1], [1, 2], [2, 0], [2, 1], [2, 2]], weight: 2.2 },
    { id: 'bar4H', cells: [[0, 0], [0, 1], [0, 2], [0, 3]], weight: 2.8 },
    { id: 'bar4V', cells: [[0, 0], [1, 0], [2, 0], [3, 0]], weight: 2.8 },
    { id: 'bigL5', cells: [[0, 0], [1, 0], [2, 0], [2, 1], [2, 2]], weight: 2 }
  ];

  const BACK_FILLER_SHAPES = [
    { id: 'sq2', cells: [[0, 0], [0, 1], [1, 0], [1, 1]], weight: 3 },
    { id: 'domH', cells: [[0, 0], [0, 1]], weight: 2.5 },
    { id: 'domV', cells: [[0, 0], [1, 0]], weight: 2.5 },
    { id: 'bar3H', cells: [[0, 0], [0, 1], [0, 2]], weight: 2 },
    { id: 'bar3V', cells: [[0, 0], [1, 0], [2, 0]], weight: 2 },
    { id: 'dot1', cells: [[0, 0]], weight: 1.5 }
  ];

  const ALL_SHAPES_MAP = {};
  FRONT_SHAPES.concat(BACK_BIG_SHAPES, BACK_FILLER_SHAPES).forEach(function (s) {
    ALL_SHAPES_MAP[s.id] = s;
  });

  // Each order has a hand-laid pattern of two-hit debris. Back orders rotate
  // the pattern and switch to giant pieces. A debris goal counts first hits.
  const PRESETS = {};
  const PRESET_ORDER = [];
  function order(id, name, rug, goal, par, pattern, double = false, opening = []) {
    const thickMud = pattern.flatMap((row, r) => Array.from(row, c => [r, Number(c)]));
    PRESET_ORDER.push(id);
    PRESETS[id] = {
      id, name, rug, goal, par, double, opening, thickMud,
      backThickMud: thickMud.map(([r, c]) => [c, GRID - 1 - r]),
      dirtTheme: rug === 'persian' ? 'swamp' : rug,
      levelNum: PRESET_ORDER.length,
      subtitle: (double ? 'Both sides' : 'Front') + ' · ' +
        (goal === 'debris' ? 'Remove all debris' : 'Clean ' + goal + '%')
    };
  }

  order('persian', 'Sunlit Patio', 'persian', 35, 15,
    ['', '6', '', '34', '45', '', '2', '']);
  order('moss', 'Moss Cottage', 'moss', 'debris', 21,
    ['', '', '1256', '', '', '1256', '', ''], false, ['bar4H', 'sq2', 'bar4H']);
  order('wine', 'Rose Manor', 'wine', 55, 34,
    ['', '34', '25', '16', '16', '25', '34', ''], true);
  order('canal', 'Canal Steps', 'moss', 70, 26,
    ['01', '12', '23', '34', '45', '56', '67', '7'], false, ['bar4V', 't4', 'sq2']);
  order('tea', 'Tea Party', 'wine', 'debris', 38,
    ['', '12345', '', '135', '', '12345', '', ''], true);
  order('sunset', 'Golden Hour', 'persian', 70, 43,
    ['07', '16', '25', '34', '34', '25', '16', '07'], true);
  order('petals', 'Fallen Petals', 'wine', 'debris', 40,
    ['34', '16', '25', '0347', '0347', '25', '16', '34'], false, ['l3A', 'l3B', 'rect23']);
  order('oasis', 'Palm Oasis', 'persian', 75, 47,
    ['012', '02', '012', '34', '34', '567', '57', '567'], true);
  order('ivy', 'Ivy Terrace', 'moss', 'debris', 60,
    ['16', '0167', '16', '2345', '2345', '16', '0167', '16'], true);
  order('bazaar', 'Spice Market', 'persian', 85, 42,
    ['0246', '', '1357', '', '0246', '', '1357', '']);
  order('maze', 'Garden Maze', 'moss', 80, 60,
    ['123456', '1', '13456', '136', '146', '12346', '6', '123456'], true);
  order('royal', 'Royal Ballroom', 'wine', 90, 73,
    ['0347', '1256', '1256', '0347', '0347', '1256', '1256', '0347'], true);

  function progress(state) {
    const preset = PRESETS[state.presetId];
    if (preset.goal === 'debris') {
      const total = preset.thickMud.length;
      const remaining = computeCleanStats(state.dirt).thickMudCells;
      return { value: total - remaining, target: total, unit: 'debris' };
    }
    return { value: Math.floor(state.cleanRatio * 100), target: preset.goal, unit: '%' };
  }

  function makeRng(seed) {
    let s = (seed >>> 0) || 1337;
    return function () {
      s = (s + 0x6D2B79F5) >>> 0;
      let t = Math.imul(s ^ (s >>> 15), 1 | s);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  function findShape(id) {
    return ALL_SHAPES_MAP[id] || FRONT_SHAPES[0];
  }

  function cloneShape(shapeDef, uid, seed) {
    const maxR = Math.max.apply(null, shapeDef.cells.map(function (p) { return p[0]; }));
    const maxC = Math.max.apply(null, shapeDef.cells.map(function (p) { return p[1]; }));
    return {
      uid: uid,
      shapeId: shapeDef.id,
      cells: shapeDef.cells.map(function (p) { return [p[0], p[1]]; }),
      rows: maxR + 1,
      cols: maxC + 1,
      seed: seed
    };
  }

  function computeCleanStats(dirt) {
    let clean = 0;
    let light = 0;
    let thick = 0;
    for (let r = 0; r < GRID; r++) {
      for (let c = 0; c < GRID; c++) {
        if (dirt[r][c] === 0) clean++;
        else if (dirt[r][c] === 1) light++;
        else thick++;
      }
    }
    const total = GRID * GRID;
    return {
      cleanCells: clean,
      lightMudCells: light,
      thickMudCells: thick,
      dirtyCells: total - clean,
      cleanRatio: clean / total
    };
  }

  function createGameState(presetId, options) {
    const opts = options || {};
    const preset = PRESETS[presetId] || PRESETS.persian;
    const rng = makeRng(opts.seed || (preset.levelNum * 4201));

    const board = [];
    const dirt = [];
    for (let r = 0; r < GRID; r++) {
      board.push(new Array(GRID).fill(null));
      dirt.push(new Array(GRID).fill(1));
    }

    for (let i = 0; i < preset.thickMud.length; i++) {
      const pt = preset.thickMud[i];
      dirt[pt[0]][pt[1]] = 2;
    }

    // Front opening tutorial hook ONLY on Level 1 (L2 & L3 unroll as pure untouched dirty rugs!)
    let pieceCounter = 1;
    let tray;
    if (preset.id === 'persian') {
      [0, 1].forEach(function (c) {
        board[2][c] = { pieceId: 'init_left', seed: 101, placedAt: 0 };
      });
      [5, 6, 7].forEach(function (c) {
        board[2][c] = { pieceId: 'init_right', seed: 202, placedAt: 0 };
      });
      tray = [
        cloneShape(findShape('bar3H'), 'p_' + (pieceCounter++), Math.floor(rng() * 10000)),
        cloneShape(findShape('l3A'), 'p_' + (pieceCounter++), Math.floor(rng() * 10000)),
        cloneShape(findShape('sq2'), 'p_' + (pieceCounter++), Math.floor(rng() * 10000))
      ];
    } else {
      const starterPool = ['bar3H', 'bar3V', 'sq2', 'l3A', 'l3B', 't4', 'bar4H', 'domH', 'rect23'];
      tray = [];
      for (let i = 0; i < 3; i++) {
        const pickId = preset.opening[i] || starterPool[Math.floor(rng() * starterPool.length)];
        tray.push(cloneShape(findShape(pickId), 'p_' + (pieceCounter++), Math.floor(rng() * 10000)));
      }
    }

    const stats = computeCleanStats(dirt);
    return {
      presetId: preset.id,
      levelNum: preset.levelNum,
      presetName: preset.name,
      presetSubtitle: preset.subtitle,
      dirtTheme: preset.dirtTheme,
      side: 'front', // 'front' | 'back'
      frontCompleted: false,
      board: board,
      dirt: dirt,
      tray: tray,
      combo: 0,
      moveCount: 0,
      boostsUsed: 0,
      hints: 3, rotations: 3, refreshes: 2,
      clearsTotal: 0,
      scrubberCount: 0,
      washerCount: 0,
      pieceCounter: pieceCounter,
      rngSeed: Math.floor(rng() * 1000000) + 17,
      cleanCells: stats.cleanCells,
      dirtyCells: stats.dirtyCells,
      cleanRatio: stats.cleanRatio,
      finalRinseReady: false,
      completed: false,
      needsRescue: false
    };
  }

  // Flip rug from Front to Back (8x8 burlap backing + giant foam blocks frenzy!)
  function flipToBackSide(state) {
    const preset = PRESETS[state.presetId] || PRESETS.persian;
    const rng = makeRng(state.rngSeed++);

    state.frontCompleted = true;
    state.side = 'back';
    state.finalRinseReady = false;
    state.completed = false;
    state.needsRescue = false;
    state.combo = 0;

    for (let r = 0; r < GRID; r++) {
      for (let c = 0; c < GRID; c++) {
        state.board[r][c] = null;
        state.dirt[r][c] = 1;
      }
    }

    const backThick = preset.backThickMud || preset.thickMud;
    for (let i = 0; i < backThick.length; i++) {
      const pt = backThick[i];
      state.dirt[pt[0]][pt[1]] = 2;
    }

    // Back-side instant Power Washer tutorial on the first double-sided order
    if (preset.id === 'wine') {
      for (let r = 3; r <= 4; r++) {
        for (let c = 0; c <= 1; c++) {
          state.board[r][c] = { pieceId: 'back_l', seed: 501, placedAt: 0 };
        }
        for (let c = 6; c <= 7; c++) {
          state.board[r][c] = { pieceId: 'back_r', seed: 502, placedAt: 0 };
        }
      }
    }

    state.tray = [
      cloneShape(findShape('rect24'), 'p_' + (state.pieceCounter++), Math.floor(rng() * 10000)),
      cloneShape(findShape('rect32'), 'p_' + (state.pieceCounter++), Math.floor(rng() * 10000)),
      cloneShape(findShape('sq2'), 'p_' + (state.pieceCounter++), Math.floor(rng() * 10000))
    ];

    const stats = computeCleanStats(state.dirt);
    state.cleanCells = stats.cleanCells;
    state.dirtyCells = stats.dirtyCells;
    state.cleanRatio = stats.cleanRatio;
    return state;
  }

  function canPlaceOnBoard(board, piece, anchorR, anchorC) {
    if (!piece) return false;
    for (let i = 0; i < piece.cells.length; i++) {
      const r = anchorR + piece.cells[i][0];
      const c = anchorC + piece.cells[i][1];
      if (r < 0 || r >= GRID || c < 0 || c >= GRID) return false;
      if (board[r][c] !== null) return false;
    }
    return true;
  }

  function evaluatePlacement(state, piece, anchorR, anchorC) {
    if (!piece || !canPlaceOnBoard(state.board, piece, anchorR, anchorC)) {
      return { valid: false };
    }

    const placedCells = [];
    const occ = state.board.map(function (row) {
      return row.map(function (cell) { return cell !== null; });
    });

    for (let i = 0; i < piece.cells.length; i++) {
      const r = anchorR + piece.cells[i][0];
      const c = anchorC + piece.cells[i][1];
      occ[r][c] = true;
      placedCells.push([r, c]);
    }

    const clearedRows = [];
    const clearedCols = [];

    for (let r = 0; r < GRID; r++) {
      let full = true;
      for (let c = 0; c < GRID; c++) {
        if (!occ[r][c]) {
          full = false;
          break;
        }
      }
      if (full) clearedRows.push(r);
    }

    for (let c = 0; c < GRID; c++) {
      let full = true;
      for (let r = 0; r < GRID; r++) {
        if (!occ[r][c]) {
          full = false;
          break;
        }
      }
      if (full) clearedCols.push(c);
    }

    const clearCount = clearedRows.length + clearedCols.length;
    const isCross = clearedRows.length > 0 && clearedCols.length > 0;
    const isMulti = clearCount >= 2;
    const willCombo = clearCount > 0 && state.combo >= 2; // 3+ consecutive clears
    const triggerSpecial = isCross || isMulti || willCombo;
    const specialTool = triggerSpecial
      ? (state.side === 'back' ? 'washer' : 'rotary')
      : (clearCount > 0 ? 'squeegee' : 'none');

    const specialCenters = [];
    if (triggerSpecial) {
      if (isCross) {
        for (let ri = 0; ri < clearedRows.length; ri++) {
          for (let ci = 0; ci < clearedCols.length; ci++) {
            specialCenters.push({ r: clearedRows[ri], c: clearedCols[ci] });
          }
        }
      } else {
        let sumR = 0;
        let sumC = 0;
        for (let i = 0; i < placedCells.length; i++) {
          sumR += placedCells[i][0];
          sumC += placedCells[i][1];
        }
        const avgR = Math.round(sumR / placedCells.length);
        const avgC = Math.round(sumC / placedCells.length);
        const cr = clearedRows.length > 0
          ? clearedRows[Math.floor(clearedRows.length / 2)]
          : Math.max(1, Math.min(GRID - 2, avgR));
        const cc = clearedCols.length > 0
          ? clearedCols[Math.floor(clearedCols.length / 2)]
          : Math.max(1, Math.min(GRID - 2, avgC));
        specialCenters.push({ r: cr, c: cc });
      }
    }

    return {
      valid: true,
      cells: placedCells,
      clearedRows: clearedRows,
      clearedCols: clearedCols,
      clearCount: clearCount,
      isCross: isCross,
      isMulti: isMulti,
      willCombo: willCombo,
      triggerScrubber: triggerSpecial,
      triggerSpecial: triggerSpecial,
      specialTool: specialTool,
      scrubberCenters: specialCenters,
      specialCenters: specialCenters
    };
  }

  function hasValidPlacementForPiece(board, piece) {
    if (!piece) return false;
    for (let r = 0; r < GRID; r++) {
      for (let c = 0; c < GRID; c++) {
        if (canPlaceOnBoard(board, piece, r, c)) return true;
      }
    }
    return false;
  }

  function hasAnyValidMove(state) {
    for (let i = 0; i < state.tray.length; i++) {
      if (hasValidPlacementForPiece(state.board, state.tray[i])) return true;
    }
    return false;
  }

  function scoreCandidateForBoard(state, shapeDef) {
    let bestLineGain = 0;
    let validPlacements = 0;
    let dirtyCoverage = 0;

    for (let r = 0; r < GRID; r++) {
      for (let c = 0; c < GRID; c++) {
        if (!canPlaceOnBoard(state.board, shapeDef, r, c)) continue;
        validPlacements++;
        const ev = evaluatePlacement(state, shapeDef, r, c);
        if (ev.clearCount > bestLineGain) bestLineGain = ev.clearCount;

        let dirtScore = 0;
        for (let k = 0; k < shapeDef.cells.length; k++) {
          const rr = r + shapeDef.cells[k][0];
          const cc = c + shapeDef.cells[k][1];
          if (state.dirt[rr][cc] > 0) dirtScore += state.dirt[rr][cc];
        }
        if (dirtScore > dirtyCoverage) dirtyCoverage = dirtScore;
      }
    }

    return {
      validPlacements: validPlacements,
      bestLineGain: bestLineGain,
      dirtyCoverage: dirtyCoverage
    };
  }

  function pickWeighted(candidates, rng) {
    let totalW = 0;
    for (let i = 0; i < candidates.length; i++) totalW += candidates[i].shape.weight;
    let roll = rng() * totalW;
    for (let i = 0; i < candidates.length; i++) {
      roll -= candidates[i].shape.weight;
      if (roll <= 0) return candidates[i].shape;
    }
    return candidates[0].shape;
  }

  function refillTray(state) {
    const rng = makeRng(state.rngSeed++);

    if (state.side === 'back') {
      // Back Frenzy Mode: 2 giant blocks (preferring multi-clear!) + 1 flexible filler block
      const bigCandidates = [];
      for (let i = 0; i < BACK_BIG_SHAPES.length; i++) {
        const s = BACK_BIG_SHAPES[i];
        const info = scoreCandidateForBoard(state, s);
        if (info.validPlacements > 0) bigCandidates.push({ shape: s, info: info });
      }
      const fillerCandidates = [];
      for (let i = 0; i < BACK_FILLER_SHAPES.length; i++) {
        const s = BACK_FILLER_SHAPES[i];
        const info = scoreCandidateForBoard(state, s);
        if (info.validPlacements > 0) fillerCandidates.push({ shape: s, info: info });
      }

      const picked = [];
      if (bigCandidates.length > 0) {
        const clearingBig = bigCandidates.filter(function (c) { return c.info.bestLineGain > 0; });
        if (clearingBig.length > 0) {
          clearingBig.sort(function (a, b) { return b.info.bestLineGain - a.info.bestLineGain; });
          picked.push(clearingBig[Math.floor(rng() * Math.min(3, clearingBig.length))].shape);
        } else {
          picked.push(pickWeighted(bigCandidates, rng));
        }
        // Second giant block
        picked.push(pickWeighted(bigCandidates, rng));
      } else if (fillerCandidates.length > 0) {
        picked.push(pickWeighted(fillerCandidates, rng));
        picked.push(pickWeighted(fillerCandidates, rng));
      }

      // Third slot: always a flexible filler block so big blocks never deadlock
      if (fillerCandidates.length > 0) {
        const clearingFiller = fillerCandidates.filter(function (c) { return c.info.bestLineGain > 0; });
        picked.push(clearingFiller.length > 0 ? clearingFiller[0].shape : pickWeighted(fillerCandidates, rng));
      }

      while (picked.length < 3) picked.push(findShape('dot1'));
      for (let i = 0; i < 3; i++) {
        state.tray[i] = cloneShape(picked[i], 'p_' + (state.pieceCounter++), Math.floor(rng() * 10000));
      }
      state.needsRescue = !hasAnyValidMove(state);
      return;
    }

    // Front Classic Mode
    const candidates = [];
    for (let i = 0; i < FRONT_SHAPES.length; i++) {
      const s = FRONT_SHAPES[i];
      const info = scoreCandidateForBoard(state, s);
      if (info.validPlacements > 0) {
        candidates.push({ shape: s, info: info });
      }
    }

    if (candidates.length === 0) {
      for (let i = 0; i < 3; i++) {
        state.tray[i] = cloneShape(FRONT_SHAPES[i], 'p_' + (state.pieceCounter++), Math.floor(rng() * 10000));
      }
      state.needsRescue = !hasAnyValidMove(state);
      return;
    }

    const picked = [];
    const clearing = candidates.filter(function (c) { return c.info.bestLineGain > 0; });
    if (clearing.length > 0) {
      clearing.sort(function (a, b) { return b.info.bestLineGain - a.info.bestLineGain; });
      const pool = clearing.slice(0, Math.min(4, clearing.length));
      picked.push(pool[Math.floor(rng() * pool.length)].shape);
    } else {
      const fitEasy = candidates.filter(function (c) { return c.shape.cells.length <= 4; });
      const src = fitEasy.length > 0 ? fitEasy : candidates;
      picked.push(src[Math.floor(rng() * src.length)].shape);
    }

    while (picked.length < 3) {
      let chosen = pickWeighted(candidates, rng);
      if (picked.length === 2 && picked[0].id === chosen.id && picked[1].id === chosen.id && candidates.length > 1) {
        const idx = candidates.findIndex(function (c) { return c.shape.id === chosen.id; });
        chosen = candidates[(idx + 1) % candidates.length].shape;
      }
      picked.push(chosen);
    }

    for (let i = 0; i < 3; i++) {
      state.tray[i] = cloneShape(picked[i], 'p_' + (state.pieceCounter++), Math.floor(rng() * 10000));
    }
    state.needsRescue = !hasAnyValidMove(state);
  }

  function applyPlacement(state, slotIdx, anchorR, anchorC) {
    if (state.completed || state.finalRinseReady) {
      return { valid: false };
    }
    const piece = state.tray[slotIdx];
    const ev = evaluatePlacement(state, piece, anchorR, anchorC);
    if (!ev.valid) return { valid: false };

    state.tray[slotIdx] = null;
    return resolveMove(state, ev, piece);
  }

  // A cross wash clears one row and column without taking a tray piece.
  function crossWash(state, r, c) {
    if (state.completed || state.finalRinseReady || !Number.isInteger(r) || !Number.isInteger(c)
        || r < 0 || r >= GRID || c < 0 || c >= GRID) return { valid: false };
    state.boostsUsed++;
    const centers = [{ r, c }];
    return resolveMove(state, {
      cells: [], clearedRows: [r], clearedCols: [c], clearCount: 2,
      isCross: true, isMulti: true, triggerSpecial: true, triggerScrubber: true,
      specialCenters: centers, scrubberCenters: centers, specialTool: 'washer'
    });
  }

  function resolveMove(state, ev, piece) {
    state.moveCount += 1;
    for (let i = 0; i < ev.cells.length; i++) {
      const r = ev.cells[i][0];
      const c = ev.cells[i][1];
      state.board[r][c] = {
        pieceId: piece.uid,
        seed: piece.seed,
        placedAt: state.moveCount
      };
    }

    const dirtChanges = [];

    if (ev.clearCount > 0) {
      state.combo += 1;
      state.clearsTotal += ev.clearCount;

      const lineSet = {};
      for (let ri = 0; ri < ev.clearedRows.length; ri++) {
        const r = ev.clearedRows[ri];
        for (let c = 0; c < GRID; c++) lineSet[r + ',' + c] = [r, c];
      }
      for (let ci = 0; ci < ev.clearedCols.length; ci++) {
        const c = ev.clearedCols[ci];
        for (let r = 0; r < GRID; r++) lineSet[r + ',' + c] = [r, c];
      }

      const blastSet = {};
      if (ev.triggerSpecial) {
        if (ev.specialTool === 'washer') state.washerCount += 1;
        else state.scrubberCount += 1;

        for (let s = 0; s < ev.specialCenters.length; s++) {
          const ctr = ev.specialCenters[s];
          for (let dr = -1; dr <= 1; dr++) {
            for (let dc = -1; dc <= 1; dc++) {
              const rr = ctr.r + dr;
              const cc = ctr.c + dc;
              if (rr >= 0 && rr < GRID && cc >= 0 && cc < GRID) {
                blastSet[rr + ',' + cc] = [rr, cc];
              }
            }
          }
        }
      }

      const lineKeys = Object.keys(lineSet);
      for (let i = 0; i < lineKeys.length; i++) {
        const pt = lineSet[lineKeys[i]];
        const r = pt[0];
        const c = pt[1];
        state.board[r][c] = null;
        if (state.dirt[r][c] > 0 && !blastSet[r + ',' + c]) {
          const before = state.dirt[r][c];
          // Power Washer on back-side obliterates entire cleared line (2 -> 0)
          state.dirt[r][c] = ev.specialTool === 'washer' ? 0 : Math.max(0, before - 1);
          dirtChanges.push({ r: r, c: c, before: before, after: state.dirt[r][c], by: ev.specialTool });
        }
      }

      const blastKeys = Object.keys(blastSet);
      for (let i = 0; i < blastKeys.length; i++) {
        const pt = blastSet[blastKeys[i]];
        const r = pt[0];
        const c = pt[1];
        state.board[r][c] = null;
        if (state.dirt[r][c] > 0) {
          const before = state.dirt[r][c];
          state.dirt[r][c] = 0;
          dirtChanges.push({ r: r, c: c, before: before, after: 0, by: ev.specialTool });
        }
      }
    } else {
      state.combo = 0;
    }

    const stats = computeCleanStats(state.dirt);
    state.cleanCells = stats.cleanCells;
    state.dirtyCells = stats.dirtyCells;
    state.cleanRatio = stats.cleanRatio;

    const goal = progress(state);
    if (goal.value >= goal.target) {
      state.finalRinseReady = true;
    }

    const allEmpty = state.tray.every(function (p) { return p === null; });
    let refilled = false;
    if (allEmpty && !state.finalRinseReady) {
      refillTray(state);
      refilled = true;
    } else if (!state.finalRinseReady) {
      state.needsRescue = !hasAnyValidMove(state);
    }

    return {
      valid: true,
      side: state.side,
      placedCells: ev.cells,
      clearedRows: ev.clearedRows,
      clearedCols: ev.clearedCols,
      clearCount: ev.clearCount,
      isCross: ev.isCross,
      isMulti: ev.isMulti,
      triggerScrubber: ev.triggerSpecial,
      triggerSpecial: ev.triggerSpecial,
      specialTool: ev.specialTool,
      scrubberCenters: ev.specialCenters,
      specialCenters: ev.specialCenters,
      dirtChanges: dirtChanges,
      combo: state.combo,
      cleanRatio: state.cleanRatio,
      finalRinseReady: state.finalRinseReady,
      refilled: refilled,
      needsRescue: state.needsRescue
    };
  }

  function rotatedTray(state) {
    let changed = false;
    const tray = state.tray.map(piece => {
      if (!piece) return null;
      const cells = piece.cells.map(([r,c]) => [c, piece.rows - 1 - r]);
      if (cells.every(([r,c]) => piece.cells.some(([y,x]) => r === y && c === x))) return piece;
      changed = true;
      return { ...piece, cells, rows:piece.cols, cols:piece.rows };
    });
    return changed && hasAnyValidMove({ board:state.board, tray }) ? tray : null;
  }

  function rotateTray(state) {
    if (!state.rotations || state.completed || state.finalRinseReady) return false;
    const tray = rotatedTray(state);
    if (!tray) return false;
    state.tray = tray;
    state.rotations--;
    state.needsRescue = false;
    return true;
  }

  function refreshTray(state) {
    if (state.completed || state.finalRinseReady) return false;
    if (state.needsRescue) return rescueTray(state);
    if (!state.refreshes) return false;
    const trial = { ...state, tray: [] };
    for (let attempt = 0; attempt < 4; attempt++) {
      refillTray(trial);
      if (trial.needsRescue) return false;
      if (trial.tray.every((p,i) => p.shapeId === state.tray[i]?.shapeId)) continue;
      state.tray = trial.tray;
      state.pieceCounter = trial.pieceCounter;
      state.rngSeed = trial.rngSeed;
      state.refreshes--;
      return true;
    }
    return false;
  }

  function rescueTray(state) {
    if (state.completed || state.finalRinseReady) return false;
    const rng = makeRng(state.rngSeed++);
    const tiny = ['dot1', 'domH', 'domV'].map(findShape).filter(p => hasValidPlacementForPiece(state.board, p));
    if (!tiny.length) return false;
    for (let i = 0; i < 3; i++) {
      if (state.tray[i] === null || !hasValidPlacementForPiece(state.board, state.tray[i])) {
        const pick = tiny[Math.floor(rng() * tiny.length)];
        state.tray[i] = cloneShape(pick, 'p_' + (state.pieceCounter++), Math.floor(rng() * 10000));
      }
    }
    state.needsRescue = !hasAnyValidMove(state);
    return !state.needsRescue;
  }

  function hint(state) {
    let best = null;
    const debris = PRESETS[state.presetId].goal === 'debris';
    state.tray.forEach((piece, slot) => {
      if (!piece) return;
      for (let r = 0; r <= GRID - piece.rows; r++) {
        for (let c = 0; c <= GRID - piece.cols; c++) {
          const ev = evaluatePlacement(state, piece, r, c);
          if (!ev.valid) continue;
          // Favor useful clears, then build on existing lines near the target.
          let score = ev.clearCount * 40 + (ev.triggerSpecial ? 60 : 0);
          for (const [y, x] of ev.cells) {
            score += state.board[y].filter(Boolean).length + state.board.filter(row => row[x]).length;
            score += state.dirt[y][x];
          }
          state.dirt.forEach((row, y) => row.forEach((d, x) => {
            if (ev.clearedRows.includes(y) || ev.clearedCols.includes(x))
              score += debris ? (d === 2 ? 30 : 0) : d * 6;
          }));
          if (!best || score > best.score) best = { slot, r, c, cells: ev.cells, score };
        }
      }
    });
    return best;
  }

  function triggerFinalRinse(state) {
    for (let r = 0; r < GRID; r++) {
      for (let c = 0; c < GRID; c++) {
        state.board[r][c] = null;
        state.dirt[r][c] = 0;
      }
    }
    state.cleanCells = GRID * GRID;
    state.dirtyCells = 0;
    state.cleanRatio = 1;
    state.finalRinseReady = false;
    state.needsRescue = false;

    if (state.side === 'front' && PRESETS[state.presetId].double) {
      state.frontCompleted = true;
      return { phase: 'flip_to_back' };
    }
    state.completed = true;
    return { phase: 'level_complete' };
  }

  return {
    GRID: GRID,
    crossWash, progress, hint, rotatedTray, rotateTray, refreshTray,
    FRONT_SHAPES: FRONT_SHAPES,
    BACK_BIG_SHAPES: BACK_BIG_SHAPES,
    PRESETS: PRESETS,
    PRESET_ORDER: PRESET_ORDER,
    createGameState: createGameState,
    flipToBackSide: flipToBackSide,
    canPlaceOnBoard: canPlaceOnBoard,
    evaluatePlacement: evaluatePlacement,
    applyPlacement: applyPlacement,
    hasAnyValidMove: hasAnyValidMove,
    rescueTray: rescueTray,
    triggerFinalRinse: triggerFinalRinse,
    refillTray: refillTray
  };
});
