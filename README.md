# Endfield Control Web

终末地操作页面的独立网页预览，范围为主 UI、快捷菜单、角色和两地工业计划。背包、地图、角色战斗技能图标不在范围内。

九份根预制体的控件树和四份 TMP 字形配置已导入。“原版布局”可切换九个页面，显示实际层级、锚点、尺寸及明确配置的键鼠状态。**84 张内嵌纹理 PNG 已接入，仍缺外部共享图片和字体图集，尚未完成原版视觉还原。** 原生动画、动态列表和游戏账号操作未接入；字形配置用于排版度量，绘制仍用系统字体。

## 启动

```powershell
python -B tools/import_resources.py --source "E:/Linux/明日方舟终末地"
python -B serve.py
```

打开 <http://127.0.0.1:18880/#native> 查看预制体布局。主导航中的角色、工业计划另有静态资料浏览页，采用网页样式，不代表账号持有状态；升级、研究等提交按钮不可用。

导入器读取已有明文 JSON 和图片，不下载或解密游戏资源。当前自动识别：

- `resources/game/supplemental/ui/manifest.json` 和 `{名称}/prefab.json`。
- `resources/game/supplemental/ui/{名称}/textures/*.png`，通过同文件的 Texture2D 对象身份与 Sprite 引用连接。
- `resources/game/supplemental/ui/fonts/*.json` 的字形表。
- 现有 `supplemental/unity/` 明文导出中的脚本类型标签。

额外的已导出资产目录可用 `--ui-assets <目录>` 指定，需保留 `Assets/Beyond/...` 或 `gameplay/ui/...` 路径。输出与本机资产不提交到 Git。

依赖报告可单独刷新：

```powershell
python -B tools/audit_ui_exports.py --source "E:/Linux/明日方舟终末地"
```

结果位于 `local/ui-dependencies.json`。导入时另生成 `local/ui-external-dependencies.json`，按 CAB、目标对象 ID 和实际使用字段列出外部引用。引用格式及渲染边界见 [资源说明](resources.md)，仍缺少的文件见 [资源缺口](missing-resources.md)。
