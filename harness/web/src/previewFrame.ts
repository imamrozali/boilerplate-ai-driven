import type { ArtifactType } from './types';

export interface PreviewFrameProps {
  srcDoc: string;
  sandbox: string;
}

/**
 * Preview dirender lewat srcDoc karena portal mengirim X-Frame-Options: DENY,
 * yang memblokir iframe dengan src ke origin sendiri. Tanpa allow-same-origin,
 * skrip di dalam artifact tidak dapat membaca sesi atau cookie portal.
 */
export function getPreviewFrameProps(type: ArtifactType, content: string): PreviewFrameProps | null {
  if (type !== 'html' && type !== 'svg') return null;
  return { srcDoc: content, sandbox: 'allow-scripts' };
}
