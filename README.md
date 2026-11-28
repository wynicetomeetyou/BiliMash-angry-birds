# BiliMash · 愤怒的小鸟风弹射

在 B 站首页挑选视频卡片，用折信和纸箭解开纸模型关卡。

[在 B 站观看 BiliMash 展示视频](https://www.bilibili.com/video/BV1WDxk6bEVD/)

## 下载与安装

在本仓库右侧 **Releases** 打开 `v1.0.1`，从 **Assets** 下载 `BiliMash-paper-launch-v1.0.1.zip`。安装 ZIP 含有扩展及运行素材，解压后即可加载。GitHub 自动生成的 `Source code (zip)` 供开发使用。

桌面 Chrome 120 或更新版本的具体操作见 [安装与操作](安装与操作.md)。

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
