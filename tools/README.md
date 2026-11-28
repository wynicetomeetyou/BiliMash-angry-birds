# 愤怒的小鸟风弹射的纸艺资源

绘图和合成脚本生成纸团、章怪、纸板、场景、界面图标与 WAV 音频。项目已收录生成结果，可以直接执行仓库的常规构建命令。

修改素材时，在仓库根目录运行以下命令。绘图依赖 Pillow，合成音频使用 Python 标准库。

```powershell
python -m pip install Pillow
python tools/make_assets.py
python tools/check_assets.py
```

`extension/media-index.json` 由生成脚本同步更新。渲染器以索引中的逻辑名称定位文件，四种纸团各有待发射、飞行和撞击样式，纸箭另有冲刺样式。验证脚本检查所需资源是否齐全，并解码每张 PNG 和每段 WAV。

画面采用暖色方格纸、紫墨轮廓和拼贴纸片。折信、旋片、纸箭、墨芯分别以信封、六角折片、尖头纸片和墨色块区分。章怪有普通、覆膜和主印章三种轮廓，受击后会出现划痕。
