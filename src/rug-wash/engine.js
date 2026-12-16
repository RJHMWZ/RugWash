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
  // Each seed has a replayable, tool-free solution within the shared budget.
  // Both sides count toward the fastest verified route. Keep the teaching stars forgiving.
  function order(id, name, rug, goal, fastest, dealSeeds, pattern, double = false, {opening = [], front = [], back = []} = {}) {
    const levelNum = PRESET_ORDER.length + 1;
    const moveLimit = fastest + (levelNum <= 2 || levelNum > 20 ? 2 : 3);
    const par = levelNum <= 3 ? moveLimit : fastest;
    const thickMud = pattern.flatMap((row, r) => Array.from(row, c => [r, Number(c)]));
    PRESET_ORDER.push(id);
    PRESETS[id] = {
      id, name, rug, goal, par, moveLimit, double, opening, thickMud,
      backThickMud: thickMud.map(([r, c]) => [c, GRID - 1 - r]),
      dirtTheme: rug === 'persian' ? 'swamp' : rug,
      levelNum, fastest, dealSeeds, front, back,
      subtitle: (double ? 'Both sides' : 'Front') + ' · ' +
        (goal === 'debris' ? 'Remove all debris' : 'Clean ' + goal + '%')
    };
  }

  order('persian', 'Slime Sight', 'persian', 24, 2, [],
    ['', '6', '', '34', '45', '', '2', ''], false,
    { opening:['bar3H','domH','bar3V'], front:[[2,2,3],[5,3,2]] });
  order('moss', 'Panic Puffer', 'moss', 'debris', 2, [],
    ['', '', '1256', '', '', '1256', '', ''], false,
    { opening:['sq2', 'bar4H', 'domV'], front:[[1,3,2],[2,3,2],[5,2,4]] });
  order('wine', 'Fang Flap', 'wine', 25, 2, [],
    ['', '34', '25', '16', '16', '25', '34', ''], true,
    { opening:['sq2', 'bar3V', 'domH'], front:[[3,3,2],[3,3,2,true],[4,3,2],[4,3,2,true]], back:[[3,2,4],[4,2,4]] });
  order('canal', 'Night Bite', 'moss', 28, 7, [3,20,69,84,85,96,124,129,135,161],
    ['01', '12', '23', '34', '45', '56', '67', '7'], false,
    { opening:['bar4V', 't4', 'sq2'] });
  order('tea', 'Ghost Kitty', 'wine', 'debris', 11, [34,185,80,40,70,90,44,88,227,2],
    ['', '12345', '', '135', '', '12345', '', ''], true,
    { front:[[1,2,3],[5,3,2]], back:[[1,2,4],[3,2,4],[5,2,4]] });
  order('sunset', 'Turbo Snail', 'persian', 35, 13, [1,104,160,141,256,92,94,109,150,156],
    ['07', '16', '25', '34', '34', '25', '16', '07'], true);
  order('petals', 'Brain Freeze', 'wine', 'debris', 16, [469,4433,2211,2391,2400,2669,3013,3894,7012],
    ['34', '16', '25', '0347', '0347', '25', '16', '34'], false,
    { opening:['l3A', 'l3B', 'rect23'] });
  order('oasis', 'Goo Lantern', 'persian', 40, 17, [161,181,295,24,122,126,170,182,74,260],
    ['012', '02', '012', '34', '34', '567', '57', '567'], true);
  order('ivy', 'Triple Take', 'moss', 'debris', 20, [460,70,213,699,769,224,381,615,644,884],
    ['16', '0167', '16', '2345', '2345', '16', '0167', '16'], true,
    { front:[[0,3,2],[1,3,2],[6,2,3],[7,2,3]], back:[[0,2,4],[1,2,4],[6,2,3],[7,2,3]] });
  order('bazaar', 'Cheddar Chomp', 'persian', 60, 17, [150,20,80,178,224,227,248,254,31,86],
    ['0246', '', '1357', '', '0246', '', '1357', '']);
  order('maze', 'Frost Fuzz', 'moss', 45, 18, [74,92,132,20,687,44,206,291,46,126],
    ['123456', '1', '13456', '136', '146', '12346', '6', '123456'], true,
    { front:[[1,2,3],[6,3,2]], back:[[2,2,4],[3,2,4]] });
  order('royal', 'Slime Royalty', 'wine', 45, 19, [13,16,104,109,156,260,295,121,150,24],
    ['0347', '1256', '1256', '0347', '0347', '1256', '1256', '0347'], true,
    { front:[[2,2,3],[5,3,2]], back:[[4,2,4],[5,2,4]] });

  order('lab13', 'Glow Worm', 'moss', 65, 16, [102,161,162,111,120,132,146,19,59,75],
    ['1','12','23','34','45','56','67','6']);
  order('lab14', 'Bubble Bite', 'wine', 'debris', 16, [111,418,665,138,222,337,681,797,150,210],
    ['23','145','06','06','145','23','4','45']);
  order('lab15', 'Melted Pop', 'persian', 45, 19, [36,179,237,91,193,224,260,175,256,11],
    ['07','07','0167','1256','2345','34','34','34'], true,
    { front:[[3,2,3]], back:[[3,2,4]] });
  order('lab16', 'Sour Slug', 'moss', 'debris', 20, [594,794,606,153,502,783,32,246,258,400],
    ['','0123','03','03456','06','0123456','',''], true,
    { front:[[1,2,3],[5,3,2]], back:[[1,2,4],[5,2,4]] });
  order('lab17', 'Alien Jam', 'wine', 65, 20, [25,633,31,256,224,3,88,92,114,136],
    ['34','25','16','0347','0347','16','25','34']);
  order('lab18', 'Jelly Maw', 'persian', 45, 17, [770,7,11,53,80,110,49,196,250,265],
    ['01234567','16','25','34','34','25','16','01234567'], true,
    { front:[[0,2,3],[7,3,2]], back:[[2,2,4],[3,2,4]] });
  order('lab19', 'Bat Splash', 'moss', 'debris', 14, [7,12,60,64,91,115,132,183,19,59],
    ['07','0167','02357','123456','25','34','','']);
  order('lab20', 'Neon Noodle', 'wine', 45, 18, [109,171,136,80,31,161,241,195,58,179],
    ['0123456','6','123456','1','123456','6','123456','1'], true,
    { front:[[2,2,3],[4,3,2]], back:[[0,2,4],[1,2,4]] });
  order('lab21', 'Candy Fang', 'persian', 'debris', 21, [170,252,140,45,67,265,99,213,220,273],
    ['01234567','1256','1256','16','16','34','34',''], true,
    { front:[[0,2,3],[1,2,3],[2,3,2],[5,3,2]], back:[[0,2,4],[3,2,4],[4,2,4],[7,2,4]] });
  order('lab22', 'Venom Puff', 'moss', 65, 20, [20,160,256,25,102,365,433,31,51,84],
    ['25','1346','25','0347','0347','25','1346','25']);
  order('lab23', 'Mold Moon', 'wine', 'debris', 17, [4,32,42,64,122,131,199],
    ['2345','16','05','04','04','05','16','2345']);
  order('lab24', 'Toxic Tornado', 'persian', 50, 20, [246,283,7,80,111,123,184,202,44,253],
    ['01234567','16','2345','34','23','12','1','0'], true,
    { front:[[0,2,3],[2,3,2]], back:[[2,2,4],[3,2,4]] });
  order('lab25', 'Gum Goblin', 'moss', 'debris', 23, [250,160,150,194,256,57,25,217,674,277],
    ['16','0257','16','34','01234567','07','16','2345'], true,
    { front:[[0,3,2],[1,3,2],[4,2,3],[7,2,3]], back:[[0,2,4],[1,2,4],[6,2,3],[7,2,3]] });
  order('lab26', 'Fizzy Eyes', 'wine', 65, 23, [17,104,122,124,127,233,270,277,182,25],
    ['','1256','0347','0257','0347','1256','34','25']);
  order('lab27', 'Sticky Skull', 'persian', 'debris', 21, [64,161,24,55,62,70,180,199,2,93],
    ['2345','16','0257','0257','07','123456','135','123456']);
  order('lab28', 'Wobble Web', 'moss', 50, 24, [229,256,263,193,12,283,92,4708,17,33],
    ['0347','1346','2345','01234567','01234567','2345','1346','0347'], true,
    { front:[[3,2,3],[4,3,2]], back:[[3,2,4],[4,2,4]] });
  order('lab29', 'Blob Storm', 'wine', 65, 25, [15,24,38,60,72,75,77,80,109,125],
    ['0246','1357','246','135','0246','1357','024','357']);
  order('lab30', 'Goo Lagoon', 'persian', 'debris', 24, [215,20,35,52,160,13,83,133,107,224],
    ['01234567','07','023457','0257','0257','023457','07','01234567'], true,
    { front:[[0,2,3],[2,2,3],[5,3,2],[7,3,2]], back:[[0,2,4],[1,2,4],[6,2,4],[7,2,4]] });
  order('lab31', 'Howling Hex', 'moss', 55, 23, [31,104,160,9,124,178,108,116,150,189],
    ['25','1256','0347','07','07','0347','1256','25'], true,
    { front:[[2,2,3],[5,3,2]], back:[[2,2,4],[3,2,4]] });
  order('lab32', 'Acid Arcade', 'wine', 'debris', 20, [136,38,60,103,200],
    ['013467','013467','34','01234567','01234567','34','013467','013467']);
  order('lab33', 'Jelly Jack', 'persian', 65, 23, [24,70,114,136,144,150,6,25,55,99],
    ['34','25','01234567','0257','07','0247','1356','2345']);
  order('lab34', 'Frost Fiend', 'moss', 'debris', 25, [711,499,22,232,316,729,840,631,99,362],
    ['0347','1346','25','01234567','01234567','25','1346','0347'], true,
    { front:[[0,3,2],[1,3,2],[6,2,3],[7,2,3]], back:[[0,2,4],[1,2,4],[6,2,3],[7,2,3]] });
  order('lab35', 'Tangle Teeth', 'wine', 55, 27, [150,102,24,128,228,256,260,282,178,842],
    ['01234567','1357','1357','35','24','0246','0246','01234567'], true,
    { front:[[0,2,3],[7,3,2]], back:[[2,2,4],[3,2,4]] });
  order('lab36', 'Prism Panic', 'persian', 70, 28, [80,13,19,31,99,150,196,210,248,283],
    ['34','2345','123456','01234567','01234567','123456','2345','34']);
  order('lab37', 'Muck Monster', 'moss', 'debris', 29, [54,113,262,277,192,80,166,145,195,230],
    ['0167','012567','023457','0347','07','01234567','135','0246'], true,
    { front:[[0,2,3],[3,3,2],[4,3,2],[7,2,3]], back:[[0,2,4],[3,2,4],[4,2,4],[7,2,4]] });
  order('lab38', 'Midnight Ooze', 'wine', 50, 30, [288,23,91,117,224,15,31,93,102,160],
    ['123456','023457','013467','012567','012567','013467','023457','123456'], true,
    { front:[[1,2,3],[6,3,2]], back:[[3,2,4],[4,2,4]] });
  order('lab39', 'Slime Eclipse', 'persian', 'debris', 31, [6,231,135,85,37,75,156,184,166,183],
    ['2345','123456','012567','013467','013467','012567','123456','2345'], true,
    { front:[[0,2,3],[1,2,3],[3,3,2],[4,3,2]], back:[[0,2,4],[1,2,4],[6,2,3],[7,2,3]] });
  order('lab40', 'King of Grime', 'moss', 60, 33, [92,42,139,49,76,94,283,208,30,32],
    ['0347','1346','01234567','01234567','1256','123456','01234567','2345'], true,
    { front:[[2,2,3],[3,3,2],[6,2,3]], back:[[3,2,4],[4,2,4]] });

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

  // Each gap is [row, first empty column, width, vertical?]. The center stays open for play.
  function layStartingFoam(board, gaps) {
    for (const [r, start, width, vertical = false] of gaps) {
      for (let i = 0; i < GRID; i++) {
        if (i >= start && i < start + width) continue;
        const key = r * 10 + Number(vertical) * 100 + Number(i > start);
        board[vertical ? i : r][vertical ? r : i] = { pieceId:'edge_' + key, seed:101 + key, placedAt:0 };
      }
    }
  }

  function createGameState(presetId, options) {
    const opts = options || {};
    const preset = PRESETS[presetId] || PRESETS.persian;
    const deals = preset.dealSeeds;
    const seed = opts.seed ?? (deals.length
      ? deals[Math.floor(Math.random() * deals.length)]
      : Math.floor(Math.random() * 99991) + 11);
    const rng = makeRng(seed);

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

    let pieceCounter = 1;
    layStartingFoam(board, preset.front);
    const starterPool = ['bar3H', 'bar3V', 'sq2', 'l3A', 'l3B', 't4', 'bar4H', 'domH', 'rect23'];
    const tray = [];
    for (let i = 0; i < 3; i++) {
      const pickId = preset.opening[i] || starterPool[Math.floor(rng() * starterPool.length)];
      tray.push(cloneShape(findShape(pickId), 'p_' + (pieceCounter++), Math.floor(rng() * 10000)));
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
      moveLimit: preset.moveLimit,
      boostsUsed: 0,
      hints: 0, rotations: 0, refreshes: 0,
      clearsTotal: 0,
      scrubberCount: 0,
      washerCount: 0,
      pieceCounter: pieceCounter,
      rngSeed: Math.floor(rng() * 1000000) + 17,
      cleanCells: stats.cleanCells,
      dirtyCells: stats.dirtyCells,
      cleanRatio: stats.cleanRatio,
      finalRinseReady: false,
      completed: false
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

    layStartingFoam(state.board, preset.back);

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
  }

  const REVIVE_MOVES = 5;

  function movesLeft(state) {
    return Math.max(0, state.moveLimit - state.moveCount);
  }

  // A last-move clear must finish its rinse before checking the next side.
  function puzzleActive(state) {
    return !state.completed && !state.finalRinseReady && !(state.frontCompleted && state.side === 'front');
  }

  function outOfMoves(state) {
    return puzzleActive(state) && (movesLeft(state) === 0 || !hasAnyValidMove(state));
  }

  function canPlay(state) {
    return puzzleActive(state) && !outOfMoves(state);
  }

  function revive(state) {
    if (!outOfMoves(state)) return false;
    if (!hasAnyValidMove(state) && !dealRevivePieces(state)) return false;
    if (movesLeft(state) === 0) state.moveLimit += REVIVE_MOVES;
    return true;
  }

  function applyPlacement(state, slotIdx, anchorR, anchorC) {
    if (!canPlay(state)) {
      return { valid: false };
    }
    const piece = state.tray[slotIdx];
    const ev = evaluatePlacement(state, piece, anchorR, anchorC);
    if (!ev.valid) return { valid: false };

    state.tray[slotIdx] = null;
    return resolveMove(state, ev, piece);
  }

  // Score the live board only when aiming starts. Prioritize debris on the two
  // lanes, then the four extra blast cells, then ordinary dirt and occupied tiles.
  function crossTarget(state, previous) {
    let best;
    let high = -1;
    for (let r=0; r<GRID; r++) for (let c=0; c<GRID; c++) {
      let score = 0;
      for (let y=0; y<GRID; y++) for (let x=0; x<GRID; x++) {
        const lane = y === r || x === c;
        if (!lane && (Math.abs(y-r)>1 || Math.abs(x-c)>1)) continue;
        const dirt = state.dirt[y][x];
        if (dirt === 2) score += lane ? 100000 : 10000;
        if (dirt) score += 100;
        if (state.board[y][x]) score += 2;
      }
      if (previous?.r !== r || previous.c !== c) score++;
      if (score > high) {
        high = score;
        best = {r,c};
      }
    }
    return best;
  }

  // A cross wash clears one row and column without taking a tray piece.
  function crossWash(state, r, c) {
    if (!canPlay(state) || !Number.isInteger(r) || !Number.isInteger(c)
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
    // Count the tool the player sees. Dirt damage still follows the side's rules.
    const clearEffect = ev.isCross || ev.clearCount >= 3 ? 'washer'
      : ev.clearCount === 2 ? 'dual' : ev.specialTool;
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
        if (clearEffect === 'washer') state.washerCount += 1;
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
      clearEffect,
      scrubberCenters: ev.specialCenters,
      specialCenters: ev.specialCenters,
      dirtChanges: dirtChanges,
      combo: state.combo,
      cleanRatio: state.cleanRatio,
      finalRinseReady: state.finalRinseReady,
      refilled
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

  function rotateTray(state, stock = state) {
    if (!stock.rotations || !canPlay(state)) return false;
    const tray = rotatedTray(state);
    if (!tray) return false;
    state.tray = tray;
    stock.rotations--;
    return true;
  }

  function refreshTray(state, stock = state) {
    if (!canPlay(state)) return false;
    if (!stock.refreshes) return false;
    const trial = { ...state, tray: [] };
    for (let attempt = 0; attempt < 4; attempt++) {
      refillTray(trial);
      if (!hasAnyValidMove(trial)) return false;
      if (trial.tray.every((p,i) => p.shapeId === state.tray[i]?.shapeId)) continue;
      state.tray = trial.tray;
      state.pieceCounter = trial.pieceCounter;
      state.rngSeed = trial.rngSeed;
      stock.refreshes--;
      return true;
    }
    return false;
  }

  // Only an explicit revival can replace a blocked tray.
  function dealRevivePieces(state) {
    const tiny = ['dot1', 'domH', 'domV'].map(findShape).filter(p => hasValidPlacementForPiece(state.board, p));
    if (!tiny.length) return false;
    const rng = makeRng(state.rngSeed++);
    state.tray = state.tray.map(() => {
      const pick = tiny[Math.floor(rng() * tiny.length)];
      return cloneShape(pick, 'p_' + (state.pieceCounter++), Math.floor(rng() * 10000));
    });
    return true;
  }

  function hint(state, reverseTies = false) {
    if (!canPlay(state)) return null;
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
          // Equally rated placements can produce different follow-up trays.
          if (!best || score > best.score || (reverseTies && score === best.score && slot === best.slot)) {
            best = { slot, r, c, cells: ev.cells, score };
          }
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

    if (state.side === 'front' && PRESETS[state.presetId].double) {
      state.frontCompleted = true;
      return { phase: 'flip_to_back' };
    }
    state.completed = true;
    return { phase: 'level_complete' };
  }

  return {
    GRID: GRID,
    movesLeft, outOfMoves, canPlay, revive, REVIVE_MOVES,
    crossTarget, crossWash, progress, hint, rotatedTray, rotateTray, refreshTray,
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
    triggerFinalRinse: triggerFinalRinse,
    refillTray: refillTray
  };
});
