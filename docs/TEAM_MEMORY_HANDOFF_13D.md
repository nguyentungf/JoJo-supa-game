# TÀI LIỆU CHUYỂN GIAO TRÍ NHỚ TEAM (TEAM MEMORY HANDOFF — #13D)

**Dự án:** JOJO: PHANTOM ORIGIN (`d:\JoJo-supa-game`)  
**Ngày xuất:** 2026-12-05  
**Mục đích:** Chuyển giao toàn bộ bối cảnh, quy chuẩn thiết kế, kết quả kiểm thử cân bằng **Lệnh Khẩn #13D** và danh sách Patch Spec chờ duyệt sang Team / Phiên làm việc mới.

---

## 1. BỐI CẢNH TỔ CHỨC & GIAO THỨC LÀM VIỆC

* **Cơ cấu phối hợp:**
  * **Sếp tổng (User):** Đóng vai trò API trung gian truyền lệnh và phản hồi giữa Trưởng phòng Thiết kế và Team thực thi.
  * **Trưởng phòng Thiết kế:** Người ra chỉ thị nhiệm vụ, duyệt spec và thông số cuối trước khi đóng băng.
  * **AI (Team nhận bàn giao):** **Lead Thiết kế & Kiểm thử Cân bằng Game** (chế độ `[VIBE]` đã được kích hoạt từ đầu).
* **Nguyên tắc kỹ thuật bắt buộc:**
  * **SSOT (`CombatConfig.ts`):** 100% hằng số gameplay, timing, scaling, resource quy tụ tại `src/core/config/CombatConfig.ts`; tuyệt đối không hardcode magic number rải rác trong logic.
  * **Chống vá cục bộ (Anti-Band-Aid):** Truy vết lỗi tận gốc 3 tầng (Data Pipeline -> Architecture/Contract -> SSOT Config), quét toàn bộ Blast Radius khi sửa.
  * **Chưa tự ý sửa code khi chưa có lệnh duyệt:** Toàn bộ mã nguồn trong `d:\JoJo-supa-game` hiện **CHƯA BỊ CHỈNH SỬA** sau Lệnh Khẩn #13D để chờ Trưởng phòng phê duyệt Patch Spec.
* **Môi trường & Lệnh chạy (Windows PowerShell):**
  * `npm test` (`vitest run`), `npm run typecheck`, `npm run build`, `npm run validate`, `npm run manifest`.
  * **Lưu ý PowerShell:** Tránh dùng `npx tsx -e "..."` (dễ treo trên môi trường này); luôn chạy script qua file `npx tsx <duong_dan_file.ts>`.

---

## 2. KIẾN TRÚC CODEBASE HIỆN HÀNH (`d:\JoJo-supa-game`)

| Module / File | Vai trò cốt lõi |
| :--- | :--- |
| `src/core/config/CombatConfig.ts` | SSOT: `60` FPS, stage `640x360`, `super.lv1FreezeFrames: 36`, `lv3FreezeFrames: 60`, scaling table `[1.0..0.2]`, `hamonMax: 100`, `hamonChargePerUse: 35`, `hamonSpecialDamageBoost: 0.15`, `freezeParryFrames: 55`. |
| `src/data/characters/jonathan.ts` | Blueprint **Jonathan Joestar** (`maxHp: 1000`, `STAND_HURT/CROUCH_HURT/AIR_HURT`, moves `5L..super_3`). |
| `src/data/characters/dio.ts` | Blueprint **Dio Brando** (`maxHp: 950`, `STAND_HURT/CROUCH_HURT/AIR_HURT`, moves `5L..super_3`, gồm `S_action`, `2S_action`). |
| `src/data/moveFactory.ts` | `buildMove`: tính tổng frame `(startup - 1 + active + recovery)`, timeline, hitstop, chip, superGain. |
| `src/core/MatchEngine.ts` | Vòng lặp 60 FPS, Training auto-heal, `DummyBehaviorMode`, `SuperFreeze`, `resolveThrows`, `resolveStrikes`. |
| `src/core/fighter/FighterStateMachine.ts` | `detectRequestedMove` (ưu tiên `super_3 -> super_1 -> special_3(623) -> special_1(236) -> special_2(214)`), cancel, di chuyển/nhảy/dash. |
| `src/core/input/MotionParser.ts` | `MOTION_SEQUENCES` (`236`, `214`, `623` = `[6,2,3]/[6,2,6]`, `236236`, `214214`, `66`, `44`), buffer `16f` (`+10f` cho double-qcf). |
| `src/core/combat/CollisionResolver.ts` | `toWorldBox`, active window `[startup .. startup + active - 1]`, pushbox & giới hạn màn hình. |
| `src/core/combat/DamageCalculator.ts` | Guard (`MID/LOW/OVERHEAD`, `2H/623` unblockable trên không), Dio `5S` Parry, Invulnerability, Chip, Guard Crush, Scaling/Heal/Blood Gain. |
| `src/core/fighter/CancelEvaluator.ts` | `isCancelWindowOpen` (chỉ cancel khi hit/block, cấm whiff cancel), chain/special/super/jump cancel. |
| `src/core/fighter/ScalingTracker.ts` | Combo scaling, light/throw penalty `-0.1`, super floor (`0.35`/`0.45`), hitstun decay & juggle flip-out. |
| `src/core/fighter/DualEraController.ts` | Logic nút `S`: `PRE_STAND` (Hamon charge/consume) & `STAND_TOGGLE` (Stand gauge/crash). |
| `src/core/ai/BotController.ts` | Profile AI `EASY/NORMAL/HARD/BIZARRE`, `decideInput`, `queueMotion236`, `queueSuper236236`, `queueForwardDash`. |
| `src/renderer/CanvasRenderer.ts` | Render sprite `192x192` neo `bottom-center` tại `(-img.width/2, -img.height)` (`-96, -192`), `CameraJuice`, `DebugBoxOverlay`. |

---

## 3. LỊCH SỬ NHIỆM VỤ ĐÃ HOÀN THÀNH

### A. NHIỆM VỤ #01 — Combat Bible & Character Frame Spec (v1.0) [ĐÃ XONG]
Đã hoàn thiện tài liệu quy chuẩn hệ thống chiến đấu 60 FPS gửi các phòng ban:
* **Layout 4 nút:** `L`, `M`, `H`, `S` + `L+M` (Throw/Tech); luật Cancel `L -> M -> H -> Special -> Super`; High/Low Block, Chip Damage, Hit-stop, Combo Damage Scaling.
* **Dual-Era nút `S`:** `PRE_STAND` (Part 1 Style Action: Hamon / Vampire) và `STAND_TOGGLE` (Part 3+ Stand ON/OFF, Stand Gauge, Stand Crash).
* **Super Gauge:** 3 vạch tối đa, tiêu hao Lv1 vs Lv3.
* **Move List & Frame Budget** chuẩn hóa cho Jonathan & Dio + **Cross-Team Handshake** (UI/HUD, Art/VFX/SFX, 5 kịch bản QA).

### B. LỆNH KHẨN #13D — Kiểm thử Cân bằng Thực chiến Part 1 [ĐÃ AUDIT XONG — CHỜ DUYỆT PATCH]
Trước kiểm thử, `npm test` ghi nhận `8/8` file test (`34/34` test cases) PASS (`tests/01_cancel_rules.test.ts` .. `tests/08_ai_bot.test.ts`).

#### 1. Kết quả Mô phỏng AI đối xứng 80 trận BO3 (188 hiệp)
*Script chạy lại:* `C:\Users\TUNG\.gemini\antigravity\brain\ea9428eb-3b94-4e7f-8628-1799911359bc\scratch\balance_sim.ts`

| Mức AI | Tổng trận / Hiệp | Thời lượng TB / Hiệp | Jonathan (`1000 HP`) | Dio (`950 HP`) | Chênh lệch Dmg/Hiệp |
| :--- | :---: | :---: | :---: | :---: | :---: |
| **`HARD`** | 40 trận / 94 hiệp | `31.91s` | **7/40 trận (`17.5%`)** \| 25/94 hiệp (`26.6%`) \| **`568.6 dmg`** | **33/40 trận (`82.5%`)** \| 69/94 hiệp (`73.4%`) \| **`866.0 dmg`** | Dio hơn **`+297.4 dmg`** |
| **`BIZARRE`** | 40 trận / 94 hiệp | `23.94s` | **10/40 trận (`25.0%`)** \| 28/94 hiệp (`29.8%`) \| **`611.5 dmg`** | **30/40 trận (`75.0%`)** \| 66/94 hiệp (`70.2%`) \| **`874.0 dmg`** | Dio hơn **`+262.5 dmg`** |

#### 2. Các Lỗi & Mất cân bằng Nghiêm trọng đã Xác minh
*Script kiểm tra Super/Special:* `C:\Users\TUNG\.gemini\antigravity\brain\ea9428eb-3b94-4e7f-8628-1799911359bc\scratch\super_check.ts`
1. **BUG NẶNG — `super_1` & `super_3` bị ÂM FRAME ON HIT:** Do `active` kéo quá dài (`30f` Lv1, `42f` Lv3) trong khi hit xảy ra ở Active frame đầu tiên (`53f`/`71f` animation còn lại > knockdown + `10f` wakeup):
   * `jonathan super_1`: **On Hit `-1f`** | On Block `-31f`
   * `jonathan super_3`: **On Hit `-11f`** | On Block `-47f`
   * `dio super_1`: **On Hit `-3f`** | On Block `-33f`
   * `dio super_3`: **On Hit `-13f`** | On Block `-47f`
2. **Dio `special_1` (*Space Ripper*) vừa quá bá khi Đứng vừa hụt 100% khi Ngồi:**
   * Đứng: `w: 190` (`x: 24..214`), `startup: 13`, `dmg: 105` -> hit rate `69.6%` (`HARD`) / `65.3%` (`BIZARRE`), áp đảo *Zoom Punch* (`52.0%`).
   * Ngồi: Hitbox `{ x: 24, y: -106, w: 190, h: 20 }` (`y: -106..-86`) bay cao hơn `CROUCH_HURT` (`-84` Jonathan / `-82` Dio) -> trúng **`0/5`** mốc cự ly (`45, 70, 95, 130, 180px`) dù `hitHeight: 'MID'`.
3. **Sai lệch `dio.ts` `special_2` (*Vampiric Drain*) & Thiếu coverage Bot:**
   * Code đang ghi `selfHealOnHit: 40` (thay vì `+60 HP` như Spec của Trưởng phòng; `super_3` đã đúng `120`).
   * `BotController` chưa có `queueMotion214` / `queueSuper214214`, khiến `special_2` (`0` lần `HARD`, `1` lần `BIZARRE`) và `super_3` (`0` lần) gần như không được test trong AI match.
4. **Mất cân bằng nút `S` & `5L`:**
   * Jonathan `S_action` tốn `27f` chỉ lấy `+15%` cho 1 Special (`Zoom Punch`: `+17 dmg`); Bot nạp `642` lần (`HARD`) liên tục bị trừng phạt.
   * Dio có `5S` (*Freeze Parry* `5f` startup, `12f` window, đóng băng `55f` mở combo `445+ dmg`, đỡ trúng `29` lần trên `HARD`) + `2S` (*Shadow Step* `10f` bất tử cả `PROJECTILE` lẫn `STRIKE`, tốc độ `8.2 px/f`, né sạch Zoom Punch).
   * `5L`: Dio đạt `48.0%` hit rate vs Jonathan `23.1%` (nhờ đi bộ/dash nhanh hơn: walk `4.5` vs `4.2`, dash `8.1` vs `7.4`).
5. **Input `623` cướp lệnh `236`:**
   * `FighterStateMachine` kiểm tra `623` trước `236` với `MotionParser` `16f` (`[6,2,3]` / `[6,2,6]`) -> đi tiến (`6`) + `236M` bị biến thành `623H` (`special_3`): Jonathan `756` lần (whiff `89.7%`), Dio `1059` lần (whiff `87.0%`) ở `HARD`.
6. **Combo Scaling Audit:**
   * Jonathan BnB + Lv1 (không Hamon): `5M -> 5H -> 236M -> Lv1` = `4 hits, 449 dmg` (`47.3%` HP Dio).
   * Jonathan Max Hamon + Lv3: `5M -> 5H -> 214H -> Lv3` = `4 hits, 618 dmg` (`65.1%` HP Dio — vượt trần `62%`).
   * Dio Light + Drain + Lv3: `5L -> 5M -> 5H -> 214H -> Lv3` = `5 hits, 445 dmg` (`44.5%` HP Jonathan).

#### 3. Kết quả Đo Pixel Thực tế Sprite (`192x192`, pivot `(-96, -192)`)
* **Idle (`134px`):** Jonathan cao `134px` (`torsoX: -33..+37`), Dio cao `134px` (`torsoX: -36..+37`). `STAND_HURT` hiện tại (`h: 124` / `122`) **hụt `10–12px` đỉnh đầu** và hẹp vai `12–16px`.
* **Crouch (`crouch/03`):** Jonathan cao `91px` (`w: 87`), `CROUCH_HURT` đang `h: 84` (hụt `7px`). Dio cao `98px` (`x: -29..+56`), `CROUCH_HURT` đang `h: 82` (**hụt `16px` chiều cao** & lệch tâm).
* **Normals:**
  * Jonathan `5L/02`: `xEnd = +66` (khớp box `xEnd: 66`).
  * Dio `5L/02`: `xEnd = +53` (box `xEnd: 68` dư `15px`).
  * Jonathan `5M/03`: `xEnd = +44` (box `xEnd: 82` dư **`38px` hitbox vô hình**).
  * Dio `5M/03`: là cú **Đá cao** `xEnd = +81, y: -115..-68` (khớp box `xEnd: 82`), nhưng tên ghi nhầm `"Cruel Backhand"`.
  * Jonathan `5H/04`: `xEnd = +81` (box `xEnd: 94`, dư `13px`). Dio `5H/04`: `xEnd = +93` (khớp `94`).
  * **Cả hai `2H/04` (Anti-Air):** vươn thẳng lên **`y = -170`** (`x: -10..+14` / `+36`), trong khi box hiện tại (`x: 16/18, y: -136/-132`) **hụt đỉnh tay `y: -170..-137` và hở vùng trên đầu `x: -10..+16`**.

---

## 4. PATCH SPEC ĐỀ XUẤT CHỜ TRƯỞNG PHÒNG DUYỆT (`P0` / `P1` / `P2`)

### Nhóm P0 — Sửa lỗi phá luật chơi (Bắt buộc)
| File / Chiêu | Hiện tại | Đề xuất mới | Mục tiêu |
| :--- | :--- | :--- | :--- |
| `jonathan.ts` & `dio.ts` (`super_1`) | `active: 30, rec: 24, kd: 42/40` | **`active: 14, recovery: 22, kd: 46/44`** | Đưa **On Hit về `+21f` / `+19f`**, On Block giữ `-13f` / `-15f`. |
| `jonathan.ts` & `dio.ts` (`super_3`) | `active: 42, rec: 30, kd: 50/48` | **`active: 16, recovery: 26, kd: 54/52`** | Đưa **On Hit về `+23f` / `+21f`**, On Block `-17f`. |
| `dio.ts` (`special_1` Space Ripper) | `hitbox: { x: 24, y: -106, w: 190, h: 20 }` | **`hitbox: { x: 24, y: -96, w: 175, h: 26 }`** | Hạ đáy xuống `-70` để trúng Ngồi (`-82..-84`), thu nhẹ tầm `175`. |
| `jonathan.ts` & `dio.ts` (`2H`) | Jonathan `x:16,y:-136,w:58,h:86` / Dio `x:18,y:-132,w:58,h:82` | Jonathan: **`{ x: -6, y: -168, w: 52, h: 118 }`** <br>Dio: **`{ x: -4, y: -168, w: 56, h: 118 }`** | Phủ tới `y = -170` khớp sprite, chặn nhảy cross-up trên đầu. |

### Nhóm P1 — Cân bằng Matchup (Mục tiêu Win Rate `47%–53%`)
| Hạng mục | Hiện tại | Đề xuất mới |
| :--- | :--- | :--- |
| Jonathan `S_action` & Hamon | `startup: 12, active: 2, rec: 14` (`27f`), `+15%` Special | **`startup: 10, active: 2, rec: 11` (`22f`)**; `hamonSpecialDamageBoost` -> **`0.22` (`+22%`)** + **`+10%` dmg cho `5H/2H/6H`** khi `styleGauge >= 35`. |
| Jonathan `super_3` | `damage: 450` | **`damage: 420`** (đưa Max Hamon + Lv3 về `~588 dmg` = `61.9%`, dưới trần `62%`). |
| Dio `special_1` | `startup: 13, rec: 20, dmg: 105` | **`startup: 15, recovery: 23, damage: 95`** (`On Block -10`). |
| Dio `special_2` | `selfHealOnHit: 40, rec: 19` | **`selfHealOnHit: 60` (khớp Spec), `recovery: 22`** (`On Block -12`). |
| Dio `2S_action` | `invulnerability: ['PROJECTILE', 'STRIKE']` | **`invulnerability: ['PROJECTILE']`** (chỉ né đạn/tia). |
| Dio `5S` (Freeze Parry) | `freezeDurationFrames: 55, rec: 16` | **`freezeDurationFrames: 42, recovery: 20`**. |

### Nhóm P2 — Đồng bộ Box `134px`, Tên chiêu & Bot / Input
| Hạng mục | Hiện tại | Đề xuất mới |
| :--- | :--- | :--- |
| Jonathan Boxes | `STAND_HURT: {x:-24,y:-124,w:48,h:124}` <br>`CROUCH_HURT: {x:-26,y:-84,w:52,h:84}` <br>`5M_hit: {x:20,y:-94,w:62,h:26}` | `STAND_HURT: {x:-28,y:-132,w:56,h:132}` <br>`CROUCH_HURT: {x:-30,y:-90,w:60,h:90}` <br>`5M_hit`: siết `w: 46` (`xEnd: 66`) hoặc thêm VFX vệt đấm dài `74px`. |
| Dio Boxes & Tên | `STAND_HURT: {x:-22,y:-122,w:44,h:122}` <br>`CROUCH_HURT: {x:-24,y:-82,w:48,h:82}` <br>`5L_hit: w:50` \| `5M`: `"Cruel Backhand"` | `STAND_HURT: {x:-26,y:-132,w:52,h:132}` <br>`CROUCH_HURT: {x:-30,y:-96,w:66,h:96}` <br>`5L_hit: w: 42` (`xEnd: 60`) \| `5M` đổi tên `"Cruel High Kick"`. |
| `MotionParser` & `BotController` | `623` window `16f` trước `236`; Bot thiếu `214`/`214214` | Siết `623` window riêng còn **`10f`** (hoặc chặn `6` quá `4f` trước `2`); thêm `queueMotion214` & `queueSuper214214` trong `BotController.ts`. |

---

## 5. VIỆC CẦN LÀM NGAY Ở TEAM MỚI

1. **Chờ Trưởng phòng chốt duyệt** bảng Patch Spec `P0/P1/P2` (hoặc điều chỉnh số nếu cần).
2. Khi được duyệt:
   * Áp dụng đồng bộ vào `CombatConfig.ts`, `jonathan.ts`, `dio.ts`, `MotionParser.ts`, `BotController.ts` (và `DualEraController.ts` nếu mở rộng Hamon cho Heavy normals).
   * Kiểm tra các unit test hiện hữu trong `tests/` (`02_hitstop_frame_math.test.ts`, `05_dual_era_mechanics.test.ts`, v.v.) nếu có assertion phụ thuộc frame/damage cũ thì cập nhật khớp spec mới.
   * Chạy `npm test`, `npm run typecheck`, và chạy lại mô phỏng 80 trận (`balance_sim.ts`) + kiểm tra Super/Crouch (`super_check.ts`) để xác nhận Win Rate tiến về `47%–53%` và toàn bộ lỗi `P0` đã triệt tiêu trước khi đóng băng Part 1.
