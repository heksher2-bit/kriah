// two-stage alignment: clips <-> transcript strings (by duration), then units <-> lines (by text)
window.__ALIGN2 = async function () {
  const D = await (await fetch('audio/gemchk/aligninput.json?v=2')).json();
  const S = await (await fetch('audio/gemchk/segs.json?v=' + Date.now())).json();
  const LET = { "א'": 'אלף', "ב'": 'בית', "ג'": 'גימל', "ד'": 'דלת', "ד": 'דלת' };
  const norm = s => { s = String(s || '').trim(); if (LET[s]) s = LET[s]; return s.replace(/[֑-ׇ]/g, '').replace(/[^א-ת0-9]/g, ''); };
  const clen = s => { const n = norm(s); return n.replace(/[0-9]+/g, 'xxxxxxxxx').length; };
  const lev = (a, b) => { const m = a.length, n = b.length; if (!m) return n; if (!n) return m; let p = new Array(n + 1), c = new Array(n + 1); for (let j = 0; j <= n; j++) p[j] = j; for (let i = 1; i <= m; i++) { c[0] = i; for (let j = 1; j <= n; j++) c[j] = Math.min(p[j] + 1, c[j - 1] + 1, p[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1)); [p, c] = [c, p]; } return p[n]; };
  const sim = (a, b) => { a = norm(a); b = norm(b); if (/[0-9]/.test(a)) return 0.95; const mx = Math.max(a.length, b.length); return mx ? 1 - lev(a, b) / mx : 1; };
  const units = {}; // batch -> [{c0,c1,t}]
  D.CH.forEach((c, ci) => {
    const T = R[ci] || [], b = c.b, segs = S[String(b)];
    const n = c.idx.length, m = T.length; const dur = c.idx.map(ix => (segs[ix][1] - segs[ix][0]) / 100);
    const NEG = -1e9, dp = Array.from({ length: n + 1 }, () => new Float64Array(m + 1).fill(NEG)), bk = Array.from({ length: n + 1 }, () => new Int32Array(m + 1));
    dp[0][0] = 0;
    for (let i = 0; i <= n; i++) for (let j = 0; j <= m; j++) {
      const v = dp[i][j]; if (v <= NEG / 2) continue;
      for (let a = 1; a <= 3; a++) for (let k = 1; k <= 3; k++) {
        if (a > 1 && k > 1) continue; if (i + a > n || j + k > m) continue;
        let d = 0; for (let x = i; x < i + a; x++) d += dur[x];
        let ch = 0; for (let y = j; y < j + k; y++) ch += clen(T[y]);
        const pred = 0.15 * a + 0.085 * ch + 0.05;
        const s = -Math.abs(Math.log(Math.max(d, 0.1) / pred)) - 0.35 * (a + k - 2);
        if (v + s > dp[i + a][j + k]) { dp[i + a][j + k] = v + s; bk[i + a][j + k] = a * 10 + k; }
      }
    }
    let i = n, j = m; const g = [];
    while (i > 0 || j > 0) { const q = bk[i][j]; const a = Math.floor(q / 10), k = q % 10; if (!a && !k) break; g.push([i - a, a, j - k, k]); i -= a; j -= k; }
    g.reverse();
    units[b] = units[b] || [];
    g.forEach(([i0, a, j0, k]) => units[b].push({ c0: c.idx[i0], c1: c.idx[i0 + a - 1], t: T.slice(j0, j0 + k).join(' ') }));
  });
  const out = {};
  for (const b of Object.keys(units)) {
    const U = units[b], L = D.L[b - 1], n = U.length, m = L.length;
    const NEG = -1e9, dp = Array.from({ length: n + 1 }, () => new Float64Array(m + 1).fill(NEG)), bk = Array.from({ length: n + 1 }, () => new Int32Array(m + 1));
    dp[0][0] = 0;
    for (let i = 0; i <= n; i++) for (let j = 0; j <= m; j++) {
      const v = dp[i][j]; if (v <= NEG / 2) continue;
      for (let a = 0; a <= 3; a++) for (let k = 0; k <= 2; k++) {
        if (!a && !k) continue; if (i + a > n || j + k > m) continue;
        let s; if (!k) s = -0.8 * a; else if (!a) s = -1.2 * k;
        else { s = sim(U.slice(i, i + a).map(u => u.t).join(''), L.slice(j, j + k).join('')); if (a > 1 || k > 1) s -= 0.15 * (a + k - 2); }
        if (v + s > dp[i + a][j + k]) { dp[i + a][j + k] = v + s; bk[i + a][j + k] = a * 10 + k; }
      }
    }
    let i = n, j = m; const g = [];
    while (i > 0 || j > 0) { const q = bk[i][j]; const a = Math.floor(q / 10), k = q % 10; g.push([i - a, a, j - k, k]); i -= a; j -= k; }
    g.reverse();
    out[b] = g.map(([i0, a, j0, k]) => { const s = (a && k) ? sim(U.slice(i0, i0 + a).map(u => u.t).join(''), L.slice(j0, j0 + k).join('')) : 0; return [a ? U[i0].c0 : -1, a ? U[i0 + a - 1].c1 : -1, j0, k, Math.round(s * 100), a ? U.slice(i0, i0 + a).map(u => u.t).join(' | ').slice(0, 60) : '']; });
  }
  window.__G2 = out;
  // compact: per batch list of [c0,c1,line,k,sim] (k=1 normal)
  window.__G2C = Object.fromEntries(Object.entries(out).map(([b, g]) => [b, g.map(x => x.slice(0, 5))]));
  return Object.entries(out).map(([b, g]) => b + ':' + g.length + ' bad' + g.filter(x => x[3] !== 1 || x[4] < 75).length).join(' ');
};
