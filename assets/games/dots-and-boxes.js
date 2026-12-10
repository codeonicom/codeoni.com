/* Dots and boxes, 4 by 4 boxes. Loaded only on this game's page. */
CodeOniGames.register('dots', function(kit){
  var A = kit.A, B = kit.B, el = kit.el, byScore = kit.byScore;
  var dots = {
    id: 'dots', eyebrow: 'Board game / Dots and boxes', title: 'Close the box.', unit: 'Boxes',
    blurb: 'Draw one line per turn. Finish the fourth side of a box to claim it and go again. Most boxes wins. Oni never passes up a free box.',
    hint: 'Pick a line between two dots.',
    init: function(){
      var r, c; this.h = []; this.v = []; this.own = []; this.last = null;
      for (r = 0; r < 5; r++) this.h.push([0,0,0,0]);
      for (r = 0; r < 4; r++){ this.v.push([0,0,0,0,0]); this.own.push([0,0,0,0]); }
    },
    canMove: function(){ return true; },
    sides: function(r, c){ return this.h[r][c] + this.h[r + 1][c] + this.v[r][c] + this.v[r][c + 1]; },
    boxes: function(m){ var out = m.t === 'h' ? [[m.r - 1, m.c], [m.r, m.c]] : [[m.r, m.c - 1], [m.r, m.c]]; return out.filter(function(b){ return b[0] >= 0 && b[0] < 4 && b[1] >= 0 && b[1] < 4; }); },
    free: function(){ var m = [], r, c; for (r = 0; r < 5; r++) for (c = 0; c < 4; c++) if (!this.h[r][c]) m.push({t:'h', r:r, c:c}); for (r = 0; r < 4; r++) for (c = 0; c < 5; c++) if (!this.v[r][c]) m.push({t:'v', r:r, c:c}); return m; },
    apply: function(m, p){
      var self = this, got = false; this[m.t][m.r][m.c] = 1; this.last = m;
      this.boxes(m).forEach(function(b){ if (!self.own[b[0]][b[1]] && self.sides(b[0], b[1]) === 4){ self.own[b[0]][b[1]] = p; got = true; } });
      return got;
    },
    score: function(p){ var n = 0; this.own.forEach(function(row){ row.forEach(function(v){ if (v === p) n++; }); }); return n; },
    done: function(){ var a = this.score(A), b = this.score(B); return a + b < 16 ? null : a === b ? 0 : a > b ? A : B; },
    endText: byScore,
    cpu: function(){
      var self = this, all = this.free();
      function near(m, n){ return self.boxes(m).filter(function(b){ return self.sides(b[0], b[1]) === n; }).length; }
      function pick(list){ return list[Math.floor(Math.random() * list.length)]; }
      var take = all.filter(function(m){ return near(m, 3) > 0; }); if (take.length) return pick(take);
      var safe = all.filter(function(m){ return near(m, 2) === 0; }); if (safe.length) return pick(safe);
      var least = Math.min.apply(null, all.map(function(m){ return near(m, 2); }));
      return pick(all.filter(function(m){ return near(m, 2) === least; }));
    },
    draw: function(board, human, p, go){
      var self = this;
      for (var i = 0; i < 9; i++) for (var j = 0; j < 9; j++) (function(i, j){
        var r = i >> 1, c = j >> 1, e;
        if (i % 2 === 0 && j % 2 === 0) e = el('span', 'pt');
        else if (i % 2 && j % 2){ var o = self.own[r][c]; e = el('span', 'bx' + (o === A ? ' a' : o === B ? ' b' : '')); }
        else {
          var t = i % 2 ? 'v' : 'h', on = self[t][r][c], isLast = self.last && self.last.t === t && self.last.r === r && self.last.c === c;
          e = el('button', 'ln ' + t + (on ? ' on' : human ? ' free' : ' wait') + (isLast ? ' last' : ''));
          e.setAttribute('aria-label', (t === 'h' ? 'Horizontal' : 'Vertical') + ' line, row ' + (r + 1) + ', column ' + (c + 1) + (on ? ', drawn' : ', open'));
          if (on || !human) e.setAttribute('aria-disabled', 'true'); else e.addEventListener('click', function(){ go({t:t, r:r, c:c}); });
        }
        board.appendChild(e);
      })(i, j);
    }
  };
  return dots;
});
