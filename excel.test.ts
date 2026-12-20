import { describe, expect, it } from 'vitest';
import * as XLSX from '@e965/xlsx';
import { PDFDocument } from 'pdf-lib';
import { excelToPdf } from '../src/lib/excel';

function workbookFile(): File {
  const workbook = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(workbook, XLSX.utils.aoa_to_sheet([['Name', 'Amount'], ['Paper', 12], ['Ink', 8]]), 'Supplies');
  XLSX.utils.book_append_sheet(workbook, XLSX.utils.aoa_to_sheet([['Month', 'Total'], ['January', 20]]), 'Summary');
  const bytes = XLSX.write(workbook, { type: 'array', bookType: 'xlsx' }) as ArrayBuffer;
  return new File([new DataView(bytes)], 'test-workbook.xlsx', { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' });
}

describe('Excel-to-PDF conversion', () => {
  it('creates a readable PDF page for each worksheet', async () => {
    const result = await excelToPdf(workbookFile());
    const document = await PDFDocument.load(result);
    expect(document.getPageCount()).toBe(2);
    expect(document.getPages()[0].getWidth()).toBeGreaterThan(document.getPages()[0].getHeight());
  });
});
