/* Chellion - bundled offline core of the prompt bank.
   The full bank is fetched at runtime from the GitHub repo (see BANK_URL in app.js);
   this file is only the fallback when that fetch fails. Tiers are chess pieces,
   rarest answer = King. Weights are curated, not live counts. */
(function () {
  'use strict';

  const TIERS = {
    pawn:   { id: 'pawn',   name: 'Pawn',   score: 10,  rank: 1, piece: 'wP', color: 'var(--tier-pawn)',   blurb: 'The first move anyone sees. Still counts.' },
    knight: { id: 'knight', name: 'Knight', score: 25,  rank: 2, piece: 'wN', color: 'var(--tier-knight)', blurb: 'A jump most players never look for.' },
    bishop: { id: 'bishop', name: 'Bishop', score: 45,  rank: 3, piece: 'wB', color: 'var(--tier-bishop)', blurb: 'Quiet diagonal. A strong find.' },
    rook:   { id: 'rook',   name: 'Rook',   score: 65,  rank: 4, piece: 'wR', color: 'var(--tier-rook)',   blurb: 'Heavy piece. Few get this far.' },
    queen:  { id: 'queen',  name: 'Queen',  score: 85,  rank: 5, piece: 'wQ', color: 'var(--tier-queen)',  blurb: 'A crushing find. Almost nobody sees it.' },
    king:   { id: 'king',   name: 'King',   score: 100, rank: 6, piece: 'wK', color: 'var(--tier-king)',   blurb: 'A deep, immortal find. Almost nobody.' }
  };

  const BANDS = [
    { min: 0,   tier: 'pawn',   range: '0–150',   verdict: 'Beginner. Plenty of board left.' },
    { min: 151, tier: 'knight', range: '151–280', verdict: 'Club player. Steady moves.' },
    { min: 281, tier: 'bishop', range: '281–400', verdict: 'Tournament player. Sharp play.' },
    { min: 401, tier: 'rook',   range: '401–520', verdict: 'Master. Deep lines only.' },
    { min: 521, tier: 'king',   range: '521+',    verdict: 'Grandmaster. Nearly perfect board.' }
  ];

  const EPOCH_DATE = '2026-07-16';
  const ROUNDS = 7;
  const CATEGORIES = ['champion', 'country', 'opening', 'tactic', 'piece', 'bestmove', 'history'];

  const A = (display, tier, count, aliases, note) => ({ display, tier, count, aliases: aliases || [], note: note || '' });
  const P = (id, category, text, answers, extra) => Object.assign({ id, category, text, answers }, extra || {});
  const BM = (id, fen, text, display, tier, aliases, note) =>
    P(id, 'bestmove', text, [A(display, tier, null, aliases, note)], { kind: 'board', fen: fen });

  const BANK = {
    champion: [
      P('champ-name', 'champion', 'Name a world chess champion.', [
        A('Magnus Carlsen', 'pawn', 91400, ['Carlsen', 'Magnus']),
        A('Garry Kasparov', 'pawn', 86300, ['Kasparov', 'Gary Kasparov']),
        A('Bobby Fischer', 'pawn', 74800, ['Fischer', 'Robert Fischer']),
        A('Anatoly Karpov', 'bishop', 54200, ['Karpov']),
        A('Mikhail Tal', 'knight', 51600, ['Tal', 'Mihails Tals']),
        A('José Raúl Capablanca', 'bishop', 43800, ['Capablanca', 'Jose Raul Capablanca']),
        A('Viswanathan Anand', 'rook', 38900, ['Anand', 'Vishy Anand']),
        A('Vladimir Kramnik', 'rook', 32400, ['Kramnik']),
        A('Alexander Alekhine', 'rook', 27600, ['Alekhine']),
        A('Emanuel Lasker', 'rook', 22100, ['Lasker']),
        A('Tigran Petrosian', 'queen', 17600, ['Petrosian']),
        A('Boris Spassky', 'queen', 15900, ['Spassky']),
        A('Mikhail Botvinnik', 'queen', 12800, ['Botvinnik']),
        A('Max Euwe', 'queen', 9400, ['Euwe']),
        A('Wilhelm Steinitz', 'king', 7100, ['Steinitz']),
        A('Vasily Smyslov', 'king', 5300, ['Smyslov']),
        A('Ding Liren', 'king', 4100, ['Ding']),
        A('Gukesh Dommaraju', 'king', 3300, ['Gukesh', 'D Gukesh', 'Dommaraju Gukesh'])
      ]),

      P('champ-beat', 'champion', 'Name a player who beat a reigning world champion in a title match.', [
        A('Bobby Fischer', 'pawn', 61200, ['Fischer'], 'Spassky, 1972'),
        A('Garry Kasparov', 'pawn', 58900, ['Kasparov'], 'Karpov, 1985'),
        A('Magnus Carlsen', 'bishop', 48300, ['Carlsen'], 'Anand, 2013'),
        A('Vladimir Kramnik', 'rook', 32700, ['Kramnik'], 'Kasparov, 2000'),
        A('Alexander Alekhine', 'rook', 21400, ['Alekhine'], 'Capablanca, 1927'),
        A('José Raúl Capablanca', 'queen', 11200, ['Capablanca'], 'Lasker, 1921'),
        A('Max Euwe', 'queen', 13200, ['Euwe'], 'Alekhine, 1935'),
        A('Mikhail Botvinnik', 'knight', 11800, ['Botvinnik'], 'Smyslov, 1958 · Tal, 1961'),
        A('Vasily Smyslov', 'queen', 9800, ['Smyslov'], 'Botvinnik, 1957'),
        A('Mikhail Tal', 'queen', 8700, ['Tal'], 'Botvinnik, 1960'),
        A('Tigran Petrosian', 'queen', 7600, ['Petrosian'], 'Botvinnik, 1963'),
        A('Boris Spassky', 'queen', 6900, ['Spassky'], 'Petrosian, 1969'),
        A('Ding Liren', 'king', 3800, ['Ding'], 'Nepomniachtchi, 2023'),
        A('Gukesh Dommaraju', 'king', 3100, ['Gukesh'], 'Ding, 2024'),
        A('Emanuel Lasker', 'king', 2900, ['Lasker'], 'Steinitz, 1894')
      ]),

      P('champ-21', 'champion', 'Name a world chess champion from the 21st century.', [
        A('Magnus Carlsen', 'pawn', 78200, ['Carlsen']),
        A('Viswanathan Anand', 'bishop', 45100, ['Anand']),
        A('Vladimir Kramnik', 'bishop', 38400, ['Kramnik']),
        A('Ding Liren', 'rook', 19300, ['Ding']),
        A('Gukesh Dommaraju', 'rook', 16700, ['Gukesh'])
      ]),

      P('champ-young', 'champion', 'Name a player who became world champion before turning 24.', [
        A('Garry Kasparov', 'bishop', 41200, ['Kasparov'], '22'),
        A('Magnus Carlsen', 'bishop', 39600, ['Carlsen'], '22'),
        A('Mikhail Tal', 'rook', 22700, ['Tal'], '23'),
        A('Gukesh Dommaraju', 'queen', 11800, ['Gukesh'], '18')
      ]),

      P('champ-long', 'champion', 'Name a world champion who reigned for more than 10 years.', [
        A('Garry Kasparov', 'bishop', 35200, ['Kasparov'], '15 years'),
        A('Emanuel Lasker', 'rook', 27400, ['Lasker'], '27 years'),
        A('Alexander Alekhine', 'queen', 14300, ['Alekhine'], '17 years'),
        A('Anatoly Karpov', 'queen', 12600, ['Karpov'], '16 years across two reigns'),
        A('Mikhail Botvinnik', 'queen', 9100, ['Botvinnik'], '13 years across three reigns')
      ])
    ],

    country: [
      P('country-champ', 'country', 'Name a country that has produced a world chess champion.', [
        A('Russia', 'pawn', 68200, ['USSR', 'Soviet Union', 'Russian Federation']),
        A('United States', 'bishop', 44800, ['USA', 'US', 'America']),
        A('Norway', 'bishop', 43100, ['Norge']),
        A('India', 'rook', 31400, ['Bharat']),
        A('Cuba', 'rook', 27300, ['Republic of Cuba']),
        A('Germany', 'rook', 23600, ['Deutschland']),
        A('Netherlands', 'rook', 21800, ['Holland', 'The Netherlands']),
        A('China', 'queen', 16400, ['PRC']),
        A('Latvia', 'queen', 8900, ['Latvija']),
        A('Georgia', 'queen', 7600, ['Sakartvelo'])
      ]),

      P('country-india', 'country', 'Name a grandmaster from India.', [
        A('Viswanathan Anand', 'pawn', 52300, ['Anand']),
        A('Gukesh Dommaraju', 'bishop', 28100, ['Gukesh']),
        A('Rameshbabu Praggnanandhaa', 'bishop', 24600, ['Praggnanandhaa', 'Pragg']),
        A('Arjun Erigaisi', 'rook', 18700, ['Arjun']),
        A('Koneru Humpy', 'rook', 13600, ['Humpy']),
        A('Vidit Gujrathi', 'queen', 11200, ['Vidit']),
        A('Pentala Harikrishna', 'queen', 9400, ['Harikrishna']),
        A('Nihal Sarin', 'queen', 8800, ['Nihal']),
        A('Dronavalli Harika', 'king', 4100, ['Harika']),
        A('Krishnan Sasikiran', 'king', 3600, ['Sasikiran'])
      ]),

      P('country-usa', 'country', 'Name a grandmaster from the United States.', [
        A('Hikaru Nakamura', 'pawn', 49800, ['Nakamura', 'Hikaru']),
        A('Fabiano Caruana', 'pawn', 47300, ['Caruana']),
        A('Wesley So', 'bishop', 31200, ['So']),
        A('Levon Aronian', 'bishop', 27400, ['Aronian']),
        A('Hans Niemann', 'rook', 17200, ['Niemann']),
        A('Leinier Domínguez', 'rook', 15800, ['Dominguez', 'Leinier']),
        A('Sam Shankland', 'rook', 14100, ['Shankland']),
        A('Ray Robson', 'queen', 8900, ['Robson']),
        A('Sam Sevian', 'queen', 8100, ['Sevian']),
        A('Gata Kamsky', 'queen', 7300, ['Kamsky'])
      ]),

      P('country-norway', 'country', 'Name a grandmaster from Norway.', [
        A('Magnus Carlsen', 'pawn', 61100, ['Carlsen']),
        A('Simen Agdestein', 'rook', 14300, ['Agdestein']),
        A('Aryan Tari', 'queen', 8200, ['Tari']),
        A('Jon Ludvig Hammer', 'queen', 6400, ['Hammer']),
        A('Johan-Sebastian Christiansen', 'king', 2600, ['Christiansen']),
        A('Frode Urkedal', 'king', 2100, ['Urkedal']),
        A('Kjetil Lie', 'king', 1700, ['Lie'])
      ]),

      P('country-armenia', 'country', 'Name a grandmaster from Armenia.', [
        A('Levon Aronian', 'bishop', 33400, ['Aronian']),
        A('Vladimir Akopian', 'queen', 9100, ['Akopian']),
        A('Gabriel Sargissian', 'queen', 8700, ['Sargissian']),
        A('Sergei Movsesian', 'queen', 7600, ['Movsesian']),
        A('Rafael Vaganian', 'king', 3900, ['Vaganian']),
        A('Smbat Lputian', 'king', 3200, ['Lputian'])
      ])
    ],

    opening: [
      P('opening-name', 'opening', 'Name a chess opening.', [
        A('Sicilian Defense', 'pawn', 76400, ['Sicilian']),
        A('Italian Game', 'pawn', 71200, ['Italian']),
        A('Ruy López', 'pawn', 65800, ['Ruy Lopez', 'Spanish Opening', 'Spanish Game']),
        A("Queen's Gambit", 'pawn', 62300, ['Queens Gambit']),
        A('French Defense', 'bishop', 48100, ['French']),
        A('Caro-Kann Defense', 'bishop', 45600, ['Caro Kann', 'Caro-Kann']),
        A('London System', 'bishop', 44200, ['London']),
        A('English Opening', 'bishop', 39700, ['English']),
        A("King's Indian Defense", 'rook', 28400, ['Kings Indian', 'KID', "King's Indian"]),
        A('Nimzo-Indian Defense', 'rook', 26300, ['Nimzo Indian', 'Nimzo']),
        A('Grünfeld Defense', 'rook', 23100, ['Grunfeld']),
        A('Scotch Opening', 'rook', 21700, ['Scotch']),
        A('Vienna Game', 'rook', 19800, ['Vienna']),
        A('Dutch Defense', 'queen', 15400, ['Dutch']),
        A('Scandinavian Defense', 'queen', 14300, ['Scandinavian', 'Center Counter']),
        A('Pirc Defense', 'queen', 12900, ['Pirc']),
        A("Alekhine's Defense", 'queen', 11800, ['Alekhine Defense', 'Alekhine']),
        A('Catalan Opening', 'queen', 10700, ['Catalan']),
        A('Slav Defense', 'queen', 9900, ['Slav']),
        A('Benoni Defense', 'queen', 8700, ['Benoni']),
        A('Budapest Gambit', 'king', 6100, ['Budapest']),
        A('Bongcloud Opening', 'knight', 8300, ['Bongcloud', 'Bong Cloud'])
      ]),

      P('opening-e4', 'opening', 'Name an opening that begins with 1.e4.', [
        A('Italian Game', 'pawn', 58200, ['Italian']),
        A('Ruy López', 'pawn', 54100, ['Ruy Lopez', 'Spanish']),
        A('Sicilian Defense', 'pawn', 62400, ['Sicilian']),
        A('French Defense', 'bishop', 41200, ['French']),
        A('Caro-Kann Defense', 'bishop', 39700, ['Caro Kann']),
        A('Scotch Opening', 'bishop', 35400, ['Scotch']),
        A('Vienna Game', 'rook', 24600, ['Vienna']),
        A("King's Gambit", 'rook', 22800, ['Kings Gambit']),
        A('Scandinavian Defense', 'rook', 21100, ['Scandinavian']),
        A('Pirc Defense', 'queen', 14700, ['Pirc']),
        A("Alekhine's Defense", 'queen', 13200, ['Alekhine']),
        A('Modern Defense', 'queen', 11800, ['Modern'])
      ]),

      P('opening-d4', 'opening', 'Name an opening that begins with 1.d4.', [
        A("Queen's Gambit", 'pawn', 60300, ['Queens Gambit']),
        A('London System', 'pawn', 57100, ['London']),
        A("King's Indian Defense", 'bishop', 38900, ['Kings Indian', 'KID']),
        A('Nimzo-Indian Defense', 'bishop', 36700, ['Nimzo Indian', 'Nimzo']),
        A('Grünfeld Defense', 'rook', 24800, ['Grunfeld']),
        A('Catalan Opening', 'rook', 23100, ['Catalan']),
        A('Slav Defense', 'rook', 21900, ['Slav']),
        A('Dutch Defense', 'queen', 15600, ['Dutch']),
        A('Benoni Defense', 'queen', 13800, ['Benoni']),
        A('Benko Gambit', 'queen', 12100, ['Benko']),
        A('Trompowsky Attack', 'king', 6800, ['Trompowsky']),
        A('Colle System', 'king', 5900, ['Colle'])
      ]),

      P('opening-country', 'opening', 'Name a chess opening named after a country or region.', [
        A('Sicilian Defense', 'pawn', 61200, ['Sicilian']),
        A('French Defense', 'bishop', 42800, ['French']),
        A('English Opening', 'bishop', 39100, ['English']),
        A('Italian Game', 'bishop', 44800, ['Italian']),
        A('Spanish Opening', 'rook', 28600, ['Ruy Lopez', 'Ruy López']),
        A('Scandinavian Defense', 'rook', 24900, ['Scandinavian']),
        A('Dutch Defense', 'rook', 23400, ['Dutch']),
        A('Indian Defense', 'queen', 15800, ['Indian', "King's Indian", 'Nimzo-Indian', "King's Indian Defense", 'KID']),
        A('Russian Game', 'queen', 13200, ['Petrov Defense', 'Petrov']),
        A('Scotch Opening', 'queen', 12100, ['Scotch']),
        A('Vienna Game', 'queen', 11400, ['Vienna']),
        A('Budapest Gambit', 'king', 6600, ['Budapest']),
        A('Catalan Opening', 'king', 6100, ['Catalan']),
        A('Polish Opening', 'king', 5200, ['Polish'])
      ]),

      P('opening-person', 'opening', 'Name a chess opening named after a person.', [
        A('Ruy López', 'pawn', 57400, ['Ruy Lopez']),
        A('Caro-Kann Defense', 'bishop', 41300, ['Caro Kann']),
        A('Pirc Defense', 'bishop', 34600, ['Pirc']),
        A('Alekhine’s Defense', 'rook', 27800, ['Alekhine Defense', 'Alekhine']),
        A('Nimzo-Indian Defense', 'rook', 26400, ['Nimzo Indian', 'Nimzo']),
        A('Grünfeld Defense', 'rook', 23700, ['Grunfeld']),
        A('Benko Gambit', 'queen', 15100, ['Benko']),
        A('Marshall Attack', 'queen', 13800, ['Marshall']),
        A('Philidor Defense', 'queen', 12600, ['Philidor']),
        A('Bird Opening', 'queen', 10400, ['Bird']),
        A('Trompowsky Attack', 'king', 6900, ['Trompowsky']),
        A('Colle System', 'king', 6100, ['Colle']),
        A('Chigorin Defense', 'king', 5400, ['Chigorin']),
        A('Alapin Variation', 'king', 4900, ['Alapin']),
        A('Najdorf Variation', 'queen', 11800, ['Najdorf']),
        A('Winawer Variation', 'king', 4300, ['Winawer'])
      ])
    ],

    tactic: [
      P('tactic-name', 'tactic', 'Name a chess tactic.', [
        A('Fork', 'pawn', 82100),
        A('Pin', 'pawn', 78400),
        A('Sacrifice', 'bishop', 51200),
        A('Skewer', 'bishop', 46900),
        A('Discovered attack', 'bishop', 42100, ['Discovered check']),
        A('Double check', 'bishop', 39700),
        A('Zugzwang', 'rook', 27400),
        A('Deflection', 'rook', 24300),
        A('Decoy', 'rook', 22800),
        A('Zwischenzug', 'rook', 21100, ['In-between move', 'Intermediate move']),
        A('Smothered mate', 'queen', 13400),
        A('Back-rank mate', 'queen', 12600),
        A('Windmill', 'queen', 11800),
        A('Greek gift', 'queen', 9800, ['Greek gift sacrifice']),
        A('X-ray', 'queen', 8700, ['X-ray attack']),
        A('Overloading', 'king', 5400, ['Overload']),
        A('Interference', 'king', 4300),
        A('Desperado', 'king', 3900)
      ]),

      P('tactic-mate', 'tactic', 'Name a checkmating pattern.', [
        A("Scholar's mate", 'pawn', 61200, ['Scholars mate', 'Scholar mate']),
        A("Fool's mate", 'bishop', 45800, ['Fools mate', 'Fool mate']),
        A('Back-rank mate', 'bishop', 39100, ['Back rank mate', 'Back-rank checkmate']),
        A('Smothered mate', 'rook', 28600),
        A("Légal's mate", 'rook', 19700, ['Legals mate', 'Legal mate', 'Legal’s mate']),
        A('Anastasia’s mate', 'queen', 11400, ['Anastasias mate']),
        A('Arabian mate', 'queen', 10200),
        A("Boden's mate", 'queen', 8600, ['Bodens mate']),
        A('Opera mate', 'queen', 6900),
        A('Greco’s mate', 'king', 4800, ['Grecos mate']),
        A("Damiano's mate", 'king', 4100, ['Damianos mate']),
        A("Lolli's mate", 'king', 3600, ['Lollis mate']),
        A('Epaulette mate', 'king', 3200)
      ]),

      P('tactic-material', 'tactic', 'Name a way to win material.', [
        A('Fork', 'pawn', 76300),
        A('Pin', 'pawn', 72100),
        A('Skewer', 'bishop', 44600),
        A('Discovered attack', 'bishop', 38900),
        A('Double attack', 'bishop', 36700),
        A('Removing the defender', 'rook', 25100, ['Remove the defender']),
        A('Overloading', 'rook', 23400, ['Overload']),
        A('Deflection', 'rook', 21600),
        A('Decoy', 'rook', 20300),
        A('Zwischenzug', 'queen', 13700, ['In-between move']),
        A('X-ray', 'queen', 11900, ['X-ray attack']),
        A('Trap', 'queen', 10800),
        A('Promotion', 'queen', 9600)
      ]),

      P('tactic-illegal', 'tactic', 'Name an illegal move in chess.', [
        A('Moving into check', 'pawn', 58200, ['Leaving your king in check']),
        A('Moving a pawn backwards', 'bishop', 37100),
        A('Moving a knight in a straight line', 'bishop', 34100, ['Moving a knight like a bishop']),
        A('Castling through check', 'bishop', 34200),
        A('Castling out of check', 'bishop', 31800),
        A('Promoting a pawn to a king', 'rook', 26400),
        A('Castling after the king has moved', 'rook', 24600),
        A('Castling after the rook has moved', 'rook', 22800),
        A('Capturing your own piece', 'rook', 21900),
        A('Making two moves in a row', 'rook', 19400),
        A('Moving the king two squares without castling', 'queen', 11200),
        A('En passant at the wrong time', 'queen', 9800)
      ])
    ],

    piece: [
      P('piece-promote', 'piece', 'Name a piece a pawn can promote to.', [
        A('Queen', 'pawn', 91200),
        A('Knight', 'bishop', 48700),
        A('Rook', 'rook', 27600),
        A('Bishop', 'queen', 15400)
      ]),

      P('piece-diagonal', 'piece', 'Name a piece that can move diagonally.', [
        A('Bishop', 'pawn', 74300),
        A('Queen', 'pawn', 71800),
        A('King', 'bishop', 41200),
        A('Pawn', 'rook', 23700, [], 'Pawns capture diagonally.')
      ]),

      P('piece-backrank', 'piece', 'Name a piece that starts on the back rank.', [
        A('King', 'pawn', 68100),
        A('Queen', 'pawn', 66400),
        A('Rook', 'bishop', 39800),
        A('Bishop', 'bishop', 37100),
        A('Knight', 'rook', 24500)
      ]),

      P('piece-jump', 'piece', 'Name a piece that can jump over other pieces.', [
        A('Knight', 'pawn', 89100)
      ]),

      P('piece-value', 'piece', 'Name a piece worth more than a knight in standard material values.', [
        A('Queen', 'pawn', 78400),
        A('Rook', 'bishop', 41200)
      ])
    ],

    bestmove: [
      BM('bm-scholar', 'r1bqkb1r/pppp1ppp/2n2n2/4p2Q/2B1P3/8/PPPP1PPP/RNB1K1NR w KQkq - 4 4',
        'White to move. Mate in one.', 'Qxf7#', 'bishop',
        ['Qxf7', 'Qf7', 'Qf7#', 'Qxf7mate', 'queen takes f7', 'queen to f7', 'h5f7'],
        'Scholar’s mate.'),

      BM('bm-opera', '1n2kb1r/p4ppp/4q3/4p1B1/4P3/8/PPP2PPP/2KR4 w k - 0 17',
        'White to move. Mate in one.', 'Rd8#', 'queen',
        ['Rd8', 'rook d8', 'rook to d8', 'd1d8'],
        'The Opera Game, Morphy 1858.'),

      BM('bm-smother', 'r1b1kbnr/pppp1Npp/8/8/3nq3/8/PPPPBP1P/RNBQKR2 b Qkq - 1 7',
        'Black to move. Mate in one.', 'Nf3#', 'queen',
        ['Nf3', 'knight f3', 'knight to f3', 'd4f3'],
        'Blackburne Shilling Gambit.'),

      BM('bm-backrank', '6k1/5ppp/8/8/8/8/5PPP/4R1K1 w - - 0 1',
        'White to move. Mate in one.', 'Re8#', 'bishop',
        ['Re8', 'rook e8', 'rook to e8', 'e1e8'],
        'The classic back-rank mate.'),

      BM('bm-fork', 'k3r3/8/8/1N6/8/8/8/6K1 w - - 0 1',
        'White to move. Win the rook.', 'Nc7+', 'bishop',
        ['Nc7', 'knight c7', 'knight to c7', 'b5c7'],
        'A knight fork on the king and rook.'),

      BM('bm-arabian', '7k/p5p1/5N2/8/8/8/6K1/R7 w - - 0 1',
        'White to move. Mate in one.', 'Rh1#', 'rook',
        ['Rh1', 'rook h1', 'rook to h1', 'a1h1'],
        'Arabian mate: rook and knight at the edge.')
    ],

    history: [
      P('history-year', 'history', 'Name a year in which a World Chess Championship was decided.', [
        A('1972', 'pawn', 61200, [], 'Fischer–Spassky'),
        A('2023', 'bishop', 42100, [], 'Ding–Nepomniachtchi'),
        A('2024', 'bishop', 39800, [], 'Gukesh–Ding'),
        A('1985', 'bishop', 38600, [], 'Kasparov–Karpov'),
        A('2013', 'bishop', 36400, [], 'Carlsen–Anand'),
        A('2000', 'rook', 27100, [], 'Kramnik–Kasparov'),
        A('2016', 'rook', 23100, [], 'Carlsen–Karjakin'),
        A('2021', 'rook', 22400, [], 'Carlsen–Nepomniachtchi'),
        A('1927', 'rook', 21400, [], 'Alekhine–Capablanca'),
        A('1886', 'queen', 12400, [], 'Steinitz–Zukertort'),
        A('1935', 'queen', 11200, [], 'Euwe–Alekhine'),
        A('1948', 'queen', 9800, [], 'Botvinnik wins the title tournament'),
        A('1957', 'queen', 8700, [], 'Smyslov–Botvinnik'),
        A('1960', 'queen', 8100, [], 'Tal–Botvinnik'),
        A('1963', 'queen', 7600, [], 'Petrosian–Botvinnik'),
        A('1969', 'queen', 7100, [], 'Spassky–Petrosian'),
        A('1978', 'queen', 6900, [], 'Karpov–Korchnoi'),
        A('1990', 'queen', 6600, [], 'Kasparov–Karpov'),
        A('2006', 'queen', 6200, [], 'Kramnik–Topalov'),
        A('1894', 'king', 4800, [], 'Lasker–Steinitz'),
        A('1921', 'king', 4300, [], 'Capablanca–Lasker'),
        A('1937', 'king', 3900, [], 'Alekhine–Euwe'),
        A('1958', 'king', 3600, [], 'Botvinnik–Smyslov'),
        A('1961', 'king', 3200, [], 'Botvinnik–Tal'),
        A('2007', 'king', 2900, [], 'Anand wins the title tournament'),
        A('2008', 'king', 2800, [], 'Anand–Kramnik'),
        A('2010', 'king', 2600, [], 'Anand–Topalov'),
        A('2012', 'king', 2400, [], 'Anand–Gelfand'),
        A('2014', 'king', 2300, [], 'Carlsen–Anand'),
        A('2018', 'king', 2200, [], 'Carlsen–Caruana')
      ]),

      P('history-1800', 'history', 'Name a world champion born in the 1800s.', [
        A('José Raúl Capablanca', 'bishop', 31200, ['Capablanca'], '1888'),
        A('Emanuel Lasker', 'rook', 23600, ['Lasker'], '1868'),
        A('Alexander Alekhine', 'rook', 24800, ['Alekhine'], '1892'),
        A('Wilhelm Steinitz', 'rook', 21400, ['Steinitz'], '1836')
      ]),

      P('history-1972', 'history', 'Who did Bobby Fischer defeat in 1972?', [
        A('Boris Spassky', 'rook', 28100, ['Spassky'])
      ]),

      P('history-2013', 'history', 'Who did Magnus Carlsen defeat in 2013?', [
        A('Viswanathan Anand', 'bishop', 33400, ['Anand'])
      ]),

      P('history-2024', 'history', 'Who did Gukesh defeat in 2024?', [
        A('Ding Liren', 'rook', 24600, ['Ding'])
      ]),

      P('history-2000', 'history', 'Who did Vladimir Kramnik defeat in 2000?', [
        A('Garry Kasparov', 'queen', 14300, ['Kasparov'])
      ])
    ]
  };

  /* Rarity is relative to each prompt: the answer fewest players pick is the King.
     Single-answer prompts keep the tier declared above. */
  const LADDER = ['pawn', 'knight', 'bishop', 'rook', 'queen', 'king'];
  const applyRarity = () => {
    Object.values(BANK).flat().forEach((p) => {
      if (p.answers.length < 2) return;
      p.answers.slice().sort((a, b) => (b.count || 0) - (a.count || 0)).forEach((a, i) => {
        a.tier = LADDER[Math.round(i / (p.answers.length - 1) * (LADDER.length - 1))];
      });
    });
  };
  applyRarity();

  /* Daily pick: bag-style, so a prompt can't repeat until its whole category is used. */
  const mulberry32 = (seed) => () => {
    seed |= 0; seed = seed + 0x6D2B79F5 | 0;
    let t = Math.imul(seed ^ seed >>> 15, 1 | seed);
    t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t;
    return ((t ^ t >>> 14) >>> 0) / 4294967296;
  };
  const shuffled = (arr, rnd) => {
    const a = arr.slice();
    for (let i = a.length - 1; i > 0; i--) {
      const j = Math.floor(rnd() * (i + 1));
      [a[i], a[j]] = [a[j], a[i]];
    }
    return a;
  };
  const hashStr = (s) => {
    let h = 2166136261;
    for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); }
    return h >>> 0;
  };
  const seedFor = (cat, cycle) => (hashStr(cat) ^ Math.imul(cycle + 1, 2654435761)) >>> 0;
  const pickFor = (cat, step) => {
    const pool = BANK[cat];
    const n = pool.length;
    if (n < 2) return pool[0];
    const cycle = Math.floor(step / n);
    const pos = step % n;
    const seq = shuffled(pool, mulberry32(seedFor(cat, cycle)));
    if (cycle > 0) {
      // don't repeat the previous cycle's last prompt at the boundary
      const prev = shuffled(pool, mulberry32(seedFor(cat, cycle - 1)));
      if (seq[0] === prev[n - 1]) [seq[0], seq[1]] = [seq[1], seq[0]];
    }
    return seq[pos];
  };
  /* Days #152-158 are hand-set so the week reuses none of the prompts served in the
     weeks either side of it (bag boundaries alone allowed that). Ids not in the loaded
     bank fall back to the normal pick. */
  const DAY_OVERRIDES = {
    152: { champion: 'champ-late', country: 'country-olympiad', opening: 'opening-name', tactic: 'tactic-name', piece: 'piece-dutch', bestmove: 'bm-anastasia', history: 'history-year' },
    153: { champion: 'champ-blitz', country: 'country-russia', opening: 'opening-person', tactic: 'tactic-illegal', piece: 'piece-long-move', bestmove: 'bm-arabian', history: 'history-19th' },
    154: { champion: 'champ-world-cup', country: 'country-champ', opening: 'opening-country', tactic: 'tactic-endgame', piece: 'piece-backrank', bestmove: 'bm-backrank', history: 'history-hosts' },
    155: { champion: 'champ-defended', country: 'country-india', opening: 'opening-after-nf3-9', tactic: 'tactic-german', piece: 'piece-check', bestmove: 'bm-bishop-skewer', history: 'history-engines' },
    156: { champion: 'champ-2800', country: 'country-usa', opening: 'opening-d4', tactic: 'tactic-mate-shape', piece: 'piece-letter', bestmove: 'bm-boden', history: 'history-screen' },
    157: { champion: 'champ-women-21', country: 'country-china', opening: 'opening-e4', tactic: 'tactic-positional', piece: 'piece-light', bestmove: 'bm-budapest', history: 'history-candidates-2013' },
    158: { champion: 'champ-challenger', country: 'country-netherlands', opening: 'opening-sicilian', tactic: 'tactic-rook', piece: 'piece-onestep', bestmove: 'bm-caro-smother', history: 'history-games' }
  };

  const pickDay = (day) => {
    const step = Math.max(0, day - 1);
    const order = shuffled(CATEGORIES, mulberry32(day * 2654435761 % 2147483647));
    const set = DAY_OVERRIDES[day];
    return order.map((cat) => (set && set[cat] && BANK[cat].find((p) => p.id === set[cat])) || pickFor(cat, step));
  };

  window.KR = { TIERS, BANDS, EPOCH_DATE, ROUNDS, CATEGORIES, BANK, applyRarity, pickDay };
})();
