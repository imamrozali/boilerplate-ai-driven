import { useState } from 'react';
import type { ReactNode } from 'react';

interface CollapseProps {
  isOpen: boolean;
  children: ReactNode;
}

/** Membuka dan menutup isi dengan transisi tinggi. Isi baru dibuat saat pertama kali dibuka. */
export function Collapse({ isOpen, children }: CollapseProps) {
  const [hasOpened, setHasOpened] = useState(isOpen);
  if (isOpen && !hasOpened) setHasOpened(true);

  return (
    <div className="collapse-grid" data-open={isOpen} inert={!isOpen}>
      <div className="-mx-1 min-h-0 overflow-hidden px-1">{hasOpened ? children : null}</div>
    </div>
  );
}
