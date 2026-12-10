/* =====================================================================
   تطبيق الحسابات — رفع ملف الإكسل (ورقة «المصاريف»)
   الفواتير تتسجل في الإكسل، وهنا ينقرا الملف داخل الجوال نفسه
   (ما ينرسل لأي جهة) وتنضاف الفواتير الجديدة بس — ما يتكرر شيء
   ===================================================================== */
'use strict';

/* ---------- قارئ xlsx بسيط (ملف مضغوط فيه XML) ---------- */
async function unzipEntries(buf) {
  const dv = new DataView(buf), u8 = new Uint8Array(buf), dec = new TextDecoder();
  let eo = -1;
  for (let i = buf.byteLength - 22; i >= Math.max(0, buf.byteLength - 70000); i--) if (dv.getUint32(i, true) === 0x06054b50) { eo = i; break; }
  if (eo < 0) throw Error('الملف مو ملف إكسل (xlsx)');
  const n = dv.getUint16(eo + 10, true); let p = dv.getUint32(eo + 16, true);
  const out = {};
  for (let k = 0; k < n; k++) {
    if (dv.getUint32(p, true) !== 0x02014b50) break;
    const method = dv.getUint16(p + 10, true), csize = dv.getUint32(p + 20, true), nl = dv.getUint16(p + 28, true), el = dv.getUint16(p + 30, true), cl = dv.getUint16(p + 32, true), lo = dv.getUint32(p + 42, true);
    const name = dec.decode(u8.subarray(p + 46, p + 46 + nl));
    p += 46 + nl + el + cl;
    out[name] = async () => {
      const start = lo + 30 + dv.getUint16(lo + 26, true) + dv.getUint16(lo + 28, true), data = u8.subarray(start, start + csize);
      if (method === 0) return dec.decode(data);
      const s = new Blob([data]).stream().pipeThrough(new DecompressionStream('deflate-raw'));
      return dec.decode(await new Response(s).arrayBuffer());
    };
  }
  return out;
}
const xmlDoc = s => new DOMParser().parseFromString(s, 'application/xml');
const colIdx = ref => { let n = 0; for (const ch of ref.replace(/\d+/g, '')) n = n * 26 + ch.charCodeAt(0) - 64; return n - 1; };
async function readXlsx(buf) {
  const Z = await unzipEntries(buf), get = async n => Z[n] ? await Z[n]() : null;
  const ssx = await get('xl/sharedStrings.xml'), ss = [];
  if (ssx) for (const si of xmlDoc(ssx).getElementsByTagName('si')) { let t = ''; for (const x of si.getElementsByTagName('t')) if (x.parentNode.nodeName !== 'rPh') t += x.textContent; ss.push(t); }
  const wb = xmlDoc(await get('xl/workbook.xml')), rels = xmlDoc(await get('xl/_rels/workbook.xml.rels'));
  const tgt = {}; for (const r of rels.getElementsByTagName('Relationship')) tgt[r.getAttribute('Id')] = r.getAttribute('Target');
  const sheets = [];
  for (const s of wb.getElementsByTagName('sheet')) {
    const rid = s.getAttribute('r:id') || [...s.attributes].find(a => /:id$/.test(a.name))?.value;
    let t = tgt[rid] || ''; t = t.startsWith('/') ? t.slice(1) : 'xl/' + t.replace(/^\.\//, '');
    sheets.push({ name: s.getAttribute('name'), path: t });
  }
  async function rows(path) {
    const d = xmlDoc(await get(path)), R = [];
    for (const row of d.getElementsByTagName('row')) {
      const ri = +row.getAttribute('r') - 1, arr = [];
      for (const c of row.getElementsByTagName('c')) {
        const t = c.getAttribute('t'), v = c.getElementsByTagName('v')[0]?.textContent;
        let val = null;
        if (t === 's') val = v != null ? ss[+v] : null;
        else if (t === 'inlineStr') val = [...c.getElementsByTagName('t')].map(x => x.textContent).join('');
        else if (t === 'str' || t === 'e') val = v ?? null;
        else if (t === 'b') val = v === '1';
        else val = v != null && v !== '' ? +v : null;
        arr[colIdx(c.getAttribute('r'))] = val;
      }
      R[ri] = arr;
    }
    return R;
  }
  return { sheets, rows };
}

/* ---------- قراءة ورقة المصاريف ---------- */
const XL_COLS = { no: ['م'], day: ['التاريخ'], inv: ['رقم الفاتورة'], vendor: ['المورد'], vatno: ['الرقم الضريبي'], descr: ['البيان'], net0: ['بدون ضريبة'], vat0: ['الضريبة'], total: ['الإجمالي'], pay: ['الدفع'], img: ['الصورة'], note: ['ملاحظات'], code: ['الكود'], typ: ['نوع المصروف'], ded: ['تُخصم من السائق؟', 'تخصم من السائق؟'], emp: ['اسم الموظف'], net: ['المبلغ المحسوب (بدون ضريبة)'] };
const xlDate = v => {
  if (v == null || v === '') return null;
  if (typeof v === 'number') return new Date(Date.UTC(1899, 11, 30) + Math.round(v * 864e5)).toISOString().slice(0, 10);
  const s = toLatin(String(v)).trim();
  let m = s.match(/^(\d{4})[-/](\d{1,2})[-/](\d{1,2})/); if (m) return m[1] + '-' + pad(m[2]) + '-' + pad(m[3]);
  m = s.match(/^(\d{1,2})[-/](\d{1,2})[-/](\d{4})/); if (m) return m[3] + '-' + pad(m[2]) + '-' + pad(m[1]);
  return null;
};
const xlNum = v => typeof v === 'number' ? v : num(v);
const xlStr = v => v == null ? '' : String(v).trim();
function xlFind(rowsArr) {
  for (let i = 0; i < Math.min(rowsArr.length, 30); i++) {
    const r = (rowsArr[i] || []).map(xlStr);
    if (r.includes('التاريخ') && r.includes('الكود') && r.includes('الإجمالي')) {
      const ix = {}; for (const k in XL_COLS) ix[k] = r.findIndex(h => XL_COLS[k].includes(h));
      return { head: i, ix };
    }
  }
  return null;
}
const XL_TGT = { 'إدارة': 'admin', 'صيانة': 'maint', 'عام': 'general', 'مخزون': 'stock' };
function eqFind(tok) {
  tok = toLatin(tok).trim(); if (!tok) return null;
  return AC.d.eq.find(e => e.id === tok) || AC.d.eq.find(e => /^\d+$/.test(tok) && (String(e.plate || '').replace(/\D/g, '') === tok || e.id.replace(/\D/g, '') === tok)) || null;
}
// يحوّل صف الإكسل إلى قيد (أو يرجّع المشكلة)
function xlRow(r, ix, file) {
  const g = k => ix[k] >= 0 ? r[ix[k]] : null;
  const no = xlStr(g('no')), day = xlDate(g('day')), descr = xlStr(g('descr')), typ = xlStr(g('typ')), code = xlStr(g('code'));
  const tRaw = g('total'), total = tRaw == null || tRaw === '' ? NaN : r2(xlNum(tRaw));
  if (!day && !descr && !isFinite(total)) return null;               // صف فاضي
  const at = 'صف ' + (no || '?');
  if (!day) return { err: at + ': التاريخ مو واضح' };
  if (!isFinite(total) || total === 0) return { err: at + ': المبلغ الإجمالي مو واضح' };
  if (!descr) return { err: at + ': البيان فاضي' };
  let net = xlNum(g('net')); if (!isFinite(net)) net = xlNum(g('net0')); if (!isFinite(net)) net = total;
  net = r2(net); const vat = r2(total - net);
  let cat = AC.d.cats.find(c => c.name === typ), notes = [];
  if (!cat) { cat = AC.d.cats.find(c => c.name === 'أخرى'); if (typ) notes.push('النوع في الإكسل: ' + typ); }
  const emp = xlStr(g('emp')) || null, ded = xlStr(g('ded')) === 'نعم';
  if (ded) notes.push('تُخصم من السائق');
  if (xlStr(g('note'))) notes.push(xlStr(g('note')));
  if (xlStr(g('img'))) notes.push('صورة الفاتورة في ملفك: ' + xlStr(g('img')));
  const p = { day, inv_no: xlStr(g('inv')), vendor: xlStr(g('vendor')), vat_no: xlStr(g('vatno')), descr, net, vat, total, pay: xlStr(g('pay')), cat_id: cat?.id, person: emp, note: notes.join(' — '), src: 'إكسل ' + file + ' · ' + at };
  if (['رواتب', 'سحبيات'].includes(typ)) p.target = 'worker';
  else if (typ === 'تحويل داخلي') p.target = 'internal';
  else if (ded) { p.target = 'worker'; p.person = emp || descr; }
  else if (XL_TGT[code]) p.target = XL_TGT[code];
  else if (AC.d.eq.some(e => e.owner_name === code)) { p.target = 'owner'; p.person = code; }
  else {
    const toks = code.split(/[+،,]/).map(s => s.trim()).filter(Boolean);
    if (!toks.length) return { err: at + ': عمود «الكود» فاضي' };
    const eqs = toks.map(eqFind);
    const miss = toks.filter((t, i) => !eqs[i]);
    if (miss.length) return { err: at + ': الكود «' + miss.join('، ') + '» مو موجود في القلابات' };
    p.target = 'eq';
    const sh = Math.floor(net / eqs.length * 100) / 100;
    p.split = eqs.map((e, i) => ({ eq: e.id, amount: i === eqs.length - 1 ? r2(net - sh * (eqs.length - 1)) : sh }));
  }
  if (/شراء زيت/.test(typ)) { p.item = 'زيت (برميل)'; p.qty = 1; }
  if (/شراء كفرات/.test(typ)) { const m = toLatin(descr).match(/(\d+)\s*كفر/); p.item = 'كفر'; p.qty = m ? +m[1] : 0; }
  return { p, neg: total < 0 || net <= 0 ? at + ': مبلغ بالسالب أو صفر — ما ينضاف من الملف' : null, key: day + '|' + total.toFixed(2) + '|' + descr };
}

/* ---------- الشاشة ---------- */
function xlForm() {
  if (!canW()) return;
  const el = accSheet(`<h3>📥 رفع ملف الإكسل</h3>
    <p class="mut">اختر ملف المصاريف (xlsx). التطبيق يقرا ورقة «المصاريف» بنفس أعمدتها، ويضيف الفواتير الجديدة بس. لو رفعت نفس الملف مرة ثانية ما يتكرر شيء.</p>
    <p class="hint">الملف ينقرا داخل جوالك، وما ينحفظ منه إلا الفواتير.</p>
    <input type="file" id="xf" accept=".xlsx,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" hidden>
    <button class="btn big" id="xp">اختر الملف</button>
    <div id="xr"></div>
    <div class="row2"><button class="ghost" data-cancel>إغلاق</button><span></span></div>`);
  el.q('[data-cancel]').onclick = () => el.close();
  el.q('#xp').onclick = () => el.q('#xf').click();
  el.q('#xf').onchange = async () => {
    const f = el.q('#xf').files[0]; if (!f) return;
    const box = el.q('#xr'); box.innerHTML = '<p class="center"><span class="spin" style="display:inline-block;width:28px;height:28px"></span></p>';
    try {
      const X = await readXlsx(await f.arrayBuffer());
      let found = null, rowsArr = null;
      for (const s of [...X.sheets].sort((a, b) => (b.name === 'المصاريف') - (a.name === 'المصاريف'))) {
        const R = await X.rows(s.path), h = xlFind(R); if (h) { found = { s, h }; rowsArr = R; break; }
        if (s.name === 'المصاريف') break;
      }
      if (!found) throw Error('ما لقيت ورقة فيها أعمدة: التاريخ، الكود، الإجمالي');
      const items = [], errs = [];
      for (let i = found.h.head + 1; i < rowsArr.length; i++) {
        const r = rowsArr[i]; if (!r) continue;
        const x = xlRow(r, found.h.ix, f.name.replace(/\.xlsx$/i, '')); if (!x) continue;
        if (x.err) errs.push(x.err); else items.push(x);
      }
      if (!items.length && !errs.length) throw Error('ما فيه فواتير في الملف');
      // اللي مسجل من قبل
      const days = items.map(x => x.p.day).sort(), seen = {};
      if (days.length) {
        const { data, error } = await sb.from('acc_exp').select('day,total,descr').is('rev_of', null).gte('day', days[0]).lte('day', days[days.length - 1]).limit(20000);
        if (error) throw error;
        (data || []).forEach(e => { const k = e.day + '|' + (+e.total).toFixed(2) + '|' + String(e.descr).trim(); seen[k] = (seen[k] || 0) + 1; });
      }
      const add = [], closed = []; let dup = 0;
      for (const x of items) {
        if (seen[x.key] > 0) { seen[x.key]--; dup++; continue; }
        if (x.neg) { errs.push(x.neg); continue; }
        if (isClosed(x.p.day.slice(0, 7))) { closed.push(x); continue; }
        add.push(x);
      }
      const sum = add.reduce((s, x) => s + x.p.total, 0), months = [...new Set(add.map(x => x.p.day.slice(0, 7)))].sort();
      box.innerHTML = `<div class="card sm" style="margin-top:12px"><table class="tb">
        <tr><th>الورقة</th><td>${esc(found.s.name)}</td></tr>
        <tr><th>فواتير جديدة</th><td><b>${add.length}</b> بمجموع ${nf(sum)}${months.length ? '<br><span class="mut sm">' + months.map(ymLabel).join('، ') + '</span>' : ''}</td></tr>
        <tr><th>مسجلة من قبل</th><td>${dup} (ما تتكرر)</td></tr>
        ${closed.length ? `<tr><th>في شهر مقفل</th><td class="red">${closed.length} (ما تنضاف)</td></tr>` : ''}
        ${errs.length ? `<tr><th>فيها مشكلة</th><td class="red">${errs.length} (ما تنضاف)</td></tr>` : ''}</table>
        ${errs.length ? `<details style="margin-top:8px"><summary class="red">المشاكل: صلّحها في الإكسل وارفع الملف مرة ثانية</summary><ul class="sm">${errs.slice(0, 100).map(e => `<li>${esc(e)}</li>`).join('')}</ul></details>` : ''}
        ${add.length ? `<button class="btn big green" id="xgo" style="margin-top:10px">سجّل ${add.length} فاتورة</button>` : '<p class="center green">✓ كل الفواتير مسجلة من قبل</p>'}</div>`;
      if (add.length) el.q('#xgo').onclick = async () => {
        const b = el.q('#xgo'); b.disabled = true; let ok = 0; const fails = [];
        for (const x of add) {
          b.textContent = `جاري التسجيل ${ok + fails.length + 1} من ${add.length}…`;
          const { error } = await sb.rpc('acc_add_exp', { p: x.p });
          if (error) fails.push(x.p.src.split(' · ').pop() + ': ' + errMsg(error)); else ok++;
        }
        b.remove();
        box.insertAdjacentHTML('beforeend', `<p class="bar">✓ تسجلت ${ok} فاتورة${fails.length ? ` · ما تسجلت ${fails.length}` : ''}</p>${fails.length ? `<ul class="sm red">${fails.map(e => `<li>${esc(e)}</li>`).join('')}</ul>` : ''}`);
        if (months.length) AC.ym = months[months.length - 1];
        await accLoad(); render();
      };
    } catch (e) { box.innerHTML = `<p class="err">${esc(errMsg(e))}</p>`; }
    el.q('#xf').value = '';
  };
}
