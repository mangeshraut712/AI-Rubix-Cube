from pathlib import Path
import json
import subprocess
import sys
ROOT=Path(__file__).resolve().parents[2]
def run(path,*args):
 result=subprocess.run([sys.executable,str(ROOT/path),*args],capture_output=True,text=True,timeout=20)
 if result.returncode: raise RuntimeError(result.stderr[-1000:])
 return result.stdout
part1=run(Path('Part 1/RubiksCube.py'))
bfs=run(Path('Part 2/RubiksCube.py'),'bfs','U R')
ids=run(Path('Part 2/RubiksCube.py'),'ids','R R')
scramble=run(Path('Part 2/RubiksCube.py'),'scramble','5')
already=run(Path('Part 2/RubiksCube.py'),'bfs','')
demo=run(Path('Part 2/RubiksCube.py'),'demo')
benchmark=run(Path('Part 2/RubiksCube.py'),'benchmark','1','2')
print(json.dumps({'part1':'Is solved: False' in part1,'bfs':'Verified: True' in bfs and 'Verified: True' in already,'ids':'Verified: True' in ids and 'Moves: 2' in ids,'scramble':'Scramble (5 moves)' in scramble, 'demo':'Verified: True' in demo, 'benchmark':'Average BFS time:' in benchmark and 'Average IDS time:' in benchmark}))
