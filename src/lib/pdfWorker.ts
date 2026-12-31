// The pdf.js worker is inlined as text and loaded from a Blob URL.
// This works in the web build, in the single-file (file://) build and in the Android
// app, where the WebView serves .mjs files without a JavaScript MIME type and refuses
// to run them as a module worker. A Blob URL with type "text/javascript" avoids that.
import workerSource from 'pdfjs-dist/build/pdf.worker.min.mjs?raw';

const blob = new Blob([workerSource], { type: 'text/javascript' });
export default URL.createObjectURL(blob);
