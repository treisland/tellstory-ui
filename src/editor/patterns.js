/**
 * patterns.js — Pattern Library for TellStory UI
 *
 * Reusable scene patterns that can be inserted into stories.
 */
(function () {
  'use strict';

  var PATTERN_CATEGORIES = [
    { id: 'basics', name: 'Basics', icon: '\u2B50' },
    { id: 'dialogue', name: 'Dialogue', icon: '\uD83D\uDCAC' },
    { id: 'gate', name: 'Gates & Conditions', icon: '\uD83D\uDD12' },
    { id: 'investigation', name: 'Investigation', icon: '\uD83D\uDD0D' },
    { id: 'hub', name: 'Hubs & Navigation', icon: '\uD83D\uDDFA' },
    { id: 'action', name: 'Action & Events', icon: '\u26A1' },
    { id: 'ending', name: 'Endings', icon: '\uD83C\uDFC1' }
  ];

  var PATTERNS = [
    {
      id: 'simple_choice',
      category: 'basics',
      name: 'Simple Choice',
      description: 'A scene with two choices that lead to different outcomes.',
      teaches: 'choices, diverts',
      difficulty: 'beginner',
      variables: [],
      source: function (prefix) {
        return [
          '=== ' + prefix + '_scene ===',
          '# TYPE: decision',
          '# DISPLAY_NAME: A Decision',
          'You come to a fork in the road. The left path is overgrown. The right path is well-worn.',
          '',
          '* [Take the left path] The branches part as you push through. It\'s quiet here.',
          '  -> ' + prefix + '_outcome_a',
          '* [Take the right path] Your footsteps crunch on the gravel. A familiar route.',
          '  -> ' + prefix + '_outcome_b',
          '',
          '=== ' + prefix + '_outcome_a ===',
          '# TYPE: plot',
          '# DISPLAY_NAME: Left Path',
          'You discover a hidden stream. The water is crystal clear.',
          '',
          '* [Continue] -> END',
          '',
          '=== ' + prefix + '_outcome_b ===',
          '# TYPE: plot',
          '# DISPLAY_NAME: Right Path',
          'The path leads to a small village. Smoke rises from a chimney.',
          '',
          '* [Continue] -> END'
        ].join('\n');
      }
    },
    {
      id: 'simple_variable',
      category: 'basics',
      name: 'Simple Variable',
      description: 'Track a choice with a variable, then check it later to change the story.',
      teaches: 'variables, conditions',
      difficulty: 'beginner',
      variables: ['VAR has_item = false'],
      source: function (prefix) {
        return [
          '=== ' + prefix + '_find ===',
          '# TYPE: exploration',
          '# DISPLAY_NAME: Discovery',
          'You notice something on the ground.',
          '',
          '* [Pick it up]',
          '  ~ has_item = true',
          '  You take it with you. Might come in handy.',
          '  -> ' + prefix + '_use',
          '* [Leave it] No need to carry extra weight.',
          '  -> ' + prefix + '_use',
          '',
          '=== ' + prefix + '_use ===',
          '# TYPE: gate',
          '# DISPLAY_NAME: The Obstacle',
          'A fallen tree blocks the path.',
          '',
          '* {has_item} [Use the item to clear the way] It works! The path is open.',
          '  -> END',
          '* [Climb over the tree] It takes some effort, but you make it.',
          '  -> END'
        ].join('\n');
      }
    },
    {
      id: 'sticky_hub',
      category: 'basics',
      name: 'Revisitable Scene',
      description: 'A scene the reader can return to with choices that persist. Uses + (sticky) instead of * (once-only).',
      teaches: 'sticky choices, scene loops',
      difficulty: 'beginner',
      variables: [],
      source: function (prefix) {
        return [
          '=== ' + prefix + '_room ===',
          '# TYPE: hub',
          '# DISPLAY_NAME: The Room',
          'You\'re in a cozy room. A fire crackles in the hearth.',
          '',
          '// + makes sticky choices — they stay available when the reader returns.',
          '// * choices disappear after being picked once.',
          '+ [Sit by the fire] The warmth is comforting. You rest for a moment.',
          '  -> ' + prefix + '_room',
          '+ [Look out the window] Rain streaks across the glass. The storm continues.',
          '  -> ' + prefix + '_room',
          '+ [Leave the room] You step out into the hallway.',
          '  -> END'
        ].join('\n');
      }
    },
    {
      id: 'conversation_trust',
      category: 'dialogue',
      name: 'Trust Conversation',
      description: 'A dialogue where reader choices affect a trust variable.',
      teaches: 'variable tracking, conditional text',
      difficulty: 'intermediate',
      variables: ['VAR speaker_trust = 0'],
      source: function (prefix) {
        return [
          '=== ' + prefix + '_talk ===',
          '# TYPE: character',
          '# DISPLAY_NAME: Conversation',
          '"So, what brings you here?" they ask, watching you carefully.',
          '',
          '* ["I need your help."]',
          '  ~ speaker_trust = speaker_trust + 1',
          '  They nod slowly. "At least you\'re honest."',
          '  -> ' + prefix + '_talk_end',
          '* ["Just passing through."]',
          '  "Sure you are." They don\'t look convinced.',
          '  -> ' + prefix + '_talk_end',
          '* ["That\'s none of your business."]',
          '  ~ speaker_trust = speaker_trust - 1',
          '  Their expression hardens. "Fine. Keep your secrets."',
          '  -> ' + prefix + '_talk_end',
          '',
          '=== ' + prefix + '_talk_end ===',
          '# TYPE: plot',
          '{speaker_trust > 0: They seem to warm up to you.}',
          '{speaker_trust <= 0: The tension is palpable.}',
          '',
          '* [Continue] -> END'
        ].join('\n');
      }
    },
    {
      id: 'interrogation',
      category: 'dialogue',
      name: 'Interrogation',
      description: 'Question a suspect — press hard or go easy to get different information.',
      teaches: 'nested choices, conditional state',
      difficulty: 'intermediate',
      variables: ['VAR got_confession = false'],
      source: function (prefix) {
        return [
          '=== ' + prefix + '_interrogation ===',
          '# TYPE: character',
          '# DISPLAY_NAME: Interrogation',
          'They sit across from you, arms crossed. The room is quiet.',
          '',
          '* ["Tell me what happened." (Firm)]',
          '  "I already told you everything." They shift in their seat.',
          '  ** ["I don\'t believe you." (Press)]',
          '     ~ got_confession = true',
          '     They break. "Fine. Fine! I\'ll tell you."',
          '     -> ' + prefix + '_interrogation_end',
          '  ** ["Take your time." (Ease off)]',
          '     They relax slightly, but say nothing more.',
          '     -> ' + prefix + '_interrogation_end',
          '* ["This will go easier if you cooperate." (Threaten)]',
          '  They glare. "You don\'t scare me."',
          '  -> ' + prefix + '_interrogation_end',
          '* [Slide the evidence across the table. (Show proof)]',
          '  ~ got_confession = true',
          '  Their eyes widen. "Where did you get that?"',
          '  -> ' + prefix + '_interrogation_end',
          '',
          '=== ' + prefix + '_interrogation_end ===',
          '# TYPE: plot',
          '{got_confession: You got what you needed.}',
          '{not got_confession: They\'re not talking. Maybe another approach would work.}',
          '',
          '* [Continue] -> END'
        ].join('\n');
      }
    },
    {
      id: 'simple_gate',
      category: 'gate',
      name: 'Simple Item Gate',
      description: 'Block a path until the reader has a specific item.',
      teaches: 'conditional choices, gating',
      difficulty: 'beginner',
      variables: ['VAR has_key = false'],
      source: function (prefix) {
        return [
          '=== ' + prefix + '_gate ===',
          '# TYPE: gate',
          '# DISPLAY_NAME: Locked Door',
          'A heavy door blocks your path. It\'s locked tight.',
          '',
          '* {has_key} [Use the key] -> ' + prefix + '_gate_pass',
          '* [Try to force it open] You push and pull, but it won\'t budge.',
          '  -> ' + prefix + '_gate',
          '* [Go back] -> END',
          '',
          '=== ' + prefix + '_gate_pass ===',
          '# TYPE: plot',
          '# DISPLAY_NAME: Through the Door',
          'The key turns with a satisfying click. The door swings open.',
          '',
          '* [Step through] -> END'
        ].join('\n');
      }
    },
    {
      id: 'multi_condition_gate',
      category: 'gate',
      name: 'Multi-Condition Gate',
      description: 'A gate that checks multiple variables before allowing passage.',
      teaches: 'multiple conditions, alternative paths',
      difficulty: 'advanced',
      variables: ['VAR has_badge = false', 'VAR knows_password = false', 'VAR guard_bribed = false'],
      source: function (prefix) {
        return [
          '=== ' + prefix + '_checkpoint ===',
          '# TYPE: gate',
          '# DISPLAY_NAME: Security Checkpoint',
          'A guard blocks the entrance. "Nobody gets through without authorization."',
          '',
          '* {has_badge} [Show your badge] -> ' + prefix + '_checkpoint_pass',
          '* {knows_password} [Whisper the password] -> ' + prefix + '_checkpoint_pass',
          '* {guard_bribed} [Slip them some cash] -> ' + prefix + '_checkpoint_pass',
          '* [Try to sneak past]',
          '  "Hey! Where do you think you\'re going?"',
          '  -> ' + prefix + '_checkpoint',
          '* [Leave] -> END',
          '',
          '=== ' + prefix + '_checkpoint_pass ===',
          '# TYPE: plot',
          '# DISPLAY_NAME: Past the Checkpoint',
          'The guard steps aside. "Go ahead."',
          '',
          '* [Continue] -> END'
        ].join('\n');
      }
    },
    {
      id: 'clue_search',
      category: 'investigation',
      name: 'Clue Search',
      description: 'Search a location to find clues — each discovery is tracked.',
      teaches: 'sticky choices, counters, gated exit',
      difficulty: 'intermediate',
      variables: ['VAR clues_found = 0'],
      source: function (prefix) {
        return [
          '=== ' + prefix + '_search ===',
          '# TYPE: exploration',
          '# DISPLAY_NAME: Search the Room',
          'The room is dimly lit. Several things catch your eye.',
          '',
          '+ [Check the desk]',
          '  ~ clues_found = clues_found + 1',
          '  You find a crumpled note in the drawer.',
          '  -> ' + prefix + '_search',
          '+ [Look under the rug]',
          '  ~ clues_found = clues_found + 1',
          '  A trapdoor! But it\'s locked.',
          '  -> ' + prefix + '_search',
          '+ [Examine the bookshelf]',
          '  ~ clues_found = clues_found + 1',
          '  One book is upside down. Inside, a photo falls out.',
          '  -> ' + prefix + '_search',
          '+ {clues_found >= 2} [You\'ve seen enough — move on] -> END',
          '+ [Leave without searching] -> END'
        ].join('\n');
      }
    },
    {
      id: 'shop',
      category: 'hub',
      name: 'Shop / Store',
      description: 'A shop where the reader can buy items using a money variable.',
      teaches: 'economy system, sticky hub, inventory',
      difficulty: 'intermediate',
      variables: ['VAR money = 10', 'VAR has_potion = false', 'VAR has_rope = false'],
      source: function (prefix) {
        return [
          '=== ' + prefix + '_shop ===',
          '# TYPE: hub',
          '# DISPLAY_NAME: The Shop',
          '"Welcome! Take a look around," the shopkeeper says.',
          '',
          '+ {not has_potion and money >= 5} [Buy a potion ($5)]',
          '  ~ has_potion = true',
          '  ~ money = money - 5',
          '  "Excellent choice!" You pocket the potion.',
          '  -> ' + prefix + '_shop',
          '+ {not has_rope and money >= 3} [Buy rope ($3)]',
          '  ~ has_rope = true',
          '  ~ money = money - 3',
          '  "Always handy." The shopkeeper hands you a coil of rope.',
          '  -> ' + prefix + '_shop',
          '+ [Ask about rumors]',
          '  The shopkeeper leans in close. "I hear strange things at night..."',
          '  -> ' + prefix + '_shop',
          '+ [Leave the shop] -> END'
        ].join('\n');
      }
    },
    {
      id: 'location_hub',
      category: 'hub',
      name: 'Location Hub',
      description: 'A central location with multiple explorable directions.',
      teaches: 'hub structure, return loops',
      difficulty: 'beginner',
      variables: [],
      source: function (prefix) {
        return [
          '=== ' + prefix + '_hub ===',
          '# TYPE: hub',
          '# DISPLAY_NAME: Crossroads',
          'You stand at a junction. Paths lead in several directions.',
          '',
          '+ [Go north] -> ' + prefix + '_north',
          '+ [Go east] -> ' + prefix + '_east',
          '+ [Go south] -> ' + prefix + '_south',
          '',
          '=== ' + prefix + '_north ===',
          '# TYPE: plot',
          '# DISPLAY_NAME: North Path',
          'You follow the path northward. What do you find?',
          '',
          '+ [Return] -> ' + prefix + '_hub',
          '',
          '=== ' + prefix + '_east ===',
          '# TYPE: plot',
          '# DISPLAY_NAME: East Path',
          'The eastern path leads somewhere unexpected.',
          '',
          '+ [Return] -> ' + prefix + '_hub',
          '',
          '=== ' + prefix + '_south ===',
          '# TYPE: plot',
          '# DISPLAY_NAME: South Path',
          'Heading south, you discover something interesting.',
          '',
          '+ [Return] -> ' + prefix + '_hub'
        ].join('\n');
      }
    },
    {
      id: 'chase_scene',
      category: 'action',
      name: 'Chase Scene',
      description: 'A timed escape with quick decisions — wrong turns lead to capture.',
      teaches: 'branching outcomes, pacing',
      difficulty: 'intermediate',
      variables: [],
      source: function (prefix) {
        return [
          '=== ' + prefix + '_chase ===',
          '# TYPE: plot',
          '# DISPLAY_NAME: The Chase',
          'Footsteps behind you. Someone is chasing you!',
          '',
          '* [Duck into an alley]',
          '  You press yourself against the wall. The footsteps pass by.',
          '  -> ' + prefix + '_chase_escape',
          '* [Keep running straight]',
          '  You sprint ahead but hit a dead end.',
          '  -> ' + prefix + '_chase_caught',
          '* [Turn and face them]',
          '  You spin around. They skid to a halt, surprised.',
          '  -> ' + prefix + '_chase_confront',
          '',
          '=== ' + prefix + '_chase_escape ===',
          '# TYPE: plot',
          '# DISPLAY_NAME: Escaped!',
          'You lost them. You catch your breath in the quiet alley.',
          '',
          '* [Continue] -> END',
          '',
          '=== ' + prefix + '_chase_caught ===',
          '# TYPE: plot',
          '# DISPLAY_NAME: Caught!',
          'They corner you. There\'s nowhere to run.',
          '',
          '* [Continue] -> END',
          '',
          '=== ' + prefix + '_chase_confront ===',
          '# TYPE: decision',
          '# DISPLAY_NAME: Confrontation',
          '"Wait!" they say, hands up. "I just wanted to talk!"',
          '',
          '* [Hear them out] -> END',
          '* [Run away] -> ' + prefix + '_chase_escape'
        ].join('\n');
      }
    },
    {
      id: 'multiple_endings',
      category: 'ending',
      name: 'Multiple Endings',
      description: 'A convergence point that leads to different endings based on variables.',
      teaches: 'variable gates, convergence',
      difficulty: 'intermediate',
      variables: ['VAR karma = 0'],
      source: function (prefix) {
        return [
          '=== ' + prefix + '_finale ===',
          '# TYPE: gate',
          '# DISPLAY_NAME: Finale',
          'Everything comes together. What you\'ve done matters now.',
          '',
          '* {karma >= 3} [The good ending] -> ' + prefix + '_ending_good',
          '* {karma <= -3} [The bad ending] -> ' + prefix + '_ending_bad',
          '* [The neutral ending] -> ' + prefix + '_ending_neutral',
          '',
          '=== ' + prefix + '_ending_good ===',
          '# TYPE: ending',
          '# DISPLAY_NAME: Good Ending',
          'Your kindness is repaid. The world is a little brighter.',
          '',
          '-> END',
          '',
          '=== ' + prefix + '_ending_bad ===',
          '# TYPE: ending',
          '# DISPLAY_NAME: Bad Ending',
          'Your choices catch up with you. Nothing comes for free.',
          '',
          '-> END',
          '',
          '=== ' + prefix + '_ending_neutral ===',
          '# TYPE: ending',
          '# DISPLAY_NAME: Neutral Ending',
          'Life goes on. Some things change, some don\'t.',
          '',
          '-> END'
        ].join('\n');
      }
    },
    {
      id: 'epilogue',
      category: 'ending',
      name: 'Variable Recap Epilogue',
      description: 'An ending that summarizes what the reader did using conditional text.',
      teaches: 'conditional text, story recap',
      difficulty: 'advanced',
      variables: ['VAR saved_friend = false', 'VAR found_treasure = false', 'VAR defeated_villain = false'],
      source: function (prefix) {
        return [
          '=== ' + prefix + '_epilogue ===',
          '# TYPE: ending',
          '# DISPLAY_NAME: Epilogue',
          'And so your journey came to an end.',
          '',
          '{saved_friend: You saved your friend, and they never forgot your bravery.}',
          '{not saved_friend: Your friend was lost. The guilt lingered.}',
          '',
          '{found_treasure: The treasure you found brought prosperity to the village.}',
          '{not found_treasure: The treasure remained hidden, waiting for another seeker.}',
          '',
          '{defeated_villain: The villain was vanquished. Peace returned to the land.}',
          '{not defeated_villain: The villain escaped. Their shadow still looms.}',
          '',
          '-> END'
        ].join('\n');
      }
    }
  ];

  function getCategories() { return PATTERN_CATEGORIES; }
  function getPatterns() { return PATTERNS; }
  function getPatternsByCategory(catId) {
    return PATTERNS.filter(function (p) { return p.category === catId; });
  }
  function getPattern(id) {
    for (var i = 0; i < PATTERNS.length; i++) {
      if (PATTERNS[i].id === id) return PATTERNS[i];
    }
    return null;
  }

  // Generate unique prefix from existing knot names
  function generatePrefix(baseName, existingKnots) {
    var prefix = baseName;
    var counter = 1;
    var hasConflict = true;
    while (hasConflict) {
      hasConflict = false;
      var testPrefix = counter === 1 ? prefix : prefix + counter;
      for (var kn in existingKnots) {
        if (kn.indexOf(testPrefix) === 0) {
          hasConflict = true;
          counter++;
          break;
        }
      }
      if (!hasConflict) return testPrefix;
    }
    return prefix + counter;
  }

  window.patternLibrary = {
    getCategories: getCategories,
    getPatterns: getPatterns,
    getPatternsByCategory: getPatternsByCategory,
    getPattern: getPattern,
    generatePrefix: generatePrefix
  };
})();
