# BiliMash · 愤怒的小鸟风弹射

还记得玩《愤怒的小鸟》时，松手前总想再瞄一下吗？挑张 B 站视频封面当战场。拉开弹弓，让小鸟把藏在堡垒里的猪打下来。

**[下载原样安装 ZIP（v0.8.3）](https://github.com/wynicetomeetyou/BiliMash-angry-birds/releases/download/v0.8.3-original/BiliMash-angry-birds-v0.8.3.zip)** · [观看 B 站展示视频](https://www.bilibili.com/video/BV1WDxk6bEVD/)

## 安装

1. 下载上面的 ZIP 并全部解压。
2. 在桌面 Chrome 地址栏打开 `chrome://extensions`，开启「开发者模式」。
3. 点「加载已解压的扩展程序」，选直接含有 `manifest.json` 的文件夹。
4. 打开或刷新 B 站。

## 怎么玩

打开 B 站首页，点右下角的游戏入口，选好关卡再点一张视频封面。把弹弓上的小鸟往后拉，瞄好了就松手。蓝鸟、黄鸟和黑鸟飞在空中时可以按空格放技能。想回去看视频，按 Esc 或点「退出」。

## 从源码构建

下面的步骤用于构建本仓库的 v1.0.1 源码。如果你想玩原样版，直接用上面的安装 ZIP。

使用 Node.js 24 或更新版本，在仓库目录运行以下命令。运行素材在 `extension/`，构建输出为可加载的 `dist/extension`。

```powershell
npm ci
npm run check
npm run build
```

纸艺精灵和声音的生成脚本在 `tools/`，需要 Python 和 Pillow。

## 许可证

项目原创代码、美术、模型和合成音频采用 MIT，署名 `BiliMash contributors`。第三方代码、工具图标与依赖按其原许可提供。本项目为面向 B 站网页的非官方扩展。 [项目许可证](LICENSE) · [第三方声明](THIRD_PARTY_NOTICES.md)
