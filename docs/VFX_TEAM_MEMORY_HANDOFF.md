# TÀI LIỆU CHUYỂN GIAO TRÍ NHỚ TEAM VFX (VFX TEAM MEMORY HANDOFF)

**Dự án:** JOJO: PHANTOM ORIGIN (`D:\JoJo-supa-game`, `640×360` @ `60 FPS`)  
**Ngày xuất:** 2026-12-05  
**Vai trò bàn giao:** Lead Thiết kế VFX Senior (VFX Supervisor)  
**Lý do xuất:** Cửa sổ ngữ cảnh (context window) phiên làm việc hiện tại đã đầy, cần bàn giao nguyên trạng trí nhớ kỹ thuật, đặc tả và các điểm lệch đồng bộ vừa phát sinh sang Team / Phiên làm việc mới.

---

## 1. BỐI CẢNH TỔ CHỨC & NGUYÊN TẮC VẬN HÀNH

- **Cơ cấu phối hợp:**
  - **Sếp tổng (User):** API trung gian truyền chỉ thị và phản hồi giữa **Trưởng phòng Thiết kế** và **Team VFX**.
  - **Trưởng phòng Thiết kế:** Duyệt VFX Spec, điều phối liên team (Lead Đồ họa, Lead SFX, Lead Dev, Lead Cân bằng).
  - **Chế độ hoạt động:** `[VIBE]` (Direct Code Execution — ưu tiên bàn giao code/spec hoàn chỉnh, production-ready).
- **4 Kỷ luật kỹ thuật bắt buộc của Team VFX:**
  1. **Pixel-Crisp (`640×360`, Zero-AA, Zero-Blur):** Tắt `ctx.imageSmoothingEnabled = false`; mọi tọa độ `fillRect` là số nguyên (`Math.round`); cấm dùng `ctx.shadowBlur` và gradient mềm; dùng Bayer 4×4 ordered dithering + lõi trắng `#FFFFFF` + `'lighter'` cho phát sáng kiểu Street Fighter × JoJo HFTF.
  2. **Time-Domain (`60 FPS`):** Tách rõ `ignoreHitStop` và `ignoreSuperFreeze` (nhóm impact & super speedline tự chạy xuyên Hit-stop/Freeze).
  3. **Pivot & Facing Flip:** Hỗ trợ `'CENTER'` và `'LEFT_CENTER'` (lật trục X ngay tại `(0, H/2)` khi `facing === -1`).
  4. **SSOT & Chống vá cục bộ:** Không sửa `src/core/` khi chưa có lệnh từ Lead Dev / Trưởng phòng.

---

## 2. LỊCH SỬ QUYẾT ĐỊNH & TIẾN TRÌNH ĐÃ CHỐT

1. **Nhiệm vụ `#03B` (`VFX Spec v1.0`):** Chốt 26 `vfx_id` (10 System/Impact, 6 Jonathan Hamon, 8 Dio Vampire, 2 Super/K.O.), bảng Screen Shake (`5H`, `2H`, `SPECIAL`, `GUARD_CRUSH`, `SUPER`, `KO`), và Super Freeze Dimming/Palette Flash phía **SAU** 2 nhân vật để giữ tầm nhìn đọc đòn.
2. **Hiệu chỉnh `#02` (`VFX Spec v1.0.1`):**
   - Nâng kích thước VFX bọc thân khớp chiều cao nhân vật: `ice_prison` (`128×160`, `55f`), `hamon_charge_aura` (`144×160`), `shadow_afterimage` (`128×160`).
   - Thêm `pivot: 'LEFT_CENTER'` cho 5 đòn phóng tới trước: `space_ripper_beam` (`640×48`), `sunlight_overdrive_barrage` (`176×144`), `hamon_slash_arc` (`144×112`), `claw_slash_purple` (`144×120`), `scarlet_overdrive_flame` (`144×112`).
3. **Chỉ thị `#05B` & `#05B-REV` (Hủy thuê GPT ngoài → Tự code Runtime Procedural VFX):**
   - Đã nghiệm thu & loại bỏ phương án thuê GPT sinh script Python Gói A (phát hiện crash `ValueError` ở `dust_dash`, ngược chiều `super_freeze_lines`, clipping `block_guard`/`dust_*`, hạt random).
   - Đã triển khai toàn bộ **26/26 hiệu ứng** bằng **TypeScript Canvas 2D** tại `src/renderer/vfx/` kèm **Offscreen Frame Cache** (`HTMLCanvasElement`), `CameraJuiceController`, tích hợp vào `CanvasRenderer.ts` và UI `VFX Sandbox` trong `App.tsx`.
   - Đã bàn giao báo cáo tại `docs/VFX_HANDOFF_REPORT_05B_REV.md`.

---

## 3. KIẾN TRÚC & BẢN ĐỒ FILE ĐÃ TRIỂN KHAI (`src/renderer/vfx/` & `tests/`)

| File | Trạng thái | Ghi chú kỹ thuật cốt lõi |
| :--- | :---: | :--- |
| `src/renderer/vfx/VfxTypes.ts` | Hoàn tất | `VfxSpecId` (26 ID), `VfxCatalogSpec`, `VfxTriggerContext`, `IVfxManager`, `ScreenShakePresetId`, `SuperFreezeVisualState`. |
| `src/renderer/vfx/VfxCatalog.ts` | Hoàn tất | `VFX_SPEC_CATALOG` (26 bộ) + `VFX_ID_ALIASES` (`hamon_aura` → `hamon_charge_aura`, `sunlight_yellow` → `sunlight_overdrive_barrage`, `freeze_shatter` → `freeze_parry_burst`). |
| `src/renderer/vfx/PixelPrimitives.ts` | Hoàn tất | Scanline integer `fillPixelTriangle/Quad/Ellipse`, Bresenham `drawPixelLine`, `drawConvergingRay` (mũi nhọn hướng tâm), `bayerKeep` 4×4, `hash01`. |
| `src/renderer/vfx/renderers/SystemImpactRenderers.ts` | Hoàn tất | 12 renderer: `hit_light/medium/heavy/counter`, `block_guard`, `guard_crush_shatter`, `stand_crash_shatter`, `dust_dash/land/knockdown`, `super_freeze_lines`, `ko_impact_flash`. |
| `src/renderer/vfx/renderers/JonathanVfxRenderers.ts` | Hoàn tất | 6 renderer Hamon & Lửa (3 bộ `LEFT_CENTER`: `hamon_slash_arc`, `scarlet_overdrive_flame`, `sunlight_overdrive_barrage`). |
| `src/renderer/vfx/renderers/DioVfxRenderers.ts` | Hoàn tất | 8 renderer Vampire & Băng (`space_ripper_beam` bắt đầu từ `x >= 0`; `ice_prison` rung `±1px` ở `f50–f52`; `shadow_afterimage` & `blood_drain_stream` hỗ trợ dynamic context). |
| `src/renderer/vfx/VfxManager.ts` | Hoàn tất | `spawn`, `syncEngineInstances`, `stepVfx`, `renderVfxLayer`, Offscreen Frame Cache (`frameCache` Map trong browser). |
| `src/renderer/vfx/CameraJuice.ts` | **Cần đồng bộ Sprint 2** | `SCREEN_SHAKE_PRESETS` + `SUPER_FREEZE_TIMELINE` (hiện đang giữ `LV1: 12f`, `LV3: 18f` của Sprint 1 — xem Mục 4). |
| `src/renderer/vfx/VfxSandboxOverlay.tsx` | Hoàn tất | Giao diện bấm test 26 VFX, đổi `Facing`, `Hit-stop Freeze`, `Screen Shake`, `Super Lv1/Lv3` trên `640×360`. |
| `src/renderer/CanvasRenderer.ts` | Đã tích hợp | Đã được team khác nâng cấp thêm `SpriteLoader` (`192×192`), `PALETTE_FILTERS`, `resolveShakePreset` dùng chung `VfxManager` & `CameraJuiceController`. |
| `tests/06_vfx_spec_and_juice.test.ts` | Hoàn tất (4/4 pass) | Kiểm tra 26 ID, cờ `ignoreHitStop`/`ignoreSuperFreeze`, integer coords/zero-blur mọi frame, biên `space_ripper_beam`, và `CameraJuice`. |

---

## 4. CÁC ĐIỂM CẦN ĐỘI TIẾP NHẬN XỬ LÝ NGAY (OPEN ITEMS SPRINT 2)

1. **Lệch đồng bộ Super Freeze (`12f/18f` vs `36f/60f`) — ƯU TIÊN CAO:**
   - Trong `src/core/config/CombatConfig.ts` (Sprint 2), Lead Dev/Balance đã nâng `super.lv1FreezeFrames` lên **`36`** và `super.lv3FreezeFrames` lên **`60`**.
   - Trong `src/renderer/vfx/CameraJuice.ts`, `SUPER_FREEZE_TIMELINE` hiện vẫn hardcode **`LV1: 12`, `LV3: 18`**. Team tiếp nhận cần tham chiếu `COMBAT_CONFIG.super.lv1FreezeFrames` / `lv3FreezeFrames` (theo quy tắc SSOT) và kéo dài pha `Focus Hold` / `Release Fade` khớp `36f` / `60f` (vẫn giữ pha `invertBackground` ngắn `2–3f` đầu rồi trả màu gốc nhân vật).
   - Đồng thời kiểm tra `super_freeze_lines` (`durationFrames: 18`) để lặp mượt suốt `36f` / `60f` của Super Freeze.
2. **Tỉ lệ VFX bọc thân với Sprite mới `192×192`:**
   - `CanvasRenderer.ts` hiện render sprite nhân vật từ khung `192×192` neo `bottom-center`. Cần vào `VFX Sandbox` / trận thật kiểm tra lại `hamon_charge_aura` (`144×160`), `ice_prison` (`128×160`), `shadow_afterimage` (`128×160`) xem chiều cao pixel thực tế của sprite mới trên màn hình có bị vượt `150px` không để tinh chỉnh `scale` hoặc `width/height` nếu cần.
3. **Thư mục `assets/effect/`:**
   - Toàn bộ 26 VFX đang chạy bằng procedural Canvas 2D; `assets/effect/` hiện chưa có PNG tĩnh (`fx=0` trong `asset-manifest.json`). Chỉ viết script export PNG khi Trưởng phòng/Lead Đồ họa yêu cầu asset tĩnh.

---

## 5. CÁCH KHỞI ĐỘNG NHANH CHO TEAM MỚI

1. Đọc 4 file sau để nạp đủ ngữ cảnh trong < 2 phút:
   - `docs/VFX_TEAM_MEMORY_HANDOFF.md` (tài liệu này)
   - `src/renderer/vfx/VfxCatalog.ts`
   - `src/renderer/vfx/CameraJuice.ts`
   - `src/renderer/CanvasRenderer.ts`
2. Chạy kiểm tra baseline (trên Windows PowerShell):
   - `npm run typecheck`
   - `npm run validate`
   - `npm test`
   - `npm run dev` → bấm **`VFX Sandbox`** để xem trực quan 26 hiệu ứng.
