import React, { useRef, useState } from 'react';
import { Camera, Film, Sparkles, Square, Upload, X } from 'lucide-react';
import {
  synthesizeMotionVideoClip,
  type VideoTheme,
} from '../engine/videoExporter';

interface VideoCreatorModalProps {
  open: boolean;
  onClose: () => void;
  onCreateVideoLayer: (opts: {
    name: string;
    videoUrl: string;
    duration: number;
  }) => void;
}

const THEMES: Array<{ id: VideoTheme; label: string; desc: string }> = [
  {
    id: 'kinetic-grid',
    label: 'Kinetic Bar Pulse',
    desc: 'Animated amber bar matrix over architectural grid',
  },
  {
    id: 'radial-pulse',
    label: 'Radial Wave Rings',
    desc: 'Expanding geometric telemetry rings',
  },
  {
    id: 'spectrum-wave',
    label: 'Acoustic Spectrum',
    desc: 'Fluid harmonic sine ribbon',
  },
];

export const VideoCreatorModal: React.FC<VideoCreatorModalProps> = ({
  open,
  onClose,
  onCreateVideoLayer,
}) => {
  const fileInputRef = useRef<HTMLInputElement>(null);
  const videoPreviewRef = useRef<HTMLVideoElement>(null);
  const recorderRef = useRef<MediaRecorder | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const chunksRef = useRef<Blob[]>([]);

  const [mode, setMode] = useState<'synthesize' | 'record' | 'upload'>(
    'synthesize'
  );
  const [theme, setTheme] = useState<VideoTheme>('kinetic-grid');
  const [title, setTitle] = useState('Kinetic Motion Clip');
  const [clipDuration, setClipDuration] = useState(4);
  const [progress, setProgress] = useState(0);
  const [busy, setBusy] = useState(false);
  const [recording, setRecording] = useState(false);
  const [error, setError] = useState<string | null>(null);

  if (!open) return null;

  const stopCameraStream = () => {
    streamRef.current?.getTracks().forEach((t) => t.stop());
    streamRef.current = null;
  };

  const handleClose = () => {
    stopCameraStream();
    onClose();
  };

  const handleSynthesize = async () => {
    setError(null);
    setBusy(true);
    setProgress(0);
    try {
      const url = await synthesizeMotionVideoClip(
        theme,
        title.trim() || 'Motion Clip',
        clipDuration,
        setProgress
      );
      onCreateVideoLayer({
        name: title.trim() || 'Motion Video Clip',
        videoUrl: url,
        duration: clipDuration,
      });
      handleClose();
    } catch (err) {
      setError(
        err instanceof Error ? err.message : 'Failed to create video clip.'
      );
    } finally {
      setBusy(false);
    }
  };

  const handleStartCameraRecord = async () => {
    setError(null);
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: true,
        audio: true,
      });
      streamRef.current = stream;
      if (videoPreviewRef.current) {
        videoPreviewRef.current.srcObject = stream;
        videoPreviewRef.current.play().catch(() => {});
      }
      const recorder = new MediaRecorder(stream);
      chunksRef.current = [];
      recorder.ondataavailable = (e) => {
        if (e.data.size > 0) chunksRef.current.push(e.data);
      };
      recorder.onstop = () => {
        const blob = new Blob(chunksRef.current, { type: 'video/webm' });
        const url = URL.createObjectURL(blob);
        stopCameraStream();
        onCreateVideoLayer({
          name: title.trim() || 'Camera Recording',
          videoUrl: url,
          duration: 8,
        });
        handleClose();
      };
      recorderRef.current = recorder;
      recorder.start();
      setRecording(true);
    } catch {
      setError(
        'Camera permission denied or unavailable. Use "Create Motion Video" or "Upload Video" instead.'
      );
    }
  };

  const handleStopCameraRecord = () => {
    recorderRef.current?.stop();
    setRecording(false);
  };

  const handleUploadFile = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const url = URL.createObjectURL(file);
    const probe = document.createElement('video');
    probe.src = url;
    probe.onloadedmetadata = () => {
      onCreateVideoLayer({
        name: file.name.replace(/\.[^.]+$/, ''),
        videoUrl: url,
        duration: Math.max(2, Math.min(30, Math.round(probe.duration || 8))),
      });
      handleClose();
    };
    probe.onerror = () => {
      setError('Could not decode the selected video file.');
    };
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="video-creator-title"
      className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-center justify-center p-4"
    >
      <div className="w-full max-w-lg rounded-2xl bg-[#0D1119] border border-white/15 shadow-2xl overflow-hidden">
        <div className="px-5 py-4 border-b border-white/[0.08] flex items-center justify-between">
          <div>
            <h2
              id="video-creator-title"
              className="font-display text-base font-bold text-white"
            >
              Create or Add Video Clip
            </h2>
            <p className="text-xs text-slate-400 mt-0.5">
              Generate a motion video clip, record camera video, or import a
              video file onto the timeline.
            </p>
          </div>
          <button
            type="button"
            onClick={handleClose}
            aria-label="Close video creator"
            className="p-1.5 rounded-lg text-slate-400 hover:text-white"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-5 space-y-4">
          {/* Mode Tabs */}
          <div className="grid grid-cols-3 gap-1 p-1 bg-[#080A0F] rounded-lg border border-white/[0.06]">
            <button
              type="button"
              onClick={() => setMode('synthesize')}
              className={`inline-flex items-center justify-center gap-1.5 py-2 text-xs font-medium rounded-md transition-colors ${
                mode === 'synthesize'
                  ? 'bg-[#182030] text-white'
                  : 'text-slate-400 hover:text-white'
              }`}
            >
              <Sparkles className="w-3.5 h-3.5 text-amber-400" />
              Create Video
            </button>
            <button
              type="button"
              onClick={() => setMode('record')}
              className={`inline-flex items-center justify-center gap-1.5 py-2 text-xs font-medium rounded-md transition-colors ${
                mode === 'record'
                  ? 'bg-[#182030] text-white'
                  : 'text-slate-400 hover:text-white'
              }`}
            >
              <Camera className="w-3.5 h-3.5 text-sky-400" />
              Record Camera
            </button>
            <button
              type="button"
              onClick={() => setMode('upload')}
              className={`inline-flex items-center justify-center gap-1.5 py-2 text-xs font-medium rounded-md transition-colors ${
                mode === 'upload'
                  ? 'bg-[#182030] text-white'
                  : 'text-slate-400 hover:text-white'
              }`}
            >
              <Upload className="w-3.5 h-3.5 text-emerald-400" />
              Import Video
            </button>
          </div>

          <div>
            <label
              htmlFor="video-clip-title"
              className="block text-xs font-medium text-slate-300 mb-1"
            >
              Clip Title
            </label>
            <input
              id="video-clip-title"
              type="text"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              className="w-full px-3 py-2 text-xs bg-[#080A0F] border border-white/10 rounded-lg text-white"
            />
          </div>

          {mode === 'synthesize' && (
            <div className="space-y-3">
              <div className="space-y-2">
                {THEMES.map((item) => (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => setTheme(item.id)}
                    className={`w-full text-left p-3 rounded-xl border transition-colors ${
                      theme === item.id
                        ? 'bg-[#161F30] border-amber-400/60'
                        : 'bg-[#080A0F] border-white/10 hover:border-white/20'
                    }`}
                  >
                    <div className="text-xs font-semibold text-white">
                      {item.label}
                    </div>
                    <div className="text-[11px] text-slate-400 mt-0.5">
                      {item.desc}
                    </div>
                  </button>
                ))}
              </div>

              <div>
                <div className="flex justify-between text-xs text-slate-300 mb-1">
                  <label htmlFor="synth-duration">Clip Length (s)</label>
                  <span className="font-mono tabular-nums">{clipDuration}s</span>
                </div>
                <input
                  id="synth-duration"
                  type="range"
                  min={2}
                  max={8}
                  value={clipDuration}
                  onChange={(e) => setClipDuration(Number(e.target.value))}
                  className="w-full h-1.5 bg-slate-800 rounded-lg accent-amber-400"
                />
              </div>

              {busy && (
                <div className="space-y-1">
                  <div className="flex justify-between text-[11px] text-amber-300 font-mono tabular-nums">
                    <span>Rendering WebM video clip...</span>
                    <span>{progress}%</span>
                  </div>
                  <div className="w-full h-1.5 bg-slate-800 rounded-full overflow-hidden">
                    <div
                      className="h-full bg-amber-400 transition-all"
                      style={{ width: `${progress}%` }}
                    />
                  </div>
                </div>
              )}

              <button
                type="button"
                disabled={busy}
                onClick={handleSynthesize}
                className="w-full py-2.5 text-xs font-semibold text-slate-950 bg-amber-400 hover:bg-amber-300 disabled:opacity-50 rounded-lg transition-colors"
              >
                {busy ? 'Creating Video Clip...' : 'Create Video & Add to Timeline'}
              </button>
            </div>
          )}

          {mode === 'record' && (
            <div className="space-y-3">
              <div className="aspect-video w-full rounded-xl bg-[#080A0F] border border-white/10 overflow-hidden flex items-center justify-center">
                <video
                  ref={videoPreviewRef}
                  muted
                  playsInline
                  className="w-full h-full object-cover"
                />
              </div>
              <button
                type="button"
                onClick={
                  recording ? handleStopCameraRecord : handleStartCameraRecord
                }
                className={`w-full inline-flex items-center justify-center gap-2 py-2.5 text-xs font-semibold rounded-lg transition-colors ${
                  recording
                    ? 'bg-rose-500 text-white hover:bg-rose-400'
                    : 'bg-amber-400 text-slate-950 hover:bg-amber-300'
                }`}
              >
                {recording ? (
                  <>
                    <Square className="w-3.5 h-3.5" />
                    Stop &amp; Add Video to Timeline
                  </>
                ) : (
                  <>
                    <Camera className="w-3.5 h-3.5" />
                    Start Camera Recording
                  </>
                )}
              </button>
            </div>
          )}

          {mode === 'upload' && (
            <div className="space-y-3">
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                className="w-full py-8 rounded-xl border border-dashed border-white/20 bg-[#080A0F] hover:border-amber-400/60 flex flex-col items-center gap-2 transition-colors"
              >
                <Film className="w-6 h-6 text-amber-400" />
                <span className="text-xs font-medium text-white">
                  Choose Video File (.mp4, .webm, .mov)
                </span>
                <span className="text-[11px] text-slate-400">
                  Adds directly to timeline for trimming, splitting, and masking
                </span>
              </button>
              <input
                ref={fileInputRef}
                type="file"
                accept="video/*"
                className="hidden"
                onChange={handleUploadFile}
              />
            </div>
          )}

          {error && (
            <div
              role="alert"
              className="p-3 rounded-lg bg-rose-500/10 border border-rose-500/30 text-xs text-rose-200"
            >
              {error}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
