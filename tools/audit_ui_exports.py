"""只检查已有明文 UI 导出，记录流文件和对象引用缺口；不读取受保护资源。"""
import argparse
from collections import Counter
import json
from pathlib import Path
import re
from native_ui import validate_document

ROOT = Path(__file__).resolve().parents[1]
NUMERIC_REF = re.compile(r'^@(\d+):(-?\d+)$')


def walk_references(value, field=''):
    if isinstance(value, dict):
        for key, child in value.items():
            yield from walk_references(child, key)
    elif isinstance(value, list):
        for child in value:
            yield from walk_references(child, field)
    elif isinstance(value, str) and value.startswith('@'):
        yield field, value


def inspect_exports(directory):
    manifest = directory / 'manifest.json'
    if not manifest.is_file():
        return {'panels': [], 'texture_count': 0, 'png_count': 0}
    rows = json.loads(manifest.read_text(encoding='utf-8'))
    panels = []
    for row in rows:
        name = Path(row.get('prefab', '')).stem
        path = directory / name / 'prefab.json'
        if not path.is_file():
            continue
        document = json.loads(path.read_text(encoding='utf-8'))
        if not isinstance(document, list):
            validation = validate_document(document)
            panels.append({'name': name, 'path': row.get('path'), 'file': str(path),
                           'format': 'structured', 'bundle': row.get('bundle'),
                           'validation': validation, 'object_count': len(document['objects']),
                           'external_file_table_present': 'externals' in document or 'files' in document,
                           'issues': ([f'本地对象引用缺少 {len(validation["missing_local_references"])} 项'] if validation['missing_local_references'] else [])
                                     + ([f'外部文件表缺少 {len(validation["missing_external_file_entries"])} 项'] if validation['missing_external_file_entries'] else []),
                           'textures': [{'name': o.get('name'), 'path_id': str(o['path_id']),
                                         'width': o['data'].get('m_Width'), 'height': o['data'].get('m_Height'),
                                         'format': o['data'].get('m_TextureFormat'),
                                         'stream': o['data'].get('m_StreamData'),
                                         'inline_byte_count': len(o['data'].get('image data') or [])}
                                        for o in document['objects'] if o['type'] == 'Texture2D'],
                           'png_count': len(list(path.parent.rglob('*.png')))})
            continue
        names = Counter(f"@{o['type']}:{o.get('name', '')}" for o in document)
        references = [ref for obj in document for ref in walk_references(obj.get('data', {}))]
        external = Counter()
        categories = Counter()
        for field, value in references:
            match = NUMERIC_REF.fullmatch(value)
            if not match or match[1] == '0':
                continue
            external[value] += 1
            if field == 'm_Script':
                categories['MonoScript'] += 1
            elif 'font' in field.lower():
                categories['font_fields'] += 1
            elif 'sprite' in field.lower():
                categories['sprite_fields'] += 1
            elif 'material' in field.lower():
                categories['material_fields'] += 1
            else:
                categories['other_fields'] += 1
        textures = []
        for obj in document:
            if obj['type'] != 'Texture2D':
                continue
            data = obj['data']
            textures.append({'name': obj.get('name'), 'path_id': str(obj['path_id']),
                             'width': data.get('m_Width'), 'height': data.get('m_Height'),
                             'format': data.get('m_TextureFormat'),
                             'stream': data.get('m_StreamData'),
                             'inline_byte_count': len(data.get('image data') or [])})
        bundle = next((o['data'] for o in document if o['type'] == 'AssetBundle'), {})
        ambiguous = sum(names[value] > 1 for _, value in references)
        panels.append({'name': name, 'path': row.get('path'), 'file': str(path),
                       'bundle': row.get('bundle'), 'format': 'named_refs',
                       'object_count': len(document), 'ambiguous_reference_uses': ambiguous,
                       'external_reference_count': len(external),
                       'external_uses_by_field': dict(categories),
                       'external_reference_ids': sorted(external),
                       'dependency_cab_names': bundle.get('m_Dependencies', []),
                       'external_file_table_present': False, 'textures': textures,
                       'png_count': len(list(path.parent.rglob('*.png'))),
                       'issues': ['原始引用被名称替换，不能唯一恢复完整父子关系',
                                  '未保留 SerializedFile.externals，不能把文件编号绑定到实际 CAB']})
    return {'panels': panels,
            'texture_count': sum(len(p.get('textures', [])) for p in panels),
            'png_count': sum(p.get('png_count', 0) for p in panels),
            'notes': ['@文件编号:对象编号 不是全局GUID；不等于子预制体引用',
                      '引用身份应保留文件作用域与64位path_id，名称只作显示标签',
                      '无像素数据时不能根据切片坐标生成真实图片',
                      'ASTC是纹理压缩格式，与资源容器保护是不同层']}


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--source', type=Path, required=True)
    parser.add_argument('--out', type=Path, default=ROOT / 'local/ui-dependencies.json')
    args = parser.parse_args()
    report = inspect_exports(args.source / 'resources/game/supplemental/ui')
    font_map = ROOT / 'local/font-bundles.json'
    if font_map.is_file():
        report['located_font_assets'] = json.loads(font_map.read_text(encoding='utf-8'))
    args.out.parent.mkdir(parents=True, exist_ok=True)
    args.out.write_text(json.dumps(report, ensure_ascii=False, indent=2) + '\n', encoding='utf-8', newline='\n')
    print(json.dumps({'root_files': len(report['panels']), 'texture_objects': report['texture_count'],
                      'png_files': report['png_count'], 'report': str(args.out)}, ensure_ascii=False))


if __name__ == '__main__':
    main()
