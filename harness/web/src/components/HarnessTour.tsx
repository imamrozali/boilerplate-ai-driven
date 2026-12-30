import { Button, Card } from '@heroui/react';
import { useCallback, useEffect, useLayoutEffect, useMemo, useState } from 'react';
import type { PortalTab } from '../types';

export interface TourPathItem {
  path: string;
  note: string;
}

export interface TourTreeNode {
  name: string;
  kind: 'folder' | 'file';
  depth: number;
  note?: string;
  badge?: string;
  highlight?: boolean;
}

export interface TourStep {
  id: string;
  target?: string;
  tab?: PortalTab;
  title: string;
  description: string;
  sectionTitle?: string;
  items?: TourPathItem[];
  tree?: TourTreeNode[];
  commands?: string[];
  flow?: string[];
}

interface HarnessTourProps {
  isOpen: boolean;
  onClose: () => void;
  onSelectTab: (tab: PortalTab) => void;
  previewUrl?: string | null;
}

export const TOUR_STORAGE_KEY = 'harness-portal-tour-seen-v1';

const TOUR_STEPS: TourStep[] = [
  {
    id: 'welcome',
    target: 'header-brand',
    title: 'Arsitektur Workspace 2 Folder',
    description:
      'Repository ini memisahkan sistem kendali AI dan kode produksi secara tegas agar konteks, dokumen, dan aplikasi tetap bersih.',
    sectionTitle: 'Struktur Root',
    items: [
      { path: 'harness/', note: 'Kendali AI: panduan, specs, artifacts, tracker, scripts, portal :4100' },
      { path: 'main/', note: 'Kode produksi aplikasi utama (frontend, backend, layanan lain)' },
      { path: 'package.json', note: 'Runner script lintas package (bebas dependencies & node_modules)' },
    ],
  },
  {
    id: 'docs',
    target: 'docs-filter',
    tab: 'docs',
    title: 'Panduan & Filter Dokumen',
    description:
      'Semua aturan kerja AI agent dan spesifikasi tersimpan di Git. Gunakan kotak cari di sidebar untuk memfilter judul atau path dokumen secara instan.',
    sectionTitle: 'Lokasi & Fungsi Filter',
    items: [
      { path: 'Cari dokumen', note: 'Filter real-time berdasarkan judul, kategori, atau path file' },
      { path: 'AGENTS.md', note: 'Router konteks & operating loop wajib bagi setiap agent' },
      { path: 'harness/specs/', note: 'Product brief & spesifikasi fitur (source of truth)' },
      { path: 'harness/plans/', note: 'ACTIVE.md (status aktif) & DECISIONS.md (ADR)' },
    ],
  },
  {
    id: 'repos',
    target: 'tab-jira',
    tab: 'jira',
    title: 'Di Mana Taruh Repo Baru & Cara Setup',
    description:
      'Semua repo atau service produksi baru ditaruh di dalam main/ dengan nama folder bebas sesuai proyek (tidak harus web, backend, atau new-service). Kode di main/* tidak boleh mengimpor harness/*.',
    sectionTitle: 'Explorer · Workspace',
    tree: [
      { name: 'workspace', kind: 'folder', depth: 0 },
      { name: 'harness', kind: 'folder', depth: 1, note: 'Kendali AI, docs, artifacts, tracker' },
      { name: 'main', kind: 'folder', depth: 1, note: 'Semua repo produksi di sini' },
      { name: 'web', kind: 'folder', depth: 2, note: 'Contoh frontend (nama bebas)' },
      { name: 'backend', kind: 'folder', depth: 2, note: 'Contoh backend (nama bebas)' },
      {
        name: '<nama-repo>',
        kind: 'folder',
        depth: 2,
        badge: 'Nama Bebas',
        highlight: true,
        note: 'Mis. mobile/, api/, worker/',
      },
      { name: 'package.json', kind: 'file', depth: 1, note: 'Script runner (bebas dependencies)' },
    ],
    commands: [
      '1. Buat / clone repo di main/<nama-repo>/ (nama folder bebas)',
      '2. Pasang dependency di main/<nama-repo>/package.json (bukan di root)',
      '3. Tambah runner di root package.json: npm --prefix main/<nama-repo> run dev',
      '4. Opsional: catat target repo di harness/tracker/issues.json untuk tracking',
    ],
  },
  {
    id: 'jira',
    target: 'jira-filter',
    tab: 'jira',
    title: 'Filter & Board Tugas Multi-Repo',
    description:
      'Saring tiket berdasarkan kata kunci, Tipe (Task/Spec/Bug/Decision), dan Repo (Web/Backend/Harness), lalu beralih antara tampilan Board dan List.',
    sectionTitle: 'Fungsi Filter & Tracker',
    items: [
      { path: 'Cari & Dropdown', note: 'Filter cepat by kata kunci, Semua Tipe, dan Semua Repo + Reset' },
      { path: 'harness/tracker/issues.json', note: 'Daftar tiket, Acceptance Criteria, & diskusi' },
      { path: 'harness/tracker/test-runs.json', note: 'Riwayat otomatis hasil verify & verify:e2e' },
    ],
  },
  {
    id: 'artifacts',
    target: 'artifacts-filter',
    tab: 'artifacts',
    title: 'Filter & Workspace Prototipe',
    description:
      'Filter artifact berdasarkan nama, Tipe (HTML/SVG/Mermaid/Markdown/Code), dan Status (Draft/Review/Approved), lalu buka Canvas untuk menata screen.',
    sectionTitle: 'Fungsi Filter & Lokasi',
    items: [
      { path: 'Cari, Tipe & Status', note: 'Saring prototipe secara real-time + tombol Reset' },
      { path: 'harness/artifacts/', note: 'HTML prototype, SVG, Mermaid ERD/Flowchart, Markdown' },
      { path: 'harness/DESIGN.md', note: 'Identitas visual, palet warna, tipografi, & UI dials' },
    ],
  },
  {
    id: 'workflow',
    title: 'Alur Kerja & Verification Gate',
    description:
      'Setiap perubahan fitur mengikuti siklus terstruktur dari orientasi sampai verifikasi deterministik sebelum dinyatakan selesai.',
    sectionTitle: 'Operating Loop',
    flow: ['Orient & Groom', 'Spec & Prototype', 'Implement di main/*', 'npm run verify:e2e', 'Record'],
  },
  {
    id: 'controls',
    target: 'header-actions',
    title: 'Kontrol Portal & Putar Ulang Tour',
    description:
      'Gunakan tombol di pojok kanan atas untuk menyegarkan data dari repositori, mengganti tema Terang/Gelap, atau memutar ulang Tour kapan saja.',
  },
  {
    id: 'enter-prototype',
    target: 'artifact-card-open',
    tab: 'artifacts',
    title: 'Masuk ke Canvas & Play Prototype',
    description:
      'Klik kartu prototipe untuk membuka workspace Canvas & Play di dalam preview, lengkap dengan zoom, pan, group, komentar, dan uji viewport.',
  },
];

interface RectBox {
  top: number;
  left: number;
  width: number;
  height: number;
}

function getVisibleTargetRect(target?: string): RectBox | null {
  if (!target) return null;
  const elements = document.querySelectorAll<HTMLElement>(`[data-tour="${target}"]`);
  for (const el of elements) {
    const rect = el.getBoundingClientRect();
    if (rect.width > 0 && rect.height > 0) {
      return {
        top: rect.top,
        left: rect.left,
        width: rect.width,
        height: rect.height,
      };
    }
  }
  return null;
}

export function HarnessTour({ isOpen, onClose, onSelectTab, previewUrl }: HarnessTourProps) {
  const [stepIndex, setStepIndex] = useState(0);
  const [targetRect, setTargetRect] = useState<RectBox | null>(null);
  const [clickPulseKey, setClickPulseKey] = useState(0);
  const [isPressing, setIsPressing] = useState(false);

  const steps = useMemo(
    () => (previewUrl ? TOUR_STEPS : TOUR_STEPS.filter((step) => step.id !== 'enter-prototype')),
    [previewUrl],
  );

  const currentStep = steps[stepIndex] ?? steps[0];
  const isFirst = stepIndex === 0;
  const isLast = stepIndex === steps.length - 1;

  const handleFinish = useCallback(() => {
    try {
      window.localStorage.setItem(TOUR_STORAGE_KEY, '1');
    } catch {
      // Ignore storage failures in restricted contexts
    }
    setStepIndex(0);
    onClose();
  }, [onClose]);

  const handleNext = useCallback(() => {
    if (isLast) {
      handleFinish();
      return;
    }
    setStepIndex((prev) => Math.min(prev + 1, steps.length - 1));
  }, [handleFinish, isLast, steps.length]);

  const handlePrev = useCallback(() => {
    setStepIndex((prev) => Math.max(prev - 1, 0));
  }, []);

  useEffect(() => {
    if (!isOpen) {
      setStepIndex(0);
      return;
    }
    if (currentStep.tab) {
      onSelectTab(currentStep.tab);
    }
  }, [currentStep.tab, isOpen, onSelectTab]);

  useLayoutEffect(() => {
    if (!isOpen) {
      setTargetRect(null);
      return;
    }

    const updateRect = () => {
      setTargetRect(getVisibleTargetRect(currentStep.target));
    };

    const frame = window.requestAnimationFrame(updateRect);
    const timer = window.setTimeout(updateRect, 60);
    const clickTimer = window.setTimeout(() => {
      setIsPressing(true);
      setClickPulseKey((prev) => prev + 1);
    }, 380);
    const releaseTimer = window.setTimeout(() => {
      setIsPressing(false);
    }, 560);
    window.addEventListener('resize', updateRect);
    window.addEventListener('scroll', updateRect, true);

    return () => {
      window.cancelAnimationFrame(frame);
      window.clearTimeout(timer);
      window.clearTimeout(clickTimer);
      window.clearTimeout(releaseTimer);
      window.removeEventListener('resize', updateRect);
      window.removeEventListener('scroll', updateRect, true);
    };
  }, [currentStep.target, isOpen, stepIndex]);

  useEffect(() => {
    if (!isOpen) return;

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        event.preventDefault();
        handleFinish();
      } else if (event.key === 'ArrowRight') {
        event.preventDefault();
        handleNext();
      } else if (event.key === 'ArrowLeft') {
        event.preventDefault();
        handlePrev();
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [handleFinish, handleNext, handlePrev, isOpen]);

  if (!isOpen) return null;

  const viewportWidth = typeof window !== 'undefined' ? window.innerWidth : 1280;
  const viewportHeight = typeof window !== 'undefined' ? window.innerHeight : 720;
  const cardWidth = Math.min(480, viewportWidth - 32);
  const estimatedHeight =
    currentStep.tree || currentStep.items || currentStep.flow ? 390 : 230;
  const padding = 6;

  let cardTop = Math.max(24, Math.round((viewportHeight - estimatedHeight) / 2));
  let cardLeft = Math.round((viewportWidth - cardWidth) / 2);

  if (targetRect) {
    const spaceBelow = viewportHeight - (targetRect.top + targetRect.height);
    const placeBelow = spaceBelow >= estimatedHeight || targetRect.top < estimatedHeight;
    cardTop = placeBelow
      ? Math.min(viewportHeight - estimatedHeight - 16, targetRect.top + targetRect.height + 16)
      : Math.max(16, targetRect.top - estimatedHeight - 16);
    cardTop = Math.max(16, cardTop);
    cardLeft = Math.min(
      Math.max(16, targetRect.left + targetRect.width / 2 - cardWidth / 2),
      viewportWidth - cardWidth - 16,
    );
  }

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="harness-tour-title"
      aria-describedby="harness-tour-description"
      className="fixed inset-0 z-50"
    >
      {!targetRect && (
        <div
          className="fixed inset-0 bg-black/55 backdrop-blur-[1px]"
          onClick={handleFinish}
          aria-hidden="true"
        />
      )}

      {targetRect && (
        <>
          <div className="fixed inset-0" onClick={handleFinish} aria-hidden="true" />
          <div
            aria-hidden="true"
            className="pointer-events-none fixed rounded-xl border-2 border-accent shadow-[0_0_0_9999px_rgba(2,6,23,0.62)] transition-all duration-150 motion-reduce:transition-none"
            style={{
              top: Math.max(4, targetRect.top - padding),
              left: Math.max(4, targetRect.left - padding),
              width: targetRect.width + padding * 2,
              height: targetRect.height + padding * 2,
            }}
          />
          <div
            aria-hidden="true"
            className="pointer-events-none fixed z-20 transition-[top,left] duration-400 ease-out motion-reduce:hidden"
            style={{
              top: Math.round(targetRect.top + targetRect.height * 0.62),
              left: Math.round(targetRect.left + targetRect.width * 0.62),
            }}
          >
            {clickPulseKey > 0 && (
              <span
                key={clickPulseKey}
                className="absolute -top-2.5 -left-2.5 h-6 w-6 animate-ping rounded-full border-2 border-accent opacity-75"
                style={{ animationIterationCount: 1, animationDuration: '520ms' }}
              />
            )}
            <svg
              viewBox="0 0 24 24"
              width="22"
              height="22"
              className={`drop-shadow-md transition-transform duration-150 ${
                isPressing ? 'scale-75' : 'scale-100'
              }`}
            >
              <path
                d="M5 3.5L18.5 11.5L12.2 13.4L9.2 19.5L5 3.5Z"
                fill="currentColor"
                className="text-foreground"
                stroke="white"
                strokeWidth="1.6"
                strokeLinejoin="round"
              />
            </svg>
          </div>
        </>
      )}

      <div
        className="fixed z-10 max-h-[calc(100vh-32px)] overflow-x-hidden overflow-y-auto transition-all duration-150 motion-reduce:transition-none"
        style={{
          top: cardTop,
          left: cardLeft,
          width: cardWidth,
        }}
      >
        <Card.Root className="w-full overflow-hidden border border-separator bg-surface p-4 shadow-xl">
          <div className="flex items-start justify-between gap-3">
            <span className="inline-flex items-center rounded-full bg-accent-soft px-2.5 py-0.5 font-mono text-[11px] font-medium text-accent-soft-foreground">
              Langkah {stepIndex + 1} / {steps.length}
            </span>
            <Button
              size="sm"
              variant="ghost"
              onPress={handleFinish}
              className="h-7 min-h-7 px-2 text-xs text-muted"
            >
              Lewati
            </Button>
          </div>

          <h2 id="harness-tour-title" className="mt-2.5 text-base font-semibold text-foreground">
            {currentStep.title}
          </h2>
          <p id="harness-tour-description" className="mt-1.5 text-sm leading-relaxed text-muted">
            {currentStep.description}
          </p>

          {currentStep.tree && currentStep.tree.length > 0 && (
            <div className="mt-3 overflow-hidden rounded-lg border border-separator/80 bg-surface-secondary/70">
              {currentStep.sectionTitle && (
                <div className="border-b border-separator/70 bg-surface px-3 py-1.5 text-[10px] font-semibold uppercase tracking-wider text-muted">
                  {currentStep.sectionTitle}
                </div>
              )}
              <ul className="space-y-0.5 p-2 font-mono text-xs">
                {currentStep.tree.map((node) => (
                  <li
                    key={`${node.depth}-${node.name}`}
                    className={`flex items-center justify-between gap-2 rounded-md px-2 py-1 ${
                      node.highlight ? 'bg-accent-soft/70 text-foreground' : 'text-foreground'
                    }`}
                    style={{ paddingLeft: `${8 + node.depth * 16}px` }}
                  >
                    <span className="flex min-w-0 items-center gap-1.5">
                      {node.kind === 'folder' ? (
                        <svg
                          viewBox="0 0 16 16"
                          width="14"
                          height="14"
                          aria-hidden="true"
                          className={`shrink-0 ${node.highlight ? 'text-accent' : 'text-muted'}`}
                        >
                          <path
                            d="M1.5 3.5A1.5 1.5 0 0 1 3 2h2.7a1.5 1.5 0 0 1 1.06.44l.8.8H13A1.5 1.5 0 0 1 14.5 4.74V12A1.5 1.5 0 0 1 13 13.5H3A1.5 1.5 0 0 1 1.5 12V3.5Z"
                            fill="currentColor"
                            fillOpacity="0.2"
                            stroke="currentColor"
                            strokeWidth="1.2"
                          />
                        </svg>
                      ) : (
                        <svg
                          viewBox="0 0 16 16"
                          width="14"
                          height="14"
                          aria-hidden="true"
                          className="shrink-0 text-muted"
                        >
                          <path
                            d="M3.5 2.5A1 1 0 0 1 4.5 1.5h5l3 3v9a1 1 0 0 1-1 1h-7a1 1 0 0 1-1-1v-11Z"
                            fill="none"
                            stroke="currentColor"
                            strokeWidth="1.2"
                          />
                        </svg>
                      )}
                      <span className="truncate font-medium">
                        {node.name}
                        {node.kind === 'folder' ? '/' : ''}
                      </span>
                      {node.badge && (
                        <span className="rounded bg-accent px-1.5 py-0.5 font-sans text-[10px] font-semibold leading-none text-accent-foreground">
                          {node.badge}
                        </span>
                      )}
                    </span>
                    {node.note && (
                      <span className="shrink-0 font-sans text-[11px] text-muted">{node.note}</span>
                    )}
                  </li>
                ))}
              </ul>
            </div>
          )}

          {currentStep.commands && currentStep.commands.length > 0 && (
            <div className="mt-2.5 rounded-lg border border-separator/80 bg-surface-secondary/70 p-2.5">
              <p className="mb-1.5 text-[11px] font-semibold uppercase tracking-wide text-muted">
                Setup Cepat
              </p>
              <pre className="overflow-x-auto font-mono text-[11px] leading-relaxed text-muted">
                {currentStep.commands.join('\n')}
              </pre>
            </div>
          )}

          {currentStep.items && currentStep.items.length > 0 && (
            <div className="mt-3 rounded-lg border border-separator/80 bg-surface-secondary/70 p-2.5">
              {currentStep.sectionTitle && (
                <p className="mb-1.5 text-[11px] font-semibold uppercase tracking-wide text-muted">
                  {currentStep.sectionTitle}
                </p>
              )}
              <ul className="space-y-1.5">
                {currentStep.items.map((item) => (
                  <li key={item.path} className="flex flex-col gap-0.5 text-xs sm:flex-row sm:gap-2">
                    <code className="shrink-0 font-mono text-[11px] font-semibold text-foreground">
                      {item.path}
                    </code>
                    <span className="text-muted">{item.note}</span>
                  </li>
                ))}
              </ul>
            </div>
          )}

          {currentStep.flow && currentStep.flow.length > 0 && (
            <div className="mt-3 rounded-lg border border-separator/80 bg-surface-secondary/70 p-2.5">
              {currentStep.sectionTitle && (
                <p className="mb-2 text-[11px] font-semibold uppercase tracking-wide text-muted">
                  {currentStep.sectionTitle}
                </p>
              )}
              <div className="flex flex-wrap items-center gap-1.5">
                {currentStep.flow.map((stage, idx) => (
                  <div key={stage} className="flex items-center gap-1.5">
                    <span className="rounded-md border border-separator bg-surface px-2 py-1 text-[11px] font-medium text-foreground">
                      {idx + 1}. {stage}
                    </span>
                    {idx < currentStep.flow!.length - 1 && (
                      <span className="text-xs text-muted" aria-hidden="true">
                        →
                      </span>
                    )}
                  </div>
                ))}
              </div>
            </div>
          )}

          <div className="mt-4 flex flex-wrap items-center justify-between gap-2.5 border-t border-separator/70 pt-3">
            <div className="flex items-center gap-1.5" aria-hidden="true">
              {steps.map((step, idx) => (
                <span
                  key={step.id}
                  className={`h-1.5 rounded-full transition-all motion-reduce:transition-none ${
                    idx === stepIndex ? 'w-4 bg-accent' : 'w-1.5 bg-default'
                  }`}
                />
              ))}
            </div>

            <div className="flex flex-wrap items-center gap-2">
              {!isFirst && (
                <Button size="sm" variant="secondary" onPress={handlePrev}>
                  Kembali
                </Button>
              )}
              {isLast && previewUrl ? (
                <>
                  <Button size="sm" variant="secondary" onPress={handleFinish}>
                    Selesai
                  </Button>
                  <Button
                    size="sm"
                    variant="primary"
                    onPress={() => {
                      handleFinish();
                      window.location.assign(previewUrl);
                    }}
                  >
                    Buka Canvas →
                  </Button>
                </>
              ) : (
                <Button size="sm" variant="primary" onPress={handleNext}>
                  {isLast ? 'Selesai' : 'Lanjut'}
                </Button>
              )}
            </div>
          </div>
        </Card.Root>
      </div>
    </div>
  );
}
