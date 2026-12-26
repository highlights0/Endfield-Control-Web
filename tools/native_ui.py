"""将已有明文 Unity UI 对象图编译成浏览器布局数据。"""
from collections import Counter
import copy
import json


def pointer(value, file=0):
    if not isinstance(value, dict) or str(value.get('m_PathID', 0)) == '0':
        return None
    external = int(value.get('m_FileID', 0))
    return f'{file}:{value["m_PathID"]}' if external == 0 else f'external:{file}:{external}:{value["m_PathID"]}'


def safe_numbers(value):
    if isinstance(value, dict):
        return {key: safe_numbers(item) for key, item in value.items()}
    if isinstance(value, (list, tuple)):
        return [safe_numbers(item) for item in value]
    if isinstance(value, int) and abs(value) > 9007199254740991:
        return str(value)
    return value


def file_externals(doc, file=0):
    if 'externals' in doc:
        return {int(row['file_id']): row['path'] for row in doc['externals']}
    record = next((f for f in doc.get('files', []) if f['id'] == file), {})
    return {i+1: path for i, path in enumerate(record.get('externals', []))}


def script_key(doc, obj):
    script = obj.get('data', {}).get('m_Script', {})
    external = file_externals(doc, obj.get('file', 0)).get(int(script.get('m_FileID', 0)))
    return (external.casefold(), str(script['m_PathID'])) if external else None


def build_script_registry(directory):
    result = {}
    for path in directory.rglob('*.prefab.json'):
        doc = json.loads(path.read_text(encoding='utf-8'))
        if not isinstance(doc, dict):
            continue
        for obj in doc.get('objects', []):
            if obj.get('type') != 'MonoBehaviour' or not obj.get('class_name'):
                continue
            key = script_key(doc, obj)
            if key:
                if key in result and result[key] != obj['class_name']:
                    raise ValueError(f'同一脚本引用具有冲突类型：{key}')
                result[key] = obj['class_name']
    return result


def validate_document(doc):
    objects = doc.get('objects', [])
    ids = {(int(o.get('file', 0)), str(o['path_id'])) for o in objects}
    local_missing, external_missing = [], []

    def visit(value, file):
        if isinstance(value, dict):
            if 'm_FileID' in value and 'm_PathID' in value:
                target = str(value['m_PathID'])
                index = int(value['m_FileID'])
                if target != '0':
                    if index == 0 and (file, target) not in ids:
                        local_missing.append(f'{file}:{target}')
                    elif index and index not in file_externals(doc, file):
                        external_missing.append(f'{file}:{index}:{target}')
            else:
                for child in value.values():
                    visit(child, file)
        elif isinstance(value, list):
            for child in value:
                visit(child, file)
    for obj in objects:
        visit(obj.get('data', {}), int(obj.get('file', 0)))
    return {'objects': len(objects), 'duplicate_ids': len(objects)-len(ids),
            'missing_local_references': sorted(set(local_missing)),
            'missing_external_file_entries': sorted(set(external_missing))}


def apply_pc_states(objects):
    """枚举来自本地 dump 的 Beyond.UI.UIState；只消费明确指定的键鼠状态。"""
    by_id = {f'{o.get("file", 0)}:{o["path_id"]}': o for o in objects}
    applied, unsupported, visited = [], [], set()

    def target(desc, key, file):
        return by_id.get(pointer(desc.get(key), file))

    def state(ref, name, file):
        identity = pointer(ref, file)
        if (identity, name) in visited:
            return
        visited.add((identity, name))
        obj = by_id.get(identity)
        chosen = next((s for s in obj['data'].get('states', []) if s['stateName'] == name), None) if obj else None
        if not chosen:
            unsupported.append({'state': name, 'reason': 'state_not_found', 'target': identity})
            return
        applied.append({'target': identity, 'state': name})
        for desc in chosen.get('descriptions', []):
            kind = desc['targetType']
            mapping = {0:'gameObject', 2:'image', 3:'text', 4:'rectTransform', 5:'button',
                       6:'canvasGroup', 9:'layoutElement', 10:'component', 11:'graphic',
                       12:'layoutGroup', 14:'gridLayoutGroup', 15:'selectable', 16:'transform'}
            if kind == 8:
                state(desc['uiStateController'], desc['stateName'], file)
                continue
            obj = target(desc, mapping.get(kind, ''), file)
            if not obj:
                if kind not in {1, 7}:  # 原生动画不属于静态布局求解。
                    unsupported.append({'state': name, 'reason': 'target_unavailable', 'type': kind})
                continue
            body = obj['data']
            if kind == 0:
                body['m_IsActive'] = bool(desc['gameObjectIsActive'])
            elif kind in {5, 15}:
                body['m_Interactable'] = bool(desc['buttonInteractable' if kind == 5 else 'selectableInteractable'])
            elif kind == 10:
                body['m_Enabled'] = bool(desc['componentIsEnabled'])
            elif kind == 2:
                action = desc['imageImpact']
                key = {0:'m_Enabled', 1:'m_Sprite', 2:'m_Color'}.get(action)
                if key:
                    body[key] = copy.deepcopy(desc[{0:'imageEnabled', 1:'imageSetSprite', 2:'imageSetColor'}[action]])
            elif kind == 3:
                action = desc['textImpact']
                pair = {0:('m_fontColor','textColor'), 1:('_textId','textId'), 2:('m_fontSize','textFontSize'),
                        3:('m_HorizontalAlignment','textHorizontalAlignment'), 4:('m_fontSizeMax','textMaxFontSize'),
                        5:('maxSize','textMaxSize'), 6:('minSize','textMinSize')}.get(action)
                if pair:
                    body[pair[0]] = copy.deepcopy(desc[pair[1]])
            elif kind == 6:
                pair = {0:('m_Alpha','canvasGroupAlpha'), 1:('m_Interactable','canvasGroupInteractable')}.get(desc['canvasGroupImpactType'])
                if pair:
                    body[pair[0]] = desc[pair[1]]
            elif kind == 4:
                action = desc['rectTransformImpactType']
                pair = {0:('m_AnchoredPosition','rectTransformPosition'), 1:('m_SizeDelta','rectTransformSize'),
                        3:('m_LocalScale','rectTransformScale'), 11:('m_Pivot','rectTransformPivot')}.get(action)
                if pair:
                    body[pair[0]] = copy.deepcopy(desc[pair[1]])
                elif action in {4, 5}:
                    body['_previewWidth' if action == 4 else '_previewHeight'] = desc['rectTransformWidth' if action == 4 else 'rectTransformHeight']
                elif action == 10:
                    body['m_AnchorMin'], body['m_AnchorMax'] = copy.deepcopy(desc['rectTransformAnchorMin']), copy.deepcopy(desc['rectTransformAnchorMax'])
                elif action in {6, 7, 8, 9}:
                    size = body['m_SizeDelta']; pos = body['m_AnchoredPosition']; pivot = body['m_Pivot']
                    axis = 'y' if action in {6, 7} else 'x'
                    lower = pos[axis] - size[axis]*pivot[axis]
                    upper = pos[axis] + size[axis]*(1-pivot[axis])
                    if action in {6, 9}:
                        upper = -desc['rectTransformTop' if action == 6 else 'rectTransformRight']
                    else:
                        lower = desc['rectTransformBottom' if action == 7 else 'rectTransformLeft']
                    size[axis] = upper-lower
                    pos[axis] = lower+size[axis]*pivot[axis]
                elif action == 2:
                    body['_previewRotation'] = copy.deepcopy(desc['rectTransformRotation'])
            elif kind == 9:
                keys = ['PreferredWidth','PreferredHeight','MinWidth','MinHeight','FlexibleWidth','FlexibleHeight']
                suffix = keys[desc['layoutElementImpactType']]
                body['m_'+suffix] = desc['layoutElement'+suffix]
            elif kind == 12:
                action = desc['layoutGroupImpactType']
                suffixes = {0:['Padding'], 1:['Spacing'], 2:['ChildAlignment'], 3:['ReverseArrangement'],
                            4:['ChildControlWidth','ChildControlHeight'], 5:['ChildScaleWidth','ChildScaleHeight'],
                            6:['ChildForceExpandWidth','ChildForceExpandHeight']}.get(action, [])
                for suffix in suffixes:
                    body['m_'+suffix] = copy.deepcopy(desc['layoutGroup'+suffix])
            elif kind == 14:
                suffix = ['Padding','Spacing','CellSize','ConstraintCount'][desc['gridLayoutGroupImpactType']]
                body['m_'+suffix] = copy.deepcopy(desc['gridLayoutGroup'+suffix])
            elif kind == 16:
                action = desc['transformImpactType']
                pair = {0:('m_LocalPosition','transformPosition'), 2:('m_LocalScale','transformScale')}.get(action)
                if pair:
                    body[pair[0]] = copy.deepcopy(desc[pair[1]])
    for obj in objects:
        for config in obj['data'].get('styleConfigs', []):
            if config.get('inputValidType') == 2:
                for setting in config.get('stateConfigs', []):
                    state(setting['stateController'], setting['stateName'], obj.get('file', 0))
    return {'applied': applied, 'unsupported': unsupported}


def compile_layout(doc, registry=None, translations=None):
    registry, translations = registry or {}, translations or {}
    objects = copy.deepcopy(doc['objects'])
    checks = validate_document(doc)
    if checks['duplicate_ids']:
        raise ValueError('存在重复对象身份')
    pc_states = apply_pc_states(objects)
    by_id = {f'{o.get("file", 0)}:{o["path_id"]}': o for o in objects}
    transforms, by_go, components = {}, {}, {}
    for obj in objects:
        identity = f'{obj.get("file", 0)}:{obj["path_id"]}'
        owner = pointer(obj['data'].get('m_GameObject'), obj.get('file', 0))
        if obj['type'] in {'RectTransform', 'Transform'}:
            transforms[identity] = obj
            by_go[owner] = identity
        elif owner:
            components.setdefault(owner, []).append(obj)
    roots = [id for id, o in transforms.items() if not pointer(o['data'].get('m_Father'), o.get('file', 0))]
    asset_root = None
    if isinstance(doc.get('root'), dict):
        r = doc['root']
        asset_root = by_go.get(f'{r.get("file",0)}:{r.get("path_id")}')
    for obj in objects:
        if obj['type'] == 'AssetBundle':
            for path, entry in obj['data'].get('m_Container', []):
                if str(path).casefold() == str(doc.get('asset_path', '')).casefold():
                    asset_root = by_go.get(pointer(entry.get('asset'), obj.get('file', 0)))
    if not asset_root and len(roots) == 1:
        asset_root = roots[0]
    nodes = []
    root_bindings, numeric_config = {}, {}
    unknown = Counter()

    def add_bindings(settings, prefix='', ancestors=(), file=0):
        refs = settings.get('refDict', {})
        for key, value in zip(refs.get('_keys', []), refs.get('_values', [])):
            target = pointer(value, file)
            target_obj = by_id.get(target)
            target_go = pointer(target_obj['data'].get('m_GameObject'), target_obj.get('file', file)) if target_obj else None
            if target_obj and target_obj['type'] == 'GameObject':
                target_go = target
            node_id = target if target in transforms else by_go.get(target_go)
            path = prefix+key
            root_bindings[path] = {'object': target, 'node': node_id}
            if target_go and target_go not in ancestors:
                children = [target_obj] if target_obj and 'refDict' in target_obj['data'] else components.get(target_go, [])
                for child in children:
                    if child and 'refDict' in child['data']:
                        add_bindings(child['data'], path+'.', ancestors+(target_go,), child.get('file', file))
    for identity, obj in transforms.items():
        body, file = obj['data'], obj.get('file', 0)
        owner = pointer(body.get('m_GameObject'), file)
        go = by_id.get(owner, {'data':{}})
        node = {'id': identity, 'name': go['data'].get('m_Name', ''), 'owner': owner,
                'parent': pointer(body.get('m_Father'), file),
                'children': [pointer(c, file) for c in body.get('m_Children', [])],
                'active': bool(go['data'].get('m_IsActive', True)), 'rect': safe_numbers(body),
                'components': []}
        for component in components.get(owner, []):
            settings = copy.deepcopy(component['data'])
            cls = component.get('class_name') or registry.get(script_key(doc, component)) or component['type']
            if cls == 'MonoBehaviour':
                unknown[str(settings.get('m_Script'))] += 1
            if '_textId' in settings:
                settings['_resolvedText'] = translations.get(str(settings['_textId']), settings.get('m_text', ''))
            entry = {'id': f'{component.get("file",0)}:{component["path_id"]}', 'type': cls,
                     'data': safe_numbers(settings)}
            node['components'].append(entry)
            if identity in roots and 'refDict' in settings:
                add_bindings(settings, ancestors=(owner,), file=file)
            if identity in roots and 'itemList' in settings:
                for item in settings['itemList']:
                    if item.get('valueType') in {1,2}:
                        numeric_config[item['name']] = item['intValue'] if item['valueType'] == 1 else item['floatValue']
        nodes.append(node)
    return {'name': doc.get('name'), 'asset_path': doc.get('asset_path'), 'nodes': nodes,
            'root': asset_root, 'roots': roots, 'externals': doc.get('externals', doc.get('files', [])),
            'bindings': root_bindings, 'config': numeric_config, 'pc_states': pc_states,
            'validation': checks, 'unknown_script_references': dict(unknown),
            'omitted_media_count': len(doc.get('omitted_media', [])),
            'unresolved_reference_count': len(checks['missing_external_file_entries'])}


def compile_fonts(directory):
    fonts = []
    for path in sorted(directory.glob('*.json')):
        doc = json.loads(path.read_text(encoding='utf-8'))
        if not isinstance(doc, dict) or 'data' not in doc:
            continue
        data = doc['data']
        face = data.get('m_FaceInfo', {})
        glyphs = {int(g['m_Index']):g for g in data.get('m_GlyphTable', [])}
        characters = {}
        for entry in data.get('m_CharacterTable', []):
            glyph = glyphs.get(int(entry['m_GlyphIndex']))
            if glyph:
                characters[str(entry['m_Unicode'])] = glyph['m_Metrics']['m_HorizontalAdvance']
        fonts.append({'name': data.get('m_Name', path.stem), 'family': face.get('m_FamilyName'),
                      'style': face.get('m_StyleName'), 'point_size': face.get('m_PointSize'),
                      'line_height': face.get('m_LineHeight'), 'glyph_count': len(glyphs),
                      'character_count': len(data.get('m_CharacterTable', [])),
                      'advances': characters, 'atlas_references': safe_numbers(data.get('m_AtlasTextures', [])),
                      'atlas_pixels_available': False})
    return fonts
