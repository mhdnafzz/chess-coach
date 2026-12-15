export interface OpeningEntry {
  eco: string;
  name: string;
  /** Space-separated SAN moves from starting position */
  moves: string;
  /** 1-sentence historical or strategic commentary for the top Coach speech bubble */
  lore: string;
}

/**
 * Built-in dictionary of common ECO openings (first 2–12 plies) with strategic/historical lore.
 */
export const ECO_OPENINGS: OpeningEntry[] = [
  { eco: 'A00', name: 'Polish Opening (Sokolsky)', moves: 'b4', lore: 'Also known as the Orangutan Opening, b4 seeks immediate queenside space and fianchettoes the dark-squared bishop.' },
  { eco: 'A01', name: 'Nimzo-Larsen Attack', moves: 'b3', lore: 'Popularized by Bent Larsen, b3 prepares to control the long a1-h8 diagonal from the flank.' },
  { eco: 'A04', name: 'Reti Opening', moves: 'Nf3', lore: 'Richard Reti’s hypermodern choice develops a knight first to control the center from a distance before committing pawns.' },
  { eco: 'A06', name: 'Reti Opening: Nimzo-Larsen Variation', moves: 'Nf3 d5 b3', lore: 'White combines knight development with a queenside fianchetto to put pressure on Black’s d5 pawn.' },
  { eco: 'A10', name: 'English Opening', moves: 'c4', lore: 'The English Opening fights for the d5 square from the flank and often leads to rich, flexible middlegames.' },
  { eco: 'A15', name: 'English Opening: Anglo-Indian Defense', moves: 'c4 Nf6', lore: 'Black develops flexibly with Nf6, keeping options open for either a King’s Indian or Nimzo-style setup.' },
  { eco: 'A20', name: 'English Opening: Reversed Sicilian', moves: 'c4 e5', lore: 'Black seizes central space with e5, creating a Sicilian Defense structure where White has an extra tempo.' },
  { eco: 'A22', name: 'English Opening: Bremen System', moves: 'c4 e5 Nc3 Nf6', lore: 'Both sides develop naturally toward the center in this classic Reversed Sicilian battleground.' },
  { eco: 'A40', name: "Queen's Pawn Game", moves: 'd4', lore: 'Opening with d4 stakes an immediate claim in the center and tends to produce strategic, structured games.' },
  { eco: 'A45', name: 'Trompowsky Attack', moves: 'd4 Nf6 Bg5', lore: 'White immediately pins or challenges Black’s knight to sidestep heavy Queen’s Indian and Grünfeld theory.' },
  { eco: 'A46', name: 'Torre Attack', moves: 'd4 Nf6 Nf3 e6 Bg5', lore: 'Named after Carlos Torre, this solid system aims for harmonious development and kingside pressure.' },
  { eco: 'A53', name: 'Old Indian Defense', moves: 'd4 Nf6 c4 d6', lore: 'Black builds a compact, resilient pawn structure with d6 before deciding how to challenge the center.' },
  { eco: 'A57', name: 'Benko Gambit', moves: 'd4 Nf6 c4 c5 d5 b5', lore: 'Black sacrifices a flank pawn for long-term queenside pressure along the open a- and b-files.' },
  { eco: 'A60', name: 'Benoni Defense', moves: 'd4 Nf6 c4 c5 d5', lore: 'White gains central space with d5 while Black prepares dynamic queenside counterplay.' },
  { eco: 'A80', name: 'Dutch Defense', moves: 'd4 f5', lore: 'An aggressive asymmetrical reply where Black immediately fights for control of the e4 square.' },

  { eco: 'B00', name: "King's Pawn Opening", moves: 'e4', lore: 'Bobby Fischer called 1. e4 "best by test"—it opens lines for both the queen and king’s bishop immediately.' },
  { eco: 'B01', name: 'Scandinavian Defense', moves: 'e4 d5', lore: 'One of the oldest recorded openings, Black immediately challenges White’s central e4 pawn on move one.' },
  { eco: 'B01', name: 'Scandinavian Defense: Modern Variation', moves: 'e4 d5 exd5 Nf6', lore: 'Instead of recapturing with the queen right away, Black develops the knight to avoid losing early tempi.' },
  { eco: 'B01', name: 'Scandinavian Defense: Main Line', moves: 'e4 d5 exd5 Qxd5 Nc3 Qa5', lore: 'Black’s queen retreats to a5, pinning the c3 knight and keeping pressure on the queenside.' },
  { eco: 'B02', name: "Alekhine's Defense", moves: 'e4 Nf6', lore: 'Alexander Alekhine’s provocative defense lures White’s central pawns forward so they can be undermined later.' },
  { eco: 'B06', name: 'Modern Defense', moves: 'e4 g6', lore: 'Black allows White a broad pawn center with the plan of fianchettoing the bishop to g7 and striking back later.' },
  { eco: 'B07', name: 'Pirc Defense', moves: 'e4 d6 d4 Nf6 Nc3', lore: 'A hypermodern setup where Black invites White to build a center, aiming for sharp counterattacks.' },
  { eco: 'B10', name: 'Caro-Kann Defense', moves: 'e4 c6', lore: 'Prized for its rock-solid pawn structure, the Caro-Kann prepares ...d5 while keeping the light-squared bishop free.' },
  { eco: 'B12', name: 'Caro-Kann Defense: Advance Variation', moves: 'e4 c6 d4 d5 e5', lore: 'White grabs space with e5, while Black looks to develop the c8 bishop and undermine the d4-e5 chain.' },
  { eco: 'B13', name: 'Caro-Kann Defense: Exchange Variation', moves: 'e4 c6 d4 d5 exd5 cxd5', lore: 'White clarifies the center early, leading to balanced play around the half-open c-file.' },
  { eco: 'B18', name: 'Caro-Kann Defense: Classical Variation', moves: 'e4 c6 d4 d5 Nc3 dxe4 Nxe4 Bf5', lore: 'Black achieves the ideal Caro-Kann goal: placing the light-squared bishop actively outside the pawn chain.' },
  { eco: 'B20', name: 'Sicilian Defense', moves: 'e4 c5', lore: 'The Sicilian is Black’s most combative reply to 1. e4, fighting for the d4 square asymmetrically.' },
  { eco: 'B21', name: 'Sicilian Defense: Smith-Morra Gambit', moves: 'e4 c5 d4 cxd4 c3', lore: 'White offers a pawn for rapid development and open lines against Black’s uncastled king.' },
  { eco: 'B22', name: 'Sicilian Defense: Alapin Variation', moves: 'e4 c5 c3', lore: 'A practical anti-Sicilian that prepares d4 to build a strong central pawn duo.' },
  { eco: 'B23', name: 'Sicilian Defense: Closed Variation', moves: 'e4 c5 Nc3', lore: 'White avoids open tactical battles in favor of a slower kingside buildup.' },
  { eco: 'B30', name: 'Sicilian Defense: Old Sicilian', moves: 'e4 c5 Nf3 Nc6', lore: 'Black develops the queenside knight first, keeping central pawn breaks flexible.' },
  { eco: 'B32', name: 'Sicilian Defense: Open', moves: 'e4 c5 Nf3 Nc6 d4 cxd4 Nxd4', lore: 'White opens the center, trading a flank c-pawn for Black’s central d-pawn.' },
  { eco: 'B33', name: 'Sicilian Defense: Sveshnikov Variation', moves: 'e4 c5 Nf3 Nc6 d4 cxd4 Nxd4 Nf6 Nc3 e5', lore: 'Black accepts a backward d6 pawn in exchange for active piece play and central kicking.' },
  { eco: 'B40', name: 'Sicilian Defense: Pin / French Variation', moves: 'e4 c5 Nf3 e6', lore: 'A flexible Sicilian move order preparing ...d5 or ...a6 without committing the d-pawn yet.' },
  { eco: 'B50', name: 'Sicilian Defense: Modern Variations', moves: 'e4 c5 Nf3 d6', lore: 'Black controls the e5 square and prepares to enter the Najdorf or Dragon complexes.' },
  { eco: 'B54', name: 'Sicilian Defense: Open', moves: 'e4 c5 Nf3 d6 d4 cxd4 Nxd4', lore: 'The Open Sicilian begins in earnest, promising dynamic, double-edged play for both sides.' },
  { eco: 'B70', name: 'Sicilian Defense: Dragon Variation', moves: 'e4 c5 Nf3 d6 d4 cxd4 Nxd4 Nf6 Nc3 g6', lore: 'Black fianchettoes the dark-squared bishop to g7, creating a fierce attacking diagonal—and a sharp opposite-side castling race.' },
  { eco: 'B80', name: 'Sicilian Defense: Scheveningen Variation', moves: 'e4 c5 Nf3 d6 d4 cxd4 Nxd4 Nf6 Nc3 e6', lore: 'Black forms a resilient "small center" with pawns on d6 and e6, ready to absorb White’s attack.' },
  { eco: 'B90', name: 'Sicilian Defense: Najdorf Variation', moves: 'e4 c5 Nf3 d6 d4 cxd4 Nxd4 Nf6 Nc3 a6', lore: 'The Cadillac of chess openings—Bobby Fischer and Garry Kasparov’s favorite weapon for playing for a win with Black.' },
  { eco: 'B96', name: 'Sicilian Defense: Najdorf, English Attack', moves: 'e4 c5 Nf3 d6 d4 cxd4 Nxd4 Nf6 Nc3 a6 Be3', lore: 'White sets up a dangerous kingside pawn storm with Be3, f3, Qd2, and O-O-O.' },

  { eco: 'C00', name: 'French Defense', moves: 'e4 e6', lore: 'The French Defense prepares a solid ...d5 challenge while creating a tense central pawn chain.' },
  { eco: 'C01', name: 'French Defense: Exchange Variation', moves: 'e4 e6 d4 d5 exd5 exd5', lore: 'White releases the central tension early, leading to symmetrical pawns and open e-file play.' },
  { eco: 'C02', name: 'French Defense: Advance Variation', moves: 'e4 e6 d4 d5 e5', lore: 'White clamps down on the center with e5 while Black immediately targets the base of the chain with ...c5.' },
  { eco: 'C10', name: 'French Defense: Classical / Rubinstein', moves: 'e4 e6 d4 d5 Nc3', lore: 'White defends e4 with the knight, entering the sharpest mainlines of the French Defense.' },
  { eco: 'C11', name: 'French Defense: Classical Variation', moves: 'e4 e6 d4 d5 Nc3 Nf6', lore: 'Black develops the knight to pressure e4, inviting White to push e5 or pin with Bg5.' },
  { eco: 'C15', name: 'French Defense: Winawer Variation', moves: 'e4 e6 d4 d5 Nc3 Bb4', lore: 'Black pins the c3 knight to undermine e4, often leading to imbalanced, tactical battles.' },
  { eco: 'C20', name: "King's Pawn Game", moves: 'e4 e5', lore: 'The classic symmetrical opening leads to open diagonals, rapid development, and tactical skirmishes.' },
  { eco: 'C21', name: 'Center Game / Danish Gambit', moves: 'e4 e5 d4 exd4 c3', lore: 'A romantic-era gambit where White sacrifices pawns for blistering bishop and queen activity.' },
  { eco: 'C23', name: "Bishop's Opening", moves: 'e4 e5 Bc4', lore: 'One of the oldest openings in chess, aiming the bishop directly at Black’s vulnerable f7 square.' },
  { eco: 'C25', name: 'Vienna Game', moves: 'e4 e5 Nc3', lore: 'White guards e4 and keeps the f-pawn free to advance with f4 in a delayed King’s Gambit.' },
  { eco: 'C30', name: "King's Gambit", moves: 'e4 e5 f4', lore: 'A fiery romantic gambit sacrificing the f-pawn to open the f-file and seize the center.' },
  { eco: 'C33', name: "King's Gambit Accepted", moves: 'e4 e5 f4 exf4', lore: 'Black accepts the gambit pawn, daring White to prove compensation against the kingside.' },
  { eco: 'C40', name: "King's Knight Opening", moves: 'e4 e5 Nf3', lore: 'The most popular second move in chess, developing a piece while immediately attacking e5.' },
  { eco: 'C41', name: 'Philidor Defense', moves: 'e4 e5 Nf3 d6', lore: 'The Philidor used to be very popular, but isn’t seen much by top players these days because it can feel slightly passive.' },
  { eco: 'C42', name: "Petrov's Defense", moves: 'e4 e5 Nf3 Nf6', lore: 'Black counterattacks White’s e4 pawn instead of defending e5, known for its rock-solid reputation at grandmaster level.' },
  { eco: 'C44', name: 'Scotch Game', moves: 'e4 e5 Nf3 Nc6 d4', lore: 'Revived by Garry Kasparov in the 1990s, White opens the center immediately on move three.' },
  { eco: 'C45', name: 'Scotch Game: Classical', moves: 'e4 e5 Nf3 Nc6 d4 exd4 Nxd4', lore: 'White recaptures in the center with the knight, gaining open lines for both bishops.' },
  { eco: 'C46', name: 'Three Knights Opening', moves: 'e4 e5 Nf3 Nc6 Nc3', lore: 'A quiet, principled developing move that invites Black into the Four Knights Game.' },
  { eco: 'C47', name: 'Four Knights Game', moves: 'e4 e5 Nf3 Nc6 Nc3 Nf6', lore: 'All four knights enter the fray early, leading to symmetrical yet subtle maneuvering.' },
  { eco: 'C50', name: 'Italian Game', moves: 'e4 e5 Nf3 Nc6 Bc4', lore: 'One of the oldest openings in chess, targeting the weak f7 square and preparing quick castling.' },
  { eco: 'C51', name: 'Evans Gambit', moves: 'e4 e5 Nf3 Nc6 Bc4 Bc5 b4', lore: 'Captain Evans’ famous 1824 gambit sacrifices a wing pawn to build a massive center with tempo.' },
  { eco: 'C53', name: 'Italian Game: Giuoco Piano', moves: 'e4 e5 Nf3 Nc6 Bc4 Bc5', lore: 'Meaning "Quiet Game" in Italian, this classical line can explode into sharp central tactics.' },
  { eco: 'C54', name: 'Italian Game: Giuoco Pianissimo', moves: 'e4 e5 Nf3 Nc6 Bc4 Bc5 c3 Nf6 d3', lore: 'A modern grandmaster favorite where White builds a slow, flexible center before launching an attack.' },
  { eco: 'C55', name: 'Italian Game: Two Knights Defense', moves: 'e4 e5 Nf3 Nc6 Bc4 Nf6', lore: 'Black counters actively with Nf6, attacking e4 rather than mirroring Bc5.' },
  { eco: 'C57', name: 'Italian Game: Fried Liver Attack', moves: 'e4 e5 Nf3 Nc6 Bc4 Nf6 Ng5 d5 exd5 Nxd5 Nxf7', lore: 'A wild tactical sacrifice on f7 that drags Black’s king into the center of the board!' },
  { eco: 'C60', name: 'Ruy Lopez (Spanish Opening)', moves: 'e4 e5 Nf3 Nc6 Bb5', lore: 'Named after 16th-century Spanish priest Ruy López, this timeless opening puts long-term pressure on e5.' },
  { eco: 'C65', name: 'Ruy Lopez: Berlin Defense', moves: 'e4 e5 Nf3 Nc6 Bb5 Nf6', lore: 'The "Berlin Wall" became famous in the 2000 World Championship for its near-impenetrable solidity.' },
  { eco: 'C68', name: 'Ruy Lopez: Exchange Variation', moves: 'e4 e5 Nf3 Nc6 Bb5 a6 Bxc6', lore: 'White trades bishop for knight early to damage Black’s queenside pawns and aim for a favorable endgame.' },
  { eco: 'C78', name: 'Ruy Lopez: Morphy Defense', moves: 'e4 e5 Nf3 Nc6 Bb5 a6 Ba4 Nf6 O-O', lore: 'Paul Morphy popularized 3...a6 to question the Spanish bishop before developing the kingside.' },
  { eco: 'C84', name: 'Ruy Lopez: Closed', moves: 'e4 e5 Nf3 Nc6 Bb5 a6 Ba4 Nf6 O-O Be7', lore: 'The Closed Ruy Lopez is a rich strategic battleground favored by world champions for over a century.' },
  { eco: 'C88', name: 'Ruy Lopez: Closed, Anti-Marshall', moves: 'e4 e5 Nf3 Nc6 Bb5 a6 Ba4 Nf6 O-O Be7 Re1 b5 Bb3 O-O', lore: 'Both sides complete development in the main line before White builds central tension with c3 and d4.' },

  { eco: 'D00', name: "Queen's Pawn Game", moves: 'd4 d5', lore: 'Both sides stake an equal claim in the center, leading to classical strategic struggles.' },
  { eco: 'D02', name: 'London System', moves: 'd4 d5 Nf3 Nf6 Bf4', lore: 'A reliable, low-theory system where White develops the dark-squared bishop outside the pawn chain early.' },
  { eco: 'D02', name: 'London System', moves: 'd4 Nf6 Nf3 d5 Bf4', lore: 'A flexible move order into the London System, aiming for a rock-solid pyramid of pawns.' },
  { eco: 'D00', name: 'London System', moves: 'd4 d5 Bf4', lore: 'White brings the dark-squared bishop to f4 right away to control the e5 square.' },
  { eco: 'D06', name: "Queen's Gambit", moves: 'd4 d5 c4', lore: 'Not a true gambit since Black cannot safely hold the pawn, c4 immediately challenges Black’s d5 stronghold.' },
  { eco: 'D07', name: "Queen's Gambit Declined: Chigorin", moves: 'd4 d5 c4 Nc6', lore: 'Mikhail Chigorin’s unconventional reply prioritizes active piece play over pawn structure.' },
  { eco: 'D10', name: 'Slav Defense', moves: 'd4 d5 c4 c6', lore: 'Black supports d5 with the c-pawn so the light-squared bishop isn’t hemmed in by ...e6.' },
  { eco: 'D15', name: 'Slav Defense: Three Knights', moves: 'd4 d5 c4 c6 Nf3 Nf6 Nc3', lore: 'Both sides develop their knights harmoniously in one of the most respected defenses to 1. d4.' },
  { eco: 'D20', name: "Queen's Gambit Accepted", moves: 'd4 d5 c4 dxc4', lore: 'Black captures the c4 pawn to open the center and seek active piece counterplay.' },
  { eco: 'D30', name: "Queen's Gambit Declined", moves: 'd4 d5 c4 e6', lore: 'A classical, ultra-reliable defense that keeps a firm grip on the central d5 square.' },
  { eco: 'D35', name: "Queen's Gambit Declined: Exchange", moves: 'd4 d5 c4 e6 Nc3 Nf6 cxd5 exd5', lore: 'White clarifies the center, often launching a queenside minority attack.' },
  { eco: 'D37', name: "Queen's Gambit Declined: Classical", moves: 'd4 d5 c4 e6 Nc3 Nf6 Nf3', lore: 'Both sides develop toward a classic central tension battle.' },
  { eco: 'D70', name: 'Grünfeld Defense', moves: 'd4 Nf6 c4 g6 Nc3 d5', lore: 'Ernst Grünfeld’s dynamic defense lets White build a big center only to attack it with pieces and ...c5.' },
  { eco: 'D85', name: 'Grünfeld Defense: Exchange Variation', moves: 'd4 Nf6 c4 g6 Nc3 d5 cxd5 Nxd5 e4', lore: 'White erects a commanding pawn center while Black targets d4 with the g7 bishop and ...c5.' },

  { eco: 'E00', name: 'Catalan Opening', moves: 'd4 Nf6 c4 e6 g3', lore: 'Combining Queen’s Gambit pressure with a kingside fianchetto, the Catalan exerts long-term diagonal squeeze.' },
  { eco: 'E12', name: "Queen's Indian Defense", moves: 'd4 Nf6 c4 e6 Nf3 b6', lore: 'Black fianchettoes on b7 to fight for control of the central e4 square.' },
  { eco: 'E20', name: 'Nimzo-Indian Defense', moves: 'd4 Nf6 c4 e6 Nc3 Bb4', lore: 'Aron Nimzowitsch’s masterpiece pins the c3 knight to fight for e4 without occupying it with pawns.' },
  { eco: 'E60', name: "King's Indian Defense", moves: 'd4 Nf6 c4 g6', lore: 'A favorite of Kasparov and Fischer—Black concedes central space early to launch a ferocious kingside storm.' },
  { eco: 'E70', name: "King's Indian Defense: Classical", moves: 'd4 Nf6 c4 g6 Nc3 Bg7 e4 d6', lore: 'Black completes the fianchetto and prepares ...e5 to challenge White’s broad center.' },
  { eco: 'E90', name: "King's Indian Defense: Main Line", moves: 'd4 Nf6 c4 g6 Nc3 Bg7 e4 d6 Nf3 O-O', lore: 'Both sides castle and brace for opposite-wing attacks: White on the queenside, Black on the kingside.' },
];

export function matchOpening(
  sanMoves: string[]
): { eco: string; name: string; plyLength: number; lore: string } | null {
  if (sanMoves.length === 0) return null;

  let bestMatch: { eco: string; name: string; plyLength: number; lore: string } | null = null;
  const maxCheck = Math.min(sanMoves.length, 14);
  const currentLine = sanMoves.slice(0, maxCheck);

  for (const entry of ECO_OPENINGS) {
    const entryMoves = entry.moves.split(' ');
    if (entryMoves.length > currentLine.length) continue;
    let matches = true;
    for (let i = 0; i < entryMoves.length; i++) {
      if (entryMoves[i] !== currentLine[i]) {
        matches = false;
        break;
      }
    }
    if (matches && (!bestMatch || entryMoves.length > bestMatch.plyLength)) {
      bestMatch = {
        eco: entry.eco,
        name: entry.name,
        plyLength: entryMoves.length,
        lore: entry.lore,
      };
    }
  }

  return bestMatch;
}
