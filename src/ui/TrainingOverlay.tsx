import { useEffect, useRef } from 'react';
import type { TrainingSnapshot, FrameBarCellType } from '../core/types/SnapshotTypes';
import type { DummyBehaviorMode } from '../core/MatchEngine';
import type { DebugBoxVisibility } from '../renderer/DebugBoxOverlay';
import { iconPath } from './assetPaths';

interface TrainingOverlayProps {
  training: TrainingSnapshot;
  topSafeOffsetPx?: number;
  drawerOpen: boolean;
  onToggleDrawer: () => void;
  dummyMode: DummyBehaviorMode;
  onChangeDummyMode: (mode: DummyBehaviorMode) => void;
  showDebugBoxes: boolean;
  onToggleDebugBoxes: () => void;
  boxVisibility: DebugBoxVisibility;
  onToggleBoxChannel: (key: keyof DebugBoxVisibility) => void;
  onResetTraining: () => void;
  onFillSuper: () => void;
}

const CELL_COLORS: Record<FrameBarCellType, string> = {
  STARTUP: 'bg-[#00E5FF]',
  ACTIVE: 'bg-[#FF1744]',
  RECOVERY: 'bg-[#2979FF]',
  STUN: 'bg-[#FFD600]',
  FREEZE: 'bg-[#F8FAFC]',
  IDLE: 'bg-[#334155]',
};

export function TrainingOverlay({
  training,
  topSafeOffsetPx,
  drawerOpen,
  onToggleDrawer,
  dummyMode,
  onChangeDummyMode,
  showDebugBoxes,
  onToggleDebugBoxes,
  boxVisibility,
  onToggleBoxChannel,
  onResetTraining,
  onFillSuper,
}: TrainingOverlayProps) {
  const fd1 = training.frameDataP1;
  const timelineScrollRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    const el = timelineScrollRef.current;
    if (el && fd1.timelineCells.length > 80) {
      el.scrollLeft = el.scrollWidth;
    }
  }, [fd1.timelineCells]);

  const advText =
    fd1.advantageFrames === null
      ? '--'
      : fd1.advantageFrames > 0
        ? `+${fd1.advantageFrames}f`
        : `${fd1.advantageFrames}f`;

  const topPaddingPx = Math.max(12, (topSafeOffsetPx ?? 180) + 6);

  return (
    <div
      className="pointer-events-none absolute inset-0 flex flex-col justify-between gap-2 px-3 pb-3"
      style={{ paddingTop: `${topPaddingPx}px` }}
    >
      {/* Middle Safe Zone: Input History (left) + Quick Menu Drawer (right) bounded above Frame Data Bar */}
      <div className="flex min-h-0 flex-1 items-start justify-between gap-3">
        {/* Left Input History */}
        <div className="flex max-h-full w-36 min-h-0 flex-col overflow-hidden border-[3px] border-[#0D0A14] bg-[#1E1B2E]/90 p-1.5 shadow-[4px_4px_0px_#0D0A14]">
          <div className="mb-0.5 shrink-0 bg-[#FFD600] px-1 text-[9px] font-black uppercase tracking-wider text-[#0D0A14]">
            Input History (P1)
          </div>
          <div className="flex min-h-0 flex-1 flex-col gap-0.5 overflow-hidden">
            {training.inputHistoryP1.slice(0, 20).map((entry, i) => (
              <div
                key={`${entry.frameStamp}-${i}`}
                className="flex shrink-0 items-center justify-between text-[11px] font-mono leading-tight"
              >
                <div className="flex items-center gap-1">
                  <img src={iconPath(`dir_${entry.direction}`)} alt={`Direction ${entry.direction}`} className="size-4" />
                  {entry.buttons.map((b, index) => (
                    <img key={`${b}-${index}`} src={iconPath(`btn_${b.toLowerCase()}`)} alt={b} className="size-4" />
                  ))}
                </div>
                <span className="tabular-nums text-[10px] text-[#FFF8E7]">{entry.holdFrames}f</span>
              </div>
            ))}
          </div>
        </div>

        {/* Training Quick Menu Drawer */}
        {drawerOpen && (
          <div className="pointer-events-auto flex max-h-full w-64 min-h-0 flex-col gap-2.5 overflow-y-auto border-[3px] border-[#0D0A14] bg-[#1E1B2E]/95 p-3 text-xs shadow-[4px_4px_0px_#0D0A14]">
            <div className="font-black tracking-wider text-amber-400 uppercase border-b border-zinc-800 pb-1.5">
              Training Quick Menu
            </div>

            <div className="flex flex-col gap-1">
              <span className="text-[11px] font-semibold text-zinc-400">
                Dummy Behavior (P2)
              </span>
              <div className="grid grid-cols-2 gap-1">
                {(
                  ['NONE', 'STAND', 'CROUCH', 'BLOCK_ALL', 'BLOCK_CROUCH'] as const
                ).map((mode) => (
                  <button
                    key={mode}
                    type="button"
                    onClick={(e) => {
                      e.currentTarget.blur();
                      onChangeDummyMode(mode);
                    }}
                    className={`px-2 py-1 rounded border text-[11px] font-mono cursor-pointer ${
                      dummyMode === mode
                        ? 'bg-amber-500 text-zinc-950 border-amber-300 font-bold'
                        : 'bg-zinc-900 text-zinc-300 border-zinc-700 hover:bg-zinc-800'
                    }`}
                  >
                    {mode}
                  </button>
                ))}
              </div>
            </div>

            <div className="flex flex-col gap-1.5 border-t border-zinc-800 pt-2">
              <label className="flex items-center justify-between cursor-pointer">
                <span className="font-semibold text-zinc-200">
                  Debug Box Overlay
                </span>
                <input
                  type="checkbox"
                  checked={showDebugBoxes}
                  onChange={(e) => {
                    e.currentTarget.blur();
                    onToggleDebugBoxes();
                  }}
                  className="accent-amber-400"
                />
              </label>
              <div className="grid grid-cols-2 gap-1 text-[11px]">
                {(
                  [
                    ['pushbox', 'Push (Green)'],
                    ['hurtbox', 'Hurt (Cyan)'],
                    ['hitbox', 'Hit (Red)'],
                    ['throwbox', 'Throw (Yellow)'],
                  ] as const
                ).map(([key, label]) => (
                  <label
                    key={key}
                    className="flex items-center gap-1.5 text-zinc-300 cursor-pointer"
                  >
                    <input
                      type="checkbox"
                      checked={boxVisibility[key]}
                      onChange={(e) => {
                        e.currentTarget.blur();
                        onToggleBoxChannel(key);
                      }}
                      className="accent-amber-400"
                    />
                    <span>{label}</span>
                  </label>
                ))}
              </div>
            </div>
          </div>
        )}
      </div>

      {/* Bottom Live Frame Data Bar (supports 60-80+ frames per UI Spec v1.0) */}
      <div className="flex shrink-0 flex-col gap-1.5 border-[3px] border-[#0D0A14] bg-[#1E1B2E]/95 p-2.5 shadow-[4px_4px_0px_#0D0A14]">
        <div className="flex flex-wrap items-center justify-between gap-2 text-xs font-mono">
          <div className="flex items-center gap-3">
            <span className="font-bold text-amber-400">
              P1: {fd1.moveDisplayName}
            </span>
            <span className="text-zinc-300">
              S:<b className="tabular-nums text-[#00E5FF]">{fd1.startup}</b> · A:
              <b className="tabular-nums text-[#FF1744]">{fd1.active}</b> · R:
              <b className="tabular-nums text-[#2979FF]">{fd1.recovery}</b>
            </span>
            <span
              className={`tabular-nums px-1.5 py-0.5 font-bold ${
                fd1.advantageFrames === null
                  ? 'bg-zinc-800 text-zinc-400'
                  : fd1.advantageFrames >= 0
                    ? 'bg-emerald-950 text-emerald-300 border border-emerald-600/60'
                    : 'bg-rose-950 text-rose-300 border border-rose-600/60'
              }`}
            >
              Adv: {advText}
            </span>
          </div>

          <div className="pointer-events-auto flex items-center gap-2">
            <button
              type="button"
              onClick={(e) => {
                e.currentTarget.blur();
                onFillSuper();
              }}
              className="px-2 py-1 rounded bg-indigo-900/80 hover:bg-indigo-800 border border-indigo-500/60 text-[11px] font-semibold text-indigo-100 cursor-pointer"
            >
              Max Super (3000)
            </button>
            <button
              type="button"
              onClick={(e) => {
                e.currentTarget.blur();
                onResetTraining();
              }}
              className="px-2 py-1 rounded bg-zinc-800 hover:bg-zinc-700 border border-zinc-600 text-[11px] font-semibold text-zinc-100 cursor-pointer"
            >
              Reset (F2)
            </button>
            <button
              type="button"
              onClick={(e) => {
                e.currentTarget.blur();
                onToggleDrawer();
              }}
              className="px-2.5 py-1 rounded bg-amber-500 hover:bg-amber-400 text-zinc-950 text-[11px] font-black uppercase cursor-pointer"
            >
              {drawerOpen ? 'Close Menu (Tab)' : 'Training Menu (Tab)'}
            </button>
          </div>
        </div>

        {/* Up to 80 cells fit one row; longer timelines scroll to the newest frame. */}
        <div
          ref={timelineScrollRef}
          className={`flex h-3 w-full items-center gap-px border-2 border-[#0D0A14] bg-[#0D0A14] p-0.5 ${fd1.timelineCells.length > 80 ? 'overflow-x-auto' : 'overflow-x-hidden'}`}
        >
          {fd1.timelineCells.map((cell, idx) => (
            <div
              key={idx}
              className={`${fd1.timelineCells.length > 80 ? 'w-[6px] shrink-0' : 'min-w-[6px] flex-1'} h-full ${CELL_COLORS[cell]}`}
              title={`Frame -${fd1.timelineCells.length - idx}: ${cell}`}
            />
          ))}
        </div>
      </div>
    </div>
  );
}
