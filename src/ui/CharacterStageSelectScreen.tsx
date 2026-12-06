import manifest from '../data/generated/asset-manifest.json';
import type { AiDifficulty } from '../core/ai/BotController';
import { mangaPath, portraitPath } from './assetPaths';

export type CharacterId = 'jonathan' | 'dio';
export type StageId = 'joestar_mansion' | 'windknights_lot';
export type ControlStyle = 'CLASSIC' | 'SIMPLE';
export interface FighterSelection { character: CharacterId; palette: 1 | 2 | 3; control: ControlStyle }
interface Props {
  mode?: 'LOCAL_1V1' | 'VS_AI' | 'TRAINING';
  p1: FighterSelection;
  p2: FighterSelection;
  stage: StageId;
  aiDifficulty?: AiDifficulty;
  onAiDifficulty?: (d: AiDifficulty) => void;
  onP1: (value: FighterSelection) => void;
  onP2: (value: FighterSelection) => void;
  onStage: (value: StageId) => void;
  onBack: () => void;
  onFight: () => void;
  onPlaySfx: (id: string) => void;
}
const chars: CharacterId[] = ['jonathan', 'dio'];
const stages: StageId[] = ['joestar_mansion', 'windknights_lot'];
const difficulties: AiDifficulty[] = ['EASY', 'NORMAL', 'HARD', 'BIZARRE'];
const paletteFilters = ['none', 'hue-rotate(75deg) saturate(1.4)', 'hue-rotate(215deg) saturate(1.35)'];
const swatches = ['#FFD600', '#00E5FF', '#E53935'];

function FighterCard({ value, onChange, label, onPlaySfx }: { value: FighterSelection; onChange: (v: FighterSelection) => void; label: string; onPlaySfx: (id: string) => void }) {
  const select = (next: FighterSelection, cue = 'ui_mode_toggle') => { onChange(next); onPlaySfx(cue); };
  return <section className="border-[3px] border-[#0D0A14] bg-[#FFF8E7] p-3 text-[#0D0A14] shadow-[4px_4px_0px_#0D0A14]">
    <h2 className="mb-2 bg-[#0D0A14] px-3 py-1 text-2xl font-black text-[#FFD600]">{label} · {value.character.toUpperCase()}</h2>
    <div className="relative h-44 overflow-hidden bg-[#5E17EB] md:h-56"><img src={portraitPath(`${value.character}_select`)} alt={value.character} className="mx-auto h-full object-contain" style={{ filter: paletteFilters[value.palette - 1] }} /></div>
    <div className="my-2 flex gap-2">{chars.map(id => <button key={id} onClick={() => select({ ...value, character: id }, 'ui_char_lock')} className={`flex-1 border-[3px] border-[#0D0A14] p-1 font-black ${value.character === id ? 'bg-[#FFD600]' : 'bg-white'}`}>{id.toUpperCase()}</button>)}</div>
    <p className="text-xs font-black">{value.character === 'jonathan' ? '1000 HP · HAMON' : '950 HP · BLOOD'}</p>
    <div className="mt-3 flex items-center gap-2"><b className="text-xs">PALETTE</b>{([1, 2, 3] as const).map(n => <button key={n} aria-label={`Palette ${n}`} onClick={() => select({ ...value, palette: n })} className={`size-7 border-[3px] border-[#0D0A14] ${value.palette === n ? 'ring-2 ring-[#5E17EB]' : ''}`} style={{ backgroundColor: swatches[n - 1] }} />)}</div>
    <div className="mt-3 flex gap-1">{(['CLASSIC', 'SIMPLE'] as const).map(control => <button key={control} onClick={() => select({ ...value, control })} className={`flex-1 border-2 border-[#0D0A14] px-2 py-1 text-xs font-black ${value.control === control ? 'bg-[#00E5FF]' : 'bg-white'}`}>{control === 'CLASSIC' ? 'CLASSIC · MOTION' : 'SIMPLE · SHORTCUT'}</button>)}</div>
  </section>;
}

export function CharacterStageSelectScreen({ mode = 'LOCAL_1V1', p1, p2, stage, aiDifficulty = 'NORMAL', onAiDifficulty, onP1, onP2, onStage, onBack, onFight, onPlaySfx }: Props) {
  return <main className="relative min-h-screen bg-[#5E17EB] p-4 text-[#FFF8E7] md:p-8"><img src={mangaPath('dododo')} alt="" className="pointer-events-none absolute right-3 top-2 w-44 opacity-40" />
    <div className="relative mx-auto max-w-6xl"><div className="mb-5 flex items-center justify-between"><h1 className="text-3xl font-black [text-shadow:3px_3px_0_#0D0A14] md:text-5xl">CHARACTER / STAGE SELECT</h1><button onClick={() => { onPlaySfx('ui_cancel'); onBack(); }} className="border-[3px] border-[#0D0A14] bg-[#FFF8E7] px-3 py-1 font-black text-[#0D0A14]">BACK</button></div>
      <div className="grid gap-5 md:grid-cols-2"><FighterCard value={p1} onChange={onP1} label="PLAYER 1" onPlaySfx={onPlaySfx} /><FighterCard value={p2} onChange={onP2} label={mode === 'VS_AI' ? 'CPU (AI)' : 'PLAYER 2'} onPlaySfx={onPlaySfx} /></div>
      {mode === 'VS_AI' && onAiDifficulty && (
        <section className="mt-5 border-[3px] border-[#0D0A14] bg-[#FFF8E7] p-3 text-[#0D0A14] shadow-[4px_4px_0px_#0D0A14]">
          <div className="mb-2 flex items-center justify-between"><h2 className="text-sm font-black uppercase tracking-wider">CPU AI DIFFICULTY</h2><span className="bg-[#5E17EB] px-2 py-0.5 text-[10px] font-black text-[#FFD600]">{aiDifficulty}</span></div>
          <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">{difficulties.map(d => <button key={d} type="button" onClick={() => { onAiDifficulty(d); onPlaySfx('ui_mode_toggle'); }} className={`border-[3px] border-[#0D0A14] py-1.5 text-xs font-black ${aiDifficulty === d ? 'bg-[#FFD600]' : 'bg-white hover:bg-[#00E5FF]/30'}`}>{d}</button>)}</div>
        </section>
      )}
      <h2 className="mt-6 text-xl font-black">STAGE</h2><div className="mt-2 grid gap-3 sm:grid-cols-2">{stages.map(id => <button key={id} onClick={() => { onStage(id); onPlaySfx('ui_char_lock'); }} className={`flex items-center gap-3 border-[3px] border-[#0D0A14] p-2 text-left font-black shadow-[4px_4px_0px_#0D0A14] ${stage === id ? 'bg-[#FFD600] text-[#0D0A14]' : 'bg-[#FFF8E7] text-[#0D0A14]'}`}><img src={manifest.stages[id].thumbPath} alt="" className="h-16 w-24 object-cover" />{id.replaceAll('_', ' ').toUpperCase()}</button>)}</div>
      <button onClick={onFight} className="mt-7 w-full -skew-x-6 border-[3px] border-[#0D0A14] bg-[#E53935] p-3 text-3xl font-black shadow-[6px_6px_0px_#0D0A14] hover:bg-[#FFD600] hover:text-[#0D0A14]">FIGHT!</button>
    </div></main>;
}
