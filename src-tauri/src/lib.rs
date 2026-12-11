use std::fs;
use std::path::{Path, PathBuf};
use std::process::Command;
use std::sync::atomic::{AtomicU64, Ordering};
use std::time::{SystemTime, UNIX_EPOCH};
use tauri::ipc::{InvokeBody, Request, Response};

static TEMP_SEQ: AtomicU64 = AtomicU64::new(0);
const MAX_HEIC_BYTES: usize = 150 * 1024 * 1024; // 150MB，兼容 48MP / ProRAW HEIC

fn percent_decode(input: &str) -> String {
    let bytes = input.as_bytes();
    let mut out = Vec::with_capacity(bytes.len());
    let mut i = 0;
    while i < bytes.len() {
        if bytes[i] == b'%' && i + 2 < bytes.len() {
            let hi = (bytes[i + 1] as char).to_digit(16);
            let lo = (bytes[i + 2] as char).to_digit(16);
            if let (Some(h), Some(l)) = (hi, lo) {
                out.push(((h << 4) | l) as u8);
                i += 3;
                continue;
            }
        }
        out.push(bytes[i]);
        i += 1;
    }
    String::from_utf8_lossy(&out).into_owned()
}

fn header_string(request: &Request<'_>, name: &str) -> Option<String> {
    request
        .headers()
        .get(name)
        .and_then(|v| v.to_str().ok())
        .map(percent_decode)
        .filter(|s| !s.is_empty())
}

fn sanitize_heic_ext(filename: &str) -> &'static str {
    let lower = filename.to_ascii_lowercase();
    if lower.ends_with(".heif") {
        ".heif"
    } else if lower.ends_with(".hif") {
        ".hif"
    } else {
        ".heic"
    }
}

fn sanitize_filename(name: &str) -> String {
    let cleaned: String = name
        .chars()
        .map(|c| match c {
            '\\' | '/' | ':' | '*' | '?' | '"' | '<' | '>' | '|' => '_',
            _ => c,
        })
        .collect();
    let trimmed = cleaned.trim();
    if trimmed.is_empty() {
        "photo.jpg".to_string()
    } else {
        trimmed.to_string()
    }
}

fn unique_path_in_dir(dir: &Path, desired_filename: &str) -> PathBuf {
    let safe_name = sanitize_filename(desired_filename);
    let candidate = dir.join(&safe_name);
    if !candidate.exists() {
        return candidate;
    }

    let (stem, ext) = match safe_name.rfind('.') {
        Some(idx) if idx > 0 => (&safe_name[..idx], &safe_name[idx..]),
        _ => (safe_name.as_str(), ""),
    };

    for counter in 1..10_000u32 {
        let next = dir.join(format!("{stem}_{counter}{ext}"));
        if !next.exists() {
            return next;
        }
    }

    let ts = SystemTime::now()
        .duration_since(UNIX_EPOCH)
        .map(|d| d.as_millis())
        .unwrap_or(0);
    dir.join(format!("{stem}_{ts}{ext}"))
}

/// 使用 macOS 原生 `/usr/bin/sips`（ImageIO）将复杂 HEIC/HEIF 解码为高质量 JPEG。
/// 接收原始二进制请求体，返回原始 JPEG 字节流，避免 JSON/Base64 膨胀。
#[tauri::command]
async fn decode_heic(request: Request<'_>) -> Result<Response, String> {
    if !cfg!(target_os = "macos") {
        return Err("Windows 暂不支持系统原生深度 HEIC 解码，请先转为 JPG/PNG 后导入".to_string());
    }

    let bytes = match request.body() {
        InvokeBody::Raw(data) => data.clone(),
        _ => return Err("无效的图像二进制请求体".to_string()),
    };

    if bytes.is_empty() {
        return Err("空的图像数据".to_string());
    }
    if bytes.len() > MAX_HEIC_BYTES {
        return Err("文件体积超过 150MB 限制".to_string());
    }

    let filename = header_string(&request, "x-filename").unwrap_or_else(|| "photo.heic".to_string());
    let ext = sanitize_heic_ext(&filename);

    let jpeg_bytes = tauri::async_runtime::spawn_blocking(move || -> Result<Vec<u8>, String> {
        let seq = TEMP_SEQ.fetch_add(1, Ordering::Relaxed);
        let ts = SystemTime::now()
            .duration_since(UNIX_EPOCH)
            .map(|d| d.as_nanos())
            .unwrap_or(0);
        let pid = std::process::id();

        let temp_dir = std::env::temp_dir();
        let input_path = temp_dir.join(format!("photoborder-{pid}-{ts}-{seq}{ext}"));
        let output_path = temp_dir.join(format!("photoborder-{pid}-{ts}-{seq}.jpg"));

        let result = (|| -> Result<Vec<u8>, String> {
            fs::write(&input_path, &bytes).map_err(|e| format!("写入临时 HEIC 失败: {e}"))?;

            let output = Command::new("/usr/bin/sips")
                .args([
                    "-s",
                    "format",
                    "jpeg",
                    "-s",
                    "formatOptions",
                    "96",
                ])
                .arg(&input_path)
                .arg("--out")
                .arg(&output_path)
                .output()
                .map_err(|e| format!("调用 macOS sips 失败: {e}"))?;

            if !output.status.success() {
                let stderr = String::from_utf8_lossy(&output.stderr).trim().to_string();
                return Err(format!(
                    "macOS 原生解码失败: {}",
                    if stderr.is_empty() { "sips 返回非零状态" } else { &stderr }
                ));
            }

            fs::read(&output_path).map_err(|e| format!("读取解码结果失败: {e}"))
        })();

        let _ = fs::remove_file(&input_path);
        let _ = fs::remove_file(&output_path);
        result
    })
    .await
    .map_err(|e| format!("HEIC 解码后台任务异常: {e}"))??;

    Ok(Response::new(jpeg_bytes))
}

/// 将前端渲染好的导出图像二进制直接写入本地磁盘：
/// - 若提供 `x-export-path`，直接写入该目标文件路径（单张导出）
/// - 若提供 `x-export-dir` + `x-export-filename`，自动检测同名并递增编号写入（批量目录直出）
#[tauri::command]
async fn save_export_file(request: Request<'_>) -> Result<String, String> {
    let bytes = match request.body() {
        InvokeBody::Raw(data) => data.clone(),
        _ => return Err("无效的导出文件二进制请求体".to_string()),
    };

    let target_path = if let Some(exact_path) = header_string(&request, "x-export-path") {
        PathBuf::from(exact_path)
    } else if let (Some(dir), Some(filename)) = (
        header_string(&request, "x-export-dir"),
        header_string(&request, "x-export-filename"),
    ) {
        unique_path_in_dir(Path::new(&dir), &filename)
    } else {
        return Err("缺少导出目标路径参数".to_string());
    };

    tauri::async_runtime::spawn_blocking(move || -> Result<String, String> {
        if let Some(parent) = target_path.parent() {
            if !parent.exists() {
                fs::create_dir_all(parent).map_err(|e| format!("创建导出目录失败: {e}"))?;
            }
        }
        fs::write(&target_path, &bytes).map_err(|e| format!("写入导出文件失败: {e}"))?;
        Ok(target_path.to_string_lossy().into_owned())
    })
    .await
    .map_err(|e| format!("写入导出文件后台任务异常: {e}"))?
}

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    tauri::Builder::default()
        .plugin(tauri_plugin_dialog::init())
        .invoke_handler(tauri::generate_handler![decode_heic, save_export_file])
        .run(tauri::generate_context!())
        .expect("error while running PhotoBorder Tauri application");
}
