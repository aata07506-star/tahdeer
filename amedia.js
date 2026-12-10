/* =====================================================================
   أرشفة الصور القديمة: تنزيلها ملف ZIP على الجوال ثم مسحها من التخزين
   للرئيس فقط — أوراق العمال (الإقامة والرخصة) لا تُمسح أبداً
   ===================================================================== */
const FREE_BYTES = 1024 * 1024 * 1024; // الخطة المجانية: 1 جيجا للملفات
const MED = { usage: null, loading: false, months: null, saved: {}, busy: null, before: 6 };
const fmtMB = b => (b / 1048576).toFixed(b < 10485760 ? 1 : 0) + ' ميجا';

async function medUsage(force) {
  if (MED.loading || (MED.usage && !force)) return;
  MED.loading = true;
  const { data, error } = await sb.rpc('media_usage');
  MED.loading = false;
  MED.usage = error ? { err: errMsg(error) } : (data && data[0]) || { files: 0, bytes: 0 };
  if (A.tab === 'set') aRender(true);
}

function aMediaBox() {
  if (!MED.usage) medUsage();
  const u = MED.usage;
  let h = '<h2>🗄 مساحة التخزين والأرشفة</h2><section class="card">';
  if (!u) h += '<p class="mut">جاري الحساب…</p>';
  else if (u.err) h += `<p class="mut">ما قدرت أحسب المساحة. تأكد إنك شغّلت التحديث الخامس في قاعدة البيانات.</p>`;
  else {
    const pct = Math.min(100, Math.round(u.bytes / FREE_BYTES * 100));
    h += `<div class="li"><span>المستخدم: <b>${fmtMB(u.bytes)}</b> من 1024 ميجا (الخطة المجانية)</span><span class="tag ${pct >= 80 ? 'red' : pct >= 60 ? 'amber' : 'green'}">${pct}%</span></div>
      <div class="ubar"><i style="width:${pct}%;background:${pct >= 80 ? 'var(--red)' : pct >= 60 ? 'var(--amber)' : 'var(--green)'}"></i></div>
      <p class="mut sm">${u.files} ملف${u.oldest ? ' · أقدم ملف: ' + String(u.oldest).slice(0, 10) : ''}</p>`;
  }
  if (!isOwnerR()) return h + '<p class="hint">الأرشفة والمسح للرئيس فقط.</p></section>';
  h += `<p class="hint">الطريقة: اختر المدة واضغط «عرض». لكل شهر: اضغط <b>⬇ تنزيل</b> واحفظ الملف في جوالك أو في قوقل درايف، وبعدها يتفعّل زر <b>🗑 مسح</b>. السجلات والتقارير تبقى كاملة، بس الصورة تطلع «مؤرشفة». صور الإقامات والرخص ما تنمسح أبداً.</p>
    <div class="send wrap"><select id="medb">${[3, 6, 12].map(n => `<option value="${n}" ${MED.before === n ? 'selected' : ''}>أقدم من ${n} شهور</option>`).join('')}</select><button class="btn" data-a="medList">عرض</button></div>`;
  if (MED.busy) h += `<p class="tag amber">${esc(MED.busy)}</p>`;
  if (MED.months) {
    const ks = Object.keys(MED.months).sort();
    h += ks.length ? ks.map(m => {
      const x = MED.months[m];
      return `<div class="li"><span><b dir="ltr">${m}</b> · ${x.files.length} ملف · ${fmtMB(x.bytes)}</span><span>
        <button class="btn green xs" data-a="medDown" data-m="${m}" ${MED.busy ? 'disabled' : ''}>⬇ تنزيل</button>
        <button class="btn red xs" data-a="medDel" data-m="${m}" ${MED.saved[m] && !MED.busy ? '' : 'disabled'}>🗑 مسح</button></span></div>`;
    }).join('') : '<p class="mut">ما فيه ملفات أقدم من هذي المدة 👍</p>';
  }
  return h + '</section>';
}

/* ---------- كاتب ZIP بسيط (بدون ضغط؛ الصور أصلاً مضغوطة) ---------- */
const CRC_T = (() => { const t = new Uint32Array(256); for (let n = 0; n < 256; n++) { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xEDB88320 ^ (c >>> 1) : c >>> 1; t[n] = c >>> 0; } return t; })();
function crc32(u8) { let c = 0xFFFFFFFF; for (let i = 0; i < u8.length; i++) c = CRC_T[(c ^ u8[i]) & 0xFF] ^ (c >>> 8); return (c ^ 0xFFFFFFFF) >>> 0; }
function makeZip(files) { // files: [{name, data:Uint8Array, date:Date}]
  const enc = new TextEncoder(), parts = [], central = []; let off = 0;
  for (const f of files) {
    const nm = enc.encode(f.name), d = f.date || new Date(), crc = crc32(f.data), sz = f.data.length;
    const time = (d.getHours() << 11) | (d.getMinutes() << 5) | (d.getSeconds() >> 1);
    const date = ((Math.max(1980, d.getFullYear()) - 1980) << 9) | ((d.getMonth() + 1) << 5) | d.getDate();
    const lh = new DataView(new ArrayBuffer(30));
    lh.setUint32(0, 0x04034b50, true); lh.setUint16(4, 20, true); lh.setUint16(6, 0x0800, true); lh.setUint16(8, 0, true);
    lh.setUint16(10, time, true); lh.setUint16(12, date, true); lh.setUint32(14, crc, true); lh.setUint32(18, sz, true); lh.setUint32(22, sz, true);
    lh.setUint16(26, nm.length, true); lh.setUint16(28, 0, true);
    parts.push(lh.buffer, nm, f.data);
    const ch = new DataView(new ArrayBuffer(46));
    ch.setUint32(0, 0x02014b50, true); ch.setUint16(4, 20, true); ch.setUint16(6, 20, true); ch.setUint16(8, 0x0800, true); ch.setUint16(10, 0, true);
    ch.setUint16(12, time, true); ch.setUint16(14, date, true); ch.setUint32(16, crc, true); ch.setUint32(20, sz, true); ch.setUint32(24, sz, true);
    ch.setUint16(28, nm.length, true); ch.setUint32(42, off, true);
    central.push(ch.buffer, nm);
    off += 30 + nm.length + sz;
  }
  const cdSize = central.reduce((s, p) => s + (p.byteLength ?? p.length), 0);
  const end = new DataView(new ArrayBuffer(22));
  end.setUint32(0, 0x06054b50, true); end.setUint16(8, files.length, true); end.setUint16(10, files.length, true);
  end.setUint32(12, cdSize, true); end.setUint32(16, off, true);
  return new Blob([...parts, ...central, end.buffer], { type: 'application/zip' });
}

/* ---------- الإجراءات ---------- */
const _aActMedia = aActField;
aActField = async function (act, d, el, ev, run) {
  switch (act) {
    case 'medList': {
      MED.before = +document.getElementById('medb').value;
      const cut = new Date(); cut.setMonth(cut.getMonth() - MED.before);
      MED.busy = 'جاري البحث…'; aRender(true);
      const { data, error } = await sb.rpc('media_files', { p_before: cut.toISOString() });
      MED.busy = null;
      if (error) { toast(errMsg(error), true); return aRender(true); }
      MED.months = {};
      (data || []).forEach(f => { const m = String(f.created_at).slice(0, 7); (MED.months[m] = MED.months[m] || { files: [], bytes: 0 }).files.push(f); MED.months[m].bytes += +f.size || 0; });
      return aRender(true);
    }
    case 'medDown': {
      const x = MED.months?.[d.m]; if (!x) return;
      const D = D_(), names = {}; (D.codes || []).forEach(c => names[c.code] = c.name || '');
      const files = [], fails = [];
      const rows = [['الملف', 'الرمز', 'العامل', 'التاريخ', 'الحجم']];
      for (let i = 0; i < x.files.length; i++) {
        MED.busy = `جاري التنزيل ${i + 1} من ${x.files.length}…`; if (i % 10 === 0) aRender(true);
        const f = x.files[i];
        const r = await sb.storage.from('media').download(f.name);
        if (r.error || !r.data) { fails.push(f.name); continue; }
        files.push({ name: f.name, data: new Uint8Array(await r.data.arrayBuffer()), date: new Date(f.created_at) });
        const c = f.name.split('/')[0];
        rows.push([f.name, c, names[c] || (c === 'admin' ? 'الإدارة' : ''), String(f.created_at).replace('T', ' ').slice(0, 16), f.size]);
      }
      const csv = '﻿' + rows.map(r => r.map(v => `"${String(v ?? '').replace(/"/g, '""')}"`).join(',')).join('\r\n');
      files.push({ name: 'فهرس-الملفات.csv', data: new TextEncoder().encode(csv), date: new Date() });
      MED.busy = 'جاري تجهيز الملف…'; aRender(true);
      const blob = makeZip(files);
      const fname = `tahdeer-media-${d.m}.zip`;
      const file = new File([blob], fname, { type: 'application/zip' });
      let shared = false;
      if (navigator.canShare && navigator.canShare({ files: [file] })) {
        try { await navigator.share({ files: [file], title: fname }); shared = true; } catch (e) { }
      }
      if (!shared) { const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = fname; document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 60000); }
      MED.busy = null;
      if (fails.length) { toast(`ما نزل ${fails.length} ملف، لن تُمسح`, true); x.files = x.files.filter(f => !fails.includes(f.name)); }
      MED.saved[d.m] = true;
      toast(`نزل ${files.length - 1} ملف (${fmtMB(blob.size)}). تأكد إنه انحفظ قبل المسح`);
      return aRender(true);
    }
    case 'medDel': {
      const x = MED.months?.[d.m]; if (!x || !MED.saved[d.m]) return;
      if (!confirm(`مسح ${x.files.length} ملف من شهر ${d.m}؟\nتأكد إن ملف tahdeer-media-${d.m}.zip محفوظ عندك.\nالمسح نهائي.`)) return;
      let done = 0, bytes = 0;
      for (let i = 0; i < x.files.length; i += 100) {
        const part = x.files.slice(i, i + 100);
        MED.busy = `جاري المسح ${Math.min(i + 100, x.files.length)} من ${x.files.length}…`; aRender(true);
        const { data, error } = await sb.storage.from('media').remove(part.map(f => f.name));
        if (error) { toast(errMsg(error), true); break; }
        const gone = new Set((data || []).map(o => o.name));
        part.forEach(f => { if (gone.has(f.name)) { done++; bytes += +f.size || 0; } });
      }
      MED.busy = null;
      if (done) await sb.from('media_purges').insert({ month: d.m, files: done, bytes });
      delete MED.months[d.m]; delete MED.saved[d.m];
      toast(`انمسح ${done} ملف ووفّرت ${fmtMB(bytes)} ✅`);
      return medUsage(true);
    }
  }
  return _aActMedia(act, d, el, ev, run);
};

const _aSetMedia = aSet;
aSet = function () { return _aSetMedia() + aMediaBox(); };
