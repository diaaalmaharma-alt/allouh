// قراءة وكتابة إكسل بعيد عن الصفحة: لو الملف خربان أو مؤذي ما بيوصل لبيانات المعلم
importScripts('xlsx.js?v=2');
const text = b => { try { return new TextDecoder('utf-8', { fatal: true }).decode(b); } catch { return new TextDecoder('windows-1256').decode(b); } };
function read(buf) {
  const b = new Uint8Array(buf), zip = b[0] === 0x50 && b[1] === 0x4b, old = b[0] === 0xd0 && b[1] === 0xcf, u16 = (b[0] === 0xff && b[1] === 0xfe) || (b[0] === 0xfe && b[1] === 0xff);
  const wb = zip || old ? XLSX.read(b, { type: 'array', codepage: 1256, cellFormula: false, cellHTML: false, sheetRows: 3000 }) : XLSX.read(u16 ? new TextDecoder(b[0] === 0xff ? 'utf-16le' : 'utf-16be').decode(b) : text(b).replace(/^\uFEFF/, ''), { type: 'string', raw: true, sheetRows: 3000 });
  return wb.SheetNames.map(n => ({ name: n, rows: XLSX.utils.sheet_to_json(wb.Sheets[n], { header: 1, raw: true, defval: '', blankrows: false }).map(r => r.slice(0, 120).map(c => c instanceof Date ? '' : String(c ?? '').trim().slice(0, 300))) })).filter(s => s.rows.length);
}
// spec: {sheet, title, head:[], rows:[[]], widths:[], sum:{from,to,at}}
function write(s) {
  const line = { style: 'thin', color: { rgb: '888888' } }, border = { top: line, bottom: line, left: line, right: line }, font = { name: 'Arial', sz: 12 };
  const ws = XLSX.utils.aoa_to_sheet([[s.title], s.head, ...s.rows]), C = (r, c) => XLSX.utils.encode_cell({ r, c });
  ws[C(0, 0)].s = { font: { ...font, sz: 14, bold: true }, alignment: { horizontal: 'right', readingOrder: 2 } }; ws['!merges'] = [{ s: { r: 0, c: 0 }, e: { r: 0, c: s.head.length - 1 } }];
  for (let r = 1; r < s.rows.length + 2; r++) for (let c = 0; c < s.head.length; c++) {
    const a = C(r, c); ws[a] ||= { t: 's', v: '' };
    if (r > 1 && s.sum && c === s.sum.at && typeof s.rows[r - 2][c] === 'number') ws[a].f = `SUM(${C(r, s.sum.from)}:${C(r, s.sum.to)})`;
    ws[a].s = { font: { ...font, bold: r === 1 }, border, alignment: { horizontal: c === 1 ? 'right' : 'center', vertical: 'center', wrapText: r === 1, readingOrder: 2 }, ...(r === 1 ? { fill: { patternType: 'solid', fgColor: { rgb: 'E4EFEA' } } } : {}) };
  }
  ws['!cols'] = s.head.map((_, i) => ({ wch: s.widths[i] || 7 }));
  const wb = XLSX.utils.book_new(); wb.Workbook = { Views: [{ RTL: true }] }; XLSX.utils.book_append_sheet(wb, ws, s.sheet.replace(/[\\/?*[\]:]/g, ' ').slice(0, 31) || 'كشف');
  return XLSX.write(wb, { type: 'array', bookType: 'xlsx' });
}
onmessage = e => { try { postMessage({ ok: e.data.buf ? read(e.data.buf) : write(e.data.spec) }); } catch (x) { postMessage({ err: String(x?.message || x) }); } };
