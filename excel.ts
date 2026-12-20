import * as XLSX from '@e965/xlsx';
import { jsPDF } from 'jspdf';
import autoTable from 'jspdf-autotable';

function cellText(value: unknown): string {
  if (value === null || value === undefined) return '';
  return String(value).replace(/\u0000/g, '').trim();
}

export async function excelToPdf(file: File): Promise<Uint8Array> {
  const workbook = XLSX.read(await file.arrayBuffer(), { type: 'array', cellText: true, cellNF: true });
  if (!workbook.SheetNames.length) throw new Error('This workbook does not contain any worksheets.');

  const pdf = new jsPDF({ orientation: 'landscape', unit: 'pt', format: 'a4', compress: true });
  const pageWidth = pdf.internal.pageSize.getWidth();
  const pageHeight = pdf.internal.pageSize.getHeight();
  const margin = { top: 58, right: 34, bottom: 38, left: 34 };

  workbook.SheetNames.forEach((name, sheetIndex) => {
    if (sheetIndex > 0) pdf.addPage();
    const worksheet = workbook.Sheets[name];
    const rows = XLSX.utils.sheet_to_json<unknown[]>(worksheet, {
      header: 1,
      raw: false,
      defval: '',
      blankrows: false,
    }).map((row) => row.map(cellText));
    const nonEmptyRows = rows.filter((row) => row.some((cell) => cell.length > 0));

    const drawSheetHeader = () => {
      pdf.setFont('helvetica', 'bold');
      pdf.setFontSize(12);
      pdf.setTextColor('#25313f');
      pdf.text(name || `Worksheet ${sheetIndex + 1}`, margin.left, 28, { maxWidth: pageWidth - margin.left - margin.right - 130 });
      pdf.setFont('helvetica', 'normal');
      pdf.setFontSize(7);
      pdf.setTextColor('#8b929c');
      pdf.text(`WORKSHEET ${sheetIndex + 1} / ${workbook.SheetNames.length}`, pageWidth - margin.right, 28, { align: 'right' });
    };

    if (nonEmptyRows.length === 0) {
      drawSheetHeader();
      pdf.setFont('helvetica', 'normal');
      pdf.setFontSize(10);
      pdf.setTextColor('#87909a');
      pdf.text('This worksheet is empty.', margin.left, 78);
      return;
    }

    const columnCount = Math.max(...nonEmptyRows.map((row) => row.length));
    const headers = Array.from({ length: columnCount }, (_, column) => nonEmptyRows[0]?.[column] || `Column ${column + 1}`);
    const body = nonEmptyRows.slice(1).map((row) => Array.from({ length: columnCount }, (_, column) => row[column] ?? ''));
    autoTable(pdf, {
      head: [headers],
      body,
      startY: margin.top,
      margin,
      showHead: 'everyPage',
      styles: { font: 'helvetica', fontSize: 7, cellPadding: 3, overflow: 'linebreak', textColor: '#34414e', lineColor: '#dfe3e8', lineWidth: 0.35 },
      headStyles: { fillColor: '#293746', textColor: '#ffffff', fontStyle: 'bold' },
      alternateRowStyles: { fillColor: '#f5f7f8' },
      horizontalPageBreak: true,
      horizontalPageBreakRepeat: 0,
      didDrawPage: drawSheetHeader,
    });
  });

  const totalPages = pdf.getNumberOfPages();
  for (let page = 1; page <= totalPages; page += 1) {
    pdf.setPage(page);
    pdf.setFont('helvetica', 'normal');
    pdf.setFontSize(7);
    pdf.setTextColor('#9aa2ab');
    pdf.text(`CREATED LOCALLY  ·  ${page} / ${totalPages}`, pageWidth - 34, pageHeight - 17, { align: 'right' });
  }

  return new Uint8Array(pdf.output('arraybuffer'));
}
