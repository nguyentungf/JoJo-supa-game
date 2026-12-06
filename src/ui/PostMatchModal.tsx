import { useEffect, useRef, useState } from 'react';
import type { MatchHudSnapshot } from '../core/types/SnapshotTypes';
import type { MoveData } from '../core/types/BlueprintTypes';
import { JONATHAN_BLUEPRINT } from '../data/characters/jonathan';
import { DIO_BLUEPRINT } from '../data/characters/dio';
import { mangaPath, portraitPath } from './assetPaths';

interface Props {
  mode: 'PAUSE' | 'POST_MATCH';
  hud: MatchHudSnapshot;
  defaultControl?: 'CLASSIC' | 'SIMPLE';
  onResume: () => void;
  onRematch: () => void;
  onSelect: () => void;
  onTraining: () => void;
  onMenu: () => void;
  onPlaySfx: (id: string) => void;
}
const btn = 'w-full border-[3px] border-[#0D0A14] bg-[#FFD600] px-3 py-2 text-left font-black text-[#0D0A14] shadow-[4px_4px_0px_#0D0A14] hover:bg-[#00E5FF]';

function formatClassicInput(move: MoveData): string {
  if (move.motion && move.motion !== 'NONE') {
    return `${move.motion} + ${move.button ?? 'S'}`;
  }
  if (move.id.startsWith('j')) {
    return `Air + ${move.button ?? move.id.slice(1)}`;
  }
  if (move.id === '2S_action') return '2 + S';
  if (move.id === 'S_action') return '5 + S';
  if (/^[1-9]/.test(move.id)) {
    return `${move.id[0]} + ${move.button ?? move.id.slice(1)}`;
  }
  return `5 + ${move.button ?? 'S'}`;
}

export function PostMatchModal({ mode, hud, defaultControl = 'CLASSIC', onResume, onRematch, onSelect, onTraining, onMenu, onPlaySfx }: Props) {
  const [moveList, setMoveList] = useState(false);
  const [controls, setControls] = useState<'CLASSIC' | 'SIMPLE'>(defaultControl);
  const primary = useRef<HTMLButtonElement>(null);
  useEffect(() => { primary.current?.focus(); }, [mode]);
  useEffect(() => { setControls(defaultControl); }, [defaultControl]);
  const winner = hud.winnerIndex === 1 ? hud.p1 : hud.winnerIndex === 2 ? hud.p2 : null;
  const action = (callback: () => void) => { onPlaySfx('ui_confirm'); callback(); };
  const moves = [JONATHAN_BLUEPRINT, DIO_BLUEPRINT];
  return <div className="absolute inset-0 z-30 flex items-center justify-center bg-[#0D0A14]/85 p-3" role="dialog" aria-modal="true" aria-label={mode === 'PAUSE' ? 'Pause menu' : 'Post match'}><div className="max-h-full w-full max-w-2xl overflow-y-auto border-[3px] border-[#0D0A14] bg-[#5E17EB] p-4 shadow-[8px_8px_0px_#FFD600]">
    {mode === 'POST_MATCH' ? <><div className="mb-3 flex items-center gap-3"><img src={portraitPath(`${winner?.characterId ?? hud.p1.characterId}_select`)} alt="" className="h-28 w-24 border-[3px] border-[#0D0A14] bg-[#FFD600] object-cover" /><div><img src={mangaPath('retired')} alt="RETIRED" className="h-14 w-48 object-contain" /><h2 className="text-2xl font-black">{winner ? `${winner.displayName} WINS` : 'DRAW'}</h2></div></div><div className="grid gap-2"><button ref={primary} onClick={() => action(onRematch)} className={btn}>REMATCH</button><button onClick={() => action(onSelect)} className={btn}>CHARACTER SELECT</button><button onClick={() => action(onTraining)} className={btn}>GO TO TRAINING</button><button onClick={() => action(onMenu)} className={btn}>MAIN MENU</button></div></> : <><h2 className="mb-4 text-4xl font-black text-[#FFD600]">PAUSED</h2><div className="grid gap-2"><button ref={primary} onClick={() => action(onResume)} className={btn}>RESUME</button><button onClick={() => { onPlaySfx('ui_confirm'); setMoveList(v => !v); }} className={btn}>MOVE LIST</button><button onClick={() => action(onSelect)} className={btn}>CHARACTER SELECT</button><button onClick={() => action(onMenu)} className={btn}>MAIN MENU</button></div>
      {moveList && <section className="mt-4 border-[3px] border-[#0D0A14] bg-[#FFF8E7] p-3 text-[#0D0A14]"><div className="mb-2 flex flex-wrap items-center justify-between gap-2"><div className="flex gap-2">{(['CLASSIC', 'SIMPLE'] as const).map(value => <button key={value} onClick={() => { setControls(value); onPlaySfx('ui_mode_toggle'); }} className={`border-2 border-[#0D0A14] px-3 font-black ${controls === value ? 'bg-[#FFD600]' : 'bg-white'}`}>{value}</button>)}</div><span className="text-[10px] font-black uppercase tracking-wide text-[#5E17EB]">{controls === 'SIMPLE' ? 'SP = K (P1) / Numpad. or \\ (P2) · Super: SP+M/L (Lv1), SP+H (Lv3)' : 'Motions: 236 / 214 / 623 / 236236 / 214214 + L/M/H'}</span></div><div className="max-h-52 overflow-y-auto">{moves.map(character => <div key={character.id}><h3 className="sticky top-0 bg-[#5E17EB] px-2 font-black text-white">{character.name.toUpperCase()}</h3>{Object.values(character.moves).filter((move): move is MoveData => Boolean(move)).map(move => <div key={move.id} className="flex justify-between border-b border-[#0D0A14]/20 py-1 text-xs"><span>{move.displayName}</span><b className="ml-2 tabular-nums">{controls === 'SIMPLE' ? move.simpleShortcut ?? formatClassicInput(move) : formatClassicInput(move)}</b></div>)}<div className="flex justify-between border-b border-[#0D0A14]/20 py-1 text-xs"><span>Throw / Throw Tech</span><b className="ml-2 tabular-nums">{controls === 'SIMPLE' ? 'Space / Enter (or L + M)' : 'L + M / Throw Macro'}</b></div></div>)}</div></section>}</>}
  </div></div>;
}
