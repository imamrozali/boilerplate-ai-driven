import { Skeleton } from '@heroui/react';
import { useEffect, useState } from 'react';
import { fetchArtifactDetail } from '../api';
import { getPreviewFrameProps } from '../previewFrame';
import type { HarnessArtifact } from '../types';

export function ArtifactThumbnail({ artifact }: { artifact: HarnessArtifact }) {
  const [content, setContent] = useState<string | null>(null);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    let cancelled = false;
    setContent(null);
    setFailed(false);
    fetchArtifactDetail(artifact.id)
      .then((res) => {
        if (!cancelled) setContent(res.content);
      })
      .catch(() => {
        if (!cancelled) setFailed(true);
      });
    return () => {
      cancelled = true;
    };
  }, [artifact.id, artifact.version]);

  if (failed) {
    return (
      <span className="flex h-full items-center justify-center p-4 text-center text-xs text-muted">
        Preview gagal dimuat. Buka prototipe untuk mencoba lagi.
      </span>
    );
  }
  if (content === null) return <Skeleton className="h-full w-full" />;

  const frame = getPreviewFrameProps(artifact.type, content);
  if (!frame) return null;

  return (
    <iframe
      {...frame}
      title={`Preview ${artifact.title}`}
      tabIndex={-1}
      scrolling="no"
      className="pointer-events-none h-[448px] w-[200%] origin-top-left scale-50 border-0 bg-white"
    />
  );
}
