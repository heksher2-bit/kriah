// alignment of clip transcripts (R) to expected lines
window.__ALIGN = async function () {
  const D = await (await fetch('audio/gemchk/aligninput.json?v=' + Date.now())).json();
  const LET = { "א'": 'אלף', "ב'": 'בית', "ג'": 'גימל', "ד'": 'דלת' };
  const norm = s => { s = String(s || '').trim(); if (LET[s]) s = LET[s]; return s.replace(/[֑-ׇ]/g, '').replace(/[^א-ת0-9]/g, ''); };
  const lev = (a, b) => { const m = a.length, n = b.length; if (!m) return n; if (!n) return m; let p = new Array(n + 1), c = new Array(n + 1); for (let j = 0; j <= n; j++) p[j] = j; for (let i = 1; i <= m; i++) { c[0] = i; for (let j = 1; j <= n; j++) c[j] = Math.min(p[j] + 1, c[j - 1] + 1, p[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1)); [p, c] = [c, p]; } return p[n]; };
  const sim = (a, b) => { a = norm(a); b = norm(b); const mx = Math.max(a.length, b.length); return mx ? 1 - lev(a, b) / mx : 1; };
  // build per batch clip transcript arrays
  const T = D.L.map(l => new Array(l.length).fill(null));
  D.CH.forEach((c, ci) => { const r = R[ci]; if (!r) return; c.idx.forEach((ix, k) => { T[c.b - 1][ix] = r[k] !== undefined ? r[k] : null; }); });
  const out = [];
  for (let b = 0; b < D.L.length; b++) {
    const L = D.L[b], C = T[b], n = C.length, m = L.length;
    if (C.some(x => x === null)) { out.push({ b: b + 1, missing: true }); continue; }
    const NEG = -1e9; const dp = Array.from({ length: n + 1 }, () => new Float64Array(m + 1).fill(NEG)); const bk = Array.from({ length: n + 1 }, () => new Int32Array(m + 1));
    dp[0][0] = 0;
    for (let i = 0; i <= n; i++) for (let j = 0; j <= m; j++) {
      const v = dp[i][j]; if (v <= NEG / 2) continue;
      for (let a = 0; a <= 3; a++) for (let k = 0; k <= 2; k++) {
        if (a === 0 && k === 0) continue; if (i + a > n || j + k > m) continue;
        let s;
        if (k === 0) s = -0.8; // junk clip
        else if (a === 0) s = -1.5; // line with no audio
        else { s = sim(C.slice(i, i + a).join(''), L.slice(j, j + k).join('')); if (a > 1 || k > 1) s -= 0.15 * (a - 1 + k - 1); }
        const nv = v + s; if (nv > dp[i + a][j + k]) { dp[i + a][j + k] = nv; bk[i + a][j + k] = a * 10 + k; }
      }
    }
    let i = n, j = m; const path = [];
    while (i > 0 || j > 0) { const c = bk[i][j]; const a = Math.floor(c / 10), k = c % 10; path.push([i - a, a, j - k, k]); i -= a; j -= k; }
    path.reverse();
    const anom = [];
    path.forEach(([ci, a, lj, k]) => { const s = (a && k) ? sim(C.slice(ci, ci + a).join(''), L.slice(lj, lj + k).join('')) : 0; if (a !== 1 || k !== 1 || s < 0.75) anom.push([ci, a, lj, k, Math.round(s * 100)]); });
    out.push({ b: b + 1, anom });
  }
  window.__AL = out; return out.map(o => o.b + ':' + (o.missing ? 'missing' : o.anom.length)).join(' ');
};
