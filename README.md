# AutoEnglish Copilot
**for WE Learn · 大学英语智能学习助手**

[下载 Windows x64 便携版](https://github.com/xpzmskmkt/AutoEnglish-Copilot/releases/latest) · [使用指南](QUICKSTART.md) · [反馈问题](https://github.com/xpzmskmkt/AutoEnglish-Copilot/issues)

## v1.0.4 更新

- 改进 Unit 8 媒体识别，等待慢加载播放器，排除隐藏空播放器干扰。
- 媒体和页面加载故障单独计数，与普通失败各有每日 3 次限额。保留已有进度。
- 改进问答题、选词和关联材料识别，优化目录加载、重试提示与任务统计。

## v1.0.3 更新

- 兼容旧版加密费用记录，修复日期格式导致的连续调用中断。AI 设置中心可按服务商调整每日预算。
- 改进填空与选词控件识别。媒体播放超时或中断时保留待处理，目录标记不明确时显示未核实。
- 已有一键更新入口的用户可在任务结束后点击「关于 → 一键更新」。没有入口时请下载完整便携包。

## 开始使用

1. 在发行页下载 `AutoEnglish-Copilot-v1.0.4-win64.zip`，完整解压到新的可写目录。无需安装 Node.js 或 Python。
2. 运行 `AutoEnglish.exe`。请保留同目录中的命令行和托盘程序。首次启动可以先查看引导和设置。
3. 如需迁移旧数据，请先退出旧版，保留原目录，按[迁移说明](QUICKSTART.md)操作。关闭窗口后程序仍可能在托盘运行。

## 功能与数据

- 普通和高级模式，支持课程目录、进度核对、中断恢复和本地资料库。平台完成标记和分数分别显示。
- 可选 DeepSeek、千问和 OpenAI 官方 API。使用自己的密钥。手动讲解供自行判断，授权信任后可能自动采用回答并提交。请遵守课程要求，核对任务范围及授权。
- 本地保存设置和学习记录，使用 Windows 用户级加密保护密钥。无遥测，不自动检查更新。任务结束后点击「关于 → 一键更新」，程序会从 GitHub 下载更高版本的正式包，校验后备份程序文件至 .aec-update-*/previous 并重启，保留本地数据。旧版没有按钮时请先手动下载新版。课程操作需要联网。使用 AI 时会向所选服务商发送题干和选项，可能产生费用。
- 反馈时请移除个人信息。请勿公开运行目录、登录信息、题库、密钥或原始日志。

## 从源码构建

在 Windows x64 上准备 Node.js 22.13 或更高版本、Python 3、Edge 和 .NET Framework 4.x 编译器。在仓库根目录运行以下命令。

```powershell
npm.cmd ci --ignore-scripts
npm.cmd test
npm.cmd run test:edge
npm.cmd run build
npm.cmd run portable
```

产物位于 `dist`。打包过程会验证基础二进制和清单。首次构建可能需要下载依赖与运行时。

## 项目负责人及主要开发者

[@xpzmskmkt](https://github.com/xpzmskmkt)

本项目基于原有的AutoLearn v2.2进行重构开发

2026-12-18 发布 v1.0.0，重构界面，新增本地加密、数据迁移、资料库和多服务商 AI 设置。

### AI 辅助开发与审核

* GPT-6.3 Astra
* Claude Fable 5.2
* Gemini Neon&Carbon
* DeepSeek v4.1flash1214

项目负责人负责开发决策与版本发布。

## 许可证

[GPL-3.0-only](LICENSE) · [第三方许可与声明](THIRD-PARTY-NOTICES.txt)
