function escapePdfText(text) {
  return String(text || '')
    .replace(/[^\x20-\x7E]/g, ' ')
    .replace(/\\/g, '\\\\')
    .replace(/\(/g, '\\(')
    .replace(/\)/g, '\\)');
}

function wrapLine(text, maxChars = 86) {
  const words = String(text || '').split(/\s+/);
  const lines = [];
  let current = '';
  for (const w of words) {
    if (!current) {
      current = w;
    } else if (current.length + 1 + w.length <= maxChars) {
      current += ` ${w}`;
    } else {
      lines.push(current);
      current = w;
    }
  }
  if (current) lines.push(current);
  return lines.length ? lines : [''];
}

/** Builds a clean multi-page PDF 1.4 Blob in pure JS and triggers download. */
export function downloadPdfReport({ filename = 'studydesk-report.pdf', title = 'StudyDesk Report', subtitle = '', sections = [] }) {
  const rows = [];
  rows.push({ text: title, size: 16, bold: true });
  if (subtitle) rows.push({ text: subtitle, size: 10, bold: false });
  rows.push({ text: `Generated: ${new Date().toLocaleString('en-IN')}`, size: 9, bold: false });
  rows.push({ text: '------------------------------------------------------------------------------------', size: 9 });

  sections.forEach((sec) => {
    rows.push({ text: '', size: 8 });
    rows.push({ text: sec.heading || '', size: 12, bold: true });
    (sec.lines || []).forEach((line) => {
      wrapLine(line, 86).forEach((wrapped) => {
        rows.push({ text: wrapped, size: 10, bold: false });
      });
    });
  });

  const pages = [];
  const linesPerPage = 44;
  for (let i = 0; i < rows.length; i += linesPerPage) {
    pages.push(rows.slice(i, i + linesPerPage));
  }
  if (pages.length === 0) pages.push([{ text: title, size: 14 }]);

  const objects = [];
  const addObj = (body) => {
    objects.push(body);
    return objects.length;
  };

  const fontId = addObj('<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>');
  const boldFontId = addObj('<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold >>');
  const pagesId = addObj(''); // placeholder

  const pageIds = pages.map((pageRows) => {
    const cmds = ['BT'];
    let y = 760;
    pageRows.forEach((r) => {
      const f = r.bold ? 'F2' : 'F1';
      cmds.push(`/${f} ${r.size || 10} Tf`);
      cmds.push(`1 0 0 1 48 ${y} Tm`);
      cmds.push(`(${escapePdfText(r.text)}) Tj`);
      y -= (r.size || 10) + 5;
    });
    cmds.push('ET');
    const stream = cmds.join('\n');
    const contentId = addObj(`<< /Length ${stream.length} >>\nstream\n${stream}\nendstream`);
    return addObj(
      `<< /Type /Page /Parent ${pagesId} 0 R /MediaBox [0 0 612 792] /Resources << /Font << /F1 ${fontId} 0 R /F2 ${boldFontId} 0 R >> >> /Contents ${contentId} 0 R >>`
    );
  });

  objects[pagesId - 1] = `<< /Type /Pages /Kids [${pageIds.map((id) => `${id} 0 R`).join(' ')}] /Count ${pageIds.length} >>`;
  const catalogId = addObj(`<< /Type /Catalog /Pages ${pagesId} 0 R >>`);

  let pdf = '%PDF-1.4\n';
  const offsets = [0];
  objects.forEach((obj, idx) => {
    offsets.push(pdf.length);
    pdf += `${idx + 1} 0 obj\n${obj}\nendobj\n`;
  });

  const xrefPos = pdf.length;
  pdf += `xref\n0 ${objects.length + 1}\n0000000000 65535 f \n`;
  for (let i = 1; i <= objects.length; i += 1) {
    pdf += `${String(offsets[i]).padStart(10, '0')} 00000 n \n`;
  }
  pdf += `trailer\n<< /Size ${objects.length + 1} /Root ${catalogId} 0 R >>\nstartxref\n${xrefPos}\n%%EOF`;

  const blob = new Blob([pdf], { type: 'application/pdf' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
}

export function downloadCsv(filename, headers, rows) {
  const esc = (v) => `"${String(v ?? '').replace(/"/g, '""')}"`;
  const csv = [headers.map(esc).join(','), ...rows.map((r) => r.map(esc).join(','))].join('\n');
  const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
}
