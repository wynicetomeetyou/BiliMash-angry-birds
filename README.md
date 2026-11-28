# BiliMash · 愤怒的小鸟风弹射

还记得玩《愤怒的小鸟》时，松手前总想再瞄一下吗？装上这个 Chrome 插件，就能在 B 站挑张视频封面当战场。拉开弹弓，把纸团弹出去，看看能掀翻几只躲在堡垒里的章怪。

**[下载 v1.0.1 安装 ZIP](https://github.com/wynicetomeetyou/BiliMash-angry-birds/releases/download/v1.0.1/BiliMash-angry-birds-v1.0.1.zip)** · [观看 B 站展示视频](https://www.bilibili.com/video/BV1WDxk6bEVD/)

## 安装

1. 下载上面的 ZIP 并全部解压。
2. 在桌面 Chrome 打开 `chrome://extensions`，开启「开发者模式」。
3. 点「加载已解压的扩展程序」，选含有 `manifest.json` 的文件夹。
4. 刷新 B 站页面，就可以照着下面的玩法试一局了。 [完整安装说明](安装与操作.md)

## 怎么玩

点右下角的「愤怒的小鸟风弹射」，选好关卡，再点一张视频封面。把弹射器上的纸团往后拖，瞄好了就松手。纸团还在空中时，可以按空格放技能。想回去看视频，按 Esc 就能退出并恢复页面。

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
