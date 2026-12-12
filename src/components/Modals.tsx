import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { formatCurrency, getCurrencyMeta } from '../lib/currency';
import {
  calculateDifficultyAndElo,
  classifyVerificationTrack,
  computeTopicBaseline,
  formatDurationShort,
  generateForfeitGuidance,
  getVerificationMcqsForCategory,
  TOPIC_CATEGORIES,
} from '../lib/difficulty';
import {
  fetchTopicBaselineFromDb,
  formatFileSize,
  isSafeMediaUrl,
  uploadProofMediaFile,
} from '../lib/gambitSupabase';
import {
  CurrencyCode,
  DifficultyTier,
  MatchMode,
  ProofMediaType,
  RunRecord,
  ThemeMode,
} from '../types';
import ElasticSlider from './reactbits/ElasticSlider';
import { SketchIcon } from './SketchIcon';

interface NewChallengeModalProps {
  open: boolean;
  theme: ThemeMode;
  walletBalance: number;
  currency?: CurrencyCode;
  historicalRuns?: RunRecord[];
  onClose: () => void;
  onCreate: (data: {
    title: string;
    taskDescription: string;
    category: string;
    durationMinutes: number;
    stakeAmount: number;
    difficulty: DifficultyTier;
    evaluatedHardnessScore: number;
    matchMode: MatchMode;
    saveAsBlueprint?: boolean;
  }) => void;
}

export const NewChallengeModal: React.FC<NewChallengeModalProps> = ({
  open,
  theme,
  walletBalance,
  currency,
  historicalRuns = [],
  onClose,
  onCreate,
}) => {
  const currencyMeta = useMemo(() => getCurrencyMeta(currency), [currency]);
  const [matchMode, setMatchMode] = useState<MatchMode>('personal');
  const [title, setTitle] = useState('Focused Systems Build');
  const [taskDescription, setTaskDescription] = useState(
    'Implement core module, verify edge cases with tests, and capture checkpoint proof.'
  );
  const [category, setCategory] = useState('TECH & ENGINEERING');
  const [durationMinutes, setDurationMinutes] = useState(45);
  const [stakeAmount, setStakeAmount] = useState(() => currencyMeta.defaultStake);
  const [saveAsBlueprint, setSaveAsBlueprint] = useState(true);
  const [communityBaseline, setCommunityBaseline] = useState<{
    communityCount: number;
    communityAvgSeconds: number | null;
  }>({ communityCount: 0, communityAvgSeconds: null });

  useEffect(() => {
    setStakeAmount((prev) => (prev === 0 ? 0 : Math.min(prev, Math.max(currencyMeta.maxDefaultCap, walletBalance))));
  }, [currencyMeta.maxDefaultCap, walletBalance]);

  useEffect(() => {
    if (!open) return undefined;
    let active = true;
    const timer = window.setTimeout(() => {
      void fetchTopicBaselineFromDb(category).then((res) => {
        if (active) setCommunityBaseline(res);
      });
    }, 180);
    return () => {
      active = false;
      window.clearTimeout(timer);
    };
  }, [category, open]);

  const baselineStats = useMemo(
    () =>
      computeTopicBaseline({
        category,
        communityCount: communityBaseline.communityCount,
        communityAvgSeconds: communityBaseline.communityAvgSeconds,
        localRuns: historicalRuns,
      }),
    [
      category,
      communityBaseline.communityAvgSeconds,
      communityBaseline.communityCount,
      historicalRuns,
    ]
  );

  const dynamicCalc = useMemo(
    () =>
      calculateDifficultyAndElo(category, durationMinutes, {
        taskDescription,
        baselineSeconds: baselineStats.blendedBaselineSeconds,
      }),
    [baselineStats.blendedBaselineSeconds, category, durationMinutes, taskDescription]
  );

  if (!open) return null;

  const accentColor = theme === 'dark' ? '#FFB77D' : '#8D4B00';
  const trackColor = theme === 'dark' ? '#353532' : '#E5DDD0';
  const thumbColor = theme === 'dark' ? '#FAF7F2' : '#1C1917';
  const maxStake = Math.max(
    currencyMeta.maxDefaultCap,
    Math.floor(Math.max(walletBalance, stakeAmount) / currencyMeta.step) * currencyMeta.step
  );

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim()) return;
    onCreate({
      title: title.trim(),
      taskDescription: taskDescription.trim(),
      category: category.trim().toUpperCase() || 'DEEP WORK',
      durationMinutes,
      stakeAmount: matchMode === 'personal' ? Math.max(0, Math.round(stakeAmount)) : 0,
      difficulty: dynamicCalc.difficulty,
      evaluatedHardnessScore: dynamicCalc.evaluatedHardnessScore,
      matchMode,
      saveAsBlueprint,
    });
    onClose();
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-gutter-md bg-black/60 backdrop-blur-xs"
      role="dialog"
      aria-modal="true"
      aria-labelledby="new-challenge-title"
    >
      <div
        data-glass-surface="popover"
        className="w-full max-w-lg max-h-[90dvh] overflow-y-auto rounded-xl bg-light-surface-container-lowest dark:bg-dark-surface-container-low border border-light-outline-variant dark:border-dark-outline-variant p-gutter-lg shadow-xl flex flex-col gap-gutter-md"
      >
        <div className="flex items-center justify-between">
          <h2
            id="new-challenge-title"
            className="font-headline text-headline-md text-light-on-surface dark:text-dark-on-surface"
          >
            Configure Arena Sprint
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close modal"
            className="w-8 h-8 rounded-full flex items-center justify-center text-light-on-surface-variant dark:text-dark-on-surface-variant hover:bg-light-surface-container dark:hover:bg-dark-surface-container cursor-pointer"
          >
            <SketchIcon name="close" className="text-title-md" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="flex flex-col gap-gutter-md">
          {/* Match Mode Selector */}
          <div className="flex flex-col gap-1.5">
            <span className="font-label text-label-md text-light-on-surface dark:text-dark-on-surface">
              Match Mode
            </span>
            <div className="grid grid-cols-2 gap-2 p-1 rounded-xl bg-light-surface-container-low dark:bg-dark-surface-container border border-light-outline-variant dark:border-dark-outline-variant">
              <button
                type="button"
                onClick={() => setMatchMode('personal')}
                className={`py-2 px-3 rounded-lg font-label text-label-sm flex flex-col items-start gap-0.5 transition-colors cursor-pointer ${
                  matchMode === 'personal'
                    ? 'bg-light-primary dark:bg-dark-primary text-light-on-primary dark:text-dark-on-primary'
                    : 'text-light-on-surface-variant dark:text-dark-on-surface-variant'
                }`}
              >
                <span className="font-semibold">Personal Match</span>
                <span className="text-[11px] opacity-85">
                  Wallet stake ({currencyMeta.symbol}) • Unranked
                </span>
              </button>
              <button
                type="button"
                onClick={() => setMatchMode('online')}
                className={`py-2 px-3 rounded-lg font-label text-label-sm flex flex-col items-start gap-0.5 transition-colors cursor-pointer ${
                  matchMode === 'online'
                    ? 'bg-light-primary dark:bg-dark-primary text-light-on-primary dark:text-dark-on-primary'
                    : 'text-light-on-surface-variant dark:text-dark-on-surface-variant'
                }`}
              >
                <span className="font-semibold">Online Ranked</span>
                <span className="text-[11px] opacity-85">Dynamic ELO • No money</span>
              </button>
            </div>
          </div>

          <label className="flex flex-col gap-1">
            <span className="font-label text-label-md text-light-on-surface dark:text-dark-on-surface">
              Challenge Title
            </span>
            <input
              type="text"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              required
              className="rounded-md bg-light-surface-container-low dark:bg-dark-surface-container border border-light-outline-variant dark:border-dark-outline-variant px-gutter-md py-gutter-sm text-body-md text-light-on-surface dark:text-dark-on-surface focus:outline-none focus:ring-2 focus:ring-burnished-amber"
            />
          </label>

          <label className="flex flex-col gap-1">
            <span className="font-label text-label-md text-light-on-surface dark:text-dark-on-surface">
              Task Description
            </span>
            <textarea
              rows={2}
              value={taskDescription}
              onChange={(e) => setTaskDescription(e.target.value)}
              placeholder="Describe specifically what needs to be built, solved, studied, or delivered..."
              className="rounded-md bg-light-surface-container-low dark:bg-dark-surface-container border border-light-outline-variant dark:border-dark-outline-variant px-gutter-md py-gutter-sm text-body-sm text-light-on-surface dark:text-dark-on-surface focus:outline-none focus:ring-2 focus:ring-burnished-amber"
            />
          </label>

          <div className="flex flex-col gap-1.5">
            <label className="flex flex-col gap-1">
              <span className="font-label text-label-md text-light-on-surface dark:text-dark-on-surface">
                Topic / Category
              </span>
              <input
                type="text"
                value={category}
                onChange={(e) => setCategory(e.target.value)}
                className="rounded-md bg-light-surface-container-low dark:bg-dark-surface-container border border-light-outline-variant dark:border-dark-outline-variant px-gutter-md py-gutter-sm text-body-md text-light-on-surface dark:text-dark-on-surface focus:outline-none focus:ring-2 focus:ring-burnished-amber"
              />
            </label>
            <div className="flex flex-wrap gap-2">
              {TOPIC_CATEGORIES.slice(0, 6).map((t) => (
                <button
                  key={t.label}
                  type="button"
                  onClick={() => setCategory(t.label)}
                  className={`px-3 py-1.5 rounded-full font-mono text-[10px] border transition-colors cursor-pointer ${
                    category.trim().toUpperCase() === t.label
                      ? 'border-burnished-amber bg-burnished-amber/15 text-burnished-amber'
                      : 'border-light-outline-variant dark:border-dark-outline-variant text-light-on-surface-variant dark:text-dark-on-surface-variant'
                  }`}
                >
                  {t.label}
                </button>
              ))}
            </div>
          </div>

          <div className="flex flex-col gap-gutter-sm rounded-md bg-light-surface-container-low dark:bg-dark-surface-container border border-light-outline-variant dark:border-dark-outline-variant p-gutter-md">
            <div className="flex flex-col gap-1">
              <div className="flex items-center justify-between">
                <span className="font-label text-label-md text-light-on-surface dark:text-dark-on-surface">
                  Sprint Duration
                </span>
                <span className="font-mono text-mono-md text-burnished-amber tabular-nums">
                  {durationMinutes} min
                </span>
              </div>
              <ElasticSlider
                value={durationMinutes}
                startingValue={5}
                maxValue={180}
                isStepped={true}
                stepSize={5}
                onChange={setDurationMinutes}
                leftIcon={null}
                rightIcon={null}
                valuePosition="bubble"
                formatValue={(v) => `${v}m`}
                thumb={true}
                thickness={6}
                activeThickness={10}
                maxStretch={24}
                bounce={0.45}
                trackColor={trackColor}
                rangeColor={accentColor}
                thumbColor={thumbColor}
                ariaLabel="Sprint duration in minutes"
                className="w-full"
              />
            </div>

            {matchMode === 'personal' && (
              <div className="flex flex-col gap-2 pt-1">
                <div className="flex items-center justify-between gap-2">
                  <span className="font-label text-label-md text-light-on-surface dark:text-dark-on-surface">
                    Self-Stake Amount ({currencyMeta.code})
                  </span>
                  <div className="flex items-center gap-1.5">
                    <span className="font-mono text-mono-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                      {currencyMeta.symbol}
                    </span>
                    <input
                      type="number"
                      min={0}
                      max={Math.max(maxStake, 1000000)}
                      step={currencyMeta.step}
                      value={stakeAmount}
                      onChange={(e) =>
                        setStakeAmount(Math.max(0, Math.round(Number(e.target.value) || 0)))
                      }
                      aria-label="Custom personal stake amount"
                      className="w-24 h-8 rounded-md bg-light-surface-container-lowest dark:bg-dark-surface-container-low border border-light-outline-variant dark:border-dark-outline-variant px-2 font-mono text-mono-sm text-right text-burnished-amber tabular-nums focus:outline-none focus:ring-2 focus:ring-burnished-amber"
                    />
                  </div>
                </div>
                <ElasticSlider
                  value={Math.min(maxStake, stakeAmount)}
                  startingValue={0}
                  maxValue={maxStake}
                  isStepped={true}
                  stepSize={currencyMeta.step}
                  onChange={setStakeAmount}
                  leftIcon={null}
                  rightIcon={null}
                  valuePosition="bubble"
                  formatValue={(v) => formatCurrency(v, currencyMeta.code)}
                  thumb={true}
                  thickness={6}
                  activeThickness={10}
                  maxStretch={24}
                  bounce={0.45}
                  trackColor={trackColor}
                  rangeColor={accentColor}
                  thumbColor={thumbColor}
                  ariaLabel={`Personal stake in ${currencyMeta.code}`}
                  className="w-full"
                />
                {stakeAmount > walletBalance && (
                  <span className="font-mono text-[11px] text-burnished-amber">
                    Vault balance is {formatCurrency(walletBalance, currencyMeta.code)} — deposit funds in Audit before locking this stake.
                  </span>
                )}
              </div>
            )}

            <div className="rounded-lg bg-burnished-amber/10 border border-burnished-amber/30 px-4 py-3 flex flex-col gap-1.5">
              <div className="flex flex-wrap items-center justify-between gap-2 font-mono text-mono-sm">
                <span className="inline-flex items-center gap-2 text-burnished-amber font-semibold">
                  <span className="px-2.5 py-0.5 rounded-full border border-burnished-amber/40 bg-burnished-amber/15">
                    Evaluated Hardness: {dynamicCalc.difficulty}
                  </span>
                  <span className="tabular-nums">{dynamicCalc.evaluatedHardnessScore}/100</span>
                </span>
                <span className="text-light-on-surface dark:text-dark-on-surface tabular-nums">
                  {matchMode === 'online'
                    ? `+${dynamicCalc.eloReward} / -${dynamicCalc.eloPenalty} ELO`
                    : `Baseline ${formatDurationShort(baselineStats.blendedBaselineSeconds)}`}
                </span>
              </div>
              <p className="font-body text-[12px] text-light-on-surface dark:text-dark-on-surface">
                {dynamicCalc.hardnessExplanation}
              </p>
              <span className="font-body text-[11px] text-light-on-surface-variant dark:text-dark-on-surface-variant">
                Topic Baseline: {formatDurationShort(baselineStats.blendedBaselineSeconds)} •{' '}
                {baselineStats.sourceLabel}
                {matchMode === 'online'
                  ? ' • Monetary stakes disabled in Online Ranked mode.'
                  : ' • More allowed time lowers time pressure; finishing faster than baseline with proof boosts your verdict.'}
              </span>
            </div>
          </div>

          <label className="inline-flex items-center gap-2 cursor-pointer select-none">
            <input
              type="checkbox"
              checked={saveAsBlueprint}
              onChange={(e) => setSaveAsBlueprint(e.target.checked)}
              className="w-4 h-4 accent-burnished-amber rounded"
            />
            <span className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
              Save as reusable Blueprint in your library
            </span>
          </label>

          <div className="flex items-center justify-end gap-gutter-sm pt-gutter-sm">
            <button
              type="button"
              onClick={onClose}
              aria-label="Cancel"
              title="Cancel"
              className="w-10 h-10 sm:w-auto sm:h-auto sm:px-gutter-lg sm:py-gutter-xs rounded-full border border-light-outline-variant dark:border-dark-outline-variant text-light-on-surface dark:text-dark-on-surface inline-flex items-center justify-center gap-1.5 font-label text-label-md cursor-pointer"
            >
              <SketchIcon name="close" className="text-title-sm" />
              <span className="hidden sm:inline">Cancel</span>
            </button>
            <button
              type="submit"
              aria-label="Start Arena Sprint"
              title="Start Arena Sprint"
              className="px-gutter-lg py-2 rounded-full bg-light-primary dark:bg-dark-primary text-light-on-primary dark:text-dark-on-primary inline-flex items-center justify-center gap-1.5 font-label text-label-md cursor-pointer"
            >
              <SketchIcon name="play_arrow" className="text-title-sm" />
              <span>Start Arena Sprint</span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};

type ProofCaptureMode = 'camera_photo' | 'camera_video' | 'upload_image' | 'upload_file';

interface CheckInModalProps {
  open: boolean;
  userId: string;
  challengeTitle: string;
  utcClock: string;
  checkpointNumber: number;
  onClose: () => void;
  onSubmitProof: (payload: {
    note: string;
    mediaUrl?: string;
    mediaType?: ProofMediaType;
    fileName?: string;
    mimeType?: string;
    fileSize?: number;
    capturedUtc: string;
  }) => void;
}

export const CheckInModal: React.FC<CheckInModalProps> = ({
  open,
  userId,
  challengeTitle,
  utcClock,
  checkpointNumber,
  onClose,
  onSubmitProof,
}) => {
  const [activeMode, setActiveMode] = useState<ProofCaptureMode>('upload_image');
  const [note, setNote] = useState('');
  const [mediaUrl, setMediaUrl] = useState<string | undefined>(undefined);
  const [mediaType, setMediaType] = useState<ProofMediaType | undefined>(undefined);
  const [fileName, setFileName] = useState<string>('');
  const [mimeType, setMimeType] = useState<string>('');
  const [fileSize, setFileSize] = useState<number>(0);
  const [capturedUtc, setCapturedUtc] = useState<string>('');
  const [uploading, setUploading] = useState(false);
  const [mediaError, setMediaError] = useState<string | null>(null);
  const [dragActive, setDragActive] = useState(false);

  // Live camera / MediaRecorder state
  const [cameraActive, setCameraActive] = useState(false);
  const [cameraStarting, setCameraStarting] = useState(false);
  const [cameraFallbackAvailable, setCameraFallbackAvailable] = useState(false);
  const [isRecording, setIsRecording] = useState(false);
  const [recordingSeconds, setRecordingSeconds] = useState(0);

  const liveVideoRef = useRef<HTMLVideoElement>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const recorderRef = useRef<MediaRecorder | null>(null);
  const recordedChunksRef = useRef<Blob[]>([]);
  const recordTimerRef = useRef<number | null>(null);

  const fallbackPhotoInputRef = useRef<HTMLInputElement>(null);
  const fallbackVideoInputRef = useRef<HTMLInputElement>(null);
  const uploadImageInputRef = useRef<HTMLInputElement>(null);
  const uploadFileInputRef = useRef<HTMLInputElement>(null);

  const stopCameraResources = useCallback(() => {
    if (recordTimerRef.current !== null) {
      window.clearInterval(recordTimerRef.current);
      recordTimerRef.current = null;
    }
    if (recorderRef.current && recorderRef.current.state !== 'inactive') {
      try {
        recorderRef.current.stop();
      } catch {
        // ignore stop race
      }
    }
    recorderRef.current = null;
    recordedChunksRef.current = [];
    setIsRecording(false);
    setRecordingSeconds(0);

    if (streamRef.current) {
      streamRef.current.getTracks().forEach((track) => track.stop());
      streamRef.current = null;
    }
    if (liveVideoRef.current) {
      liveVideoRef.current.srcObject = null;
    }
    setCameraActive(false);
    setCameraStarting(false);
  }, []);

  useEffect(() => {
    if (!open) {
      stopCameraResources();
    }
    return () => {
      stopCameraResources();
    };
  }, [open, stopCameraResources]);

  // Attach active MediaStream once live <video> mounts
  useEffect(() => {
    if (cameraActive && liveVideoRef.current && streamRef.current) {
      liveVideoRef.current.srcObject = streamRef.current;
      void liveVideoRef.current.play().catch(() => {});
    }
  }, [cameraActive]);

  const attachProofFile = useCallback(
    async (file: File) => {
      if (!file || file.size <= 0) {
        setMediaError('Selected file appears empty.');
        return;
      }
      setMediaError(null);
      setUploading(true);
      const uploaded = await uploadProofMediaFile(userId, file);
      setUploading(false);
      if (!uploaded) {
        setMediaError('Could not attach this file. Please try another photo, video, or document.');
        return;
      }
      const now = new Date();
      const utcNow = `UTC ${String(now.getUTCHours()).padStart(2, '0')}:${String(
        now.getUTCMinutes()
      ).padStart(2, '0')}:${String(now.getUTCSeconds()).padStart(2, '0')}`;

      setMediaUrl(uploaded.url);
      setMediaType(uploaded.mediaType);
      setFileName(uploaded.fileName);
      setMimeType(uploaded.mimeType);
      setFileSize(uploaded.fileSize);
      setCapturedUtc(utcNow);
      stopCameraResources();
    },
    [stopCameraResources, userId]
  );

  const startLiveCamera = useCallback(
    async (withAudio: boolean) => {
      stopCameraResources();
      setMediaError(null);
      setCameraFallbackAvailable(false);

      if (typeof navigator === 'undefined' || !navigator.mediaDevices?.getUserMedia) {
        setCameraFallbackAvailable(true);
        setMediaError(
          'Live camera stream is unavailable in this browser context. Use the device capture or upload option below.'
        );
        return;
      }

      setCameraStarting(true);
      try {
        let stream: MediaStream;
        try {
          stream = await navigator.mediaDevices.getUserMedia({
            video: { facingMode: 'environment' },
            audio: withAudio,
          });
        } catch {
          stream = await navigator.mediaDevices.getUserMedia({
            video: true,
            audio: false,
          });
        }
        streamRef.current = stream;
        setCameraActive(true);
        setCameraStarting(false);
      } catch {
        setCameraStarting(false);
        setCameraFallbackAvailable(true);
        setMediaError(
          'Camera permission was denied or no camera device was found. You can still capture with the system picker or upload a file.'
        );
      }
    },
    [stopCameraResources]
  );

  const handleSelectMode = (mode: ProofCaptureMode) => {
    setActiveMode(mode);
    setMediaError(null);
    setDragActive(false);
    if (mode === 'camera_photo') {
      if (!mediaUrl) {
        void startLiveCamera(false);
      }
    } else if (mode === 'camera_video') {
      if (!mediaUrl) {
        void startLiveCamera(true);
      }
    } else {
      stopCameraResources();
    }
  };

  const handleCapturePhotoSnapshot = () => {
    const videoEl = liveVideoRef.current;
    if (!videoEl || videoEl.videoWidth === 0 || videoEl.videoHeight === 0) {
      setMediaError('Camera feed is still warming up—wait a moment and try capturing again.');
      return;
    }
    const canvas = document.createElement('canvas');
    canvas.width = videoEl.videoWidth;
    canvas.height = videoEl.videoHeight;
    const ctx = canvas.getContext('2d');
    if (!ctx) {
      setMediaError('Could not initialize image snapshot buffer.');
      return;
    }
    ctx.drawImage(videoEl, 0, 0, canvas.width, canvas.height);
    canvas.toBlob(
      (blob) => {
        if (!blob) {
          setMediaError('Snapshot failed—please try again or upload an image file.');
          return;
        }
        const stamp = new Date().toISOString().replace(/[:.]/g, '-');
        const file = new File([blob], `proof-photo-${stamp}.jpg`, { type: 'image/jpeg' });
        void attachProofFile(file);
      },
      'image/jpeg',
      0.92
    );
  };

  const handleStartVideoRecording = () => {
    const stream = streamRef.current;
    if (!stream) {
      setMediaError('Camera stream is not active.');
      return;
    }
    if (typeof MediaRecorder === 'undefined') {
      setCameraFallbackAvailable(true);
      setMediaError('Live video recording is not supported in this browser. Use Upload Video / File instead.');
      return;
    }

    setMediaError(null);
    recordedChunksRef.current = [];
    const preferredMime = ['video/webm;codecs=vp9,opus', 'video/webm;codecs=vp8,opus', 'video/webm', 'video/mp4'].find(
      (m) => {
        try {
          return MediaRecorder.isTypeSupported(m);
        } catch {
          return false;
        }
      }
    );

    try {
      const recorder = preferredMime
        ? new MediaRecorder(stream, { mimeType: preferredMime })
        : new MediaRecorder(stream);

      recorder.ondataavailable = (ev) => {
        if (ev.data && ev.data.size > 0) {
          recordedChunksRef.current.push(ev.data);
        }
      };

      recorder.onstop = () => {
        if (recordTimerRef.current !== null) {
          window.clearInterval(recordTimerRef.current);
          recordTimerRef.current = null;
        }
        setIsRecording(false);
        const chunks = recordedChunksRef.current;
        if (!chunks.length) return;
        const finalMime = recorder.mimeType || preferredMime || 'video/webm';
        const ext = finalMime.includes('mp4') ? 'mp4' : 'webm';
        const blob = new Blob(chunks, { type: finalMime });
        const stamp = new Date().toISOString().replace(/[:.]/g, '-');
        const file = new File([blob], `proof-video-${stamp}.${ext}`, { type: finalMime });
        void attachProofFile(file);
      };

      recorderRef.current = recorder;
      recorder.start(250);
      setIsRecording(true);
      setRecordingSeconds(0);
      recordTimerRef.current = window.setInterval(() => {
        setRecordingSeconds((s) => s + 1);
      }, 1000);
    } catch {
      setCameraFallbackAvailable(true);
      setMediaError('Unable to start live video recorder. You can upload or record via system picker.');
    }
  };

  const handleStopVideoRecording = () => {
    if (recorderRef.current && recorderRef.current.state !== 'inactive') {
      recorderRef.current.stop();
    }
  };

  const handleInputFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    void attachProofFile(file);
  };

  const handleDropZone = (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    e.stopPropagation();
    setDragActive(false);
    const file = e.dataTransfer.files?.[0];
    if (!file) return;
    if (activeMode === 'upload_image' && !file.type.startsWith('image/')) {
      setMediaError('Drop an image file here (PNG, JPG, WEBP, HEIC) or switch to Upload Video / File.');
      return;
    }
    void attachProofFile(file);
  };

  const clearAttachedProof = (reopenCapture: boolean) => {
    setMediaUrl(undefined);
    setMediaType(undefined);
    setFileName('');
    setMimeType('');
    setFileSize(0);
    setCapturedUtc('');
    setMediaError(null);
    if (reopenCapture) {
      if (activeMode === 'camera_photo') {
        void startLiveCamera(false);
      } else if (activeMode === 'camera_video') {
        void startLiveCamera(true);
      }
    }
  };

  const handleModalClose = () => {
    stopCameraResources();
    onClose();
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const resolvedUtc = capturedUtc || utcClock;
    onSubmitProof({
      note:
        note.trim() ||
        (fileName
          ? `Proof attached (${fileName}) for checkpoint #${checkpointNumber}.`
          : `Checkpoint & Sling Proof #${checkpointNumber} logged.`),
      mediaUrl,
      mediaType,
      fileName: fileName || undefined,
      mimeType: mimeType || undefined,
      fileSize: fileSize || undefined,
      capturedUtc: resolvedUtc,
    });
    stopCameraResources();
    setNote('');
    setMediaUrl(undefined);
    setMediaType(undefined);
    setFileName('');
    setMimeType('');
    setFileSize(0);
    setCapturedUtc('');
    setMediaError(null);
    onClose();
  };

  if (!open) return null;

  const modeTabs: Array<{
    id: ProofCaptureMode;
    label: string;
    icon: 'photo_camera' | 'videocam' | 'upload' | 'description';
  }> = [
    { id: 'camera_photo', label: 'Take Photo', icon: 'photo_camera' },
    { id: 'camera_video', label: 'Record Video', icon: 'videocam' },
    { id: 'upload_image', label: 'Upload Image', icon: 'upload' },
    { id: 'upload_file', label: 'Video / File', icon: 'description' },
  ];

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-gutter-md bg-black/60 backdrop-blur-xs"
      role="dialog"
      aria-modal="true"
      aria-labelledby="checkin-modal-title"
    >
      <div
        data-glass-surface="popover"
        className="w-full max-w-2xl max-h-[92dvh] overflow-y-auto rounded-xl bg-light-surface-container-lowest dark:bg-dark-surface-container-low border border-light-outline-variant dark:border-dark-outline-variant p-gutter-lg shadow-xl flex flex-col gap-gutter-md"
      >
        <div className="flex items-center justify-between gap-2">
          <div>
            <span className="font-mono text-mono-sm text-success">
              Any Media Source • Camera, Video, Image, or Document • {utcClock}
            </span>
            <h2
              id="checkin-modal-title"
              className="font-headline text-headline-md text-light-on-surface dark:text-dark-on-surface"
            >
              Checkpoint &amp; Sling Proof #{checkpointNumber}
            </h2>
          </div>
          <button
            type="button"
            onClick={handleModalClose}
            aria-label="Close modal"
            className="w-8 h-8 rounded-full flex items-center justify-center text-light-on-surface-variant dark:text-dark-on-surface-variant hover:bg-light-surface-container dark:hover:bg-dark-surface-container cursor-pointer shrink-0"
          >
            <SketchIcon name="close" className="text-title-md" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="flex flex-col gap-gutter-md">
          <div className="rounded-lg bg-light-surface-container-low dark:bg-dark-surface-container border border-light-outline-variant dark:border-dark-outline-variant p-gutter-md flex flex-col gap-3">
            <div className="flex items-center justify-between gap-2">
              <div className="min-w-0">
                <div className="font-title text-title-sm text-light-on-surface dark:text-dark-on-surface truncate">
                  {challengeTitle}
                </div>
                <div className="font-mono text-mono-sm text-light-on-surface-variant dark:text-dark-on-surface-variant tabular-nums">
                  UTC Lock • {capturedUtc || utcClock}
                </div>
              </div>
              <SketchIcon name="verified" className="text-title-md text-burnished-amber shrink-0" />
            </div>

            {/* Hidden Native Pickers */}
            <input
              ref={fallbackPhotoInputRef}
              type="file"
              accept="image/*"
              capture="environment"
              onChange={handleInputFileChange}
              className="hidden"
            />
            <input
              ref={fallbackVideoInputRef}
              type="file"
              accept="video/*"
              capture="environment"
              onChange={handleInputFileChange}
              className="hidden"
            />
            <input
              ref={uploadImageInputRef}
              type="file"
              accept="image/*,.png,.jpg,.jpeg,.webp,.heic,.heif"
              onChange={handleInputFileChange}
              className="hidden"
            />
            <input
              ref={uploadFileInputRef}
              type="file"
              accept="video/*,.mp4,.webm,.mov,.m4v,.pdf,.txt,.md,.csv,.doc,.docx,.zip,application/pdf"
              onChange={handleInputFileChange}
              className="hidden"
            />

            {/* 4-Mode Proof Source Switcher */}
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
              {modeTabs.map((tab) => {
                const isActive = activeMode === tab.id;
                return (
                  <button
                    key={tab.id}
                    type="button"
                    onClick={() => handleSelectMode(tab.id)}
                    className={`px-3 py-2 rounded-lg border font-label text-label-sm inline-flex items-center justify-center gap-1.5 transition-colors cursor-pointer ${
                      isActive
                        ? 'border-burnished-amber bg-burnished-amber/15 text-light-on-surface dark:text-dark-on-surface'
                        : 'border-light-outline-variant dark:border-dark-outline-variant bg-light-surface-container-lowest dark:bg-dark-surface-container-high text-light-on-surface-variant dark:text-dark-on-surface-variant hover:border-burnished-amber/60'
                    }`}
                  >
                    <SketchIcon
                      name={tab.icon}
                      className={`text-[16px] ${isActive ? 'text-burnished-amber' : ''}`}
                    />
                    <span className="truncate">{tab.label}</span>
                  </button>
                );
              })}
            </div>

            {/* Live Preview when proof media/file is attached */}
            {mediaUrl && isSafeMediaUrl(mediaUrl) ? (
              <div className="rounded-lg border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface-container-lowest dark:bg-dark-surface-container-high p-3.5 flex flex-col gap-3">
                {mediaType === 'image' && (
                  <img
                    src={mediaUrl}
                    alt="Attached proof preview"
                    className="w-full max-h-60 rounded-md object-contain bg-black/5 dark:bg-black/30"
                  />
                )}
                {mediaType === 'video' && (
                  <video
                    src={mediaUrl}
                    controls
                    playsInline
                    className="w-full max-h-60 rounded-md object-contain bg-black"
                  />
                )}
                {mediaType === 'file' && (
                  <div className="rounded-md border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface-container-low dark:bg-dark-surface-container p-3.5 flex items-center gap-3">
                    <div className="w-10 h-10 rounded-lg bg-burnished-amber/15 text-burnished-amber flex items-center justify-center shrink-0">
                      <SketchIcon name="description" className="text-[22px]" />
                    </div>
                    <div className="min-w-0 flex-1">
                      <p className="font-title text-title-sm text-light-on-surface dark:text-dark-on-surface truncate">
                        {fileName || 'Supporting proof document'}
                      </p>
                      <p className="font-mono text-[11px] text-light-on-surface-variant dark:text-dark-on-surface-variant truncate">
                        {formatFileSize(fileSize)} • {mimeType || 'application/octet-stream'} •{' '}
                        {capturedUtc || utcClock}
                      </p>
                    </div>
                  </div>
                )}

                <div className="flex flex-wrap items-center justify-between gap-2 pt-2.5 border-t border-light-outline-variant/60 dark:border-dark-outline-variant/60">
                  <div className="min-w-0 font-mono text-[11px] text-light-on-surface-variant dark:text-dark-on-surface-variant truncate">
                    {fileName || 'Attached proof'} • {formatFileSize(fileSize)} •{' '}
                    {capturedUtc || utcClock}
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    <button
                      type="button"
                      onClick={() => clearAttachedProof(true)}
                      className="px-3.5 py-1.5 rounded-full border border-light-outline-variant dark:border-dark-outline-variant font-label text-label-sm text-light-on-surface dark:text-dark-on-surface hover:border-burnished-amber cursor-pointer"
                    >
                      Retake / Replace
                    </button>
                    <button
                      type="button"
                      onClick={() => clearAttachedProof(false)}
                      className="font-label text-label-sm text-terracotta hover:underline cursor-pointer"
                    >
                      Remove
                    </button>
                  </div>
                </div>
              </div>
            ) : (
              <>
                {/* Mode 1 & Mode 2: Live Camera Photo / Video */}
                {(activeMode === 'camera_photo' || activeMode === 'camera_video') && (
                  <div className="rounded-lg border border-light-outline-variant dark:border-dark-outline-variant bg-black/90 p-3 flex flex-col items-center gap-3">
                    {cameraStarting ? (
                      <div className="py-10 text-center font-mono text-[12px] text-burnished-amber">
                        Initializing device camera...
                      </div>
                    ) : cameraActive ? (
                      <>
                        <div className="relative w-full">
                          <video
                            ref={liveVideoRef}
                            autoPlay
                            playsInline
                            muted
                            className="w-full max-h-60 rounded-md object-cover bg-black"
                          />
                          {isRecording && (
                            <span className="absolute top-2.5 left-2.5 px-2.5 py-1 rounded-full bg-terracotta text-white font-mono text-[11px] inline-flex items-center gap-1.5 tabular-nums">
                              <span className="w-2 h-2 rounded-full bg-white animate-pulse" />
                              REC {formatDurationShort(recordingSeconds)}
                            </span>
                          )}
                        </div>

                        <div className="flex flex-wrap items-center justify-center gap-2">
                          {activeMode === 'camera_photo' ? (
                            <button
                              type="button"
                              onClick={handleCapturePhotoSnapshot}
                              className="px-4 py-2 rounded-full bg-burnished-amber text-white font-label text-label-sm inline-flex items-center gap-1.5 hover:opacity-95 cursor-pointer"
                            >
                              <SketchIcon name="photo_camera" className="text-[16px]" />
                              <span>Capture Snapshot</span>
                            </button>
                          ) : !isRecording ? (
                            <button
                              type="button"
                              onClick={handleStartVideoRecording}
                              className="px-4 py-2 rounded-full bg-terracotta text-white font-label text-label-sm inline-flex items-center gap-1.5 hover:opacity-95 cursor-pointer"
                            >
                              <SketchIcon name="videocam" className="text-[16px]" />
                              <span>Start Recording</span>
                            </button>
                          ) : (
                            <button
                              type="button"
                              onClick={handleStopVideoRecording}
                              className="px-4 py-2 rounded-full bg-white text-black font-label text-label-sm inline-flex items-center gap-1.5 hover:opacity-95 cursor-pointer"
                            >
                              <SketchIcon name="stop_circle" className="text-[16px] text-terracotta" />
                              <span>Stop Recording ({formatDurationShort(recordingSeconds)})</span>
                            </button>
                          )}

                          <button
                            type="button"
                            onClick={() =>
                              activeMode === 'camera_photo'
                                ? fallbackPhotoInputRef.current?.click()
                                : fallbackVideoInputRef.current?.click()
                            }
                            className="px-3 py-2 rounded-full border border-white/25 text-white/90 font-label text-label-sm hover:border-white/50 cursor-pointer"
                          >
                            Use Device Picker
                          </button>
                        </div>
                      </>
                    ) : (
                      <div className="py-6 px-3 text-center flex flex-col items-center gap-3">
                        <p className="font-body text-body-sm text-white/80 max-w-md">
                          {cameraFallbackAvailable
                            ? 'Use your system camera picker or retry live camera access.'
                            : 'Open your webcam/camera to capture proof directly.'}
                        </p>
                        <div className="flex flex-wrap items-center justify-center gap-2">
                          <button
                            type="button"
                            onClick={() => void startLiveCamera(activeMode === 'camera_video')}
                            className="px-4 py-2 rounded-full bg-burnished-amber text-white font-label text-label-sm inline-flex items-center gap-1.5 cursor-pointer"
                          >
                            <SketchIcon
                              name={activeMode === 'camera_video' ? 'videocam' : 'photo_camera'}
                              className="text-[16px]"
                            />
                            <span>Open Live Camera</span>
                          </button>
                          <button
                            type="button"
                            onClick={() =>
                              activeMode === 'camera_photo'
                                ? fallbackPhotoInputRef.current?.click()
                                : fallbackVideoInputRef.current?.click()
                            }
                            className="px-4 py-2 rounded-full border border-white/30 text-white font-label text-label-sm cursor-pointer"
                          >
                            Choose from Device
                          </button>
                        </div>
                      </div>
                    )}
                  </div>
                )}

                {/* Mode 3 & Mode 4: Drag-and-Drop / Picker for Images & Videos/Documents */}
                {(activeMode === 'upload_image' || activeMode === 'upload_file') && (
                  <div
                    onDragOver={(e) => {
                      e.preventDefault();
                      setDragActive(true);
                    }}
                    onDragLeave={() => setDragActive(false)}
                    onDrop={handleDropZone}
                    onClick={() =>
                      activeMode === 'upload_image'
                        ? uploadImageInputRef.current?.click()
                        : uploadFileInputRef.current?.click()
                    }
                    className={`rounded-lg border-2 border-dashed p-5 text-center flex flex-col items-center justify-center gap-2 transition-colors cursor-pointer ${
                      dragActive
                        ? 'border-burnished-amber bg-burnished-amber/10'
                        : 'border-light-outline-variant dark:border-dark-outline-variant bg-light-surface-container-lowest dark:bg-dark-surface-container-high hover:border-burnished-amber/70'
                    }`}
                  >
                    <SketchIcon
                      name={activeMode === 'upload_image' ? 'upload' : 'description'}
                      className="text-[28px] text-burnished-amber"
                    />
                    <p className="font-title text-title-sm text-light-on-surface dark:text-dark-on-surface">
                      {activeMode === 'upload_image'
                        ? 'Drop an image here or click to browse'
                        : 'Drop a video or proof document here or click to browse'}
                    </p>
                    <p className="font-mono text-[11px] text-light-on-surface-variant dark:text-dark-on-surface-variant">
                      {activeMode === 'upload_image'
                        ? 'Supports PNG, JPG, WEBP, HEIC screenshots or photos'
                        : 'Supports MP4, WebM, MOV videos or PDF, TXT, CSV, DOCX, ZIP files'}
                    </p>
                  </div>
                )}
              </>
            )}

            {uploading && (
              <span className="font-mono text-[11px] text-burnished-amber">
                Uploading &amp; preparing proof preview...
              </span>
            )}
            {mediaError && (
              <span className="font-body text-body-sm text-terracotta">{mediaError}</span>
            )}
          </div>

          <label className="flex flex-col gap-1">
            <span className="font-label text-label-md text-light-on-surface dark:text-dark-on-surface">
              Checkpoint Note (Optional)
            </span>
            <textarea
              rows={2}
              value={note}
              onChange={(e) => setNote(e.target.value)}
              placeholder="Add an optional summary of what you completed or uploaded..."
              className="rounded-md bg-light-surface-container-low dark:bg-dark-surface-container border border-light-outline-variant dark:border-dark-outline-variant px-gutter-md py-gutter-sm text-body-md text-light-on-surface dark:text-dark-on-surface focus:outline-none focus:ring-2 focus:ring-burnished-amber"
            />
          </label>

          <div className="flex items-center justify-end gap-gutter-sm">
            <button
              type="button"
              onClick={handleModalClose}
              aria-label="Cancel"
              title="Cancel"
              className="px-gutter-lg py-2 rounded-full border border-light-outline-variant dark:border-dark-outline-variant text-light-on-surface dark:text-dark-on-surface inline-flex items-center justify-center gap-1.5 font-label text-label-md cursor-pointer"
            >
              <SketchIcon name="close" className="text-title-sm" />
              <span>Cancel</span>
            </button>
            <button
              type="submit"
              disabled={uploading || isRecording}
              aria-label="Commit Checkpoint & Sling Proof"
              title="Commit Checkpoint & Sling Proof"
              className="px-gutter-lg py-2 rounded-full bg-light-primary dark:bg-dark-primary text-light-on-primary dark:text-dark-on-primary inline-flex items-center justify-center gap-1.5 font-label text-label-md cursor-pointer disabled:opacity-60"
            >
              <SketchIcon name="verified" className="text-title-sm" />
              <span>Submit Proof</span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};

interface ForfeitModalProps {
  open: boolean;
  challengeTitle: string;
  taskDescription?: string;
  category: string;
  difficulty: string;
  evaluatedHardnessScore?: number;
  elapsedSeconds: number;
  targetSeconds: number;
  baselineSeconds?: number;
  checkpointsCount: number;
  onClose: () => void;
  onConfirmForfeit: (payload: {
    reason: string;
    advice: string;
    retryReminderActive: boolean;
  }) => void;
}

export const ForfeitModal: React.FC<ForfeitModalProps> = ({
  open,
  challengeTitle,
  taskDescription,
  category,
  difficulty,
  evaluatedHardnessScore,
  elapsedSeconds,
  targetSeconds,
  baselineSeconds,
  checkpointsCount,
  onClose,
  onConfirmForfeit,
}) => {
  const [reason, setReason] = useState('');
  const [retryReminderActive, setRetryReminderActive] = useState(true);

  const guidance = useMemo(
    () =>
      generateForfeitGuidance({
        actualSeconds: elapsedSeconds,
        targetSeconds,
        difficulty,
        evaluatedHardnessScore,
        taskDescription,
        baselineSeconds,
        category,
        checkpointsCount,
      }),
    [
      baselineSeconds,
      category,
      checkpointsCount,
      difficulty,
      elapsedSeconds,
      evaluatedHardnessScore,
      targetSeconds,
      taskDescription,
    ]
  );

  if (!open) return null;

  const quickReasons = [
    'Scope felt too large',
    'Unexpected interruption',
    'Lost focus / fatigue',
    'Technical blocker',
  ];

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    onConfirmForfeit({
      reason: reason.trim() || 'Stopped early to recalibrate scope and pace.',
      advice: guidance.advice,
      retryReminderActive,
    });
    setReason('');
    onClose();
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-gutter-md bg-black/60 backdrop-blur-xs"
      role="dialog"
      aria-modal="true"
      aria-labelledby="forfeit-modal-title"
    >
      <div
        data-glass-surface="popover"
        className="w-full max-w-lg max-h-[90dvh] overflow-y-auto rounded-xl bg-light-surface-container-lowest dark:bg-dark-surface-container-low border border-terracotta/45 p-gutter-lg shadow-xl flex flex-col gap-gutter-md"
      >
        <div className="flex items-center justify-between">
          <div>
            <span className="font-mono text-mono-sm text-terracotta tabular-nums">
              Actual Time Preserved: {formatDurationShort(elapsedSeconds)} /{' '}
              {formatDurationShort(targetSeconds)}
            </span>
            <h2
              id="forfeit-modal-title"
              className="font-headline text-headline-md text-light-on-surface dark:text-dark-on-surface"
            >
              Forfeit Reflection • {challengeTitle}
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close modal"
            className="w-8 h-8 rounded-full flex items-center justify-center text-light-on-surface-variant dark:text-dark-on-surface-variant hover:bg-light-surface-container dark:hover:bg-dark-surface-container cursor-pointer"
          >
            <SketchIcon name="close" className="text-title-md" />
          </button>
        </div>

        {/* Targeted Failure Advice */}
        <div className="rounded-lg bg-light-surface-container-low dark:bg-dark-surface-container border border-light-outline-variant dark:border-dark-outline-variant p-gutter-md flex flex-col gap-2">
          <div className="flex items-center gap-1.5 font-label text-label-sm text-burnished-amber uppercase tracking-wider">
            <SketchIcon name="psychology" className="text-[16px]" />
            <span>Where the Run Likely Broke Down</span>
          </div>
          <p className="font-body text-body-sm text-light-on-surface dark:text-dark-on-surface">
            {guidance.advice}
          </p>
        </div>

        {/* Grounded Encouraging Message */}
        <div className="rounded-lg bg-success/10 border border-success/30 px-4 py-3">
          <p className="font-body text-body-sm text-light-on-surface dark:text-dark-on-surface">
            {guidance.encouragement}
          </p>
        </div>

        <form onSubmit={handleSubmit} className="flex flex-col gap-gutter-md">
          <div className="flex flex-col gap-1.5">
            <span className="font-label text-label-md text-light-on-surface dark:text-dark-on-surface">
              Why are you forfeiting this run?
            </span>
            <div className="flex flex-wrap gap-1.5">
              {quickReasons.map((chip) => (
                <button
                  key={chip}
                  type="button"
                  onClick={() => setReason(chip)}
                  className={`px-3 py-1.5 rounded-full font-label text-[11px] border transition-colors cursor-pointer ${
                    reason === chip
                      ? 'border-terracotta bg-terracotta/15 text-terracotta'
                      : 'border-light-outline-variant dark:border-dark-outline-variant text-light-on-surface-variant dark:text-dark-on-surface-variant'
                  }`}
                >
                  {chip}
                </button>
              ))}
            </div>
            <textarea
              rows={3}
              value={reason}
              onChange={(e) => setReason(e.target.value)}
              placeholder="Write what pulled you off track so next attempt is cleaner..."
              required
              className="rounded-md bg-light-surface-container-low dark:bg-dark-surface-container border border-light-outline-variant dark:border-dark-outline-variant px-gutter-md py-gutter-sm text-body-md text-light-on-surface dark:text-dark-on-surface focus:outline-none focus:ring-2 focus:ring-burnished-amber"
            />
          </div>

          <label className="inline-flex items-center gap-2 cursor-pointer select-none">
            <input
              type="checkbox"
              checked={retryReminderActive}
              onChange={(e) => setRetryReminderActive(e.target.checked)}
              className="w-4 h-4 accent-burnished-amber rounded"
            />
            <span className="font-body text-body-sm text-light-on-surface dark:text-dark-on-surface">
              Keep an active retry reminder on Dashboard &amp; Arena until I retry
            </span>
          </label>

          <div className="flex items-center justify-end gap-gutter-sm">
            <button
              type="button"
              onClick={onClose}
              className="px-gutter-lg py-2 rounded-full border border-light-outline-variant dark:border-dark-outline-variant text-light-on-surface dark:text-dark-on-surface font-label text-label-md cursor-pointer"
            >
              Keep Going
            </button>
            <button
              type="submit"
              className="px-gutter-lg py-2 rounded-full bg-terracotta text-white font-label text-label-md inline-flex items-center gap-1.5 hover:opacity-95 cursor-pointer"
            >
              <SketchIcon name="flag" className="text-[16px]" />
              <span>Save Forfeit &amp; Reminder</span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};

export interface FastCompletionVerificationPayload {
  verificationProvided: boolean;
  verificationPassed: boolean;
  notes: string;
  repoUrl?: string;
  quizScorePercent: number;
  proofMediaUrl?: string;
  proofMediaType?: ProofMediaType;
  proofFileName?: string;
  proofMimeType?: string;
  proofFileSize?: number;
}

interface FastCompletionVerifyModalProps {
  open: boolean;
  userId: string;
  challengeTitle: string;
  category: string;
  actualSeconds: number;
  targetSeconds: number;
  baselineSeconds: number;
  baselineSourceLabel: string;
  hasExistingProof: boolean;
  onClose: () => void;
  onComplete: (payload: FastCompletionVerificationPayload) => void;
}

export const FastCompletionVerifyModal: React.FC<FastCompletionVerifyModalProps> = ({
  open,
  userId,
  challengeTitle,
  category,
  actualSeconds,
  targetSeconds,
  baselineSeconds,
  baselineSourceLabel,
  hasExistingProof,
  onClose,
  onComplete,
}) => {
  const track = useMemo(() => classifyVerificationTrack(category), [category]);
  const mcqs = useMemo(() => getVerificationMcqsForCategory(category), [category]);

  const [notes, setNotes] = useState('');
  const [repoUrl, setRepoUrl] = useState('');
  const [testsPassed, setTestsPassed] = useState(false);
  const [buildClean, setBuildClean] = useState(false);
  const [selectedAnswers, setSelectedAnswers] = useState<Record<string, number>>({});
  const [proofMediaUrl, setProofMediaUrl] = useState<string | undefined>(undefined);
  const [proofMediaType, setProofMediaType] = useState<ProofMediaType | undefined>(undefined);
  const [proofFileName, setProofFileName] = useState<string | undefined>(undefined);
  const [proofMimeType, setProofMimeType] = useState<string | undefined>(undefined);
  const [proofFileSize, setProofFileSize] = useState<number | undefined>(undefined);
  const [uploading, setUploading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const proofInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (!open) return;
    setNotes('');
    setRepoUrl('');
    setTestsPassed(false);
    setBuildClean(false);
    setSelectedAnswers({});
    setProofMediaUrl(undefined);
    setProofMediaType(undefined);
    setProofFileName(undefined);
    setProofMimeType(undefined);
    setProofFileSize(undefined);
    setErrorMsg(null);
  }, [category, challengeTitle, open]);

  if (!open) return null;

  const trackLabel =
    track === 'software'
      ? 'Software / Engineering Verification'
      : track === 'studies'
        ? 'Studies / Academic MCQ Check'
        : 'Deliverable & Speedrun Audit';

  const answeredCount = mcqs.filter((q) => typeof selectedAnswers[q.id] === 'number').length;
  const correctCount = mcqs.filter((q) => selectedAnswers[q.id] === q.correctIndex).length;
  const liveScorePercent = mcqs.length > 0 ? Math.round((correctCount / mcqs.length) * 100) : 100;

  const handleUploadProof = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    setErrorMsg(null);
    setUploading(true);
    const uploaded = await uploadProofMediaFile(userId, file);
    setUploading(false);
    if (!uploaded) {
      setErrorMsg('Could not attach this proof file. Please try a photo, video, or PDF.');
      return;
    }
    setProofMediaUrl(uploaded.url);
    setProofMediaType(uploaded.mediaType);
    setProofFileName(uploaded.fileName);
    setProofMimeType(uploaded.mimeType);
    setProofFileSize(uploaded.fileSize);
  };

  const handleVerifySubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmedNotes = notes.trim();
    if (trimmedNotes.length < 12) {
      setErrorMsg('Please write at least 12 characters summarizing what you completed and how.');
      return;
    }
    if (answeredCount < mcqs.length) {
      setErrorMsg('Please answer all verification check questions before submitting.');
      return;
    }

    const trimmedRepo = repoUrl.trim();
    if (trimmedRepo && !/^https?:\/\//i.test(trimmedRepo)) {
      setErrorMsg('Repository / PR URL must start with https:// or http://.');
      return;
    }

    const hasEvidenceForSoftware =
      Boolean(trimmedRepo) ||
      Boolean(proofMediaUrl) ||
      hasExistingProof ||
      (testsPassed && buildClean);

    if (track === 'software' && !hasEvidenceForSoftware) {
      setErrorMsg(
        'Provide a GitHub repo/commit URL, attach proof, or confirm both build & test checks passed.'
      );
      return;
    }

    const passed =
      liveScorePercent >= 60 &&
      trimmedNotes.length >= 12 &&
      (track !== 'software' || hasEvidenceForSoftware);

    const softwareChecklistNote =
      track === 'software'
        ? ` [Checks: build=${buildClean ? 'ok' : 'no'}, tests=${testsPassed ? 'ok' : 'no'}]`
        : '';

    onComplete({
      verificationProvided: true,
      verificationPassed: passed,
      notes: `${trimmedNotes}${softwareChecklistNote}`,
      repoUrl: trimmedRepo || undefined,
      quizScorePercent: liveScorePercent,
      proofMediaUrl,
      proofMediaType,
      proofFileName,
      proofMimeType,
      proofFileSize,
    });
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-gutter-md bg-black/65 backdrop-blur-xs"
      role="dialog"
      aria-modal="true"
      aria-labelledby="fast-verify-title"
    >
      <div
        data-glass-surface="popover"
        className="w-full max-w-2xl max-h-[92dvh] overflow-y-auto rounded-xl bg-light-surface-container-lowest dark:bg-dark-surface-container-low border border-burnished-amber/50 p-gutter-lg shadow-xl flex flex-col gap-gutter-md"
      >
        <div className="flex items-start justify-between gap-2">
          <div className="flex flex-col gap-1">
            <span className="font-mono text-mono-sm text-burnished-amber tabular-nums">
              Fast Finish Detected • {formatDurationShort(actualSeconds)} vs{' '}
              {formatDurationShort(baselineSeconds)} topic baseline (target{' '}
              {formatDurationShort(targetSeconds)})
            </span>
            <h2
              id="fast-verify-title"
              className="font-headline text-headline-md text-light-on-surface dark:text-dark-on-surface"
            >
              Speedrun Verification • {challengeTitle}
            </h2>
            <p className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
              {trackLabel} • {baselineSourceLabel}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Resume timer without completing"
            className="w-8 h-8 rounded-full flex items-center justify-center text-light-on-surface-variant dark:text-dark-on-surface-variant hover:bg-light-surface-container dark:hover:bg-dark-surface-container cursor-pointer shrink-0"
          >
            <SketchIcon name="close" className="text-title-md" />
          </button>
        </div>

        <form onSubmit={handleVerifySubmit} className="flex flex-col gap-gutter-md">
          {errorMsg && (
            <div
              role="alert"
              className="rounded-lg border border-terracotta/45 bg-terracotta/10 px-4 py-3 font-body text-body-sm text-terracotta"
            >
              {errorMsg}
            </div>
          )}

          {/* Category-Specific Deliverable Inputs */}
          {track === 'software' && (
            <div className="rounded-lg bg-light-surface-container-low dark:bg-dark-surface-container border border-light-outline-variant dark:border-dark-outline-variant p-gutter-md flex flex-col gap-3">
              <label className="flex flex-col gap-1">
                <span className="font-label text-label-md text-light-on-surface dark:text-dark-on-surface">
                  GitHub Repo, Commit, or PR URL
                </span>
                <input
                  type="url"
                  value={repoUrl}
                  onChange={(e) => setRepoUrl(e.target.value)}
                  placeholder="https://github.com/org/repo/commit/..."
                  className="h-10 rounded-md bg-light-surface-container-lowest dark:bg-dark-surface-container-low border border-light-outline-variant dark:border-dark-outline-variant px-3 font-mono text-mono-sm text-light-on-surface dark:text-dark-on-surface focus:outline-none focus:ring-2 focus:ring-burnished-amber"
                />
              </label>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                <label className="flex items-center gap-2.5 rounded-md border border-light-outline-variant dark:border-dark-outline-variant px-3.5 py-2.5 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={buildClean}
                    onChange={(e) => setBuildClean(e.target.checked)}
                    className="w-4 h-4 accent-burnished-amber"
                  />
                  <span className="font-body text-body-sm text-light-on-surface dark:text-dark-on-surface">
                    Clean compile / typecheck verified
                  </span>
                </label>
                <label className="flex items-center gap-2.5 rounded-md border border-light-outline-variant dark:border-dark-outline-variant px-3.5 py-2.5 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={testsPassed}
                    onChange={(e) => setTestsPassed(e.target.checked)}
                    className="w-4 h-4 accent-burnished-amber"
                  />
                  <span className="font-body text-body-sm text-light-on-surface dark:text-dark-on-surface">
                    Edge cases &amp; tests exercised
                  </span>
                </label>
              </div>
            </div>
          )}

          {/* Notes / Practice Summary */}
          <label className="flex flex-col gap-1">
            <span className="font-label text-label-md text-light-on-surface dark:text-dark-on-surface">
              {track === 'software'
                ? 'Implementation Timeline & Artifact Notes'
                : track === 'studies'
                  ? 'Study Notes & Active Recall Summary'
                  : 'Completion Timeline & Deliverable Notes'}
            </span>
            <textarea
              rows={3}
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder={
                track === 'software'
                  ? 'Summarize modules built, tests verified, and what enabled the fast finish...'
                  : track === 'studies'
                    ? 'Write key concepts recalled from memory, problems solved, and weak spots checked...'
                    : 'Summarize concrete milestones completed and verifiable results...'
              }
              className="rounded-md bg-light-surface-container-low dark:bg-dark-surface-container border border-light-outline-variant dark:border-dark-outline-variant px-gutter-md py-gutter-sm text-body-md text-light-on-surface dark:text-dark-on-surface focus:outline-none focus:ring-2 focus:ring-burnished-amber"
            />
          </label>

          {/* Curated Category MCQ Check */}
          <div className="rounded-lg bg-light-surface-container-low dark:bg-dark-surface-container border border-light-outline-variant dark:border-dark-outline-variant p-gutter-md flex flex-col gap-3">
            <div className="flex items-center justify-between gap-2">
              <span className="font-label text-label-md text-light-on-surface dark:text-dark-on-surface">
                {track === 'studies' ? 'Quick Study Mastery Check (MCQ)' : 'Quality Verification Check'}
              </span>
              <span className="font-mono text-mono-sm text-burnished-amber tabular-nums">
                {answeredCount}/{mcqs.length} answered ({liveScorePercent}% match)
              </span>
            </div>

            {mcqs.map((q, qIdx) => (
              <div
                key={q.id}
                className="rounded-md bg-light-surface-container-lowest dark:bg-dark-surface-container-low border border-light-outline-variant dark:border-dark-outline-variant p-4 flex flex-col gap-2.5"
              >
                <p className="font-title text-title-sm text-light-on-surface dark:text-dark-on-surface">
                  {qIdx + 1}. {q.prompt}
                </p>
                <div className="flex flex-col gap-2">
                  {q.options.map((opt, optIdx) => {
                    const checked = selectedAnswers[q.id] === optIdx;
                    return (
                      <label
                        key={opt}
                        className={`flex items-start gap-2.5 rounded-md border px-3.5 py-2.5 text-body-sm cursor-pointer transition-colors ${
                          checked
                            ? 'border-burnished-amber bg-burnished-amber/10 text-light-on-surface dark:text-dark-on-surface'
                            : 'border-light-outline-variant/70 dark:border-dark-outline-variant/70 text-light-on-surface-variant dark:text-dark-on-surface-variant'
                        }`}
                      >
                        <input
                          type="radio"
                          name={q.id}
                          checked={checked}
                          onChange={() =>
                            setSelectedAnswers((prev) => ({ ...prev, [q.id]: optIdx }))
                          }
                          className="mt-0.5 accent-burnished-amber"
                        />
                        <span>{opt}</span>
                      </label>
                    );
                  })}
                </div>
              </div>
            ))}
          </div>

          {/* Optional Supporting Proof Upload */}
          <div className="flex flex-wrap items-center justify-between gap-2.5 rounded-lg border border-dashed border-light-outline-variant dark:border-dark-outline-variant px-4 py-3">
            <input
              ref={proofInputRef}
              type="file"
              accept="image/*,video/*,.pdf,.txt,.md,.zip"
              onChange={handleUploadProof}
              className="hidden"
            />
            <div className="min-w-0 flex-1">
              <p className="font-label text-label-sm text-light-on-surface dark:text-dark-on-surface truncate">
                {proofFileName
                  ? `Attached: ${proofFileName} (${formatFileSize(proofFileSize ?? 0)})`
                  : hasExistingProof
                    ? 'Checkpoint proof already attached to this run.'
                    : 'Attach optional screenshot, video, or proof document'}
              </p>
            </div>
            <button
              type="button"
              disabled={uploading}
              onClick={() => proofInputRef.current?.click()}
              className="px-3 py-1.5 rounded-full border border-light-outline-variant dark:border-dark-outline-variant font-label text-label-sm text-burnished-amber hover:border-burnished-amber cursor-pointer disabled:opacity-60"
            >
              {uploading ? 'Attaching...' : proofFileName ? 'Replace Proof' : 'Attach Proof'}
            </button>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
            <button
              type="button"
              onClick={() =>
                onComplete({
                  verificationProvided: false,
                  verificationPassed: false,
                  notes: '',
                  quizScorePercent: 0,
                })
              }
              className="px-gutter-md py-2 rounded-full border border-light-outline-variant dark:border-dark-outline-variant text-light-on-surface-variant dark:text-dark-on-surface-variant hover:text-terracotta font-label text-label-sm cursor-pointer"
            >
              Complete Without Proof (Lower Verdict)
            </button>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={onClose}
                className="px-gutter-md py-2 rounded-full border border-light-outline-variant dark:border-dark-outline-variant text-light-on-surface dark:text-dark-on-surface font-label text-label-sm cursor-pointer"
              >
                Resume Sprint
              </button>
              <button
                type="submit"
                disabled={uploading}
                className="px-gutter-lg py-2 rounded-full bg-light-primary dark:bg-dark-primary text-light-on-primary dark:text-dark-on-primary font-label text-label-md inline-flex items-center gap-1.5 hover:opacity-95 cursor-pointer disabled:opacity-60"
              >
                <SketchIcon name="verified" className="text-[17px]" />
                <span>Verify &amp; Complete Run</span>
              </button>
            </div>
          </div>
        </form>
      </div>
    </div>
  );
};
