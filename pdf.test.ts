import { describe, expect, it } from 'vitest';
import { PDFDocument } from 'pdf-lib';
import { editPdf, mergePdfs, parsePageRanges, splitPdf } from '../src/lib/pdf';

async function makePdf(widths: number[]): Promise<File> {
  const document = await PDFDocument.create();
  widths.forEach((width) => document.addPage([width, 400]));
  const bytes = await document.save();
  const view = new DataView(bytes.buffer as ArrayBuffer, bytes.byteOffset, bytes.byteLength);
  return new File([view], 'sample.pdf', { type: 'application/pdf' });
}

describe('parsePageRanges', () => {
  it('expands individual pages and inclusive ranges', () => {
    expect(parsePageRanges('1-3, 5, 7-8', 8)).toEqual([[1, 2, 3], [5], [7, 8]]);
  });

  it('rejects pages outside the document', () => {
    expect(() => parsePageRanges('2-6', 5)).toThrow('between page 1 and page 5');
  });

  it('rejects overlapping ranges to avoid accidental duplicate pages', () => {
    expect(() => parsePageRanges('1-3, 3-4', 5)).toThrow('appears more than once');
  });

  it('rejects empty or malformed input', () => {
    expect(() => parsePageRanges(' , ', 4)).toThrow('Enter one or more');
    expect(() => parsePageRanges('first-last', 4)).toThrow('not a valid page');
  });
});

describe('browser-local PDF operations', () => {
  it('merges multiple PDF files in the selected order', async () => {
    const result = await mergePdfs([await makePdf([200, 300]), await makePdf([500])]);
    const merged = await PDFDocument.load(result);
    expect(merged.getPageCount()).toBe(3);
    expect(merged.getPages().map((page) => page.getWidth())).toEqual([200, 300, 500]);
  });

  it('splits selected inclusive page groups into separate PDFs', async () => {
    const input = await makePdf([200, 300, 400, 500]);
    const parts = await splitPdf(input, parsePageRanges('1-2, 4', 4));
    const first = await PDFDocument.load(parts[0]);
    const second = await PDFDocument.load(parts[1]);
    expect(first.getPages().map((page) => page.getWidth())).toEqual([200, 300]);
    expect(second.getPages().map((page) => page.getWidth())).toEqual([500]);
  });

  it('reorders, removes, and rotates pages before export', async () => {
    const input = await makePdf([200, 300, 400]);
    const result = await editPdf(input, {
      order: [3, 1, 2],
      removed: new Set([2]),
      rotations: { 3: 90 },
    });
    const edited = await PDFDocument.load(result);
    expect(edited.getPages().map((page) => page.getWidth())).toEqual([400, 200]);
    expect(edited.getPages()[0].getRotation().angle).toBe(90);
  });
});
