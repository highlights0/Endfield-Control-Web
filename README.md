# Endfield Control Web

终末地操作页面的独立网页预览，范围为主 UI、快捷菜单、角色和两地工业计划。背包、地图、角色战斗技能图标不在范围内。

默认提供中文文字菜单，图片缺失不影响浏览：

- 角色：总览、等级与属性对比、默认武器、装备槽位、潜能材料、档案。
- 武器与装备：独立目录、名称搜索、星级/品级和部位筛选、详情。
- 工业计划：四号谷地与武陵的文字列表、阶段筛选、前置跳转和关系图。

**当前是本地资料模式，尚未连接游戏账号。** “应用为预览等级”只改变页面显示，刷新后重置；实际升级、换装和研究提交未接入。

九份预制体、84 张内嵌 PNG 和四份 TMP 字形配置另保留在布局参考页，不作为日常使用入口。共享图集与字体图集的缺失不再阻塞文字页面。

## 启动

```powershell
python -B tools/import_resources.py --source "E:/Linux/明日方舟终末地"
python -B serve.py
```

打开 <http://127.0.0.1:18880/#home> 使用文字菜单。预制体参考页位于 <http://127.0.0.1:18880/#native>。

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
