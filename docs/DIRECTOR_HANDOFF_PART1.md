# HỒ SƠ BÀN GIAO TRƯỞNG PHÒNG THIẾT KẾ — JOJO: PHANTOM ORIGIN (PART 1 SPRINT FINAL)

**Thời điểm xuất bàn giao:** `2026-12-05T15:53+07:00`  
**Workspace:** `d:\JoJo-supa-game`  
**Artifact GDD gốc:** `C:\Users\TUNG\.gemini\antigravity\brain\7e13ad44-fa58-4eab-a2c9-5b95b90e04be\GDD_JoJo_Combat.md`  
**Chế độ vận hành:** `[VIBE]` (Trả lời Tiếng Việt súc tích, chỉ huy trực diện, không dùng Socratic Q&A).

---

## 1. VAI TRÒ & CƠ CHẾ PHỐI HỢP VỚI SẾP (USER)

* Bạn là **Trưởng phòng Thiết kế (Head of Design / Director)** của dự án game đối kháng 2D *JOJO: PHANTOM ORIGIN* (phong cách Street Fighter × JoJo HFTF).
* **Sếp tổng (User)** đóng vai trò API trung gian truyền Prompt chỉ đạo từ bạn tới **7 Lead Agent** và chuyển báo cáo từ các Lead về lại cho bạn kiểm tra / ra lệnh tiếp:
  1. **Lead Thiết kế & Kiểm thử Cân bằng Game** (tài liệu nền: `docs/TEAM_MEMORY_HANDOFF_13D.md`)
  2. **Lead Team Dev**
  3. **Lead Thiết kế Đồ họa** (thuê contractor GPT ngoài vẽ sprite PNG)
  4. **Lead Thiết kế VFX** (code procedural Canvas 2D TypeScript — đã xong Part 1)
  5. **Lead Thiết kế / Tìm kiếm SFX** (hướng A: nguồn CC0 + Python `tools/audio_forge.py` — đã xong Part 1)
  6. **Lead Thiết kế GUI / HUD / UX / UI** (SVG + React 19 + Tailwind — đã xong Part 1)
  7. **Lead Tester (QA)**
* **Mục tiêu ưu tiên hiện tại:** Chốt **100% Part 1 hoàn chỉnh có thể chơi ngon** trước khi bước sang Phase 2 (Story / Stand / Customize / đóng gói `.exe` Tauri-Electron).

---

## 2. QUYẾT ĐỊNH THIẾT KẾ & KỸ THUẬT ĐÃ KHÓA (LOCKED — KHÔNG ĐẢO NGƯỢC)

1. **Thông số nền tảng:**
   * Logical viewport: `640×360`, stage width `1280`, `floorScreenY = 324`, fixed timestep `60 FPS`.
   * Kiến trúc: `src/core/` **100% Zero-DOM** (kiểm tra bởi `tsconfig.core.json` và `tools/validate-data.ts`) để phục vụ port desktop sau này.
   * Sprite: PNG từng frame rời (`192×192` / `256×192`), `nearest-neighbor`, neo chuẩn `bottom-center`.
2. **Phạm vi Part 1:**
   * **Nhân vật:** Jonathan Joestar (`1000 HP`, style `HAMON`) vs Dio Brando (`950 HP`, style `BLOOD`).
   * **Sàn đấu:** `joestar_mansion` và `windknights_lot` (4-layer parallax).
   * **Chế độ chơi:** `Local 1v1`, `1P vs AI` (4 độ khó `EASY`, `NORMAL`, `HARD`, `BIZARRE`), `Training Mode`.
3. **Các quyết định Sếp đã chốt (tuyệt đối tuân thủ):**
   * **VFX:** Giữ nguyên hệ thống procedural TypeScript Canvas 2D (`26/26` renderers), đã nghiệm thu **ĐẠT**. **KHÔNG sửa UI `src/renderer/vfx/VfxSandboxOverlay.tsx`** (dev-only tool, Sếp đã duyệt). Không thuê GPT vẽ VFX.
   * **Audio:** Bỏ `round_announcer_*` (UI Pop-Art đảm nhiệm), bỏ `ko_scream` (thay bằng `win_quote` của người thắng). Giữ `superFreezeFrames = 36` (`super_1`) / `60` (`super_3`) và `bgmDucking = 80 / 138` (theo `#06A`) để khớp voice `1.62s` / `2.18s`.
   * **Art Spec v1.1:** `jonathan/2H` = Anti-Air Rising Uppercut, `jonathan/super_3` = Luck & Pluck, `dio/6M` = Overhead Heel Drop, `dio/super_3` = Stone Mask Blood Feast.
   * **Kỷ luật kỹ thuật:** SSOT tại `src/core/config/CombatConfig.ts`; Anti-Band-Aid (truy vết 3 tầng Data Pipeline -> Architecture/Contract -> SSOT Config, cấm hardcode magic number rải rác). Trên Windows PowerShell 5.1, dùng `;` thay `&&`, tránh `npx tsx -e "..."`.

---

## 3. TRẠNG THÁI 7 TEAM & KIỂM CHỨNG THỰC TẾ TRÊN DISK (`2026-12-05T15:53`)

Kết quả các lệnh chạy trực tiếp lúc `15:53`:
* `npm run manifest`: **PASS** (`chars=2 fx=0 stages=2 warnings=0`).
* `npm run validate`: **PASS** (Frame Math, Contract V1.1, Zero-DOM).
* `npm run typecheck`: **FAIL** (`tests/09_balance_patch_13d.test.ts:18` lỗi TypeScript).
* `npm test`: **FAIL 1/41** (`8/9` files pass, `40/41` tests pass; `tests/06_vfx_spec_and_juice.test.ts` đã **PASS 6/6**, chỉ fail `tests/09_balance_patch_13d.test.ts:245`).

### Bảng tổng hợp theo từng Team

| Team | Trạng thái | Chi tiết thực tế đã xác minh | Việc còn lại |
| :--- | :---: | :--- | :--- |
| **SFX** | **XONG 100%** (`#13B`) | `6/6` BGM `.ogg` (`-14.0 LUFS`), `37/37` SFX `.wav` (`0 warnings` trên `audio_forge.py audit`), `11/11` Voice Jonathan, `13/13` Voice Dio (`head=0.00ms`). Pipeline: `tools/audio_forge.py`, `tools/audio_recipes.json`. | Không giao thêm trừ khi phát hiện bug. |
| **VFX** | **XONG 100%** | `26/26` procedural renderers trong `src/renderer/vfx/`, `CameraJuice`, `LEFT_CENTER` pivot cho 5 forward effect. Báo cáo: `docs/VFX_HANDOFF_REPORT_05B_REV.md`. | Đã nghiệm thu ĐẠT. Không sửa `VfxSandboxOverlay.tsx`. |
| **UI / HUD** | **XONG 100%** (`#08B-UI`) | `22` icon SVG + `4` manga SVG (`assets/ui/`), `6` portrait (`assets/ui/portraits/`), 5 màn hình React (`src/ui/*`, `src/App.tsx`), tích hợp chọn Palette 1/2/3 & Classic/Simple. | Chỉ re-test tích hợp cuối cùng ở bước QA. |
| **Đồ họa** | **ĐANG LÀM (`~68%`)** | Đã bổ sung nhiều state mới: từ `13/41` & `11/42` tăng lên **`29/41` Jonathan** và **`28/42` Dio** (xác minh bởi `npm run validate`). | Cần nộp nốt **12 state Jonathan** & **14 state Dio** (liệt kê bên dưới), đủ `41/41` & `42/42` (`192×192`/`256×192`, `bottomGap = 0`). |
| **Dev + Cân bằng** | **ĐANG VÁ `#14-DEV`** | Team Dev đã code patch `#14-DEV` dựa trên spec `#13D` (trong `docs/TEAM_MEMORY_HANDOFF_13D.md`) và tạo `tests/09_balance_patch_13d.test.ts`. Tuy nhiên vẫn còn **2 lỗi** (xem Mục 4). | Phải sửa dứt điểm lỗi typecheck ở `tests/09` và điều chỉnh để 80-match AI symmetric win rate đạt chuẩn `[45%, 55%]` (`47%–53%`). |
| **Tester (QA)** | **CHỜ NGHIỆM THU CUỐI** | Đã chốt Sprint 3 (`#12-QA-FINAL`). | Chờ Dev + Đồ họa xong 100% để chạy lệnh **`#15-QA-PART1-100`** (bao gồm playtest thực tế + full suite). |

---

## 4. CHI TIẾT CÁC ĐẦU VIỆC ĐANG DỞ (CẦN XỬ LÝ NGAY)

### A. Lỗi #1 & #2 phía Team Dev / Cân bằng (`#14-DEV`)
Kết quả chạy thực tế lúc `15:53` cho thấy Team Dev đã triển khai patch `#14-DEV` nhưng còn 2 điểm fail:

1. **Lỗi TypeScript (`npm run typecheck`):**
   ```text
   tests/09_balance_patch_13d.test.ts(18,3): error TS2322: ...
   Type '...' is missing the following properties from type 'BufferedInputFrame': justReleased, throwMacroPressed
   ```
   -> Cần bổ sung đủ field `justReleased` và `throwMacroPressed` cho helper tạo `BufferedInputFrame` trong `tests/09_balance_patch_13d.test.ts`.

2. **Lỗi Cân bằng AI 80 trận (`tests/09_balance_patch_13d.test.ts:245`):**
   ```text
   [80-Match AI Sim] Jonathan 24W - Dio 56W (30.0% Jonathan)
   AssertionError: expected 0.3 to be greater than or equal to 0.45
   ```
   * Trong 4 test unit đầu của `tests/09_balance_patch_13d.test.ts` (Super On Hit `+19f..+23f`, Dio `special_1` trúng ngồi + `2H` Anti-Air `y=-170`, P1/P2 tuning, `623` không cướp `236`) đều đã **PASS**.
   * Riêng **tỷ lệ thắng đối xứng 80 trận AI** mới kéo Jonathan từ `17.5%–25.0%` lên `30.0%` (`24W - 56W`), **chưa đạt ngưỡng `>= 45%` (`45%–55%`, mục tiêu `47%–53%`)**.
   * **Việc của Trưởng phòng mới:** Yêu cầu **Lead Team Dev + Lead Cân bằng** điều tra gốc rễ (combat log 80 trận xem Jonathan vẫn thua Dio vì `BotController` hay vì frame/damage/speed/Hamon/Dio `5S` Parry hoặc hitboxes mới), chỉnh từ gốc (SSOT `CombatConfig.ts` / `jonathan.ts` / `dio.ts` / `BotController.ts`, tuyệt đối không sửa test nới lỏng điều kiện thắng), rồi kiểm tra lại để `typecheck`, `validate`, `test` (`41/41`), `build` đều PASS 100%.

### B. Các State Sprite còn thiếu từ Team Đồ họa (`#13A`)
Output chuẩn từ `npm run validate` (`tools/validate-data.ts`) lúc `15:53`:
* **Jonathan (`29/41` — thiếu `12` state):**
  `throw_start`, `throw_whiff`, `throw_hit`, `throw_tech`, `intro`, `victory`, `special_1`, `special_2`, `special_3`, `super_1`, `super_3`, `6H`
* **Dio (`28/42` — thiếu `14` state):**
  `throw_start`, `throw_whiff`, `throw_hit`, `throw_tech`, `intro`, `victory`, `S_action`, `special_1`, `special_2`, `special_3`, `super_1`, `super_3`, `6M`, `2S_action`

*(Khi Team Đồ họa giao đủ PNG, phải chạy `npm run manifest; npm run validate` và script Python kiểm tra kích thước khung `192×192` / `256×192`, kênh alpha, và `bottomGap = 0` đúng chuẩn neo `bottom-center`.)*

---

## 5. BẢN ĐỒ TÀI LIỆU & FILE TRỌNG YẾU TRONG WORKSPACE

* **Tài liệu chuyển giao & Audit Cân bằng #13D:** [TEAM_MEMORY_HANDOFF_13D.md](file:///d:/JoJo-supa-game/docs/TEAM_MEMORY_HANDOFF_13D.md)
* **Báo cáo VFX:** [VFX_HANDOFF_REPORT_05B_REV.md](file:///d:/JoJo-supa-game/docs/VFX_HANDOFF_REPORT_05B_REV.md)
* **SSOT & Core Combat:**
  * [CombatConfig.ts](file:///d:/JoJo-supa-game/src/core/config/CombatConfig.ts)
  * [MatchEngine.ts](file:///d:/JoJo-supa-game/src/core/MatchEngine.ts)
  * [FighterStateMachine.ts](file:///d:/JoJo-supa-game/src/core/fighter/FighterStateMachine.ts)
  * [MotionParser.ts](file:///d:/JoJo-supa-game/src/core/input/MotionParser.ts)
  * [DamageCalculator.ts](file:///d:/JoJo-supa-game/src/core/combat/DamageCalculator.ts)
  * [CollisionResolver.ts](file:///d:/JoJo-supa-game/src/core/combat/CollisionResolver.ts)
  * [BotController.ts](file:///d:/JoJo-supa-game/src/core/ai/BotController.ts)
* **Data & Tooling:**
  * [jonathan.ts](file:///d:/JoJo-supa-game/src/data/characters/jonathan.ts) & [dio.ts](file:///d:/JoJo-supa-game/src/data/characters/dio.ts)
  * [validate-data.ts](file:///d:/JoJo-supa-game/tools/validate-data.ts) & [generate-manifest.ts](file:///d:/JoJo-supa-game/tools/generate-manifest.ts)
  * [audio_forge.py](file:///d:/JoJo-supa-game/tools/audio_forge.py) & [audio_recipes.json](file:///d:/JoJo-supa-game/tools/audio_recipes.json)
* **Tests:**
  * [09_balance_patch_13d.test.ts](file:///d:/JoJo-supa-game/tests/09_balance_patch_13d.test.ts) (file đang fail duy nhất 1 case AI sim + lỗi typecheck dòng 18)

---

## 6. KẾ HOẠCH HÀNH ĐỘNG NGAY CHO TRƯỞNG PHÒNG MỚI (NEXT STEPS)

1. **Kiểm tra patch `#14-DEV` hiện tại trên disk:** Đọc `src/data/characters/jonathan.ts`, `src/data/characters/dio.ts`, `src/core/config/CombatConfig.ts`, `src/core/ai/BotController.ts`, `tests/09_balance_patch_13d.test.ts` (hoặc nhận báo cáo từ Lead Dev / Lead Cân bằng nếu Sếp gửi) để tìm nguyên nhân Jonathan chỉ đạt `30.0%` win rate trong 80 trận AI sim.
2. **Viết Prompt chỉ đạo tiếp cho Team Dev + Cân bằng** sửa lỗi typecheck ở `tests/09_balance_patch_13d.test.ts` và cân bằng matchup Jonathan vs Dio về `[47%–53%]`, đảm bảo `npm run typecheck; npm run validate; npm test; npm run build` PASS 100%.
3. **Nghiệm thu Batch sprite cuối của Team Đồ họa** (`12` state Jonathan + `14` state Dio còn lại) bằng script đo pixel + `npm run manifest; npm run validate` cho tới khi đạt `41/41` và `42/42`.
4. **Phát Lệnh `#15-QA-PART1-100` cho Lead Tester** nghiệm thu toàn bộ Part 1 (chế độ chơi, âm thanh, VFX, HUD, AI, collision, build) trước khi sang **Phase 2** (Story / Stand / Customize / Tauri `.exe`).
