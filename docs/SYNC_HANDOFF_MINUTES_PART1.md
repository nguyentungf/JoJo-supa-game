# BIÊN BẢN ĐỒNG BỘ HIỆN TRẠNG & GIAO VIỆC TOÀN DỰ ÁN — JOJO: PHANTOM ORIGIN (PART 1)

**Thời điểm cập nhật:** `2026-12-06T09:07+07:00`  
**Người lập:** Trưởng phòng Thiết kế (Head of Design / Director — chế độ `[VIBE]`)  
**Phạm vi:** Đồng bộ trạng thái thực tế trên disk (`d:\JoJo-supa-game`) sau khi chuyển sang cache/phiên làm việc mới cho cả **7 Lead Team** và **Sếp tổng**.

---

## 1. KẾT QUẢ KIỂM CHỨNG THỰC TẾ TRÊN DISK (`2026-12-06 09:07`)

| Lệnh kiểm tra | Trạng thái | Chi tiết xác minh trực tiếp |
| :--- | :---: | :--- |
| `npm run manifest` | **PASS** | `chars=2 fx=0 stages=2 warnings=0` → `src/data/generated/asset-manifest.json` |
| `npm run validate` | **PASS** | Frame Math, Contract V1.1, Zero-DOM đều đạt. **Art Readiness thực tế:** `15/41` states Jonathan, `17/42` states Dio. |
| `npm run typecheck` | **PASS** | `tsc -p tsconfig.json --noEmit && tsc -p tsconfig.core.json --noEmit` — `0` lỗi (`tests/09_balance_patch_13d.test.ts:18` đã sửa). |
| `npm test` (`vitest run`) | **PASS (41/41)** | **9/9 file PASS (`41/41` tests)**. `tests/09_balance_patch_13d.test.ts` PASS với **`Jonathan 38W - Dio 42W (47.5%)`** trên `BIZARRE` (và `52.5%` trên `HARD`). |
| `npm run build` | **PASS** | `vite build` transform 70 modules, build production hoàn tất trong `1.59s`. |

> **Cảnh báo đồng bộ quan trọng sau chuyển cache:**
> 1. **Số liệu Art đã thay đổi so với bản nháp ngày 12/05:** Trên disk hiện tại (`ART_TEAM_HANDOFF.md`, `12/06 08:44`) và theo `npm run validate`, Jonathan đang có **`15/41` states** (thiếu `26`) và Dio có **`17/42` states** (thiếu `25`), không phải `29/41` & `28/42`. Có `11` strip JPG raw của Jonathan đang lưu dự phòng tại `_art_backup/batch2_raw/`.
> 2. **Tài liệu VFX đã được sửa ở code:** Cảnh báo cũ trong `docs/VFX_TEAM_MEMORY_HANDOFF.md` về việc `CameraJuice.ts` hardcode `12f/18f` **đã được xử lý trên disk** (`SUPER_FREEZE_TIMELINE` trong `src/renderer/vfx/CameraJuice.ts` đã tham chiếu `COMBAT_CONFIG.super.lv1FreezeFrames` = `36` và `lv3FreezeFrames` = `60`).
> 3. **Dev & Cân bằng `#14-DEV` đã vá dứt điểm lúc `09:07`:** Đã sửa triệt để lỗi `TS2322` và các nguyên nhân gốc rễ trong `BotController.ts`, `CombatConfig.ts`, `DamageCalculator.ts`, `jonathan.ts`, `dio.ts`. Toàn bộ `9/9` file test (`41/41` tests), `typecheck`, `validate`, `build` đều **PASS 100%**.

---

## 2. BÁO CÁO NHỮNG GÌ ĐÃ LÀM THEO TỪNG TEAM (ĐẾN `2026-12-06`)

### 1) Team SFX — **HOÀN TẤT 100% (`#13B`)**
* **Đã xong:** Toàn bộ `127` file trong `sounds/` (`6/6` BGM `.ogg` `-14.0 LUFS`, `37/37` SFX `.wav` `0 warnings`, `11/11` Voice Jonathan, `13/13` Voice Dio), pipeline `tools/audio_forge.py` & `tools/audio_recipes.json`.
* **Quyết định khóa:** Bỏ `round_announcer_*` (UI đảm nhiệm) và bỏ `ko_scream` (thay bằng `win_quote`), giữ `superFreezeFrames = 36 / 60` và `bgmDucking = 80 / 138` để khớp voice.

### 2) Team VFX — **HOÀN TẤT 100% (`#05B-REV`)**
* **Đã xong:** `26/26` procedural Canvas 2D renderers (`src/renderer/vfx/`), `PixelPrimitives.ts` (integer `fillRect`, zero-AA, zero-blur), `LEFT_CENTER` pivot cho 5 chiêu phóng ngang, `VfxManager.ts` (Offscreen Frame Cache), `CameraJuice.ts` (đã sync SSOT `36f/60f`), `VfxSandboxOverlay.tsx`, tích hợp `CanvasRenderer.ts`.
* **Kiểm thử:** `tests/06_vfx_spec_and_juice.test.ts` **PASS `6/6`**.
* **Quyết định khóa:** Không sửa `VfxSandboxOverlay.tsx`, không thuê ngoài vẽ VFX PNG (`assets/effect/` giữ `fx=0`).

### 3) Team UI / HUD / UX — **HOÀN TẤT 100% (`#08B-UI`)**
* **Đã xong:** `32` file trong `assets/ui/` (gồm `6` portraits trong `assets/ui/portraits/`, `22` icon SVG, `4` manga SVG), 5 màn hình React (`src/ui/*`, `src/App.tsx`), tích hợp chọn Palette `1/2/3` và Input `Classic/Simple`.

### 4) Team Dev & Team Cân bằng — **HOÀN TẤT 100% (`#14-DEV` CLOSED)**
* **Đã xong:**
  * Kiến trúc `src/core/` **100% Zero-DOM**, SSOT `src/core/config/CombatConfig.ts`, toàn bộ `9/9` file test (`41/41` tests), `typecheck`, `validate`, `build` đều **PASS 100%**.
  * Vá dứt điểm các nguyên nhân gốc rễ sau `#13D`:
    1. Bổ sung `justReleased` và `throwMacroPressed` cho `makeBufferedHistory` tại `tests/09_balance_patch_13d.test.ts`.
    2. Sửa `BotController.ts`: dọn `holdMoveDir` khi hết `holdFrames` & giữ block liên tục tránh flicker `4->5->4` backdash, thay ngưỡng range cứng bằng `getMoveReach` đọc hitbox thực tế, chặn lỗi Dio `2S` Shadow Step (`PROJECTILE`-only) lao đầu vào đòn đánh vật lý *Zoom Punch* của Jonathan, thêm close-range block-punish, rút `holdFrames` tiếp cận từ `12f` xuống `6f`.
    3. Cân bằng SSOT & Blueprint (`CombatConfig.ts`, `DamageCalculator.ts`, `jonathan.ts`, `dio.ts`): mở rộng Hamon `+10%` cho đòn Medium (`5M/2M/jM`) khi `styleGauge >= 35`, chỉnh hitbox `jonathan/5M` (`w: 64`) & `special_1` (`w: 128`, `recovery: 25`, `chip: 0.08`), `dio/5M` (`startup: 8`, `w: 56`, `dmg: 67`) & `special_1` (`startup: 12`, `recovery: 25`, `w: 144`, `chip: 0.16`). Kết quả 80 trận đối xứng đạt **`47.5%` (`38W-42W`, `BIZARRE`)** và **`52.5%` (`42W-38W`, `HARD`)**.
* **Còn lại:** Không còn blocker; sẵn sàng hỗ trợ QA nếu phát hiện bug lúc playtest.

### 5) Team Đồ họa — **ĐANG THỰC HIỆN (`~39%` Char Sprites, `100%` Stage & Portraits)**
* **Đã xong:**
  * Stage Parallax `100%` (`8` PNG tại `assets/env/joestar_mansion` & `assets/env/windknights_lot`).
  * UI Portraits `100%` (`6` PNG tại `assets/ui/portraits/`).
  * Reference Sheets khóa chuẩn: `assets/character/jonathan_ref.png`, `assets/character/dio_ref.png` + tool cắt `tools/process_sprites.py`.
  * **Jonathan (`15/41` states, `62` PNG):** `idle`, `walk_f`, `walk_b`, `crouch`, `pre_jump`, `block_high`, `block_low`, `hitstun`, `wakeup`, `ko`, `5L`, `5M`, `5H`, `2H`, `S_action`.
  * **Dio (`17/42` states, `73` PNG):** `idle`, `walk_f`, `walk_b`, `crouch`, `pre_jump`, `jump_f`, `block_high`, `hitstun`, `hitstun_air`, `knockdown`, `wakeup`, `ko`, `victory`, `5L`, `5M`, `5H`, `2H`.
* **Chưa xong (Blocker):** Còn thiếu **`26` states Jonathan** và **`25` states Dio** (chi tiết ở Mục 3).

### 6) Team QA / Tester — **ĐÃ CHỐT SPRINT 3 (`#12-QA-FINAL`), CHỜ TỔNG NGHIỆM THU PART 1**

---

## 3. BIÊN BẢN GIAO VIỆC ĐỒNG BỘ CHO TỪNG LEAD (ACTION PLAN)

> **Quy tắc chung bắt buộc:** Giữ nguyên khóa SSOT tại `src/core/config/CombatConfig.ts`, `src/core/` Zero-DOM, Anti-Band-Aid (truy vết 3 tầng, cấm hardcode magic number hay nới lỏng test), PowerShell 5.1 dùng `;` thay `&&` và tránh `npx tsx -e "..."`.

### A. Team **Dev + Cân bằng** — **ĐÃ NGHIỆM THU ĐẠT (`#14-DEV` DONE)**
* Đã xử lý triệt để toàn bộ backlog TypeScript + cân bằng 80-match AI (`47.5% BIZARRE` / `52.5% HARD`) và PASS 100% `manifest`, `validate`, `typecheck`, `test` (`41/41`), `build`. Chỉ đứng chờ hỗ trợ hotfix (nếu có) từ QA.

### B. Giao việc cho **Lead Đồ họa** (SONG SONG — CHỐT `41/41` & `42/42`)
1. **Bước 1 (Tái kiểm & cắt backup Jonathan có sẵn):**
   * Kiểm tra `8` strip chưa dùng trong `_art_backup/batch2_raw/` (`dash_f`, `dash_b`, `jump_n`, `jump_f`, `jump_b`, `hitstun_low`, `hitstun_air`, `jL`). Strip nào đạt chuẩn (đúng số frame, không lệch gót/cụt chi) thì cắt qua `python tools/process_sprites.py --char jonathan --state <state_id> --inputs _art_backup/batch2_raw/jonathan_<state_id>.jpg --counts <N> --width 192`.
2. **Bước 2 (Hoàn thiện toàn bộ states thiếu theo `npm run validate`):**
   * **Jonathan (`26` states thiếu):**
     * Batch 2A (`9`): `jump_n`, `jump_f`, `jump_b`, `dash_f`, `dash_b`, `hitstun_low`, `hitstun_air`, `knockdown`, `guard_crush`
     * Normals/Air (`5`): `2L`, `2M`, `jL`, `jM`, `jH`
     * Unique/Special/Super/Throw/System (`12`): `6H`, `special_1` (`256×192`), `special_2`, `special_3`, `super_1` (`256×192`), `super_3` (`256×192` — *Luck & Pluck*), `throw_start`, `throw_whiff`, `throw_hit`, `throw_tech`, `intro`, `victory`
   * **Dio (`25` states thiếu):**
     * Batch 2A (`7`): `jump_n`, `jump_b`, `dash_f`, `dash_b`, `block_low`, `hitstun_low`, `guard_crush`
     * Normals/Air (`5`): `2L`, `2M`, `jL`, `jM`, `jH`
     * Unique/Special/Super/Throw/System (`13`): `6M` (*Overhead Heel Drop*), `S_action`, `2S_action`, `special_1`, `special_2` (`256×192`), `special_3`, `super_1` (`256×192`), `super_3` (`256×192` — *Stone Mask Blood Feast*, không vẽ tia/máu vào PNG), `throw_start`, `throw_whiff`, `throw_hit`, `throw_tech`, `intro`
3. **Điều kiện nghiệm thu:** Đúng quay mặt PHẢI, `192×192` neo `(96,192)` / `256×192` neo `(128,192)`, `bottomGap = 0`, giữ đúng Palette LUT trong `ART_TEAM_HANDOFF.md`, `npm run manifest; npm run validate` báo đủ `41/41` & `42/42` với `0 warnings`.

### C. Giao việc cho **Team VFX, SFX, UI/HUD** (GIỮ NGUYÊN — CHỈ HỖ TRỢ KHI QA CẦN)
* **VFX:** Giữ nguyên hiện trạng (`PASS 6/6`). Khi Team Đồ họa xong Batch cuối, phối hợp rà soát nhanh trong `VFX Sandbox` kích thước `hamon_charge_aura`, `ice_prison`, `shadow_afterimage` với sprite `192×192` thực tế.
* **SFX & UI/HUD:** Không phát sinh task mới; sẵn sàng hotfix nếu QA phát hiện lỗi tích hợp.

### D. Giao việc cho **Lead QA / Tester** (CHỜ KÍCH HOẠT `#15-QA-PART1-100`)
* Sau khi **A** (Dev + Cân bằng) và **B** (Đồ họa) đạt điều kiện nghiệm thu 100%, thực thi **`#15-QA-PART1-100`**:
  1. Full automated suite (`manifest`, `validate`, `typecheck`, `test`, `build`).
  2. Playtest thực tế cả 3 mode (`Local 1v1`, `1P vs AI` 4 độ khó, `Training Mode` + Frame Data/Hitbox overlay).
  3. Kiểm tra tích hợp chéo: Palette `1/2/3`, Input `Classic/Simple`, Audio ducking `36f/60f`, VFX `LEFT_CENTER`/Hit-stop, Throw/Tech/Guard Crush/Super Oki, rồi ký duyệt chốt **100% Part 1** trước khi mở Phase 2 (Story / Stand / Customize / Tauri `.exe`).
