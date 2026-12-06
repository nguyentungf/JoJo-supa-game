import { useState } from 'react';
import { mangaPath, portraitPath } from './assetPaths';

type Mode = 'LOCAL_1V1' | 'VS_AI' | 'TRAINING';
interface Props {
  onSelectMode: (mode: Mode) => void;
  onPlaySfx: (id: string) => void;
  muted: boolean;
  volume: number;
  onMutedChange: (value: boolean) => void;
  onVolumeChange: (value: number) => void;
  onVfxSandbox: () => void;
}

const menu = [
  ['LOCAL 1V1', 'LOCAL_1V1', ''],
  ['1P VS AI', 'VS_AI', 'CPU BOT'],
  ['TRAINING MODE', 'TRAINING', ''],
  ['STORY PROLOGUE', '', 'ACT I · COMING SOON'],
  ['CUSTOMIZE', 'CUSTOMIZE', 'PREVIEW · SLOTS'],
  ['SETTINGS', 'SETTINGS', ''],
] as const;

export function MainMenuScreen({ onSelectMode, onPlaySfx, muted, volume, onMutedChange, onVolumeChange, onVfxSandbox }: Props) {
  const [panel, setPanel] = useState<'CUSTOMIZE' | 'SETTINGS' | null>(null);
  const activate = (action: string) => {
    if (!action) return;
    onPlaySfx('ui_confirm');
    if (action === 'CUSTOMIZE' || action === 'SETTINGS') setPanel(action);
    else onSelectMode(action as Mode);
  };
  return <main className="relative min-h-screen overflow-hidden bg-[#5E17EB] text-[#FFF8E7]">
    <div className="absolute inset-0 opacity-30" style={{ background: 'repeating-linear-gradient(115deg,#0D0A14 0 8px,transparent 8px 42px)' }} />
    <img src={mangaPath('gogogo')} alt="" className="pointer-events-none absolute right-8 top-4 w-48 rotate-12 opacity-70 md:w-72" />
    <img src={portraitPath('dio_select')} alt="" className="pointer-events-none absolute bottom-0 right-[-5%] h-[74vh] max-w-[55%] object-contain object-bottom drop-shadow-[-12px_0_0_#0D0A14]" />
    <img src={portraitPath('jonathan_select')} alt="" className="pointer-events-none absolute bottom-0 right-[22%] h-[65vh] max-w-[48%] -scale-x-100 object-contain object-bottom drop-shadow-[9px_0_0_#FFD600]" />
    <div className="relative z-10 mx-auto flex min-h-screen max-w-7xl flex-col justify-center p-6 md:p-12">
      <p className="w-fit -skew-x-12 border-[3px] border-[#0D0A14] bg-[#FFD600] px-4 py-1 text-sm font-black tracking-[.3em] text-[#0D0A14] shadow-[4px_4px_0px_#0D0A14]">THE BIZARRE BEGINNING</p>
      <h1 className="my-5 max-w-xl text-5xl font-black leading-[.88] uppercase [text-shadow:5px_5px_0_#0D0A14] md:text-8xl">JOJO<br /><span className="text-[#FFD600]">PHANTOM</span><br />ORIGIN</h1>
      <nav aria-label="Main menu" className="grid w-full max-w-md gap-2">
        {menu.map(([label, action, badge]) => <button key={label} type="button" disabled={!action} onMouseEnter={() => action && onPlaySfx('ui_hover')} onFocus={() => action && onPlaySfx('ui_hover')} onClick={() => activate(action)} className="flex min-h-11 items-center justify-between -skew-x-6 border-[3px] border-[#0D0A14] bg-[#FFF8E7] px-4 text-left font-black text-[#0D0A14] shadow-[4px_4px_0px_#0D0A14] transition-transform enabled:hover:translate-x-2 disabled:opacity-65"><span>{label}</span>{badge && <span className="ml-2 bg-[#E53935] px-2 py-0.5 text-[10px] text-white">{badge}</span>}</button>)}
      </nav>
    </div>
    <p className="pointer-events-none absolute bottom-3 left-3 z-20 border-2 border-[#0D0A14] bg-[#1E1B2E]/90 px-2.5 py-1 text-[11px] font-bold tracking-wide text-[#FFF8E7] shadow-[3px_3px_0px_#0D0A14]">Music: PeriTune (CC BY 4.0)</p>
    <button type="button" onClick={onVfxSandbox} className="absolute bottom-3 right-3 z-20 border-2 border-[#0D0A14] bg-[#00E5FF] px-2 py-1 text-[10px] font-black text-[#0D0A14]">DEV: VFX SANDBOX</button>
    {panel && <div className="absolute inset-0 z-30 flex items-center justify-center bg-[#0D0A14]/80 p-4" role="dialog" aria-modal="true" aria-label={panel}>
      <div className="w-full max-w-lg border-[3px] border-[#0D0A14] bg-[#FFF8E7] p-6 text-[#0D0A14] shadow-[8px_8px_0px_#FFD600]">
        <div className="mb-5 flex justify-between"><h2 className="text-3xl font-black">{panel}</h2><button onClick={() => { setPanel(null); onPlaySfx('ui_cancel'); }} className="font-black">✕ CLOSE</button></div>
        {panel === 'CUSTOMIZE' ? <div className="grid gap-3">{['Palette', 'Quote', 'Title'].map((slot, i) => <div key={slot} className="border-[3px] border-[#0D0A14] bg-[#FFD600] p-3 font-black">SLOT {i + 1} · {slot} <span className="float-right text-xs">PREVIEW</span></div>)}</div> : <div className="grid gap-4">
          <label className="flex items-center justify-between font-bold">Mute <input type="checkbox" checked={muted} onChange={e => onMutedChange(e.target.checked)} /></label>
          <label className="font-bold">Volume <input className="w-full accent-[#5E17EB]" type="range" min="0" max="100" value={volume} onChange={e => onVolumeChange(Number(e.target.value))} /><span className="tabular-nums">{volume}%</span></label>
          <div className="border-t-2 border-[#0D0A14] pt-3 text-sm"><b>P1</b> W A S D · U I O J · Space · K<br /><b>P2</b> Arrows · Num1/2/3/0 · NumEnter · NumDecimal</div>
          <div className="border-t-2 border-[#0D0A14] pt-2 text-xs font-bold text-[#5E17EB]">Music: PeriTune (CC BY 4.0)</div>
        </div>}
      </div>
    </div>}
  </main>;
}
