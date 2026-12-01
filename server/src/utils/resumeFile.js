import crypto from 'crypto';
import fs from 'fs/promises';
import path from 'path';

export const RESUME_MAX_BYTES = 10 * 1024 * 1024;

export const RESUME_TYPES = {
  pdf: { ext: 'pdf', mime: 'application/pdf' },
  doc: { ext: 'doc', mime: 'application/msword' },
  docx: { ext: 'docx', mime: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document' },
};

const PDF_HEADER = Buffer.from('%PDF-');
const PDF_EOF = Buffer.from('%%EOF');
const OLE_HEADER = Buffer.from([0xd0, 0xcf, 0x11, 0xe0, 0xa1, 0xb1, 0x1a, 0xe1]);
const ZIP_LOCAL_HEADER = Buffer.from([0x50, 0x4b, 0x03, 0x04]);
const ZIP_END_OF_CENTRAL_DIR = Buffer.from([0x50, 0x4b, 0x05, 0x06]);
const DOCX_MAIN_PART = Buffer.from('word/document.xml');
const WORD_STREAM_UTF16 = Buffer.from('WordDocument', 'utf16le');

/**
 * Identifies a resume by its content (not its name or the client's MIME type).
 * Returns 'pdf' | 'doc' | 'docx', or null when the bytes are not a well-formed file of those types.
 */
export function detectResumeType(buffer) {
  if (!Buffer.isBuffer(buffer) || buffer.length < 8) return null;

  if (buffer.subarray(0, 1024).indexOf(PDF_HEADER) !== -1) {
    return buffer.subarray(-32 * 1024).indexOf(PDF_EOF) !== -1 ? 'pdf' : null;
  }
  if (buffer.subarray(0, 8).equals(OLE_HEADER)) {
    return buffer.indexOf(WORD_STREAM_UTF16) !== -1 ? 'doc' : null;
  }
  if (buffer.subarray(0, 4).equals(ZIP_LOCAL_HEADER)) {
    const tail = buffer.subarray(-1024 * 1024);
    return tail.indexOf(ZIP_END_OF_CENTRAL_DIR) !== -1 && buffer.indexOf(DOCX_MAIN_PART) !== -1 ? 'docx' : null;
  }
  return null;
}

/** Display filename safe for email headers: no path, control characters or quotes; extension forced to the detected type. */
export function sanitizeResumeFilename(originalName, type) {
  const base = path
    .basename(String(originalName || '').replace(/\\/g, '/'))
    .normalize('NFKC')
    .replace(/\.[^.]*$/, '')
    .replace(/[^\p{L}\p{N} ._()-]+/gu, '_')
    .replace(/[_ .]{2,}/g, '_')
    .replace(/^[_ .-]+|[_ .-]+$/g, '')
    .slice(0, 120);
  return `${base || 'resume'}.${RESUME_TYPES[type].ext}`;
}

export function resumeExtension(originalName) {
  return (String(originalName || '').split('.').pop() || '').toLowerCase();
}

/** Reads an uploaded temp file once (≤ RESUME_MAX_BYTES) to detect its type and hash it. */
export async function inspectResumeFile(filePath) {
  const buffer = await fs.readFile(filePath);
  return {
    type: detectResumeType(buffer),
    size: buffer.length,
    sha256: crypto.createHash('sha256').update(buffer).digest('hex'),
  };
}