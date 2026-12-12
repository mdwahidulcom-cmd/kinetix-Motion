import React, { useMemo, useState } from 'react';
import { Check, Copy, Download, Film, X } from 'lucide-react';
import type { MotionProject } from '../engine/types';
import { exportProjectToHtml } from '../engine/htmlExporter';
import { exportProjectToWebmVideo } from '../engine/videoExporter';

interface ExportHtmlModalProps {
  open: boolean;
  project: MotionProject;
  onClose: () => void;
}

export const ExportHtmlModal: React.FC<ExportHtmlModalProps> = ({
  open,
  project,
  onClose,
}) => {
  const [copied, setCopied] = useState(false);
  const [tab, setTab] = useState<'preview' | 'source'>('preview');
  const [renderingVideo, setRenderingVideo] = useState(false);
  const [renderPct, setRenderPct] = useState(0);
  const [videoError, setVideoError] = useState<string | null>(null);

  const htmlOutput = useMemo(() => {
    if (!open) return '';
    return exportProjectToHtml(project);
  }, [open, project]);

  if (!open) return null;

  const handleCopy = async () => {
    await navigator.clipboard.writeText(htmlOutput);
    setCopied(true);
    setTimeout(() => setCopied(false), 1800);
  };

  const handleDownload = () => {
    const blob = new Blob([htmlOutput], { type: 'text/html;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${project.title.toLowerCase().replace(/[^a-z0-9]+/g, '-')}.html`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleDownloadVideo = async () => {
    setRenderingVideo(true);
    setRenderPct(0);
    setVideoError(null);
    try {
      const blob = await exportProjectToWebmVideo(project, setRenderPct);
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `${project.title.toLowerCase().replace(/[^a-z0-9]+/g, '-')}.webm`;
      a.click();
      URL.revokeObjectURL(url);
    } catch (err) {
      setVideoError(
        err instanceof Error ? err.message : 'Failed to export WebM video.'
      );
    } finally {
      setRenderingVideo(false);
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="export-modal-title"
      className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-center justify-center p-4"
    >
      <div className="w-full max-w-4xl h-[82vh] rounded-2xl bg-[#0D1119] border border-white/15 shadow-2xl flex flex-col overflow-hidden">
        <div className="px-5 py-3.5 border-b border-white/[0.08] flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2
              id="export-modal-title"
              className="font-display text-base font-bold text-white"
            >
              Export Video &amp; Standalone HTML
            </h2>
            <p className="text-xs text-slate-400">
              {project.layers.length} layers · Download rendered WebM video or
              standalone HTML
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <div className="flex items-center gap-1 p-0.5 bg-[#080A0F] rounded-lg border border-white/[0.08]">
              <button
                type="button"
                onClick={() => setTab('preview')}
                className={`px-3 py-1 text-xs font-medium rounded-md ${
                  tab === 'preview'
                    ? 'bg-[#182030] text-white'
                    : 'text-slate-400 hover:text-white'
                }`}
              >
                Live Preview
              </button>
              <button
                type="button"
                onClick={() => setTab('source')}
                className={`px-3 py-1 text-xs font-medium rounded-md ${
                  tab === 'source'
                    ? 'bg-[#182030] text-white'
                    : 'text-slate-400 hover:text-white'
                }`}
              >
                HTML Source
              </button>
            </div>

            <button
              type="button"
              disabled={renderingVideo}
              onClick={handleDownloadVideo}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-lg bg-sky-500 hover:bg-sky-400 disabled:opacity-60 text-slate-950"
            >
              <Film className="w-3.5 h-3.5" />
              {renderingVideo ? `Rendering ${renderPct}%` : 'Download Video (.webm)'}
            </button>

            <button
              type="button"
              onClick={handleCopy}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-lg bg-[#151C2B] hover:bg-[#1E273B] border border-white/10 text-white"
            >
              {copied ? (
                <Check className="w-3.5 h-3.5 text-emerald-400" />
              ) : (
                <Copy className="w-3.5 h-3.5" />
              )}
              {copied ? 'Copied' : 'Copy HTML'}
            </button>

            <button
              type="button"
              onClick={handleDownload}
              className="inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-semibold rounded-lg bg-amber-400 hover:bg-amber-300 text-slate-950"
            >
              <Download className="w-3.5 h-3.5" />
              Download .html
            </button>

            <button
              type="button"
              onClick={onClose}
              aria-label="Close export modal"
              className="p-1.5 rounded-lg text-slate-400 hover:text-white"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>
        {videoError && (
          <div className="px-5 py-2 bg-rose-500/10 border-b border-rose-500/20 text-xs text-rose-200">
            {videoError}
          </div>
        )}

        <div className="flex-1 min-h-0 p-4 bg-[#07090E]">
          {tab === 'preview' ? (
            <iframe
              title="Exported Motion HTML Live Preview"
              srcDoc={htmlOutput}
              className="w-full h-full rounded-xl border border-white/10 bg-[#07090E]"
            />
          ) : (
            <pre className="w-full h-full p-4 rounded-xl bg-[#0B0E14] border border-white/10 font-mono text-[11px] text-slate-300 overflow-auto">
              {htmlOutput}
            </pre>
          )}
        </div>
      </div>
    </div>
  );
};
