JOJO: PHANTOM ORIGIN — RAW CC0 AUDIO DROP-IN GUIDE
====================================================
1. Tai SFX CC0 (Freesound.org / Sonniss GDC / Kenney.nl) hoac BGM (DOVA-SYNDROME / PeriTune).
2. Dat file tho vao dung thu muc va ten goi y duoi day (ho tro .wav, .mp3, .ogg, .flac):

  - sounds/_raw_sources/whoosh/light*.*              -> sounds/sfx/combat/whoosh_light.wav
  - sounds/_raw_sources/whoosh/medium*.*             -> sounds/sfx/combat/whoosh_medium.wav
  - sounds/_raw_sources/whoosh/heavy*.*              -> sounds/sfx/combat/whoosh_heavy.wav
  - sounds/_raw_sources/hits/light*.*                -> sounds/sfx/combat/hit_light.wav
  - sounds/_raw_sources/hits/medium*.*               -> sounds/sfx/combat/hit_medium.wav
  - sounds/_raw_sources/hits/heavy*.*                -> sounds/sfx/combat/hit_heavy.wav
  - sounds/_raw_sources/hits/counter*.*              -> sounds/sfx/combat/hit_counter.wav
  - sounds/_raw_sources/block/guard*.*               -> sounds/sfx/combat/block_guard.wav
  - sounds/_raw_sources/glass/guard_crush*.*         -> sounds/sfx/combat/guard_crush.wav
  - sounds/_raw_sources/energy/stand_summon*.*       -> sounds/sfx/combat/stand_summon.wav
  - sounds/_raw_sources/glass/stand_crash*.*         -> sounds/sfx/combat/stand_crash.wav
  - sounds/_raw_sources/hits/grab*.*                 -> sounds/sfx/combat/throw_grab.wav
  - sounds/_raw_sources/block/tech*.*                -> sounds/sfx/combat/throw_tech.wav
  - sounds/_raw_sources/whoosh/dash*.*               -> sounds/sfx/combat/dash_step.wav
  - sounds/_raw_sources/hits/slam*.*                 -> sounds/sfx/combat/body_slam.wav
  - sounds/_raw_sources/fire/hamon_breathe*.*        -> sounds/sfx/combat/hamon_breathe.wav
  - sounds/_raw_sources/energy/hamon_zap*.*          -> sounds/sfx/combat/hamon_zap.wav
  - sounds/_raw_sources/hits/crack*.*                -> sounds/sfx/combat/zoom_punch_crack.wav
  - sounds/_raw_sources/fire/flame_roar*.*           -> sounds/sfx/combat/flame_roar.wav
  - sounds/_raw_sources/ice/freeze_snap*.*           -> sounds/sfx/combat/freeze_snap.wav
  - sounds/_raw_sources/ice/ice_shatter*.*           -> sounds/sfx/combat/ice_shatter.wav
  - sounds/_raw_sources/energy/beam_pierce*.*        -> sounds/sfx/combat/beam_pierce.wav
  - sounds/_raw_sources/blood/blood_drain*.*         -> sounds/sfx/combat/blood_drain.wav
  - sounds/_raw_sources/knives/knife_throw*.*        -> sounds/sfx/combat/knife_throw.wav
  - sounds/_raw_sources/system/super_freeze_boom*.*  -> sounds/sfx/system/super_freeze_boom.wav
  - sounds/_raw_sources/system/ko_echo*.*            -> sounds/sfx/system/ko_echo.wav
  - sounds/_raw_sources/ui/ui_hover*.*               -> sounds/sfx/system/ui_hover.wav
  - sounds/_raw_sources/ui/ui_confirm*.*             -> sounds/sfx/system/ui_confirm.wav
  - sounds/_raw_sources/ui/ui_cancel*.*              -> sounds/sfx/system/ui_cancel.wav
  - sounds/_raw_sources/ui/ui_char_lock*.*           -> sounds/sfx/system/ui_char_lock.wav
  - sounds/_raw_sources/ui/ui_mode_toggle*.*         -> sounds/sfx/system/ui_mode_toggle.wav
  - sounds/_raw_sources/ui/ui_vs_slam*.*             -> sounds/sfx/system/ui_vs_slam.wav
  - sounds/_raw_sources/ui/ui_super_bar_ready*.*     -> sounds/sfx/system/ui_super_bar_ready.wav
  - sounds/_raw_sources/ui/ui_stand_unlock*.*        -> sounds/sfx/system/ui_stand_unlock.wav
  - sounds/_raw_sources/ui/ui_training_reset*.*      -> sounds/sfx/system/ui_training_reset.wav
  - sounds/_raw_sources/ui/ui_drawer_toggle*.*       -> sounds/sfx/system/ui_drawer_toggle.wav
  - sounds/_raw_sources/system/retired_sting*.*      -> sounds/sfx/system/retired_sting.wav

  - sounds/_raw_sources/bgm/bgm_menu*.*              -> sounds/background/bgm_menu.ogg (-14 LUFS OGG)
  - sounds/_raw_sources/bgm/bgm_char_select*.*       -> sounds/background/bgm_char_select.ogg (-14 LUFS OGG)
  - sounds/_raw_sources/bgm/bgm_joestar_mansion*.*   -> sounds/background/bgm_joestar_mansion.ogg (-14 LUFS OGG)
  - sounds/_raw_sources/bgm/bgm_windknights_lot*.*   -> sounds/background/bgm_windknights_lot.ogg (-14 LUFS OGG)
  - sounds/_raw_sources/bgm/bgm_boss_dio*.*          -> sounds/background/bgm_boss_dio.ogg (-14 LUFS OGG)
  - sounds/_raw_sources/bgm/bgm_victory*.*           -> sounds/background/bgm_victory.ogg (-14 LUFS OGG)

3. Chay lenh: python tools/audio_forge.py forge
   Tool se tu cat khoang lang dau ve 0.0ms, tron lop Sub/Hamon/Ice/Room va xuat file chuan!