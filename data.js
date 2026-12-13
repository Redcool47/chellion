/* Chellion - shared constants. Prompt banks, answers and grading live in the
   Worker (chellion-api); the browser never receives them. */
(function () {
  'use strict';

  const TIERS = {
    pawn:   { id: 'pawn',   name: 'Pawn',   score: 10,  rank: 1, piece: 'wP', color: 'var(--tier-pawn)',   blurb: 'The first move anyone sees. Still counts.' },
    knight: { id: 'knight', name: 'Knight', score: 25,  rank: 2, piece: 'wN', color: 'var(--tier-knight)', blurb: 'A jump most players never look for.' },
    bishop: { id: 'bishop', name: 'Bishop', score: 45,  rank: 3, piece: 'wB', color: 'var(--tier-bishop)', blurb: 'Quiet diagonal. A strong find.' },
    rook:   { id: 'rook',   name: 'Rook',   score: 65,  rank: 4, piece: 'wR', color: 'var(--tier-rook)',   blurb: 'Heavy piece. Few get this far.' },
    queen:  { id: 'queen',  name: 'Queen',  score: 85,  rank: 5, piece: 'wQ', color: 'var(--tier-queen)',  blurb: 'A crushing find. Almost nobody sees it.' },
    king:   { id: 'king',   name: 'One in a Chellion', score: 100, rank: 6, piece: 'wK', color: 'var(--tier-king)',   blurb: 'The rarest answer in the whole board. One in a Chellion.' }
  };

  const BANDS = [
    { min: 0,   tier: 'pawn',   range: '0–150',   verdict: 'Beginner. Plenty of board left.' },
    { min: 151, tier: 'knight', range: '151–280', verdict: 'Club player. Steady moves.' },
    { min: 281, tier: 'bishop', range: '281–400', verdict: 'Tournament player. Sharp play.' },
    { min: 401, tier: 'rook',   range: '401–520', verdict: 'Master. Deep lines only.' },
    { min: 521, tier: 'king',   range: '521+',    verdict: 'Grandmaster. Nearly perfect board.' }
  ];

  const EPOCH_DATE = '2026-12-13';
  const ROUNDS = 7;

  window.KR = { TIERS, BANDS, EPOCH_DATE, ROUNDS };
})();
