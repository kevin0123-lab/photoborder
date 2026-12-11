# PhotoBorder

纯本地运行的批量照片 EXIF 画廊边框工具（基于 Vite + React + TypeScript + Canvas 2D），所有图片解析与高清渲染均在浏览器本地完成，不上传服务器。

## 程序安装包：

- **macOS（Universal `arm64 + x86_64`）**：https://github.com/kevin0123-lab/photoborder/releases/download/v1.0.0/PhotoBorder_1.0.0_universal.dmg
  - Homebrew 安装：`brew tap kevin0123-lab/tap && brew install --cask photoborder`
- **Windows（64 位安装版 `.exe`）**：https://github.com/kevin0123-lab/photoborder/releases/download/v1.0.0/PhotoBorder_1.0.0_x64-setup.exe
- **Windows（免安装便携版 `.zip`）**：https://github.com/kevin0123-lab/photoborder/releases/download/v1.0.0/PhotoBorder_1.0.0_windows_x64_portable.zip
  - 首次运行若遇 Windows Defender SmartScreen 提示，点击「更多信息」→「仍要运行」即可。

如果不想安装 `.dmg` 或 `.exe` 程序包到电脑中，可以获取项目后在本地用浏览器启动：

## 本地Web快速启动

终端输入：

```bash
npm install
npm run dev
```

启动后浏览器会自动打开 `http://localhost:5173`。

## 已实现功能（M1）

- **1:1 画廊居中模板**：复刻四周窄白边 + 底部加宽信息栏 + 三段式居中排版（品牌矢量 Logo / 竖线分隔的参数行 / 摄影师署名），另附「经典分栏」「暗黑画廊」模板。
- **智能缺项降级**：任意参数缺失时自动隐藏对应字段与多余的 `|` 分隔符。
- **批量导入与双层编辑**：支持拖拽多图或文件夹，自动读取 EXIF 与匹配 13+ 常见相机品牌 Logo；支持一键将「署名 + 地点」应用到全部照片，并支持单张独立微调。
- **双通道高清导出**：Chrome / Edge / Arc 支持 File System Access API 直写本地文件夹（同名自动递增编号，不覆盖原片）；Safari 等浏览器自动降级为 ZIP 打包下载。
- **快捷操作**：`↑` / `↓` 切换队列照片，`⌘E` 导出当前，`⇧⌘E` 批量导出已选。

## 效果预览

导出效果：

![导出效果预览](<img/overview_grid.jpg>)

<br>

操作界面：

![操作界面 1](<img/ScreenShot_2026-12-10_112528_582@2x.png>)

<br>

![操作界面 2](<img/ScreenShot_2026-12-10_112836_981@2x.png>)
