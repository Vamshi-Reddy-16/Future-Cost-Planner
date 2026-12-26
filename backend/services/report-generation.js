function csvCell(value) {
  const text = value === null || value === undefined ? '' : String(value);
  return `"${text.replaceAll('"', '""')}"`;
}

function flatten(value, prefix = '', rows = []) {
  if (Array.isArray(value)) value.forEach((item, index) => flatten(item, `${prefix}[${index}]`, rows));
  else if (value && typeof value === 'object') Object.entries(value).forEach(([key, item]) => flatten(item, prefix ? `${prefix}.${key}` : key, rows));
  else rows.push([prefix, value]);
  return rows;
}

export function createCsv(report) {
  const rows = [['field', 'value'], ['product', report.product], ['generatedAt', report.generatedAt], ['operation', report.operation], ['dataStatus', 'Historical observations remain unverified unless explicitly marked otherwise']];
  flatten(report.inputs || {}, 'inputs', rows);
  flatten(report.result || {}, 'result', rows);
  (report.limitations || []).forEach((value, index) => rows.push([`limitation[${index}]`, value]));
  return rows.map((row) => row.map(csvCell).join(',')).join('\r\n') + '\r\n';
}

function pdfEscape(value) { return String(value).replaceAll('\\', '\\\\').replaceAll('(', '\\(').replaceAll(')', '\\)'); }
function reportLines(report) {
  return [
    'Future Cost Planner 2.0 report', `Operation: ${report.operation || 'analysis'}`,
    `Generated: ${report.generatedAt || new Date().toISOString()}`,
    'Data provenance: planning assumptions; source verification is reported separately from planning assumptions.',
    'Assumptions and limitations are included below; this is not a lender decision or guarantee.', '', 'Inputs',
    ...flatten(report.inputs || {}, '  ').map(([key, value]) => `${key}: ${value}`), '', 'Results',
    ...flatten(report.result || {}, '  ').slice(0, 80).map(([key, value]) => `${key}: ${value}`), '', 'Limitations',
    ...(report.limitations || []).map((value) => `- ${value}`),
  ].map((line) => line.length > 115 ? `${line.slice(0, 112)}...` : line);
}

export function createPdf(report) {
  const lines = reportLines(report);
  const content = ['BT /F1 11 Tf 40 780 Td', ...lines.slice(0, 42).flatMap((line, index) => [index ? '0 -16 Td' : '', `(${pdfEscape(line)}) Tj`]), 'ET'].join('\n');
  const objects = [
    '<< /Type /Catalog /Pages 2 0 R >>', '<< /Type /Pages /Kids [3 0 R] /Count 1 >>',
    '<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] /Resources << /Font << /F1 4 0 R >> >> /Contents 5 0 R >>',
    '<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>',
    `<< /Length ${Buffer.byteLength(content, 'utf8')} >>\nstream\n${content}\nendstream`,
  ];
  let pdf = '%PDF-1.4\n%\xE2\xE3\xCF\xD3\n'; const offsets = [0];
  objects.forEach((object, index) => { offsets[index + 1] = Buffer.byteLength(pdf, 'binary'); pdf += `${index + 1} 0 obj\n${object}\nendobj\n`; });
  const xref = Buffer.byteLength(pdf, 'binary');
  pdf += `xref\n0 ${objects.length + 1}\n0000000000 65535 f \n${offsets.slice(1).map((offset) => `${String(offset).padStart(10, '0')} 00000 n `).join('\n')}\ntrailer\n<< /Size ${objects.length + 1} /Root 1 0 R >>\nstartxref\n${xref}\n%%EOF\n`;
  return Buffer.from(pdf, 'binary');
}
