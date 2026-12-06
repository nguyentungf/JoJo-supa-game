import { useCallback, useEffect, useRef, useState } from 'react';
import { COMBAT_CONFIG } from './core/config/CombatConfig';
import { MatchEngine, type DummyBehaviorMode } from './core/MatchEngine';
import type { AiDifficulty } from './core/ai/BotController';
import type { MatchHudSnapshot, TrainingSnapshot } from './core/types/SnapshotTypes';
import { JONATHAN_BLUEPRINT } from './data/characters/jonathan';
import { DIO_BLUEPRINT } from './data/characters/dio';
import manifest from './data/generated/asset-manifest.json';
import { KeyboardInputAdapter } from './adapters/web/KeyboardInputAdapter';
import { WebAudioAdapter } from './adapters/web/WebAudioAdapter';
import { CanvasRenderer } from './renderer/CanvasRenderer';
import type { DebugBoxVisibility } from './renderer/DebugBoxOverlay';
import { VfxSandboxOverlay } from './renderer/vfx/VfxSandboxOverlay';
import { HudOverlay, type HudSubscription } from './ui/HudOverlay';
import { TrainingOverlay } from './ui/TrainingOverlay';
import { MainMenuScreen } from './ui/MainMenuScreen';
import { CharacterStageSelectScreen, type FighterSelection, type StageId } from './ui/CharacterStageSelectScreen';
import { PostMatchModal } from './ui/PostMatchModal';

type Screen = 'MAIN_MENU' | 'SELECT' | 'IN_GAME';
type Mode = 'LOCAL_1V1' | 'VS_AI' | 'TRAINING';
const blueprints = { jonathan: JONATHAN_BLUEPRINT, dio: DIO_BLUEPRINT };
const availableSfxKeys = Object.keys(manifest.audio.sfx);
const hudKey = (h: MatchHudSnapshot) => [h.roundNumber, h.matchPhase, h.winnerIndex, h.timerSeconds, h.isTimerFrozen, h.cutInEvent?.moveId, h.cutInEvent?.playerIndex, ...[h.p1, h.p2].flatMap(f => [f.characterId, f.displayName, f.roundsWon, f.comboCount, f.comboDamage, f.comboScalingPct, f.activePopup?.type, f.isGuardCrushed, f.isStandLocked, f.styleGaugeName, Math.floor(f.superGauge / 1000)])].join('|');

export function App() {
  const [screen, setScreen] = useState<Screen>('MAIN_MENU');
  const [mode, setMode] = useState<Mode>('LOCAL_1V1');
  const [stage, setStage] = useState<StageId>('joestar_mansion');
  const [aiDifficulty, setAiDifficulty] = useState<AiDifficulty>('NORMAL');
  const [p1, setP1] = useState<FighterSelection>({ character: 'jonathan', palette: 1, control: 'CLASSIC' });
  const [p2, setP2] = useState<FighterSelection>({ character: 'dio', palette: 1, control: 'CLASSIC' });
  const [hud, setHud] = useState<MatchHudSnapshot | null>(null);
  const [training, setTraining] = useState<TrainingSnapshot | null>(null);
  const [paused, setPaused] = useState(false);
  const [muted, setMuted] = useState(false);
  const [volume, setVolume] = useState(75);
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [dummyMode, setDummyMode] = useState<DummyBehaviorMode>('BLOCK_ALL');
  const [showDebugBoxes, setShowDebugBoxes] = useState(false);
  const [boxVisibility, setBoxVisibility] = useState<DebugBoxVisibility>({ pushbox: true, hurtbox: true, hitbox: true, throwbox: true });
  const [vfxSandboxOpen, setVfxSandboxOpen] = useState(false);
  const [topHudHeight, setTopHudHeight] = useState(184);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const engineRef = useRef<MatchEngine | null>(null);
  const inputRef = useRef<KeyboardInputAdapter | null>(null);
  const audioRef = useRef<WebAudioAdapter | null>(null);
  const rendererRef = useRef<CanvasRenderer | null>(null);
  const listenersRef = useRef(new Set<(h: MatchHudSnapshot) => void>());
  const screenRef = useRef(screen), modeRef = useRef(mode), pausedRef = useRef(paused), debugRef = useRef(showDebugBoxes), boxesRef = useRef(boxVisibility), vfxRef = useRef(vfxSandboxOpen);
  screenRef.current = screen; modeRef.current = mode; pausedRef.current = paused; debugRef.current = showDebugBoxes; boxesRef.current = boxVisibility; vfxRef.current = vfxSandboxOpen;
  const subscribeHud = useCallback<HudSubscription>(listener => { listenersRef.current.add(listener); return () => { listenersRef.current.delete(listener); }; }, []);
  const play = useCallback((id: string) => audioRef.current?.playUiCue(id), []);

  const sync = useCallback(() => {
    const engine = engineRef.current, renderer = rendererRef.current, ctx = canvasRef.current?.getContext('2d');
    if (!engine) return;
    const scene = engine.getRenderSceneState();
    if (ctx && renderer) renderer.render(ctx, scene, debugRef.current, boxesRef.current);
    audioRef.current?.syncBgmDucking(scene.bgmDuckingDb);
    if (scene.audioCues.length) audioRef.current?.playCues(scene.audioCues);
    const next = engine.getHudSnapshot();
    for (const listener of listenersRef.current) listener(next);
    setHud(prev => prev && hudKey(prev) === hudKey(next) ? prev : next);
    if (modeRef.current === 'TRAINING' && next.frameCount % 4 === 0) setTraining(engine.getTrainingSnapshot());
  }, []);

  useEffect(() => {
    const input = new KeyboardInputAdapter(), audio = new WebAudioAdapter(), renderer = new CanvasRenderer();
    input.attach(); renderer.preloadAssets(); audio.setMuted(muted); audio.setVolume(volume / 100);
    inputRef.current = input; audioRef.current = audio; rendererRef.current = renderer;
    const unlock = () => {
      void audio.preloadAll();
      if (screenRef.current === 'MAIN_MENU') audio.playBgm('bgm_menu', true);
      else if (screenRef.current === 'SELECT') audio.playBgm('bgm_char_select', true);
    };
    window.addEventListener('pointerdown', unlock, { once: true }); window.addEventListener('keydown', unlock, { once: true });
    let raf = 0, last = performance.now(), acc = 0;
    const loop = (now: number) => {
      acc += Math.min(100, now - last); last = now;
      const engine = engineRef.current;
      if (engine && screenRef.current === 'IN_GAME' && !pausedRef.current && !vfxRef.current) {
        let stepped = false;
        while (acc >= COMBAT_CONFIG.frameMs) { engine.stepFrame(input.pollPlayer1(), input.pollPlayer2()); acc -= COMBAT_CONFIG.frameMs; stepped = true; }
        if (stepped) sync();
      } else acc = 0;
      raf = requestAnimationFrame(loop);
    };
    raf = requestAnimationFrame(loop);
    return () => { cancelAnimationFrame(raf); input.detach(); audio.stopBgm(); window.removeEventListener('pointerdown', unlock); window.removeEventListener('keydown', unlock); };
  }, [sync]);

  useEffect(() => { audioRef.current?.setMuted(muted); }, [muted]);
  useEffect(() => { audioRef.current?.setVolume(volume / 100); }, [volume]);
  useEffect(() => {
    const audio = audioRef.current;
    if (!audio) return;
    if (screen === 'MAIN_MENU') audio.playBgm('bgm_menu', true);
    else if (screen === 'SELECT') audio.playBgm('bgm_char_select', true);
    else audio.playBgm(hud?.matchPhase === 'MATCH_OVER' ? 'bgm_victory' : `bgm_${stage}`, hud?.matchPhase !== 'MATCH_OVER');
  }, [screen, stage, hud?.matchPhase]);
  useEffect(() => {
    const key = (e: KeyboardEvent) => {
      if (screenRef.current !== 'IN_GAME' || vfxRef.current) return;
      if (e.code === 'Escape') { e.preventDefault(); setPaused(v => !v); play('ui_cancel'); }
      else if (e.code === 'Tab' && modeRef.current === 'TRAINING') { e.preventDefault(); setDrawerOpen(v => !v); play('ui_drawer_toggle'); }
      else if (e.code === 'F2' && modeRef.current === 'TRAINING') { e.preventDefault(); engineRef.current?.resetTrainingPositions(); play('ui_training_reset'); sync(); }
    };
    window.addEventListener('keydown', key); return () => window.removeEventListener('keydown', key);
  }, [play, sync]);

  const start = (nextMode: Mode = mode) => {
    inputRef.current?.setControlStyle(1, p1.control);
    inputRef.current?.setControlStyle(2, p2.control);
    const engine = new MatchEngine({
      mode: nextMode,
      stageId: stage,
      p1Blueprint: blueprints[p1.character],
      p2Blueprint: blueprints[p2.character],
      p1Palette: p1.palette,
      p2Palette: p2.palette,
      aiDifficulty,
      availableSfxKeys,
      enableIntro: nextMode !== 'TRAINING',
    });
    if (nextMode === 'TRAINING') engine.setDummyMode(dummyMode);
    setMode(nextMode);
    modeRef.current = nextMode;
    engineRef.current = engine; setHud(engine.getHudSnapshot()); setTraining(engine.getTrainingSnapshot()); setPaused(false); setDrawerOpen(false); setScreen('IN_GAME'); play('ui_vs_slam');
  };
  const navigate = (target: Screen, nextMode?: Mode) => { if (nextMode) setMode(nextMode); setPaused(false); setDrawerOpen(false); setScreen(target); engineRef.current = null; };
  const rematch = () => { engineRef.current?.resetMatch(); setHud(engineRef.current?.getHudSnapshot() ?? null); setPaused(false); sync(); };
  const fillSuper = () => { const engine = engineRef.current; if (!engine) return; const { p1: a, p2: b } = engine.getFighters(); a.superGauge = COMBAT_CONFIG.super.maxGauge; b.superGauge = COMBAT_CONFIG.super.maxGauge; a.styleGauge = a.blueprint.eraConfig.maxValue; play('ui_super_bar_ready'); sync(); };
  const step = () => { const engine = engineRef.current, input = inputRef.current; if (!engine || !input) return; setPaused(true); engine.stepFrame(input.pollPlayer1(), input.pollPlayer2()); sync(); };

  return <div className="min-h-screen bg-[#0D0A14] text-[#FFF8E7]">
    {screen === 'MAIN_MENU' && <MainMenuScreen onSelectMode={selected => { setMode(selected); setScreen('SELECT'); play('ui_confirm'); }} onPlaySfx={play} muted={muted} volume={volume} onMutedChange={setMuted} onVolumeChange={setVolume} onVfxSandbox={() => setVfxSandboxOpen(true)} />}
    {screen === 'SELECT' && <CharacterStageSelectScreen mode={mode} p1={p1} p2={p2} stage={stage} aiDifficulty={aiDifficulty} onAiDifficulty={setAiDifficulty} onP1={setP1} onP2={setP2} onStage={setStage} onBack={() => navigate('MAIN_MENU')} onFight={() => start()} onPlaySfx={play} />}
    {screen === 'IN_GAME' && <main className="mx-auto flex h-dvh w-full max-w-[1920px] flex-col items-center justify-center gap-2 overflow-hidden p-2 sm:p-3"><div className="flex w-full shrink-0 flex-wrap items-center justify-between gap-2"><b className="text-xl text-[#FFD600]">JOJO: PHANTOM ORIGIN</b><div className="flex flex-wrap gap-2 text-xs font-black"><button type="button" onClick={e => { e.currentTarget.blur(); setPaused(v => !v); }} className="border-2 border-[#FFD600] px-2 py-1">{paused ? 'RESUME' : 'PAUSE · ESC'}</button><button type="button" onClick={e => { e.currentTarget.blur(); step(); }} className="border-2 border-[#FFD600] px-2 py-1">+1f STEP</button><button type="button" onClick={e => { e.currentTarget.blur(); setMuted(v => !v); }} className="border-2 border-[#FFD600] px-2 py-1">{muted ? 'UNMUTE' : 'MUTE'}</button><button type="button" onClick={e => { e.currentTarget.blur(); setVfxSandboxOpen(v => !v); play('ui_mode_toggle'); }} className="border-2 border-[#00E5FF] px-2 py-1 text-[#00E5FF]">DEV: VFX SANDBOX</button></div></div>
      <div className="relative flex min-h-0 w-full flex-1 items-center justify-center pb-1.5 pr-1.5" style={{ containerType: 'size' }}>
        <div className="relative aspect-video overflow-hidden border-[3px] border-[#0D0A14] bg-black shadow-[6px_6px_0px_#5E17EB]" style={{ width: 'min(100cqw, calc(100cqh * 16 / 9))' }}><canvas ref={canvasRef} width={COMBAT_CONFIG.stage.viewportWidth} height={COMBAT_CONFIG.stage.viewportHeight} className="pixel-canvas block h-full w-full" />{hud && <HudOverlay hud={hud} subscribeHud={subscribeHud} onTopHudHeightChange={setTopHudHeight} />}{mode === 'TRAINING' && training && <TrainingOverlay training={training} topSafeOffsetPx={topHudHeight} drawerOpen={drawerOpen} onToggleDrawer={() => { setDrawerOpen(v => !v); play('ui_drawer_toggle'); }} dummyMode={dummyMode} onChangeDummyMode={next => { setDummyMode(next); engineRef.current?.setDummyMode(next); play('ui_mode_toggle'); }} showDebugBoxes={showDebugBoxes} onToggleDebugBoxes={() => setShowDebugBoxes(v => !v)} boxVisibility={boxVisibility} onToggleBoxChannel={key => setBoxVisibility(prev => ({ ...prev, [key]: !prev[key] }))} onResetTraining={() => { engineRef.current?.resetTrainingPositions(); play('ui_training_reset'); sync(); }} onFillSuper={fillSuper} />}{hud && (paused || hud.matchPhase === 'MATCH_OVER') && <PostMatchModal mode={hud.matchPhase === 'MATCH_OVER' ? 'POST_MATCH' : 'PAUSE'} hud={hud} defaultControl={p1.control} onResume={() => setPaused(false)} onRematch={rematch} onSelect={() => navigate('SELECT')} onTraining={() => start('TRAINING')} onMenu={() => navigate('MAIN_MENU')} onPlaySfx={play} />}</div>
      </div>
      <p className="shrink-0 text-center text-xs opacity-70">P1 W A S D · U I O J · Space · K &nbsp;|&nbsp; {mode === 'VS_AI' ? `P2 CPU AI (${aiDifficulty})` : 'P2 Arrows · Numpad 1/2/3/0 · Enter'}</p></main>}
    {screen === 'SELECT' && <button type="button" onClick={e => { e.currentTarget.blur(); setVfxSandboxOpen(v => !v); play('ui_mode_toggle'); }} className="fixed bottom-2 right-2 z-50 border-2 border-[#0D0A14] bg-[#00E5FF] px-2 py-1 text-[10px] font-black text-[#0D0A14]">DEV: VFX SANDBOX</button>}
    {vfxSandboxOpen && <div className="fixed inset-0 z-40 overflow-auto bg-[#0D0A14]"><VfxSandboxOverlay /><button onClick={() => setVfxSandboxOpen(false)} className="fixed right-2 top-2 z-50 border-2 border-[#0D0A14] bg-[#FFD600] px-3 py-1 font-black text-[#0D0A14]">CLOSE VFX</button></div>}
  </div>;
}

export default App;
