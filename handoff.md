# Project Handoff

- **更新时间：** 2026-12-10 17:32
- **当前阶段：** v1.0.0 开源发布完成（GitHub Release + Homebrew Tap），转入实机验证与 v1.0.1 迭代
- **当前状态：** 已上线，待实机安装与真机 HEIC 验收

## 1. 当前目标
已完成 PhotoBorder v1.0.0 审美重构、Universal macOS `.dmg` 打包与开源分发（`kevin0123-lab/photoborder` + `kevin0123-lab/homebrew-tap`），下一阶段聚焦实机 `.heic` 联调与导入容错打磨。

## 2. 已完成内容 (Done)
- [x] 重构 10 款大师级画框引擎、光学字距、主色提取、15 品牌矢量标与 SVG 缩略图（4 评审三轮实测全员 ≥ 9.2/10） -> `src/utils/layoutEngine.ts`、`src/utils/colorExtractor.ts`、`src/data/brands.ts`、`src/components/TemplateThumbnail.tsx`、`src/components/InspectorPanel.tsx`
- [x] 修复 `tsconfig.node.json`，安装 Rust 1.100.1 双架构目标并打包 Universal `.dmg`（9.07 MiB，`arm64+x86_64`，SHA-256 `f921992f55ee00cdc271c0218a3c4773ce916bffab4a5c56afcb4bea18b93d31`） -> `tsconfig.node.json`、`src-tauri/target/universal-apple-darwin/release/bundle/dmg/PhotoBorder_1.0.0_universal.dmg`
- [x] 安装 `~/.local/bin/gh`，更新 Cask 并发布主仓、`v1.0.0` Release 与 `homebrew-tap` -> `release/Casks/photoborder.rb`、`.gitignore`
- **当前验证状态：** `npm run build` 与 `CI=true npm run tauri:build:universal` 退出码 `0`；`lipo -info` 通过；线上 Release 与 `Casks/photoborder.rb` 校验一致，`.dmg` 直链返回 `302`。

## 3. 关键决策与避坑记录 (Decisions & Pitfalls)
- **已排除方案：** 默认 Rust/Cargo 官方源下载卡死，已切 USTC 镜像（`~/.cargo/config.toml`）；直接运行 `tauri:build:universal` 会在 `bundle_dmg.sh` 触发 Finder `-1712` 超时，必须加 `CI=true`；Canvas 严禁 `fillText(..., maxWidth)` 横向压扁字体，光学单位（`mm`/`f/`/`s`）禁止盲目 `toUpperCase()`。
- **当前约定/约束：** 本仓库局部配置 `kevin0123-lab`（不改全局 `~/.gitconfig`）；保留 `window.__TAURI__` 零依赖桥接与 `vite.config.ts` 的 `heic-to` 排除项。

## 4. 未解决的阻塞点 / 待确认问题 (Blockers)
- [ ] 本机未安装 Homebrew（`brew not found`），暂未执行 `brew install --cask` 实机抽检；真机 iPhone `.heic` / 相机 `.hif` 的 `sips` 解码与目录直出待实测。

## 5. 下一步行动计划 (Next Steps)
1. **[最高优先级]** 执行 `open src-tauri/target/universal-apple-darwin/release/bundle/dmg/PhotoBorder_1.0.0_universal.dmg`（或安装 Homebrew 后跑 `brew tap kevin0123-lab/tap && brew install --cask photoborder`），实机拖入真实 `.heic`/`.hif` 验证 `decode_heic` 与批量目录直出。
2. 在 `src/store/useStore.ts` 为无法解码文件补齐导入失败 Toast 提示。
3. **验收标准：** 真机 `.heic` 导入导出无错，且 `npm run build && export PATH="$HOME/.cargo/bin:$PATH" && CI=true npm run tauri:build:universal` 退出码为 `0`。

## 6. 新会话必读文件索引 (Context Pointers)
- `src/utils/layoutEngine.ts`（10 款画框光学排版与渲染核心）
- `src-tauri/src/lib.rs`（原生 `sips` HEIC 解码与 `save_export_file` 命令）
- `src/store/useStore.ts`（队列状态与导入失败 Toast 待改入口）
- `release/Casks/photoborder.rb`（线上同步的 Homebrew Cask 配方）
