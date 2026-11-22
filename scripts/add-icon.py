#!/usr/bin/env python3
"""Adds Material Symbols (rounded, weight 400) to src/components/m3/icons.ts.
Usage: python3 scripts/add-icon.py name [name ...]"""
import os, re, sys
F = 'src/components/m3/icons.ts'
BASE = 'node_modules/@material-symbols/svg-400/rounded'
src = open(F).read()
for name in sys.argv[1:]:
    if re.search(rf'^    {name}: \[', src, re.M):
        continue
    if not os.path.exists(f'{BASE}/{name}.svg'):
        sys.exit(f'missing icon: {name}')
    var = re.sub(r'_([a-z0-9])', lambda m: m.group(1).upper(), name) + 'Icon'
    imports = f"import {var} from '@material-symbols/svg-400/rounded/{name}.svg?raw';\n"
    fill = var
    if os.path.exists(f'{BASE}/{name}-fill.svg'):
        imports += f"import {var}Fill from '@material-symbols/svg-400/rounded/{name}-fill.svg?raw';\n"
        fill = var + 'Fill'
    src = src.replace('\nexport const ICONS = {', imports + '\nexport const ICONS = {', 1)
    src = src.replace('\n} as const;', f'\n    {name}: [{var}, {fill}],\n}} as const;', 1)
open(F, 'w').write(src)
