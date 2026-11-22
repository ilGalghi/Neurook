/**
 * Short explanations of the main openings (keys = names in MAIN_OPENINGS) and
 * level-based recommendations for the "suggested attack / defence" card.
 */
export interface OpeningIdea {
    it: string;
    en: string;
    es: string;
}

export const OPENING_IDEAS: Record<string, OpeningIdea> = {
    'Ruy Lopez': {
        it: "Il Bianco attacca il Cavallo che difende e5 e mette pressione duratura sul centro. Piani tipici: c3 e d4, arrocco e manovra Cbd2–f1–g3.",
        en: "White attacks the knight that defends e5, creating long-term central pressure. Typical plans: c3 and d4, castling and the Nbd2–f1–g3 manoeuvre.",
        es: "Las blancas atacan al caballo que defiende e5 y crean una presión duradera en el centro. Planes típicos: c3 y d4, enroque y la maniobra Cbd2–f1–g3.",
    },
    'Italian Game': {
        it: "L'Alfiere in c4 punta su f7, il punto debole del Nero. Sviluppo rapido, arrocco e spinta c3–d4 per conquistare il centro: ideale per imparare.",
        en: "The bishop on c4 eyes f7, Black's weak spot. Quick development, castling and the c3–d4 push to take the centre: great for learning.",
        es: "El alfil de c4 apunta a f7, el punto débil de las negras. Desarrollo rápido, enroque y el avance c3–d4 para tomar el centro: ideal para aprender.",
    },
    'Scotch Game': {
        it: "Il Bianco apre subito il centro con d4: gioco aperto e pezzi attivi, meno teoria della Spagnola.",
        en: "White opens the centre at once with d4: open play and active pieces, with less theory than the Ruy Lopez.",
        es: "Las blancas abren el centro enseguida con d4: juego abierto y piezas activas, con menos teoría que la Española.",
    },
    "King's Gambit": {
        it: "Il Bianco sacrifica il pedone f per deviare e5 e aprire la colonna f contro f7. Molto tagliente: serve gioco preciso da entrambe le parti.",
        en: "White gives the f-pawn to deflect e5 and open the f-file against f7. Very sharp: both sides must play accurately.",
        es: "Las blancas entregan el peón f para desviar e5 y abrir la columna f contra f7. Muy aguda: ambos bandos deben jugar con precisión.",
    },
    'Vienna Game': {
        it: "Il Bianco sviluppa Cc3 e tiene pronta la spinta f4, simile al Gambetto di Re ma più solida.",
        en: "White develops Nc3 keeping f4 in reserve: like a King's Gambit but more solid.",
        es: "Las blancas desarrollan Cc3 guardando f4 en reserva: como un Gambito de Rey pero más sólido.",
    },
    "Bishop's Opening": {
        it: "Alfiere subito in c4 contro f7, lasciando flessibili Cavallo e pedone f: può trasporre nell'Italiana o nella Viennese.",
        en: "Bishop to c4 straight away against f7, keeping the knight and f-pawn flexible: can transpose to the Italian or Vienna.",
        es: "Alfil a c4 de inmediato contra f7, dejando flexibles el caballo y el peón f: puede transponer a la Italiana o a la Vienesa.",
    },
    'Ponziani Opening': {
        it: "Con c3 il Bianco prepara d4 per costruire un centro di pedoni; meno comune, sorprende l'avversario.",
        en: "With c3 White prepares d4 to build a pawn centre; uncommon and a good surprise weapon.",
        es: "Con c3 las blancas preparan d4 para construir un centro de peones; poco habitual y buena arma sorpresa.",
    },
    'Center Game': {
        it: "Il Bianco cambia subito in d4 e riprende spesso di Donna: gioco aperto, ma la Donna centralizzata può essere attaccata con tempo.",
        en: "White exchanges on d4 at once, often recapturing with the queen: open play, but the early queen can be chased with tempo.",
        es: "Las blancas cambian en d4 enseguida, a menudo recapturando con la dama: juego abierto, pero la dama temprana puede ser hostigada ganando tiempos.",
    },
    'Danish Gambit': {
        it: "Il Bianco offre uno o due pedoni per un enorme vantaggio di sviluppo e Alfieri puntati sul Re nero.",
        en: "White offers one or two pawns for a big lead in development and bishops aimed at Black's king.",
        es: "Las blancas ofrecen uno o dos peones a cambio de una gran ventaja de desarrollo y alfiles apuntando al rey negro.",
    },
    'Italian Game: Evans Gambit': {
        it: "Con b4 il Bianco sacrifica un pedone per guadagnare tempi, giocare c3 e d4 e attaccare rapidamente.",
        en: "With b4 White sacrifices a pawn to gain tempi, play c3 and d4 and attack quickly.",
        es: "Con b4 las blancas sacrifican un peón para ganar tiempos, jugar c3 y d4 y atacar rápido.",
    },
    'Italian Game: Two Knights Defense, Fried Liver Attack': {
        it: "Sacrificio di Cavallo in f7 per scoprire il Re nero: attacco famoso, da conoscere soprattutto per difendersi.",
        en: "A knight sacrifice on f7 to expose Black's king: a famous attack, worth knowing above all to defend against it.",
        es: "Sacrificio de caballo en f7 para exponer al rey negro: un ataque famoso que conviene conocer, sobre todo para defenderse.",
    },
    'Sicilian Defense: Smith-Morra Gambit': {
        it: "Il Bianco sacrifica il pedone d con c3 per sviluppo rapido e colonne aperte contro la Siciliana.",
        en: "White sacrifices a pawn with c3 for rapid development and open files against the Sicilian.",
        es: "Las blancas sacrifican un peón con c3 a cambio de un desarrollo rápido y columnas abiertas contra la Siciliana.",
    },
    'Sicilian Defense: Alapin Variation': {
        it: "Con c3 il Bianco prepara d4 e un centro solido, evitando le varianti più teoriche della Siciliana.",
        en: "With c3 White prepares d4 and a solid centre, avoiding the most theoretical Sicilian lines.",
        es: "Con c3 las blancas preparan d4 y un centro sólido, evitando las líneas más teóricas de la Siciliana.",
    },
    "Queen's Gambit": {
        it: "Il Bianco offre il pedone c per deviare d5 e dominare il centro. Il pedone si recupera quasi sempre: apertura solida e strategica.",
        en: "White offers the c-pawn to deflect d5 and dominate the centre. The pawn is almost always regained: solid and strategic.",
        es: "Las blancas ofrecen el peón c para desviar d5 y dominar el centro. El peón casi siempre se recupera: sólido y estratégico.",
    },
    "Queen's Pawn Game: London System": {
        it: "Schema fisso: d4, Af4, e3, Cf3, c3. Facile da imparare e solido, funziona contro quasi tutto.",
        en: "A fixed setup: d4, Bf4, e3, Nf3, c3. Easy to learn and solid, it works against almost anything.",
        es: "Un esquema fijo: d4, Af4, e3, Cf3, c3. Fácil de aprender y sólido, funciona contra casi todo.",
    },
    "Queen's Pawn Game: Colle System": {
        it: "Schema solido con e3, Ad3 e Cbd2, preparando la spinta e4 per aprire il gioco contro l'arrocco nero.",
        en: "A solid setup with e3, Bd3 and Nbd2, preparing e4 to open the game against Black's castled king.",
        es: "Un esquema sólido con e3, Ad3 y Cbd2, preparando e4 para abrir el juego contra el enroque negro.",
    },
    'English Opening': {
        it: "c4 controlla d5 di lato: gioco posizionale e flessibile, spesso con fianchetto g3–Ag2.",
        en: "c4 controls d5 from the side: flexible positional play, often with a g3–Bg2 fianchetto.",
        es: "c4 controla d5 desde el flanco: juego posicional y flexible, a menudo con el fianchetto g3–Ag2.",
    },
    'Réti Opening': {
        it: "Cf3 e c4 attaccano il centro nero senza occuparlo subito: ipermoderna e flessibile.",
        en: "Nf3 and c4 attack Black's centre without occupying it: hypermodern and flexible.",
        es: "Cf3 y c4 atacan el centro negro sin ocuparlo: hipermoderna y flexible.",
    },
    'Catalan Opening': {
        it: "Gambetto di Donna con fianchetto g3: l'Alfiere g2 preme sulla grande diagonale e sul lato di Donna nero.",
        en: "A Queen's Gambit with a g3 fianchetto: the g2 bishop presses on the long diagonal and Black's queenside.",
        es: "Un Gambito de Dama con fianchetto en g3: el alfil de g2 presiona la gran diagonal y el flanco de dama negro.",
    },
    "King's Indian Attack": {
        it: "Schema universale: Cf3, g3, Ag2, arrocco, d3 ed e4. Poca teoria, piani di attacco sul lato di Re.",
        en: "A universal setup: Nf3, g3, Bg2, castling, d3 and e4. Little theory, kingside attacking plans.",
        es: "Un esquema universal: Cf3, g3, Ag2, enroque, d3 y e4. Poca teoría y planes de ataque en el flanco de rey.",
    },
    'Bird Opening': {
        it: "f4 controlla e5 e prepara un attacco sul lato di Re; è come un'Olandese con un tempo in più.",
        en: "f4 controls e5 and prepares a kingside attack; it's a Dutch Defence with an extra tempo.",
        es: "f4 controla e5 y prepara un ataque en el flanco de rey; es una Defensa Holandesa con un tiempo de más.",
    },
    'Trompowsky Attack': {
        it: "Ag5 subito contro Cf6: minaccia di rovinare la struttura nera e porta presto fuori dalla teoria più battuta.",
        en: "Bg5 right away against Nf6: threatens to damage Black's structure and leaves mainstream theory early.",
        es: "Ag5 de inmediato contra Cf6: amenaza con dañar la estructura negra y sale pronto de la teoría principal.",
    },
    'Blackmar-Diemer Gambit': {
        it: "Il Bianco sacrifica e4 per aprire la colonna f e attaccare rapidamente. Molto aggressivo, rischioso.",
        en: "White sacrifices the e-pawn to open the f-file and attack quickly. Very aggressive and risky.",
        es: "Las blancas sacrifican el peón e para abrir la columna f y atacar rápido. Muy agresivo y arriesgado.",
    },
    'Four Knights Game': {
        it: "Sviluppo simmetrico di tutti i Cavalli: gioco classico e solido, ottimo per imparare i principi.",
        en: "Symmetrical development of all four knights: classical and solid, great for learning principles.",
        es: "Desarrollo simétrico de los cuatro caballos: clásico y sólido, ideal para aprender los principios.",
    },
    'Scotch Game: Scotch Gambit': {
        it: "Invece di riprendere in d4 il Bianco sviluppa Ac4 e punta all'iniziativa contro f7.",
        en: "Instead of recapturing on d4 White develops Bc4 and plays for the initiative against f7.",
        es: "En lugar de recapturar en d4, las blancas desarrollan Ac4 y buscan la iniciativa contra f7.",
    },
    'Sicilian Defense': {
        it: "c5 lotta per d4 in modo asimmetrico: posizioni sbilanciate dove il Nero gioca per vincere. La difesa più popolare contro e4.",
        en: "c5 fights for d4 asymmetrically: unbalanced positions where Black plays to win. The most popular reply to e4.",
        es: "c5 lucha por d4 de forma asimétrica: posiciones desequilibradas donde las negras juegan para ganar. La respuesta más popular a e4.",
    },
    'French Defense': {
        it: "e6 e poi d5: struttura solida ma Alfiere c8 chiuso. Il Nero attacca la catena di pedoni bianca con c5 e f6.",
        en: "e6 then d5: a solid structure but a blocked c8 bishop. Black attacks White's pawn chain with c5 and f6.",
        es: "e6 y luego d5: una estructura sólida pero con el alfil de c8 encerrado. Las negras atacan la cadena de peones blanca con c5 y f6.",
    },
    'Caro-Kann Defense': {
        it: "c6 e d5: centro solido senza chiudere l'Alfiere c8, che esce in f5 o g4. Sicura e ottima per crescere.",
        en: "c6 and d5: a solid centre without locking in the c8 bishop, which comes out to f5 or g4. Safe and great to grow with.",
        es: "c6 y d5: un centro sólido sin encerrar el alfil de c8, que sale a f5 o g4. Segura e ideal para progresar.",
    },
    'Scandinavian Defense': {
        it: "d5 attacca subito e4: il Nero riprende spesso di Donna e sviluppa in fretta. Semplice da imparare.",
        en: "d5 hits e4 at once: Black often recaptures with the queen and develops quickly. Simple to learn.",
        es: "d5 ataca e4 de inmediato: las negras suelen recapturar con la dama y desarrollarse rápido. Sencilla de aprender.",
    },
    'Pirc Defense': {
        it: "Il Nero lascia il centro al Bianco con d6, Cf6 e g6, per attaccarlo poi con e5 o c5 e l'Alfiere in g7.",
        en: "Black lets White take the centre with d6, Nf6 and g6, then strikes at it with e5 or c5 and the g7 bishop.",
        es: "Las negras dejan el centro a las blancas con d6, Cf6 y g6, y luego lo atacan con e5 o c5 y el alfil de g7.",
    },
    'Modern Defense': {
        it: "g6 e Ag7 prima dei Cavalli: ipermoderna e flessibile, il Nero attacca il centro più tardi.",
        en: "g6 and Bg7 before the knights: hypermodern and flexible, Black challenges the centre later.",
        es: "g6 y Ag7 antes que los caballos: hipermoderna y flexible, las negras desafían el centro más tarde.",
    },
    'Alekhine Defense': {
        it: "Cf6 provoca l'avanzata dei pedoni bianchi per poi attaccarli come bersagli.",
        en: "Nf6 provokes White's pawns forward so they can later be attacked as targets.",
        es: "Cf6 provoca el avance de los peones blancos para atacarlos después como objetivos.",
    },
    "Petrov's Defense": {
        it: "Il Nero contrattacca e4 invece di difendere e5: molto solida e simmetrica.",
        en: "Black counter-attacks e4 instead of defending e5: very solid and symmetrical.",
        es: "Las negras contraatacan e4 en lugar de defender e5: muy sólida y simétrica.",
    },
    'Philidor Defense': {
        it: "d6 difende e5 in modo solido ma passivo; il Nero mantiene il punto forte e5.",
        en: "d6 defends e5 solidly but passively; Black keeps the e5 strongpoint.",
        es: "d6 defiende e5 de forma sólida pero pasiva; las negras mantienen el punto fuerte de e5.",
    },
    'Italian Game: Two Knights Defense': {
        it: "Cf6 contrattacca e4 invece di Ac5: gioco vivace. Attenzione a Cg5 contro f7.",
        en: "Nf6 counter-attacks e4 instead of Bc5: lively play. Watch out for Ng5 against f7.",
        es: "Cf6 contraataca e4 en lugar de Ac5: juego vivo. Cuidado con Cg5 contra f7.",
    },
    'Italian Game: Giuoco Piano': {
        it: "Ac5 speculare all'Alfiere bianco: sviluppo naturale e lotta per il centro dopo c3–d4.",
        en: "Bc5 mirrors White's bishop: natural development and a fight for the centre after c3–d4.",
        es: "Ac5 imita al alfil blanco: desarrollo natural y lucha por el centro tras c3–d4.",
    },
    'Ruy Lopez: Berlin Defense': {
        it: "Cf6 contrattacca e4: difesa solidissima usata ai massimi livelli, spesso con finali precoci.",
        en: "Nf6 counter-attacks e4: a rock-solid defence used at top level, often with early endgames.",
        es: "Cf6 contraataca e4: una defensa sólida como una roca usada al máximo nivel, a menudo con finales tempranos.",
    },
    'Ruy Lopez: Morphy Defense': {
        it: "a6 chiede subito all'Alfiere cosa vuole fare: la linea principale della Spagnola, ricca di piani.",
        en: "a6 asks the bishop its intentions at once: the Ruy Lopez main line, rich in plans.",
        es: "a6 pregunta enseguida al alfil sus intenciones: la línea principal de la Española, rica en planes.",
    },
    'Sicilian Defense: Najdorf Variation': {
        it: "a6 prepara e5 o b5 e controlla b5: la Siciliana più famosa, tagliente e teorica.",
        en: "a6 prepares e5 or b5 and controls b5: the most famous Sicilian, sharp and theoretical.",
        es: "a6 prepara e5 o b5 y controla b5: la Siciliana más famosa, aguda y teórica.",
    },
    'Sicilian Defense: Dragon Variation': {
        it: "Fianchetto in g7: l'Alfiere 'drago' preme sulla grande diagonale; spesso arrocchi opposti e attacchi reciproci.",
        en: "A g7 fianchetto: the 'dragon' bishop rakes the long diagonal; often opposite-side castling and mutual attacks.",
        es: "Fianchetto en g7: el alfil «dragón» barre la gran diagonal; a menudo enroques opuestos y ataques mutuos.",
    },
    'Sicilian Defense: Accelerated Dragon': {
        it: "g6 prima di d6 per poter spingere d5 in un tempo: meno rischiosa del Dragone classico.",
        en: "g6 before d6 so Black can play d5 in one go: less risky than the classical Dragon.",
        es: "g6 antes que d6 para poder jugar d5 de una vez: menos arriesgada que el Dragón clásico.",
    },
    'Sicilian Defense: Lasker-Pelikan Variation': {
        it: "e5 caccia il Cavallo da d4 accettando la casa debole d5 in cambio di gioco attivo.",
        en: "e5 kicks the knight from d4, accepting a weak d5 square in exchange for active play.",
        es: "e5 expulsa al caballo de d4, aceptando una casilla d5 débil a cambio de juego activo.",
    },
    "King's Indian Defense": {
        it: "Il Nero lascia il centro al Bianco, fianchetta in g7 e contrattacca con e5 o c5, spesso con attacco sul lato di Re.",
        en: "Black concedes the centre, fianchettoes on g7 and strikes back with e5 or c5, often attacking on the kingside.",
        es: "Las negras ceden el centro, hacen el fianchetto en g7 y contraatacan con e5 o c5, a menudo atacando en el flanco de rey.",
    },
    'Nimzo-Indian Defense': {
        it: "Ab4 inchioda il Cavallo c3 e impedisce e4; il Nero accetta di cedere la coppia degli Alfieri per rovinare la struttura bianca.",
        en: "Bb4 pins the c3 knight and stops e4; Black is willing to give up the bishop pair to damage White's structure.",
        es: "Ab4 clava el caballo de c3 e impide e4; las negras aceptan ceder la pareja de alfiles para dañar la estructura blanca.",
    },
    "Queen's Indian Defense": {
        it: "b6 e Ab7 controllano e4 dalla diagonale: solida e posizionale.",
        en: "b6 and Bb7 control e4 from the diagonal: solid and positional.",
        es: "b6 y Ab7 controlan e4 desde la diagonal: sólida y posicional.",
    },
    'Grünfeld Defense': {
        it: "d5 sfida subito il centro: il Bianco costruisce un grande centro e il Nero lo attacca con Ag7 e c5.",
        en: "d5 challenges the centre at once: White builds a big centre and Black attacks it with Bg7 and c5.",
        es: "d5 desafía el centro de inmediato: las blancas construyen un gran centro y las negras lo atacan con Ag7 y c5.",
    },
    'Slav Defense': {
        it: "c6 difende d5 mantenendo libero l'Alfiere c8: solida e affidabile contro il Gambetto di Donna.",
        en: "c6 defends d5 while keeping the c8 bishop free: solid and reliable against the Queen's Gambit.",
        es: "c6 defiende d5 manteniendo libre el alfil de c8: sólida y fiable contra el Gambito de Dama.",
    },
    'Semi-Slav Defense': {
        it: "Combina c6 ed e6: struttura molto solida che può esplodere in varianti taglienti (Meran, Botvinnik).",
        en: "Combines c6 and e6: a very solid structure that can explode into sharp lines (Meran, Botvinnik).",
        es: "Combina c6 y e6: una estructura muy sólida que puede estallar en líneas agudas (Merano, Botvinnik).",
    },
    "Queen's Gambit Declined": {
        it: "e6 sostiene d5 e rifiuta il pedone: la difesa classica, solida, con piani chiari.",
        en: "e6 supports d5 and declines the pawn: the classical, solid defence with clear plans.",
        es: "e6 sostiene d5 y rechaza el peón: la defensa clásica, sólida y con planes claros.",
    },
    "Queen's Gambit Accepted": {
        it: "Il Nero prende in c4 e punta su sviluppo rapido e c5, senza tenere il pedone a tutti i costi.",
        en: "Black takes on c4 and aims for quick development and c5, without clinging to the pawn.",
        es: "Las negras toman en c4 y buscan un desarrollo rápido y c5, sin aferrarse al peón.",
    },
    'Dutch Defense': {
        it: "f5 controlla e4 e prepara l'attacco sul lato di Re; sbilancia la posizione ma indebolisce il Re nero.",
        en: "f5 controls e4 and prepares a kingside attack; it unbalances the game but weakens Black's king.",
        es: "f5 controla e4 y prepara un ataque en el flanco de rey; desequilibra la partida pero debilita al rey negro.",
    },
    'Benoni Defense: Modern Variation': {
        it: "Struttura asimmetrica: il Nero ha la maggioranza sul lato di Donna e gioco attivo con Ag7 e b5.",
        en: "An asymmetric structure: Black has a queenside majority and active play with Bg7 and b5.",
        es: "Una estructura asimétrica: las negras tienen mayoría en el flanco de dama y juego activo con Ag7 y b5.",
    },
    'Benko Gambit': {
        it: "Il Nero sacrifica il pedone b per aprire le colonne a e b e avere pressione duratura sul lato di Donna.",
        en: "Black sacrifices the b-pawn to open the a- and b-files for long-lasting queenside pressure.",
        es: "Las negras sacrifican el peón b para abrir las columnas a y b y presionar largo tiempo en el flanco de dama.",
    },
    'Bogo-Indian Defense': {
        it: "Ab4+ scacco per semplificare lo sviluppo: solida e meno teorica della Nimzo-Indiana.",
        en: "Bb4+ check to ease development: solid and less theoretical than the Nimzo-Indian.",
        es: "Jaque Ab4+ para facilitar el desarrollo: sólida y menos teórica que la Nimzo-India.",
    },
    'Tarrasch Defense': {
        it: "c5 sfida subito il centro accettando un pedone isolato in d5 in cambio di pezzi attivi.",
        en: "c5 challenges the centre at once, accepting an isolated d5 pawn in exchange for active pieces.",
        es: "c5 desafía el centro de inmediato, aceptando un peón aislado en d5 a cambio de piezas activas.",
    },
    'Indian Defense: Budapest Gambit': {
        it: "e5 sacrifica un pedone per gioco attivo dei pezzi e trappole: arma a sorpresa contro c4.",
        en: "e5 sacrifices a pawn for active piece play and traps: a surprise weapon against c4.",
        es: "e5 sacrifica un peón a cambio de juego activo de piezas y trampas: un arma sorpresa contra c4.",
    },
    'Latvian Gambit': {
        it: "f5 contrattacca subito: molto rischioso e teoricamente dubbio, ma pieno di trappole.",
        en: "f5 counter-attacks immediately: very risky and dubious in theory, but full of traps.",
        es: "f5 contraataca de inmediato: muy arriesgado y dudoso en teoría, pero lleno de trampas.",
    },
    'Englund Gambit': {
        it: "e5 contro d4 sacrifica un pedone per trappole rapide; contro una difesa precisa è inferiore.",
        en: "e5 against d4 sacrifices a pawn for quick traps; against accurate defence it is inferior.",
        es: "e5 contra d4 sacrifica un peón buscando trampas rápidas; contra una defensa precisa es inferior.",
    },
};

/** Recommendations by side and rating band, first one still available is suggested. */
export const SUGGESTIONS: Record<'w' | 'b', { maxRating: number; names: string[] }[]> = {
    w: [
        { maxRating: 1400, names: ['Italian Game', "Queen's Pawn Game: London System", 'Scotch Game', "Queen's Gambit", 'English Opening', "King's Indian Attack"] },
        { maxRating: 1900, names: ['Ruy Lopez', "Queen's Gambit", 'Italian Game', 'Catalan Opening', 'English Opening', "Queen's Pawn Game: London System", "King's Indian Attack"] },
        { maxRating: 9999, names: ['Ruy Lopez', 'Catalan Opening', "Queen's Gambit", 'English Opening', 'Réti Opening', "King's Indian Attack"] },
    ],
    b: [
        { maxRating: 1400, names: ['Caro-Kann Defense', 'Italian Game: Giuoco Piano', 'Scandinavian Defense', "Queen's Gambit Declined", 'Slav Defense', "King's Indian Defense", 'Four Knights Game', 'French Defense'] },
        { maxRating: 1900, names: ['Caro-Kann Defense', 'Sicilian Defense', 'French Defense', "Queen's Gambit Declined", 'Nimzo-Indian Defense', "King's Indian Defense", 'Slav Defense'] },
        { maxRating: 9999, names: ['Sicilian Defense: Najdorf Variation', 'Ruy Lopez: Berlin Defense', 'Nimzo-Indian Defense', 'Grünfeld Defense', "Queen's Gambit Declined", 'Caro-Kann Defense', 'Sicilian Defense'] },
    ],
};

export const suggestionsFor = (side: 'w' | 'b', rating: number) =>
    (SUGGESTIONS[side].find(b => rating <= b.maxRating) ?? SUGGESTIONS[side][SUGGESTIONS[side].length - 1]).names;
