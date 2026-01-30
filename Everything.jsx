import React, { useState, useEffect, useCallback, useRef } from 'react';

const TILE = 26;

const forms = {
  thought: {
    name: "A Thought",
    symbol: "◦",
    color: "#666",
    desc: "Barely here.",
    power: null,
  },
  chair: {
    name: "Chair",
    symbol: "▤",
    color: "#8B4513",
    desc: "Four legs. A purpose.",
    power: "sit", // Can sit on ◎ spots to hear secrets
  },
  salt: {
    name: "The Taste of Salt",
    symbol: "◇",
    color: "#b8d4e8",
    desc: "Tears. Ocean. Wound.",
    power: "dissolve", // Can pass through ~ water, dissolves ∿ slugs
  },
  silence: {
    name: "That Silence",
    symbol: "·",
    color: "#888",
    desc: '"We need to talk."',
    power: "sneak", // Invisible to creatures, can pass through sound barriers ⌇
  },
  tuesday: {
    name: "Tuesday 3PM",
    symbol: "◑",
    color: "#7a9eb8",
    desc: "Peak liminal.",
    power: "liminal", // Can enter ◐ liminal doors, time-frozen creatures ignore you
  },
  compassion: {
    name: "Human Compassion",
    symbol: "♥",
    color: "#ff6b9d",
    desc: "Warm. Rare.",
    power: "soothe", // Hostile creatures become friendly, opens ♡ doors
  },
  regret: {
    name: "Small Regret",
    symbol: "↺",
    color: "#9966cc",
    desc: "That thing you said.",
    power: "remember", // Can see ghost glyphs, talk to memory creatures
  },
  door: {
    name: "Unopened Door",
    symbol: "▯",
    color: "#5a6a7a",
    desc: "Infinite possibility.",
    power: "unlock", // Opens all ▮ sealed doors
  },
};

const creatures = {
  // Waiting Room
  bored: { symbol: '○', color: '#666', name: 'Bored Soul', passive: true,
    dialog: ["*stares at nothing*", "Is it my turn yet?", "I've been here since 1987."] },
  magazine: { symbol: '▭', color: '#8a7a5a', name: 'Expired Magazine', passive: true,
    dialog: ["Top 10 Tips From 2003!", "These celebrities are all dead now.", "The crossword is half-done."] },
  clock: { symbol: '◷', color: '#aa4444', name: 'The Watching Clock', passive: false,
    dialog: ["TICK.", "Your time is noted.", "I see you."], fear: 'silence' },

  // The Wound
  teardrop: { symbol: '◦', color: '#6a9ab8', name: 'Tear Drop', passive: true,
    dialog: ["*drip*", "I fell from someone.", "Do you remember why?"] },
  slug: { symbol: '∿', color: '#5a8a6a', name: 'Salt Slug', passive: false,
    dialog: ["You... YOU!", "AAAA THE BURNING", "Why must you be this way?"], fear: 'salt' },
  nerve: { symbol: '※', color: '#ff6666', name: 'Raw Nerve', passive: false,
    dialog: ["DON'T TOUCH", "Everything hurts.", "Too much. Too much."], fear: 'compassion' },

  // The Pause
  breath: { symbol: '◠', color: '#aaa', name: 'Held Breath', passive: true,
    dialog: ["...", "*holding*", "Can't... let... go..."] },
  unsaid: { symbol: '"', color: '#777', name: 'Unsaid Words', passive: true,
    dialog: ["I should have told them—", "Why didn't I just—", "It's too late now."] },
  pause: { symbol: '…', color: '#555', name: 'Pregnant Pause', passive: false,
    dialog: ["Someone should say something.", "The silence grows.", "Well?"], fear: 'silence' },

  // The Office
  replyall: { symbol: '✉', color: '#aa8855', name: 'Reply-All Ghost', passive: false,
    dialog: ["PLEASE REMOVE ME FROM THIS THREAD", "Thanks!", "Me too thanks!"], fear: 'tuesday' },
  printer: { symbol: '▣', color: '#333', name: 'Jammed Printer', passive: true,
    dialog: ["PC LOAD LETTER", "*grinding noises*", "Out of cyan."] },
  fish: { symbol: '≋', color: '#7a9a7a', name: 'The Fish Smell', passive: false,
    dialog: ["Someone microwaved me.", "I permeate.", "You can never leave."], fear: 'door' },

  // Deep creatures
  forgotten: { symbol: '◌', color: '#444', name: 'Forgotten Thing', passive: true,
    dialog: ["What was I?", "Someone knew once.", "Do you remember me?"], likes: 'regret' },
  guardian: { symbol: '◈', color: '#6a6aaa', name: 'Gate Guardian', passive: false,
    dialog: ["None may pass.", "Show me what you are.", "Prove yourself."], fear: 'door' },
};

const glyphs = {
  lore1: { symbol: '⌘', text: "In the beginning, there was only Thought." },
  lore2: { symbol: '⌘', text: "Thought became lonely, and so became Everything." },
  lore3: { symbol: '⌘', text: "To be Chair is to hold others' weight." },
  lore4: { symbol: '⌘', text: "Salt remembers every tear ever cried." },
  lore5: { symbol: '⌘', text: "Silence is the space where words fear to go." },
  lore6: { symbol: '⌘', text: "Tuesday is the day reality forgets to check." },
  lore7: { symbol: '⌘', text: "Compassion is the only thing that frightens the Wound." },
  lore8: { symbol: '⌘', text: "Regret can see what others have forgotten." },
  secret1: { symbol: '⍟', text: "The Door at the end has never been opened.", requiresForm: 'regret' },
  secret2: { symbol: '⍟', text: "Something waits in the Deep.", requiresForm: 'regret' },
};

const dungeons = {
  hub: {
    name: "The Between",
    ambient: [
      "You drift in the space between things.",
      "Portals hum with potential.",
      "What will you become?",
      "Everything waits.",
    ],
    map: `
#######################
#..........#..........#
#..C.......#.......S..#
#..........D..........#
#....#######.######...#
#....#...........#....#
#....D.....@.....D....#
#....#...........#....#
#....#######.######...#
#..........D..........#
#..L.......#.......T..#
#..........#..........#
#..........V..........#
#######################
    `,
    portals: { C: 'chair', S: 'salt', L: 'silence', T: 'tuesday', V: 'deep' },
    lockedPortals: { V: 'door' },
  },

  chair: {
    name: "The Waiting Room",
    ambient: [
      "The fluorescent lights hum forever.",
      "Take a number. Wait.",
      "Someone's been here since 1987.",
      "The magazines are from another era.",
    ],
    map: `
###############################
#.............................#
#.c.c.c.c.c.c.c.c.c.c.c.c.c.c.#
#...1.........................#
#.c.c.c.c.c.c.c.c.c.c.c.c.c.c.#
#.............................#
#.c.c.c.c...@.....c.c.c.c.c.c.#
#.........##.L.##.......2.....#
#.c.c.c...#.....#...c.c.c.c.c.#
#.....K...#..R..#.............#
#.c.c.c...#.....#...c.c.c.c.c.#
#.....3...#######.......◎.....#
#.c.c.c.c.....E.....c.c.c.c.c.#
#.............................#
###############################
    `,
    portals: { E: 'hub', L: 'chair_deep' },
    collectibles: { K: 'chair', R: 'regret' },
    creatures: { '1': 'bored', '2': 'magazine', '3': 'clock' },
    sitSpots: { '◎': "You sit. A voice whispers: 'The clock fears what it cannot measure.'" },
    decos: { c: { char: '▤', color: '#3a2a1a' } },
    glyphs: { L: 'lore3' },
  },

  chair_deep: {
    name: "The Back Office",
    ambient: [
      "No one comes back here.",
      "The files go back centuries.",
      "You hear typing. There's no one there.",
    ],
    map: `
#####################
#...................#
#.▭.▭.▭.▭...▭.▭.▭.▭.#
#...................#
#.▭.▭.1.▭.@.▭.▭.▭.▭.#
#...................#
#####.........#######
#.......▮.L.........#
#...................#
#.2.......G.......3.#
#...................#
#........◎..........#
#.........E.........#
#####################
    `,
    portals: { E: 'chair' },
    lockedPortals: { L: 'door' },
    creatures: { '1': 'bored', '2': 'magazine', '3': 'bored', 'G': 'guardian' },
    sitSpots: { '◎': "The chair remembers everyone who ever sat and waited. You feel their patience." },
    decos: { '▭': { char: '▭', color: '#5a4a3a' } },
    glyphs: { '▮': 'secret1' },
  },

  salt: {
    name: "The Wound",
    ambient: [
      "Everything here has cried.",
      "The walls weep.",
      "You sting just by being.",
      "Somewhere, someone needs you.",
    ],
    map: `
###########################
#wwwwwwwwwwwwwwwwwwwwwwwww#
#ww...ww...ww1ww...ww...ww#
#wwwww.L.wwwwwww...wwwwwww#
#ww...wwww@wwwww...wwwwwww#
#wwwww..Gwwwwwww2..wwwwwww#
#ww...ww...ww...ww...ww..w#
#wwwwwww...ww...wwwwwwwwww#
#ww...ww...ww...wwwCwwww.w#
#wwwww...wwwwwww...wwwwwww#
#ww3..ww...E...ww...ww.K.w#
#wwwwwwwwwwwwwwwwwwwwwwwww#
###########################
    `,
    portals: { E: 'hub', L: 'salt_deep' },
    collectibles: { G: 'salt', C: 'compassion' },
    creatures: { '1': 'teardrop', '2': 'slug', '3': 'nerve', 'K': 'teardrop' },
    decos: { w: { char: '~', color: '#2a4a5a' } },
    waterTiles: 'w',
    glyphs: { L: 'lore4' },
  },

  salt_deep: {
    name: "The Ocean Floor",
    ambient: [
      "This is where tears go.",
      "The pressure is immense.",
      "Something ancient weeps here.",
    ],
    map: `
###################
#wwwwwwwwwwwwwwwww#
#w...1...w...2...w#
#w.......w.......w#
#w...@...w...G...w#
#w.......w.......w#
#wwww.wwwwwww.wwww#
#w.......w.......w#
#w...3...w...◎...w#
#w.......w.......w#
#wwwwwwwwEwwwwwwww#
###################
    `,
    portals: { E: 'salt' },
    creatures: { '1': 'teardrop', '2': 'teardrop', '3': 'nerve', 'G': 'forgotten' },
    sitSpots: { '◎': "The ocean remembers every tear. It shows you one: someone crying for you." },
    decos: { w: { char: '≈', color: '#1a3a4a' } },
    waterTiles: 'w',
    glyphs: { 'G': 'lore7' },
  },

  silence: {
    name: "The Pause",
    ambient: [
      ". . .",
      "Someone should say something.",
      "The air is thick with unsaid things.",
      "You can hear your own heartbeat.",
    ],
    map: `
#######################
#.....................#
#.###.###.#.###.###.#.#
#.#.....#.#.#.....#.#.#
#.#.###.#.#.#.###.#.#.#
#.#.#...1...2...#.#.#.#
#...#.....@.....#.#...#
###.#.....L.....#.#.###
#...#...........#.#...#
#.#.#.....K.....#.#.#.#
#.#.###.#.#.###.#.#.#.#
#.#.....#O#3....#.#.#.#
#.###.###.#.###.###.#.#
#.....................#
#..........E..........#
#######################
    `,
    portals: { E: 'hub', L: 'silence_deep' },
    collectibles: { K: 'silence', O: 'door' },
    creatures: { '1': 'breath', '2': 'unsaid', '3': 'pause' },
    glyphs: { L: 'lore5' },
  },

  silence_deep: {
    name: "The Unsaid",
    ambient: [
      "These words were never spoken.",
      "They've been waiting here.",
      "Some for centuries.",
    ],
    map: `
###################
#.................#
#."."."."."."."...#
#.................#
#."...@..."."."...#
#.................#
#."."."1"."."."...#
#.......⌇.........#
#."."2"."."."3"...#
#.................#
#.......◎.........#
#........E........#
###################
    `,
    portals: { E: 'silence' },
    creatures: { '1': 'unsaid', '2': 'breath', '3': 'forgotten' },
    sitSpots: { '◎': "You hear every 'I love you' that was never said. It's beautiful and terrible." },
    soundBarriers: '⌇',
    decos: { '"': { char: '"', color: '#3a3a4a' } },
    glyphs: { '⌇': 'secret2' },
  },

  tuesday: {
    name: "The Office",
    ambient: [
      "It's 3:17 PM. Forever.",
      "The clock is stuck.",
      "Reply all. Reply all. Reply all.",
      "Someone microwaved fish.",
    ],
    map: `
###############################
#.....#.....#.....#...........#
#.dd..#.dd..#.dd..#....dd.....#
#.....p.....p.....p.....1.....#
#..Y..#..2..#.....#...........#
#######.###.#.###.#.###########
#.............................#
#..3..@.....L.................#
#.............................#
#######.###.#.###.#.###########
#.....#.....#.....#...........#
#.dd..#.dd..#.dd..#....dd.....#
#.....p.....p.....E...........#
###############################
    `,
    portals: { E: 'hub', L: 'tuesday_deep' },
    collectibles: { Y: 'tuesday' },
    creatures: { '1': 'replyall', '2': 'printer', '3': 'fish' },
    decos: { d: { char: '□', color: '#2a2a2a' }, p: { char: '·', color: '#1a1a1a' } },
    glyphs: { L: 'lore6' },
  },

  tuesday_deep: {
    name: "The Liminal Break Room",
    ambient: [
      "The vending machine hums eternally.",
      "The coffee is always lukewarm.",
      "No one remembers coming here.",
    ],
    map: `
###################
#.................#
#.▣...@...........#
#.................#
#.......1...◐.....#
#.................#
#####.......#######
#.................#
#...2.......3.....#
#.................#
#.......◎.........#
#.......E.........#
###################
    `,
    portals: { E: 'tuesday' },
    liminalDoors: '◐',
    creatures: { '1': 'replyall', '2': 'fish', '3': 'forgotten' },
    sitSpots: { '◎': "3:17 PM is the moment between moments. You understand now." },
    decos: { '▣': { char: '▣', color: '#333' } },
  },

  deep: {
    name: "The Deep",
    ambient: [
      "Few things come here.",
      "This is where concepts go to rest.",
      "You feel the weight of everything.",
    ],
    map: `
###########################
#.........................#
#.........................#
#....G........@.......G...#
#.........................#
#....⌘.................⌘..#
#.........................#
#######.....▮.....#########
#.........................#
#....1.................2..#
#.........................#
#....⌘.................⌘..#
#............◎............#
#............F............#
###########################
    `,
    portals: { F: 'final' },
    lockedPortals: { F: 'compassion' },
    creatures: { '1': 'forgotten', '2': 'forgotten', 'G': 'guardian' },
    sitSpots: { '◎': "You sit at the center of everything. For a moment, you understand." },
    glyphs: { '⌘': 'lore1', '▮': 'lore2' },
  },

  final: {
    name: "The End",
    ambient: [
      "You made it.",
      "Everything is here.",
      "What now?",
    ],
    map: `
###############
#.............#
#.............#
#.....@.......#
#.............#
#......◎......#
#.............#
#.............#
###############
    `,
    sitSpots: { '◎': "You have been everything. You sit, finally, as yourself." },
    isEnd: true,
  },
};

const generateMap = (dungeon) => {
  const lines = dungeon.map.trim().split('\n');
  const grid = [];
  let spawn = { x: 1, y: 1 };

  for (let y = 0; y < lines.length; y++) {
    grid[y] = [];
    for (let x = 0; x < lines[y].length; x++) {
      const char = lines[y][x];
      let tile = { type: 'floor' };

      if (char === '#') {
        tile = { type: 'wall' };
      } else if (char === '@') {
        spawn = { x, y };
      } else if (dungeon.portals?.[char]) {
        const locked = dungeon.lockedPortals?.[char];
        tile = { type: 'floor', portal: dungeon.portals[char], locked };
      } else if (dungeon.collectibles?.[char]) {
        tile = { type: 'floor', collectible: dungeon.collectibles[char] };
      } else if (dungeon.creatures?.[char]) {
        tile = { type: 'floor', creature: dungeon.creatures[char] };
      } else if (dungeon.sitSpots?.[char]) {
        tile = { type: 'floor', sitSpot: dungeon.sitSpots[char] };
      } else if (dungeon.glyphs?.[char]) {
        tile = { type: 'floor', glyph: dungeon.glyphs[char] };
      } else if (dungeon.soundBarriers === char) {
        tile = { type: 'floor', soundBarrier: true };
      } else if (dungeon.liminalDoors === char) {
        tile = { type: 'floor', liminalDoor: true };
      } else if (dungeon.waterTiles === char) {
        const d = dungeon.decos?.[char];
        tile = { type: 'floor', water: true, deco: d?.char, decoColor: d?.color };
      } else if (dungeon.decos?.[char]) {
        const d = dungeon.decos[char];
        tile = { type: 'floor', deco: d.char, decoColor: d.color };
      }

      grid[y][x] = tile;
    }
  }

  return { grid, spawn, width: grid[0]?.length || 0, height: grid.length };
};

const DPad = ({ onMove, disabled }) => {
  const Btn = ({ dir, symbol, dx, dy }) => {
    const [pressed, setPressed] = useState(false);
    const pos = {
      up: { top: 0, left: '50%', transform: 'translateX(-50%)' },
      down: { bottom: 0, left: '50%', transform: 'translateX(-50%)' },
      left: { left: 0, top: '50%', transform: 'translateY(-50%)' },
      right: { right: 0, top: '50%', transform: 'translateY(-50%)' },
    };
    return (
      <button
        onTouchStart={(e) => { e.preventDefault(); setPressed(true); if (!disabled) onMove(dx, dy); }}
        onTouchEnd={(e) => { e.preventDefault(); setPressed(false); }}
        onMouseDown={() => { setPressed(true); if (!disabled) onMove(dx, dy); }}
        onMouseUp={() => setPressed(false)}
        onMouseLeave={() => setPressed(false)}
        style={{
          position: 'absolute', ...pos[dir],
          width: 44, height: 44,
          backgroundColor: pressed ? '#333' : '#111',
          border: '2px solid #2a2a2a',
          borderRadius: 6, color: '#555', fontSize: 16,
          display: 'flex', alignItems: 'center', justifyContent: 'center',
          touchAction: 'manipulation',
        }}
      >{symbol}</button>
    );
  };
  return (
    <div style={{ position: 'relative', width: 120, height: 120 }}>
      <Btn dir="up" symbol="▲" dx={0} dy={-1} />
      <Btn dir="down" symbol="▼" dx={0} dy={1} />
      <Btn dir="left" symbol="◀" dx={-1} dy={0} />
      <Btn dir="right" symbol="▶" dx={1} dy={0} />
    </div>
  );
};

const ActionBtn = ({ onPress, label, color }) => {
  const [pressed, setPressed] = useState(false);
  return (
    <button
      onTouchStart={(e) => { e.preventDefault(); setPressed(true); onPress(); }}
      onTouchEnd={(e) => { e.preventDefault(); setPressed(false); }}
      onMouseDown={() => { setPressed(true); onPress(); }}
      onMouseUp={() => setPressed(false)}
      onMouseLeave={() => setPressed(false)}
      style={{
        width: 52, height: 52,
        backgroundColor: pressed ? color : '#111',
        border: `2px solid ${color}`,
        borderRadius: '50%',
        color: pressed ? '#000' : color,
        fontSize: 9, fontFamily: 'monospace', fontWeight: 'bold',
        touchAction: 'manipulation',
      }}
    >{label}</button>
  );
};

export default function Everything() {
  const [currentDungeon, setCurrentDungeon] = useState('hub');
  const [mapData, setMapData] = useState(() => generateMap(dungeons.hub));
  const [pos, setPos] = useState(() => generateMap(dungeons.hub).spawn);
  const [currentForm, setCurrentForm] = useState('thought');
  const [collected, setCollected] = useState(['thought']);
  const [ambient, setAmbient] = useState("You are barely here.");
  const [showIntro, setShowIntro] = useState(true);
  const [message, setMessage] = useState(null);
  const [isMobile, setIsMobile] = useState(false);
  const [canMove, setCanMove] = useState(true);
  const scrollRef = useRef(null);

  const dungeon = dungeons[currentDungeon];
  const form = forms[currentForm];

  useEffect(() => {
    const check = () => setIsMobile(window.innerWidth <= 800 || 'ontouchstart' in window);
    check();
    window.addEventListener('resize', check);
    return () => window.removeEventListener('resize', check);
  }, []);

  const showMsg = useCallback((text, duration = 3000) => {
    setMessage(text);
    setTimeout(() => setMessage(null), duration);
  }, []);

  const enterDungeon = useCallback((dungeonId) => {
    const d = dungeons[dungeonId];
    if (!d) return;
    const newMap = generateMap(d);
    setCurrentDungeon(dungeonId);
    setMapData(newMap);
    setPos(newMap.spawn);
    if (d.ambient) setAmbient(d.ambient[0]);
  }, []);

  const move = useCallback((dx, dy) => {
    if (showIntro || !canMove) return;

    const newX = pos.x + dx;
    const newY = pos.y + dy;

    if (newY < 0 || newY >= mapData.height || newX < 0 || newX >= mapData.width) return;

    const tile = mapData.grid[newY]?.[newX];
    if (!tile || tile.type === 'wall') return;

    // Water check - only salt can pass
    if (tile.water && form.power !== 'dissolve') {
      showMsg("The water burns. You cannot pass as you are.");
      return;
    }

    // Sound barrier - only silence can pass
    if (tile.soundBarrier && form.power !== 'sneak') {
      showMsg("A wall of noise blocks your path.");
      return;
    }

    // Liminal door - only tuesday can pass
    if (tile.liminalDoor && form.power !== 'liminal') {
      showMsg("This door exists between moments. You can't reach it.");
      return;
    }

    setCanMove(false);
    setTimeout(() => setCanMove(true), 160);
    setPos({ x: newX, y: newY });

    // Random ambient
    if (Math.random() < 0.1 && dungeon.ambient) {
      setAmbient(dungeon.ambient[Math.floor(Math.random() * dungeon.ambient.length)]);
    }
  }, [pos, mapData, canMove, showIntro, dungeon, form, showMsg]);

  const interact = useCallback(() => {
    if (showIntro) { setShowIntro(false); return; }

    const tile = mapData.grid[pos.y]?.[pos.x];
    if (!tile) return;

    // Portal
    if (tile.portal) {
      if (tile.locked && !collected.includes(tile.locked)) {
        const needed = forms[tile.locked];
        showMsg(`This passage requires ${needed?.name || 'something else'}.`);
        return;
      }
      enterDungeon(tile.portal);
      return;
    }

    // Collectible
    if (tile.collectible) {
      const f = forms[tile.collectible];
      if (f && !collected.includes(tile.collectible)) {
        setCollected(prev => [...prev, tile.collectible]);
        setCurrentForm(tile.collectible);
        showMsg(`You become ${f.name}.\n\n"${f.desc}"\n\n${f.power ? `Power: ${f.power}` : ''}`);
        mapData.grid[pos.y][pos.x] = { type: 'floor' };
      }
      return;
    }

    // Creature
    if (tile.creature) {
      const c = creatures[tile.creature];
      if (c) {
        // Check if creature fears current form
        if (c.fear && c.fear === currentForm) {
          showMsg(`The ${c.name} recoils from you!\n\n"${c.dialog[Math.floor(Math.random() * c.dialog.length)]}"`);
          mapData.grid[pos.y][pos.x] = { type: 'floor' };
        } else if (c.likes && c.likes === currentForm) {
          showMsg(`The ${c.name} recognizes you.\n\n"${c.dialog[Math.floor(Math.random() * c.dialog.length)]}"`);
        } else {
          showMsg(`${c.name}\n\n"${c.dialog[Math.floor(Math.random() * c.dialog.length)]}"`);
        }
      }
      return;
    }

    // Sit spot
    if (tile.sitSpot && form.power === 'sit') {
      showMsg(tile.sitSpot);
      return;
    } else if (tile.sitSpot) {
      showMsg("There's something here... but you'd need to be Chair to understand.");
      return;
    }

    // Glyph
    if (tile.glyph) {
      const g = glyphs[tile.glyph];
      if (g) {
        if (g.requiresForm && currentForm !== g.requiresForm) {
          showMsg("Ancient markings. You can't read them as you are.");
        } else {
          showMsg(`${g.symbol} ${g.text}`);
        }
      }
      return;
    }
  }, [pos, mapData, collected, showMsg, showIntro, enterDungeon, currentForm, form]);

  const returnToHub = useCallback(() => {
    if (currentDungeon === 'hub') return;
    enterDungeon('hub');
  }, [currentDungeon, enterDungeon]);

  const cycleForm = useCallback(() => {
    if (collected.length <= 1) return;
    const idx = collected.indexOf(currentForm);
    const next = (idx + 1) % collected.length;
    setCurrentForm(collected[next]);
  }, [collected, currentForm]);

  useEffect(() => {
    const handle = (e) => {
      if (showIntro) { setShowIntro(false); return; }
      switch (e.key) {
        case 'ArrowUp': case 'w': case 'W': move(0, -1); break;
        case 'ArrowDown': case 's': case 'S': move(0, 1); break;
        case 'ArrowLeft': case 'a': case 'A': move(-1, 0); break;
        case 'ArrowRight': case 'd': case 'D': move(1, 0); break;
        case ' ': case 'Enter': interact(); break;
        case 'Tab': e.preventDefault(); cycleForm(); break;
        case 'Escape': returnToHub(); break;
      }
    };
    window.addEventListener('keydown', handle);
    return () => window.removeEventListener('keydown', handle);
  }, [move, interact, cycleForm, returnToHub, showIntro]);

  useEffect(() => {
    if (scrollRef.current) {
      const c = scrollRef.current;
      c.scrollTo({
        left: Math.max(0, pos.x * TILE - c.clientWidth / 2 + TILE / 2),
        top: Math.max(0, pos.y * TILE - c.clientHeight / 2 + TILE / 2),
        behavior: 'auto'
      });
    }
  }, [pos]);

  const renderMap = () => {
    const tiles = [];
    for (let y = 0; y < mapData.height; y++) {
      for (let x = 0; x < mapData.width; x++) {
        const t = mapData.grid[y]?.[x];
        if (!t) continue;

        const isWall = t.type === 'wall';
        let content = null;
        let bgColor = isWall ? '#080808' : '#0c0c0c';

        if (t.water) bgColor = '#0a1a2a';

        if (t.portal) {
          const locked = t.locked && !collected.includes(t.locked);
          content = <span style={{ color: locked ? '#333' : '#5555aa', fontSize: 13, animation: locked ? 'none' : 'pulse 2s infinite' }}>◈</span>;
        } else if (t.collectible) {
          const f = forms[t.collectible];
          if (f && !collected.includes(t.collectible)) {
            content = <span style={{ color: f.color, fontSize: 13, animation: 'pulse 1.5s infinite' }}>{f.symbol}</span>;
          }
        } else if (t.creature) {
          const c = creatures[t.creature];
          if (c) content = <span style={{ color: c.color, fontSize: 12 }}>{c.symbol}</span>;
        } else if (t.sitSpot) {
          content = <span style={{ color: '#4a4a3a', fontSize: 12 }}>◎</span>;
        } else if (t.glyph) {
          const g = glyphs[t.glyph];
          const canRead = !g?.requiresForm || currentForm === g.requiresForm;
          content = <span style={{ color: canRead ? '#5a5a4a' : '#222', fontSize: 10 }}>{g?.symbol || '⌘'}</span>;
        } else if (t.soundBarrier) {
          content = <span style={{ color: '#4a3a3a', fontSize: 12 }}>⌇</span>;
        } else if (t.liminalDoor) {
          content = <span style={{ color: '#5a6a7a', fontSize: 12 }}>◐</span>;
        } else if (t.deco) {
          content = <span style={{ color: t.decoColor || '#1a1a1a', fontSize: 10 }}>{t.deco}</span>;
        } else if (isWall) {
          content = <span style={{ color: '#151515', fontSize: 9 }}>▓</span>;
        }

        tiles.push(
          <div key={`${x},${y}`} style={{
            position: 'absolute', left: x * TILE, top: y * TILE,
            width: TILE, height: TILE, backgroundColor: bgColor,
            display: 'flex', alignItems: 'center', justifyContent: 'center',
          }}>{content}</div>
        );
      }
    }
    return tiles;
  };

  return (
    <div style={{
      width: '100%', minHeight: '100vh', backgroundColor: '#000',
      display: 'flex', flexDirection: 'column', alignItems: 'center',
      paddingTop: isMobile ? 6 : 14,
      fontFamily: 'monospace', color: '#fff', boxSizing: 'border-box',
    }}>
      <style>{`
        @keyframes pulse { 0%, 100% { opacity: 1; } 50% { opacity: 0.35; } }
        * { -webkit-tap-highlight-color: transparent; user-select: none; }
      `}</style>

      <div style={{ marginBottom: 4, textAlign: 'center' }}>
        <div style={{ fontSize: 9, color: '#333', letterSpacing: 2 }}>{dungeon.name.toUpperCase()}</div>
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 6, marginTop: 2 }}>
          <span style={{ fontSize: 14, color: form.color }}>{form.symbol}</span>
          <span style={{ fontSize: 9, color: form.color }}>{form.name}</span>
          {form.power && <span style={{ fontSize: 8, color: '#444' }}>({form.power})</span>}
        </div>
      </div>

      <div ref={scrollRef} style={{
        width: Math.min(mapData.width * TILE, isMobile ? 300 : 440),
        height: Math.min(mapData.height * TILE, isMobile ? 210 : 300),
        overflow: 'hidden', border: '1px solid #1a1a1a',
      }}>
        <div style={{ position: 'relative', width: mapData.width * TILE, height: mapData.height * TILE }}>
          {renderMap()}
          <div style={{
            position: 'absolute', left: pos.x * TILE, top: pos.y * TILE,
            width: TILE, height: TILE,
            display: 'flex', alignItems: 'center', justifyContent: 'center',
            fontSize: 14, color: form.color, textShadow: `0 0 8px ${form.color}`, zIndex: 10,
          }}>{form.symbol}</div>
        </div>
      </div>

      <div style={{ marginTop: 6, fontSize: 9, color: '#2a2a2a', fontStyle: 'italic', textAlign: 'center', maxWidth: 250, minHeight: 18 }}>
        {ambient}
      </div>

      <div style={{ marginTop: 6, display: 'flex', gap: 4, flexWrap: 'wrap', justifyContent: 'center', maxWidth: 290, alignItems: 'center' }}>
        {collected.map(id => {
          const f = forms[id];
          const active = currentForm === id;
          return (
            <div key={id} onClick={() => setCurrentForm(id)} style={{
              padding: '2px 6px', backgroundColor: active ? '#151515' : '#080808',
              border: `1px solid ${active ? f.color : '#151515'}`,
              borderRadius: 2, fontSize: 11, color: f.color, cursor: 'pointer', opacity: active ? 1 : 0.4,
            }}>{f.symbol}</div>
          );
        })}
        {currentDungeon !== 'hub' && (
          <div onClick={returnToHub} style={{
            padding: '2px 8px', marginLeft: 6,
            backgroundColor: '#0a0a0a', border: '1px solid #333',
            borderRadius: 2, fontSize: 9, color: '#555', cursor: 'pointer',
          }}>↩ ABSTRACT</div>
        )}
      </div>

      {isMobile && !showIntro && (
        <div style={{ marginTop: 8, width: '100%', maxWidth: 300, display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '0 8px', boxSizing: 'border-box' }}>
          <DPad onMove={move} disabled={!canMove} />
          <div style={{ display: 'flex', gap: 6 }}>
            {currentDungeon !== 'hub' && <ActionBtn onPress={returnToHub} label="ABS" color="#555" />}
            <ActionBtn onPress={cycleForm} label="SHIFT" color="#444" />
            <ActionBtn onPress={interact} label="BE" color={form.color} />
          </div>
        </div>
      )}

      {message && (
        <div style={{
          position: 'fixed', top: '28%', left: '50%', transform: 'translate(-50%, -50%)',
          backgroundColor: 'rgba(0,0,0,0.97)', padding: '18px 24px',
          border: `1px solid ${form.color}44`, textAlign: 'center',
          whiteSpace: 'pre-line', fontSize: 11, lineHeight: 1.8, zIndex: 200, maxWidth: '82%',
        }}>{message}</div>
      )}

      {showIntro && (
        <div onClick={() => setShowIntro(false)} onTouchStart={() => setShowIntro(false)} style={{
          position: 'fixed', inset: 0, backgroundColor: '#000',
          display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center',
          zIndex: 300, padding: 20,
        }}>
          <div style={{ fontSize: isMobile ? 20 : 28, marginBottom: 14, letterSpacing: 6, color: '#333' }}>EVERYTHING</div>
          <div style={{ color: '#2a2a2a', fontSize: 10, textAlign: 'center', maxWidth: 270, lineHeight: 1.9 }}>
            You are <span style={{ color: '#666' }}>a thought</span>. Barely here.<br/><br/>
            Step through portals. Find forms. Become them.<br/><br/>
            Each form has a <span style={{ color: '#888' }}>power</span>:<br/>
            <span style={{ color: '#8B4513' }}>Chair</span> can sit and hear secrets<br/>
            <span style={{ color: '#b8d4e8' }}>Salt</span> dissolves and crosses water<br/>
            <span style={{ color: '#888' }}>Silence</span> sneaks past barriers<br/>
            <span style={{ color: '#7a9eb8' }}>Tuesday</span> enters liminal doors<br/>
            <span style={{ color: '#ff6b9d' }}>Compassion</span> soothes hostile things<br/>
            <span style={{ color: '#9966cc' }}>Regret</span> reads hidden glyphs<br/>
            <span style={{ color: '#5a6a7a' }}>Door</span> opens sealed passages<br/>
          </div>
          <div style={{ marginTop: 16, color: '#1a1a1a', fontSize: 9 }}>
            {isMobile ? 'D-PAD move · BE interact · ABS return' : 'WASD move · SPACE interact · ESC return'}
          </div>
          <div style={{ marginTop: 12, color: '#151515', fontSize: 9 }}>{isMobile ? 'tap to begin' : 'press any key'}</div>
        </div>
      )}

      {dungeon.isEnd && collected.length >= 7 && (
        <div style={{ marginTop: 12, fontSize: 10, color: '#444', textAlign: 'center' }}>
          You have been everything.<br/>
          <span style={{ color: '#333' }}>Now you can just be.</span>
        </div>
      )}
    </div>
  );
}
