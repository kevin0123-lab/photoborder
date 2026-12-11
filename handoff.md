# Project Handoff

- **更新时间：** 2026-12-11 11:10
- **当前阶段：** v1.0.0 全平台发布完成（macOS Universal `.dmg` + Windows x64 `.exe` / 便携 `.zip` + Homebrew Tap）
- **当前状态：** macOS 已真机验收通过；Windows 安装包已由 GitHub Actions 云端打包并上传至 `v1.0.0` Release，待 Windows 真机抽检

## 1. 当前目标
已完成 PhotoBorder v1.0.0 审美重构、Universal macOS `.dmg` 打包与开源分发（`kevin0123-lab/photoborder` + `kevin0123-lab/homebrew-tap`），下一阶段聚焦实机 `.heic` 联调与导入容错打磨。

## 2. 已完成内容 (Done)
- [x] 重构 10 款大师级画框引擎、光学字距、主色提取、15 品牌矢量标与 SVG 缩略图（4 评审三轮实测全员 ≥ 9.2/10） -> `src/utils/layoutEngine.ts`、`src/utils/colorExtractor.ts`、`src/data/brands.ts`、`src/components/TemplateThumbnail.tsx`、`src/components/InspectorPanel.tsx`
- [x] 修复 `tsconfig.node.json`，安装 Rust 1.100.1 双架构目标并打包 Universal `.dmg`（9.07 MiB，`arm64+x86_64`，SHA-256 `f921992f55ee00cdc271c0218a3c4773ce916bffab4a5c56afcb4bea18b93d31`） -> `tsconfig.node.json`、`src-tauri/target/universal-apple-darwin/release/bundle/dmg/PhotoBorder_1.0.0_universal.dmg`
- [x] 安装 `~/.local/bin/gh`，更新 Cask 并发布主仓、`v1.0.0` Release 与 `homebrew-tap` -> `release/Casks/photoborder.rb`、`.gitignore`
- [x] 新增 Windows 适配与云端构建发布 -> `src-tauri/icons/icon.ico`、`src-tauri/tauri.conf.json`、`src-tauri/src/lib.rs`、`src/index.css`、`src/utils/layoutEngine.ts`、`src/components/TopBar.tsx`、`.github/workflows/release-windows.yml`、`README.md`
- **当前验证状态：** `npm run build`、`cargo check`、`CI=true npm run tauri:build:universal` 退出码均为 `0`；macOS 已真机实测正常；GitHub Actions `release-windows.yml`（Run `48702952957`）成功产出并上传 `PhotoBorder_1.0.0_x64-setup.exe`（3.29 MiB）与 `PhotoBorder_1.0.0_windows_x64_portable.zip`（4.18 MiB），直链均返回 `302`。

## 3. 关键决策与避坑记录 (Decisions & Pitfalls)
- **已排除方案：** 默认 Rust/Cargo 官方源下载卡死，已切 USTC 镜像（`~/.cargo/config.toml`）；直接运行 `tauri:build:universal` 会在 `bundle_dmg.sh` 触发 Finder `-1712` 超时，必须加 `CI=true`；Canvas 严禁 `fillText(..., maxWidth)` 横向压扁字体，光学单位（`mm`/`f/`/`s`）禁止盲目 `toUpperCase()`。
- **当前约定/约束：** 本仓库局部配置 `kevin0123-lab`（不改全局 `~/.gitconfig`）；保留 `window.__TAURI__` 零依赖桥接与 `vite.config.ts` 的 `heic-to` 排除项。

## 4. 未解决的阻塞点 / 待确认问题 (Blockers)
- [ ] Windows `.exe` 安装包与便携版已上传至 `v1.0.0` Release，待在 Windows 10/11 真机上做首装、SmartScreen 弹窗及批量目录直出实测。

## 5. 下一步行动计划 (Next Steps)
1. **[最高优先级]** 在 Windows 10/11 真机下载运行 `PhotoBorder_1.0.0_x64-setup.exe` 或 `PhotoBorder_1.0.0_windows_x64_portable.zip`，验证 WebView2 渲染、JPG/PNG/常规 HEIC 解码及批量目录直出。
2. 后续迭代 `v1.0.1+` 只需打 tag `v1.0.1` 推送，GitHub Actions 会自动编译 Windows 资产并上传对应 Release（macOS 端在本机跑 `CI=true npm run tauri:build:universal` + `./release/update-cask.sh`）。

## 6. 新会话必读文件索引 (Context Pointers)
- `src/utils/layoutEngine.ts`（10 款画框光学排版与渲染核心）
- `src-tauri/src/lib.rs`（原生 `sips` HEIC 解码与 `save_export_file` 命令）
- `src/store/useStore.ts`（队列状态与导入失败 Toast 待改入口）
- `release/Casks/photoborder.rb`（线上同步的 Homebrew Cask 配方）
