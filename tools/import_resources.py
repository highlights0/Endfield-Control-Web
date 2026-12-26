"""从现有明文资源构建 UI 结构预览数据；不解密、不联网。"""
import argparse
import json
import re
import shutil
from pathlib import Path
from audit_ui_exports import inspect_exports

ROOT = Path(__file__).resolve().parents[1]
PREFIX = 'Assets/Beyond/DynamicAssets/'
PANELS = {
    'MainHud': 'MainHud', 'QuickMenu': 'MainHud',
    'CharInfo': 'CharInfo', 'CharUpgrade': 'CharInfo',
    'CharInfoWeapon': 'CharInfo', 'CharInfoEquip': 'CharInfo',
    'CharInfoPotential': 'CharInfo', 'CharInfoProfile': 'CharInfo',
    'FacTechTree': 'FacTech', 'FacTechTreeInfo': 'FacTech',
    'FacTechTreeLayer': 'FacTech',
}


def read_json(path):
    return json.loads(path.read_text(encoding='utf-8'))


def write_json(path, data):
    path.parent.mkdir(parents=True, exist_ok=True)
    path.write_text(json.dumps(data, ensure_ascii=False, separators=(',', ':')), encoding='utf-8')


def clean(text):
    return re.sub(r'<[^>]*>', '', str(text or '')).replace('\\n', '\n')


def canonical(path):
    s = path.as_posix()
    low = s.lower()
    for marker in ['assets/beyond/', 'gameplay/ui/']:
        i = low.find(marker)
        if i >= 0:
            result = low[i:]
            if marker == 'gameplay/ui/':
                result = 'assets/beyond/dynamicassets/' + result
            return result.removesuffix('.json') if result.endswith('.prefab.json') else result
    return None


def ref_id(value, file=0):
    if not isinstance(value, dict) or not value.get('m_PathID'):
        return None
    external = value.get('m_FileID', 0)
    return f'{file}:{value["m_PathID"]}' if not external else f'external:{external}:{value["m_PathID"]}'


def convert_prefab(path):
    doc = read_json(path)
    objects = doc.get('objects', [])
    if not isinstance(objects, list):
        raise ValueError(f'不支持的预制体结构：{path}')
    names = {}
    transforms = {}
    components = {}
    for obj in objects:
        file = obj.get('file', 0)
        identity = f'{file}:{obj.get("path_id")}'
        data = obj.get('data', {})
        if obj.get('type') == 'GameObject':
            names[identity] = data.get('m_Name', obj.get('name', ''))
        owner = ref_id(data.get('m_GameObject'), file)
        if obj.get('type') in {'RectTransform', 'Transform'}:
            transforms[identity] = (owner, data)
        elif owner:
            components.setdefault(owner, []).append(obj)
    nodes = []
    for identity, (owner, data) in transforms.items():
        parent = ref_id(data.get('m_Father'), int(identity.split(':')[0]))
        node = {
            'id': identity, 'name': names.get(owner, ''), 'parent': parent,
            'rect': {k: data[k] for k in ['m_AnchorMin', 'm_AnchorMax', 'm_AnchoredPosition',
                    'm_SizeDelta', 'm_Pivot', 'm_LocalScale', 'm_LocalRotation'] if k in data},
            'components': [],
        }
        for component in components.get(owner, []):
            body = component.get('data', {})
            entry = {'type': component.get('class_name') or component.get('type')}
            entry['style'] = {k: body[k] for k in ['m_Text', 'm_text', 'm_Color', 'm_color',
                             'm_FontSize', 'm_fontSize', 'm_Spacing', 'm_Padding',
                             'm_ChildAlignment', 'm_Interactable'] if k in body}
            for key in ['m_Sprite', 'm_FontAsset', 'm_fontAsset', 'm_Font']:
                if key in body:
                    entry[key] = ref_id(body[key], component.get('file', 0))
            node['components'].append(entry)
        nodes.append(node)
    return {'name': doc.get('name'), 'nodes': nodes,
            'omitted_media_count': len(doc.get('omitted_media', [])),
            'unresolved_reference_count': len(doc.get('unresolved_references', []))}


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--source', type=Path, required=True)
    parser.add_argument('--ui-assets', type=Path)
    args = parser.parse_args()
    source = args.source.resolve()
    game = source / 'resources/game/EndfieldData'
    tables = game / 'TableCfg'
    cn = read_json(tables / 'I18nTextTable_CN.json')

    def text(value):
        if isinstance(value, dict):
            return clean(value.get('text') or cn.get(str(value.get('id')), ''))
        return clean(value)

    def table(name):
        return read_json(tables / f'{name}.json')

    item_table = table('ItemTable')

    def item(id):
        row = item_table.get(id, {})
        return {'id': id, 'name': text(row.get('name')) or id, 'rarity': row.get('rarity'),
                'description': text(row.get('desc')), 'icon_ref': row.get('iconId')}

    professions = table('CharProfessionTable')
    attribute_meta = table('AttributeShowConfigTable')
    potentials = table('CharacterPotentialTable')
    attribute_labels = {}
    for key, row in attribute_meta.items():
        base_entry = next((v for v in row.get('list', []) if v.get('attributeModifier') == 9), None)
        label = text(base_entry.get('name')) if base_entry else ''
        if label:
            attribute_labels[str(key)] = label
    characters = []
    for id, row in table('CharacterTable').items():
        levels = []
        for entry in row.get('attributes', []):
            attrs = {str(a['attrType']): a['attrValue'] for a in entry.get('Attribute', {}).get('attrs', [])}
            levels.append({'level': attrs.get('0'), 'break_stage': entry.get('breakStage'), 'attributes': attrs})
        profession = professions.get(str(row.get('profession')), {})
        characters.append({
            'id': id, 'name': text(row.get('name')) or id, 'english_name': row.get('engName'),
            'department': row.get('department'), 'rarity': row.get('rarity'),
            'element': row.get('charTypeId'), 'profession': text(profession.get('name')),
            'default_weapon': row.get('defaultWeaponId'), 'levels': levels,
            'profile': [{'title': text(r.get('recordTitle')), 'text': text(r.get('recordDesc'))}
                        for r in row.get('profileRecord', [])],
            'potential': [{'level': r['level'], 'name': text(r['name']),
                           'items': [{**item(item_id), 'count': count} for item_id, count in zip(r['itemIds'], r['itemCnts'])]}
                          for r in potentials.get(id, {}).get('potentialUnlockBundle', [])],
        })
    weapons = {id: {**item(id), 'max_level': row.get('maxLv'), 'rarity': row.get('rarity')}
               for id, row in table('WeaponBasicTable').items()}
    equipment = [{**item(id), 'min_level': row.get('minWearLv'), 'part': row.get('partType')}
                 for id, row in table('EquipTable').items()]
    groups = []
    for id, row in table('FacSTTGroupTable').items():
        groups.append({'id': id, 'name': text(row['groupName']), 'description': text(row['desc']),
                       'categories': row['categoryIds'], 'layers': row['layerIds'], 'nodes': row['techIds'],
                       'spacing_x': row['internalSpacingX'], 'spacing_y': row['internalSpacingY'],
                       'category_padding': row['categoryPadding'], 'layer_padding': row['layerPadding'],
                       'point_name': item(row['costPointType'])['name']})
    categories = {id: {'id': id, 'name': text(row['name']), 'order': row['order'],
                       'start_x': row['startPosX'], 'default_hidden': row.get('defaultHidden', False)}
                  for id, row in table('FacSTTCategoryTable').items()}
    layers = {id: {'id': id, 'name': text(row['name']), 'order': row['order'],
                   'start_y': row['startPosY'], 'default_hidden': row.get('isTBD', False)}
              for id, row in table('FacSTTLayerTable').items()}
    nodes = {id: {'id': id, 'name': text(row['name']), 'description': text(row['desc']),
                 'unlock_description': text(row['unlockDesc']), 'group': row['groupId'],
                 'category': row['category'], 'layer': row['layer'], 'position': row['uiPos'],
                 'prerequisites': row['preNode'], 'cost_points': row['costPointCount'],
                 'cost_items': [{**item(c['costItemId']), 'count': c['costItemCount']} for c in row['costItems']],
                 'default_hidden': row.get('defaultHidden', False), 'icon_ref': row.get('icon')}
             for id, row in table('FacSTTNodeTable').items()}
    lua = game / 'LuaScripts'
    panel_text = (lua / 'UI/Panels/PanelConfig.lua').read_text(encoding='utf-8')
    asset_paths = set(read_json(game / 'ExtendData/Main/StringPathHash.json').values())
    listed = {p.lower() for p in asset_paths if isinstance(p, str)}
    exported = {}
    received = {}
    roots = [source / 'resources/game/supplemental']
    if args.ui_assets:
        roots.append(args.ui_assets.resolve())
    for root in roots:
        if not root.is_dir():
            raise ValueError(f'明文资源目录不存在：{root}')
        for path in root.rglob('*.prefab.json'):
            key = canonical(path.relative_to(root))
            if key:
                exported[key] = path
        ui_export = root / 'ui'
        for row in inspect_exports(ui_export)['panels']:
            if row.get('path'):
                received[row['path'].lower()] = row
    panels = []
    for name, default_folder in PANELS.items():
        match = re.search(r'^    ' + re.escape(name) + r'\s*=\s*\{(.*?)^    \},?', panel_text, re.M | re.S)
        if not match:
            continue
        folder_match = re.search(r'folder\s*=\s*"([^"]+)"', match[1])
        folder = folder_match[1] if folder_match else default_folder
        base = f'{PREFIX}Gameplay/UI/Prefabs/{folder}/{name}Panel'
        candidates = [base + '_PC.prefab', base + '.prefab']
        available = next((exported[p.lower()] for p in candidates if p.lower() in exported), None)
        record = {'name': name, 'folder': folder, 'candidates': candidates,
                  'listed': [p for p in candidates if p.lower() in listed],
                  'layout_available': available is not None, 'layout': None,
                  'source': 'LuaScripts/UI/Panels/PanelConfig.lua'}
        supplied = next((received[p.lower()] for p in candidates if p.lower() in received), None)
        record['source_file_present'] = bool(available or supplied)
        if supplied:
            record['supplied_file'] = supplied['file']
            record['source_format'] = supplied['format']
            record['import_issues'] = supplied.get('issues', [])
            record['ambiguous_reference_uses'] = supplied.get('ambiguous_reference_uses', 0)
        if available:
            layout = convert_prefab(available)
            dest = ROOT / f'web/data/layouts/{name}.json'
            write_json(dest, layout)
            record.update(layout=f'data/layouts/{name}.json', node_count=len(layout['nodes']),
                          omitted_media_count=layout['omitted_media_count'])
        panels.append(record)
    # 只复制相关 UI 纹理：排除技能、地图与背包，避免整份游戏资产进入网页。
    media_count = 0
    for root in roots:
        for path in root.rglob('*'):
            if not path.is_file() or path.suffix.lower() not in {'.png', '.jpg', '.webp', '.ttf', '.otf'}:
                continue
            key = canonical(path.relative_to(root))
            if not key or '/ui/' not in key or any(word in key for word in ['/skillicon/', '/map/', '/inventory/']):
                continue
            if not any(word in key for word in ['/mainhud/', '/charinfo/', '/factech/', '/characterportrait/',
                                               '/charicon/', '/charroundicon/', '/common/', '/fonts/']):
                continue
            relative = key.split('/ui/', 1)[1]
            dest = ROOT / 'web/assets' / relative
            dest.parent.mkdir(parents=True, exist_ok=True)
            shutil.copyfile(path, dest)
            media_count += 1
    catalog = {'characters': characters, 'attribute_labels': attribute_labels,
               'weapons': weapons, 'equipment': equipment,
               'industry': {'groups': groups, 'categories': categories, 'layers': layers, 'nodes': nodes},
               'coverage': {'panels': panels, 'media_count': media_count,
                            'source_page_count': sum(p['source_file_present'] for p in panels),
                            'visual_status': 'structure_preview',
                            'source_mode': 'existing_plaintext_only',
                            'sources': ['CharacterTable', 'ItemTable', 'WeaponBasicTable', 'EquipTable',
                                        'FacSTTGroupTable', 'FacSTTCategoryTable', 'FacSTTLayerTable',
                                        'FacSTTNodeTable', 'I18nTextTable_CN']}}
    write_json(ROOT / 'web/data/catalog.json', catalog)
    print(json.dumps({'characters': len(characters), 'industry_nodes': len(nodes),
                      'panels': len(panels), 'available_layouts': sum(p['layout_available'] for p in panels),
                      'media_files': media_count, 'visual_status': 'structure_preview'}, ensure_ascii=False))


if __name__ == '__main__':
    main()
