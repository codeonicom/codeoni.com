/* Four in a row, 7 columns by 6 rows. Loaded only on this game's page. */
CodeOniGames.register('four', function(kit){
  var A = kit.A, B = kit.B, el = kit.el, disc = kit.disc, label = kit.label, other = kit.other;
  var LINES4 = [], ORDER = [3,2,4,1,5,0,6], SC = [0,1,6,40,0];
  (function(){ [[0,1],[1,0],[1,1],[1,-1]].forEach(function(d){ for (var r = 0; r < 6; r++) for (var c = 0; c < 7; c++){ var er = r + 3 * d[0], ec = c + 3 * d[1]; if (er < 6 && ec >= 0 && ec < 7) LINES4.push([0,1,2,3].map(function(k){ return (r + k * d[0]) * 7 + c + k * d[1]; })); } }); })();
  function drop(g, c){ for (var r = 5; r >= 0; r--) if (!g[r * 7 + c]) return r; return -1; }
  function line4(g, p){ for (var i = 0; i < LINES4.length; i++){ var w = LINES4[i]; if (g[w[0]] === p && g[w[1]] === p && g[w[2]] === p && g[w[3]] === p) return w; } return null; }
  function weigh(g, p){
    var s = 0, o = other(p), i, k, r;
    for (i = 0; i < LINES4.length; i++){ var m = 0, t = 0; for (k = 0; k < 4; k++){ var v = g[LINES4[i][k]]; if (v === p) m++; else if (v === o) t++; } if (m && t) continue; s += m ? SC[m] : -SC[t]; }
    for (r = 0; r < 6; r++){ if (g[r * 7 + 3] === p) s += 3; else if (g[r * 7 + 3] === o) s -= 3; }
    return s;
  }
  function nega(g, p, d, al, be){
    if (line4(g, other(p))) return -100000 - d;
    var cols = ORDER.filter(function(c){ return !g[c]; }); if (!cols.length) return 0;
    if (d === 0) return weigh(g, p);
    var best = -1e9;
    for (var i = 0; i < cols.length; i++){
      var idx = drop(g, cols[i]) * 7 + cols[i]; g[idx] = p;
      var v = -nega(g, other(p), d - 1, -be, -al); g[idx] = 0;
      if (v > best) best = v; if (best > al) al = best; if (al >= be) break;
    }
    return best;
  }
  var four = {
    id: 'four', eyebrow: 'Board game / Four in a row', title: 'Four in a row.', unit: 'Rounds won',
    blurb: 'Drop a disc into a column. First to line up four across, down or diagonally wins. Oni looks five moves ahead.',
    hint: 'Pick any column.', wins: {1:0, 2:0},
    clear: function(){ this.wins = {1:0, 2:0}; },
    init: function(){ this.g = []; for (var i = 0; i < 42; i++) this.g.push(0); this.last = -1; this.line = null; },
    canMove: function(){ return true; },
    apply: function(c, p){ this.last = drop(this.g, c) * 7 + c; this.g[this.last] = p; return false; },
    score: function(p){ return this.wins[p]; },
    done: function(){
      var w = line4(this.g, A) || line4(this.g, B);
      if (w){ this.line = w; var p = this.g[w[0]]; this.wins[p]++; return p; }
      return this.g.slice(0, 7).every(Boolean) ? 0 : null;
    },
    endText: function(w){ return w ? ' with four in a row.' : 'A draw. The board is full.'; },
    cpu: function(){
      var g = this.g, best = -1, top = -1e9;
      ORDER.forEach(function(c){ if (g[c]) return; var idx = drop(g, c) * 7 + c; g[idx] = B; var v = -nega(g, A, 4, -1e9, 1e9); g[idx] = 0; if (v > top){ top = v; best = c; } });
      return best;
    },
    draw: function(board, human, p, go){
      var self = this;
      for (var r = 0; r < 6; r++) for (var c = 0; c < 7; c++) (function(r, c){
        var i = r * 7 + c, v = self.g[i], open = human && drop(self.g, c) >= 0, ok = human && drop(self.g, c) === r;
        var b = el('button', 'cell' + (ok ? ' ok' : '') + (self.line && self.line.indexOf(i) >= 0 ? ' win' : ''));
        b.setAttribute('aria-label', 'Column ' + (c + 1) + ', row ' + (r + 1) + ', ' + (v ? label(v) : ok ? 'empty, a disc lands here' : 'empty'));
        if (!open) b.setAttribute('aria-disabled', 'true'); else { b.style.cursor = 'pointer'; b.addEventListener('click', function(){ go(c); }); }
        if (v){ var d = disc(v, i !== self.last); if (i === self.last){ d.classList.add('fall'); d.style.setProperty('--rows', r + 1); } b.appendChild(d); }
        board.appendChild(b);
      })(r, c);
      /* distance between rows, so the newest disc can fall from above the board */
      board.style.setProperty('--pitch', (board.children[7].offsetTop - board.children[0].offsetTop) + 'px');
    }
  };
  return four;
});
