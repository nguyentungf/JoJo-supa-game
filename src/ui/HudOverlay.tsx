import { memo, useEffect, useRef, useState } from 'react';
import type { FighterHudSnapshot, HudPopupType, MatchHudSnapshot } from '../core/types/SnapshotTypes';
import { iconPath, mangaPath, portraitPath } from './assetPaths';

export type HudSubscription = (listener: (hud: MatchHudSnapshot) => void) => () => void;
interface Props { hud: MatchHudSnapshot; subscribeHud?: HudSubscription; onTopHudHeightChange?: (height: number) => void }
const popups: Record<HudPopupType, string> = { FIRST_ATTACK: 'FIRST ATTACK!', COUNTER_HIT: 'COUNTER HIT!', GUARD_CRUSH: 'GUARD CRUSH!', STAND_CRASH: 'STAND CRASH!', PARRY: 'PARRY!', THROW_TECH: 'THROW TECH!', CHIP_KO: 'CHIP K.O.!' };
const popupColors: Record<HudPopupType, string> = {
  FIRST_ATTACK: 'bg-[#FFD600] text-[#0D0A14] shadow-[3px_3px_0px_#5E17EB]',
  COUNTER_HIT: 'bg-[#E53935] text-white shadow-[3px_3px_0px_#FFD600]',
  GUARD_CRUSH: 'bg-[#F97316] text-[#0D0A14] shadow-[3px_3px_0px_#FFD600]',
  STAND_CRASH: 'bg-[#2962FF] text-white shadow-[3px_3px_0px_#00E5FF]',
  PARRY: 'bg-[#00E5FF] text-[#0D0A14] shadow-[3px_3px_0px_#FFD600]',
  THROW_TECH: 'bg-[#5E17EB] text-white shadow-[3px_3px_0px_#00E5FF]',
  CHIP_KO: 'bg-[#0D0A14] text-[#FFD600] shadow-[3px_3px_0px_#E53935]',
};
const colors = { HAMON: '#FFD600', BLOOD: '#E53935', STAND: '#00E5FF' };
const ratio = (n: number) => Math.max(0, Math.min(1, n));

const Fighter = memo(function Fighter({ initial, side, subscribe }: { initial: FighterHudSnapshot; side: 1 | 2; subscribe?: HudSubscription }) {
  const hp = useRef<HTMLDivElement>(null), delayed = useRef<HTMLDivElement>(null), guard = useRef<HTMLDivElement>(null), style = useRef<HTMLDivElement>(null), superBar = useRef<HTMLDivElement>(null), lock = useRef<HTMLDivElement>(null);
  const hpText = useRef<HTMLSpanElement>(null), lockText = useRef<HTMLSpanElement>(null);
  useEffect(() => {
    const update = (f: FighterHudSnapshot) => {
      for (const [ref, value] of [[hp, f.hp / f.maxHp], [delayed, f.delayedHp / f.maxHp], [guard, f.guardGauge / 100], [style, f.styleGauge / Math.max(1, f.styleGaugeMax)], [superBar, f.superGauge / 3000], [lock, f.standLockTimerSec / 8]] as const) if (ref.current) ref.current.style.transform = `scaleX(${ratio(value)})`;
      if (hpText.current) hpText.current.textContent = `${Math.ceil(f.hp)} / ${f.maxHp}`;
      if (hp.current) hp.current.style.backgroundColor = f.hp / f.maxHp < 0.25 ? '#E53935' : '#FFD600';
      if (lockText.current) lockText.current.textContent = `${f.standLockTimerSec.toFixed(1)}s`;
    };
    update(initial);
    return subscribe?.(h => update(side === 1 ? h.p1 : h.p2));
  }, [initial, side, subscribe]);
  const origin = side === 1 ? 'origin-left' : 'origin-right';
  const superBars = Math.min(3, Math.floor(initial.superGauge / 1000));
  const smallMeter = (ref: React.RefObject<HTMLDivElement | null>, color: string) => <div className="relative h-2 flex-1 overflow-hidden border-2 border-[#0D0A14] bg-[#1E1B2E]"><div ref={ref} className={`absolute inset-0 ${origin}`} style={{ backgroundColor: color }} /></div>;
  return <section className="min-w-0 flex-1"><div className="flex gap-1"><img src={portraitPath(`${initial.characterId}_hud`)} alt="" className={`${side === 1 ? 'order-first' : 'order-last'} h-16 w-14 border-[3px] border-[#0D0A14] bg-[#5E17EB] object-cover md:h-20 md:w-20`} /><div className="min-w-0 flex-1"><div className="flex justify-between bg-[#0D0A14] px-1 text-[10px] font-black text-[#FFD600]"><span>P{side} · {initial.displayName}</span><span ref={hpText} className="tabular-nums text-white" /></div><div className="relative h-5 overflow-hidden border-[3px] border-[#0D0A14] bg-[#1E1B2E] md:h-7"><div ref={delayed} className={`absolute inset-0 ${origin} bg-[#F97316]`} /><div ref={hp} className={`absolute inset-0 ${origin} bg-[#FFD600]`} /></div><div className="mt-1 flex items-center gap-1"><img src={iconPath(initial.isGuardCrushed ? 'guard_broken' : 'guard_shield')} alt="" className={`size-5 ${initial.isGuardCrushed ? 'animate-pulse' : ''}`} /><span className="w-10 text-[9px] font-black">GUARD</span>{smallMeter(guard, initial.isGuardCrushed ? '#EF4444' : '#22D3EE')}</div><div className="mt-0.5 flex items-center gap-1"><img src={iconPath(initial.isStandLocked ? 'stand_lock' : `style_${initial.styleGaugeName.toLowerCase()}`)} alt="" className="size-5" /><span className="w-10 text-[9px] font-black">{initial.styleGaugeName}</span>{smallMeter(style, initial.isStandLocked ? '#EF4444' : colors[initial.styleGaugeName])}</div></div></div>
    {initial.isStandLocked && <div className="mt-1 flex items-center gap-2 bg-[#EF4444] px-1 text-[10px] font-black animate-pulse">STAND LOCK <span ref={lockText} className="tabular-nums" />{smallMeter(lock, '#CBD5E1')}</div>}
    <div className="mt-1 flex gap-1">{[0, 1].map(i => <img key={i} src={iconPath(i < initial.roundsWon ? 'round_win' : 'round_empty')} alt={i < initial.roundsWon ? 'Round won' : 'Round empty'} className="size-5" />)}</div>
    <div className="mt-1 flex items-center gap-1"><span className="shrink-0 border-2 border-[#0D0A14] bg-[#FFD600] px-1 text-[9px] font-black tabular-nums text-[#0D0A14]">LV.{superBars}</span><div className="relative grid h-4 flex-1 grid-cols-3 gap-0.5 overflow-visible bg-[#1E1B2E]"><div ref={superBar} className={`pointer-events-none absolute inset-0 z-0 ${origin} bg-[#5E17EB]`} />{[1, 2, 3].map(level => <div key={level} className={`relative z-10 border-2 border-[#0D0A14] text-center text-[9px] font-black text-white [text-shadow:1px_1px_0_#0D0A14] ${initial.superGauge >= level * 1000 ? 'ring-2 ring-[#FFD600] shadow-[0_0_0_2px_#5E17EB]' : ''}`}>Lv.{level}</div>)}</div></div>
    <div className="mt-1 flex min-h-7 flex-wrap items-center gap-2">
      {initial.comboCount >= 2 && <div className="w-fit -skew-x-6 border-[3px] border-[#0D0A14] bg-[#FFD600] px-2 text-[#0D0A14] shadow-[3px_3px_0px_#0D0A14]"><b className="tabular-nums">{initial.comboCount} HITS</b><span className="tabular-nums ml-2 text-[10px]">{initial.comboDamage} DMG · {initial.comboScalingPct}%</span></div>}
      {initial.activePopup && <div className={`w-fit -rotate-3 border-[3px] border-[#0D0A14] px-2 text-sm font-black ${popupColors[initial.activePopup.type]}`}>{popups[initial.activePopup.type]}</div>}
    </div>
  </section>;
});

function signature(h: MatchHudSnapshot) { return [h.roundNumber, h.matchPhase, h.winnerIndex, h.timerSeconds, h.isTimerFrozen, h.cutInEvent?.moveId, h.cutInEvent?.playerIndex, ...[h.p1, h.p2].flatMap(f => [f.characterId, f.displayName, f.roundsWon, f.comboCount, f.comboDamage, f.comboScalingPct, f.activePopup?.type, f.isGuardCrushed, f.isStandLocked, f.styleGaugeName, Math.floor(f.superGauge / 1000)])].join('|'); }

export function HudOverlay({ hud, subscribeHud, onTopHudHeightChange }: Props) {
  const [discrete, setDiscrete] = useState(hud);
  const topHudRef = useRef<HTMLDivElement>(null);
  useEffect(() => { if (!subscribeHud) setDiscrete(hud); }, [hud, subscribeHud]);
  useEffect(() => subscribeHud?.(next => setDiscrete(prev => signature(prev) === signature(next) ? prev : next)), [subscribeHud]);
  useEffect(() => {
    const el = topHudRef.current;
    if (!el || !onTopHudHeightChange) return;
    const report = () => onTopHudHeightChange(el.offsetTop + el.offsetHeight);
    report();
    if (typeof ResizeObserver === 'undefined') return;
    const observer = new ResizeObserver(report);
    observer.observe(el);
    return () => observer.disconnect();
  }, [onTopHudHeightChange]);
  return <div className="pointer-events-none absolute inset-0 p-2 text-[#FFF8E7] md:p-3"><div ref={topHudRef} className="flex items-start gap-1 md:gap-3"><Fighter initial={discrete.p1} side={1} subscribe={subscribeHud} /><div className="z-10 border-[3px] border-[#0D0A14] bg-[#5E17EB] px-2 text-center shadow-[4px_4px_0px_#0D0A14]"><div className="text-[9px] font-black tabular-nums">ROUND {discrete.roundNumber}</div><div className="flex items-center justify-center gap-1">{discrete.isTimerFrozen && <img src={iconPath('timer_freeze')} alt="Frozen" className="size-5" />}<span className={`text-2xl font-black tabular-nums md:text-4xl ${discrete.isTimerFrozen ? 'text-[#00E5FF] animate-pulse' : 'text-[#FFD600]'}`}>{String(discrete.timerSeconds).padStart(2, '0')}</span></div></div><Fighter initial={discrete.p2} side={2} subscribe={subscribeHud} /></div>
    {discrete.cutInEvent && <div className="absolute inset-x-0 top-1/3 flex h-1/3 -skew-y-3 items-center overflow-hidden border-y-[5px] border-[#0D0A14] bg-[#FFD600] shadow-[0_6px_0_#0D0A14]"><img src={portraitPath(`${discrete.cutInEvent.characterId}_cutin`)} alt="" className="h-full w-1/3 object-cover" /><img src={mangaPath(discrete.cutInEvent.playerIndex === 1 ? 'gogogo' : 'dododo')} alt="" className="h-full w-24 object-contain" /><b className="text-xl text-[#0D0A14] md:text-4xl">{discrete.cutInEvent.moveName}</b></div>}
    {['KO_FREEZE', 'ROUND_OVER', 'MATCH_OVER'].includes(discrete.matchPhase) && <img src={mangaPath(discrete.matchPhase === 'MATCH_OVER' ? 'retired' : 'ko')} alt={discrete.matchPhase === 'MATCH_OVER' ? 'Retired' : 'K.O.'} className="absolute left-1/2 top-1/2 w-2/3 max-w-lg -translate-x-1/2 -translate-y-1/2" />}
  </div>;
}
