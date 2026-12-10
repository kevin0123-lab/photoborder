cask "photoborder" do
  version "1.0.0"
  sha256 "f921992f55ee00cdc271c0218a3c4773ce916bffab4a5c56afcb4bea18b93d31"

  url "https://github.com/kevin0123-lab/photoborder/releases/download/v#{version}/PhotoBorder_#{version}_universal.dmg"
  name "PhotoBorder"
  desc "Local-first batch EXIF photo border and camera watermark studio"
  homepage "https://github.com/kevin0123-lab/photoborder"

  depends_on macos: ">= :big_sur"

  app "PhotoBorder.app"

  # 兜底清除隔离属性：即使安装时漏加 --no-quarantine 也能直接打开
  postflight do
    system_command "/usr/bin/xattr",
                   args: ["-cr", "#{appdir}/PhotoBorder.app"],
                   sudo: false
  end

  zap trash: [
    "~/Library/Application Support/com.photoborder.app",
    "~/Library/Caches/com.photoborder.app",
    "~/Library/Preferences/com.photoborder.app.plist",
    "~/Library/WebKit/com.photoborder.app",
  ]
end
