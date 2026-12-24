import type { FootballPlayer, Position } from './types';
import type { CardTier, UTCard } from './worldData';

export type MakeStarFn = (
  id: string,
  name: string,
  shortName: string,
  number: number,
  position: Position,
  nationality: string,
  attrs: FootballPlayer['attrs'],
  skinIdx: number,
  hairIdx: number,
  hairStyle: FootballPlayer['hairStyle'],
  age?: number,
) => FootballPlayer;

type StarSpec = [
  id: string,
  name: string,
  shortName: string,
  num: number,
  pos: Position,
  nation: string,
  club: string,
  tier: CardTier,
  cost: number,
  pace: number,
  sho: number,
  pas: number,
  dri: number,
  def: number,
  phy: number,
  skin: number,
  hair: number,
  style: FootballPlayer['hairStyle'],
  age: number,
  gk?: number,
  featured?: boolean,
];

// Every requested country superstar & football legend not already defined in worldData.ts.
// Combined with INITIAL_UT_CARDS base entries, all 28 countries + More Legends are 100% covered.
const EXTRA_SPECS: StarSpec[] = [
  // Argentina
  ['ut-messi', 'Lionel Messi', 'MESSI', 10, 'FWD', 'Argentina', 'Inter Miami', 'totw', 6800, 88, 94, 96, 98, 38, 68, 1, 1, 'short', 38, undefined, true],
  ['ut-icon-maradona', 'Diego Maradona', 'MARADONA', 10, 'FWD', 'Argentina', 'ICON', 'icon', 7400, 92, 93, 94, 99, 44, 78, 2, 0, 'curly', 26, undefined, true],
  ['ut-dimaria', 'Ángel Di María', 'DI MARÍA', 11, 'FWD', 'Argentina', 'Benfica', 'gold', 3100, 86, 83, 88, 89, 48, 66, 1, 0, 'short', 37],
  ['ut-julian', 'Julián Álvarez', 'ÁLVAREZ', 19, 'FWD', 'Argentina', 'Atlético Madrid', 'totw', 3900, 88, 88, 82, 87, 56, 78, 1, 1, 'short', 26],
  ['ut-lautaro', 'Lautaro Martínez', 'LAUTARO', 10, 'FWD', 'Argentina', 'Inter Milan', 'totw', 4200, 86, 90, 78, 86, 52, 85, 1, 0, 'fade', 28],
  ['ut-dybala', 'Paulo Dybala', 'DYBALA', 21, 'FWD', 'Argentina', 'AS Roma', 'gold', 3300, 83, 86, 86, 90, 42, 64, 0, 1, 'short', 32],
  ['ut-enzo', 'Enzo Fernández', 'ENZO', 8, 'MID', 'Argentina', 'Chelsea', 'gold', 3200, 76, 78, 88, 84, 78, 80, 1, 1, 'fade', 25],
  ['ut-macallister', 'Alexis Mac Allister', 'MAC ALLISTER', 10, 'MID', 'Argentina', 'Liverpool', 'gold', 3400, 78, 82, 88, 86, 79, 78, 0, 2, 'short', 27],
  ['ut-emimartinez', 'Emiliano Martínez', 'E. MARTÍNEZ', 23, 'GK', 'Argentina', 'Aston Villa', 'totw', 3600, 52, 26, 76, 48, 28, 86, 1, 1, 'short', 33, 91],
  ['ut-icon-aguero', 'Sergio Agüero', 'AGÜERO', 10, 'FWD', 'Argentina', 'ICON', 'icon', 5400, 89, 93, 79, 90, 38, 78, 1, 0, 'short', 28],

  // Portugal (Bruno Fernandes & Rúben Dias already in base)
  ['ut-ronaldo', 'Cristiano Ronaldo', 'RONALDO', 7, 'FWD', 'Portugal', 'Al-Nassr', 'totw', 6900, 90, 96, 84, 91, 40, 88, 2, 0, 'short', 39, undefined, true],
  ['ut-bsilva', 'Bernardo Silva', 'B. SILVA', 20, 'MID', 'Portugal', 'Man City', 'gold', 3900, 80, 82, 89, 93, 70, 68, 1, 1, 'short', 31],
  ['ut-felix', 'João Félix', 'J. FÉLIX', 11, 'FWD', 'Portugal', 'AC Milan', 'gold', 2900, 84, 82, 83, 89, 44, 68, 1, 1, 'short', 26],
  ['ut-leao', 'Rafael Leão', 'LEÃO', 17, 'FWD', 'Portugal', 'AC Milan', 'totw', 4400, 95, 84, 81, 91, 36, 80, 4, 0, 'curly', 26],
  ['ut-jota', 'Diogo Jota', 'JOTA', 20, 'FWD', 'Portugal', 'Liverpool', 'gold', 3300, 85, 86, 79, 86, 56, 76, 1, 1, 'short', 29],
  ['ut-icon-pepe', 'Pepe', 'PEPE', 3, 'DEF', 'Portugal', 'ICON', 'icon', 5100, 81, 56, 72, 68, 93, 94, 2, 0, 'short', 31],
  ['ut-icon-figo', 'Luís Figo', 'FIGO', 7, 'FWD', 'Portugal', 'ICON', 'icon', 5800, 90, 88, 92, 93, 46, 78, 1, 1, 'short', 28],
  ['ut-icon-deco', 'Deco', 'DECO', 20, 'MID', 'Portugal', 'ICON', 'icon', 5200, 80, 82, 93, 92, 66, 74, 2, 1, 'short', 29],

  // Brazil (Vinícius Jr, Ronaldinho, Roberto Carlos already in base)
  ['ut-neymar', 'Neymar Jr.', 'NEYMAR', 10, 'FWD', 'Brazil', 'Santos FC', 'totw', 5200, 91, 88, 89, 96, 38, 66, 2, 0, 'fade', 33, undefined, true],
  ['ut-icon-pele', 'Pelé', 'PELÉ', 10, 'FWD', 'Brazil', 'ICON', 'icon', 7800, 96, 97, 93, 98, 56, 84, 4, 0, 'short', 25, undefined, true],
  ['ut-icon-r9', 'Ronaldo Nazário', 'RONALDO R9', 9, 'FWD', 'Brazil', 'ICON', 'icon', 7300, 97, 96, 82, 96, 44, 86, 3, 0, 'short', 23, undefined, true],
  ['ut-icon-kaka', 'Kaká', 'KAKÁ', 22, 'MID', 'Brazil', 'ICON', 'icon', 5900, 92, 88, 90, 93, 56, 76, 1, 1, 'short', 26],
  ['ut-rodrygo', 'Rodrygo', 'RODRYGO', 11, 'FWD', 'Brazil', 'Real Madrid', 'gold', 3800, 91, 84, 82, 89, 46, 68, 3, 0, 'fade', 25],
  ['ut-raphinha', 'Raphinha', 'RAPHINHA', 11, 'FWD', 'Brazil', 'FC Barcelona', 'totw', 4200, 92, 86, 85, 89, 54, 76, 2, 0, 'fade', 29],
  ['ut-icon-rivaldo', 'Rivaldo', 'RIVALDO', 10, 'FWD', 'Brazil', 'ICON', 'icon', 5900, 88, 92, 90, 94, 44, 78, 3, 0, 'short', 28],
  ['ut-icon-romario', 'Romário', 'ROMÁRIO', 11, 'FWD', 'Brazil', 'ICON', 'icon', 6000, 91, 95, 80, 93, 36, 72, 3, 0, 'short', 28],
  ['ut-icon-garrincha', 'Garrincha', 'GARRINCHA', 7, 'FWD', 'Brazil', 'ICON', 'icon', 6300, 94, 88, 90, 98, 42, 70, 3, 0, 'short', 26],
  ['ut-marcelo', 'Marcelo', 'MARCELO', 12, 'DEF', 'Brazil', 'ICON', 'icon', 5400, 86, 76, 88, 90, 85, 78, 3, 0, 'afro', 28],
  ['ut-alisson', 'Alisson Becker', 'ALISSON', 1, 'GK', 'Brazil', 'Liverpool', 'gold', 3800, 54, 24, 82, 50, 26, 84, 1, 1, 'short', 33, 91],

  // France (Mbappé & Zidane already in base)
  ['ut-icon-henry', 'Thierry Henry', 'HENRY', 14, 'FWD', 'France', 'ICON', 'icon', 6600, 95, 93, 86, 94, 48, 82, 4, 0, 'short', 27, undefined, true],
  ['ut-benzema', 'Karim Benzema', 'BENZEMA', 9, 'FWD', 'France', 'Al-Ittihad', 'totw', 4500, 83, 92, 86, 89, 44, 82, 2, 0, 'short', 37],
  ['ut-griezmann', 'Antoine Griezmann', 'GRIEZMANN', 7, 'FWD', 'France', 'Atlético Madrid', 'gold', 3800, 82, 87, 89, 89, 64, 74, 0, 2, 'short', 34],
  ['ut-dembele', 'Ousmane Dembélé', 'DEMBÉLÉ', 10, 'FWD', 'France', 'PSG', 'totw', 4300, 95, 84, 84, 92, 38, 66, 4, 0, 'fade', 28],
  ['ut-pogba', 'Paul Pogba', 'POGBA', 6, 'MID', 'France', 'AS Monaco', 'gold', 3400, 78, 83, 89, 88, 72, 86, 4, 0, 'fade', 32],
  ['ut-kante', "N'Golo Kanté", 'KANTÉ', 13, 'MID', 'France', 'Al-Ittihad', 'gold', 3800, 82, 70, 82, 84, 91, 86, 5, 0, 'short', 34],
  ['ut-giroud', 'Olivier Giroud', 'GIROUD', 9, 'FWD', 'France', 'LAFC', 'gold', 2400, 62, 85, 76, 74, 44, 86, 0, 2, 'short', 38],
  ['ut-camavinga', 'Eduardo Camavinga', 'CAMAVINGA', 6, 'MID', 'France', 'Real Madrid', 'gold', 3500, 83, 72, 84, 86, 83, 82, 5, 0, 'curly', 23],

  // England (Bellingham, Cole Palmer, Beckham already in base)
  ['ut-kane', 'Harry Kane', 'KANE', 9, 'FWD', 'England', 'Bayern Munich', 'totw', 4600, 74, 95, 88, 84, 52, 85, 0, 3, 'short', 32, undefined, true],
  ['ut-saka', 'Bukayo Saka', 'SAKA', 7, 'FWD', 'England', 'Arsenal', 'totw', 4200, 88, 85, 86, 90, 60, 74, 4, 0, 'fade', 24],
  ['ut-foden', 'Phil Foden', 'FODEN', 47, 'MID', 'England', 'Man City', 'gold', 4000, 86, 84, 87, 92, 58, 66, 0, 2, 'fade', 25],
  ['ut-icon-rooney', 'Wayne Rooney', 'ROONEY', 10, 'FWD', 'England', 'ICON', 'icon', 5900, 87, 92, 86, 87, 56, 91, 0, 2, 'short', 26],
  ['ut-icon-gerrard', 'Steven Gerrard', 'GERRARD', 8, 'MID', 'England', 'ICON', 'icon', 5700, 83, 89, 92, 86, 84, 86, 0, 2, 'short', 27],
  ['ut-icon-lampard', 'Frank Lampard', 'LAMPARD', 8, 'MID', 'England', 'ICON', 'icon', 5600, 78, 91, 90, 84, 78, 84, 0, 2, 'short', 28],
  ['ut-icon-terry', 'John Terry', 'TERRY', 26, 'DEF', 'England', 'ICON', 'icon', 5200, 72, 58, 74, 66, 94, 92, 0, 2, 'short', 29],
  ['ut-rashford', 'Marcus Rashford', 'RASHFORD', 10, 'FWD', 'England', 'Aston Villa', 'gold', 3100, 91, 84, 79, 85, 44, 76, 4, 0, 'fade', 28],

  // Spain (Lamine Yamal, Pedri, Casillas already in base)
  ['ut-gavi', 'Gavi', 'GAVI', 6, 'MID', 'Spain', 'FC Barcelona', 'gold', 3300, 81, 74, 85, 87, 79, 78, 0, 2, 'short', 21],
  ['ut-icon-xavi', 'Xavi Hernández', 'XAVI', 6, 'MID', 'Spain', 'ICON', 'icon', 6100, 80, 80, 98, 94, 72, 70, 1, 1, 'short', 28],
  ['ut-icon-iniesta', 'Andrés Iniesta', 'INIESTA', 8, 'MID', 'Spain', 'ICON', 'icon', 6200, 82, 80, 95, 97, 64, 68, 0, 1, 'short', 27],
  ['ut-ramos', 'Sergio Ramos', 'RAMOS', 4, 'DEF', 'Spain', 'Monterrey', 'icon', 5500, 80, 72, 78, 76, 94, 92, 1, 1, 'short', 30],
  ['ut-icon-villa', 'David Villa', 'VILLA', 7, 'FWD', 'Spain', 'ICON', 'icon', 5400, 89, 93, 82, 89, 44, 74, 1, 1, 'short', 27],
  ['ut-icon-torres', 'Fernando Torres', 'TORRES', 9, 'FWD', 'Spain', 'ICON', 'icon', 5400, 93, 91, 78, 86, 42, 82, 0, 3, 'short', 25],
  ['ut-rodri', 'Rodri', 'RODRI', 16, 'MID', 'Spain', 'Man City', 'totw', 4900, 72, 82, 91, 84, 90, 88, 1, 1, 'short', 29, undefined, true],
  ['ut-carvajal', 'Dani Carvajal', 'CARVAJAL', 2, 'DEF', 'Spain', 'Real Madrid', 'gold', 3500, 84, 62, 83, 81, 86, 84, 1, 1, 'short', 33],

  // Germany
  ['ut-kroos', 'Toni Kroos', 'KROOS', 8, 'MID', 'Germany', 'ICON', 'icon', 5600, 68, 84, 97, 86, 78, 74, 0, 3, 'short', 31],
  ['ut-tmuller', 'Thomas Müller', 'MÜLLER', 25, 'FWD', 'Germany', 'Bayern Munich', 'gold', 3100, 74, 86, 85, 82, 58, 74, 0, 3, 'short', 35],
  ['ut-neuer', 'Manuel Neuer', 'NEUER', 1, 'GK', 'Germany', 'Bayern Munich', 'icon', 5300, 56, 30, 88, 56, 30, 88, 0, 3, 'short', 32, 94],
  ['ut-icon-klose', 'Miroslav Klose', 'KLOSE', 11, 'FWD', 'Germany', 'ICON', 'icon', 5200, 84, 92, 74, 82, 48, 82, 0, 2, 'short', 29],
  ['ut-icon-ozil', 'Mesut Özil', 'ÖZIL', 10, 'MID', 'Germany', 'ICON', 'icon', 5300, 82, 78, 95, 92, 40, 62, 1, 0, 'short', 26],
  ['ut-musiala', 'Jamal Musiala', 'MUSIALA', 42, 'MID', 'Germany', 'Bayern Munich', 'totw', 4400, 88, 84, 86, 94, 64, 70, 2, 1, 'curly', 22],
  ['ut-wirtz', 'Florian Wirtz', 'WIRTZ', 10, 'MID', 'Germany', 'Leverkusen', 'totw', 4300, 85, 83, 90, 92, 58, 68, 0, 2, 'short', 22],
  ['ut-icon-beckenbauer', 'Franz Beckenbauer', 'BECKENBAUER', 5, 'DEF', 'Germany', 'ICON', 'icon', 6800, 86, 78, 92, 88, 97, 88, 0, 2, 'short', 28],
  ['ut-icon-gmuller', 'Gerd Müller', 'G. MÜLLER', 13, 'FWD', 'Germany', 'ICON', 'icon', 6400, 86, 97, 74, 88, 44, 84, 0, 2, 'short', 27],
  ['ut-icon-lahm', 'Philipp Lahm', 'LAHM', 16, 'DEF', 'Germany', 'ICON', 'icon', 5600, 86, 62, 88, 85, 93, 74, 0, 3, 'short', 29],

  // Netherlands (Virgil van Dijk already in base)
  ['ut-icon-cruyff', 'Johan Cruyff', 'CRUYFF', 14, 'FWD', 'Netherlands', 'ICON', 'icon', 7100, 93, 93, 93, 97, 50, 78, 0, 2, 'short', 26, undefined, true],
  ['ut-icon-robben', 'Arjen Robben', 'ROBBEN', 11, 'FWD', 'Netherlands', 'ICON', 'icon', 5700, 94, 90, 84, 93, 38, 70, 0, 3, 'short', 28],
  ['ut-icon-rvp', 'Robin van Persie', 'VAN PERSIE', 9, 'FWD', 'Netherlands', 'ICON', 'icon', 5400, 85, 94, 84, 88, 40, 76, 0, 2, 'short', 29],
  ['ut-icon-gullit', 'Ruud Gullit', 'GULLIT', 10, 'MID', 'Netherlands', 'ICON', 'icon', 6900, 90, 91, 90, 91, 88, 92, 3, 0, 'afro', 26, undefined, true],
  ['ut-icon-sneijder', 'Wesley Sneijder', 'SNEIJDER', 10, 'MID', 'Netherlands', 'ICON', 'icon', 5300, 82, 88, 93, 88, 60, 74, 0, 3, 'short', 26],
  ['ut-icon-bergkamp', 'Dennis Bergkamp', 'BERGKAMP', 10, 'FWD', 'Netherlands', 'ICON', 'icon', 5800, 83, 92, 91, 94, 42, 76, 0, 3, 'short', 28],
  ['ut-icon-seedorf', 'Clarence Seedorf', 'SEEDORF', 10, 'MID', 'Netherlands', 'ICON', 'icon', 5400, 83, 86, 89, 88, 82, 88, 4, 0, 'afro', 28],
  ['ut-fdejong', 'Frenkie de Jong', 'DE JONG', 21, 'MID', 'Netherlands', 'FC Barcelona', 'gold', 3800, 83, 72, 89, 89, 80, 78, 0, 4, 'short', 28],

  // Italy (Paolo Maldini already in base)
  ['ut-icon-buffon', 'Gianluigi Buffon', 'BUFFON', 1, 'GK', 'Italy', 'ICON', 'icon', 6100, 52, 24, 78, 48, 28, 88, 0, 1, 'short', 29, 96],
  ['ut-icon-pirlo', 'Andrea Pirlo', 'PIRLO', 21, 'MID', 'Italy', 'ICON', 'icon', 5900, 74, 82, 98, 92, 76, 70, 0, 1, 'short', 30],
  ['ut-icon-totti', 'Francesco Totti', 'TOTTI', 10, 'FWD', 'Italy', 'ICON', 'icon', 5700, 82, 92, 92, 91, 44, 80, 0, 2, 'short', 28],
  ['ut-icon-delpiero', 'Alessandro Del Piero', 'DEL PIERO', 10, 'FWD', 'Italy', 'ICON', 'icon', 5800, 86, 93, 90, 93, 42, 72, 0, 1, 'short', 27],
  ['ut-icon-cannavaro', 'Fabio Cannavaro', 'CANNAVARO', 5, 'DEF', 'Italy', 'ICON', 'icon', 5600, 84, 52, 72, 70, 96, 90, 1, 1, 'short', 31],
  ['ut-icon-chiellini', 'Giorgio Chiellini', 'CHIELLINI', 3, 'DEF', 'Italy', 'ICON', 'icon', 5100, 76, 52, 70, 64, 94, 94, 0, 1, 'short', 31],
  ['ut-donnarumma', 'Gianluigi Donnarumma', 'DONNARUMMA', 99, 'GK', 'Italy', 'PSG', 'gold', 3600, 52, 22, 74, 46, 26, 86, 0, 1, 'short', 26, 90],

  // Norway (Erling Haaland already in base)
  ['ut-odegaard', 'Martin Ødegaard', 'ØDEGAARD', 8, 'MID', 'Norway', 'Arsenal', 'gold', 4000, 80, 82, 92, 89, 64, 68, 0, 4, 'short', 27],
  ['ut-sorloth', 'Alexander Sørloth', 'SØRLOTH', 9, 'FWD', 'Norway', 'Atlético Madrid', 'gold', 2600, 82, 85, 72, 76, 44, 88, 0, 4, 'short', 30],

  // Belgium (De Bruyne & Courtois already in base)
  ['ut-icon-hazard', 'Eden Hazard', 'HAZARD', 10, 'FWD', 'Belgium', 'ICON', 'icon', 5600, 91, 86, 88, 96, 38, 70, 0, 2, 'short', 27],
  ['ut-lukaku', 'Romelu Lukaku', 'LUKAKU', 9, 'FWD', 'Belgium', 'Napoli', 'gold', 3100, 84, 87, 74, 78, 42, 92, 5, 0, 'short', 32],
  ['ut-icon-kompany', 'Vincent Kompany', 'KOMPANY', 4, 'DEF', 'Belgium', 'ICON', 'icon', 5200, 80, 58, 76, 70, 93, 92, 4, 0, 'short', 28],

  // Croatia
  ['ut-modric', 'Luka Modrić', 'MODRIĆ', 10, 'MID', 'Croatia', 'Real Madrid', 'totw', 4500, 76, 80, 95, 92, 76, 70, 0, 3, 'short', 39],
  ['ut-rakitic', 'Ivan Rakitić', 'RAKITIĆ', 4, 'MID', 'Croatia', 'Hajduk Split', 'gold', 2800, 72, 82, 89, 82, 72, 74, 0, 4, 'short', 37],
  ['ut-mandzukic', 'Mario Mandžukić', 'MANDŽUKIĆ', 17, 'FWD', 'Croatia', 'ICON', 'icon', 4400, 78, 86, 74, 78, 62, 89, 0, 2, 'short', 29],
  ['ut-gvardiol', 'Joško Gvardiol', 'GVARDIOL', 24, 'DEF', 'Croatia', 'Man City', 'gold', 3700, 85, 68, 82, 80, 88, 86, 0, 2, 'short', 23],

  // Egypt (Mohamed Salah already in base)
  ['ut-marmoush', 'Omar Marmoush', 'MARMOUSH', 7, 'FWD', 'Egypt', 'Man City', 'totw', 3600, 91, 86, 80, 87, 46, 76, 2, 0, 'fade', 26],

  // Senegal
  ['ut-mane', 'Sadio Mané', 'MANÉ', 10, 'FWD', 'Senegal', 'Al-Nassr', 'gold', 3500, 91, 86, 80, 89, 48, 80, 5, 0, 'fade', 33],
  ['ut-koulibaly', 'Kalidou Koulibaly', 'KOULIBALY', 26, 'DEF', 'Senegal', 'Al-Hilal', 'gold', 3000, 78, 42, 68, 66, 88, 92, 5, 0, 'short', 34],
  ['ut-emendy', 'Édouard Mendy', 'E. MENDY', 16, 'GK', 'Senegal', 'Al-Ahli', 'gold', 2700, 50, 22, 72, 44, 24, 84, 5, 0, 'short', 33, 86],

  // Nigeria
  ['ut-icon-okocha', 'Jay-Jay Okocha', 'OKOCHA', 10, 'MID', 'Nigeria', 'ICON', 'icon', 5400, 88, 86, 88, 96, 44, 70, 5, 0, 'short', 28],
  ['ut-osimhen', 'Victor Osimhen', 'OSIMHEN', 9, 'FWD', 'Nigeria', 'Galatasaray', 'totw', 4200, 92, 90, 74, 84, 46, 89, 5, 4, 'fade', 27],
  ['ut-icon-kanu', 'Nwankwo Kanu', 'KANU', 4, 'FWD', 'Nigeria', 'ICON', 'icon', 4800, 82, 86, 82, 89, 42, 80, 5, 0, 'short', 26],
  ['ut-icon-mikel', 'John Obi Mikel', 'MIKEL', 12, 'MID', 'Nigeria', 'ICON', 'icon', 4600, 74, 68, 84, 80, 86, 86, 5, 0, 'short', 27],

  // Ivory Coast
  ['ut-icon-drogba', 'Didier Drogba', 'DROGBA', 11, 'FWD', 'Ivory Coast', 'ICON', 'icon', 6000, 88, 94, 78, 84, 50, 95, 5, 0, 'short', 29],
  ['ut-icon-ytoure', 'Yaya Touré', 'Y. TOURÉ', 42, 'MID', 'Ivory Coast', 'ICON', 'icon', 6100, 84, 88, 89, 86, 86, 94, 5, 0, 'short', 29],
  ['ut-icon-ktoure', 'Kolo Touré', 'K. TOURÉ', 28, 'DEF', 'Ivory Coast', 'ICON', 'icon', 4900, 82, 54, 72, 68, 90, 90, 5, 0, 'short', 28],

  // Uruguay
  ['ut-suarez', 'Luis Suárez', 'SUÁREZ', 9, 'FWD', 'Uruguay', 'Inter Miami', 'icon', 5400, 84, 94, 84, 89, 48, 84, 1, 1, 'short', 29],
  ['ut-cavani', 'Edinson Cavani', 'CAVANI', 21, 'FWD', 'Uruguay', 'Boca Juniors', 'gold', 2900, 80, 88, 76, 80, 52, 84, 1, 0, 'short', 38],
  ['ut-icon-forlan', 'Diego Forlán', 'FORLÁN', 10, 'FWD', 'Uruguay', 'ICON', 'icon', 5300, 86, 93, 86, 88, 44, 78, 1, 4, 'short', 30],
  ['ut-valverde', 'Federico Valverde', 'VALVERDE', 8, 'MID', 'Uruguay', 'Real Madrid', 'totw', 4500, 90, 84, 87, 86, 84, 86, 1, 1, 'short', 27],

  // Colombia
  ['ut-james', 'James Rodríguez', 'JAMES', 10, 'MID', 'Colombia', 'Club León', 'gold', 3100, 74, 86, 91, 88, 48, 68, 1, 1, 'short', 34],
  ['ut-falcao', 'Radamel Falcao', 'FALCAO', 9, 'FWD', 'Colombia', 'Millonarios', 'icon', 4800, 82, 92, 74, 82, 42, 82, 1, 0, 'short', 27],
  ['ut-ldiaz', 'Luis Díaz', 'L. DÍAZ', 7, 'FWD', 'Colombia', 'Liverpool', 'gold', 3700, 92, 84, 79, 89, 46, 76, 2, 0, 'fade', 28],
  ['ut-icon-valderrama', 'Carlos Valderrama', 'VALDERRAMA', 10, 'MID', 'Colombia', 'ICON', 'icon', 5300, 74, 78, 95, 92, 46, 68, 2, 4, 'afro', 29],

  // Mexico
  ['ut-icon-hsanchez', 'Hugo Sánchez', 'H. SÁNCHEZ', 9, 'FWD', 'Mexico', 'ICON', 'icon', 5600, 90, 94, 80, 90, 42, 78, 2, 0, 'curly', 28],
  ['ut-ochoa', 'Guillermo Ochoa', 'OCHOA', 13, 'GK', 'Mexico', 'AVS', 'gold', 2400, 48, 22, 70, 44, 24, 78, 2, 0, 'curly', 39, 85],
  ['ut-chicharito', 'Javier Hernández', 'CHICHARITO', 14, 'FWD', 'Mexico', 'Chivas', 'gold', 2300, 84, 86, 72, 79, 36, 70, 1, 0, 'short', 37],

  // Japan
  ['ut-kubo', 'Takefusa Kubo', 'KUBO', 14, 'FWD', 'Japan', 'Real Sociedad', 'gold', 3100, 88, 80, 83, 90, 44, 62, 1, 0, 'short', 24],
  ['ut-mitoma', 'Kaoru Mitoma', 'MITOMA', 22, 'FWD', 'Japan', 'Brighton', 'gold', 3000, 90, 79, 80, 89, 52, 68, 1, 0, 'short', 28],
  ['ut-kagawa', 'Shinji Kagawa', 'KAGAWA', 23, 'MID', 'Japan', 'Cerezo Osaka', 'gold', 2400, 80, 78, 84, 88, 48, 64, 1, 0, 'short', 36],
  ['ut-yoshida', 'Maya Yoshida', 'YOSHIDA', 22, 'DEF', 'Japan', 'LA Galaxy', 'gold', 2000, 68, 46, 72, 64, 82, 82, 1, 0, 'short', 37],

  // South Korea
  ['ut-son', 'Son Heung-min', 'SON', 7, 'FWD', 'South Korea', 'Tottenham', 'totw', 4500, 91, 91, 85, 89, 46, 74, 1, 0, 'short', 33, undefined, true],
  ['ut-icon-park', 'Park Ji-sung', 'PARK', 13, 'MID', 'South Korea', 'ICON', 'icon', 5000, 88, 80, 84, 85, 82, 88, 1, 0, 'short', 28],
  ['ut-kimminjae', 'Kim Min-jae', 'KIM MIN-JAE', 3, 'DEF', 'South Korea', 'Bayern Munich', 'gold', 3400, 83, 44, 72, 68, 89, 90, 1, 0, 'short', 29],

  // India (Chhetri, Gurpreet, Sandesh, Sahal, Chhangte already in base)
  ['ut-isl-thapa', 'Anirudh Thapa', 'THAPA', 7, 'MID', 'India', 'Mohun Bagan SG', 'isl-legend', 1150, 80, 74, 83, 82, 72, 72, 2, 0, 'short', 27],

  // Sweden (Zlatan already in base)
  ['ut-isak', 'Alexander Isak', 'ISAK', 14, 'FWD', 'Sweden', 'Newcastle', 'totw', 4100, 89, 89, 78, 88, 42, 79, 4, 0, 'fade', 26],
  ['ut-icon-larsson', 'Henrik Larsson', 'LARSSON', 7, 'FWD', 'Sweden', 'ICON', 'icon', 5100, 88, 91, 79, 86, 44, 78, 2, 0, 'short', 29],

  // Poland
  ['ut-lewandowski', 'Robert Lewandowski', 'LEWANDOWSKI', 9, 'FWD', 'Poland', 'FC Barcelona', 'totw', 4500, 79, 94, 82, 86, 44, 86, 0, 1, 'short', 37],
  ['ut-szczesny', 'Wojciech Szczęsny', 'SZCZĘSNY', 25, 'GK', 'Poland', 'FC Barcelona', 'gold', 2800, 48, 22, 74, 44, 24, 84, 0, 1, 'short', 35, 87],

  // Cameroon
  ['ut-icon-etoo', "Samuel Eto'o", "ETO'O", 9, 'FWD', 'Cameroon', 'ICON', 'icon', 6000, 95, 93, 80, 90, 46, 80, 5, 0, 'short', 27],
  ['ut-icon-milla', 'Roger Milla', 'MILLA', 9, 'FWD', 'Cameroon', 'ICON', 'icon', 5200, 88, 91, 78, 88, 40, 80, 5, 0, 'curly', 30],
  ['ut-onana', 'André Onana', 'ONANA', 24, 'GK', 'Cameroon', 'Man United', 'gold', 2600, 54, 24, 82, 48, 24, 82, 5, 0, 'short', 29, 85],

  // USA
  ['ut-pulisic', 'Christian Pulisic', 'PULISIC', 11, 'FWD', 'USA', 'AC Milan', 'gold', 3200, 89, 83, 81, 88, 44, 68, 0, 2, 'short', 27],
  ['ut-icon-donovan', 'Landon Donovan', 'DONOVAN', 10, 'FWD', 'USA', 'ICON', 'icon', 4700, 90, 86, 84, 86, 46, 74, 0, 2, 'short', 28],
  ['ut-icon-dempsey', 'Clint Dempsey', 'DEMPSEY', 8, 'FWD', 'USA', 'ICON', 'icon', 4600, 82, 87, 80, 83, 48, 82, 0, 2, 'short', 29],

  // Canada
  ['ut-davies', 'Alphonso Davies', 'DAVIES', 19, 'DEF', 'Canada', 'Bayern Munich', 'totw', 3900, 97, 74, 80, 86, 82, 80, 4, 0, 'fade', 25],
  ['ut-jdavid', 'Jonathan David', 'J. DAVID', 9, 'FWD', 'Canada', 'Lille', 'gold', 2900, 86, 85, 76, 83, 42, 78, 4, 0, 'fade', 25],

  // Australia
  ['ut-icon-cahill', 'Tim Cahill', 'CAHILL', 4, 'MID', 'Australia', 'ICON', 'icon', 4500, 80, 87, 76, 80, 62, 86, 1, 0, 'short', 29],
  ['ut-icon-kewell', 'Harry Kewell', 'KEWELL', 10, 'FWD', 'Australia', 'ICON', 'icon', 4600, 89, 85, 84, 88, 42, 74, 0, 2, 'short', 27],
  ['ut-mryan', 'Mathew Ryan', 'M. RYAN', 1, 'GK', 'Australia', 'Lens', 'gold', 1900, 46, 20, 72, 42, 22, 76, 0, 2, 'short', 33, 81],

  // More Football Legends (Garrincha & Rivaldo already listed under Brazil above)
  ['ut-icon-best', 'George Best', 'BEST', 7, 'FWD', 'Northern Ireland', 'ICON', 'icon', 6300, 94, 91, 88, 97, 46, 72, 0, 1, 'short', 24],
  ['ut-icon-eusebio', 'Eusébio', 'EUSÉBIO', 13, 'FWD', 'Portugal', 'ICON', 'icon', 6700, 95, 96, 86, 94, 48, 86, 4, 0, 'short', 25, undefined, true],
  ['ut-icon-yashin', 'Lev Yashin', 'YASHIN', 1, 'GK', 'Russia', 'ICON', 'icon', 6800, 58, 28, 82, 52, 32, 90, 0, 1, 'short', 30, 98, true],
  ['ut-icon-puskas', 'Ferenc Puskás', 'PUSKÁS', 10, 'FWD', 'Hungary', 'ICON', 'icon', 6600, 90, 97, 92, 95, 42, 80, 0, 1, 'short', 27],
  ['ut-icon-vanbasten', 'Marco van Basten', 'VAN BASTEN', 9, 'FWD', 'Netherlands', 'ICON', 'icon', 6400, 87, 96, 82, 91, 44, 84, 0, 2, 'short', 26],
  ['ut-icon-platini', 'Michel Platini', 'PLATINI', 10, 'MID', 'France', 'ICON', 'icon', 6300, 82, 92, 96, 92, 58, 74, 0, 1, 'curly', 28],
  ['ut-icon-baggio', 'Roberto Baggio', 'BAGGIO', 10, 'FWD', 'Italy', 'ICON', 'icon', 6200, 88, 92, 92, 96, 40, 68, 0, 1, 'curly', 27],
  ['ut-icon-danialves', 'Dani Alves', 'DANI ALVES', 2, 'DEF', 'Brazil', 'ICON', 'icon', 5400, 89, 76, 88, 88, 86, 78, 3, 0, 'short', 28],
];

export function buildExtraUTCards(makeStarPlayer: MakeStarFn): UTCard[] {
  return EXTRA_SPECS.map(
    ([id, name, shortName, num, pos, nation, club, tier, cost, pace, sho, pas, dri, def, phy, skin, hair, style, age, gk, featured]) => ({
      id,
      tier,
      clubLabel: club,
      nation,
      level: 1,
      packCost: cost,
      featured,
      player: makeStarPlayer(
        id.replace(/^ut-/, ''),
        name,
        shortName,
        num,
        pos,
        nation,
        { pace, shooting: sho, passing: pas, dribbling: dri, defending: def, physical: phy, ...(gk !== undefined ? { gk } : {}) },
        skin,
        hair,
        style,
        age,
      ),
    }),
  );
}
