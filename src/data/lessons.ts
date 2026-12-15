export type LessonPhase = 'fundamentals' | 'tactics' | 'strategy' | 'endgames';

export interface LessonChallenge {
  id: string;
  fen: string;
  playerColor: 'w' | 'b';
  prompt: string;
  solutionUci: string;
  solutionSan: string;
  successText: string;
  hintSquare: string;
}

export interface LessonNode {
  id: string;
  phase: LessonPhase;
  title: string;
  subtitle: string;
  icon: string;
  coachGreeting: string;
  challenges: LessonChallenge[];
}

export interface EndgameScenario {
  id: string;
  title: string;
  description: string;
  fen: string;
  playerColor: 'w' | 'b';
  goal: string;
}

export const PHASE_META: Record<
  LessonPhase,
  { label: string; color: string; description: string }
> = {
  fundamentals: {
    label: 'Phase 1: Fundamentals',
    color: '#81b64c',
    description: 'Master piece values, castling safety, and essential checkmates.',
  },
  tactics: {
    label: 'Phase 2: Tactics',
    color: '#f59e0b',
    description: 'Spot forks, pins, skewers, and discovered attacks instantly.',
  },
  strategy: {
    label: 'Phase 3: Strategy',
    color: '#38bdf8',
    description: 'Control the center, seize open files, and protect your king.',
  },
  endgames: {
    label: 'Phase 4: Endgames',
    color: '#10b981',
    description: 'Convert pawn advantages and master essential rook & king endgames.',
  },
};

export const LESSONS: LessonNode[] = [
  {
    id: 'fund-checkmate',
    phase: 'fundamentals',
    title: 'Checkmate Patterns',
    subtitle: 'Deliver mate in one move',
    icon: '👑',
    coachGreeting: 'Spot the winning checkmate! Look for unprotected squares near the enemy king.',
    challenges: [
      {
        id: 'mate-1',
        fen: '6k1/5ppp/8/8/8/8/5PPP/3R2K1 w - - 0 1',
        playerColor: 'w',
        prompt: 'Black’s king is trapped behind its own pawns. Deliver a back-rank checkmate!',
        solutionUci: 'd1d8',
        solutionSan: 'Rd8#',
        successText: 'Rd8# is correct! The rook delivers a classic back-rank checkmate.',
        hintSquare: 'd1',
      },
      {
        id: 'mate-2',
        fen: 'r1bqkb1r/pppp1ppp/2n2n2/4p2Q/2B1P3/8/PPPP1PPP/RNB1K1NR w KQkq - 4 4',
        playerColor: 'w',
        prompt: 'Both your Queen and Bishop are eyeing f7. Find the famous Scholar’s Mate!',
        solutionUci: 'h5f7',
        solutionSan: 'Qxf7#',
        successText: 'Qxf7# is checkmate! The bishop on c4 defends your queen on f7.',
        hintSquare: 'h5',
      },
      {
        id: 'mate-3',
        fen: '6k1/3R4/6K1/8/8/8/8/8 w - - 0 1',
        playerColor: 'w',
        prompt: 'Your King cuts off Black’s escape squares. Deliver checkmate with the Rook!',
        solutionUci: 'd7d8',
        solutionSan: 'Rd8#',
        successText: 'Rd8# is checkmate! Your King on g6 covers f7, g7, and h7.',
        hintSquare: 'd7',
      },
    ],
  },
  {
    id: 'fund-castling',
    phase: 'fundamentals',
    title: 'King Safety & Castling',
    subtitle: 'Tuck your king away and connect rooks',
    icon: '🏰',
    coachGreeting: 'Castling early protects your king and brings your rook into the game!',
    challenges: [
      {
        id: 'castle-1',
        fen: 'r1bqk2r/pppp1ppp/2n2n2/2b1p3/2B1P3/5N2/PPPP1PPP/RNBQK2R w KQkq - 4 4',
        playerColor: 'w',
        prompt: 'Your bishop and knight are developed. Castle kingside to keep your king safe!',
        solutionUci: 'e1g1',
        solutionSan: 'O-O',
        successText: 'O-O is correct! Your king is tucked safely behind g2/h2 and your rook eyes the e-file.',
        hintSquare: 'e1',
      },
      {
        id: 'castle-2',
        fen: 'r1bq1rk1/ppp2ppp/2np1n2/2b1p3/2B1P3/2NP1N2/PPP2PPP/R1BQ1RK1 w - - 0 7',
        playerColor: 'w',
        prompt: 'Black has developed calmly. Pin Black’s knight on f6 to the queen!',
        solutionUci: 'c1g5',
        solutionSan: 'Bg5',
        successText: 'Bg5 is correct! You develop your last minor piece with a strong pin.',
        hintSquare: 'c1',
      },
    ],
  },
  {
    id: 'tac-forks',
    phase: 'tactics',
    title: 'Knight & Queen Forks',
    subtitle: 'Attack two targets at once',
    icon: '🍴',
    coachGreeting: 'A fork attacks two high-value pieces simultaneously so your opponent can only save one!',
    challenges: [
      {
        id: 'fork-1',
        fen: 'r3k3/8/8/3N4/8/8/8/4K3 w - - 0 1',
        playerColor: 'w',
        prompt: 'Black’s King and Rook are on the 8th rank. Jump your Knight to fork them both!',
        solutionUci: 'd5c7',
        solutionSan: 'Nc7+',
        successText: 'Nc7+ is a royal fork! It checks the King on e8 and attacks the Rook on a8.',
        hintSquare: 'd5',
      },
      {
        id: 'fork-2',
        fen: '4k3/8/8/8/r7/8/2Q5/4K3 w - - 0 1',
        playerColor: 'w',
        prompt: 'Black’s King is on e8 and Rook is undefended on a4. Fork them both with your Queen!',
        solutionUci: 'c2e4',
        solutionSan: 'Qe4+',
        successText: 'Qe4+ forks the King on e8 and the Rook on a4!',
        hintSquare: 'c2',
      },
    ],
  },
  {
    id: 'tac-pins',
    phase: 'tactics',
    title: 'Pins & Skewers',
    subtitle: 'Exploit pieces lined up on files & diagonals',
    icon: '📌',
    coachGreeting: 'When two enemy pieces share a line, a bishop, rook, or queen can freeze or win them!',
    challenges: [
      {
        id: 'pin-1',
        fen: '4k3/4q3/8/8/8/8/8/R3K3 w - - 0 1',
        playerColor: 'w',
        prompt: 'Black’s Queen and King sit on the e-file. Pin the Queen to the King with your Rook!',
        solutionUci: 'a1e1',
        solutionSan: 'Re1',
        successText: 'Re1 pins the Queen to the King—Black cannot move the Queen away!',
        hintSquare: 'a1',
      },
      {
        id: 'skewer-1',
        fen: '6q1/8/4k3/8/8/8/2B5/4K3 w - - 0 1',
        playerColor: 'w',
        prompt: 'Black’s King on e6 and Queen on g8 share the same diagonal. Skewer them with your Bishop!',
        solutionUci: 'c2b3',
        solutionSan: 'Bb3+',
        successText: 'Bb3+ skewers the King on e6 and wins the Queen on g8!',
        hintSquare: 'c2',
      },
    ],
  },
  {
    id: 'strat-center',
    phase: 'strategy',
    title: 'Control The Center',
    subtitle: 'Claim d4, e4, d5, and e5',
    icon: '🎯',
    coachGreeting: 'Learn how to control the center, one of the key principles in chess.',
    challenges: [
      {
        id: 'center-1',
        fen: 'rnbqkbnr/pppp1ppp/4p3/8/4P3/8/PPPP1PPP/RNBQKBNR w KQkq - 0 2',
        playerColor: 'w',
        prompt: 'Black just played e6. How can you claim full control of the central squares?',
        solutionUci: 'd2d4',
        solutionSan: 'd4',
        successText: 'd4 is correct - Well played! Controls the center and opens lines for your dark-squared bishop.',
        hintSquare: 'd2',
      },
      {
        id: 'center-2',
        fen: 'rnbqkbnr/ppp2ppp/4p3/3p4/3PP3/8/PPP2PPP/RNBQKBNR w KQkq - 0 3',
        playerColor: 'w',
        prompt: 'Black challenged your center with ...d5. Develop your queenside knight to defend e4 and pressure d5!',
        solutionUci: 'b1c3',
        solutionSan: 'Nc3',
        successText: 'Nc3 is correct! It develops toward the center and defends your e4 pawn.',
        hintSquare: 'b1',
      },
      {
        id: 'center-3',
        fen: 'r1bqkbnr/pppp1ppp/2n5/4p3/4P3/5N2/PPPP1PPP/RNBQKB1R w KQkq - 2 3',
        playerColor: 'w',
        prompt: 'Your knight on f3 attacks e5 and Black defended with Nc6. Develop your bishop to target f7 and control d5!',
        solutionUci: 'f1c4',
        solutionSan: 'Bc4',
        successText: 'Bc4 is correct! The Italian Bishop controls key central dark squares and eyes f7.',
        hintSquare: 'f1',
      },
      {
        id: 'center-4',
        fen: 'r1bqkbnr/pppp1ppp/2n5/1B2p3/4P3/5N2/PPPP1PPP/RNBQK2R b KQkq - 3 3',
        playerColor: 'b',
        prompt: 'White played Bb5 (the Ruy Lopez). Challenge the bishop immediately with Morphy’s Defense!',
        solutionUci: 'a7a6',
        solutionSan: 'a6',
        successText: 'a6 is correct! It questions the bishop immediately and gains queenside space.',
        hintSquare: 'a7',
      },
    ],
  },
  {
    id: 'end-kp',
    phase: 'endgames',
    title: 'Pawn Promotion & Opposition',
    subtitle: 'Escort your passed pawn to victory',
    icon: '♟️',
    coachGreeting: 'In king and pawn endgames, the king becomes an attacking piece—lead with your king!',
    challenges: [
      {
        id: 'end-1',
        fen: '8/8/8/4k3/8/4K3/4P3/8 w - - 0 1',
        playerColor: 'w',
        prompt: 'Advance your king in front of your pawn to seize the opposition!',
        solutionUci: 'e3d4',
        solutionSan: 'Kd4',
        successText: 'Kd4 is strong! Advancing the king ahead of the pawn is the golden rule of pawn endgames.',
        hintSquare: 'e3',
      },
      {
        id: 'end-2',
        fen: '6k1/4P3/6K1/8/8/8/8/8 w - - 0 1',
        playerColor: 'w',
        prompt: 'Your pawn is on the 7th rank! Promote it to a Queen.',
        solutionUci: 'e7e8q',
        solutionSan: 'e8=Q#',
        successText: 'e8=Q# promotes with immediate checkmate!',
        hintSquare: 'e7',
      },
    ],
  },
];

export const ENDGAME_SCENARIOS: EndgameScenario[] = [
  {
    id: 'endgame-kp',
    title: 'King + Pawn vs. King',
    description: 'Practice the opposition and escorting your pawn to promotion.',
    fen: '4k3/8/8/8/8/4K3/4P3/8 w - - 0 1',
    playerColor: 'w',
    goal: 'Promote your e2 pawn and deliver checkmate.',
  },
  {
    id: 'endgame-kr',
    title: 'King + Rook vs. King',
    description: 'Use the box method to push the enemy king to the edge.',
    fen: '8/8/4k3/8/8/8/8/R3K3 w - - 0 1',
    playerColor: 'w',
    goal: 'Checkmate Black’s king with your Rook and King.',
  },
  {
    id: 'endgame-bb',
    title: 'Two Bishops Checkmate',
    description: 'Coordinate both bishops with your king to drive the lone king to a corner.',
    fen: '8/8/4k3/8/8/8/2BB4/4K3 w - - 0 1',
    playerColor: 'w',
    goal: 'Deliver checkmate with the bishop pair.',
  },
];
