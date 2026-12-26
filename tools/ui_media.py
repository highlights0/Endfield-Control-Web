"""为已有明文预制体连接 PNG 和 Sprite；不读取原始资源包。"""
from collections import Counter, defaultdict
import re
import shutil
import struct
from urllib.parse import quote

from native_ui import file_externals, pointer, safe_numbers


def png_size(path):
    with path.open('rb') as source:
        header = source.read(24)
    if len(header) != 24 or header[:8] != b'\x89PNG\r\n\x1a\n' or header[12:16] != b'IHDR':
        raise ValueError(f'PNG 头无效：{path}')
    return struct.unpack('>II', header[16:24])


def compile_media(document, directory, panel, web_root):
    objects = document.get('objects', [])
    textures, sprites, issues = {}, {}, []
    texture_names = Counter(o['data'].get('m_Name', o.get('name', ''))
                            for o in objects if o['type'] == 'Texture2D')
    source_root = (directory / 'textures').resolve()
    for obj in objects:
        identity = f'{obj.get("file", 0)}:{obj["path_id"]}'
        data = obj.get('data', {})
        if obj['type'] == 'Texture2D':
            name = data.get('m_Name', obj.get('name', ''))
            source = (source_root / (name + '.png')).resolve()
            entry = {'name': name, 'width': data.get('m_Width'), 'height': data.get('m_Height'),
                     'url': None, 'source_object': identity}
            if not source.is_relative_to(source_root):
                issues.append({'object': identity, 'reason': 'texture_path_outside_directory'})
            elif texture_names[name] != 1:
                issues.append({'object': identity, 'reason': 'ambiguous_export_filename'})
            elif source.is_file():
                size = png_size(source)
                if size != (entry['width'], entry['height']):
                    issues.append({'object': identity, 'reason': 'png_dimensions_mismatch', 'actual': size})
                else:
                    # 名称只定位导出文件；浏览器始终通过对象身份连接贴图。
                    dest = web_root / 'assets/panels' / panel / 'textures' / source.relative_to(source_root)
                    dest.parent.mkdir(parents=True, exist_ok=True)
                    shutil.copyfile(source, dest)
                    entry['url'] = quote(dest.relative_to(web_root).as_posix())
            textures[identity] = entry
        elif obj['type'] == 'Sprite':
            rd = data.get('m_RD', {})
            sprites[identity] = {'name': data.get('m_Name', obj.get('name', '')),
                                 'texture': pointer(rd.get('texture'), obj.get('file', 0)),
                                 'alpha_texture': pointer(rd.get('alphaTexture'), obj.get('file', 0)),
                                 'rect': data.get('m_Rect'), 'border': data.get('m_Border'),
                                 'pixels_per_unit': data.get('m_PixelsToUnits', 100),
                                 'packing': rd.get('settingsRaw', 0),
                                 'texture_rect': rd.get('textureRect'),
                                 'texture_offset': rd.get('textureRectOffset')}
    copied = sum(bool(t['url']) for t in textures.values())
    return safe_numbers({'textures': textures, 'sprites': sprites, 'issues': issues,
                         'png_count': copied,
                         'available_sprites': sum(bool(textures.get(s['texture'], {}).get('url'))
                                                  for s in sprites.values())})


def external_dependencies(document):
    """列出正式 PPtr 的目标 CAB 和使用位置，不推测外部对象的真实类型。"""
    targets = {}

    def visit(value, obj, field=''):
        if isinstance(value, dict):
            if 'm_FileID' in value and 'm_PathID' in value:
                index = int(value['m_FileID'])
                if not index or str(value['m_PathID']) == '0':
                    return
                external = file_externals(document, int(obj.get('file', 0))).get(index)
                key = (external, str(value['m_PathID']))
                if key not in targets:
                    targets[key] = {'file': external, 'path_id': str(value['m_PathID']), 'uses': []}
                leaf = re.sub(r'\[\d+\]', '', field.rsplit('.', 1)[-1]).lower()
                kind = ('script' if leaf == 'm_script' else 'font' if 'font' in leaf else
                        'material' if 'material' in leaf else 'image' if leaf in {'m_sprite', 'm_texture', 'texture', 'alphatexture'}
                        else 'object')
                targets[key]['uses'].append({'source': f'{obj.get("file",0)}:{obj["path_id"]}',
                                             'field': field, 'category': kind})
            else:
                for key, child in value.items():
                    visit(child, obj, field+'.'+key if field else key)
        elif isinstance(value, list):
            for i, child in enumerate(value):
                visit(child, obj, f'{field}[{i}]')

    for obj in document.get('objects', []):
        visit(obj.get('data', {}), obj)
    categories = Counter(use['category'] for row in targets.values() for use in row['uses'])
    by_file = defaultdict(list)
    for row in targets.values():
        by_file[row['file']].append(row)
    return {'asset_path': document.get('asset_path'), 'bundle': document.get('bundle'),
            'external_file_count': len(by_file), 'external_object_count': len(targets),
            'uses_by_category': dict(categories),
            'files': [{'path': path, 'objects': rows} for path, rows in by_file.items()],
            'note': '这是外部引用清单；引用存在不表示其对象内容已导出，字段类别也不等于真实目标类型。'}
