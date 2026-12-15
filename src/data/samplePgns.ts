export interface SamplePgn {
  id: string;
  title: string;
  subtitle: string;
  tag: string;
  pgn: string;
}

export const SAMPLE_PGNS: SamplePgn[] = [
  {
    id: 'beginner-blunder',
    title: 'Club Clash: Tactical Blunders',
    subtitle: 'Italian Game with hanging pieces, forks & missed mates',
    tag: 'Tactical Mistakes',
    pgn: `[Event "Club Rapid"]
[Site "Local"]
[Date "2025.02.10"]
[White "Alex (1150)"]
[Black "Sam (1120)"]
[Result "1-0"]

1. e4 e5 2. Nf3 Nc6 3. Bc4 Bc5 4. c3 Nf6 5. d4 exd4 6. cxd4 Bb4+
7. Bd2 Bxd2+ 8. Nbxd2 d5 9. exd5 Nxd5 10. Qb3 Na5 11. Qa4+ c6
12. Bxd5 Qxd5 13. O-O O-O 14. Rfe1 b6 15. Re5 Qd6 16. Rae1 f6
17. Re7 Bd7 18. Qc2 Rae8 19. Rxe8 Rxe8 20. Rxe8+ Bxe8 21. Ne4 Qd5
22. Nc3 Qc4 23. Qe4 Bf7 24. Qe7 h6 25. Qxa7 Qb4 26. Qa8+ Kh7
27. Qe4+ Bg6 28. Qe2 Nc4 29. Nd1 Nxb2 30. Nxb2 Qc3 31. Nd1 Qa1
32. Nh4 Bc2 33. Qxc2+ 1-0`,
  },
  {
    id: 'immortal-sacrifice',
    title: 'The Opera Game (Morphy, 1858)',
    subtitle: 'Classic Immortal-style sacrifices & rapid development',
    tag: 'Sacrifices & Brilliant',
    pgn: `[Event "Paris Opera"]
[Site "Paris FRA"]
[Date "1858.11.02"]
[White "Paul Morphy"]
[Black "Duke Karl / Count Isouard"]
[Result "1-0"]

1. e4 e5 2. Nf3 d6 3. d4 Bg4 4. dxe5 Bxf3 5. Qxf3 dxe5
6. Bc4 Nf6 7. Qb3 Qe7 8. Nc3 c6 9. Bg5 b5 10. Nxb5 cxb5
11. Bxb5+ Nbd7 12. O-O-O Rd8 13. Rxd7 Rxd7 14. Rd1 Qe6
15. Bxd7+ Nxd7 16. Qb8+ Nxb8 17. Rd8# 1-0`,
  },
  {
    id: 'positional-masterclass',
    title: 'Positional Squeeze (Queen’s Gambit)',
    subtitle: 'Clean strategic maneuvering & endgame conversion',
    tag: 'Clean Positional',
    pgn: `[Event "Masters Invitational"]
[Site "Vienna"]
[Date "2024.08.15"]
[White "GM Elena Vance"]
[Black "IM Marcus Cole"]
[Result "1-0"]

1. d4 d5 2. c4 e6 3. Nc3 Nf6 4. cxd5 exd5 5. Bg5 Be7 6. e3 O-O
7. Bd3 Nbd7 8. Qc2 Re8 9. Nf3 c6 10. O-O Nf8 11. Rab1 a5
12. a3 Ne4 13. Bxe7 Qxe7 14. Bxe4 dxe4 15. Nd2 f5 16. b4 axb4
17. axb4 Be6 18. b5 Rec8 19. bxc6 Rxc6 20. Qb2 Rac8 21. Rfc1 b6
22. Ne2 Rxc1+ 23. Rxc1 Rxc1+ 24. Nxc1 Qc7 25. Ne2 Nd7 26. Nf4 Bf7
27. h4 Nf6 28. d5 Nxd5 29. Nxd5 Bxd5 30. Qd4 Qc5 31. Qe5 g6
32. h5 Bf7 33. Qb8+ Kg7 34. hxg6 hxg6 35. Nf1 b5 36. Ng3 b4 1-0`,
  },
];
