# BIÊN BẢN BÀN GIAO TEAM THIẾT KẾ ĐỒ HỌA (ART TEAM HANDOVER MINUTES)

**Dự án:** JOJO: PHANTOM ORIGIN (`640 × 360` @ `60 FPS`, Pixel Art `nearest-neighbor`)  
**Thời điểm lập biên bản:** 2026-12-06 08:44 (+07:00)  
**Bên giao:** Lead Thiết kế Đồ họa (Art Director & QA Gatekeeper)  
**Bên nhận:** Team Thiết kế Đồ họa Kế nhiệm (thông qua Sếp tổng / Trưởng phòng Thiết kế)  

---

## 1. HIỆN TRẠNG KIỂM KÊ TÀI SẢN THỰC TẾ TRÊN REPO (VERIFIED ON DISK)

- **`npm run manifest`:** `chars=2 fx=0 stages=2 warnings=0` → [asset-manifest.json](file:///d:/JoJo-supa-game/src/data/generated/asset-manifest.json)
- **`npm run validate`:** `PASSED: All Frame Math, Contract V1.1, and Zero-DOM checks succeeded.` → [validate-data.ts](file:///d:/JoJo-supa-game/tools/validate-data.ts)

### 1.1. Character Sprites (`assets/character/`)
- **`jonathan` — Đạt `15/41` states (`62` PNGs, `192×192` RGBA):**
  - Đã có: `2H` (6), `5H` (6), `5L` (4), `5M` (5), `S_action` (5), `block_high` (2), `block_low` (2), `crouch` (3), `hitstun` (3), `idle` (6), `ko` (3), `pre_jump` (2), `wakeup` (3), `walk_b` (6), `walk_f` (6).
  - **Còn thiếu `26` states:**
    - Common/Batch 2A (`9`): `jump_n` (5), `jump_f` (6), `jump_b` (5), `dash_f` (4), `dash_b` (4), `hitstun_low` (2), `hitstun_air` (3), `knockdown` (3), `guard_crush` (2).
    - Normals/Air (`5`): `2L` (4), `2M` (5), `jL` (4), `jM` (5), `jH` (5).
    - Unique/Specials/Supers/Throws/System (`12`): `6H` (6), `special_1` (`256×192`, 7), `special_2` (6), `special_3` (6), `super_1` (`256×192`, 8), `super_3` (`256×192`, 9), `throw_start` (2), `throw_whiff` (3), `throw_hit` (5), `throw_tech` (3), `intro` (6), `victory` (6).
- **`dio` — Đạt `17/42` states (`73` PNGs, `192×192` RGBA):**
  - Đã có: `2H` (6), `5H` (6), `5L` (4), `5M` (5), `block_high` (2), `crouch` (3), `hitstun` (3), `hitstun_air` (3), `idle` (6), `jump_f` (6), `knockdown` (3), `ko` (3), `pre_jump` (2), `victory` (6), `wakeup` (3), `walk_b` (6), `walk_f` (6).
  - **Còn thiếu `25` states:**
    - Common/Batch 2A (`7`): `jump_n` (5), `jump_b` (5), `dash_f` (4), `dash_b` (4), `block_low` (2), `hitstun_low` (2), `guard_crush` (2).
    - Normals/Air (`5`): `2L` (4), `2M` (5), `jL` (4), `jM` (5), `jH` (5).
    - Unique/Specials/Supers/Throws/System (`13`): `6M` (6), `S_action` (5), `2S_action` (5), `special_1` (6), `special_2` (`256×192`, 7), `special_3` (5), `super_1` (`256×192`, 8), `super_3` (`256×192`, 9), `throw_start` (2), `throw_whiff` (3), `throw_hit` (5), `throw_tech` (3), `intro` (6).

### 1.2. Stage Parallax (`assets/env/` — `8` PNGs, hoàn tất 100% Part 1)
- [joestar_mansion](file:///d:/JoJo-supa-game/assets/env/joestar_mansion): `00_sky.png` (`640×360`), `01_far.png` (`800×360`), `02_mid.png` (`1024×360`), `03_floor.png` (`1280×360`).
- [windknights_lot](file:///d:/JoJo-supa-game/assets/env/windknights_lot): `00_sky.png` (`640×360`), `01_far.png` (`800×360`), `02_mid.png` (`1024×360`), `03_floor.png` (`1280×360`).

### 1.3. UI Portraits (`assets/ui/portraits/` — `6` PNGs, hoàn tất 100% Part 1)
- `jonathan_select.png` (`800×1000`), `jonathan_hud.png` (`160×160`), `jonathan_cutin.png` (`1400×420`).
- `dio_select.png` (`800×1000`), `dio_hud.png` (`160×160`), `dio_cutin.png` (`1400×420`).

### 1.4. Hiệu ứng VFX (`assets/effect/` — `0` PNGs theo chủ ý kiến trúc)
- Team VFX (`#05B-REV`) tự render **26/26 VFX** bằng Procedural Canvas 2D trong `src/renderer/vfx/`. Sprite nhân vật **KHÔNG** cần vẽ VFX đè lên.

### 1.5. Reference & Raw Backup đã bàn giao
- Reference Sheets khóa chuẩn: [jonathan_ref.png](file:///d:/JoJo-supa-game/assets/character/jonathan_ref.png), [dio_ref.png](file:///d:/JoJo-supa-game/assets/character/dio_ref.png).
- Thư mục raw strips dự phòng: `_art_backup/batch2_raw/` (đang giữ 11 strip JPG của Jonathan: `block_low`, `dash_b`, `dash_f`, `hitstun_air`, `hitstun_low`, `jL`, `jump_b`, `jump_f`, `jump_n`, `pre_jump`, `wakeup` — trong đó `dash_b`, `dash_f`, `hitstun_air`, `hitstun_low`, `jL`, `jump_b`, `jump_f`, `jump_n` có thể tái xử lý/kiểm duyệt lại để dùng hoặc vẽ mới nếu cần chỉnh dáng).
- Script cắt khung & khóa Pivot: [process_sprites.py](file:///d:/JoJo-supa-game/tools/process_sprites.py).

---

## 2. QUY CHUẨN KỸ THUẬT BẮT BUỘC (KHÔNG ĐƯỢC PHÁ VỠ)

1. **Tỷ lệ & Canvas:** Logic screen `640×360`, render `nearest-neighbor`, chiều cao đứng nhân vật `128–138 px`.
   - **Standard (`192×192` RGBA):** Trọng tâm gót chân đứng nằm đúng đáy giữa `(96, 192)`.
   - **Extended (`256×192` RGBA):** Chỉ dùng cho `jonathan/special_1`, `jonathan/super_1`, `jonathan/super_3`, `dio/special_2`, `dio/super_1`, `dio/super_3`. Chân trọng tâm **phải khóa tại `(128, 192)`** để tay/kiếm vươn sang nửa phải `(128..256)` mà không giật thân sang trái.
2. **Hướng & Đặt tên:** Luôn quay mặt sang **PHẢI**. Tên folder/file không dấu, chữ thường, chỉ giữ chữ hoa ký hiệu nút (`5L, 5M, 5H, 2L, 2M, 2H, 6M, 6H, jL, jM, jH, S_action, 2S_action`), frame dạng `01.png..NN.png`.
3. **Khóa Moveset theo Combat Bible Contract v1.1:**
   - `jonathan/2H`: **Anti-Air Rising Uppercut** (đã có mẫu `01..06.png` chuẩn, giữ nguyên).
   - `jonathan/super_3`: **Luck & Pluck Final Strike** (rút đại kiếm *Pluck* chém ngang `256×192`).
   - `dio/6M`: **Overhead Heel Drop** (giáng gót chân bổ xuống).
   - `dio/super_3`: **Stone Mask Blood Feast** (cào liên hoàn + chộp hút máu & pose *Space Ripper*, KHÔNG vẽ tia laser/máu vào PNG).
4. **Palette Swap Slots (18–20 hex khóa chuẩn cho Shader LUT):**
   - **Jonathan (`OUTLINE #141020`):** Hair `#233461`, Skin `#E5A97C`, Tunic `#2854B8`, Pants `#40495E`, Leather `#7D4D2E`, Buckles `#F5CE5B`.
   - **Dio (`OUTLINE #1A0E1C`):** Hair `#E8BA38`, Skin `#D6C3CC`, Coat `#8F1B3B`, Pants `#2B1C33`, Trim `#C9A449`, Eyes `#FF3B4E`.

---

## 3. LỆNH HÀNH ĐỘNG CHO TEAM KẾ NHIỆM

1. **Rà soát `_art_backup/batch2_raw/`:** Kiểm tra 8 strip của Jonathan chưa đưa vào (`dash_f`, `dash_b`, `jump_n`, `jump_f`, `jump_b`, `hitstun_low`, `hitstun_air`, `jL`). Nếu đạt chuẩn QA (không lệch chân, đúng số frame `jump_f` 6f), cắt bằng:
   ```powershell
   python tools/process_sprites.py --char jonathan --state <state_id> --inputs _art_backup/batch2_raw/jonathan_<state_id>.jpg --counts <N> --width 192
   ```
2. **Hoàn thiện nốt 51 states còn thiếu (`26` Jonathan + `25` Dio):** Tạo strip nền `#00FF00` đính kèm `jonathan_ref.png` / `dio_ref.png`, chạy `tools/process_sprites.py` (chia đôi strip 4+3 / 4+4 / 5+4 với các đòn 7–9 frame), sau đó chạy `npm run manifest && npm run validate` đảm bảo `0 warnings`.
3. **Mở rộng Phase 2 (`stand_<stand_id>/`):** Dùng canvas `224×224`, chiều cao `145–160 px` lơ lửng cách đáy `12–18 px` quanh Pivot `(112, 224)`, xuất `alpha = 1.0` không bake mờ hay aura.
