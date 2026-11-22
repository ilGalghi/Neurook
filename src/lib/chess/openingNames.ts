/**
 * Localized opening names. The Lichess dataset is in English ("Sicilian Defense: Najdorf Variation");
 * this translates the parts that have a standard name in Italian / Spanish and keeps proper names
 * (Najdorf, Caro-Kann…) as they are. Canonical English names are still used as keys and for the AI.
 */
import { appLanguage, type AppLanguage } from '@/i18n';

type Lang = Exclude<AppLanguage, 'en'>;
type Gender = 'm' | 'f';

/** Whole family names (the part before ':'), with their usual local name. */
const FAMILIES: Record<string, Record<Lang, string>> = {
    'Sicilian Defense': { it: 'Difesa Siciliana', es: 'Defensa Siciliana' },
    'Ruy Lopez': { it: 'Partita Spagnola', es: 'Apertura Española' },
    'French Defense': { it: 'Difesa Francese', es: 'Defensa Francesa' },
    "Queen's Gambit": { it: 'Gambetto di Donna', es: 'Gambito de Dama' },
    "Queen's Gambit Declined": { it: 'Gambetto di Donna rifiutato', es: 'Gambito de Dama rehusado' },
    "Queen's Gambit Accepted": { it: 'Gambetto di Donna accettato', es: 'Gambito de Dama aceptado' },
    "King's Gambit": { it: 'Gambetto di Re', es: 'Gambito de Rey' },
    "King's Gambit Accepted": { it: 'Gambetto di Re accettato', es: 'Gambito de Rey aceptado' },
    "King's Gambit Declined": { it: 'Gambetto di Re rifiutato', es: 'Gambito de Rey rehusado' },
    'Italian Game': { it: 'Partita Italiana', es: 'Apertura Italiana' },
    'English Opening': { it: 'Apertura Inglese', es: 'Apertura Inglesa' },
    'English Defense': { it: 'Difesa Inglese', es: 'Defensa Inglesa' },
    "King's Indian Defense": { it: 'Difesa Est-Indiana', es: 'Defensa India de Rey' },
    "King's Indian Attack": { it: 'Attacco Est-Indiano', es: 'Ataque Indio de Rey' },
    "Queen's Indian Defense": { it: 'Difesa Ovest-Indiana', es: 'Defensa India de Dama' },
    'Nimzo-Indian Defense': { it: 'Difesa Nimzo-Indiana', es: 'Defensa Nimzo-India' },
    'Bogo-Indian Defense': { it: 'Difesa Bogo-Indiana', es: 'Defensa Bogo-India' },
    'Old Indian Defense': { it: 'Difesa Indiana Antica', es: 'Defensa India Antigua' },
    'Indian Defense': { it: 'Difesa Indiana', es: 'Defensa India' },
    'East Indian Defense': { it: 'Difesa Indiana Orientale', es: 'Defensa India Oriental' },
    'Caro-Kann Defense': { it: 'Difesa Caro-Kann', es: 'Defensa Caro-Kann' },
    "Queen's Pawn Game": { it: 'Partita di Donna', es: 'Apertura de peón de dama' },
    "King's Pawn Game": { it: 'Partita di Re', es: 'Apertura de peón de rey' },
    "King's Pawn Opening": { it: 'Apertura di pedone di Re', es: 'Apertura de peón de rey' },
    "King's Knight Opening": { it: 'Apertura di Cavallo di Re', es: 'Apertura del caballo de rey' },
    'Slav Defense': { it: 'Difesa Slava', es: 'Defensa Eslava' },
    'Semi-Slav Defense': { it: 'Difesa Semi-Slava', es: 'Defensa Semieslava' },
    'Semi-Slav Defense Accepted': { it: 'Difesa Semi-Slava accettata', es: 'Defensa Semieslava aceptada' },
    'Dutch Defense': { it: 'Difesa Olandese', es: 'Defensa Holandesa' },
    'Scotch Game': { it: 'Partita Scozzese', es: 'Apertura Escocesa' },
    'Scandinavian Defense': { it: 'Difesa Scandinava', es: 'Defensa Escandinava' },
    'Modern Defense': { it: 'Difesa Moderna', es: 'Defensa Moderna' },
    'Four Knights Game': { it: 'Partita dei quattro cavalli', es: 'Apertura de los cuatro caballos' },
    'Three Knights Opening': { it: 'Apertura dei tre cavalli', es: 'Apertura de los tres caballos' },
    "Bishop's Opening": { it: "Apertura d'Alfiere", es: 'Apertura de alfil' },
    'Vienna Game': { it: 'Partita Viennese', es: 'Apertura Vienesa' },
    'Catalan Opening': { it: 'Apertura Catalana', es: 'Apertura Catalana' },
    'Polish Opening': { it: 'Apertura Polacca', es: 'Apertura Polaca' },
    'Polish Defense': { it: 'Difesa Polacca', es: 'Defensa Polaca' },
    'Hungarian Opening': { it: 'Apertura Ungherese', es: 'Apertura Húngara' },
    'Portuguese Opening': { it: 'Apertura Portoghese', es: 'Apertura Portuguesa' },
    'Center Game': { it: 'Partita del Centro', es: 'Apertura del Centro' },
    'Center Game Accepted': { it: 'Partita del Centro accettata', es: 'Apertura del Centro aceptada' },
    'Latvian Gambit': { it: 'Gambetto Lettone', es: 'Gambito Letón' },
    'Latvian Gambit Accepted': { it: 'Gambetto Lettone accettato', es: 'Gambito Letón aceptado' },
    'Danish Gambit': { it: 'Gambetto Danese', es: 'Gambito Danés' },
    'Danish Gambit Accepted': { it: 'Gambetto Danese accettato', es: 'Gambito Danés aceptado' },
    'Danish Gambit Declined': { it: 'Gambetto Danese rifiutato', es: 'Gambito Danés rehusado' },
    'Elephant Gambit': { it: 'Gambetto Elefante', es: 'Gambito Elefante' },
    'London System': { it: 'Sistema Londra', es: 'Sistema Londres' },
    'Mexican Defense': { it: 'Difesa Messicana', es: 'Defensa Mexicana' },
    'Australian Defense': { it: 'Difesa Australiana', es: 'Defensa Australiana' },
    'Czech Defense': { it: 'Difesa Ceca', es: 'Defensa Checa' },
    'Kangaroo Defense': { it: 'Difesa Canguro', es: 'Defensa Canguro' },
    'Hippopotamus Defense': { it: 'Difesa Ippopotamo', es: 'Defensa Hipopótamo' },
    'Lion Defense': { it: 'Difesa Leone', es: 'Defensa León' },
    'Vulture Defense': { it: 'Difesa Avvoltoio', es: 'Defensa Buitre' },
    'English Orangutan': { it: 'Orangutan Inglese', es: 'Orangután Inglés' },
};

/** Phrases with a standard local name (variation parts). */
const PHRASES: Record<string, Record<Lang, string>> = {
    'Main Line': { it: 'Linea principale', es: 'Línea principal' },
    'Exchange Variation': { it: 'Variante di cambio', es: 'Variante del cambio' },
    'Classical Variation': { it: 'Variante classica', es: 'Variante clásica' },
    'Modern Variation': { it: 'Variante moderna', es: 'Variante moderna' },
    'Advance Variation': { it: 'Variante di spinta', es: 'Variante del avance' },
    'Fianchetto Variation': { it: 'Variante del fianchetto', es: 'Variante del fianchetto' },
    'Normal Variation': { it: 'Variante normale', es: 'Variante normal' },
    'Closed Variation': { it: 'Variante chiusa', es: 'Variante cerrada' },
    'Open Variation': { it: 'Variante aperta', es: 'Variante abierta' },
    'Symmetrical Variation': { it: 'Variante simmetrica', es: 'Variante simétrica' },
    'Dragon Variation': { it: 'Variante del Dragone', es: 'Variante del Dragón' },
    'Accelerated Dragon': { it: 'Dragone accelerato', es: 'Dragón acelerado' },
    'Two Knights Defense': { it: 'Difesa dei due cavalli', es: 'Defensa de los dos caballos' },
    'Berlin Defense': { it: 'Difesa Berlinese', es: 'Defensa Berlinesa' },
    'Closed': { it: 'Chiusa', es: 'Cerrada' },
    'Open': { it: 'Aperta', es: 'Abierta' },
    'Accepted': { it: 'Accettato', es: 'Aceptado' },
    'Declined': { it: 'Rifiutato', es: 'Rehusado' },
    'Deferred': { it: 'Differita', es: 'Diferida' },
    'Reversed': { it: 'Invertita', es: 'Invertida' },
    'Fianchetto': { it: 'Fianchetto', es: 'Fianchetto' },
    'Spanish Variation': { it: 'Variante Spagnola', es: 'Variante Española' },
    'Italian Variation': { it: 'Variante Italiana', es: 'Variante Italiana' },
    'Scotch Variation': { it: 'Variante Scozzese', es: 'Variante Escocesa' },
    'Two Knights Variation': { it: 'Variante dei due cavalli', es: 'Variante de los dos caballos' },
    'Four Knights Variation': { it: 'Variante dei quattro cavalli', es: 'Variante de los cuatro caballos' },
    'Polish Gambit': { it: 'Gambetto Polacco', es: 'Gambito Polaco' },
    'Vienna Gambit': { it: 'Gambetto Viennese', es: 'Gambito Vienés' },
    'Danish Gambit': { it: 'Gambetto Danese', es: 'Gambito Danés' },
    'English Variation': { it: 'Variante Inglese', es: 'Variante Inglesa' },
    'French Variation': { it: 'Variante Francese', es: 'Variante Francesa' },
    'Dutch Variation': { it: 'Variante Olandese', es: 'Variante Holandesa' },
    'London System': { it: 'Sistema Londra', es: 'Sistema Londres' },
    "Fool's Mate": { it: "Matto dell'imbecille", es: 'Mate del loco' },
    "Scholar's Mate": { it: 'Matto del barbiere', es: 'Mate del pastor' },
};

/** Trailing English nouns → local noun (placed first) and grammatical gender. */
const NOUNS: Record<string, Record<Lang, [string, Gender]>> = {
    Variation: { it: ['Variante', 'f'], es: ['Variante', 'f'] },
    Variations: { it: ['Varianti', 'f'], es: ['Variantes', 'f'] },
    Line: { it: ['Linea', 'f'], es: ['Línea', 'f'] },
    Defense: { it: ['Difesa', 'f'], es: ['Defensa', 'f'] },
    Opening: { it: ['Apertura', 'f'], es: ['Apertura', 'f'] },
    Game: { it: ['Partita', 'f'], es: ['Apertura', 'f'] },
    Gambit: { it: ['Gambetto', 'm'], es: ['Gambito', 'm'] },
    Countergambit: { it: ['Controgambetto', 'm'], es: ['Contragambito', 'm'] },
    Attack: { it: ['Attacco', 'm'], es: ['Ataque', 'm'] },
    Counterattack: { it: ['Contrattacco', 'm'], es: ['Contraataque', 'm'] },
    System: { it: ['Sistema', 'm'], es: ['Sistema', 'm'] },
    Trap: { it: ['Trappola', 'f'], es: ['Trampa', 'f'] },
    Formation: { it: ['Formazione', 'f'], es: ['Formación', 'f'] },
};

const SUFFIXES: Record<string, Record<Lang, Record<Gender, string>>> = {
    Accepted: { it: { m: 'accettato', f: 'accettata' }, es: { m: 'aceptado', f: 'aceptada' } },
    Declined: { it: { m: 'rifiutato', f: 'rifiutata' }, es: { m: 'rehusado', f: 'rehusada' } },
};

/** "X Defense" → "Difesa X", "X Gambit Accepted" → "Gambetto X accettato"; null if no rule applies. */
const byRule = (text: string, lang: Lang): string | null => {
    let words = text.split(' ');
    let suffix: string | undefined;
    if (words.length > 2 && SUFFIXES[words[words.length - 1]]) {
        suffix = words[words.length - 1];
        words = words.slice(0, -1);
    }
    const noun = NOUNS[words[words.length - 1]];
    if (!noun || words.length < 2) return null;
    const [localNoun, gender] = noun[lang];
    // "Anderssen's Opening" → "Apertura Anderssen"
    const rest = words.slice(0, -1).join(' ').replace(/'s$/, '');
    const out = `${localNoun} ${rest}`;
    return suffix ? `${out} ${SUFFIXES[suffix][lang][gender]}` : out;
};

const WITH: Record<Lang, string> = { it: 'con', es: 'con' };

const part = (text: string, lang: Lang): string => {
    const t = text.trim();
    // "with Max Lange Defense" → "con Difesa Max Lange"; "with e3" → "con e3"
    if (t.startsWith('with ')) return `${WITH[lang]} ${part(t.slice(5), lang)}`;
    return PHRASES[t]?.[lang] ?? byRule(t, lang) ?? t;
};

/** Opening name in the given language (English names are returned unchanged). */
export const translateOpeningName = (name: string | undefined, lang: AppLanguage): string => {
    if (!name) return '';
    if (lang === 'en') return name;
    const [family, ...rest] = name.split(':');
    const fam = FAMILIES[family]?.[lang] ?? family.split(', ').map(p => part(p, lang)).join(', ');
    if (!rest.length) return fam;
    const variations = rest.join(':').split(',').map(p => part(p, lang)).join(', ');
    return `${fam}: ${variations}`;
};

/** Opening name in the current UI language. */
export const localOpeningName = (name: string | undefined): string => translateOpeningName(name, appLanguage());
