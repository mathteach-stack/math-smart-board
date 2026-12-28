// Standalone (file://) build: the pdf.js worker is inlined as text and loaded from a Blob URL,
// because a separate worker file cannot be fetched from file://.
import workerSource from 'pdfjs-dist/build/pdf.worker.min.mjs?raw';

const blob = new Blob([workerSource], { type: 'text/javascript' });
export default URL.createObjectURL(blob);
