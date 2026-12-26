"""仅提供本机静态预览，不连接游戏或接收操作提交。"""
import argparse
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--port', type=int, default=18880)
    args = parser.parse_args()
    web = Path(__file__).resolve().parent / 'web'
    if not (web / 'data/catalog.json').is_file():
        parser.error('缺少本机数据，请先运行 tools/import_resources.py --source <原项目目录>')
    handler = partial(SimpleHTTPRequestHandler, directory=str(web))
    server = ThreadingHTTPServer(('127.0.0.1', args.port), handler)
    print(f'结构预览：http://127.0.0.1:{args.port}', flush=True)
    try:
        server.serve_forever()
    except KeyboardInterrupt:
        pass
    finally:
        server.server_close()


if __name__ == '__main__':
    main()
