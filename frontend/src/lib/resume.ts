export async function readResume(file: File): Promise<string> {
  if (file.size > 5 * 1024 * 1024) throw new Error('Choose a CV smaller than 5 MB.');
  if (/\.txt$/i.test(file.name)) return file.text();
  if (!/\.pdf$/i.test(file.name)) throw new Error('Choose a PDF or TXT CV.');
  const pdfjs = await import('pdfjs-dist');
  const worker = await import('pdfjs-dist/build/pdf.worker.min.mjs?url');
  pdfjs.GlobalWorkerOptions.workerSrc = worker.default;
  const pdf = await pdfjs.getDocument({ data: await file.arrayBuffer() }).promise;
  try {
    const pages: string[] = [];
    for (let index = 1; index <= Math.min(pdf.numPages, 20); index++) {
      const page = await pdf.getPage(index);
      const content = await page.getTextContent();
      pages.push(content.items.map(item => 'str' in item ? item.str + (item.hasEOL ? '\n' : ' ') : '').join(''));
    }
    const text = pages.join('\n').trim();
    if (!text) throw new Error('This CV has no readable text. Paste your background instead.');
    return text.slice(0, 30000);
  } finally { await pdf.destroy(); }
}