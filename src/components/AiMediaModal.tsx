import React, { useRef, useState } from 'react';
import { FileAudio, FileVideo, Mic, Square, Upload, X } from 'lucide-react';
import type { MotionProject } from '../engine/types';

interface AiMediaModalProps {
  open: boolean;
  aspectRatio: '16:9' | '9:16' | '1:1';
  onClose: () => void;
  onGenerated: (project: MotionProject) => void;
}

const VISUAL_STYLES = [
  'Architectural Dark',
  'Glass Bento',
  'Telemetry Grid',
  'Editorial Minimal',
];

export const AiMediaModal: React.FC<AiMediaModalProps> = ({
  open,
  aspectRatio,
  onClose,
  onGenerated,
}) => {
  const fileInputRef = useRef<HTMLInputElement>(null);
  const recorderRef = useRef<MediaRecorder | null>(null);
  const chunksRef = useRef<Blob[]>([]);

  const [mediaFile, setMediaFile] = useState<File | null>(null);
  const [prompt, setPrompt] = useState('');
  const [style, setStyle] = useState(VISUAL_STYLES[0]);
  const [duration, setDuration] = useState(12);
  const [recording, setRecording] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  if (!open) return null;

  const startRecording = async () => {
    setError(null);
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const recorder = new MediaRecorder(stream);
      chunksRef.current = [];
      recorder.ondataavailable = (ev) => {
        if (ev.data.size > 0) chunksRef.current.push(ev.data);
      };
      recorder.onstop = () => {
        const blob = new Blob(chunksRef.current, { type: 'audio/webm' });
        const recordedFile = new File([blob], 'recorded_voice.webm', {
          type: 'audio/webm',
        });
        setMediaFile(recordedFile);
        stream.getTracks().forEach((t) => t.stop());
      };
      recorderRef.current = recorder;
      recorder.start();
      setRecording(true);
    } catch {
      setError(
        'Microphone access was denied or unavailable. You can upload an audio/video file or write a voice script instead.'
      );
    }
  };

  const stopRecording = () => {
    recorderRef.current?.stop();
    setRecording(false);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!mediaFile && !prompt.trim()) {
      setError('Upload a video/audio file, record your voice, or enter a narration script.');
      return;
    }

    setLoading(true);
    setError(null);

    try {
      const formData = new FormData();
      if (mediaFile) {
        formData.append('media', mediaFile);
      }
      formData.append('prompt', prompt.trim());
      formData.append('style', style);
      formData.append('aspectRatio', aspectRatio);
      formData.append('duration', String(duration));

      const res = await fetch('/api/generate-motion', {
        method: 'POST',
        body: formData,
      });

      const data = (await res.json()) as {
        project?: MotionProject;
        error?: string;
      };

      if (!res.ok || !data.project) {
        throw new Error(data.error || 'Failed to generate motion graphics.');
      }

      const generatedProject: MotionProject = {
        ...data.project,
        audioUrl: mediaFile ? URL.createObjectURL(mediaFile) : undefined,
      };

      onGenerated(generatedProject);
      onClose();
    } catch (err) {
      setError(
        err instanceof Error ? err.message : 'Unexpected generation error.'
      );
    } finally {
      setLoading(false);
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="ai-modal-title"
      className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-center justify-center p-4"
    >
      <div className="w-full max-w-xl rounded-2xl bg-[#0D1119] border border-white/15 shadow-2xl overflow-hidden">
        <div className="px-5 py-4 border-b border-white/[0.08] flex items-center justify-between">
          <div>
            <h2
              id="ai-modal-title"
              className="font-display text-base font-bold text-white"
            >
              Voice &amp; Video to HTML Motion Graphics
            </h2>
            <p className="text-xs text-slate-400 mt-0.5">
              Converts narration or video into visual diagrams, icons, cards,
              and keyframed Tailwind scenes.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close AI media dialog"
            className="p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-white/5"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-5 space-y-4">
          {/* File Upload & Voice Record */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              className="flex flex-col items-center justify-center gap-2 p-4 rounded-xl border border-dashed border-white/20 bg-[#080A0F] hover:border-amber-400/60 transition-colors text-center"
            >
              <Upload className="w-5 h-5 text-amber-400" />
              <div className="text-xs font-medium text-white">
                {mediaFile ? mediaFile.name : 'Upload Video or Voice'}
              </div>
              <div className="text-[11px] text-slate-400">
                MP4, WebM, MP3, WAV (max 20MB)
              </div>
            </button>
            <input
              ref={fileInputRef}
              type="file"
              accept="audio/*,video/*"
              className="hidden"
              onChange={(e) => {
                const file = e.target.files?.[0] ?? null;
                setMediaFile(file);
                setError(null);
              }}
            />

            <button
              type="button"
              onClick={recording ? stopRecording : startRecording}
              className={`flex flex-col items-center justify-center gap-2 p-4 rounded-xl border transition-colors text-center ${
                recording
                  ? 'border-rose-400/60 bg-rose-500/10 text-rose-200'
                  : 'border-white/15 bg-[#080A0F] hover:border-amber-400/60 text-white'
              }`}
            >
              {recording ? (
                <Square className="w-5 h-5 text-rose-400" />
              ) : (
                <Mic className="w-5 h-5 text-sky-400" />
              )}
              <div className="text-xs font-medium">
                {recording ? 'Stop Recording' : 'Record Voice Live'}
              </div>
              <div className="text-[11px] text-slate-400">
                {recording
                  ? 'Capturing microphone audio...'
                  : 'Speak your concept directly'}
              </div>
            </button>
          </div>

          {mediaFile && (
            <div className="flex items-center justify-between px-3 py-2 rounded-lg bg-[#131824] border border-white/10 text-xs">
              <div className="flex items-center gap-2 min-w-0">
                {mediaFile.type.startsWith('video/') ? (
                  <FileVideo className="w-4 h-4 text-sky-400 shrink-0" />
                ) : (
                  <FileAudio className="w-4 h-4 text-amber-400 shrink-0" />
                )}
                <span className="text-slate-200 truncate">{mediaFile.name}</span>
              </div>
              <button
                type="button"
                onClick={() => setMediaFile(null)}
                className="text-slate-400 hover:text-white ml-2"
              >
                Remove
              </button>
            </div>
          )}

          {/* Voice Script / Visual Direction */}
          <div>
            <label
              htmlFor="ai-prompt-textarea"
              className="block text-xs font-medium text-slate-300 mb-1.5"
            >
              Voice Narration or Visual Concept (optional when uploading media)
            </label>
            <textarea
              id="ai-prompt-textarea"
              rows={3}
              value={prompt}
              onChange={(e) => setPrompt(e.target.value)}
              placeholder="Example: Explain how our edge AI pipeline processes live sensor telemetry in 3 stages with 99.4% accuracy..."
              className="w-full p-3 text-xs bg-[#080A0F] border border-white/10 rounded-xl text-white placeholder:text-slate-500 focus:outline-none focus:border-amber-400/60"
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label
                htmlFor="ai-style-select"
                className="block text-xs font-medium text-slate-300 mb-1"
              >
                Visual Design Language
              </label>
              <select
                id="ai-style-select"
                value={style}
                onChange={(e) => setStyle(e.target.value)}
                className="w-full px-3 py-2 text-xs bg-[#080A0F] border border-white/10 rounded-lg text-white"
              >
                {VISUAL_STYLES.map((s) => (
                  <option key={s} value={s}>
                    {s}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label
                htmlFor="ai-duration-input"
                className="block text-xs font-medium text-slate-300 mb-1"
              >
                Target Duration (seconds)
              </label>
              <input
                id="ai-duration-input"
                type="number"
                min={6}
                max={30}
                value={duration}
                onChange={(e) => setDuration(Number(e.target.value) || 12)}
                className="w-full px-3 py-2 text-xs font-mono tabular-nums bg-[#080A0F] border border-white/10 rounded-lg text-white"
              />
            </div>
          </div>

          {error && (
            <div
              role="alert"
              className="p-3 rounded-lg bg-rose-500/10 border border-rose-500/30 text-xs text-rose-200"
            >
              {error}
            </div>
          )}

          <div className="flex items-center justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 text-xs font-medium text-slate-300 hover:text-white rounded-lg"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={loading}
              className="px-5 py-2 text-xs font-semibold text-slate-950 bg-amber-400 hover:bg-amber-300 disabled:opacity-50 rounded-lg transition-colors"
            >
              {loading ? 'Synthesizing Motion...' : 'Generate Motion HTML'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
