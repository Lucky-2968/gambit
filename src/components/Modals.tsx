import React, { useMemo, useRef, useState } from 'react';
import {
  calculateDifficultyAndElo,
  formatDurationShort,
  generateForfeitGuidance,
  TOPIC_CATEGORIES,
} from '../lib/difficulty';
import { uploadProofMediaFile } from '../lib/gambitSupabase';
import { DifficultyTier, MatchMode, ThemeMode } from '../types';
import ElasticSlider from './reactbits/ElasticSlider';
import { SketchIcon } from './SketchIcon';

interface NewChallengeModalProps {
  open: boolean;
  theme: ThemeMode;
  walletBalance: number;
  onClose: () => void;
  onCreate: (data: {
    title: string;
    category: string;
    durationMinutes: number;
    stakeAmount: number;
    difficulty: DifficultyTier;
    matchMode: MatchMode;
    saveAsBlueprint?: boolean;
  }) => void;
}

export const NewChallengeModal: React.FC<NewChallengeModalProps> = ({
  open,
  theme,
  walletBalance,
  onClose,
  onCreate,
}) => {
  const [matchMode, setMatchMode] = useState<MatchMode>('personal');
  const [title, setTitle] = useState('Focused Systems Build');
  const [category, setCategory] = useState('TECH & ENGINEERING');
  const [durationMinutes, setDurationMinutes] = useState(45);
  const [stakeAmount, setStakeAmount] = useState(100);
  const [saveAsBlueprint, setSaveAsBlueprint] = useState(true);

  const dynamicCalc = useMemo(
    () => calculateDifficultyAndElo(category, durationMinutes),
    [category, durationMinutes]
  );

  if (!open) return null;

  const accentColor = theme === 'dark' ? '#FFB77D' : '#8D4B00';
  const trackColor = theme === 'dark' ? '#353532' : '#E5DDD0';
  const thumbColor = theme === 'dark' ? '#FAF7F2' : '#1C1917';
  const maxStake = Math.max(500, Math.floor(walletBalance / 50) * 50);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim()) return;
    onCreate({
      title: title.trim(),
      category: category.trim().toUpperCase() || 'DEEP WORK',
      durationMinutes,
      stakeAmount: matchMode === 'personal' ? stakeAmount : 0,
      difficulty: dynamicCalc.difficulty,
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
                <span className="text-[11px] opacity-85">Wallet stake (₹) • Unranked</span>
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
            <div className="flex flex-wrap gap-1.5">
              {TOPIC_CATEGORIES.slice(0, 6).map((t) => (
                <button
                  key={t.label}
                  type="button"
                  onClick={() => setCategory(t.label)}
                  className={`px-2.5 py-1 rounded-full font-mono text-[10px] border transition-colors cursor-pointer ${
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

            {matchMode === 'personal' ? (
              <div className="flex flex-col gap-1 pt-1">
                <div className="flex items-center justify-between">
                  <span className="font-label text-label-md text-light-on-surface dark:text-dark-on-surface">
                    Personal Vault Stake
                  </span>
                  <span className="font-mono text-mono-md text-burnished-amber tabular-nums">
                    ₹{stakeAmount}
                  </span>
                </div>
                <ElasticSlider
                  value={stakeAmount}
                  startingValue={0}
                  maxValue={maxStake}
                  isStepped={true}
                  stepSize={50}
                  onChange={setStakeAmount}
                  leftIcon={null}
                  rightIcon={null}
                  valuePosition="bubble"
                  formatValue={(v) => `₹${v}`}
                  thumb={true}
                  thickness={6}
                  activeThickness={10}
                  maxStretch={24}
                  bounce={0.45}
                  trackColor={trackColor}
                  rangeColor={accentColor}
                  thumbColor={thumbColor}
                  ariaLabel="Personal stake in rupees"
                  className="w-full"
                />
              </div>
            ) : (
              <div className="rounded-lg bg-burnished-amber/10 border border-burnished-amber/30 px-3 py-2 flex flex-col gap-0.5">
                <div className="flex items-center justify-between font-mono text-mono-sm">
                  <span className="text-burnished-amber font-semibold">
                    Calculated Difficulty: {dynamicCalc.difficulty}
                  </span>
                  <span className="text-light-on-surface dark:text-dark-on-surface tabular-nums">
                    +{dynamicCalc.eloReward} / -{dynamicCalc.eloPenalty} ELO
                  </span>
                </div>
                <span className="font-body text-[11px] text-light-on-surface-variant dark:text-dark-on-surface-variant">
                  {dynamicCalc.rationale} • Monetary stakes disabled in Online Ranked mode.
                </span>
              </div>
            )}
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
    mediaType?: 'image' | 'video';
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
  const [note, setNote] = useState(
    'Verified milestone checkpoint completed and documented.'
  );
  const [mediaUrl, setMediaUrl] = useState<string | undefined>(undefined);
  const [mediaType, setMediaType] = useState<'image' | 'video' | undefined>(undefined);
  const [fileName, setFileName] = useState<string>('');
  const [uploading, setUploading] = useState(false);
  const [mediaError, setMediaError] = useState<string | null>(null);

  const photoInputRef = useRef<HTMLInputElement>(null);
  const videoInputRef = useRef<HTMLInputElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  if (!open) return null;

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (!file.type.startsWith('image/') && !file.type.startsWith('video/')) {
      setMediaError('Please select a valid image or video file.');
      return;
    }
    setMediaError(null);
    setUploading(true);
    const uploaded = await uploadProofMediaFile(userId, file);
    setUploading(false);
    if (!uploaded) {
      setMediaError('Could not attach media file.');
      return;
    }
    setMediaUrl(uploaded.url);
    setMediaType(uploaded.mediaType);
    setFileName(file.name);
    e.target.value = '';
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    onSubmitProof({
      note: note.trim() || `Checkpoint & Sling Proof #${checkpointNumber} logged.`,
      mediaUrl,
      mediaType,
    });
    setMediaUrl(undefined);
    setMediaType(undefined);
    setFileName('');
    onClose();
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-gutter-md bg-black/60 backdrop-blur-xs"
      role="dialog"
      aria-modal="true"
      aria-labelledby="checkin-modal-title"
    >
      <div
        data-glass-surface="popover"
        className="w-full max-w-lg max-h-[90dvh] overflow-y-auto rounded-xl bg-light-surface-container-lowest dark:bg-dark-surface-container-low border border-light-outline-variant dark:border-dark-outline-variant p-gutter-lg shadow-xl flex flex-col gap-gutter-md"
      >
        <div className="flex items-center justify-between">
          <div>
            <span className="font-mono text-mono-sm text-success">
              Flexible Proof • Photo, Video, or File Upload • {utcClock}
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
            onClick={onClose}
            aria-label="Close modal"
            className="w-8 h-8 rounded-full flex items-center justify-center text-light-on-surface-variant dark:text-dark-on-surface-variant hover:bg-light-surface-container dark:hover:bg-dark-surface-container cursor-pointer"
          >
            <SketchIcon name="close" className="text-title-md" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="flex flex-col gap-gutter-md">
          <div className="rounded-md bg-light-surface-container-low dark:bg-dark-surface-container border border-light-outline-variant dark:border-dark-outline-variant p-gutter-md flex flex-col gap-3">
            <div className="flex items-center justify-between gap-2">
              <div className="min-w-0">
                <div className="font-title text-title-sm text-light-on-surface dark:text-dark-on-surface truncate">
                  {challengeTitle}
                </div>
                <div className="font-mono text-mono-sm text-light-on-surface-variant dark:text-dark-on-surface-variant tabular-nums">
                  Timestamp Lock • {utcClock}
                </div>
              </div>
              <SketchIcon name="verified" className="text-title-md text-burnished-amber shrink-0" />
            </div>

            {/* Flexible Capture & Upload Options */}
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
              <input
                ref={photoInputRef}
                type="file"
                accept="image/*"
                capture="environment"
                onChange={handleFileChange}
                className="hidden"
              />
              <input
                ref={videoInputRef}
                type="file"
                accept="video/*"
                capture="environment"
                onChange={handleFileChange}
                className="hidden"
              />
              <input
                ref={fileInputRef}
                type="file"
                accept="image/*,video/*"
                onChange={handleFileChange}
                className="hidden"
              />

              <button
                type="button"
                onClick={() => photoInputRef.current?.click()}
                className="px-3 py-2 rounded-lg border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface-container-lowest dark:bg-dark-surface-container-high text-light-on-surface dark:text-dark-on-surface font-label text-label-sm inline-flex items-center justify-center gap-1.5 hover:border-burnished-amber cursor-pointer"
              >
                <SketchIcon name="photo_camera" className="text-[16px] text-burnished-amber" />
                <span>Take Photo</span>
              </button>

              <button
                type="button"
                onClick={() => videoInputRef.current?.click()}
                className="px-3 py-2 rounded-lg border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface-container-lowest dark:bg-dark-surface-container-high text-light-on-surface dark:text-dark-on-surface font-label text-label-sm inline-flex items-center justify-center gap-1.5 hover:border-burnished-amber cursor-pointer"
              >
                <SketchIcon name="videocam" className="text-[16px] text-burnished-amber" />
                <span>Take Video</span>
              </button>

              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                className="px-3 py-2 rounded-lg border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface-container-lowest dark:bg-dark-surface-container-high text-light-on-surface dark:text-dark-on-surface font-label text-label-sm inline-flex items-center justify-center gap-1.5 hover:border-burnished-amber cursor-pointer"
              >
                <SketchIcon name="upload" className="text-[16px] text-burnished-amber" />
                <span>Upload File</span>
              </button>
            </div>

            {uploading && (
              <span className="font-mono text-[11px] text-burnished-amber">
                Processing media proof...
              </span>
            )}
            {mediaError && (
              <span className="font-body text-body-sm text-terracotta">{mediaError}</span>
            )}

            {mediaUrl && (
              <div className="rounded-lg overflow-hidden border border-light-outline-variant dark:border-dark-outline-variant bg-black/10 dark:bg-black/30 p-2 flex flex-col gap-2">
                {mediaType === 'video' ? (
                  <video
                    src={mediaUrl}
                    controls
                    playsInline
                    className="w-full max-h-52 rounded-md object-contain bg-black"
                  />
                ) : (
                  <img
                    src={mediaUrl}
                    alt="Attached checkpoint proof preview"
                    className="w-full max-h-52 rounded-md object-contain bg-black/5"
                  />
                )}
                <div className="flex items-center justify-between gap-2 px-1">
                  <span className="font-mono text-[11px] text-light-on-surface-variant dark:text-dark-on-surface-variant truncate">
                    {fileName || 'Attached proof media'}
                  </span>
                  <button
                    type="button"
                    onClick={() => {
                      setMediaUrl(undefined);
                      setMediaType(undefined);
                      setFileName('');
                    }}
                    className="font-label text-label-sm text-terracotta hover:underline cursor-pointer"
                  >
                    Remove
                  </button>
                </div>
              </div>
            )}
          </div>

          <label className="flex flex-col gap-1">
            <span className="font-label text-label-md text-light-on-surface dark:text-dark-on-surface">
              Checkpoint Milestone Summary
            </span>
            <textarea
              rows={3}
              value={note}
              onChange={(e) => setNote(e.target.value)}
              required
              className="rounded-md bg-light-surface-container-low dark:bg-dark-surface-container border border-light-outline-variant dark:border-dark-outline-variant px-gutter-md py-gutter-sm text-body-md text-light-on-surface dark:text-dark-on-surface focus:outline-none focus:ring-2 focus:ring-burnished-amber"
            />
          </label>

          <div className="flex items-center justify-end gap-gutter-sm">
            <button
              type="button"
              onClick={onClose}
              aria-label="Cancel"
              title="Cancel"
              className="px-gutter-lg py-2 rounded-full border border-light-outline-variant dark:border-dark-outline-variant text-light-on-surface dark:text-dark-on-surface inline-flex items-center justify-center gap-1.5 font-label text-label-md cursor-pointer"
            >
              <SketchIcon name="close" className="text-title-sm" />
              <span>Cancel</span>
            </button>
            <button
              type="submit"
              disabled={uploading}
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
  category: string;
  difficulty: string;
  elapsedSeconds: number;
  targetSeconds: number;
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
  category,
  difficulty,
  elapsedSeconds,
  targetSeconds,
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
        category,
        checkpointsCount,
      }),
    [category, checkpointsCount, difficulty, elapsedSeconds, targetSeconds]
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
        <div className="rounded-lg bg-success/10 border border-success/30 px-gutter-md py-gutter-sm">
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
                  className={`px-2.5 py-1 rounded-full font-label text-[11px] border transition-colors cursor-pointer ${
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
