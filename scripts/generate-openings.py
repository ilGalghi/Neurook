# Regenerates src/lib/chess/openingsData.ts from the lichess-org/chess-openings TSV files (CC0).
# Usage: download a.tsv..e.tsv from https://github.com/lichess-org/chess-openings, concatenate them
# (without headers) into all.tsv in the current directory, run this script, copy openingsData.ts into src/lib/chess/.
import csv, json, re, sys
rows = []
with open('all.tsv') as f:
    for line in f:
        eco, name, pgn = line.rstrip('\n').split('\t')
        sans = [t for t in pgn.split() if not re.match(r'^\d+\.$', t)]
        rows.append((eco, name, sans))
MAIN = [
 # White systems / openings
 "Ruy Lopez", "Italian Game", "Scotch Game", "King's Gambit", "Vienna Game", "Bishop's Opening",
 "Ponziani Opening", "Center Game", "Danish Gambit", "Italian Game: Evans Gambit",
 "Italian Game: Two Knights Defense, Fried Liver Attack", "Sicilian Defense: Smith-Morra Gambit",
 "Sicilian Defense: Alapin Variation", "Queen's Gambit", "Queen's Pawn Game: London System",
 "Queen's Pawn Game: Colle System", "English Opening", "Réti Opening", "Catalan Opening",
 "King's Indian Attack", "Bird Opening", "Trompowsky Attack", "Blackmar-Diemer Gambit",
 "Four Knights Game", "Scotch Game: Scotch Gambit",
 # Black defenses
 "Sicilian Defense", "French Defense", "Caro-Kann Defense", "Scandinavian Defense", "Pirc Defense",
 "Modern Defense", "Alekhine Defense", "Petrov's Defense", "Philidor Defense",
 "Italian Game: Two Knights Defense", "Italian Game: Giuoco Piano", "Ruy Lopez: Berlin Defense",
 "Ruy Lopez: Morphy Defense", "Sicilian Defense: Najdorf Variation", "Sicilian Defense: Dragon Variation",
 "Sicilian Defense: Accelerated Dragon", "Sicilian Defense: Lasker-Pelikan Variation",
 "King's Indian Defense", "Nimzo-Indian Defense", "Queen's Indian Defense", "Grünfeld Defense",
 "Slav Defense", "Semi-Slav Defense", "Queen's Gambit Declined", "Queen's Gambit Accepted",
 "Dutch Defense", "Benoni Defense: Modern Variation", "Benko Gambit", "Bogo-Indian Defense",
 "Tarrasch Defense", "Indian Defense: Budapest Gambit", "Latvian Gambit", "Englund Gambit",
]
OVERRIDE = {
 "King's Indian Defense": "d4 Nf6 c4 g6",
 "Grünfeld Defense": "d4 Nf6 c4 g6 Nc3 d5",
 "Pirc Defense": "e4 d6 d4 Nf6 Nc3 g6",
}
by_name = {}
for eco, name, sans in rows:
    if name not in by_name or len(sans) < len(by_name[name][1]):
        by_name[name] = (eco, sans)
main = []
for n in MAIN:
    if n not in by_name:
        print('MISSING', n, file=sys.stderr); continue
    eco, sans = by_name[n]
    if n in OVERRIDE: sans = OVERRIDE[n].split()
    owner = 'w' if len(sans) % 2 == 1 else 'b'
    main.append([eco, n, ' '.join(sans), owner])
data = [[eco, name, ' '.join(sans)] for eco, name, sans in rows]
with open('openingsData.ts', 'w') as f:
    f.write('// Generated from lichess-org/chess-openings (CC0 1.0 Public Domain).\n// https://github.com/lichess-org/chess-openings — do not edit by hand.\n')
    f.write('// [eco, name, SAN moves separated by spaces]\n')
    f.write('export const OPENING_LINES: [string, string, string][] = ')
    f.write(json.dumps(data, ensure_ascii=False, separators=(',', ':')))
    f.write(';\n\n// Curated "main" openings shown in the explorer.\n')
    f.write("export const MAIN_OPENINGS: [string, string, string, 'w' | 'b'][] = ")
    f.write(json.dumps(main, ensure_ascii=False, indent=0).replace('\n', ' '))
    f.write(';\n')
print(len(data), len(main))
for m in main: print(m)
