import React, { useState } from 'react';
import { ThemeMode } from '../types';
import ElasticSlider from './reactbits/ElasticSlider';
import { SketchIcon } from './SketchIcon';

interface NewChallengeModalProps {
  open: boolean;
  theme: ThemeMode;
  onClose: () => void;
  onCreate: (data: {
    title: string;
    category: string;
    durationMinutes: number;
    stakeAmount: number;
    difficulty: 'Hard' | 'Extreme' | 'Mythic';
    saveAsBlueprint?: boolean;
  }) => void;
}

export const NewChallengeModal: React.FC<NewChallengeModalProps> = ({
  open,
  theme,
  onClose,
  onCreate,
}) => {
  const [title, setTitle] = useState('Zero-Knowledge Proof Verifier');
  const [category, setCategory] = useState('TECH & ENGINEERING');
  const [durationMinutes, setDurationMinutes] = useState(40);
  const [stakeAmount, setStakeAmount] = useState(500);
  const [difficulty, setDifficulty] = useState<'Hard' | 'Extreme' | 'Mythic'>('Extreme');
  const [saveAsBlueprint, setSaveAsBlueprint] = useState(true);

  if (!open) return null;

  const accentColor = theme === 'dark' ? '#FFB77D' : '#8D4B00';
  const trackColor = theme === 'dark' ? '#353532' : '#E5DDD0';
  const thumbColor = theme === 'dark' ? '#FAF7F2' : '#1C1917';

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim()) return;
    onCreate({
      title: title.trim(),
      category: category.trim().toUpperCase() || 'TECH & ENGINEERING',
      durationMinutes,
      stakeAmount,
      difficulty,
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
        className="w-full max-w-lg rounded-xl bg-light-surface-container-lowest dark:bg-dark-surface-container-low border border-light-outline-variant dark:border-dark-outline-variant p-gutter-lg shadow-xl flex flex-col gap-gutter-md"
      >
        <div className="flex items-center justify-between">
          <h2
            id="new-challenge-title"
            className="font-headline text-headline-md text-light-on-surface dark:text-dark-on-surface"
          >
            Initialize Arena Challenge
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close modal"
            className="w-8 h-8 rounded-full flex items-center justify-center text-light-on-surface-variant dark:text-dark-on-surface-variant hover:bg-light-surface-container dark:hover:bg-dark-surface-container"
          >
            <SketchIcon name="close" className="text-title-md" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="flex flex-col gap-gutter-md">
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

          <div className="grid grid-cols-2 gap-gutter-md">
            <label className="flex flex-col gap-1">
              <span className="font-label text-label-md text-light-on-surface dark:text-dark-on-surface">
                Category
              </span>
              <input
                type="text"
                value={category}
                onChange={(e) => setCategory(e.target.value)}
                className="rounded-md bg-light-surface-container-low dark:bg-dark-surface-container border border-light-outline-variant dark:border-dark-outline-variant px-gutter-md py-gutter-sm text-body-md text-light-on-surface dark:text-dark-on-surface focus:outline-none focus:ring-2 focus:ring-burnished-amber"
              />
            </label>

            <label className="flex flex-col gap-1">
              <span className="font-label text-label-md text-light-on-surface dark:text-dark-on-surface">
                Difficulty Tier
              </span>
              <select
                value={difficulty}
                onChange={(e) => setDifficulty(e.target.value as 'Hard' | 'Extreme' | 'Mythic')}
                className="rounded-md bg-light-surface-container-low dark:bg-dark-surface-container border border-light-outline-variant dark:border-dark-outline-variant px-gutter-md py-gutter-sm text-body-md text-light-on-surface dark:text-dark-on-surface focus:outline-none focus:ring-2 focus:ring-burnished-amber"
              >
                <option value="Hard">1850 • Hard</option>
                <option value="Extreme">2000 • Extreme</option>
                <option value="Mythic">2140 • Mythic</option>
              </select>
            </label>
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
                startingValue={10}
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

            <div className="flex flex-col gap-1 pt-1">
              <div className="flex items-center justify-between">
                <span className="font-label text-label-md text-light-on-surface dark:text-dark-on-surface">
                  Escrow Stake
                </span>
                <span className="font-mono text-mono-md text-burnished-amber tabular-nums">
                  ₹{stakeAmount}
                </span>
              </div>
              <ElasticSlider
                value={stakeAmount}
                startingValue={100}
                maxValue={1850}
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
                ariaLabel="Escrow stake in rupees"
                className="w-full"
              />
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
              className="w-10 h-10 sm:w-auto sm:h-auto sm:px-gutter-lg sm:py-gutter-xs rounded-full bg-light-primary dark:bg-dark-primary text-light-on-primary dark:text-dark-on-primary inline-flex items-center justify-center gap-1.5 font-label text-label-md cursor-pointer"
            >
              <SketchIcon name="play_arrow" className="text-title-sm" />
              <span className="hidden sm:inline">Start Arena Sprint</span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};

interface CheckInModalProps {
  open: boolean;
  challengeTitle: string;
  utcClock: string;
  checkpointNumber: number;
  onClose: () => void;
  onSubmitProof: (note: string) => void;
}

export const CheckInModal: React.FC<CheckInModalProps> = ({
  open,
  challengeTitle,
  utcClock,
  checkpointNumber,
  onClose,
  onSubmitProof,
}) => {
  const [note, setNote] = useState(
    'Leader election state machine & AppendEntries heartbeat verified under partition test.'
  );

  if (!open) return null;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    onSubmitProof(note.trim() || 'Track 1 EXIF + UTC checkpoint submitted.');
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
        className="w-full max-w-lg rounded-xl bg-light-surface-container-lowest dark:bg-dark-surface-container-low border border-light-outline-variant dark:border-dark-outline-variant p-gutter-lg shadow-xl flex flex-col gap-gutter-md"
      >
        <div className="flex items-center justify-between">
          <div>
            <span className="font-mono text-mono-sm text-success">
              Track 1 Live Camera Proof • EXIF + {utcClock}
            </span>
            <h2
              id="checkin-modal-title"
              className="font-headline text-headline-md text-light-on-surface dark:text-dark-on-surface"
            >
              Checkpoint #{checkpointNumber} Check-In
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close modal"
            className="w-8 h-8 rounded-full flex items-center justify-center text-light-on-surface-variant dark:text-dark-on-surface-variant hover:bg-light-surface-container dark:hover:bg-dark-surface-container"
          >
            <SketchIcon name="close" className="text-title-md" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="flex flex-col gap-gutter-md">
          <div className="rounded-md bg-light-surface-container-low dark:bg-dark-surface-container border border-light-outline-variant dark:border-dark-outline-variant p-gutter-md flex items-center justify-between gap-gutter-sm">
            <div>
              <div className="font-title text-title-sm text-light-on-surface dark:text-dark-on-surface">
                {challengeTitle}
              </div>
              <div className="font-mono text-mono-sm text-light-on-surface-variant dark:text-dark-on-surface-variant tabular-nums">
                EXIF Signature: 8901-ECDSA-{checkpointNumber}F9 • {utcClock}
              </div>
            </div>
            <SketchIcon name="photo_camera" className="text-title-md text-burnished-amber" />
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
              className="w-10 h-10 sm:w-auto sm:h-auto sm:px-gutter-lg sm:py-gutter-xs rounded-full border border-light-outline-variant dark:border-dark-outline-variant text-light-on-surface dark:text-dark-on-surface inline-flex items-center justify-center gap-1.5 font-label text-label-md cursor-pointer"
            >
              <SketchIcon name="close" className="text-title-sm" />
              <span className="hidden sm:inline">Cancel</span>
            </button>
            <button
              type="submit"
              aria-label="Commit Proof"
              title="Commit Proof"
              className="w-10 h-10 sm:w-auto sm:h-auto inline-flex items-center justify-center gap-gutter-xs sm:px-gutter-lg sm:py-gutter-xs rounded-full bg-light-primary dark:bg-dark-primary text-light-on-primary dark:text-dark-on-primary font-label text-label-md cursor-pointer"
            >
              <SketchIcon name="verified" className="text-title-sm" />
              <span className="hidden sm:inline">Commit Proof</span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
