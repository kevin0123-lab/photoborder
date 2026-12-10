# Project Handoff

- **更新时间：** 2026-12-10 17:14
- **当前阶段：** v1.0.0 已正式开源发布（GitHub Release + Homebrew Tap）
- **当前状态：** 源码仓库、Release `.dmg` 资产与 `kevin0123-lab/homebrew-tap` Cask 均已上线并验证通过

## 1. 当前目标
完成 PhotoBorder v1.0.0 的 Tauri v2 Universal macOS `.dmg` 打包，并通过个人 Homebrew Tap（`kevin0123-lab/tap`）零成本免费分发，同时保持 Web 日常热更新开发不受干扰。

## 2. 已完成内容 (Done)
- [x] 拆分 `location`/`date` 独立显隐并全量接入 14 款模板的 `gps` 渲染 -> `src/types.ts`、`src/store/useStore.ts`、`src/components/InspectorPanel.tsx`、`src/utils/layoutEngine.ts`
- [x] 搭建 Tauri v2 桌面壳、原生 `sips` HEIC 解码与目录直出 Rust 命令及 `.icns` 图标 -> `src-tauri/`、`package.json`、`vite.config.ts`
- [x] 改造前端桥接为零 npm 依赖（启用 `withGlobalTauri: true`，改用 `window.__TAURI__`）并修复 `vite.config.ts` 端口与 `process` 类型 -> `src/utils/tauriRuntime.ts`、`src-tauri/tauri.conf.json`、`vite.config.ts`
- [x] 创建 Homebrew Cask 模板与 SHA256 自动更新脚本 -> `release/Casks/photoborder.rb`、`release/update-cask.sh`
- [x] 完成环境依赖安装（Rust 1.100.1 + `aarch64-apple-darwin` / `x86_64-apple-darwin` 双架构目标，配置 `~/.cargo/config.toml` USTC 镜像）与 `npm install && npm run build` 验证
- [x] 打包产出 Universal macOS 应用与镜像 -> `src-tauri/target/universal-apple-darwin/release/bundle/dmg/PhotoBorder_1.0.0_universal.dmg`（9.07 MiB，`lipo -info` 校验含 `x86_64 arm64`，SHA-256: `f921992f55ee00cdc271c0218a3c4773ce916bffab4a5c56afcb4bea18b93d31`）
- [x] 运行 `./release/update-cask.sh "" kevin0123-lab` 更新 Cask 配方 -> `release/Casks/photoborder.rb`
- [x] 创建公开仓库与发布 `v1.0.0` -> `https://github.com/kevin0123-lab/photoborder`、`https://github.com/kevin0123-lab/photoborder/releases/tag/v1.0.0`（已上传 `PhotoBorder_1.0.0_universal.dmg`）
- [x] 发布 Homebrew Tap -> `https://github.com/kevin0123-lab/homebrew-tap`（`Casks/photoborder.rb` 已线上校验 SHA-256 一致）
- **当前验证状态：** `npm run build` 退出码 0；`CI=true npm run tauri:build:universal` 退出码 0；`lipo -info` 确认双架构二进制；`gh release view v1.0.0` 与 `raw.githubusercontent.com` 校验一致，`.dmg` 下载链接返回 `302` 直链有效。

## 3. 关键决策与避坑记录 (Decisions & Pitfalls)
- **已排除方案：** 放弃前端 `import('@tauri-apps/*')`（未执行 `npm install` 时会导致 Vite 启动直接报错，已改用 `window.__TAURI__` 彻底解耦）；放弃 `tauri-plugin-fs`（规避 macOS 目录 scope 权限拦截，改用 `tauri-plugin-dialog` + Rust 原始二进制命令 `save_export_file`）；放弃 `strictPort: true` 常驻（仅在 `TAURI_ENV_PLATFORM` 下锁定 5173）；`iconutil` 报错已改用标准 PNG-based `.icns` 并经 `sips` 校验。
- **DMG 打包 Finder 超时：** 默认 `bundle_dmg.sh` 调用 Finder AppleScript 易触发 `-1712` 超时，需在 `CI=true` 下运行 `npm run tauri:build:universal` 跳过 Finder 样式脚本，直接产出合规通用 `.dmg`。
- **国内源镜像配置：** Rust 安装（`RUSTUP_DIST_SERVER` / `RUSTUP_UPDATE_ROOT`）与 Cargo 依赖（`~/.cargo/config.toml`）已切换为 USTC 镜像，避免默认官方源卡顿。
- **当前约定/约束：** 零成本分发走 `kevin0123-lab/homebrew-tap`（含 `postflight xattr -cr` 兜底）；保留 `vite.config.ts` 中 `optimizeDeps.exclude: ['heic-to', 'heic-to/csp']`。

## 4. 未解决的阻塞点 / 待确认问题 (Blockers)
- 无构建或打包阻塞项；`release/Casks/photoborder.rb` 已填入 `kevin0123-lab` 与真实 `.dmg` SHA-256。

## 5. 下一步行动计划 (Next Steps)
1. 若本机后续安装 Homebrew，可运行 `brew tap kevin0123-lab/tap && brew install --cask photoborder` 做端到端安装抽检，并使用真实 `.heic` / `.hif` 样片验证桌面端 `sips` 解码与目录直出。
2. 后续迭代 `v1.0.1+` 时，打包新 `.dmg` 后运行 `./release/update-cask.sh` 并同步更新 `kevin0123-lab/homebrew-tap`。

## 6. 新会话必读文件索引 (Context Pointers)
- `src-tauri/src/lib.rs`（原生 `decode_heic` 与 `save_export_file` Rust 命令）
- `src-tauri/tauri.conf.json`（Tauri v2 应用配置、`withGlobalTauri` 与 `.dmg` 打包设置）
- `src/utils/tauriRuntime.ts`（前端零依赖 `window.__TAURI__` 桥接层）
- `release/Casks/photoborder.rb`（Homebrew Cask 发布配方）
