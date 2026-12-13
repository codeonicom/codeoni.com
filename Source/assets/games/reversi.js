/* Reversi, 6 by 6. Loaded only on this game's page. */
CodeOniGames.register('reversi', function(kit){
  var A = kit.A, B = kit.B, el = kit.el, disc = kit.disc, label = kit.label, byScore = kit.byScore;
  var DIRS = [[-1,-1],[-1,0],[-1,1],[0,-1],[0,1],[1,-1],[1,0],[1,1]];
  var WEIGHT = [[40,-8,6,6,-8,40],[-8,-14,1,1,-14,-8],[6,1,2,2,1,6],[6,1,2,2,1,6],[-8,-14,1,1,-14,-8],[40,-8,6,6,-8,40]];
  var reversi = {
    id: 'reversi', eyebrow: 'Board game / Reversi 6x6', title: 'Can you beat Oni?', unit: 'Discs',
    blurb: 'Trap a line of the other colour between two of yours and it flips. Most discs at the end wins. The computer plays as Oni. She likes corners.',
    hint: 'Dashed circles show where you can play.',
    init: function(){ var g = this.g = []; for (var r = 0; r < 6; r++) g.push([0,0,0,0,0,0]); g[2][2] = B; g[3][3] = B; g[2][3] = A; g[3][2] = A; this.last = null; },
    flips: function(r, c, p){
      var g = this.g, out = []; if (g[r][c]) return out;
      DIRS.forEach(function(d){
        var line = [], y = r + d[0], x = c + d[1];
        while (y >= 0 && y < 6 && x >= 0 && x < 6 && g[y][x] && g[y][x] !== p){ line.push([y, x]); y += d[0]; x += d[1]; }
        if (line.length && y >= 0 && y < 6 && x >= 0 && x < 6 && g[y][x] === p) out = out.concat(line);
      });
      return out;
    },
    moves: function(p){ var m = []; for (var r = 0; r < 6; r++) for (var c = 0; c < 6; c++){ var f = this.flips(r, c, p); if (f.length) m.push({r:r, c:c, f:f}); } return m; },
    canMove: function(p){ return this.moves(p).length > 0; },
    apply: function(m, p){ var g = this.g; this.flips(m.r, m.c, p).forEach(function(s){ g[s[0]][s[1]] = p; }); g[m.r][m.c] = p; this.last = m; return false; },
    score: function(p){ var n = 0; this.g.forEach(function(row){ row.forEach(function(v){ if (v === p) n++; }); }); return n; },
    done: function(){ if (this.canMove(A) || this.canMove(B)) return null; var a = this.score(A), b = this.score(B); return a === b ? 0 : a > b ? A : B; },
    endText: byScore,
    cpu: function(){
      var best = null, top = -1e9;
      this.moves(B).forEach(function(m){ var s = WEIGHT[m.r][m.c] + m.f.length; m.f.forEach(function(q){ s += WEIGHT[q[0]][q[1]] * 0.25; }); if (s > top){ top = s; best = m; } });
      return best;
    },
    draw: function(board, human, p, go){
      var self = this, legal = human ? this.moves(p) : [];
      for (var r = 0; r < 6; r++) for (var c = 0; c < 6; c++) (function(r, c){
        var v = self.g[r][c], isLast = self.last && self.last.r === r && self.last.c === c;
        var ok = legal.some(function(m){ return m.r === r && m.c === c; });
        var b = el('button', 'cell' + (ok ? ' ok' : '') + (isLast ? ' last' : ''));
        b.setAttribute('aria-label', 'Row ' + (r + 1) + ', column ' + (c + 1) + ', ' + (v ? label(v) : ok ? 'empty, playable' : 'empty'));
        if (!ok) b.setAttribute('aria-disabled', 'true');
        if (v) b.appendChild(disc(v, !isLast));
        if (ok) b.addEventListener('click', function(){ go({r:r, c:c}); });
        board.appendChild(b);
      })(r, c);
    }
  };
  return reversi;
});
