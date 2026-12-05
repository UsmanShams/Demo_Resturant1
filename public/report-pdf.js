/* Report PDFs, made in the browser: works the same with the server and in the demo, needs no library, and shows
   any language the device can show. Each A4 page is drawn on a canvas and stored in the PDF as a picture
   (losslessly compressed where the browser can, JPEG otherwise). Loaded only when someone downloads a PDF.

   ReportPDF.make(doc) -> Promise<Blob>
   doc: { org, logo, title, period, note, made, accent,
          blocks: [ { kpis: [{ label, value, sub }] }
                  | { chart: { title, sub, points: [{ label, v, value }] } }   (value: the text above a bar)
                  | { table: { title, sub, cols: [{ h, w, right }], rows: [[...]], foot: [...], more } } ] } */
(function (root) {
  'use strict';
  const PW = 595.28, PH = 841.89, M = 40, S = 2.5; // A4 in points, margin, pixels per point
  const FONT = 'Figtree, system-ui, -apple-system, "Segoe UI", Roboto, Arial, sans-serif';
  const INK = '#1A1714', MUTE = '#6F685F', LINE = '#E6E1DA', SOFT = '#F6F3EF';

  function layout(doc) {
    const pages = [];
    let g = null, y = 0;
    const measure = document.createElement('canvas').getContext('2d');
    const page = () => {
      const c = document.createElement('canvas');
      c.width = Math.round(PW * S); c.height = Math.round(PH * S); g = c.getContext('2d'); g.scale(S, S); g.fillStyle = '#fff'; g.fillRect(0, 0, PW, PH);
      pages.push(c); y = M;
      if (pages.length > 1) { // running header
        text(`${doc.org} · ${doc.title} · ${doc.period}`, M, y + 8, { size: 8.5, color: MUTE, max: PW - 2 * M });
        line(M, y + 16, PW - M, y + 16); y += 30;
      }
    };
    const font = (o) => `${o.bold ? 700 : o.semi ? 600 : 400} ${o.size || 10}px ${FONT}`;
    const width = (t, o = {}) => { measure.font = font(o); return measure.measureText(t).width; };
    const fit = (t, max, o) => { t = String(t ?? ''); if (!max || width(t, o) <= max) return t; while (t.length > 1 && width(t + '…', o) > max) t = t.slice(0, -1); return t + '…'; };
    function text(t, x, yy, o = {}) {
      t = fit(t, o.max, o);
      if (!g) return;
      g.font = font(o); g.fillStyle = o.color || INK; g.textBaseline = 'alphabetic';
      g.textAlign = o.right ? 'right' : o.center ? 'center' : 'left'; g.fillText(t, x, yy);
    }
    const rect = (x, yy, w, h, color, r = 0) => { if (!g) return; g.fillStyle = color; g.beginPath(); if (r && g.roundRect) g.roundRect(x, yy, w, h, r); else g.rect(x, yy, w, h); g.fill(); };
    const line = (x1, y1, x2, y2, color = LINE, w = 0.75) => { if (!g) return; g.strokeStyle = color; g.lineWidth = w; g.beginPath(); g.moveTo(x1, y1); g.lineTo(x2, y2); g.stroke(); };
    const room = (h) => { if (y + h > PH - M - 18) page(); };

    page();
    // title block
    rect(0, 0, PW, 5, doc.accent);
    let tx = M;
    if (doc.logoImg) { if (g) { g.save(); g.beginPath(); if (g.roundRect) g.roundRect(M, y, 40, 40, 9); else g.rect(M, y, 40, 40); g.clip(); const im = doc.logoImg, k = Math.max(40 / im.width, 40 / im.height); g.drawImage(im, M + (40 - im.width * k) / 2, y + (40 - im.height * k) / 2, im.width * k, im.height * k); g.restore(); } tx = M + 52; }
    else { rect(M, y, 40, 40, doc.accent, 9); text((doc.org || 'R').trim()[0]?.toUpperCase() || 'R', M + 20, y + 27, { size: 19, bold: true, color: '#fff', center: true }); tx = M + 52; }
    text(doc.org, tx, y + 16, { size: 15, bold: true, max: PW - M - tx });
    text(doc.made, tx, y + 32, { size: 9, color: MUTE, max: PW - M - tx });
    y += 66;
    text(doc.title, M, y, { size: 24, bold: true, max: PW - 2 * M }); y += 20;
    text(doc.period, M, y, { size: 12, semi: true, color: MUTE, max: PW - 2 * M }); y += 14;
    if (doc.note) { text(doc.note, M, y, { size: 9, color: MUTE, max: PW - 2 * M }); y += 12; }
    y += 14;

    const W = PW - 2 * M;
    for (const b of doc.blocks) {
      if (b.kpis) {
        const n = b.kpis.length, gap = 10, w = (W - gap * (n - 1)) / n, h = 62;
        room(h + 16);
        b.kpis.forEach((k, i) => {
          const x = M + i * (w + gap);
          rect(x, y, w, h, SOFT, 8);
          text(k.label, x + 10, y + 16, { size: 8.5, semi: true, color: MUTE, max: w - 20 });
          text(k.value, x + 10, y + 37, { size: k.value.length > 14 ? 13 : 16, bold: true, max: w - 20 });
          if (k.sub) text(k.sub, x + 10, y + 52, { size: 8.5, color: MUTE, max: w - 20 });
        });
        y += h + 22;
      }
      if (b.chart) {
        const c = b.chart, h = 150, top = 26;
        room(top + h + 34);
        text(c.title, M, y + 12, { size: 12.5, bold: true });
        if (c.sub) text(c.sub, M + width(c.title, { size: 12.5, bold: true }) + 8, y + 12, { size: 9, color: MUTE });
        y += top;
        const pts = c.points, n = Math.max(1, pts.length), slot = W / n, bw = Math.max(1.5, Math.min(34, slot * 0.7)), mx = Math.max(1, ...pts.map((p) => p.v));
        const showVal = n <= 16, step = Math.ceil(n / (n > 40 ? 12 : 16)), base = y + h;
        line(M, base, M + W, base, LINE, 0.75);
        pts.forEach((p, i) => {
          const x = M + i * slot + (slot - bw) / 2, bh = p.v ? Math.max(1.5, (p.v / mx) * (h - 16)) : 0;
          if (bh) rect(x, base - bh, bw, bh, p.hi ? INK : doc.accent, Math.min(3, bw / 3));
          if (showVal && p.v) text(p.value, x + bw / 2, base - bh - 4, { size: 7.5, semi: true, center: true, color: INK });
          if (i % step === 0) text(p.label, x + bw / 2, base + 11, { size: 7.5, color: MUTE, center: true, max: slot * step - 2 });
        });
        y = base + 34;
      }
      if (b.table) {
        const t = b.table, rh = 17, tw = t.cols.reduce((a, c) => a + (c.w || 1), 0);
        const xs = []; let acc = M; for (const c of t.cols) { xs.push(acc); acc += (c.w || 1) / tw * W; }
        const cw = (i) => (i < t.cols.length - 1 ? xs[i + 1] : M + W) - xs[i];
        const head = () => {
          rect(M, y, W, rh + 2, SOFT, 4);
          t.cols.forEach((c, i) => text(c.h, c.right ? xs[i] + cw(i) - 6 : xs[i] + 6, y + 12, { size: 8, bold: true, color: MUTE, right: c.right, max: cw(i) - 12 }));
          y += rh + 4;
        };
        const row = (r, bold) => {
          r.forEach((v, i) => { const c = t.cols[i]; text(v, c.right ? xs[i] + cw(i) - 6 : xs[i] + 6, y + 12, { size: 9, bold, semi: !bold && i === 0, right: c.right, max: cw(i) - 12 }); });
          y += rh; line(M, y, M + W, y);
        };
        room(30 + rh * Math.min(4, t.rows.length + 1));
        text(t.title, M, y + 12, { size: 12.5, bold: true });
        if (t.sub) text(t.sub, M + width(t.title, { size: 12.5, bold: true }) + 8, y + 12, { size: 9, color: MUTE });
        y += 22; head();
        for (const r of t.rows) { if (y + rh > PH - M - 18) { page(); text(`${t.title} (continued)`, M, y + 12, { size: 10.5, bold: true }); y += 20; head(); } row(r); }
        if (t.foot) { if (y + rh > PH - M - 18) { page(); head(); } row(t.foot, true); }
        if (t.more) { y += 4; text(t.more, M, y + 10, { size: 8.5, color: MUTE, max: W }); y += 14; }
        y += 20;
      }
    }
    // footers, now that the number of pages is known
    pages.forEach((c, i) => {
      const x = c.getContext('2d');
      x.font = `400 8px ${FONT}`; x.fillStyle = MUTE; x.textBaseline = 'alphabetic';
      x.textAlign = 'left'; x.fillText(fit(`${doc.org} · ${doc.title}`, W - 80, { size: 8 }), M, PH - M + 14);
      x.textAlign = 'right'; x.fillText(`Page ${i + 1} of ${pages.length}`, PW - M, PH - M + 14);
    });
    return pages;
  }

  /* ---------- the PDF file ---------- */
  const enc = new TextEncoder();
  const pdfText = (t) => { // a PDF text string in UTF-16 so any language works in the document's title
    let h = 'FEFF'; for (const ch of String(t)) { const c = ch.codePointAt(0); if (c > 0xffff) { const v = c - 0x10000; h += (0xd800 + (v >> 10)).toString(16).padStart(4, '0') + (0xdc00 + (v & 1023)).toString(16).padStart(4, '0'); } else h += c.toString(16).padStart(4, '0'); }
    return `<${h.toUpperCase()}>`;
  };
  async function picture(c) {
    const w = c.width, h = c.height;
    if (typeof CompressionStream === 'function') {
      // RGB rows, each with the PNG "Up" filter (the difference from the row above), deflated: lossless, small
      const px = c.getContext('2d').getImageData(0, 0, w, h).data, rowLen = w * 3, raw = new Uint8Array((rowLen + 1) * h);
      let o = 0, prev = new Uint8Array(rowLen), cur = new Uint8Array(rowLen);
      for (let yy = 0; yy < h; yy++) {
        for (let x = 0, i = yy * w * 4, j = 0; x < w; x++, i += 4) { cur[j++] = px[i]; cur[j++] = px[i + 1]; cur[j++] = px[i + 2]; }
        raw[o++] = 2; for (let j = 0; j < rowLen; j++) raw[o++] = (cur[j] - prev[j]) & 255;
        const t = prev; prev = cur; cur = t;
      }
      const bytes = new Uint8Array(await new Response(new Blob([raw]).stream().pipeThrough(new CompressionStream('deflate'))).arrayBuffer());
      return { w, h, bytes, dict: `/Filter /FlateDecode /DecodeParms << /Predictor 15 /Colors 3 /BitsPerComponent 8 /Columns ${w} >>` };
    }
    const b64 = c.toDataURL('image/jpeg', 0.92).split(',')[1], bin = atob(b64), bytes = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
    return { w, h, bytes, dict: '/Filter /DCTDecode' };
  }
  function file(pics, title) {
    const parts = [], offs = []; let size = 0;
    const put = (x) => { const b = typeof x === 'string' ? enc.encode(x) : x; parts.push(b); size += b.length; };
    const obj = (n, body, stream) => { offs[n] = size; put(`${n} 0 obj\n${body}\n`); if (stream) { put('stream\n'); put(stream); put('\nendstream\n'); } put('endobj\n'); };
    const n = pics.length, d = new Date(), pad = (v) => String(v).padStart(2, '0');
    put('%PDF-1.4\n'); put(new Uint8Array([37, 226, 227, 207, 211, 10])); // the second line marks the file as binary
    obj(1, '<< /Type /Catalog /Pages 2 0 R >>');
    obj(2, `<< /Type /Pages /Count ${n} /Kids [${pics.map((_, i) => `${4 + i * 3} 0 R`).join(' ')}] >>`);
    obj(3, `<< /Title ${pdfText(title)} /Producer (Restaurant platform) /CreationDate (D:${d.getFullYear()}${pad(d.getMonth() + 1)}${pad(d.getDate())}${pad(d.getHours())}${pad(d.getMinutes())}${pad(d.getSeconds())}) >>`);
    pics.forEach((p, i) => {
      const pg = 4 + i * 3, ct = enc.encode(`q ${PW} 0 0 ${PH} 0 0 cm /Im0 Do Q`);
      obj(pg, `<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${PW} ${PH}] /Resources << /XObject << /Im0 ${pg + 2} 0 R >> >> /Contents ${pg + 1} 0 R >>`);
      obj(pg + 1, `<< /Length ${ct.length} >>`, ct);
      obj(pg + 2, `<< /Type /XObject /Subtype /Image /Width ${p.w} /Height ${p.h} /ColorSpace /DeviceRGB /BitsPerComponent 8 ${p.dict} /Length ${p.bytes.length} >>`, p.bytes);
    });
    const count = 4 + n * 3, xref = size;
    put(`xref\n0 ${count}\n0000000000 65535 f \n`);
    for (let i = 1; i < count; i++) put(`${String(offs[i]).padStart(10, '0')} 00000 n \n`);
    put(`trailer\n<< /Size ${count} /Root 1 0 R /Info 3 0 R >>\nstartxref\n${xref}\n%%EOF\n`);
    return new Blob(parts, { type: 'application/pdf' });
  }

  const loadImg = (src) => new Promise((ok) => { if (!src) return ok(null); const im = new Image(); im.onload = () => ok(im); im.onerror = () => ok(null); im.src = src; setTimeout(() => ok(null), 4000); });
  async function build(doc) {
    const pages = layout(doc), pics = [];
    try { for (const c of pages) { pics.push(await picture(c)); c.width = c.height = 0; } } // free each page as soon as it is stored
    finally { for (const c of pages) c.width = c.height = 0; }
    return file(pics, `${doc.org} · ${doc.title} · ${doc.period}`);
  }
  async function make(doc) {
    try { await Promise.all(['400', '600', '700'].map((w) => document.fonts.load(`${w} 10px ${FONT}`))); } catch { /* the device's own font then */ }
    const logoImg = await loadImg(doc.logo);
    try { return await build({ ...doc, logoImg }); }
    catch (e) { if (!logoImg) throw e; return build({ ...doc, logoImg: null }); } // a logo the browser will not let us copy: leave it out
  }
  root.ReportPDF = { make };
})(typeof self !== 'undefined' ? self : this);
