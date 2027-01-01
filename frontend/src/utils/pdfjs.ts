type PdfJsModule = typeof import('pdfjs-dist');

let cachedPdfJs: Promise<PdfJsModule> | null = null;

export async function loadPdfJs(): Promise<PdfJsModule> {
  if (!cachedPdfJs) {
    cachedPdfJs = (async () => {
      const [pdfjsLib, workerModule] = await Promise.all([
        import('pdfjs-dist'),
        import('pdfjs-dist/build/pdf.worker.min.mjs?url'),
      ]);
      pdfjsLib.GlobalWorkerOptions.workerSrc = workerModule.default;
      return pdfjsLib;
    })().catch((err) => {
      cachedPdfJs = null;
      throw err;
    });
  }
  return cachedPdfJs;
}
