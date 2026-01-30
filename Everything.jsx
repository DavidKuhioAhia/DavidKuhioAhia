import React, { useState, useEffect, useCallback, useRef } from 'react';

const TILE = 26;
const SAVE_KEY = 'everything_save_v2';

// ============================================================================
// FORMS - All 100 forms organized by family
// ============================================================================
const forms = {
  // TIER 0 - Starting form
  thought: {
    id: 'thought', name: "A Thought", symbol: "◦", color: "#666",
    family: 'base', tier: 0, desc: "Barely here.", power: null,
  },

  // FURNITURE FAMILY (1-10) - Tier 0-1
  chair: {
    id: 'chair', name: "Chair", symbol: "▤", color: "#8B4513",
    family: 'furniture', tier: 0, desc: "Four legs. A purpose.",
    power: 'sit', // Can use ◎ sit spots
  },
  table: {
    id: 'table', name: "Table", symbol: "▥", color: "#654321",
    family: 'furniture', tier: 1, desc: "Where things are laid out.",
    power: 'support', // Can hold items, activate pressure plates
  },
  bed: {
    id: 'bed', name: "Bed", symbol: "▦", color: "#4a3728",
    family: 'furniture', tier: 1, desc: "Where dreams happen.",
    power: 'dream', // Can enter dream portals ◉
  },
  mirror: {
    id: 'mirror', name: "Mirror", symbol: "◫", color: "#a8c8d8",
    family: 'furniture', tier: 1, desc: "Shows what you don't want to see.",
    power: 'reflect', // Reveals hidden paths, deflects hostile creatures
  },
  lamp: {
    id: 'lamp', name: "Lamp", symbol: "◍", color: "#f0d878",
    family: 'furniture', tier: 1, desc: "A small circle of safety.",
    power: 'illuminate', // Reveals dark areas ▓
  },
  clock_furniture: {
    id: 'clock_furniture', name: "Grandfather Clock", symbol: "▐", color: "#5a4a3a",
    family: 'furniture', tier: 2, desc: "Counting down to something.",
    power: 'freeze', // Stops time creatures
  },
  rug: {
    id: 'rug', name: "Worn Rug", symbol: "▬", color: "#8a6a4a",
    family: 'furniture', tier: 1, desc: "Soft landing for hard truths.",
    power: 'muffle', // Silent movement, like sneak but different
  },
  shelf: {
    id: 'shelf', name: "Empty Shelf", symbol: "▭", color: "#6a5a4a",
    family: 'furniture', tier: 1, desc: "Waiting to hold memories.",
    power: 'store', // Can carry extra forms
  },
  window: {
    id: 'window', name: "Window", symbol: "▢", color: "#88aacc",
    family: 'furniture', tier: 2, desc: "A view of somewhere else.",
    power: 'glimpse', // See adjacent rooms
  },
  stairs: {
    id: 'stairs', name: "Stairs", symbol: "▨", color: "#5a5a5a",
    family: 'furniture', tier: 2, desc: "Going somewhere. Or nowhere.",
    power: 'ascend', // Can use vertical passages ⋮
  },

  // SENSATIONS FAMILY (11-20) - Tier 0-1
  salt: {
    id: 'salt', name: "The Taste of Salt", symbol: "◇", color: "#b8d4e8",
    family: 'sensations', tier: 0, desc: "Tears. Ocean. Wound.",
    power: 'dissolve', // Pass through water ~, dissolve slugs
  },
  petrichor: {
    id: 'petrichor', name: "Petrichor", symbol: "◈", color: "#6a8a6a",
    family: 'sensations', tier: 1, desc: "The smell of rain on dry earth.",
    power: 'renew', // Restores withered things
  },
  pins_needles: {
    id: 'pins_needles', name: "Pins and Needles", symbol: "※", color: "#cc8888",
    family: 'sensations', tier: 1, desc: "Your foot fell asleep.",
    power: 'numb', // Ignore damage temporarily
  },
  itch: {
    id: 'itch', name: "The Itch", symbol: "≈", color: "#bb9977",
    family: 'sensations', tier: 1, desc: "Right where you can't reach.",
    power: 'irritate', // Distracts creatures
  },
  goosebumps: {
    id: 'goosebumps', name: "Goosebumps", symbol: "∴", color: "#aabbcc",
    family: 'sensations', tier: 1, desc: "Something's watching.",
    power: 'sense', // Detect hidden creatures
  },
  shiver: {
    id: 'shiver', name: "A Shiver", symbol: "∿", color: "#99aacc",
    family: 'sensations', tier: 1, desc: "Down your spine.",
    power: 'chill', // Freeze water tiles temporarily
  },
  nausea: {
    id: 'nausea', name: "Nausea", symbol: "◎", color: "#8a9a6a",
    family: 'sensations', tier: 2, desc: "The world won't stay still.",
    power: 'repel', // Creatures avoid you
  },
  falling_sensation: {
    id: 'falling_sensation', name: "Falling", symbol: "↓", color: "#7788aa",
    family: 'sensations', tier: 2, desc: "That jolt before sleep.",
    power: 'drop', // Pass through floors
  },
  hunger: {
    id: 'hunger', name: "Hunger", symbol: "○", color: "#aa7755",
    family: 'sensations', tier: 1, desc: "Empty. Wanting.",
    power: 'consume', // Absorb small creatures
  },
  exhaustion: {
    id: 'exhaustion', name: "Exhaustion", symbol: "◌", color: "#666677",
    family: 'sensations', tier: 2, desc: "Too tired to feel tired.",
    power: 'persist', // Ignore status effects
  },

  // SILENCES FAMILY (21-30) - Tier 0-1
  silence: {
    id: 'silence', name: "That Silence", symbol: "·", color: "#888",
    family: 'silences', tier: 0, desc: '"We need to talk."',
    power: 'sneak', // Pass through sound barriers ⌇, invisible to hostiles
  },
  awkward_silence: {
    id: 'awkward_silence', name: "Awkward Silence", symbol: "··", color: "#777788",
    family: 'silences', tier: 1, desc: "Someone should say something.",
    power: 'discomfort', // Makes creatures flee
  },
  reverent_silence: {
    id: 'reverent_silence', name: "Reverent Silence", symbol: "∙", color: "#9999aa",
    family: 'silences', tier: 1, desc: "Holy places know this.",
    power: 'sacred', // Enter sacred doors ✝
  },
  snow_silence: {
    id: 'snow_silence', name: "Snow Silence", symbol: "❄", color: "#cceeff",
    family: 'silences', tier: 2, desc: "The world wrapped in white.",
    power: 'blanket', // Covers tracks, perfect stealth
  },
  stunned_silence: {
    id: 'stunned_silence', name: "Stunned Silence", symbol: "!", color: "#aaaaaa",
    family: 'silences', tier: 1, desc: "Words fail.",
    power: 'stun', // Freezes creatures briefly
  },
  companionable_silence: {
    id: 'companionable_silence', name: "Companionable Silence", symbol: "··", color: "#88aa88",
    family: 'silences', tier: 2, desc: "No words needed.",
    power: 'bond', // Allied creatures follow
  },
  dawn_silence: {
    id: 'dawn_silence', name: "Dawn Silence", symbol: "◐", color: "#ffccaa",
    family: 'silences', tier: 2, desc: "Before the world wakes.",
    power: 'beginning', // Resets dungeon state
  },
  space_silence: {
    id: 'space_silence', name: "Space Silence", symbol: "★", color: "#223344",
    family: 'silences', tier: 3, desc: "Infinite nothing.",
    power: 'void', // Pass through anything
  },
  door_close_silence: {
    id: 'door_close_silence', name: "Door Closing", symbol: "▯", color: "#556677",
    family: 'silences', tier: 2, desc: "Click. They're gone.",
    power: 'finality', // Seals passages behind you
  },
  last_silence: {
    id: 'last_silence', name: "The Last Silence", symbol: "—", color: "#444455",
    family: 'silences', tier: 3, desc: "After everything is said.",
    power: 'end', // Ends hostile encounters permanently
  },

  // TIMES FAMILY (31-40) - Tier 0-1
  tuesday: {
    id: 'tuesday', name: "Tuesday 3PM", symbol: "◑", color: "#7a9eb8",
    family: 'times', tier: 0, desc: "Peak liminal.",
    power: 'liminal', // Enter liminal doors ◐
  },
  three_am: {
    id: 'three_am', name: "3 AM", symbol: "◒", color: "#334455",
    family: 'times', tier: 1, desc: "The witching hour.",
    power: 'haunt', // See ghost creatures, enter nightmare doors
  },
  golden_hour: {
    id: 'golden_hour', name: "Golden Hour", symbol: "◓", color: "#ffaa66",
    family: 'times', tier: 1, desc: "Everything looks better.",
    power: 'beautify', // Creatures become peaceful
  },
  childhood_summer: {
    id: 'childhood_summer', name: "Childhood Summer", symbol: "☀", color: "#ffdd44",
    family: 'times', tier: 2, desc: "Endless. Perfect.",
    power: 'nostalgia', // Access memory realms
  },
  deadline_hour: {
    id: 'deadline_hour', name: "Deadline Hour", symbol: "◔", color: "#cc4444",
    family: 'times', tier: 1, desc: "No more extensions.",
    power: 'urgency', // Move twice as fast
  },
  nye_1159: {
    id: 'nye_1159', name: "11:59 PM Dec 31", symbol: "◕", color: "#aabbcc",
    family: 'times', tier: 2, desc: "One minute to everything.",
    power: 'threshold', // Transform at will
  },
  morning_after: {
    id: 'morning_after', name: "The Morning After", symbol: "◖", color: "#aaaaaa",
    family: 'times', tier: 2, desc: "What did I do?",
    power: 'reveal', // Shows consequences
  },
  endless_sunday: {
    id: 'endless_sunday', name: "Endless Sunday", symbol: "◗", color: "#9999bb",
    family: 'times', tier: 2, desc: "Tomorrow never comes.",
    power: 'suspend', // Freeze time locally
  },
  snow_day: {
    id: 'snow_day', name: "Snow Day", symbol: "❅", color: "#ddeeff",
    family: 'times', tier: 1, desc: "School's cancelled!",
    power: 'freedom', // Ignore all barriers temporarily
  },
  before_sleep: {
    id: 'before_sleep', name: "Before Sleep", symbol: "◘", color: "#556688",
    family: 'times', tier: 1, desc: "Racing thoughts.",
    power: 'wander', // Random teleport
  },

  // EMOTIONS FAMILY (41-50) - Tier 0-2
  compassion: {
    id: 'compassion', name: "Human Compassion", symbol: "♥", color: "#ff6b9d",
    family: 'emotions', tier: 0, desc: "Warm. Rare.",
    power: 'soothe', // Hostile creatures become friendly, opens ♡ doors
  },
  regret: {
    id: 'regret', name: "Small Regret", symbol: "↺", color: "#9966cc",
    family: 'emotions', tier: 0, desc: "That thing you said.",
    power: 'remember', // See ghost glyphs ⍟, talk to memory creatures
  },
  quiet_joy: {
    id: 'quiet_joy', name: "Quiet Joy", symbol: "♡", color: "#ffaacc",
    family: 'emotions', tier: 1, desc: "Not happiness. Something deeper.",
    power: 'warm', // Melts ice barriers
  },
  urge_to_cry: {
    id: 'urge_to_cry', name: "Urge to Cry", symbol: "◦", color: "#7799bb",
    family: 'emotions', tier: 1, desc: "Behind the eyes.",
    power: 'release', // Opens emotional locks
  },
  secondhand_embarrassment: {
    id: 'secondhand_embarrassment', name: "Secondhand Embarrassment", symbol: "◯", color: "#cc8888",
    family: 'emotions', tier: 2, desc: "Please stop. Please.",
    power: 'cringe', // Repels social creatures
  },
  hope: {
    id: 'hope', name: "Hope", symbol: "✦", color: "#aaddff",
    family: 'emotions', tier: 2, desc: "Irrational. Necessary.",
    power: 'inspire', // Strengthens allied creatures
  },
  irrational_fear: {
    id: 'irrational_fear', name: "Irrational Fear", symbol: "◬", color: "#886688",
    family: 'emotions', tier: 2, desc: "It's not real. It's not real.",
    power: 'panic', // Sprint through dangers
  },
  bittersweet: {
    id: 'bittersweet', name: "Bittersweet", symbol: "◭", color: "#aa88aa",
    family: 'emotions', tier: 2, desc: "Happy and sad at once.",
    power: 'accept', // Opens final doors
  },
  sinking_feeling: {
    id: 'sinking_feeling', name: "Sinking Feeling", symbol: "▽", color: "#667788",
    family: 'emotions', tier: 2, desc: "Something's wrong.",
    power: 'dread', // Sense danger ahead
  },
  anticipation: {
    id: 'anticipation', name: "Anticipation", symbol: "◮", color: "#ccaa88",
    family: 'emotions', tier: 2, desc: "Better than the thing itself.",
    power: 'eager', // See what's in next room
  },

  // OBJECTS FAMILY (51-60) - Tier 1-2
  door_form: {
    id: 'door_form', name: "Unopened Door", symbol: "▯", color: "#5a6a7a",
    family: 'objects', tier: 0, desc: "Infinite possibility.",
    power: 'unlock', // Opens all ▮ sealed doors
  },
  lost_button: {
    id: 'lost_button', name: "Lost Button", symbol: "◦", color: "#aa9988",
    family: 'objects', tier: 1, desc: "From a coat you loved.",
    power: 'belong', // Opens personal doors
  },
  dead_batteries: {
    id: 'dead_batteries', name: "Dead Batteries", symbol: "▪", color: "#555555",
    family: 'objects', tier: 1, desc: "At the worst possible time.",
    power: 'drain', // Deactivate electronic barriers
  },
  tangled_cord: {
    id: 'tangled_cord', name: "Tangled Cord", symbol: "∞", color: "#444444",
    family: 'objects', tier: 1, desc: "How did it even get like this?",
    power: 'bind', // Trap creatures
  },
  expired_coupon: {
    id: 'expired_coupon', name: "Expired Coupon", symbol: "▫", color: "#888877",
    family: 'objects', tier: 1, desc: "One day too late.",
    power: 'regret_minor', // Minor time manipulation
  },
  single_sock: {
    id: 'single_sock', name: "Single Sock", symbol: "⌐", color: "#7a7a8a",
    family: 'objects', tier: 1, desc: "Where's the other one?",
    power: 'incomplete', // Find hidden pairs
  },
  keys_to_nothing: {
    id: 'keys_to_nothing', name: "Keys to Nothing", symbol: "⌂", color: "#8a8a7a",
    family: 'objects', tier: 2, desc: "You forgot what they opened.",
    power: 'mystery', // Open random doors
  },
  cracked_screen: {
    id: 'cracked_screen', name: "Cracked Screen", symbol: "▦", color: "#445566",
    family: 'objects', tier: 2, desc: "Still works. Mostly.",
    power: 'fragment', // See through barriers partially
  },
  loose_change: {
    id: 'loose_change', name: "Loose Change", symbol: "●", color: "#ccaa66",
    family: 'objects', tier: 1, desc: "Not enough for anything.",
    power: 'trade', // Bribe creatures
  },
  grocery_list: {
    id: 'grocery_list', name: "Grocery List", symbol: "≡", color: "#aaaaaa",
    family: 'objects', tier: 1, desc: "Forgot the important thing.",
    power: 'organize', // See all items in dungeon
  },

  // CONCEPTS FAMILY (61-70) - Tier 2-3
  missed_connection: {
    id: 'missed_connection', name: "Missed Connection", symbol: "✕", color: "#aa7799",
    family: 'concepts', tier: 2, desc: "You on the train. Me, too late.",
    power: 'reach', // Connect distant portals
  },
  deja_vu: {
    id: 'deja_vu', name: "Déjà Vu", symbol: "◎", color: "#8888aa",
    family: 'concepts', tier: 2, desc: "This happened before.",
    power: 'foresee', // Know what creatures will do
  },
  benefit_of_doubt: {
    id: 'benefit_of_doubt', name: "Benefit of the Doubt", symbol: "?", color: "#88aa88",
    family: 'concepts', tier: 2, desc: "Maybe they meant well.",
    power: 'trust', // Hostile creatures pause
  },
  placeholder: {
    id: 'placeholder', name: "Placeholder", symbol: "☐", color: "#777777",
    family: 'concepts', tier: 2, desc: "[DESCRIPTION PENDING]",
    power: 'become', // Take form of last collected
  },
  path_not_taken: {
    id: 'path_not_taken', name: "Path Not Taken", symbol: "⑂", color: "#668866",
    family: 'concepts', tier: 2, desc: "Wonder what would have happened.",
    power: 'alternate', // See alternate reality
  },
  rough_draft: {
    id: 'rough_draft', name: "Rough Draft", symbol: "✎", color: "#888888",
    family: 'concepts', tier: 2, desc: "Not ready to be seen.",
    power: 'revise', // Undo last action
  },
  fine_print: {
    id: 'fine_print', name: "Fine Print", symbol: "·̣", color: "#555555",
    family: 'concepts', tier: 2, desc: "Should have read it.",
    power: 'detail', // See hidden text/doors
  },
  inside_joke: {
    id: 'inside_joke', name: "Inside Joke", symbol: "☺", color: "#aaaa88",
    family: 'concepts', tier: 2, desc: "You had to be there.",
    power: 'belonging', // Join creature groups
  },
  formality: {
    id: 'formality', name: "Formality", symbol: "▣", color: "#6a6a7a",
    family: 'concepts', tier: 2, desc: "Just a formality.",
    power: 'protocol', // Bypass bureaucratic barriers
  },
  the_concept: {
    id: 'the_concept', name: "The Concept", symbol: "◇", color: "#9999bb",
    family: 'concepts', tier: 3, desc: "The idea of a thing.",
    power: 'abstract', // Become pure concept
  },

  // NATURAL FAMILY (71-80) - Tier 2-3
  stubborn_weed: {
    id: 'stubborn_weed', name: "Stubborn Weed", symbol: "♣", color: "#558855",
    family: 'natural', tier: 2, desc: "Refuses to die.",
    power: 'persist_natural', // Survive anything once
  },
  morning_dew: {
    id: 'morning_dew', name: "Morning Dew", symbol: "◦", color: "#aaddcc",
    family: 'natural', tier: 2, desc: "Gone by noon.",
    power: 'ephemeral', // Brief invisibility
  },
  fallen_leaf: {
    id: 'fallen_leaf', name: "Fallen Leaf", symbol: "♠", color: "#aa7744",
    family: 'natural', tier: 2, desc: "Beautiful in dying.",
    power: 'drift', // Float over gaps
  },
  first_frost: {
    id: 'first_frost', name: "First Frost", symbol: "❆", color: "#bbccdd",
    family: 'natural', tier: 2, desc: "Summer's over.",
    power: 'preserve', // Freeze enemies permanently
  },
  pollen: {
    id: 'pollen', name: "Pollen", symbol: "∵", color: "#ddcc66",
    family: 'natural', tier: 2, desc: "Achoo.",
    power: 'spread', // Duplicate effects
  },
  seed: {
    id: 'seed', name: "Seed", symbol: "•", color: "#886644",
    family: 'natural', tier: 2, desc: "Everything it needs is inside.",
    power: 'potential', // Grows into barriers
  },
  moss: {
    id: 'moss', name: "Moss", symbol: "≋", color: "#557755",
    family: 'natural', tier: 2, desc: "Patient. Spreading.",
    power: 'cover', // Slow but unstoppable
  },
  thorn: {
    id: 'thorn', name: "Thorn", symbol: "◂", color: "#664444",
    family: 'natural', tier: 2, desc: "Protection has a cost.",
    power: 'defend', // Damage on contact
  },
  rot: {
    id: 'rot', name: "Rot", symbol: "◃", color: "#554433",
    family: 'natural', tier: 3, desc: "Everything becomes this.",
    power: 'decay', // Destroy barriers
  },
  nature_form: {
    id: 'nature_form', name: "Nature", symbol: "♧", color: "#44aa44",
    family: 'natural', tier: 3, desc: "Life itself.",
    power: 'life', // Restore withered areas
  },

  // CULTURAL FAMILY (81-90) - Tier 2-3
  unanswered_email: {
    id: 'unanswered_email', name: "Unanswered Email", symbol: "✉", color: "#8888aa",
    family: 'cultural', tier: 2, desc: "Still in drafts.",
    power: 'pending', // Delay consequences
  },
  catchy_song: {
    id: 'catchy_song', name: "Catchy Song", symbol: "♪", color: "#aa88cc",
    family: 'cultural', tier: 2, desc: "Stuck in your head.",
    power: 'earworm', // Distract all creatures
  },
  rumor: {
    id: 'rumor', name: "Rumor", symbol: "◦", color: "#887788",
    family: 'cultural', tier: 2, desc: "Did you hear?",
    power: 'spread_rumor', // Affect distant creatures
  },
  tradition: {
    id: 'tradition', name: "Tradition", symbol: "◆", color: "#998866",
    family: 'cultural', tier: 2, desc: "We've always done it this way.",
    power: 'ritual', // Repeat patterns
  },
  old_photograph: {
    id: 'old_photograph', name: "Old Photograph", symbol: "▣", color: "#aa9977",
    family: 'cultural', tier: 2, desc: "Everyone's younger.",
    power: 'memory_photo', // See past state
  },
  typo: {
    id: 'typo', name: "Typo", symbol: "✗", color: "#aa6666",
    family: 'cultural', tier: 2, desc: "Teh.",
    power: 'mistake', // Create openings in barriers
  },
  review_score: {
    id: 'review_score', name: "7/10 Review", symbol: "★", color: "#ddaa44",
    family: 'cultural', tier: 2, desc: "Has a little something for everyone.",
    power: 'judge', // Evaluate creatures
  },
  discourse: {
    id: 'discourse', name: "Discourse", symbol: "⇆", color: "#888899",
    family: 'cultural', tier: 2, desc: "We need to talk about...",
    power: 'debate', // Confuse creatures
  },
  plot_hole: {
    id: 'plot_hole', name: "Plot Hole", symbol: "◯", color: "#666677",
    family: 'cultural', tier: 3, desc: "Wait, that doesn't make sense.",
    power: 'exploit', // Find logical weaknesses
  },
  algorithm: {
    id: 'algorithm', name: "Algorithm", symbol: "⌬", color: "#6688aa",
    family: 'cultural', tier: 3, desc: "It knows what you want.",
    power: 'optimize', // Find best path
  },

  // FINAL FAMILY (91-100) - Tier 3-4
  conclusion: {
    id: 'conclusion', name: "Conclusion", symbol: "∎", color: "#555566",
    family: 'final', tier: 3, desc: "Therefore.",
    power: 'deduce', // Solve puzzles instantly
  },
  last_word: {
    id: 'last_word', name: "Last Word", symbol: ".", color: "#444455",
    family: 'final', tier: 3, desc: "Nothing more to say.",
    power: 'final_word', // End conversations
  },
  epilogue: {
    id: 'epilogue', name: "Epilogue", symbol: "…", color: "#555555",
    family: 'final', tier: 3, desc: "Years later...",
    power: 'aftermath', // See consequences
  },
  credits: {
    id: 'credits', name: "Credits", symbol: "≣", color: "#666666",
    family: 'final', tier: 3, desc: "Thank you for playing.",
    power: 'acknowledge', // Recognize all forms
  },
  legacy: {
    id: 'legacy', name: "Legacy", symbol: "◊", color: "#887766",
    family: 'final', tier: 3, desc: "What you leave behind.",
    power: 'inherit', // Pass through generations
  },
  void_form: {
    id: 'void_form', name: "Void", symbol: "○", color: "#222233",
    family: 'final', tier: 4, desc: "Nothing. Everything.",
    power: 'void_power', // Negate anything
  },
  everything: {
    id: 'everything', name: "Everything", symbol: "∞", color: "#aabbcc",
    family: 'final', tier: 4, desc: "All of it. At once.",
    power: 'everything', // All powers
  },
  nothing: {
    id: 'nothing', name: "Nothing", symbol: "∅", color: "#333344",
    family: 'final', tier: 4, desc: "And yet.",
    power: 'nothing', // Pass through everything
  },
  new_thought: {
    id: 'new_thought', name: "New Thought", symbol: "✧", color: "#aaccee",
    family: 'final', tier: 4, desc: "Beginning again.",
    power: 'restart', // New game plus
  },
  mystery: {
    id: 'mystery', name: "???", symbol: "?", color: "#9999aa",
    family: 'final', tier: 4, desc: "Some things stay unknown.",
    power: 'unknown', // Random powerful effect
  },
};

// ============================================================================
// CREATURES
// ============================================================================
const creatures = {
  // Waiting Room / Furniture Realm
  bored: { symbol: '○', color: '#666', name: 'Bored Soul', passive: true,
    dialog: ["*stares at nothing*", "Is it my turn yet?", "I've been here since 1987."] },
  magazine: { symbol: '▭', color: '#8a7a5a', name: 'Expired Magazine', passive: true,
    dialog: ["Top 10 Tips From 2003!", "These celebrities are all dead now.", "The crossword is half-done."] },
  clock: { symbol: '◷', color: '#aa4444', name: 'The Watching Clock', passive: false,
    dialog: ["TICK.", "Your time is noted.", "I see you."], fear: ['silence', 'tuesday'] },
  cobweb: { symbol: '✳', color: '#888888', name: 'Ancient Cobweb', passive: true,
    dialog: ["No one dusts here.", "I've caught memories.", "So many flies of thought."] },
  dust_bunny: { symbol: '◦', color: '#aaaaaa', name: 'Dust Bunny', passive: true,
    dialog: ["*floats*", "Under every bed.", "Forgotten."] },
  creaking: { symbol: '~', color: '#6a5a4a', name: 'The Creaking', passive: false,
    dialog: ["Someone's coming.", "The house settles.", "CREAK."], fear: ['silence', 'rug'] },

  // The Wound / Sensations Realm
  teardrop: { symbol: '◦', color: '#6a9ab8', name: 'Tear Drop', passive: true,
    dialog: ["*drip*", "I fell from someone.", "Do you remember why?"] },
  slug: { symbol: '∿', color: '#5a8a6a', name: 'Salt Slug', passive: false,
    dialog: ["You... YOU!", "AAAA THE BURNING", "Why must you be this way?"], fear: ['salt'] },
  nerve: { symbol: '※', color: '#ff6666', name: 'Raw Nerve', passive: false,
    dialog: ["DON'T TOUCH", "Everything hurts.", "Too much. Too much."], fear: ['compassion', 'numb'] },
  headache: { symbol: '◈', color: '#cc5555', name: 'Throbbing Headache', passive: false,
    dialog: ["POUND POUND POUND", "Too bright.", "Make it stop."], fear: ['silence', 'darkness'] },
  phantom_pain: { symbol: '◌', color: '#8877aa', name: 'Phantom Pain', passive: true,
    dialog: ["I hurt where nothing is.", "Ghost of sensation.", "Remember when this was real?"] },

  // The Pause / Silence Realm
  breath: { symbol: '◠', color: '#aaa', name: 'Held Breath', passive: true,
    dialog: ["...", "*holding*", "Can't... let... go..."] },
  unsaid: { symbol: '"', color: '#777', name: 'Unsaid Words', passive: true,
    dialog: ["I should have told them—", "Why didn't I just—", "It's too late now."] },
  pause: { symbol: '…', color: '#555', name: 'Pregnant Pause', passive: false,
    dialog: ["Someone should say something.", "The silence grows.", "Well?"], fear: ['silence', 'awkward_silence'] },
  echo: { symbol: '◯', color: '#666677', name: 'Lost Echo', passive: true,
    dialog: ["...hello...", "...is anyone...", "...there..."] },
  whisper: { symbol: '◦', color: '#777788', name: 'Fading Whisper', passive: true,
    dialog: ["*barely audible*", "They said...", "I can't quite hear..."] },

  // The Office / Time Realm
  replyall: { symbol: '✉', color: '#aa8855', name: 'Reply-All Ghost', passive: false,
    dialog: ["PLEASE REMOVE ME FROM THIS THREAD", "Thanks!", "Me too thanks!"], fear: ['tuesday', 'deadline_hour'] },
  printer: { symbol: '▣', color: '#333', name: 'Jammed Printer', passive: true,
    dialog: ["PC LOAD LETTER", "*grinding noises*", "Out of cyan."] },
  fish: { symbol: '≋', color: '#7a9a7a', name: 'The Fish Smell', passive: false,
    dialog: ["Someone microwaved me.", "I permeate.", "You can never leave."], fear: ['door_form'] },
  deadline: { symbol: '◔', color: '#cc4444', name: 'Approaching Deadline', passive: false,
    dialog: ["TICK TICK TICK", "You're running out of time.", "Due: YESTERDAY"], fear: ['tuesday', 'deadline_hour'] },
  meeting: { symbol: '◎', color: '#8888aa', name: 'Unnecessary Meeting', passive: false,
    dialog: ["This could have been an email.", "Let's circle back.", "Synergy."], fear: ['silence', 'three_am'] },

  // Deep Realm
  forgotten: { symbol: '◌', color: '#444', name: 'Forgotten Thing', passive: true,
    dialog: ["What was I?", "Someone knew once.", "Do you remember me?"], likes: 'regret' },
  guardian: { symbol: '◈', color: '#6a6aaa', name: 'Gate Guardian', passive: false,
    dialog: ["None may pass.", "Show me what you are.", "Prove yourself."], fear: ['door_form', 'everything'] },
  ancient: { symbol: '◉', color: '#445566', name: 'Ancient Concept', passive: true,
    dialog: ["Before words.", "Before thought.", "I simply am."] },
  void_creature: { symbol: '○', color: '#223344', name: 'Void Walker', passive: false,
    dialog: ["...", "Emptiness walks.", "Join us."], fear: ['everything', 'hope'] },

  // Memory creatures (only visible to regret)
  lost_memory: { symbol: '◌', color: '#8877aa', name: 'Lost Memory', passive: true,
    visibleTo: ['regret', 'remember'],
    dialog: ["You came back...", "I thought everyone forgot.", "Do you remember the summer?"] },
  childhood_friend: { symbol: '☺', color: '#aabbcc', name: 'Childhood Friend', passive: true,
    visibleTo: ['regret', 'childhood_summer'],
    dialog: ["We used to play here.", "Where did you go?", "I waited."] },

  // Emotion Realm
  grief: { symbol: '◇', color: '#5566aa', name: 'Old Grief', passive: true,
    dialog: ["I never really left.", "Sometimes I visit.", "It's okay to feel this."] },
  anxiety: { symbol: '◬', color: '#aa6666', name: 'Anxiety Spiral', passive: false,
    dialog: ["What if what if what if", "Did you lock the door?", "Everyone noticed."], fear: ['compassion', 'quiet_joy'] },
  joy_creature: { symbol: '♡', color: '#ffaacc', name: 'Fleeting Joy', passive: true,
    dialog: ["*giggles*", "Catch me if you can!", "I'll be back."] },

  // Nature Realm
  growth: { symbol: '♣', color: '#55aa55', name: 'Persistent Growth', passive: true,
    dialog: ["Through concrete.", "Life finds a way.", "Unstoppable."] },
  decay_creature: { symbol: '◃', color: '#554433', name: 'Natural Decay', passive: false,
    dialog: ["Everything returns.", "I am patient.", "Your turn will come."], fear: ['nature_form', 'seed'] },
  seasons: { symbol: '◐', color: '#aabb88', name: 'Turning Seasons', passive: true,
    dialog: ["Spring summer fall winter.", "Again and again.", "Nothing is permanent."] },
};

// ============================================================================
// GLYPHS / LORE
// ============================================================================
const glyphs = {
  // Hub Lore
  lore_beginning: { symbol: '⌘', text: "In the beginning, there was only Thought." },
  lore_lonely: { symbol: '⌘', text: "Thought became lonely, and so became Everything." },
  lore_forms: { symbol: '⌘', text: "To change form is to understand. To understand is to become." },

  // Furniture Realm
  lore_chair: { symbol: '⌘', text: "To be Chair is to hold others' weight." },
  lore_table: { symbol: '⌘', text: "A table is where things are shared." },
  lore_mirror: { symbol: '⌘', text: "The mirror shows what you refuse to see." },

  // Sensations Realm
  lore_salt: { symbol: '⌘', text: "Salt remembers every tear ever cried." },
  lore_pain: { symbol: '⌘', text: "Pain teaches. That's all it knows how to do." },
  lore_hunger: { symbol: '⌘', text: "Hunger is the first teacher." },

  // Silence Realm
  lore_silence: { symbol: '⌘', text: "Silence is the space where words fear to go." },
  lore_unsaid: { symbol: '⌘', text: "Unsaid words never truly disappear." },
  lore_last: { symbol: '⌘', text: "The last silence is a gift." },

  // Time Realm
  lore_tuesday: { symbol: '⌘', text: "Tuesday is the day reality forgets to check." },
  lore_3am: { symbol: '⌘', text: "3 AM is when the veil is thinnest." },
  lore_deadline: { symbol: '⌘', text: "Deadlines exist to be missed." },

  // Emotions Realm
  lore_compassion: { symbol: '⌘', text: "Compassion is the only thing that frightens the Wound." },
  lore_regret: { symbol: '⌘', text: "Regret can see what others have forgotten." },
  lore_hope: { symbol: '⌘', text: "Hope is irrational. That's why it works." },

  // Deep/Final Lore
  lore_deep: { symbol: '⌘', text: "The Deep is where concepts go to rest." },
  lore_everything: { symbol: '⌘', text: "To be everything is to be nothing specific." },
  lore_end: { symbol: '⌘', text: "Every ending is a beginning in disguise." },

  // Secret Glyphs (require regret to read)
  secret_door: { symbol: '⍟', text: "The Door at the end has never been opened.", requiresForm: 'regret' },
  secret_deep: { symbol: '⍟', text: "Something waits in the Deep. Something patient.", requiresForm: 'regret' },
  secret_truth: { symbol: '⍟', text: "You were always everything. You just forgot.", requiresForm: 'regret' },
  secret_name: { symbol: '⍟', text: "The final form has no name. Names are limits.", requiresForm: 'regret' },
  secret_loop: { symbol: '⍟', text: "Thought became Everything. Everything became Thought.", requiresForm: 'regret' },
};

// ============================================================================
// DUNGEONS - Tiered progression system
// ============================================================================
const dungeons = {
  // ==================== HUB ====================
  hub: {
    id: 'hub',
    name: "The Between",
    tier: 0,
    realm: 'hub',
    requires: [], // Always accessible
    ambient: [
      "You drift in the space between things.",
      "Portals hum with potential.",
      "What will you become?",
      "Everything waits.",
      "The Between holds all possibilities.",
    ],
    map: `
#################################
#..............#................#
#..............#................#
#.....F........#........N.......#
#..............D................#
#.....#########.#########.......#
#.....#.................#.......#
#..C..D........@........D...S...#
#.....#.................#.......#
#.....#########.#########.......#
#..............D................#
#.....L........#........T.......#
#..............#................#
#..............#................#
######.........V.........########
#.............▮.▮...............#
#...............H...............#
#################################
    `,
    portals: {
      C: 'waiting_room', S: 'wound', L: 'pause', T: 'office',
      F: 'furniture_deep', N: 'nature',
      V: 'deep', H: 'heart'
    },
    lockedPortals: {
      V: { form: 'door_form', minForms: 25 },
      H: { form: 'compassion', minForms: 15 },
      F: { form: 'chair', minForms: 8 },
      N: { form: 'hunger', minForms: 20 },
    },
    glyphs: { '▮': 'lore_beginning' },
    // VALIDATION: Hub is always accessible, all tier-0 dungeons reachable
  },

  // ==================== TIER 0 DUNGEONS ====================

  // THE WAITING ROOM - Furniture entrance (contains: chair, regret)
  waiting_room: {
    id: 'waiting_room',
    name: "The Waiting Room",
    tier: 0,
    realm: 'furniture',
    requires: [],
    ambient: [
      "The fluorescent lights hum forever.",
      "Take a number. Wait.",
      "Someone's been here since 1987.",
      "The magazines are from another era.",
      "Your number will never be called.",
    ],
    map: `
###############################
#.............................#
#.c.c.c.c.c.c.c.c.c.c.c.c.c.c.#
#.....1.......................#
#.c.c.c.c.c.c.c.c.c.c.c.c.c.c.#
#.............................#
#.c.c.c.c.....@.....c.c.c.c.c.#
#...........##D##.........2...#
#.c.c.c.c...#...#...c.c.c.c.c.#
#.....K.....#.R.#.............#
#.c.c.c.c...#...#...c.c.c.c.c.#
#.....3.....#####.........◎...#
#.c.c.c.c.......E.....c.c.c.c.#
#..............⌘..............#
###############################
    `,
    portals: { E: 'hub', D: 'back_office' },
    lockedPortals: { D: { form: 'chair' } },
    collectibles: { K: 'chair', R: 'regret' },
    creatures: { '1': 'bored', '2': 'magazine', '3': 'clock' },
    sitSpots: { '◎': "You sit. A voice whispers: 'The clock fears what it cannot measure.'" },
    decos: { c: { char: '▤', color: '#3a2a1a' } },
    glyphs: { '⌘': 'lore_chair' },
    // VALIDATION: No requirements to enter, chair is HERE, exit to hub always available
  },

  // THE WOUND - Sensations entrance (contains: salt, compassion)
  wound: {
    id: 'wound',
    name: "The Wound",
    tier: 0,
    realm: 'sensations',
    requires: [],
    ambient: [
      "Everything here has cried.",
      "The walls weep.",
      "You sting just by being.",
      "Somewhere, someone needs you.",
      "Salt in the wound.",
    ],
    map: `
###########################
#wwwwwwwwwwwwwwwwwwwwwwwww#
#ww...ww.D.ww1ww...ww...ww#
#wwwww...wwwwwww...wwwwwww#
#ww...wwww@wwwww...wwwwwww#
#wwwww...wwwwwww2..wwwwwww#
#ww...ww...ww...ww...ww..w#
#wwwwwww...ww...wwwwwwwwww#
#ww...ww...ww...wwwCwwww.w#
#wwwww...wwwwwww...wwwwwww#
#ww3..ww...E...ww.⌘.ww.K.w#
#wwwwwwwwwwwwwwwwwwwwwwwww#
###########################
    `,
    portals: { E: 'hub', D: 'ocean_floor' },
    lockedPortals: { D: { form: 'salt' } },
    collectibles: { K: 'salt', C: 'compassion' },
    creatures: { '1': 'teardrop', '2': 'slug', '3': 'nerve' },
    decos: { w: { char: '~', color: '#2a4a5a' } },
    waterTiles: 'w',
    glyphs: { '⌘': 'lore_salt' },
    // VALIDATION: No requirements, salt is HERE for ocean_floor access
  },

  // THE PAUSE - Silence entrance (contains: silence, door)
  pause: {
    id: 'pause',
    name: "The Pause",
    tier: 0,
    realm: 'silences',
    requires: [],
    ambient: [
      ". . .",
      "Someone should say something.",
      "The air is thick with unsaid things.",
      "You can hear your own heartbeat.",
      "The silence is deafening.",
    ],
    map: `
#######################
#.....................#
#.###.###.#.###.###.#.#
#.#.....#.#.#.....#.#.#
#.#.###.#.#.#.###.#.#.#
#.#.#...1...2...#.#.#.#
#...#.....@.....#.#...#
###.#.....D.....#.#.###
#...#...........#.#...#
#.#.#.....K.....#.#.#.#
#.#.###.#.#.###.#.#.#.#
#.#.....#O#3..⌘.#.#.#.#
#.###.###.#.###.###.#.#
#.....................#
#..........E..........#
#######################
    `,
    portals: { E: 'hub', D: 'unsaid' },
    lockedPortals: { D: { form: 'silence' } },
    collectibles: { K: 'silence', O: 'door_form' },
    creatures: { '1': 'breath', '2': 'unsaid', '3': 'pause' },
    glyphs: { '⌘': 'lore_silence' },
    // VALIDATION: No requirements, silence is HERE, door is bonus
  },

  // THE OFFICE - Time entrance (contains: tuesday)
  office: {
    id: 'office',
    name: "The Office",
    tier: 0,
    realm: 'times',
    requires: [],
    ambient: [
      "It's 3:17 PM. Forever.",
      "The clock is stuck.",
      "Reply all. Reply all. Reply all.",
      "Someone microwaved fish.",
      "This meeting could have been an email.",
    ],
    map: `
###############################
#.....#.....#.....#...........#
#.dd..#.dd..#.dd..#....dd.....#
#.....p.....p.....p.....1.....#
#..Y..#..2..#.....#...........#
#######.###.#.###.#.###########
#.............................#
#..3..@.....D...........⌘.....#
#.............................#
#######.###.#.###.#.###########
#.....#.....#.....#...........#
#.dd..#.dd..#.dd..#....dd.....#
#.....p.....p.....E...........#
###############################
    `,
    portals: { E: 'hub', D: 'break_room' },
    lockedPortals: { D: { form: 'tuesday' } },
    collectibles: { Y: 'tuesday' },
    creatures: { '1': 'replyall', '2': 'printer', '3': 'fish' },
    decos: { d: { char: '□', color: '#2a2a2a' }, p: { char: '·', color: '#1a1a1a' } },
    glyphs: { '⌘': 'lore_tuesday' },
    // VALIDATION: No requirements, tuesday is HERE
  },

  // ==================== TIER 1 DUNGEONS ====================

  // BACK OFFICE - Furniture deep (requires: chair)
  back_office: {
    id: 'back_office',
    name: "The Back Office",
    tier: 1,
    realm: 'furniture',
    requires: ['chair'],
    ambient: [
      "No one comes back here.",
      "The files go back centuries.",
      "You hear typing. There's no one there.",
      "Dust on everything.",
    ],
    map: `
###########################
#.........................#
#.▭.▭.▭.▭.....▭.▭.▭.▭.▭.▭.#
#.........................#
#.▭.▭.1.▭..@..▭.T.▭.▭.▭.▭.#
#.........................#
#######...........#########
#.........▮...............#
#.........................#
#.2.........G.........3...#
#.........................#
#..........◎..........M...#
#...........E.............#
###########################
    `,
    portals: { E: 'waiting_room' },
    collectibles: { T: 'table', M: 'mirror' },
    creatures: { '1': 'bored', '2': 'magazine', '3': 'cobweb', 'G': 'guardian' },
    sitSpots: { '◎': "The chair remembers everyone who ever sat and waited. You feel their patience." },
    decos: { '▭': { char: '▭', color: '#5a4a3a' } },
    glyphs: { '▮': 'secret_door' },
    // VALIDATION: Requires chair (in waiting_room), exit to waiting_room always works
    // PATH: hub → waiting_room (get chair) → back_office ✓
  },

  // OCEAN FLOOR - Sensations deep (requires: salt)
  ocean_floor: {
    id: 'ocean_floor',
    name: "The Ocean Floor",
    tier: 1,
    realm: 'sensations',
    requires: ['salt'],
    ambient: [
      "This is where tears go.",
      "The pressure is immense.",
      "Something ancient weeps here.",
      "So deep. So cold.",
    ],
    map: `
#######################
#wwwwwwwwwwwwwwwwwwwww#
#w.....1.....w.....2.w#
#w...........w.......w#
#w.....@.....w...G...w#
#w...........w.......w#
#wwwww...wwwwwww...www#
#w...........w.......w#
#w.....3.....w...◎...w#
#w.....S.....w.....H.w#
#wwwwwwwwwEwwwwwww⌘www#
#######################
    `,
    portals: { E: 'wound' },
    collectibles: { S: 'shiver', H: 'hunger' },
    creatures: { '1': 'teardrop', '2': 'teardrop', '3': 'nerve', 'G': 'forgotten' },
    sitSpots: { '◎': "The ocean remembers every tear. It shows you one: someone crying for you." },
    decos: { w: { char: '≈', color: '#1a3a4a' } },
    waterTiles: 'w',
    glyphs: { '⌘': 'lore_hunger' },
    // VALIDATION: Requires salt (in wound), exit always available
    // PATH: hub → wound (get salt) → ocean_floor ✓
  },

  // THE UNSAID - Silence deep (requires: silence)
  unsaid: {
    id: 'unsaid',
    name: "The Unsaid",
    tier: 1,
    realm: 'silences',
    requires: ['silence'],
    ambient: [
      "These words were never spoken.",
      "They've been waiting here.",
      "Some for centuries.",
      "If only you had said...",
    ],
    map: `
#####################
#...................#
#."."."."."."."."...#
#...................#
#."...@...".".".R...#
#...................#
#."."."1"."."."."...#
#.........⌇.........#
#."."2"."."."3"."...#
#...................#
#.........◎.....L...#
#..........E........#
#####################
    `,
    portals: { E: 'pause' },
    collectibles: { R: 'reverent_silence', L: 'last_silence' },
    creatures: { '1': 'unsaid', '2': 'breath', '3': 'forgotten' },
    sitSpots: { '◎': "You hear every 'I love you' that was never said. It's beautiful and terrible." },
    soundBarriers: '⌇',
    decos: { '"': { char: '"', color: '#3a3a4a' } },
    glyphs: { '⌇': 'secret_deep' },
    // VALIDATION: Requires silence (in pause), exit always available
    // PATH: hub → pause (get silence) → unsaid ✓
  },

  // BREAK ROOM - Time deep (requires: tuesday)
  break_room: {
    id: 'break_room',
    name: "The Liminal Break Room",
    tier: 1,
    realm: 'times',
    requires: ['tuesday'],
    ambient: [
      "The vending machine hums eternally.",
      "The coffee is always lukewarm.",
      "No one remembers coming here.",
      "Is it still Tuesday?",
    ],
    map: `
#####################
#...................#
#.▣...@...........A.#
#...................#
#.......1...◐.......#
#...................#
#######.......#######
#...................#
#...2.........3.....#
#...................#
#.......◎.......D...#
#.......E...........#
#####################
    `,
    portals: { E: 'office' },
    collectibles: { A: 'three_am', D: 'deadline_hour' },
    liminalDoors: '◐',
    creatures: { '1': 'replyall', '2': 'fish', '3': 'meeting' },
    sitSpots: { '◎': "3:17 PM is the moment between moments. You understand now." },
    decos: { '▣': { char: '▣', color: '#333' } },
    // VALIDATION: Requires tuesday (in office), exit always available
    // PATH: hub → office (get tuesday) → break_room ✓
  },

  // ==================== TIER 2 DUNGEONS ====================

  // FURNITURE DEEP - Requires chair + 8 forms
  furniture_deep: {
    id: 'furniture_deep',
    name: "The Forgotten Room",
    tier: 2,
    realm: 'furniture',
    requires: ['chair'],
    minForms: 8,
    ambient: [
      "Furniture from houses long demolished.",
      "They remember the families.",
      "Dust motes dance in imagined light.",
      "Everything creaks with memory.",
    ],
    map: `
###############################
#.............................#
#..c..c..c..c..c..c..c..c..c..#
#.............................#
#..c..1..c..@..c..2..c..c..c..#
#.............................#
#..c..c..c..c..c..c..c..c..c..#
#.............B...............#
#..c..c..c..c..c..c..c..c..c..#
#.............................#
#..c..3..c..W..c..L..c..◎..c..#
#.............................#
#..............E..............#
###############################
    `,
    portals: { E: 'hub' },
    collectibles: { B: 'bed', W: 'window', L: 'lamp' },
    creatures: { '1': 'dust_bunny', '2': 'creaking', '3': 'cobweb' },
    sitSpots: { '◎': "This chair held a grandmother. She's still here, somehow." },
    decos: { c: { char: '▤', color: '#2a2a2a' } },
    glyphs: {},
    // PATH: hub → waiting_room (chair) → collect 8 forms → furniture_deep ✓
  },

  // HEART REALM - Emotions (requires compassion + 15 forms)
  heart: {
    id: 'heart',
    name: "The Heart",
    tier: 2,
    realm: 'emotions',
    requires: ['compassion'],
    minForms: 15,
    ambient: [
      "Everything feels too much here.",
      "Joy and sorrow walk together.",
      "You feel it all.",
      "The heart doesn't lie.",
    ],
    map: `
###########################
#.........................#
#....♡....♡....♡....♡....#
#.........................#
#.♡..1....@....2..♡.......#
#.........................#
#....♡....♡....♡....♡....#
#............Q............#
#....♡....♡....♡....♡....#
#.........................#
#.♡..3....J....H..♡...◎...#
#.........................#
#............E............#
###########################
    `,
    portals: { E: 'hub' },
    collectibles: { Q: 'quiet_joy', J: 'urge_to_cry', H: 'hope' },
    creatures: { '1': 'grief', '2': 'anxiety', '3': 'joy_creature' },
    sitSpots: { '◎': "You feel everything at once. It's overwhelming. It's beautiful." },
    decos: { '♡': { char: '♡', color: '#553344' } },
    heartDoors: '♡',
    glyphs: {},
    // PATH: hub → wound (compassion) → collect 15 → heart ✓
  },

  // NATURE REALM - Requires hunger + 20 forms
  nature: {
    id: 'nature',
    name: "The Garden",
    tier: 2,
    realm: 'natural',
    requires: ['hunger'],
    minForms: 20,
    ambient: [
      "Life persists.",
      "Growth and decay dance.",
      "The cycle continues.",
      "Nature doesn't judge.",
    ],
    map: `
###########################
#ggggggggggggggggggggggggg#
#g...g...g...g...g...g...g#
#g.1.g.W.g.@.g.S.g.2.g...g#
#g...g...g...g...g...g...g#
#ggggg...ggggg...ggggggggg#
#g...g...g...g...g...g...g#
#g.F.g...g.R.g...g.3.g...g#
#g...g...g...g...g...g...g#
#ggggggggggggg...ggggggggg#
#g...........g...g.......g#
#g.....◎.....g...g...N...g#
#g...........E...g.......g#
###########################
    `,
    portals: { E: 'hub' },
    collectibles: { W: 'stubborn_weed', S: 'seed', F: 'fallen_leaf', R: 'rot', N: 'nature_form' },
    creatures: { '1': 'growth', '2': 'decay_creature', '3': 'seasons' },
    sitSpots: { '◎': "You feel the earth breathing beneath you." },
    decos: { g: { char: '♣', color: '#1a3a1a' } },
    // PATH: hub → wound → ocean_floor (hunger) → collect 20 → nature ✓
  },

  // ==================== TIER 3 - THE DEEP ====================
  deep: {
    id: 'deep',
    name: "The Deep",
    tier: 3,
    realm: 'deep',
    requires: ['door_form'],
    minForms: 25,
    ambient: [
      "Few things come here.",
      "This is where concepts go to rest.",
      "You feel the weight of everything.",
      "The Deep remembers all.",
    ],
    map: `
#################################
#...............................#
#...............................#
#....G..........@..........G....#
#...............................#
#....⌘.......................⌘..#
#...............................#
#...............................#
#########.....▮.....#############
#...............................#
#....1.....................2....#
#...............................#
#....⌘.......................⌘..#
#..............◎................#
#..............F................#
#################################
    `,
    portals: { F: 'the_end' },
    lockedPortals: { F: { form: 'compassion', minForms: 60 } },
    creatures: { '1': 'forgotten', '2': 'ancient', 'G': 'guardian' },
    sitSpots: { '◎': "You sit at the center of everything. For a moment, you understand." },
    glyphs: { '⌘': 'lore_deep', '▮': 'secret_truth' },
    // PATH: hub → pause (door_form) → collect 25+ → deep ✓
  },

  // ==================== TIER 4 - ENDINGS ====================
  the_end: {
    id: 'the_end',
    name: "The End",
    tier: 4,
    realm: 'final',
    requires: ['compassion'],
    minForms: 60,
    ambient: [
      "You made it.",
      "Everything is here.",
      "What now?",
      "The end is just another beginning.",
    ],
    map: `
#####################
#...................#
#...................#
#...................#
#........@..........#
#...................#
#.........◎.........#
#...................#
#..........T........#
#...................#
#####################
    `,
    portals: { T: 'true_end' },
    lockedPortals: { T: { minForms: 90 } },
    sitSpots: { '◎': "You have been so much. You sit, finally, as yourself." },
    isEnd: true,
    glyphs: {},
  },

  true_end: {
    id: 'true_end',
    name: "Everything",
    tier: 4,
    realm: 'final',
    requires: [],
    minForms: 90,
    ambient: [
      "You are everything.",
      "You always were.",
      "Now you know.",
    ],
    map: `
###############
#.............#
#.............#
#......@......#
#.............#
#......◎......#
#.............#
###############
    `,
    sitSpots: { '◎': "What do you want to be?" },
    isTrueEnd: true,
    collectibles: { },
    glyphs: {},
  },
};

// ============================================================================
// HELPER FUNCTIONS
// ============================================================================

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
        const lockInfo = dungeon.lockedPortals?.[char];
        tile = {
          type: 'floor',
          portal: dungeon.portals[char],
          locked: lockInfo?.form,
          minForms: lockInfo?.minForms
        };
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
      } else if (dungeon.heartDoors === char) {
        tile = { type: 'floor', heartDoor: true };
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

// Check if player can exit dungeon (soft-lock prevention)
const canExitDungeon = (dungeonId, collectedForms) => {
  // Abstract button ALWAYS works - this is the sacred rule
  return true;
};

// Save/Load functions
const saveGame = (state) => {
  try {
    localStorage.setItem(SAVE_KEY, JSON.stringify(state));
  } catch (e) {
    console.warn('Could not save game:', e);
  }
};

const loadGame = () => {
  try {
    const saved = localStorage.getItem(SAVE_KEY);
    return saved ? JSON.parse(saved) : null;
  } catch (e) {
    console.warn('Could not load game:', e);
    return null;
  }
};

// ============================================================================
// UI COMPONENTS
// ============================================================================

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

const ActionBtn = ({ onPress, label, color, size = 52 }) => {
  const [pressed, setPressed] = useState(false);
  return (
    <button
      onTouchStart={(e) => { e.preventDefault(); setPressed(true); onPress(); }}
      onTouchEnd={(e) => { e.preventDefault(); setPressed(false); }}
      onMouseDown={() => { setPressed(true); onPress(); }}
      onMouseUp={() => setPressed(false)}
      onMouseLeave={() => setPressed(false)}
      style={{
        width: size, height: size,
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

// ============================================================================
// MAIN GAME COMPONENT
// ============================================================================

export default function Everything() {
  // Game state
  const [currentDungeon, setCurrentDungeon] = useState('hub');
  const [mapData, setMapData] = useState(() => generateMap(dungeons.hub));
  const [pos, setPos] = useState(() => generateMap(dungeons.hub).spawn);
  const [currentForm, setCurrentForm] = useState('thought');
  const [collected, setCollected] = useState(['thought']);
  const [defeatedCreatures, setDefeatedCreatures] = useState({});
  const [glyphsRead, setGlyphsRead] = useState([]);

  // UI state
  const [ambient, setAmbient] = useState("You are barely here.");
  const [showIntro, setShowIntro] = useState(true);
  const [message, setMessage] = useState(null);
  const [isMobile, setIsMobile] = useState(false);
  const [canMove, setCanMove] = useState(true);
  const [showEndingPrompt, setShowEndingPrompt] = useState(false);
  const [customEndingInput, setCustomEndingInput] = useState('');
  const [gameComplete, setGameComplete] = useState(false);
  const scrollRef = useRef(null);

  const dungeon = dungeons[currentDungeon];
  const form = forms[currentForm];

  // Check for saved game on mount
  useEffect(() => {
    const saved = loadGame();
    if (saved && saved.collected?.length > 1) {
      setCurrentDungeon(saved.currentDungeon || 'hub');
      setCurrentForm(saved.currentForm || 'thought');
      setCollected(saved.collected || ['thought']);
      setDefeatedCreatures(saved.defeatedCreatures || {});
      setGlyphsRead(saved.glyphsRead || []);
      setGameComplete(saved.gameComplete || false);

      const d = dungeons[saved.currentDungeon || 'hub'];
      if (d) {
        const newMap = generateMap(d);
        setMapData(newMap);
        setPos(saved.pos || newMap.spawn);
      }
    }
  }, []);

  // Save game on state changes
  useEffect(() => {
    if (collected.length > 1) {
      saveGame({
        currentDungeon,
        currentForm,
        collected,
        defeatedCreatures,
        glyphsRead,
        pos,
        gameComplete,
      });
    }
  }, [currentDungeon, currentForm, collected, defeatedCreatures, glyphsRead, pos, gameComplete]);

  // Mobile detection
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

  // CRITICAL: Abstract button - NEVER disable this
  const returnToHub = useCallback(() => {
    enterDungeon('hub');
  }, [enterDungeon]);

  const move = useCallback((dx, dy) => {
    if (showIntro || !canMove || showEndingPrompt) return;

    const newX = pos.x + dx;
    const newY = pos.y + dy;

    if (newY < 0 || newY >= mapData.height || newX < 0 || newX >= mapData.width) return;

    const tile = mapData.grid[newY]?.[newX];
    if (!tile || tile.type === 'wall') return;

    // Barrier checks
    if (tile.water && form.power !== 'dissolve' && form.power !== 'everything') {
      showMsg("The water burns. You cannot pass as you are.");
      return;
    }

    if (tile.soundBarrier && form.power !== 'sneak' && form.power !== 'everything') {
      showMsg("A wall of noise blocks your path.");
      return;
    }

    if (tile.liminalDoor && form.power !== 'liminal' && form.power !== 'everything') {
      showMsg("This door exists between moments. You can't reach it.");
      return;
    }

    if (tile.heartDoor && form.power !== 'soothe' && form.power !== 'everything') {
      showMsg("This passage requires an open heart.");
      return;
    }

    setCanMove(false);
    setTimeout(() => setCanMove(true), 160);
    setPos({ x: newX, y: newY });

    // Random ambient
    if (Math.random() < 0.1 && dungeon.ambient) {
      setAmbient(dungeon.ambient[Math.floor(Math.random() * dungeon.ambient.length)]);
    }
  }, [pos, mapData, canMove, showIntro, dungeon, form, showMsg, showEndingPrompt]);

  const interact = useCallback(() => {
    if (showIntro) { setShowIntro(false); return; }
    if (showEndingPrompt) return;

    const tile = mapData.grid[pos.y]?.[pos.x];
    if (!tile) return;

    // Portal interaction
    if (tile.portal) {
      const targetDungeon = dungeons[tile.portal];

      // Check form requirement
      if (tile.locked && !collected.includes(tile.locked)) {
        const needed = forms[tile.locked];
        showMsg(`This passage requires ${needed?.name || 'something else'}.`);
        return;
      }

      // Check minimum forms requirement
      if (tile.minForms && collected.length < tile.minForms) {
        showMsg(`This passage requires ${tile.minForms} forms. You have ${collected.length}.`);
        return;
      }

      // Check target dungeon requirements
      if (targetDungeon?.minForms && collected.length < targetDungeon.minForms) {
        showMsg(`This realm requires ${targetDungeon.minForms} forms. You have ${collected.length}.`);
        return;
      }

      enterDungeon(tile.portal);
      return;
    }

    // Collectible interaction
    if (tile.collectible) {
      const f = forms[tile.collectible];
      if (f && !collected.includes(tile.collectible)) {
        setCollected(prev => [...prev, tile.collectible]);
        setCurrentForm(tile.collectible);
        showMsg(`You become ${f.name}.\n\n"${f.desc}"\n\n${f.power ? `Power: ${f.power}` : ''}`, 4000);

        // Remove from map
        const newGrid = [...mapData.grid];
        newGrid[pos.y][pos.x] = { type: 'floor' };
        setMapData({ ...mapData, grid: newGrid });
      }
      return;
    }

    // Creature interaction
    if (tile.creature) {
      const creatureKey = `${currentDungeon}_${pos.x}_${pos.y}`;
      if (defeatedCreatures[creatureKey]) return;

      const c = creatures[tile.creature];
      if (!c) return;

      // Check visibility requirement
      if (c.visibleTo && !c.visibleTo.includes(currentForm) && !c.visibleTo.includes(form.power)) {
        showMsg("There's something here... but you can't quite perceive it.");
        return;
      }

      // Check if creature fears current form
      const fears = Array.isArray(c.fear) ? c.fear : [c.fear];
      if (c.fear && fears.includes(currentForm)) {
        showMsg(`The ${c.name} recoils from you!\n\n"${c.dialog[Math.floor(Math.random() * c.dialog.length)]}"`, 3000);
        setDefeatedCreatures(prev => ({ ...prev, [creatureKey]: true }));

        const newGrid = [...mapData.grid];
        newGrid[pos.y][pos.x] = { type: 'floor' };
        setMapData({ ...mapData, grid: newGrid });
      } else if (c.likes && c.likes === currentForm) {
        showMsg(`The ${c.name} recognizes you.\n\n"${c.dialog[Math.floor(Math.random() * c.dialog.length)]}"`, 3000);
      } else {
        showMsg(`${c.name}\n\n"${c.dialog[Math.floor(Math.random() * c.dialog.length)]}"`, 3000);
      }
      return;
    }

    // Sit spot interaction
    if (tile.sitSpot) {
      if (form.power === 'sit' || form.power === 'everything') {
        // Check for true ending
        if (dungeon.isTrueEnd && collected.length >= 90) {
          setShowEndingPrompt(true);
          return;
        }
        showMsg(tile.sitSpot, 4000);
      } else {
        showMsg("There's something here... but you'd need to be Chair to understand.");
      }
      return;
    }

    // Glyph interaction
    if (tile.glyph) {
      const g = glyphs[tile.glyph];
      if (!g) return;

      if (g.requiresForm && currentForm !== g.requiresForm && form.power !== 'remember' && form.power !== 'everything') {
        showMsg("Ancient markings. You can't read them as you are.");
      } else {
        showMsg(`${g.symbol} ${g.text}`, 4000);
        if (!glyphsRead.includes(tile.glyph)) {
          setGlyphsRead(prev => [...prev, tile.glyph]);
        }
      }
      return;
    }
  }, [pos, mapData, collected, showMsg, showIntro, enterDungeon, currentForm, form, dungeon, defeatedCreatures, glyphsRead, showEndingPrompt]);

  const cycleForm = useCallback(() => {
    if (collected.length <= 1) return;
    const idx = collected.indexOf(currentForm);
    const next = (idx + 1) % collected.length;
    setCurrentForm(collected[next]);
  }, [collected, currentForm]);

  const handleEndingChoice = useCallback((choice) => {
    if (choice === 'custom') {
      const custom = customEndingInput.trim() || 'yourself';
      showMsg(`You always were ${custom}.`, 5000);
    } else {
      const f = forms[choice];
      showMsg(`You always were ${f?.name || 'everything'}.`, 5000);
    }
    setShowEndingPrompt(false);
    setGameComplete(true);
  }, [customEndingInput, showMsg]);

  // Keyboard controls
  useEffect(() => {
    const handle = (e) => {
      if (showEndingPrompt) return;
      if (showIntro) { setShowIntro(false); return; }

      switch (e.key) {
        case 'ArrowUp': case 'w': case 'W': move(0, -1); break;
        case 'ArrowDown': case 's': case 'S': move(0, 1); break;
        case 'ArrowLeft': case 'a': case 'A': move(-1, 0); break;
        case 'ArrowRight': case 'd': case 'D': move(1, 0); break;
        case ' ': case 'Enter': interact(); break;
        case 'Tab': e.preventDefault(); cycleForm(); break;
        case 'Escape': returnToHub(); break;
        default: break;
      }
    };
    window.addEventListener('keydown', handle);
    return () => window.removeEventListener('keydown', handle);
  }, [move, interact, cycleForm, returnToHub, showIntro, showEndingPrompt]);

  // Camera follow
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

  // Render map tiles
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
          const targetDungeon = dungeons[t.portal];
          const formLocked = t.locked && !collected.includes(t.locked);
          const countLocked = (t.minForms && collected.length < t.minForms) ||
                             (targetDungeon?.minForms && collected.length < targetDungeon.minForms);
          const locked = formLocked || countLocked;
          content = <span style={{
            color: locked ? '#333' : '#5555aa',
            fontSize: 13,
            animation: locked ? 'none' : 'pulse 2s infinite'
          }}>◈</span>;
        } else if (t.collectible) {
          const f = forms[t.collectible];
          if (f && !collected.includes(t.collectible)) {
            content = <span style={{
              color: f.color,
              fontSize: 13,
              animation: 'pulse 1.5s infinite'
            }}>{f.symbol}</span>;
          }
        } else if (t.creature) {
          const creatureKey = `${currentDungeon}_${x}_${y}`;
          if (!defeatedCreatures[creatureKey]) {
            const c = creatures[t.creature];
            if (c) {
              // Check visibility
              const visible = !c.visibleTo || c.visibleTo.includes(currentForm) || c.visibleTo.includes(form.power);
              if (visible) {
                content = <span style={{ color: c.color, fontSize: 12 }}>{c.symbol}</span>;
              }
            }
          }
        } else if (t.sitSpot) {
          content = <span style={{ color: '#4a4a3a', fontSize: 12 }}>◎</span>;
        } else if (t.glyph) {
          const g = glyphs[t.glyph];
          const canRead = !g?.requiresForm || currentForm === g.requiresForm || form.power === 'remember';
          content = <span style={{
            color: canRead ? '#5a5a4a' : '#222',
            fontSize: 10
          }}>{g?.symbol || '⌘'}</span>;
        } else if (t.soundBarrier) {
          content = <span style={{ color: '#4a3a3a', fontSize: 12 }}>⌇</span>;
        } else if (t.liminalDoor) {
          content = <span style={{ color: '#5a6a7a', fontSize: 12 }}>◐</span>;
        } else if (t.heartDoor) {
          content = <span style={{ color: '#553344', fontSize: 12 }}>♡</span>;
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

      {/* Header */}
      <div style={{ marginBottom: 4, textAlign: 'center' }}>
        <div style={{ fontSize: 9, color: '#333', letterSpacing: 2 }}>{dungeon.name.toUpperCase()}</div>
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 6, marginTop: 2 }}>
          <span style={{ fontSize: 14, color: form.color }}>{form.symbol}</span>
          <span style={{ fontSize: 9, color: form.color }}>{form.name}</span>
          {form.power && <span style={{ fontSize: 8, color: '#444' }}>({form.power})</span>}
        </div>
        <div style={{ fontSize: 8, color: '#222', marginTop: 2 }}>
          Forms: {collected.length}/100
        </div>
      </div>

      {/* Map viewport */}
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

      {/* Ambient text */}
      <div style={{
        marginTop: 6, fontSize: 9, color: '#2a2a2a', fontStyle: 'italic',
        textAlign: 'center', maxWidth: 250, minHeight: 18
      }}>
        {ambient}
      </div>

      {/* Form selector & Abstract button */}
      <div style={{
        marginTop: 6, display: 'flex', gap: 4, flexWrap: 'wrap',
        justifyContent: 'center', maxWidth: 290, alignItems: 'center'
      }}>
        {collected.slice(0, 20).map(id => {
          const f = forms[id];
          if (!f) return null;
          const active = currentForm === id;
          return (
            <div key={id} onClick={() => setCurrentForm(id)} style={{
              padding: '2px 6px', backgroundColor: active ? '#151515' : '#080808',
              border: `1px solid ${active ? f.color : '#151515'}`,
              borderRadius: 2, fontSize: 11, color: f.color, cursor: 'pointer',
              opacity: active ? 1 : 0.4,
            }}>{f.symbol}</div>
          );
        })}
        {collected.length > 20 && (
          <div style={{ fontSize: 8, color: '#333' }}>+{collected.length - 20}</div>
        )}

        {/* CRITICAL: Abstract button - ALWAYS available */}
        <div onClick={returnToHub} style={{
          padding: '2px 8px', marginLeft: 6,
          backgroundColor: '#0a0a0a', border: '1px solid #333',
          borderRadius: 2, fontSize: 9, color: '#555', cursor: 'pointer',
        }}>↩ ABSTRACT</div>
      </div>

      {/* Mobile controls */}
      {isMobile && !showIntro && (
        <div style={{
          marginTop: 8, width: '100%', maxWidth: 300,
          display: 'flex', justifyContent: 'space-between', alignItems: 'center',
          padding: '0 8px', boxSizing: 'border-box'
        }}>
          <DPad onMove={move} disabled={!canMove} />
          <div style={{ display: 'flex', gap: 6 }}>
            <ActionBtn onPress={returnToHub} label="ABS" color="#555" />
            <ActionBtn onPress={cycleForm} label="SHIFT" color="#444" />
            <ActionBtn onPress={interact} label="BE" color={form.color} />
          </div>
        </div>
      )}

      {/* Message popup */}
      {message && (
        <div style={{
          position: 'fixed', top: '28%', left: '50%', transform: 'translate(-50%, -50%)',
          backgroundColor: 'rgba(0,0,0,0.97)', padding: '18px 24px',
          border: `1px solid ${form.color}44`, textAlign: 'center',
          whiteSpace: 'pre-line', fontSize: 11, lineHeight: 1.8, zIndex: 200, maxWidth: '82%',
        }}>{message}</div>
      )}

      {/* Intro screen */}
      {showIntro && (
        <div onClick={() => setShowIntro(false)} onTouchStart={() => setShowIntro(false)} style={{
          position: 'fixed', inset: 0, backgroundColor: '#000',
          display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center',
          zIndex: 300, padding: 20,
        }}>
          <div style={{ fontSize: isMobile ? 20 : 28, marginBottom: 14, letterSpacing: 6, color: '#333' }}>
            EVERYTHING
          </div>
          <div style={{ color: '#2a2a2a', fontSize: 10, textAlign: 'center', maxWidth: 280, lineHeight: 1.9 }}>
            You are <span style={{ color: '#666' }}>a thought</span>. Barely here.<br/><br/>
            Step through <span style={{ color: '#5555aa' }}>portals</span>. Find forms. Become them.<br/><br/>
            Each form has a <span style={{ color: '#888' }}>power</span>:<br/>
            <span style={{ color: '#8B4513' }}>Chair</span> sits and hears secrets<br/>
            <span style={{ color: '#b8d4e8' }}>Salt</span> crosses water<br/>
            <span style={{ color: '#888' }}>Silence</span> sneaks past barriers<br/>
            <span style={{ color: '#7a9eb8' }}>Tuesday</span> enters liminal doors<br/>
            <span style={{ color: '#ff6b9d' }}>Compassion</span> soothes hostiles<br/>
            <span style={{ color: '#9966cc' }}>Regret</span> reads hidden glyphs<br/>
            <span style={{ color: '#5a6a7a' }}>Door</span> opens sealed passages<br/><br/>
            <span style={{ color: '#333' }}>100 forms to find. Become everything.</span>
          </div>
          <div style={{ marginTop: 16, color: '#1a1a1a', fontSize: 9 }}>
            {isMobile ? 'D-PAD move · BE interact · ABS return' : 'WASD move · SPACE interact · ESC return'}
          </div>
          <div style={{ marginTop: 12, color: '#151515', fontSize: 9 }}>
            {isMobile ? 'tap to begin' : 'press any key'}
          </div>
        </div>
      )}

      {/* Ending prompt */}
      {showEndingPrompt && (
        <div style={{
          position: 'fixed', inset: 0, backgroundColor: 'rgba(0,0,0,0.95)',
          display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center',
          zIndex: 400, padding: 20,
        }}>
          <div style={{ fontSize: 16, color: '#555', marginBottom: 20 }}>What do you want to be?</div>
          <div style={{
            display: 'flex', flexWrap: 'wrap', gap: 8, justifyContent: 'center',
            maxWidth: 300, marginBottom: 20
          }}>
            {collected.slice(0, 12).map(id => {
              const f = forms[id];
              if (!f) return null;
              return (
                <div key={id} onClick={() => handleEndingChoice(id)} style={{
                  padding: '6px 12px', backgroundColor: '#111',
                  border: `1px solid ${f.color}`,
                  borderRadius: 4, fontSize: 10, color: f.color, cursor: 'pointer',
                }}>{f.name}</div>
              );
            })}
          </div>
          <div style={{ marginBottom: 10, color: '#333', fontSize: 9 }}>Or type your own:</div>
          <input
            type="text"
            value={customEndingInput}
            onChange={(e) => setCustomEndingInput(e.target.value)}
            placeholder="Anything..."
            style={{
              backgroundColor: '#111', border: '1px solid #333',
              color: '#666', padding: '8px 12px', borderRadius: 4,
              fontSize: 11, width: 200, textAlign: 'center',
            }}
          />
          <div
            onClick={() => handleEndingChoice('custom')}
            style={{
              marginTop: 12, padding: '8px 20px',
              backgroundColor: '#111', border: '1px solid #555',
              borderRadius: 4, fontSize: 10, color: '#555', cursor: 'pointer',
            }}
          >Become</div>
        </div>
      )}

      {/* Game complete message */}
      {gameComplete && dungeon.isEnd && (
        <div style={{ marginTop: 12, fontSize: 10, color: '#444', textAlign: 'center' }}>
          You have been everything.<br/>
          <span style={{ color: '#333' }}>Now you can just be.</span>
        </div>
      )}

      {/* End screen conditions */}
      {dungeon.isEnd && !gameComplete && collected.length >= 60 && (
        <div style={{ marginTop: 12, fontSize: 10, color: '#333', textAlign: 'center' }}>
          You've come so far.<br/>
          <span style={{ color: '#222' }}>
            {collected.length >= 90
              ? 'The true ending awaits. Sit and be asked.'
              : `${90 - collected.length} more forms to the true ending.`
            }
          </span>
        </div>
      )}
    </div>
  );
}
