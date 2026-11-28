# BiliMash · 愤怒的小鸟风弹射

参考《愤怒的小鸟》的玩法，做成了 B 站桌面网页上的 Chrome 扩展。选一张封面当战场，拉动弹弓射出纸团，击倒堡垒里的章怪。

**[下载 v1.0.1 安装 ZIP](https://github.com/wynicetomeetyou/BiliMash-angry-birds/releases/download/v1.0.1/BiliMash-angry-birds-v1.0.1.zip)** · [观看 B 站展示视频](https://www.bilibili.com/video/BV1WDxk6bEVD/)

## 安装

1. 下载上面的 ZIP 并全部解压。
2. 在桌面 Chrome 打开 `chrome://extensions`，开启「开发者模式」。
3. 点「加载已解压的扩展程序」，选含有 `manifest.json` 的文件夹。
4. 刷新 B 站页面，再按下面的玩法说明开始。 [完整安装说明](安装与操作.md)

## 怎么玩

点右下角「愤怒的小鸟风弹射」，选择关卡后点击一个视频封面，拖动弹射器上的纸团并松手。纸团飞行时可按空格用技能。Esc 退出并恢复页面。

## 从源码构建

使用 Node.js 24 或更新版本，在仓库目录运行以下命令。运行素材在 `extension/`，构建输出为可加载的 `dist/extension`。

```powershell
npm ci
npm run check
npm run build
```

纸艺精灵和声音的生成脚本在 `tools/`，需要 Python 和 Pillow。

## 许可证

项目原创代码、美术、模型和合成音频采用 MIT，署名 `BiliMash contributors`。第三方代码、工具图标与依赖按其原许可提供。本项目为面向 B 站网页的非官方扩展。 [项目许可证](LICENSE) · [第三方声明](THIRD_PARTY_NOTICES.md)
