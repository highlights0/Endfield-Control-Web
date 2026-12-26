# Endfield Control Web

终末地操作页面的独立网页预览。当前包括主菜单、角色资料与操作弹窗、四号谷地和武陵工业计划。

**当前是结构预览，尚未完成原版视觉还原。** 已收到九份根预制体明文 JSON，但其导出把对象引用替换为名称，完整身份和外部文件表尚未保留；84 份纹理对象也尚无实际 PNG。网页“资源状态”分别显示根文件是否提供、布局引用是否完整和图片数量。临时尺寸和样式并非原游戏实测值，账号数据未接入，研究、升级等提交按钮不可用。

背包、地图、技能图标不在导入与页面范围内。

## 启动

首次从已有明文资源生成本机数据：

```powershell
python -B tools/import_resources.py --source "E:/Linux/明日方舟终末地"
python -B serve.py
```

打开 <http://127.0.0.1:18880>。程序只提供本地静态网页。

已有明文 UI 导出目录可额外传入 `--ui-assets <目录>`。该目录应保留 `Assets/Beyond/...` 资产路径，或 `gameplay/ui/...` 路径，并包含 `*.prefab.json`、PNG 等实际文件。导入工具不解密资源，也不下载游戏文件。

原项目 `resources/game/supplemental/ui/manifest.json` 与 `{名称}/prefab.json` 也会被识别。检查其流文件和引用缺口可运行：

```powershell
python -B tools/audit_ui_exports.py --source "E:/Linux/明日方舟终末地"
```

检查只读现有明文 JSON，结果保存在本地 `local/ui-dependencies.json`。

生成数据与本机资产不提交到 Git。数据来源与当前边界见 [资源说明](resources.md)。

需要补充的文件见 [第一批缺失资源](missing-resources.md)；已知原始文件路径见 [需求清单](required-assets.json)。
