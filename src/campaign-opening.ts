import { carPaint, type CarColor } from './campaign-car-panel.ts';
import { concoursePlan, exchangePulses, exchangeTranscript } from './concourse-plan.ts';
import { roomDetails, stage, item, act, code, exit, note, hide, prop, noteKeys, rangeFlags, challenge } from './campaign-format.ts';

// Keep campaign pickup IDs when placing the pieces in the rooms around the ladder.
function placeLadderParts(plan: string) {
  const rows = plan.trim().replace(/[1-4]/g, '.').split('\n').map(row => [...row]);
  const parts = [[7, 4], [3, 2], [9, 4], [4, 7]];
  for (const [index, [x, z]] of parts.entries()) {
    if (rows[z]?.[x] !== '.') throw new Error('Blocked ladder part ' + (index + 1));
    rows[z][x] = String(index + 1);
  }
  return rows.map(row => row.join('')).join('\n');
}

const parkedCars = ['blue', 'red', 'yellow', 'blue'] as const;
function parkedCar(bay: number, color: CarColor) {
  return { ...note('Bay ' + bay + ' • ' + color + ' sedan', 'A ' + color + ' car.', 'car'), color: carPaint[color] };
}

export const opening = [
  stage(
    'lobby',
    'Level 0',
    'The Lobby',
    'lobby',
    'The carpet gives under your shoes. Beyond the next corner, the same yellow wallpaper starts again.',
    'Find the broken ladder. Someone left its pieces in the rooms nearby.',
    placeLadderParts(concoursePlan),
    {
      U: hide('Slip inside the archive locker', 'archive-locker'),
      P: note('Night filing roster', 'All the names in the returns ledger are yours. The last box is marked for collection tonight.', 'sign'),
      ...noteKeys(
        ['Left ladder rail', 'Lower rung assembly', 'Upper rung assembly', 'Right ladder rail'],
        'rail',
        'ladder',
      ),
      L: {
        ...act(
          'Reassemble maintenance ladder',
          'ladder-built',
          'ladder',
          'The rails click together. The key cubby is within reach.',
          rangeFlags('rail', 4),
        ),
        consumes: rangeFlags('rail', 4),
      },
      K: item('Ceiling cubby key', 'lobby-key', 'key', 'The worn brass key is marked SERVICE ACCESS.', [
        'ladder-built',
      ]),
      E: exit('Unlock the service door', 'pitwalk', ['lobby-key']),
      H: hide('Climb inside the grey service locker'),
      T: hide('Hide beneath the abandoned drafting desk', 'desk'),
      A: note('Records / night shift', 'Every incoming call is logged under your name. The last entry is still wet.','sign'),
      G: note('East telephone exchange', 'Records is south of the exchange. Someone scratched a second message below it: “When the ceiling knocks twice, get low. When the faces sing, look at the floor.”','sign'),
      F: act('Lift the red receiver', 'exchange-call', 'telephone',
        `Three groups of pulses. ${exchangeTranscript}. Your voice whispers, “Feed those into the relay in the central yellow rooms.”`),
      R: { ...code('Tune the returns relay', exchangePulses.join(''), 'returns-power',
        'The relay catches. Below you, the basement pump starts to knock.', ['exchange-call']), model: 'returns-terminal' },
      V: challenge(act('Bleed the pressure line', 'returns-bled', 'returns-valve',
        'The gauge drops to zero. The bolts draw back on the hatch along the north wall.', ['returns-power']), { kind: 'wind' }),
      B: exit('Open the pressure hatch', 'lower', ['returns-bled'], 'pressure-door'),
      J: hide('Slip into the switchboard cabinet'),
      W: note(
        'Pencil marks on a torn sleeve',
        'It heard my running feet. It sucked in a breath and went still. Then it crossed the whole corridor. Next time I heard it, I cut around the corner before it could spring.',
      ),
      N: note(
        'Maintenance slip',
        'The key is still above the broken ladder. Look on both sides of the partition near the ladder. If you hear the red phone, there’s another way out.',
      ),
    },
    'bacteria',
    Math.PI / 2 + 0.13,
  ),
  stage(
    'pitwalk',
    'Level 0 / Service void',
    'The Broken Floor',
    'lobby',
    'The paint stripe runs the whole length of the beam. Everything beneath it is dark.',
    'Cross the intact strips to the far vent. A lower service route is available if you fall.',
    `
##########################
#......V.................#
#........................#
#..XXX...XXX..XX.........#
#..XXX...XXX..XX.........#
#XXXXXXX|XXXXXXXX#########
#XXXXXXX|XXXXXXXX#########
#XXXXXXX|XXXXXXXX#########
#..XX..........X.........#
#..XXXXXXXX....X.........#
#.......@................#
#........................#
#........................#
#........................#
#........................#
##########################`,
    {
      X: exit('Drop into the service void', 'lower', [], 'pit'),
      V: exit('Enter the ventilation shaft', 'garage', [], 'vent'),
    },
  ),
  stage(
    'lower',
    'Level 0 / Subfloor',
    'The Rooms Below',
    'lobby',
    'Black arrows point through the low rooms. Beyond them someone has set a table for one.',
    'Follow the black arrows to the furnished room. Look for a loose vent by the table.',
    `
#################
#@.a............#
#...............#
#...............#
#...............#
#...............#
#..b........r...#
#.........c..tFV#
#..H............#
#################`,
    {
      a: prop('sign', 0x292823, '→', -Math.PI / 2),
      b: prop('sign', 0x292823, '←', Math.PI),
      c: prop('sign', 0x292823, '←', -Math.PI / 2),
      r: prop('chair'), t: prop('table'),
      F: item('Flashlight', 'torch', 'flashlight', 'The switch clicks. Press F to light the beam.'),
      H: hide('Hide in the service cabinet'),
      V: exit('Crawl into the garage vent', 'garage', [], 'vent'),
    },
  ),
  stage(
    'garage',
    'Level 1 / Deck A',
    'Habitable Zone',
    'garage',
    'Four cars sit under the concrete beams. The lift panel has four colored buttons.',
    'Find the car bay beyond the pillars. Bring its colors back to the lift.',
    `
#####################
#.....#.........E.K.#
#..A..#......@......#
#..F..............N.#
###########..########
#...................#
#.##..##..##..##....#
#...................#
#..R...B...G...Y....#
#...................#
#####################`,
    {
      R: parkedCar(1, parkedCars[0]), B: parkedCar(2, parkedCars[1]),
      G: parkedCar(3, parkedCars[2]), Y: parkedCar(4, parkedCars[3]),
      N: note('Lift call instructions', 'Press the matching color once for every car on this deck.'),
      F: item('Flashlight', 'torch', 'flashlight', 'A spare flashlight. Press F to switch it on.'),
      A: item('Almond water', 'almond-deck-a', 'bottle', 'A sealed bottle from the parking attendant’s desk.'),
      K: challenge(act('Call the car lift', 'garage-lift', 'terminal', 'The lift shudders awake.'),
        { kind: 'car-panel', cars: parkedCars }),
      E: exit('Ride to the lower deck', 'garagekeys', ['garage-lift'], 'elevator'),
    },
  ),
  stage(
    'garagekeys',
    'Level 1 / Deck B',
    'The Four Locks',
    'garage',
    'Footprints lead out of an empty hazard suit. A moment later they lead back into it.',
    'Collect the four service keys. The night mechanic signed one out to the repair bay.',
    `
#####################
#1...#....2....#...3#
#....#.........#....#
#........##.........#
#.######.##.######..#
#..H............!..E#
#......########.....#
#.####.#......#..#..#
#....#......A....#..#
#....#.@.........#..#
###.##########.######
##....v...........###
#..##..........#.U..#
#...#...v......##...#
#.....#....v....v...#
#.....v..Q.#........#
#.v........v........#
#..###........###...#
#..U#....v.....#..4.#
#####################`,
    {
      Q: prop('roof-monitor'),
      v: prop('parts-rack'),
      U: hide('Duck into the mechanics’ locker', 'bay-locker'),
      ...noteKeys(
        [
          'Red-thread service key',
          'Green-thread service key',
          'Blue-thread service key',
          'White-thread service key',
        ],
        'garagekey',
        'key',
      ),
      A: item('Almond water', 'almond-garage', 'bottle', 'An unopened bottle from the supply cabinet.'),
      H: hide('Close the locker door'),
      E: exit('Turn the four service keys', 'darkdeck', rangeFlags('garagekey', 4)),
    },
    'skinstealer',
  ),
  stage(
    'darkdeck',
    'Level 1 / Service parking',
    'The Dark Garage',
    'garage',
    'A lift chime rings on the lower parking deck. A second pair of boots answers your own.',
    'Find the utility lift at the far end of the lower garage. Hide if the Skin-Stealer sees you.',
    `
#######################
#@..v.....##..#...H...#
##..###...##..#.###...#
#...###...##..#....v..#
#....v..#.##..###..##.#
#..##...#....!..#...E.#
#..##..H#..##...###...#
#.......#.......v.....#
#######################`,
    {
      v: prop('car', 0x515959),
      H: hide('Close the service locker'),
      E: exit('Take the utility lift to the Hub', 'hub', [], 'elevator'),
    },
    'skinstealer',
    Math.PI / 2,
  ),
  stage(
    'hub',
    'Transit / M.E.G.',
    'The Hub',
    'hub',
    'Numbered doors recede into the tunnel. Somebody kept the terminals powered.',
    'Bring the terminal online. Previously opened sector doors work as shortcuts.',
    `
#############################
#..A....#..B....#..C....#..D#
#.......#.......#.......#...#
#...........................#
#.........................G.#
#..##....##....##....##.....#
#...........................#
#..N...#.....@.....#..K..T..#
#############################`,
    {
      N: note(
        'Maintenance log',
        'Terminal clock stopped at 08:24. Engineering reset the access PIN to match the four clock digits.',
      ),
      K: code('Unlock maintenance terminal', '0824', 'hub-terminal', 'Operator profile restored.'),
      T: act(
        'Release the garage shutter',
        'hub-open',
        'terminal',
        'The roller mechanism winds up in the dark.',
        ['hub-terminal'],
      ),
      G: exit('Enter the unlit parking deck', 'blackgarage', ['hub-open']),
      A: exit('Office access door', 'office', ['shortcut-office']),
      B: exit('Level 7 waterfront', 'ocean', ['shortcut-ocean']),
      C: exit('Courtyard access door', 'courtyard2', ['shortcut-court']),
      D: exit('Bunker lift', 'bunker', ['wrong'], 'elevator'),
    },
  ),
  stage(
    'blackgarage',
    'Level 1 / Deck C',
    'Lights Between Doors',
    'garage',
    'The lamps buzz for a moment before coming on. The dark between them has teeth.',
    'Move between the lit alcoves. The upper ramp leads to a second exit.',
    `
#########################
#@..L..#.....L..#.....S.#
###....#........#..##...#
#....#...####.....##....#
#....#......L..#........#
#L...#...!..#..#...L...E#
#########################`,
    {
      L: hide('Shelter in the light', 'light'),
      E: exit('Open the maintenance tunnel', 'pipes'),
      S: exit('Open the M.E.G. stairwell', 'stair', ['wrong']),
    },
    'smiler',
  ),
  stage(
    'pipes',
    'Level 2',
    'Pipe Dreams',
    'pipes',
    'The metal knocks once behind you. Then every pipe answers at once.',
    'Take the station branch. Watch for a side door under the last lamp.',
    `
###############################
#@....F..................##...#
####################.##..##...#
#E...................##.......#
###########################..##
#R.....................!.....##
###############################`,
    {
      F: item(
        'Maintenance flashlight',
        'torch',
        'flashlight',
        'A charged torch. Hounds recoil from its beam.',
      ),
      E: exit('Station access door', 'station', ['torch']),
      R: note('FUN route shutter', 'The slats are buckled inward. Something on the other side is smiling.'),
    },
    'smiler',
    Math.PI / 2,
  ),
  stage(
    'station',
    'Level 3',
    'Electrical Station',
    'station',
    'Three red indicators above the feeder racks. Three breakers per bank.',
    'Energize all three banks in order. Flash a Hound in the face to break its charge.',
    `
###########################
#1...#...2...#...3..#..E..#
#.##.#.##.##.#.#.##.#..##.#
#............#.#....#.....#
#####.###.####.####...##..#
#4......#.5..#.....6......#
#.##.##...##...###.######.#
#....#...###.#..H.....!...#
###..#.###...#..###.####..#
#7...#...8......#......9..#
#....@.....####...##......#
###########################`,
    {
      ...Object.fromEntries(
        rangeFlags('breaker', 9).map((f, i) => [
          String(i + 1),
          act(
            'Bank ' + 'ABC'[Math.floor(i / 3)] + ' / breaker ' + ((i % 3) + 1),
            f,
            'panel',
            'The breaker latches green.',
            i < 3 ? [] : i < 6 ? rangeFlags('breaker', 3) : rangeFlags('breaker', 6).slice(3),
          ),
        ]),
      ),
      H: hide('Hide behind the relay rack', 'shelf'),
      E: exit('Open the station fire door', 'office', rangeFlags('breaker', 9)),
    },
    'hound',
  ),
  stage(
    'office',
    'Level 4',
    'Abandoned Office',
    'office',
    'The coffee in the mugs is still warm. All the clocks read lunch.',
    'Count objects in the break room for the vending keypad, then pass the camera wing.',
    `
######################
#..c.c...#..t...t....#
#..c.c...#.....v...K.#
#..c.............v...#
######..######.####..#
#H....@......#...C...#
#...##..##...#...##..#
#...##..##.......##..#
#..B..........!...E..#
######################`,
    {
      c: prop('chair'),
      t: prop('table'),
      v: prop('plant'),
      K: code(
        'Vend access token • chairs / tables / plants',
        '522',
        'office-token',
        'A visitor pass drops into the tray.',
      ),
      C: act(
        'Disable camera loop',
        'office-camera',
        'terminal',
        'The security monitor freezes on an empty corridor.',
        ['office-token'],
      ),
      H: act('Unbolt the Hub shortcut', 'shortcut-office', 'panel', 'The Hub door unlocks from this side.'),
      B: exit('Enter the Hub', 'hub', ['shortcut-office']),
      E: exit('Leave by the hotel stair', 'hotel', ['office-camera']),
    },
    'camera',
  ),
  stage(
    'hotel',
    'Level 5 / Lobby',
    'Terror Hotel',
    'hotel',
    'The receptionist never looks up. Dust falls from its sleeve in little yellow wings.',
    'Read the portraits in age order, then trade three lots of moth jelly at the dumbwaiter.',
    `
#######################
#..A....B....C....K...#
#.......###...........#
#..1....#.#.....2..#..#
####..###.###..###.#..#
#.....#.....#..#...#..#
#.@...#..D..#....3.#.E#
#.......H.............#
#######################`,
    {
      A: note(
        'Portrait • Grandmother',
        'A woman in her seventies. Her brass portrait plate bears a 7.',
        'portrait',
      ),
      B: note('Portrait • Child', 'A child holds a model train. The frame is numbered 3.', 'portrait'),
      C: note('Portrait • Father', 'A middle-aged man in a porter’s uniform. Frame number 9.', 'portrait'),
      K: code('Portrait latch • youngest first', '397', 'hotel-gallery', 'The moth nursery opens.'),
      ...Object.fromEntries(
        rangeFlags('jelly', 3).map((f, i) => [
          String(i + 1),
          item('Collect moth jelly ' + (i + 1), f, 'bottle', 'A lump of amber jelly sticks to the jar.', [
            'hotel-gallery',
          ]),
        ]),
      ),
      D: {
        ...act(
          'Send jelly up the dumbwaiter',
          'hotel-master',
          'panel',
          'Three brass keys return on an empty plate.',
          rangeFlags('jelly', 3),
        ),
        consumes: rangeFlags('jelly', 3),
      },
      H: hide('Hide under the banquet table', 'table'),
      E: exit('Take the guest lift', 'hotelrooms', ['hotel-master'], 'elevator'),
    },
  ),
  stage(
    'hotelrooms',
    'Level 5 / Guest wing',
    'The Boiler Rooms',
    'hotel',
    'A name is missing from every mailbox. The hallway is hot enough to blister the wallpaper.',
    'Find the three guest slips. The last one went down with the laundry. Open the service keypad and slip past the Deathmoth.',
    `
######################
#1...#2...#.....#...E#
#....#....#.....#.##.#
#.......%...........!#
####.####.###.###.##.#
#@....K....H....#....#
###.##########.#######
##....t.........t..###
#.U.#..........#....##
#...#..........##....#
#......t...#.......t.#
#.....#..Q.t.........#
#.t...t.....t........#
#...##.........##....#
#..3.#..t.......#.U..#
######################`,
    {
      Q: prop('roof-monitor'),
      t: prop('linen-rack'),
      U: hide('Pull the linen cupboard shut', 'linen-cabinet'),
      '1': item('Guest slip • I / 17', 'mail1', 'note', 'The first slip reads 17.'),
      '2': item('Guest slip • II / 56', 'mail2', 'note', 'The second slip reads 56.'),
      '3': item('Guest slip • III / 4', 'mail3', 'note', 'The third slip reads 4.'),
      K: code(
        'Enter the guest-wing code',
        '17564',
        'hotel-service',
        'The service crawlspace is open.',
        rangeFlags('mail', 3),
      ),
      H: hide('Crouch beneath the laundry table', 'table'),
      E: exit('Follow the cooler pipes', 'pipesreturn', ['hotel-service'], 'vent'),
    },
    'moth',
    Math.PI / 2,
  ),
  stage(
    'pipesreturn',
    'Level 2 / Return',
    'The Other Branch',
    'pipes',
    'The STATION arrow points back the way you came. Someone has painted FUN on the other wall.',
    'Follow the FUN branch and sprint for the side door. The side door is in the boiler bypass.',
    `
##########################
#@......................##
####################.##.##
#....................##..#
############.##########..#
#...............!........#
#####.#############.######
#####.:.............######
#####..##..,..##..{.######
#####..,....^.......######
#####...###...###...######
#####..}............######
#####.#...##...##...######
#####...^....,....,.######
#####E..#.......,.#.######
##########################`,
    {
      ...roomDetails("Boiler bypass", "wheel", 0xbb713f, "valve",
        "Crouch behind the steam blind", "shelter-blind", "Slip into the fitter's booth", "shelter-booth"),
      E: exit('Push through the party door', 'fun'),
    },
    'smiler',
    Math.PI / 2,
  ),
  stage(
    'fun',
    'Level Fun',
    'Party Rooms',
    'party',
    'The song skips every time you move. The figures at the tables never blink.',
    'Cross the party rooms. Tables provide cover when the Partygoer turns. The tiled doorway is behind the birthday bandstand.',
    `
#######################
#..T..t.#...t...#.....#
#....t..#...T...#..t..#
#..###..###..##.#.##..#
#..#.....t....#.......#
#..#..T.......###.....#
#....###..t...#T...!..#
#@.....t....#.....t...#
####.#############.####
####.:.............####
####.#....^......#.####
####.{#....,....#}.####
####...#.......#...####
####....#..^..#....####
####.,...........,.####
####..##.......##..####
####....,.....,....####
#######E........#######
#######################`,
    {
      ...roomDetails("Birthday bandstand", "marquee", 0xe6a45f, "chair",
        "Duck under the cake table", "table", "Draw the stage curtain", "shelter-drape"),
      T: hide('Hide under the party table', 'table'),
      t: prop('table', 0xe6bb92),
      E: exit('Slip through the tiled doorway', 'pool'),
    },
    'partygoer',
  ),
  stage(
    'pool',
    'Level 37',
    'Poolrooms',
    'pool',
    'A room full of daylight, with no sky beyond the windows. Black filaments drift in a few pools. The pale water is still.',
    'Follow the white tiles and the sunken columns toward the red exit lamp. The fire door opens off the bathing pavilion.',
    `
#######################
#........#......L.....#
#..##.~~.#..##.....#..#
#..##.~.....##..##.#..#
#.....####......##....#
#..#...L....#.......#.#
#..#..##....#.###...#.#
#.....##....#..~~..L..#
#..@......#...........#
####.#############.####
####.:........###..####
####...,,.....#.{..####
####.....###.......####
####..^......,,..#.####
####...........###.####
######..####.......####
#####}.......^..,..####
#####.E..,.........####
#######################`,
    {
      ...roomDetails("Bathing pavilion", "pavilion", 0x7ebeb4, "bench",
        "Pull the changing curtain", "shelter-drape", "Hide in the towel booth", "shelter-booth"),
      L: prop('light', 0xbceef3), E: exit('Open the red-lit fire door', 'run') },
  ),
  stage(
    'run',
    'Level !',
    'Run For Your Life',
    'chase',
    'The alarm starts as you clear the doorway. The beds in the corridor are on their sides.',
    'Sprint down the red corridor. Use the gaps beside the overturned beds. The triage ward loops back onto the emergency corridor.',
    `
#####################################
#!..@.........##........#..........E#
#......##.....##...##...#...##...#..#
#......##..........##.......##...#..#
###########.#############.###########
###########.:.............###########
###########.###..###..###.###########
###########.#.{..#,......############
###########......^........###########
###########.###..###..###.###########
###########...,...,....}..###########
###########.###..###..###.###########
###########.##,........,..###########
###########.......^.......###########
#####################################`,
    {
      ...roomDetails("Emergency triage", "gantry", 0xbf5249, "bed",
        "Close the triage curtain", "shelter-drape", "Crawl behind the dispatch counter", "shelter-booth"),
      E: exit('Push the emergency bar', 'library'),
    },
    'clump',
    Math.PI / 2,
  ),
];
