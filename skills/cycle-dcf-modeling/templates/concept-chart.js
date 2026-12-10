/* conceptChart(svg, spec) — 가설 개념도(정성 곡선) 렌더러. 의존성 없음.
   좌표는 모두 0..1 정규화. 곡선은 단조 3차 보간(Fritsch–Carlson)이라 점 사이에서 튀지 않는다.
   spec = {
     series:[{id, pts:[[x,y]...], color, dash, width, label}],
     bands:[{lo:id|pts, hi:id|pts, from, to, fill, label, lx, ly}],   // 두 곡선 사이 채움
     shade:[{from, to, label}],          // 세로 음영 구간
     phases:[{from, to, label}],         // 상단 국면 이름 + 경계 점선
     vlines:[{x, label}],                // 세로 점선 + 상단 라벨
     notes:[{x, y, text, anchor}],       // 자유 주석
     xticks:[[x,label]], xlabel, ylabel,
     legend: HTMLElement                 // 좁은 화면(W<560)에서 끝라벨 대신 보이는 범례
   } */
function conceptChart(svg, spec){
  const mono = pts => {
    const n = pts.length, x = pts.map(p => p[0]), y = pts.map(p => p[1]), d = [], m = [];
    for (let i = 0; i < n - 1; i++) d[i] = (y[i+1] - y[i]) / (x[i+1] - x[i]);
    m[0] = d[0]; m[n-1] = d[n-2];
    for (let i = 1; i < n - 1; i++) m[i] = d[i-1] * d[i] <= 0 ? 0 : (d[i-1] + d[i]) / 2;
    for (let i = 0; i < n - 1; i++) {
      if (d[i] === 0) { m[i] = m[i+1] = 0; continue; }
      const a = m[i] / d[i], b = m[i+1] / d[i], s = a*a + b*b;
      if (s > 9) { const t = 3 / Math.sqrt(s); m[i] = t*a*d[i]; m[i+1] = t*b*d[i]; }
    }
    return X => {
      if (X <= x[0]) return y[0];
      if (X >= x[n-1]) return y[n-1];
      let i = 0; while (X > x[i+1]) i++;
      const h = x[i+1] - x[i], t = (X - x[i]) / h, t2 = t*t, t3 = t2*t;
      return (2*t3 - 3*t2 + 1)*y[i] + (t3 - 2*t2 + t)*h*m[i] + (-2*t3 + 3*t2)*y[i+1] + (t3 - t2)*h*m[i+1];
    };
  };
  const esc = s => String(s).replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  const S = (spec.series || []).map(s => ({...s, f: mono(s.pts), a: s.pts[0][0], b: s.pts[s.pts.length-1][0]}));
  const fn = k => typeof k === 'string' ? S.find(s => s.id === k).f : mono(k);
  const draw = () => {
    const W = svg.clientWidth, H = svg.clientHeight;
    if (!W || !H) return;
    const wide = W >= 560;
    if (spec.legend) spec.legend.hidden = wide;
    const m = {l: spec.ylabel ? 30 : 12, r: wide ? 150 : 12, t: (spec.phases || spec.vlines) ? 34 : 14, b: spec.xticks ? 44 : 30};
    const X = u => m.l + u * (W - m.l - m.r), Y = v => H - m.b - v * (H - m.t - m.b);
    const path = (f, a, b, n = 80) => { let p = ''; for (let i = 0; i <= n; i++) { const u = a + (b - a) * i / n; p += (i ? 'L' : 'M') + X(u).toFixed(1) + ',' + Y(f(u)).toFixed(1); } return p; };
    let o = '<defs><marker id="ar' + spec.uid + '" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse"><path d="M0,0L10,5L0,10z" fill="var(--mute)"/></marker></defs>';
    (spec.shade || []).forEach(z => {
      o += `<rect x="${X(z.from)}" y="${m.t}" width="${X(z.to) - X(z.from)}" height="${H - m.t - m.b}" fill="var(--shade)"/>`;
      if (z.label) o += `<text x="${(X(z.from) + X(z.to)) / 2}" y="${m.t + 18}" text-anchor="middle" class="cl">${esc(z.label)}</text>`;
    });
    (spec.bands || []).forEach(bd => {
      const lo = fn(bd.lo), hi = fn(bd.hi), n = 60; let p = '';
      for (let i = 0; i <= n; i++) { const u = bd.from + (bd.to - bd.from) * i / n; p += (i ? 'L' : 'M') + X(u) + ',' + Y(hi(u)); }
      for (let i = n; i >= 0; i--) { const u = bd.from + (bd.to - bd.from) * i / n; p += 'L' + X(u) + ',' + Y(lo(u)); }
      o += `<path d="${p}Z" fill="${bd.fill || 'var(--band)'}" opacity=".9"/>`;
      if (bd.label) { const lx = bd.lx ?? (bd.from + bd.to) / 2, ly = bd.ly ?? (lo(lx) + hi(lx)) / 2; o += `<text x="${X(lx)}" y="${Y(ly) + 5}" text-anchor="middle" class="cl b">${esc(bd.label)}</text>`; }
    });
    (spec.phases || []).forEach((p, i) => {
      if (i) o += `<line x1="${X(p.from)}" x2="${X(p.from)}" y1="${m.t - 6}" y2="${H - m.b}" stroke="var(--mute)" stroke-dasharray="4 4"/>`;
      o += `<text x="${(X(p.from) + X(p.to)) / 2}" y="${m.t - 14}" text-anchor="middle" class="cl b">${esc(wide || !p.short ? p.label : p.short)}</text>`;
    });
    (spec.vlines || []).forEach(v => {
      o += `<line x1="${X(v.x)}" x2="${X(v.x)}" y1="${m.t - 4}" y2="${H - m.b}" stroke="var(--ink)" stroke-dasharray="5 4"/>`;
      if (v.label) o += `<text x="${X(v.x)}" y="${m.t - 12}" text-anchor="middle" class="cl b">${esc(v.label)}</text>`;
    });
    S.forEach(s => o += `<path d="${path(s.f, s.a, s.b)}" fill="none" stroke="${s.color}" stroke-width="${s.width || 3}" stroke-linecap="round" ${s.dash ? 'stroke-dasharray="' + s.dash + '"' : ''}/>`);
    o += `<line x1="${m.l}" y1="${H - m.b}" x2="${W - m.r + (wide ? 8 : 0)}" y2="${H - m.b}" stroke="var(--mute)" marker-end="url(#ar${spec.uid})"/>`;
    o += `<line x1="${m.l}" y1="${H - m.b}" x2="${m.l}" y2="${m.t - 8}" stroke="var(--mute)" marker-end="url(#ar${spec.uid})"/>`;
    (spec.xticks || []).forEach(([u, t], i) => { if (wide || i % 2 === 0 || spec.xticks.length < 5) o += `<text x="${X(u)}" y="${H - m.b + 18}" text-anchor="middle" class="cl m">${esc(t)}</text>`; });
    if (spec.xlabel) o += `<text x="${W - m.r}" y="${H - 6}" text-anchor="end" class="cl m">${esc(spec.xlabel)}</text>`;
    if (spec.ylabel) o += `<text transform="translate(14 ${(m.t + H - m.b) / 2}) rotate(-90)" text-anchor="middle" class="cl m">${esc(spec.ylabel)}</text>`;
    (spec.notes || []).forEach(nn => o += `<text x="${X(nn.x)}" y="${Y(nn.y)}" text-anchor="${nn.anchor || 'start'}" class="cl m">${esc(nn.text)}</text>`);
    if (wide) {
      const L = S.filter(s => s.label).map(s => ({s, y: Y(s.f(s.b)), x: X(s.b)})).sort((a, b) => a.y - b.y);
      for (let i = 1; i < L.length; i++) if (L[i].y - L[i-1].y < 34) L[i].y = L[i-1].y + 34;
      L.forEach(l => {
        const words = String(l.s.label).split('\n');
        o += `<text x="${l.x + 10}" y="${l.y + 4 - (words.length - 1) * 8}" class="cl b" style="fill:${l.s.color}">` + words.map((w, i) => `<tspan x="${l.x + 10}" dy="${i ? 16 : 0}">${esc(w)}</tspan>`).join('') + '</text>';
      });
    }
    svg.innerHTML = o;
  };
  if (spec.legend) spec.legend.innerHTML = S.filter(s => s.label).map(s => `<span><i style="border-top:3px ${s.dash ? 'dashed' : 'solid'} ${s.color}"></i>${esc(String(s.label).replace('\n', ' '))}</span>`).join('');
  const ro = new ResizeObserver(draw); ro.observe(svg); draw();
}
