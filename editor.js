/* ============================================================
   editor.js — Main coordinator for TellStory UI
   Visual editor for Ink interactive fiction
   Exposes: window.editor
   ============================================================ */
console.log('[TellStory] editor.js v4 loaded');

(function () {
  'use strict';

  // --- Known characters (populated dynamically from loaded stories) ---
  var KNOWN_CHARACTERS = [];

  // --- No default portrait tiers — loaded from characters.js per character ---
  var PORTRAIT_TIERS = [];

  // --- Story templates ---
  var STORY_TEMPLATES = {
    blank: {
      name: 'Blank Story',
      description: 'A minimal starting point with one scene and a choice.',
      difficulty: 'beginner',
      features: ['variables', 'choices', 'endings'],
      stats: { scenes: 3, variables: 1, choices: 3, endings: 1 },
      source: [
        'VAR example_var = 0',
        '',
        '-> start',
        '',
        '=== start ===',
        'Your story begins here.',
        '',
        '* [First choice] -> next_scene',
        '* [Second choice] -> next_scene',
        '',
        '=== next_scene ===',
        'Continue your story...',
        '',
        '* [Continue] -> ending',
        '',
        '=== ending ===',
        '# ENDING: MY_ENDING',
        '',
        'The end.',
        '',
        '-> END'
      ].join('\n')
    },
    mystery: {
      name: 'Mystery Investigation',
      description: 'A short mystery with clues, suspects, and two endings.',
      difficulty: 'intermediate',
      features: ['variables', 'conditions', 'multiple endings', 'investigation'],
      stats: { scenes: 8, variables: 2, choices: 12, endings: 2 },
      source: [
        'VAR found_clue = false',
        'VAR suspect_trust = 0',
        '',
        '-> start',
        '',
        '=== start ===',
        '# TYPE: plot',
        'You arrive at the old library. The lights flicker overhead. A book lies open on the desk, and a strange noise echoes from the basement.',
        '',
        '* [Examine the open book] -> examine_book',
        '* [Investigate the basement noise] -> basement',
        '* [Look around the room] -> look_around',
        '',
        '=== examine_book ===',
        '# TYPE: investigation',
        'The book is a journal. The last entry reads: "They will come for me tonight. The proof is hidden where the light doesn\'t reach."',
        '~ found_clue = true',
        '',
        '* [Go to the basement] -> basement',
        '* [Search for more journals] -> look_around',
        '',
        '=== look_around ===',
        '# TYPE: investigation',
        'The room is dusty but orderly. A photograph on the wall shows two people — one face has been scratched out.',
        '',
        '* [Examine the open book] -> examine_book',
        '* [Head to the basement] -> basement',
        '',
        '=== basement ===',
        '# TYPE: decision',
        'The basement is dark. You hear breathing. Someone is here.',
        '',
        '* {found_clue} ["I know about the journal."] -> confront_truth',
        '* [Call out cautiously] -> cautious_approach',
        '* [Turn on your flashlight] -> flashlight',
        '',
        '=== cautious_approach ===',
        '# TYPE: character',
        '"Don\'t be afraid," a voice whispers. "I\'ve been waiting for someone to find this place."',
        '~ suspect_trust = suspect_trust + 1',
        '',
        '* [Ask who they are] -> confront_truth',
        '* [Back away slowly] -> ending_leave',
        '',
        '=== flashlight ===',
        '# TYPE: plot',
        'The light reveals an elderly woman clutching a stack of papers. She shields her eyes.',
        '"Please," she says. "I can explain everything."',
        '',
        '* [Listen to her story] -> confront_truth',
        '* [Take the papers and leave] -> ending_leave',
        '',
        '=== confront_truth ===',
        '# TYPE: plot',
        'The truth unfolds: the library holds secrets that someone powerful wants buried. She\'s been guarding them alone for years.',
        '',
        '* [Help her protect the secret] -> ending_help',
        '* [This is too dangerous — leave] -> ending_leave',
        '',
        '=== ending_help ===',
        '# ENDING: GOOD_ENDING',
        'Together, you find a way to share the truth with the world. The library\'s secret is finally safe — not because it\'s hidden, but because everyone knows.',
        '',
        '-> END',
        '',
        '=== ending_leave ===',
        '# ENDING: NEUTRAL_ENDING',
        'You walk away from the library into the cold night air. Some mysteries are better left unsolved. But the question lingers: what was in those papers?',
        '',
        '-> END'
      ].join('\n')
    },
    dialogue: {
      name: 'Character Dialogue',
      description: 'A conversation between two characters with trust and branching.',
      difficulty: 'intermediate',
      features: ['variables', 'conditions', 'character interaction', 'trust system'],
      stats: { scenes: 10, variables: 2, choices: 12, endings: 3 },
      source: [
        'VAR trust = 0',
        'VAR has_apologized = false',
        '',
        '-> start',
        '',
        '=== start ===',
        '# TYPE: character',
        '# CHARACTER: Alex',
        'You find Alex sitting alone at the cafe. They look up as you approach, their expression guarded.',
        '',
        '"Hey," Alex says. "I wasn\'t sure you\'d come."',
        '',
        '* ["Of course I came."] -> reassure',
        '* ["We need to talk about what happened."] -> direct',
        '* ["I almost didn\'t."] -> honest',
        '',
        '=== reassure ===',
        '# TYPE: character',
        '# CHARACTER: Alex',
        '~ trust = trust + 1',
        'Alex\'s shoulders relax slightly. "That means a lot. Really."',
        '',
        '* ["What\'s been going on with you?"] -> deeper_talk',
        '* ["I\'m sorry about last week."] -> apologize',
        '',
        '=== direct ===',
        '# TYPE: character',
        '# CHARACTER: Alex',
        'Alex nods slowly. "Yeah. I figured. Go ahead."',
        '',
        '* ["I\'m sorry about last week."] -> apologize',
        '* ["Why did you leave like that?"] -> confrontation',
        '',
        '=== honest ===',
        '# TYPE: character',
        '# CHARACTER: Alex',
        '~ trust = trust - 1',
        'Alex winces. "At least you\'re honest." They stir their coffee. "That\'s more than most people give me."',
        '',
        '* ["I\'m here now. That\'s what matters."] -> reassure',
        '* ["We need to sort this out."] -> direct',
        '',
        '=== apologize ===',
        '# TYPE: decision',
        '~ has_apologized = true',
        '~ trust = trust + 2',
        '"I\'m sorry," you say. "I should have handled it better."',
        '',
        'Alex is quiet for a moment, then smiles softly. "Thank you. That actually helps."',
        '',
        '* [Continue the conversation] -> deeper_talk',
        '',
        '=== confrontation ===',
        '# TYPE: decision',
        '~ trust = trust - 1',
        '"Because I was scared," Alex admits. "I didn\'t know how to face you after what I said."',
        '',
        '* ["I understand."] -> deeper_talk',
        '* ["That hurt me."] -> hurt',
        '',
        '=== hurt ===',
        '# TYPE: character',
        '# CHARACTER: Alex',
        'Alex looks down. "I know. I\'m sorry." Their voice is barely a whisper.',
        '',
        '* ["Apology accepted."] -> deeper_talk',
        '* [Say nothing — just sit together] -> ending_quiet',
        '',
        '=== deeper_talk ===',
        '# TYPE: plot',
        '{trust >= 2: Alex reaches across the table and squeezes your hand. "I\'m glad we talked."}',
        '{trust < 2 && trust >= 0: "Well," Alex says, "at least we\'re talking."}',
        '{trust < 0: The silence between you feels heavy. Alex stares out the window.}',
        '',
        '* {trust >= 1} ["Let\'s get out of here. Walk with me?"] -> ending_good',
        '* ["I should go."] -> ending_leave',
        '* [Sit together in comfortable silence] -> ending_quiet',
        '',
        '=== ending_good ===',
        '# ENDING: GOOD',
        'You walk together through the park as the sun sets. Not everything is fixed — but something important has been repaired. You both know it.',
        '',
        '-> END',
        '',
        '=== ending_quiet ===',
        '# ENDING: BITTERSWEET',
        'You sit together without speaking. Sometimes words aren\'t needed. The silence says enough.',
        '',
        '-> END',
        '',
        '=== ending_leave ===',
        '# ENDING: DISTANT',
        'You say goodbye and walk away. Alex watches you go. Maybe next time will be easier.',
        '',
        '-> END'
      ].join('\n')
    },
    branching: {
      name: 'Branching Adventure',
      description: 'An exploration story with multiple paths and a hub structure.',
      difficulty: 'advanced',
      features: ['variables', 'conditions', 'hub structure', 'gates', 'multiple paths'],
      stats: { scenes: 11, variables: 3, choices: 14, endings: 2 },
      source: [
        'VAR has_key = false',
        'VAR has_map = false',
        'VAR explored_cave = false',
        '',
        '-> start',
        '',
        '=== start ===',
        '# TYPE: hub',
        'You stand at a crossroads in the forest. Three paths stretch before you. A wooden signpost has been knocked over, its arrows pointing uselessly at the sky.',
        '',
        '* [Take the path to the left — toward the river] -> river',
        '* [Take the path straight ahead — into the dark woods] -> dark_woods',
        '* [Take the path to the right — uphill toward the cave] -> cave_entrance',
        '* {has_key && has_map} [Use the map and key to find the hidden path] -> hidden_path',
        '',
        '=== river ===',
        '# TYPE: investigation',
        'The river rushes past, cold and clear. An old boat is tied to the bank with a rusted padlock. Something glints beneath the water.',
        '',
        '* [Reach into the water] -> find_key',
        '* [Follow the river downstream] -> downstream',
        '* [Go back to the crossroads] -> start',
        '',
        '=== find_key ===',
        '# TYPE: plot',
        '~ has_key = true',
        'Your fingers close around a small brass key. It\'s old but solid.',
        '',
        '* [Go back to the crossroads] -> start',
        '* [Try the key on the boat\'s padlock] -> downstream',
        '',
        '=== downstream ===',
        '# TYPE: plot',
        'The river leads to a waterfall. Behind the curtain of water, you glimpse something — a carved stone face set into the cliff. It looks like a door.',
        '',
        '* {has_key} [Use the key on the stone door] -> ending_waterfall',
        '* [Go back to the crossroads] -> start',
        '',
        '=== dark_woods ===',
        '# TYPE: investigation',
        'The trees grow thick and the light fades. You hear rustling. An old traveler sits by a small fire.',
        '',
        '"Lost?" they ask. "I have a map, but I need something in return."',
        '',
        '* {has_key} ["I have a brass key."] -> trade_key',
        '* ["What do you need?"] -> traveler_quest',
        '* [Leave them alone] -> start',
        '',
        '=== traveler_quest ===',
        '# TYPE: character',
        '"There\'s something shiny by the river," the traveler says. "Bring it to me and the map is yours."',
        '',
        '* [Go to the river] -> river',
        '',
        '=== trade_key ===',
        '# TYPE: decision',
        '~ has_key = false',
        '~ has_map = true',
        'The traveler takes the key and hands you a weathered map. "The hidden path," they say. "It leads somewhere special."',
        '',
        '* [Study the map] -> start',
        '',
        '=== cave_entrance ===',
        '# TYPE: gate',
        'The cave mouth yawns before you. Cold air flows from within. Scratch marks line the entrance.',
        '',
        '* [Enter the cave] -> cave_inside',
        '* [Go back to the crossroads] -> start',
        '',
        '=== cave_inside ===',
        '# TYPE: investigation',
        '~ explored_cave = true',
        'The cave is deep and winding. On the wall, ancient paintings depict a hidden path through the forest. This must be what the map shows!',
        '',
        '* [Go back to the crossroads] -> start',
        '',
        '=== hidden_path ===',
        '# TYPE: plot',
        'Following the map, you find a narrow trail between two ancient oaks. It leads to a clearing bathed in golden light.',
        '',
        '* [Step into the clearing] -> ending_clearing',
        '',
        '=== ending_waterfall ===',
        '# ENDING: WATERFALL_SECRET',
        'The stone door creaks open. Behind the waterfall is a chamber filled with crystals that catch the light like captured stars. You\'ve found the river\'s secret.',
        '',
        '-> END',
        '',
        '=== ending_clearing ===',
        '# ENDING: HIDDEN_PATH',
        'The clearing is alive with wildflowers and butterflies. In the center stands an ancient tree with a door in its trunk. Whatever lies beyond, your journey has only just begun.',
        '',
        '-> END'
      ].join('\n')
    },
    supermarket: {
      name: 'Supermarket Showdown',
      description: 'A shopping trip gone wrong — uses gates, conditions, variables, and multiple endings.',
      difficulty: 'advanced',
      features: ['variables', 'conditions', 'gates', 'sticky choices', 'hub structure', 'multiple endings'],
      stats: { scenes: 20, variables: 11, choices: 30, endings: 3 },
      source: [
        'VAR has_shopping_list = false',
        'VAR has_cart = false',
        'VAR has_bread = false',
        'VAR has_milk = false',
        'VAR has_eggs = false',
        'VAR items_collected = 0',
        'VAR money = 20',
        'VAR loyalty_card = false',
        'VAR met_manager = false',
        'VAR helped_old_lady = false',
        'VAR spill_cleaned = false',
        '',
        '-> start',
        '',
        '=== start ===',
        '# TYPE: hub',
        'You pull into the MegaMart parking lot. The neon sign flickers overhead. You need to grab a few things for dinner tonight, but the store closes in 30 minutes.',
        '',
        '* [Head inside] -> entrance',
        '',
        '=== entrance ===',
        '# TYPE: plot',
        'The automatic doors whoosh open. A greeter nods at you. To the left is the customer service desk. Straight ahead, rows of aisles stretch into the distance. A stack of shopping baskets sits by the door.',
        '',
        '* [Grab a shopping cart] -> get_cart',
        '* [Check the community board for deals] -> community_board',
        '* [Head straight to the aisles] -> main_aisle',
        '',
        '=== get_cart ===',
        '# TYPE: plot',
        '~ has_cart = true',
        'You grab a cart. One wheel squeaks loudly. Classic.',
        '',
        '* [Head to the aisles] -> main_aisle',
        '',
        '=== community_board ===',
        '# TYPE: investigation',
        'The board is covered in flyers. One catches your eye: "Loyalty card members get 20% off today!" A sign-up sheet sits on the counter.',
        '',
        '* [Sign up for a loyalty card] -> get_loyalty_card',
        '* [Check your phone for your shopping list] -> check_phone',
        '* [Head to the aisles] -> main_aisle',
        '',
        '=== get_loyalty_card ===',
        '# TYPE: plot',
        '~ loyalty_card = true',
        'The cashier hands you a shiny new card. "You\'ll save a bundle today," she says with a wink.',
        '',
        '* [Nice! Head to the aisles] -> main_aisle',
        '',
        '=== check_phone ===',
        '# TYPE: plot',
        '~ has_shopping_list = true',
        'You find the list your partner texted: bread, milk, eggs. Simple enough. But they also wrote: "DON\'T forget the eggs this time."',
        '',
        '* [Head to the aisles] -> main_aisle',
        '',
        '=== main_aisle ===',
        '# TYPE: hub',
        '# DISPLAY_NAME: Main Aisle',
        'You stand at the head of the main aisle. Signs hang from the ceiling pointing to different sections.',
        '',
        '+ [Bakery — bread and pastries] -> bakery',
        '+ [Dairy — milk, cheese, eggs] -> dairy',
        '+ {not helped_old_lady} [Someone looks like they need help...] -> aisle_encounter',
        '+ {items_collected >= 3} [Head to checkout — you have everything] -> checkout_gate',
        '+ {has_shopping_list} [Check your list] -> review_list',
        '',
        '=== review_list ===',
        '# TYPE: plot',
        '{has_bread: Bread — got it!}',
        '{not has_bread: Bread — still need this.}',
        '{has_milk: Milk — got it!}',
        '{not has_milk: Milk — still need this.}',
        '{has_eggs: Eggs — got it!}',
        '{not has_eggs: Eggs — DO NOT FORGET.}',
        '',
        '+ [Back to the main aisle] -> main_aisle',
        '',
        '=== bakery ===',
        '# TYPE: investigation',
        '# DISPLAY_NAME: Bakery Section',
        'The smell of fresh bread fills the air. Sourdough loaves are stacked on the shelf. A baker is pulling a tray of croissants from the oven.',
        '',
        '+ {not has_bread} [Grab a sourdough loaf ($4)] -> buy_bread',
        '+ [Talk to the baker] -> baker_chat',
        '+ [Back to the main aisle] -> main_aisle',
        '',
        '=== buy_bread ===',
        '# TYPE: plot',
        '~ has_bread = true',
        '~ items_collected = items_collected + 1',
        '~ money = money - 4',
        '{has_cart: You place the warm loaf in your cart.}',
        '{not has_cart: You tuck the loaf under your arm. This is going to get awkward without a cart.}',
        '',
        '+ [Back to the main aisle] -> main_aisle',
        '',
        '=== baker_chat ===',
        '# TYPE: character',
        '# CHARACTER: Baker',
        '"Try the sourdough," the baker says, dusting flour from his hands. "Baked fresh twenty minutes ago. Best batch this week."',
        '',
        '+ {not has_bread} [Grab a loaf ($4)] -> buy_bread',
        '+ [Back to the main aisle] -> main_aisle',
        '',
        '=== dairy ===',
        '# TYPE: investigation',
        '# DISPLAY_NAME: Dairy Section',
        'The refrigerated aisle hums with fluorescent light. Milk jugs line one side, egg cartons the other. There\'s a wet spill on the floor near the cheese section.',
        '',
        '+ {not has_milk} [Grab a gallon of milk ($5)] -> buy_milk',
        '+ {not has_eggs} [Grab a dozen eggs ($3)] -> buy_eggs',
        '+ [Clean up the spill] -> clean_spill',
        '+ [Back to the main aisle] -> main_aisle',
        '',
        '=== buy_milk ===',
        '# TYPE: plot',
        '~ has_milk = true',
        '~ items_collected = items_collected + 1',
        '~ money = money - 5',
        'You grab a gallon of whole milk and check the date. Still good for a week.',
        '',
        '+ [Keep shopping in dairy] -> dairy',
        '+ [Back to the main aisle] -> main_aisle',
        '',
        '=== buy_eggs ===',
        '# TYPE: plot',
        '~ has_eggs = true',
        '~ items_collected = items_collected + 1',
        '~ money = money - 3',
        'You carefully select a carton and open it to check — all twelve intact. Your partner will be proud.',
        '',
        '+ [Keep shopping in dairy] -> dairy',
        '+ [Back to the main aisle] -> main_aisle',
        '',
        '=== clean_spill ===',
        '# TYPE: plot',
        '~ spill_cleaned = true',
        'You grab some paper towels from a nearby dispenser and mop up the puddle. An employee spots you and smiles.',
        '"Hey, thanks! Most people just walk past that. Let me get the manager."',
        '',
        '+ [Wait for the manager] -> meet_manager',
        '+ [No need — keep shopping] -> dairy',
        '',
        '=== meet_manager ===',
        '# TYPE: character',
        '# CHARACTER: Manager',
        '~ met_manager = true',
        'The store manager walks over, looking genuinely grateful.',
        '"That was really kind of you. Tell you what — here\'s a 10% discount on your total today." She scribbles something on a card and hands it to you.',
        '',
        '+ [Thank her and continue shopping] -> main_aisle',
        '',
        '=== aisle_encounter ===',
        '# TYPE: character',
        '# CHARACTER: Old Lady',
        '# DISPLAY_NAME: A Helping Hand',
        'An elderly woman is struggling to reach a jar of pasta sauce on the top shelf. She notices you looking.',
        '"Excuse me, dear — could you grab that for me? My arms aren\'t what they used to be."',
        '',
        '+ [Reach up and grab the jar for her] -> help_old_lady',
        '+ [Apologize — you\'re in a hurry] -> main_aisle',
        '',
        '=== help_old_lady ===',
        '# TYPE: plot',
        '~ helped_old_lady = true',
        '"Oh, bless you!" She clutches the jar happily. "Young people today aren\'t all bad. Thank you, dear."',
        'She pats your arm and shuffles off with her cart.',
        '',
        '+ [Smile and continue shopping] -> main_aisle',
        '',
        '=== checkout_gate ===',
        '# TYPE: gate',
        '# DISPLAY_NAME: Checkout',
        'You wheel up to the checkout lanes. The self-checkout is open, and Lane 3 has a short line.',
        '',
        '+ {has_bread and has_milk and has_eggs} [Get in line — you have everything] -> checkout',
        '+ {not has_bread} [Wait, you forgot the bread!] -> bakery',
        '+ {not has_milk} [Wait, you forgot the milk!] -> dairy',
        '+ {not has_eggs} [Wait, you forgot the eggs!] -> dairy',
        '',
        '=== checkout ===',
        '# TYPE: plot',
        '# DISPLAY_NAME: At the Register',
        '{loyalty_card: You scan your loyalty card. The cashier nods approvingly.}',
        '{met_manager: You hand over the manager\'s discount card. "Oh nice, you got the VIP treatment!" the cashier says.}',
        '',
        'The cashier rings everything up. Not bad at all.',
        '',
        '+ {helped_old_lady} [Head to the parking lot with a warm feeling] -> ending_good_samaritan',
        '+ {met_manager and loyalty_card} [Head out — what a successful trip] -> ending_vip_shopper',
        '+ [Grab your bags and head out] -> ending_regular',
        '',
        '=== ending_regular ===',
        '# ENDING: REGULAR',
        '# DISPLAY_NAME: Just Another Tuesday',
        'You load the bags into your car. Bread, milk, eggs — mission accomplished. Your partner will be happy. The MegaMart sign flickers in your rearview mirror as you pull away.',
        '',
        'Just another Tuesday.',
        '',
        '-> END',
        '',
        '=== ending_vip_shopper ===',
        '# ENDING: VIP',
        '# DISPLAY_NAME: The VIP Treatment',
        'You walk out with a loyalty card, a manager\'s discount, and all three items. The cashier even gave you a free cookie from the bakery sample tray.',
        '',
        'You are officially a MegaMart power shopper.',
        '',
        '-> END',
        '',
        '=== ending_good_samaritan ===',
        '# ENDING: GOOD_SAMARITAN',
        '# DISPLAY_NAME: The Good Samaritan',
        'As you load your bags, the old woman from inside waves at you from across the lot. "Thank you again, dear!" she calls.',
        '',
        'You smile. Some trips to the store are about more than groceries.',
        '',
        '-> END'
      ].join('\n')
    }
  };

  var STORY_STRUCTURES = {
    linear: {
      name: 'Linear',
      description: 'A straightforward beginning, middle, and end. Great for first stories.',
      difficulty: 'beginner',
      icon: '\u2192',
      source: [
        '-> opening',
        '',
        '=== opening ===',
        '# TYPE: plot',
        '# DISPLAY_NAME: Opening',
        'Your story begins here. Set the scene and introduce the reader to the world.',
        '',
        '* [Continue] -> middle',
        '',
        '=== middle ===',
        '# TYPE: plot',
        '# DISPLAY_NAME: Middle',
        'The story develops. Something happens that changes things.',
        '',
        '* [Continue] -> climax',
        '',
        '=== climax ===',
        '# TYPE: decision',
        '# DISPLAY_NAME: Climax',
        'The pivotal moment. The reader faces the central challenge.',
        '',
        '* [Choice A] -> ending',
        '* [Choice B] -> ending',
        '',
        '=== ending ===',
        '# TYPE: ending',
        '# DISPLAY_NAME: Ending',
        'The story wraps up. What changed? What did the reader learn?',
        '',
        '-> END'
      ].join('\n')
    },
    branching: {
      name: 'Branching Paths',
      description: 'The story splits into different paths based on reader choices, leading to different endings.',
      difficulty: 'intermediate',
      icon: '\u2442',
      source: [
        '-> opening',
        '',
        '=== opening ===',
        '# TYPE: plot',
        '# DISPLAY_NAME: Opening',
        'Your story begins. Set up the world and the central question.',
        '',
        '* [Take path A] -> path_a',
        '* [Take path B] -> path_b',
        '',
        '=== path_a ===',
        '# TYPE: plot',
        '# DISPLAY_NAME: Path A',
        'This branch follows one direction. What happens here?',
        '',
        '* [Continue down this path] -> ending_a',
        '* [Switch directions] -> path_b',
        '',
        '=== path_b ===',
        '# TYPE: plot',
        '# DISPLAY_NAME: Path B',
        'This branch follows another direction. What makes it different?',
        '',
        '* [Continue down this path] -> ending_b',
        '* [Switch directions] -> path_a',
        '',
        '=== ending_a ===',
        '# TYPE: ending',
        '# DISPLAY_NAME: Ending A',
        'How does this path resolve?',
        '',
        '-> END',
        '',
        '=== ending_b ===',
        '# TYPE: ending',
        '# DISPLAY_NAME: Ending B',
        'How does this path resolve differently?',
        '',
        '-> END'
      ].join('\n')
    },
    hub_spoke: {
      name: 'Hub & Spoke',
      description: 'A central location the reader returns to, with explorable branches. Perfect for exploration games.',
      difficulty: 'intermediate',
      icon: '\u2609',
      source: [
        '-> intro',
        '',
        '=== intro ===',
        '# TYPE: plot',
        '# DISPLAY_NAME: Introduction',
        'Welcome the reader and introduce the central location.',
        '',
        '* [Enter] -> hub',
        '',
        '=== hub ===',
        '# TYPE: hub',
        '# DISPLAY_NAME: Central Hub',
        'The reader is at the heart of the story. Several paths branch out from here.',
        '',
        '+ [Explore Location A] -> location_a',
        '+ [Explore Location B] -> location_b',
        '+ [Explore Location C] -> location_c',
        '+ [Ready to finish] -> finale',
        '',
        '=== location_a ===',
        '# TYPE: investigation',
        '# DISPLAY_NAME: Location A',
        'What does the reader find here?',
        '',
        '+ [Return to hub] -> hub',
        '',
        '=== location_b ===',
        '# TYPE: investigation',
        '# DISPLAY_NAME: Location B',
        'What does the reader discover here?',
        '',
        '+ [Return to hub] -> hub',
        '',
        '=== location_c ===',
        '# TYPE: character',
        '# DISPLAY_NAME: Location C',
        'Who does the reader meet here?',
        '',
        '+ [Return to hub] -> hub',
        '',
        '=== finale ===',
        '# TYPE: ending',
        '# DISPLAY_NAME: Finale',
        'The story concludes based on what the reader explored.',
        '',
        '-> END'
      ].join('\n')
    },
    mystery: {
      name: 'Mystery Investigation',
      description: 'Gather clues, talk to suspects, then confront the truth. Clue-gated endings.',
      difficulty: 'advanced',
      icon: '\uD83D\uDD0D',
      source: [
        'VAR clue_count = 0',
        '',
        '-> crime_scene',
        '',
        '=== crime_scene ===',
        '# TYPE: plot',
        '# DISPLAY_NAME: Crime Scene',
        'The reader arrives at the scene. Set up the mystery.',
        '',
        '* [Examine evidence] -> evidence',
        '* [Talk to witness] -> witness',
        '* [Look around] -> search_area',
        '',
        '=== evidence ===',
        '# TYPE: investigation',
        '# DISPLAY_NAME: Examine Evidence',
        '~ clue_count = clue_count + 1',
        'What does the evidence reveal?',
        '',
        '* [Continue investigating] -> crime_scene',
        '',
        '=== witness ===',
        '# TYPE: character',
        '# DISPLAY_NAME: Talk to Witness',
        '~ clue_count = clue_count + 1',
        'What does the witness say?',
        '',
        '* [Continue investigating] -> crime_scene',
        '',
        '=== search_area ===',
        '# TYPE: investigation',
        '# DISPLAY_NAME: Search the Area',
        '~ clue_count = clue_count + 1',
        'What do you find?',
        '',
        '* {clue_count >= 2} [Confront the suspect] -> confrontation',
        '* [Keep looking] -> crime_scene',
        '',
        '=== confrontation ===',
        '# TYPE: gate',
        '# DISPLAY_NAME: Confrontation',
        'The reader faces the suspect with the clues they have gathered.',
        '',
        '* {clue_count >= 3} [Present all the evidence] -> ending_solved',
        '* [Make an accusation] -> ending_partial',
        '',
        '=== ending_solved ===',
        '# TYPE: ending',
        '# DISPLAY_NAME: Case Solved',
        'The full truth comes out. Justice is served.',
        '',
        '-> END',
        '',
        '=== ending_partial ===',
        '# TYPE: ending',
        '# DISPLAY_NAME: Partial Resolution',
        'Some questions remain unanswered...',
        '',
        '-> END'
      ].join('\n')
    },
    time_loop: {
      name: 'Time Loop',
      description: 'The reader relives the same events but can make different choices each time. Knowledge persists.',
      difficulty: 'advanced',
      icon: '\u21BB',
      source: [
        'VAR loop_count = 0',
        'VAR discovered_secret = false',
        'VAR found_exit = false',
        '',
        '-> loop_start',
        '',
        '=== loop_start ===',
        '# TYPE: hub',
        '# DISPLAY_NAME: Loop Begins',
        '~ loop_count = loop_count + 1',
        '{loop_count == 1: You wake up. Everything feels normal.}',
        '{loop_count == 2: You wake up. Wait... didn\'t this already happen?}',
        '{loop_count >= 3: Again. You know the drill by now.}',
        '',
        '+ [Go left] -> path_left',
        '+ [Go right] -> path_right',
        '+ {discovered_secret} [Try the hidden door] -> hidden_path',
        '',
        '=== path_left ===',
        '# TYPE: plot',
        '# DISPLAY_NAME: Left Path',
        'What happens when the reader goes left?',
        '',
        '+ [Continue] -> loop_event',
        '',
        '=== path_right ===',
        '# TYPE: investigation',
        '# DISPLAY_NAME: Right Path',
        '~ discovered_secret = true',
        'What does the reader discover going right?',
        '',
        '+ [Continue] -> loop_event',
        '',
        '=== loop_event ===',
        '# TYPE: plot',
        '# DISPLAY_NAME: Key Event',
        'Something happens that resets the loop.',
        '',
        '+ [The loop resets...] -> loop_start',
        '',
        '=== hidden_path ===',
        '# TYPE: gate',
        '# DISPLAY_NAME: Hidden Path',
        '~ found_exit = true',
        'The reader found the way out!',
        '',
        '+ [Break free] -> ending_escape',
        '',
        '=== ending_escape ===',
        '# TYPE: ending',
        '# DISPLAY_NAME: Escape',
        'The loop is broken. Freedom at last.',
        '',
        '-> END'
      ].join('\n')
    }
  };

  var NEW_STORY_TEMPLATE = STORY_TEMPLATES.blank.source;

  // --- Character presets ---
  var CHARACTER_COLORS = [
    '#4A90D9', '#E74C3C', '#50C878', '#F5A623', '#7B68EE',
    '#FF6B6B', '#48C9B0', '#F39C12', '#8E44AD', '#1ABC9C'
  ];

  // --- Type display names (writer-friendly labels) ---
  var TYPE_DISPLAY_NAMES = {
    plot: 'Plot',
    morning: 'Morning',
    evening: 'Evening',
    hub: 'Hub',
    ending: 'Ending',
    utility: 'System',
    character: 'Character',
    decision: 'Decision',
    investigation: 'Investigation',
    transition: 'Transition',
    trigger: 'Event Trigger',
    merge: 'Path Join',
    gate: 'Condition Gate'
  };

  var NODE_TYPE_TEMPLATES = {
    decision: {
      narrative: 'The reader faces a choice here...',
      choices: ['Option A', 'Option B'],
      hint: 'Decision scenes give readers 2 or more options to choose from.'
    },
    gate: {
      narrative: 'This scene checks a condition before letting the reader proceed...',
      choices: ['Continue'],
      hint: 'Gate scenes use variables to control access. Add a condition to the choice below.'
    },
    hub: {
      narrative: 'From here, several paths are available...',
      choices: ['Go to location A', 'Go to location B', 'Go to location C'],
      hint: 'Hub scenes are central locations readers return to. Connect multiple paths.'
    },
    ending: {
      narrative: 'The story concludes here...',
      choices: [],
      hint: 'Ending scenes wrap up the story. They don\'t need choices \u2014 they end with -> END.'
    },
    character: {
      narrative: 'You meet someone important here...',
      choices: ['Talk to them', 'Walk away'],
      hint: 'Character scenes focus on interaction with a specific character.'
    },
    investigation: {
      narrative: 'You search for clues...',
      choices: ['Examine the desk', 'Check the window', 'Look under the rug'],
      hint: 'Investigation scenes let readers explore and discover information.'
    },
    plot: {
      narrative: 'The story continues...',
      choices: [],
      hint: 'Plot scenes advance the main narrative.'
    }
  };

  function getTypeDisplayName(type) {
    return TYPE_DISPLAY_NAMES[type] || type;
  }

  // --- Tag system constants ---
  var METADATA_PREFIXES = ['DISPLAY_NAME', 'STATUS', 'NOTE', 'MOOD', 'MEDIA', 'GROUP'];
  var KNOWN_TAG_PREFIXES = [
    'TYPE', 'DISPLAY_NAME', 'STATUS', 'NOTE', 'MOOD', 'MEDIA', 'DAY', 'GROUP',
    'CHARACTER', 'ENDING', 'DECISION', 'INVESTIGATION', 'TRANSITION', 'TRIGGER',
    'MERGE', 'GATE', 'FACT_CHECK', 'FACT_CHECK_DONE'
  ];
  // Expose for validator.js
  window.KNOWN_TAG_PREFIXES = KNOWN_TAG_PREFIXES;

  function getTagPrefix(tagStr) {
    var idx = tagStr.indexOf(':');
    return idx > 0 ? tagStr.substring(0, idx).trim().toUpperCase() : tagStr.trim().toUpperCase();
  }

  function isMetadataTag(tagStr) {
    var prefix = getTagPrefix(tagStr);
    return METADATA_PREFIXES.indexOf(prefix) !== -1;
  }

  function collectAllTags(parsedData) {
    if (!parsedData || !parsedData.knots) return [];
    var seen = {};
    Object.keys(parsedData.knots).forEach(function (name) {
      (parsedData.knots[name].tags || []).forEach(function (t) {
        if (!isMetadataTag(t)) seen[t] = true;
      });
    });
    return Object.keys(seen).sort();
  }

  function addTagToKnot(knotName, tagString) {
    var knot = state.parsedData && state.parsedData.knots[knotName];
    if (!knot) return;
    knot.tags = knot.tags || [];
    knot.tags.push(tagString);

    var sourceLines = (knot.rawSource || '').split('\n');
    var newLines = [];
    var inserted = false;
    for (var i = 0; i < sourceLines.length; i++) {
      newLines.push(sourceLines[i]);
      if (!inserted && sourceLines[i].trim().match(/^===\s*\w+\s*===\s*$/)) {
        // Insert after header, but after any existing tags
        var j = i + 1;
        while (j < sourceLines.length && sourceLines[j].trim().match(/^#\s+/)) {
          newLines.push(sourceLines[j]);
          j++;
        }
        newLines.push('# ' + tagString);
        inserted = true;
        i = j - 1;
      }
    }
    knot.rawSource = newLines.join('\n');
    knot._modified = true;
  }

  function removeTagFromKnot(knotName, tagString) {
    var knot = state.parsedData && state.parsedData.knots[knotName];
    if (!knot) return;
    knot.tags = (knot.tags || []).filter(function (t) { return t !== tagString; });

    var sourceLines = (knot.rawSource || '').split('\n');
    knot.rawSource = sourceLines.filter(function (line) {
      return line.trim() !== '# ' + tagString;
    }).join('\n');
    knot._modified = true;
  }

  // --- Knot metadata helpers (extract from tags) ---
  function getKnotMeta(knot, prefix) {
    var tags = knot.tags || [];
    for (var i = 0; i < tags.length; i++) {
      if (tags[i].toUpperCase().indexOf(prefix.toUpperCase() + ':') === 0) {
        return tags[i].substring(prefix.length + 1).trim();
      }
    }
    return null;
  }

  function setKnotMeta(knotName, prefix, value) {
    var knot = state.parsedData && state.parsedData.knots[knotName];
    if (!knot) return;
    var tags = knot.tags || [];
    var found = false;
    for (var i = 0; i < tags.length; i++) {
      if (tags[i].toUpperCase().indexOf(prefix.toUpperCase() + ':') === 0) {
        if (value) {
          tags[i] = prefix.toUpperCase() + ': ' + value;
        } else {
          tags.splice(i, 1);
        }
        found = true;
        break;
      }
    }
    if (!found && value) {
      tags.push(prefix.toUpperCase() + ': ' + value);
    }
    knot.tags = tags;

    // Update rawSource to reflect the tag change
    var sourceLines = (knot.rawSource || '').split('\n');
    var newLines = [];
    var tagAdded = false;
    var headerDone = false;

    for (var j = 0; j < sourceLines.length; j++) {
      var line = sourceLines[j].trim();
      if (line.match(/^===\s*\w+\s*===\s*$/)) {
        newLines.push(sourceLines[j]);
        headerDone = true;
        continue;
      }
      if (headerDone && line.match(new RegExp('^#\\s+' + prefix.toUpperCase() + ':', 'i'))) {
        if (value && !tagAdded) {
          newLines.push('# ' + prefix.toUpperCase() + ': ' + value);
          tagAdded = true;
        }
        continue; // skip old line (removed if no value)
      }
      // Insert new tag after header if not found
      if (headerDone && !tagAdded && value && !line.match(/^#\s+/)) {
        newLines.push('# ' + prefix.toUpperCase() + ': ' + value);
        tagAdded = true;
      }
      newLines.push(sourceLines[j]);
    }
    knot.rawSource = newLines.join('\n');
    knot._modified = true;
  }

  function countKnotWords(knot) {
    var content = Array.isArray(knot.content) ? knot.content.join(' ') : (knot.content || '');
    var words = content.replace(/#[^\n]*/g, '').replace(/[~*+\->={}\[\]]/g, ' ').trim().split(/\s+/).filter(function (w) { return w.length > 0; });
    return words.length;
  }

  // --- Glossary (writer-friendly term explanations) ---
  var GLOSSARY = {
    knot: 'A scene or passage in your story. Each knot contains narrative text and choices.',
    choice: 'An option the reader can pick. Choices link to other scenes (knots).',
    divert: 'A connection from one scene to another — the path a reader follows.',
    variable: 'A piece of information the story remembers, like a character\'s trust level or whether a door is locked.',
    condition: 'A rule that checks a variable to decide what happens — e.g., "if trust > 5, show this option."',
    validation: 'An automatic check for story problems like broken links, dead ends, or unreachable scenes.',
    'condition gate': 'A scene that checks conditions before the reader can proceed — like a locked door.',
    'path join': 'Where multiple story paths come back together into one scene.',
    'event trigger': 'A scene that causes something to happen in the game — like sending a message or starting an event.',
    tag: 'A label attached to a scene that describes its purpose, like # ENDING or # CHARACTER: Maya.'
  };

  // --- First-run tutorial ---
  var TUTORIAL_KEY = 'tellstory_tutorial_done';
  var TUTORIAL_STEPS = [
    {
      target: '#toolbar',
      title: 'Welcome to TellStory',
      text: 'This is your story editor toolbar. Load an existing .ink file, create a new story, export your work, and preview your story here.',
      position: 'below'
    },
    {
      target: '#knot-panel',
      title: 'Scene List',
      text: 'Your story is made up of scenes (called "knots"). This panel lists all scenes. Use the search bar and type filters to find specific ones.',
      position: 'right'
    },
    {
      target: '#graph-container',
      title: 'Story Graph',
      text: 'The main canvas shows your story as a visual map. Each box is a scene, and lines show how they connect. Click a scene to inspect it, double-click to edit.',
      position: 'center'
    },
    {
      target: '#right-panel',
      title: 'Inspector',
      text: 'When you select a scene, its details appear here — including its type, tags, choices, and connections. You can also manage characters and game systems.',
      position: 'left'
    },
    {
      target: '#validation-panel',
      title: 'Story Health Check',
      text: 'The validation panel checks for problems like broken links, dead ends, and unreachable scenes. It opens automatically when issues are found.',
      position: 'above'
    },
    {
      target: null,
      title: 'Get Started!',
      text: 'Click "New Story" to create from a template, or drag an .ink file onto the canvas. Press ? anytime to see keyboard shortcuts.',
      position: 'center'
    }
  ];

  function showTutorial() {
    var currentStep = 0;

    var overlay = document.createElement('div');
    overlay.className = 'tutorial-overlay';
    overlay.innerHTML = '<div class="tutorial-backdrop"></div>' +
      '<div class="tutorial-card">' +
        '<div class="tutorial-step-indicator"></div>' +
        '<h3 class="tutorial-title"></h3>' +
        '<p class="tutorial-text"></p>' +
        '<div class="tutorial-actions">' +
          '<button class="btn btn-secondary tutorial-skip">Skip tutorial</button>' +
          '<button class="btn btn-primary tutorial-next">Next</button>' +
        '</div>' +
      '</div>';
    document.body.appendChild(overlay);

    var card = overlay.querySelector('.tutorial-card');
    var titleEl = overlay.querySelector('.tutorial-title');
    var textEl = overlay.querySelector('.tutorial-text');
    var stepEl = overlay.querySelector('.tutorial-step-indicator');
    var nextBtn = overlay.querySelector('.tutorial-next');
    var skipBtn = overlay.querySelector('.tutorial-skip');

    function renderStep() {
      var step = TUTORIAL_STEPS[currentStep];
      titleEl.textContent = step.title;
      textEl.textContent = step.text;
      stepEl.textContent = (currentStep + 1) + ' of ' + TUTORIAL_STEPS.length;
      nextBtn.textContent = currentStep === TUTORIAL_STEPS.length - 1 ? 'Get Started' : 'Next';

      // Remove previous highlight
      var prev = document.querySelector('.tutorial-highlight');
      if (prev) prev.classList.remove('tutorial-highlight');

      // Position card near target
      if (step.target) {
        var el = document.querySelector(step.target);
        if (el) {
          el.classList.add('tutorial-highlight');
          var rect = el.getBoundingClientRect();
          card.style.position = 'fixed';
          if (step.position === 'below') {
            card.style.top = (rect.bottom + 12) + 'px';
            card.style.left = (rect.left + rect.width / 2 - 160) + 'px';
          } else if (step.position === 'right') {
            card.style.top = (rect.top + 40) + 'px';
            card.style.left = (rect.right + 12) + 'px';
          } else if (step.position === 'left') {
            card.style.top = (rect.top + 40) + 'px';
            card.style.left = (rect.left - 332) + 'px';
          } else if (step.position === 'above') {
            card.style.top = (rect.top - 180) + 'px';
            card.style.left = (rect.left + rect.width / 2 - 160) + 'px';
          } else {
            card.style.top = '50%';
            card.style.left = '50%';
            card.style.transform = 'translate(-50%, -50%)';
          }
        }
      } else {
        card.style.top = '50%';
        card.style.left = '50%';
        card.style.transform = 'translate(-50%, -50%)';
      }
    }

    function closeTutorial() {
      var hl = document.querySelector('.tutorial-highlight');
      if (hl) hl.classList.remove('tutorial-highlight');
      overlay.remove();
      try { localStorage.setItem(TUTORIAL_KEY, '1'); } catch (e) { /* ignore */ }
    }

    nextBtn.addEventListener('click', function () {
      currentStep++;
      if (currentStep >= TUTORIAL_STEPS.length) {
        closeTutorial();
      } else {
        card.style.transform = '';
        renderStep();
      }
    });

    skipBtn.addEventListener('click', closeTutorial);

    renderStep();
  }

  var CONTEXTUAL_TUTORIALS = {
    graph: {
      key: 'tellstory_tutorial_graph',
      steps: [
        { target: '#cy', title: 'Your Story Map', text: 'Each box is a scene in your story. Lines show how scenes connect through choices.', position: 'center' },
        { target: '#cy', title: 'Click to Select', text: 'Click any scene to see its details in the Inspector panel on the right.', position: 'center' },
        { target: '#cy', title: 'Right-Click for Actions', text: 'Right-click a scene for quick actions: edit, duplicate, delete, or change its type.', position: 'center' },
        { target: '#cy', title: 'Connect Scenes', text: 'Hold Alt and drag from one scene to another to create a connection between them.', position: 'center' }
      ]
    },
    editor: {
      key: 'tellstory_tutorial_editor',
      steps: [
        { target: null, title: 'Scene Editor', text: 'The Visual tab lets you edit scenes without writing code. Use the fields and dropdowns to build your scene.', position: 'center' },
        { target: null, title: 'Advanced Mode', text: 'Switch to the Advanced tab to see and edit the raw Ink code with syntax highlighting.', position: 'center' },
        { target: null, title: 'Adding Choices', text: 'Use the "+ Add Choice" button to give readers options. Each choice can lead to a different scene.', position: 'center' }
      ]
    },
    validation: {
      key: 'tellstory_tutorial_validation',
      steps: [
        { target: '#validation-panel', title: 'Story Health Check', text: 'This panel shows problems in your story. Errors (red) must be fixed. Warnings (yellow) are suggestions.', position: 'above' },
        { target: '#validation-panel', title: 'Click to Navigate', text: 'Click any issue to jump directly to the scene that needs attention.', position: 'above' }
      ]
    },
    templates: {
      key: 'tellstory_tutorial_templates',
      steps: [
        { target: null, title: 'Choose a Starting Point', text: 'Templates give you a complete example story. Structure guides give you the shape to fill in yourself.', position: 'center' },
        { target: null, title: 'Difficulty Levels', text: 'Green = beginner-friendly. Yellow = some complexity. Red = advanced features like conditions and gates.', position: 'center' }
      ]
    },
    patterns: {
      key: 'tellstory_tutorial_patterns',
      steps: [
        { target: null, title: 'Pattern Library', text: 'Patterns are reusable scene building blocks. Insert them into your story and customize the text.', position: 'center' },
        { target: null, title: 'Variables Included', text: 'Some patterns need variables — they\'ll be added automatically if your story doesn\'t have them yet.', position: 'center' }
      ]
    }
  };

  function checkFirstRun() {
    try {
      if (!localStorage.getItem(TUTORIAL_KEY)) {
        setTimeout(showTutorial, 500);
      }
    } catch (e) { /* ignore */ }
  }

  function showContextTutorial(tutorialId) {
    var tut = CONTEXTUAL_TUTORIALS[tutorialId];
    if (!tut) return;

    try {
      if (localStorage.getItem(tut.key)) return;
    } catch (e) { return; }

    var currentStep = 0;
    var steps = tut.steps;

    var overlay = document.createElement('div');
    overlay.className = 'tutorial-overlay tutorial-contextual';
    overlay.innerHTML = '<div class="tutorial-backdrop"></div>' +
      '<div class="tutorial-card">' +
        '<div class="tutorial-step-indicator"></div>' +
        '<h3 class="tutorial-title"></h3>' +
        '<p class="tutorial-text"></p>' +
        '<div class="tutorial-actions">' +
          '<label class="tutorial-dismiss-label"><input type="checkbox" class="tutorial-dismiss-check"> Don\'t show again</label>' +
          '<div style="display:flex;gap:6px">' +
            '<button class="btn btn-secondary tutorial-skip">Dismiss</button>' +
            '<button class="btn btn-primary tutorial-next">Next</button>' +
          '</div>' +
        '</div>' +
      '</div>';
    document.body.appendChild(overlay);

    var card = overlay.querySelector('.tutorial-card');
    var titleEl = overlay.querySelector('.tutorial-title');
    var textEl = overlay.querySelector('.tutorial-text');
    var stepEl = overlay.querySelector('.tutorial-step-indicator');
    var nextBtn = overlay.querySelector('.tutorial-next');
    var skipBtn = overlay.querySelector('.tutorial-skip');
    var dismissCheck = overlay.querySelector('.tutorial-dismiss-check');

    function renderStep() {
      var step = steps[currentStep];
      titleEl.textContent = step.title;
      textEl.textContent = step.text;
      stepEl.textContent = (currentStep + 1) + ' of ' + steps.length;
      nextBtn.textContent = currentStep === steps.length - 1 ? 'Got it' : 'Next';

      var prev = document.querySelector('.tutorial-highlight');
      if (prev) prev.classList.remove('tutorial-highlight');

      if (step.target) {
        var el = document.querySelector(step.target);
        if (el) {
          el.classList.add('tutorial-highlight');
          var rect = el.getBoundingClientRect();
          card.style.position = 'fixed';
          card.style.transform = '';
          if (step.position === 'above') {
            card.style.top = Math.max(10, rect.top - 180) + 'px';
            card.style.left = Math.max(10, rect.left + rect.width / 2 - 160) + 'px';
          } else if (step.position === 'below') {
            card.style.top = (rect.bottom + 12) + 'px';
            card.style.left = (rect.left + rect.width / 2 - 160) + 'px';
          } else {
            card.style.top = '50%';
            card.style.left = '50%';
            card.style.transform = 'translate(-50%, -50%)';
          }
        } else {
          card.style.top = '50%';
          card.style.left = '50%';
          card.style.transform = 'translate(-50%, -50%)';
        }
      } else {
        card.style.top = '50%';
        card.style.left = '50%';
        card.style.transform = 'translate(-50%, -50%)';
      }
    }

    function closeTutorial() {
      var hl = document.querySelector('.tutorial-highlight');
      if (hl) hl.classList.remove('tutorial-highlight');
      overlay.remove();
      if (dismissCheck.checked) {
        try { localStorage.setItem(tut.key, '1'); } catch (e) { /* ignore */ }
      }
    }

    nextBtn.addEventListener('click', function () {
      currentStep++;
      if (currentStep >= steps.length) {
        // Always mark as seen when completing all steps
        try { localStorage.setItem(tut.key, '1'); } catch (e) { /* ignore */ }
        closeTutorial();
      } else {
        card.style.transform = '';
        renderStep();
      }
    });

    skipBtn.addEventListener('click', closeTutorial);

    renderStep();
  }

  // --- Keyboard shortcuts modal ---
  function toggleShortcutsModal() {
    var modal = document.getElementById('shortcuts-modal');
    if (!modal) return;
    modal.hidden = !modal.hidden;
  }

  function initShortcutsModal() {
    var closeBtn = document.getElementById('shortcuts-close');
    var modal = document.getElementById('shortcuts-modal');
    if (closeBtn && modal) {
      closeBtn.addEventListener('click', function () { modal.hidden = true; });
      modal.querySelector('.node-editor-backdrop').addEventListener('click', function () { modal.hidden = true; });
    }
  }

  function initGlossaryTooltips() {
    document.querySelectorAll('[data-glossary]').forEach(function (el) {
      var term = el.getAttribute('data-glossary');
      var definition = GLOSSARY[term];
      if (!definition) return;
      el.classList.add('has-glossary');
      el.setAttribute('title', definition);
    });
  }

  // --- State (aliased from TSCore for backward compatibility) ---
  var state = window.TSCore ? window.TSCore.state : {
    parsedData: null, validationResults: null, rawSource: '', fileName: '',
    selectedKnot: null, knotListFilter: '', tagFilter: '',
    activeTypes: new Set(['plot', 'morning', 'evening', 'hub', 'ending', 'utility',
      'character', 'decision', 'investigation', 'transition', 'trigger', 'merge', 'gate']),
    characters: [], heatmapActive: false, heatmapCharacter: null, editingCharacterIdx: -1
  };

  // --- Auto-save & Recent Files ---
  var AUTO_SAVE_KEY = 'tellstory_autosave';
  var RECENT_FILES_KEY = 'tellstory_recent_files';
  var MAX_RECENT_FILES = 8;
  var isDirty = false;

  function autoSave() {
    if (!state.rawSource) return;
    try {
      localStorage.setItem(AUTO_SAVE_KEY, JSON.stringify({
        fileName: state.fileName,
        rawSource: state.rawSource,
        savedAt: Date.now()
      }));
    } catch (e) {
      // localStorage full or unavailable — silently ignore
    }
  }

  function clearAutoSave() {
    try { localStorage.removeItem(AUTO_SAVE_KEY); } catch (e) { /* ignore */ }
  }

  function getAutoSave() {
    try {
      var data = localStorage.getItem(AUTO_SAVE_KEY);
      return data ? JSON.parse(data) : null;
    } catch (e) { return null; }
  }

  function addRecentFile(fileName, source) {
    try {
      var recent = getRecentFiles();
      // Remove duplicate
      recent = recent.filter(function (r) { return r.fileName !== fileName; });
      recent.unshift({ fileName: fileName, savedAt: Date.now(), sourceLength: source.length });
      if (recent.length > MAX_RECENT_FILES) recent = recent.slice(0, MAX_RECENT_FILES);
      localStorage.setItem(RECENT_FILES_KEY, JSON.stringify(recent));
    } catch (e) { /* ignore */ }
  }

  function getRecentFiles() {
    try {
      var data = localStorage.getItem(RECENT_FILES_KEY);
      return data ? JSON.parse(data) : [];
    } catch (e) { return []; }
  }

  // --- Unsaved changes warning ---
  window.addEventListener('beforeunload', function (e) {
    if (isDirty && state.rawSource) {
      e.preventDefault();
      e.returnValue = '';
    }
  });

  // --- Theme system ---
  var THEME_KEY = 'tellstory_theme';
  var AVAILABLE_THEMES = ['dark', 'light', 'midnight', 'solarized', 'high-contrast'];
  var currentTheme = 'dark';

  function setTheme(name) {
    if (AVAILABLE_THEMES.indexOf(name) === -1) name = 'dark';
    currentTheme = name;
    // Remove legacy class-based theme
    document.documentElement.classList.remove('light-theme');
    if (name === 'dark') {
      document.documentElement.removeAttribute('data-theme');
    } else {
      document.documentElement.setAttribute('data-theme', name);
    }
    try { localStorage.setItem(THEME_KEY, name); } catch (e) { /* ignore */ }
    // Update picker UI
    var picker = document.getElementById('theme-picker');
    if (picker) {
      var items = picker.querySelectorAll('.theme-picker-item');
      for (var i = 0; i < items.length; i++) {
        items[i].classList.toggle('active', items[i].getAttribute('data-theme') === name);
      }
    }
    // Notify graph to update theme-dependent colors
    if (window.storyGraph && window.storyGraph.applyTheme) {
      window.storyGraph.applyTheme();
    }
  }

  // Backwards-compatible init: migrate 'light' from old toggle
  try {
    var savedTheme = localStorage.getItem(THEME_KEY);
    if (savedTheme && AVAILABLE_THEMES.indexOf(savedTheme) !== -1) {
      setTheme(savedTheme);
    }
  } catch (e) { /* ignore */ }

  // Legacy alias
  function toggleTheme() {
    setTheme(currentTheme === 'dark' ? 'light' : 'dark');
  }

  // --- Font size ---
  var FONT_SIZE_KEY = 'tellstory_font_size';
  var fontSize = 13;
  try {
    var savedSize = localStorage.getItem(FONT_SIZE_KEY);
    if (savedSize) fontSize = parseInt(savedSize, 10) || 13;
  } catch (e) { /* ignore */ }

  function applyFontSize() {
    document.documentElement.style.setProperty('--editor-font-size', fontSize + 'px');
    try { localStorage.setItem(FONT_SIZE_KEY, fontSize); } catch (e) { /* ignore */ }
  }

  // --- Undo Stack ---
  var undoStack = [];
  var redoStack = [];
  var MAX_UNDO = 50;

  function pushUndo(description) {
    undoStack.push({
      description: description,
      source: state.rawSource,
      timestamp: Date.now()
    });
    if (undoStack.length > MAX_UNDO) undoStack.shift();
    redoStack = []; // Clear redo on new action
    updateUndoRedoButtons();
  }

  function undo() {
    if (undoStack.length === 0) return;
    var prev = undoStack.pop();
    redoStack.push({
      description: prev.description,
      source: state.rawSource,
      timestamp: Date.now()
    });
    loadSource(prev.source);
    isDirty = true;
    autoSave();
    showToast('Undo: ' + prev.description);
    updateUndoRedoButtons();
  }

  function redo() {
    if (redoStack.length === 0) return;
    var next = redoStack.pop();
    undoStack.push({
      description: next.description,
      source: state.rawSource,
      timestamp: Date.now()
    });
    loadSource(next.source);
    isDirty = true;
    autoSave();
    showToast('Redo: ' + next.description);
    updateUndoRedoButtons();
  }

  function updateUndoRedoButtons() {
    var btnUndo = document.getElementById('btn-undo');
    var btnRedo = document.getElementById('btn-redo');
    if (btnUndo) btnUndo.disabled = undoStack.length === 0;
    if (btnRedo) btnRedo.disabled = redoStack.length === 0;
  }

  function loadSource(source) {
    processSource(source);
  }

  function showToast(message) {
    var toast = document.getElementById('undo-toast');
    var msg = document.getElementById('undo-toast-message');
    if (!toast || !msg) return;
    msg.textContent = message;
    toast.hidden = false;
    clearTimeout(toast._timeout);
    toast._timeout = setTimeout(function () { toast.hidden = true; }, 3500);
  }

  // --- DOM refs (populated on init) ---
  var dom = window.TSCore ? window.TSCore.dom : {};

  // ============================================================
  // Initialization
  // ============================================================

  var cachedInkJs = '';

  function init() {
    // Pre-fetch ink-full.js for sandboxed preview iframe (no allow-same-origin)
    fetch('ink-full.js').then(function (r) { return r.text(); }).then(function (t) { cachedInkJs = t; });
    cacheDom();
    bindEvents();
    bindEditingEvents();
    initGlossaryTooltips();
    initShortcutsModal();
    initAddVariable();
    initSearchReplace();
    initReadingView();
    initVersionHistory();
    bindPatternLibrary();
    bindSuggestions();
    initStencilTray();
    initInspectorCollapse();
    if (window.aiPanel && window.aiPanel.init) window.aiPanel.init();
    checkFirstRun();
  }

  function initInspectorCollapse() {
    var key = 'tellstory-inspector-collapse';
    var saved = {};
    try { saved = JSON.parse(localStorage.getItem(key) || '{}'); } catch (e) {}
    var ids = ['inspector-metadata-details', 'inspector-content-details', 'inspector-structure-details', 'inspector-connections-details'];
    ids.forEach(function (id) {
      var el = document.getElementById(id);
      if (!el) return;
      if (saved[id] !== undefined) el.open = saved[id];
      el.addEventListener('toggle', function () {
        var state = {};
        try { state = JSON.parse(localStorage.getItem(key) || '{}'); } catch (e) {}
        state[id] = el.open;
        localStorage.setItem(key, JSON.stringify(state));
      });
    });
  }

  function cacheDom() {
    dom.fileInput = document.getElementById('file-input');
    dom.btnLoad = document.getElementById('btn-load');
    dom.btnLoadGame = document.getElementById('btn-load-game');
    dom.btnNew = document.getElementById('btn-new');
    dom.btnExport = document.getElementById('btn-export');
    dom.btnValidate = document.getElementById('btn-validate');
    dom.btnAutoLayout = document.getElementById('btn-auto-layout');
    dom.btnZoomIn = document.getElementById('btn-zoom-in');
    dom.btnZoomOut = document.getElementById('btn-zoom-out');
    dom.btnZoomFit = document.getElementById('btn-zoom-fit');
    dom.btnFilter = document.getElementById('btn-filter');
    dom.filterDropdown = document.getElementById('filter-dropdown');
    dom.filterMenu = document.getElementById('filter-menu');
    dom.knotSearch = document.getElementById('knot-search');
    dom.knotList = document.getElementById('knot-list');
    dom.knotCount = document.getElementById('knot-count');
    dom.knotTypeFilters = document.getElementById('knot-type-filters');
    dom.graphEmpty = document.getElementById('graph-empty');
    dom.graphLoading = document.getElementById('graph-loading');
    dom.btnEmptyLoad = document.getElementById('btn-empty-load');
    dom.btnEmptyNew = document.getElementById('btn-empty-new');
    dom.btnEmptyGame = document.getElementById('btn-empty-game');

    // Inspector
    dom.inspectorEmpty = document.getElementById('inspector-empty');
    dom.inspectorKnot = document.getElementById('inspector-knot');
    dom.inspectorEdge = document.getElementById('inspector-edge');
    dom.inspectorName = document.getElementById('inspector-name');
    dom.inspectorType = document.getElementById('inspector-type');
    dom.inspectorTypeOverride = document.getElementById('inspector-type-override');
    dom.inspectorLine = document.getElementById('inspector-line');
    dom.inspectorTags = document.getElementById('inspector-tags');
    dom.inspectorTagsSection = document.getElementById('inspector-tags-section');
    dom.inspectorContent = document.getElementById('inspector-content');
    dom.inspectorExpand = document.getElementById('inspector-expand');
    dom.inspectorChoices = document.getElementById('inspector-choices');
    dom.inspectorChoiceCount = document.getElementById('inspector-choice-count');
    dom.inspectorChoicesSection = document.getElementById('inspector-choices-section');
    dom.inspectorVarsSet = document.getElementById('inspector-vars-set');
    dom.inspectorVarsSetSection = document.getElementById('inspector-vars-set-section');
    dom.inspectorVarsRead = document.getElementById('inspector-vars-read');
    dom.inspectorVarsReadSection = document.getElementById('inspector-vars-read-section');
    dom.inspectorIncoming = document.getElementById('inspector-incoming');
    dom.inspectorIncomingCount = document.getElementById('inspector-incoming-count');
    dom.inspectorIncomingSection = document.getElementById('inspector-incoming-section');
    dom.inspectorIssues = document.getElementById('inspector-issues');
    dom.inspectorIssuesSection = document.getElementById('inspector-issues-section');

    // Edge inspector
    dom.edgeSource = document.getElementById('edge-source');
    dom.edgeTarget = document.getElementById('edge-target');
    dom.edgeText = document.getElementById('edge-text');
    dom.edgeTextSection = document.getElementById('edge-text-section');
    dom.edgeCondition = document.getElementById('edge-condition');
    dom.edgeConditionSection = document.getElementById('edge-condition-section');

    // Tabs
    dom.panelTabs = document.querySelectorAll('.panel-tab');
    dom.tabInspector = document.getElementById('tab-inspector');
    dom.tabCharacters = document.getElementById('tab-characters');
    dom.charactersList = document.getElementById('characters-list');
    dom.charactersEmpty = document.getElementById('characters-empty');

    // Validation
    dom.validationPanel = document.getElementById('validation-panel');
    dom.validationToggle = document.getElementById('validation-toggle');
    dom.validationSummary = document.getElementById('validation-summary');
    dom.validationErrors = document.getElementById('validation-errors');
    dom.validationWarnings = document.getElementById('validation-warnings');
    dom.errorCount = document.getElementById('error-count');
    dom.warningCount = document.getElementById('warning-count');
    dom.validationTabs = document.querySelectorAll('.validation-tab');
  }

  function bindEvents() {
    // File loading
    dom.fileInput.addEventListener('change', function (e) {
      if (e.target.files.length > 0) loadFile(e.target.files[0]);
    });

    dom.btnLoadGame.addEventListener('click', loadFromProject);
    dom.btnNew.addEventListener('click', newStory);
    dom.btnExport.addEventListener('click', exportInk);
    dom.btnValidate.addEventListener('click', validate);

    // Empty state buttons
    dom.btnEmptyLoad.addEventListener('click', function () { dom.fileInput.click(); });
    dom.btnEmptyNew.addEventListener('click', newStory);
    dom.btnEmptyGame.addEventListener('click', loadFromProject);

    // Reset tips button
    var btnResetTips = document.getElementById('btn-reset-tips');
    if (btnResetTips) {
      btnResetTips.addEventListener('click', function () {
        Object.keys(CONTEXTUAL_TUTORIALS).forEach(function (key) {
          try { localStorage.removeItem(CONTEXTUAL_TUTORIALS[key].key); } catch (e) { /* ignore */ }
        });
        try { localStorage.removeItem(TUTORIAL_KEY); } catch (e) { /* ignore */ }
        showToast('All tips reset — they\'ll appear again as you use each feature');
      });
    }

    // Layout selector
    var layoutSelect = document.getElementById('layout-select');
    if (layoutSelect) {
      layoutSelect.addEventListener('change', function () {
        if (window.storyGraph) window.storyGraph.setLayout(layoutSelect.value);
      });
    }

    // Zoom & layout
    dom.btnAutoLayout.addEventListener('click', function () {
      if (window.storyGraph) window.storyGraph.updateLayout();
    });

    dom.btnZoomIn.addEventListener('click', function () {
      var graphCy = window.storyGraph && window.storyGraph.getCy();
      if (graphCy) graphCy.zoom(graphCy.zoom() * 1.3);
    });

    dom.btnZoomOut.addEventListener('click', function () {
      var graphCy = window.storyGraph && window.storyGraph.getCy();
      if (graphCy) graphCy.zoom(graphCy.zoom() / 1.3);
    });

    dom.btnZoomFit.addEventListener('click', function () {
      var graphCy = window.storyGraph && window.storyGraph.getCy();
      if (graphCy) graphCy.fit(undefined, 40);
    });

    // Filter dropdown
    dom.btnFilter.addEventListener('click', function (e) {
      e.stopPropagation();
      dom.filterDropdown.classList.toggle('open');
    });

    document.addEventListener('click', function () {
      dom.filterDropdown.classList.remove('open');
    });

    dom.filterMenu.addEventListener('click', function (e) {
      e.stopPropagation();
    });

    // Filter checkboxes (toolbar)
    var filterCheckboxes = dom.filterMenu.querySelectorAll('input[data-type]');
    filterCheckboxes.forEach(function (cb) {
      cb.addEventListener('change', function () {
        updateTypeFilter();
      });
    });

    // Filter Select All / None
    var filterSelectAll = document.getElementById('filter-select-all');
    var filterSelectNone = document.getElementById('filter-select-none');
    if (filterSelectAll) {
      filterSelectAll.addEventListener('click', function (e) {
        e.stopPropagation();
        filterCheckboxes.forEach(function (cb) { cb.checked = true; });
        updateTypeFilter();
      });
    }
    if (filterSelectNone) {
      filterSelectNone.addEventListener('click', function (e) {
        e.stopPropagation();
        filterCheckboxes.forEach(function (cb) { cb.checked = false; });
        updateTypeFilter();
      });
    }

    // Knot list search
    dom.knotSearch.addEventListener('input', function () {
      state.knotListFilter = dom.knotSearch.value.toLowerCase();
      renderKnotList();
    });

    var tagFilter = document.getElementById('knot-tag-filter');
    if (tagFilter) {
      tagFilter.addEventListener('change', function () {
        state.tagFilter = tagFilter.value;
        renderKnotList();
      });
    }

    // (Sidebar type chips removed — filtering handled by toolbar dropdown)

    // Panel tabs
    dom.panelTabs.forEach(function (tab) {
      tab.addEventListener('click', function () {
        var tabName = tab.getAttribute('data-tab');
        dom.panelTabs.forEach(function (t) { t.classList.remove('active'); });
        tab.classList.add('active');
        dom.tabInspector.hidden = (tabName !== 'inspector');
        dom.tabCharacters.hidden = (tabName !== 'characters');
        var tabVariables = document.getElementById('tab-variables');
        if (tabVariables) tabVariables.hidden = (tabName !== 'variables');
        var tabSystems = document.getElementById('tab-systems');
        if (tabSystems) tabSystems.hidden = (tabName !== 'systems');
        if (tabName === 'variables') renderVariablesPanel();
      });
    });

    // AI panel toggle
    var aiToggleBtn = document.getElementById('btn-ai-toggle');
    var aiPanel = document.getElementById('ai-panel');
    if (aiToggleBtn && aiPanel) {
      // Restore saved state
      if (localStorage.getItem('tellstory_ai_panel_open') === '1') {
        aiPanel.hidden = false;
        aiToggleBtn.classList.add('active');
      }
      aiToggleBtn.addEventListener('click', function () {
        aiPanel.hidden = !aiPanel.hidden;
        aiToggleBtn.classList.toggle('active', !aiPanel.hidden);
        localStorage.setItem('tellstory_ai_panel_open', aiPanel.hidden ? '0' : '1');
        if (!aiPanel.hidden && window.aiPanel && window.aiPanel.renderActions) {
          window.aiPanel.renderActions();
        }
      });
    }

    // Validation toggle
    dom.validationToggle.addEventListener('click', function () {
      dom.validationPanel.classList.toggle('collapsed');
      document.body.classList.toggle('validation-open', !dom.validationPanel.classList.contains('collapsed'));
    });

    // Validation tabs
    dom.validationTabs.forEach(function (tab) {
      tab.addEventListener('click', function () {
        var vtab = tab.getAttribute('data-vtab');
        dom.validationTabs.forEach(function (t) { t.classList.remove('active'); });
        tab.classList.add('active');
        dom.validationErrors.hidden = (vtab !== 'errors');
        dom.validationWarnings.hidden = (vtab !== 'warnings');
      });
    });

    // Inspector expand
    dom.inspectorExpand.addEventListener('click', function () {
      dom.inspectorContent.classList.toggle('expanded');
      dom.inspectorExpand.textContent = dom.inspectorContent.classList.contains('expanded') ? 'Show less' : 'Show more';
    });

    // Preview button
    var btnPreview = document.getElementById('btn-preview');
    if (btnPreview) {
      btnPreview.addEventListener('click', openPreview);
    }
    var previewClose = document.getElementById('preview-close');
    if (previewClose) {
      previewClose.addEventListener('click', closePreview);
    }
    var previewRestart = document.getElementById('preview-restart');
    if (previewRestart) {
      previewRestart.addEventListener('click', function () {
        openPreview(); // reload the iframe
      });
    }
    // Preview text search
    var previewSearchBtn = document.getElementById('preview-search-btn');
    var previewSearchInput = document.getElementById('preview-search');
    if (previewSearchBtn && previewSearchInput) {
      previewSearchBtn.addEventListener('click', function () {
        var query = previewSearchInput.value.trim();
        if (!query) return;
        var frame = document.getElementById('preview-frame');
        if (frame && frame.contentWindow) {
          try {
            frame.contentWindow.find(query);
          } catch (e) {
            showToast('Cannot search in preview frame');
          }
        }
      });
      previewSearchInput.addEventListener('keydown', function (e) {
        if (e.key === 'Enter') {
          e.preventDefault();
          previewSearchBtn.click();
        }
      });
    }

    document.addEventListener('keydown', function (e) {
      if (e.key === 'Escape') {
        var modal = document.getElementById('preview-modal');
        if (modal && !modal.hidden) {
          closePreview();
          e.preventDefault();
        }
      }
    });
  }

  // ============================================================
  // File Loading
  // ============================================================

  function loadFile(file) {
    state.fileName = file.name;
    var reader = new FileReader();
    reader.onload = function (e) {
      processSource(e.target.result);
    };
    reader.readAsText(file);
  }

  // Project config — set via TellStory.configure() for game integration
  var projectConfig = {
    storyPath: null,        // e.g. '../story.ink'
    charactersPath: null,   // e.g. '../characters.js'
    systemPaths: {}         // e.g. { messages: '../messages.js', events: '../events.js' }
  };

  function loadFromProject() {
    if (!projectConfig.storyPath) {
      alert('No project configured. Use "Load .ink" to open a file, or call TellStory.configure() to set up a project.');
      return;
    }
    dom.graphLoading && (dom.graphLoading.hidden = false);
    fetch(projectConfig.storyPath)
      .then(function (resp) {
        if (!resp.ok) throw new Error('Could not load: ' + resp.status);
        return resp.text();
      })
      .then(function (text) {
        state.fileName = projectConfig.storyPath.split('/').pop();
        processSource(text, !!projectConfig.charactersPath);
        if (window.systemsEditor && window.systemsEditor.loadFromProject) {
          window.systemsEditor.loadFromProject(projectConfig.systemPaths);
        }
      })
      .catch(function (err) {
        dom.graphLoading && (dom.graphLoading.hidden = true);
        alert('Failed to load from project: ' + err.message + '\n\nRequires serving via HTTP (not file:// protocol).');
      });
  }

  function newStory() {
    showTemplateSelector();
  }

  function showTemplateSelector() {
    var modal = document.getElementById('template-modal');
    if (!modal) {
      // Fallback if modal HTML not loaded
      state.fileName = 'new_story.ink';
      processSource(NEW_STORY_TEMPLATE);
      return;
    }

    var list = document.getElementById('template-list');
    list.innerHTML = '';

    var difficultyColors = { beginner: '#50C878', intermediate: '#F5A623', advanced: '#E74C3C' };
    var difficultyLabels = { beginner: 'Beginner', intermediate: 'Intermediate', advanced: 'Advanced' };

    Object.keys(STORY_TEMPLATES).forEach(function (key) {
      var tmpl = STORY_TEMPLATES[key];
      var card = document.createElement('button');
      card.className = 'template-card';

      var statsHtml = '';
      if (tmpl.stats) {
        statsHtml = '<div class="template-card-stats">' +
          '<span title="Scenes">' + tmpl.stats.scenes + ' scenes</span>' +
          '<span title="Choices">' + tmpl.stats.choices + ' choices</span>' +
          '<span title="Endings">' + tmpl.stats.endings + ' ending' + (tmpl.stats.endings !== 1 ? 's' : '') + '</span>' +
          '</div>';
      }

      var featuresHtml = '';
      if (tmpl.features && tmpl.features.length > 0) {
        featuresHtml = '<div class="template-card-features">' +
          tmpl.features.map(function(f) {
            return '<span class="template-feature-badge">' + escapeHtml(f) + '</span>';
          }).join('') +
          '</div>';
      }

      var difficultyHtml = '';
      if (tmpl.difficulty) {
        var dColor = difficultyColors[tmpl.difficulty] || 'var(--text-secondary)';
        difficultyHtml = '<span class="template-card-difficulty" style="color:' + dColor + '">' +
          difficultyLabels[tmpl.difficulty] + '</span>';
      }

      card.innerHTML = '<div class="template-card-header">' +
        '<h4 class="template-card-name">' + escapeHtml(tmpl.name) + '</h4>' +
        difficultyHtml +
        '</div>' +
        '<p class="template-card-desc">' + escapeHtml(tmpl.description) + '</p>' +
        statsHtml +
        featuresHtml;

      card.addEventListener('click', function () {
        modal.hidden = true;
        state.fileName = key + '_story.ink';
        processSource(tmpl.source);
        showToast('Created new story from "' + tmpl.name + '" template');
      });
      list.appendChild(card);
    });

    // Add structure guide section
    var structureHeader = document.createElement('h4');
    structureHeader.style.cssText = 'margin:20px 0 8px;font-size:13px;color:var(--text-secondary)';
    structureHeader.textContent = 'Or start with a story structure:';
    list.appendChild(structureHeader);

    var structureDesc = document.createElement('p');
    structureDesc.style.cssText = 'font-size:11px;color:var(--text-secondary);margin-bottom:12px;opacity:0.7';
    structureDesc.textContent = 'These scaffolds give you the shape of a story with placeholder text you fill in.';
    list.appendChild(structureDesc);

    Object.keys(STORY_STRUCTURES).forEach(function (key) {
      var struct = STORY_STRUCTURES[key];
      var card = document.createElement('button');
      card.className = 'template-card template-card--structure';
      card.innerHTML = '<div class="template-card-header">' +
        '<h4 class="template-card-name">' +
        '<span style="margin-right:6px">' + struct.icon + '</span>' +
        escapeHtml(struct.name) + '</h4>' +
        '<span class="template-card-difficulty" style="color:' + (difficultyColors[struct.difficulty] || 'inherit') + '">' +
        (struct.difficulty || '') + '</span>' +
        '</div>' +
        '<p class="template-card-desc">' + escapeHtml(struct.description) + '</p>';
      card.addEventListener('click', function () {
        modal.hidden = true;
        state.fileName = key + '_structure.ink';
        processSource(struct.source);
        showToast('Created story structure: "' + struct.name + '"');
      });
      list.appendChild(card);
    });

    modal.hidden = false;
    setTimeout(function () { showContextTutorial('templates'); }, 500);

    var closeBtn = document.getElementById('template-close');
    var backdrop = modal.querySelector('.node-editor-backdrop');
    function close() { modal.hidden = true; }
    closeBtn.addEventListener('click', close);
    backdrop.addEventListener('click', close);
  }

  function processSource(source, isGameStory) {
    state.rawSource = source;
    state.characters = []; // Reset characters for fresh detection

    // Track original source for export diffing
    if (window.storyExport) {
      window.storyExport.setOriginalSource(source);
      window.storyExport.clearModified();
    }

    // Parse
    if (typeof window.parseInk === 'function') {
      state.parsedData = window.parseInk(source);
    } else {
      console.warn('parseInk not available, using fallback minimal parser');
      state.parsedData = fallbackParse(source);
    }

    // Validate
    if (typeof window.validateStory === 'function') {
      state.validationResults = window.validateStory(state.parsedData);
    } else {
      state.validationResults = { errors: [], warnings: [] };
    }

    // Render graph
    if (window.storyGraph) {
      window.storyGraph.render(state.parsedData, state.validationResults);
    }

    // Update UI
    renderKnotList();
    populateTagFilter();
    renderCharacters();
    renderValidation();

    // Hide empty state
    if (dom.graphEmpty) dom.graphEmpty.style.display = 'none';

    setTimeout(function () { showContextTutorial('graph'); }, 1000);

    // Auto-show validation panel when errors exist (on initial load only)
    var errors = (state.validationResults && state.validationResults.errors) || [];
    if (errors.length > 0 && dom.validationPanel) {
      dom.validationPanel.classList.remove('collapsed');
      document.body.classList.add('validation-open');
      setTimeout(function () { showContextTutorial('validation'); }, 800);
    }

    // Auto-select start knot
    if (state.parsedData.knots && state.parsedData.knots.start) {
      selectKnot('start');
    }

    // Track recent file and mark dirty
    if (state.fileName) addRecentFile(state.fileName, state.rawSource);
    isDirty = false; // Fresh load is not dirty
    autoSave();

    // Only load game character portraits when loading the game's own story
    if (isGameStory && projectConfig.charactersPath && typeof loadPortraitsFromProject === 'function') {
      loadPortraitsFromProject();
    }

    // Notify modules
    if (window.TSCore) window.TSCore.emit('story:loaded');
    if (window.aiPanel && window.aiPanel.onStoryLoaded) window.aiPanel.onStoryLoaded();
  }

  // --- Fallback minimal parser (if parser.js not loaded) ---
  function fallbackParse(source) {
    var knots = {};
    var lines = source.split('\n');
    var currentKnot = null;
    var lineNum = 0;

    lines.forEach(function (line, idx) {
      lineNum = idx + 1;
      var knotMatch = line.match(/^===\s*(\w+)\s*===/);
      if (knotMatch) {
        currentKnot = knotMatch[1];
        knots[currentKnot] = {
          name: currentKnot,
          type: 'utility',
          content: '',
          choices: [],
          diverts: [],
          tags: [],
          variables_set: [],
          variables_read: [],
          lineNumber: lineNum
        };
        return;
      }

      if (currentKnot && knots[currentKnot]) {
        knots[currentKnot].content += line + '\n';

        // Parse choices
        var choiceMatch = line.match(/^\s*[\*\+]\s*\[(.+?)\]\s*->\s*(\w+)/);
        if (choiceMatch) {
          knots[currentKnot].choices.push({
            text: choiceMatch[1],
            target: choiceMatch[2],
            condition: ''
          });
        }

        // Parse diverts
        var divertMatch = line.match(/->\s*(\w+)/);
        if (divertMatch && !choiceMatch) {
          var target = divertMatch[1];
          if (target !== 'END' && target !== 'DONE') {
            knots[currentKnot].diverts.push(target);
          }
        }

        // Parse tags
        var tagMatch = line.match(/^#\s*(.+)/);
        if (tagMatch) {
          knots[currentKnot].tags.push(tagMatch[1].trim());
        }
      }
    });

    // Detect types from names/tags
    Object.keys(knots).forEach(function (name) {
      var knot = knots[name];
      if (knot.tags.some(function (t) { return t.match(/ENDING/i); })) {
        knot.type = 'ending';
      } else if (name.match(/morning/i)) {
        knot.type = 'morning';
      } else if (name.match(/evening/i)) {
        knot.type = 'evening';
      } else if (name.match(/hub/i)) {
        knot.type = 'hub';
      } else {
        knot.type = 'plot';
      }
    });

    return {
      knots: knots,
      variables: {},
      metadata: {}
    };
  }

  // ============================================================
  // Recent Files (rendered in empty state)
  // ============================================================

  function renderRecentFiles() {
    var container = document.getElementById('recent-files-list');
    if (!container) return;
    var recent = getRecentFiles();
    var saved = getAutoSave();
    if (recent.length === 0) {
      container.hidden = true;
      return;
    }
    container.hidden = false;
    container.innerHTML = '<h4 class="recent-files-title">Recent Files</h4>' +
      recent.map(function (r) {
        var canRestore = saved && saved.fileName === r.fileName;
        if (canRestore) {
          return '<button class="btn btn-link recent-file-item" data-filename="' + escapeHtml(r.fileName) + '">' +
            escapeHtml(r.fileName) +
            '</button>';
        }
        return '<span class="recent-file-item recent-file-inactive">' + escapeHtml(r.fileName) + '</span>';
      }).join('');

    container.querySelectorAll('button.recent-file-item').forEach(function (btn) {
      btn.addEventListener('click', function () {
        var s = getAutoSave();
        if (s && s.fileName === btn.getAttribute('data-filename')) {
          state.fileName = s.fileName;
          processSource(s.rawSource);
          showToast('Loaded "' + s.fileName + '" from auto-save');
        }
      });
    });
  }

  // ============================================================
  // Variables Panel
  // ============================================================

  function renderVariablesPanel() {
    var list = document.getElementById('variables-list');
    var empty = document.getElementById('variables-empty');
    if (!list) return;

    var vars = (state.parsedData && state.parsedData.variables) || {};
    var names = Object.keys(vars).sort();

    if (names.length === 0) {
      if (empty) empty.style.display = '';
      list.innerHTML = '';
      return;
    }
    if (empty) empty.style.display = 'none';

    var html = '<table class="variables-table">' +
      '<thead><tr><th>Name</th><th>Type</th><th>Initial</th><th>Used in</th></tr></thead><tbody>';

    names.forEach(function (name) {
      var v = vars[name];
      // Find which knots use this variable
      var usedIn = [];
      var knots = state.parsedData.knots || {};
      Object.keys(knots).forEach(function (kn) {
        var k = knots[kn];
        if ((k.variablesSet || []).indexOf(name) !== -1 || (k.variablesRead || []).indexOf(name) !== -1) {
          usedIn.push(kn);
        }
      });

      html += '<tr>';
      html += '<td class="var-name-cell">' + escapeHtml(name) + '</td>';
      html += '<td><span class="var-type-badge var-type-' + (v.type || 'string') + '">' + escapeHtml(v.type || '?') + '</span></td>';
      html += '<td>' + escapeHtml(v.initial || '') + '</td>';
      html += '<td class="var-used-in">' + (usedIn.length > 0 ? usedIn.length + ' knot' + (usedIn.length !== 1 ? 's' : '') : '<em>unused</em>') + '</td>';
      html += '</tr>';
    });

    html += '</tbody></table>';
    list.innerHTML = html;
  }

  function initAddVariable() {
    var btn = document.getElementById('btn-add-variable');
    if (!btn) return;
    btn.addEventListener('click', function () {
      if (!state.parsedData) {
        showToast('Load a story first');
        return;
      }
      var name = prompt('Variable name (letters, numbers, underscores):');
      if (!name || !name.match(/^\w+$/)) {
        if (name !== null) showToast('Invalid variable name');
        return;
      }
      if (state.parsedData.variables && state.parsedData.variables[name]) {
        showToast('Variable "' + name + '" already exists');
        return;
      }
      var type = prompt('Type: bool, number, or string', 'bool');
      if (!type) return;
      var initial = type === 'bool' ? 'false' : type === 'number' ? '0' : '""';

      pushUndo('add variable "' + name + '"');
      // Prepend VAR declaration to source
      state.rawSource = 'VAR ' + name + ' = ' + initial + '\n' + state.rawSource;
      reprocessAfterEdit();
      renderVariablesPanel();
      showToast('Added variable "' + name + '"');
    });
  }

  // ============================================================
  // Search & Replace
  // ============================================================

  function showStoryStats() {
    var modal = document.getElementById('stats-modal');
    var body = document.getElementById('stats-body');
    if (!modal || !body) return;

    var stats = window.storyGraph && window.storyGraph.getStoryStats ? window.storyGraph.getStoryStats() : null;
    if (!stats) {
      body.innerHTML = '<p style="color:var(--text-muted)">Load a story first.</p>';
      modal.hidden = false;
      return;
    }

    body.innerHTML = '<table class="stats-table">' +
      '<tr><td>Total Scenes</td><td><strong>' + stats.totalKnots + '</strong></td></tr>' +
      '<tr><td>Total Choices</td><td><strong>' + stats.totalChoices + '</strong></td></tr>' +
      '<tr><td>Total Words</td><td><strong>' + stats.totalWords.toLocaleString() + '</strong></td></tr>' +
      '<tr><td>Estimated Reading Time</td><td><strong>' + Math.max(1, Math.round(stats.totalWords / 200)) + ' min</strong></td></tr>' +
      '<tr><td>Endings</td><td><strong>' + stats.endings + '</strong></td></tr>' +
      '<tr><td>Avg Branching Factor</td><td><strong>' + stats.avgBranching + '</strong></td></tr>' +
      '<tr><td>Max Branching Factor</td><td><strong>' + stats.maxBranching + '</strong></td></tr>' +
      '<tr><td>Dead Ends</td><td><strong>' + stats.deadEnds + '</strong></td></tr>' +
      '</table>';

    modal.hidden = false;
  }

  // ============================================================
  // Version History (named snapshots)
  // ============================================================

  var SNAPSHOTS_KEY = 'tellstory_snapshots';
  var MAX_SNAPSHOTS = 20;

  function getSnapshots() {
    try {
      var data = localStorage.getItem(SNAPSHOTS_KEY);
      return data ? JSON.parse(data) : [];
    } catch (e) { return []; }
  }

  function saveSnapshot(name) {
    if (!state.rawSource) return;
    try {
      var snapshots = getSnapshots();
      snapshots.unshift({
        name: name || 'Snapshot ' + (snapshots.length + 1),
        fileName: state.fileName,
        source: state.rawSource,
        savedAt: Date.now()
      });
      if (snapshots.length > MAX_SNAPSHOTS) snapshots = snapshots.slice(0, MAX_SNAPSHOTS);
      localStorage.setItem(SNAPSHOTS_KEY, JSON.stringify(snapshots));
      showToast('Snapshot saved: "' + (name || 'Snapshot') + '"');
    } catch (e) {
      showToast('Could not save snapshot (storage full?)');
    }
  }

  function showVersionHistory() {
    var modal = document.getElementById('version-modal');
    var list = document.getElementById('version-list');
    if (!modal || !list) return;

    var snapshots = getSnapshots();
    if (snapshots.length === 0) {
      list.innerHTML = '<p style="color:var(--text-muted);font-size:12px">No snapshots yet. Click "Save Snapshot" to create one.</p>';
    } else {
      list.innerHTML = snapshots.map(function (s, idx) {
        var date = new Date(s.savedAt);
        var dateStr = date.toLocaleDateString() + ' ' + date.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
        return '<div class="version-item" data-idx="' + idx + '">' +
          '<div class="version-item-name">' + escapeHtml(s.name) + '</div>' +
          '<div class="version-item-meta">' + escapeHtml(s.fileName || '') + ' &middot; ' + dateStr + '</div>' +
          '<button class="btn btn-small btn-secondary version-restore">Restore</button>' +
          '<button class="btn btn-small version-delete" style="color:var(--error)">Delete</button>' +
          '</div>';
      }).join('');

      list.querySelectorAll('.version-restore').forEach(function (btn) {
        btn.addEventListener('click', function () {
          var idx = parseInt(btn.parentElement.getAttribute('data-idx'), 10);
          var snap = snapshots[idx];
          if (snap) {
            pushUndo('restore snapshot "' + snap.name + '"');
            state.fileName = snap.fileName || 'restored.ink';
            processSource(snap.source);
            modal.hidden = true;
            showToast('Restored snapshot "' + snap.name + '"');
          }
        });
      });

      list.querySelectorAll('.version-delete').forEach(function (btn) {
        btn.addEventListener('click', function () {
          var idx = parseInt(btn.parentElement.getAttribute('data-idx'), 10);
          snapshots.splice(idx, 1);
          try { localStorage.setItem(SNAPSHOTS_KEY, JSON.stringify(snapshots)); } catch (e) { /* ignore */ }
          showVersionHistory(); // re-render
        });
      });
    }

    modal.hidden = false;
  }

  // ============================================================
  // View Modes (Standard / Zen / Fullscreen / Reading)
  // ============================================================

  var currentViewMode = 'standard';

  function setViewMode(mode) {
    // Exit current mode
    exitViewMode(currentViewMode);
    currentViewMode = mode;
    enterViewMode(mode);

    // Sync dropdown
    var sel = document.getElementById('view-mode-select');
    if (sel) sel.value = mode;
  }

  function exitViewMode(mode) {
    document.body.classList.remove('mode-zen', 'mode-fullscreen', 'mode-reading', 'fullscreen-graph');

    var zenBar = document.getElementById('zen-bar');
    var fsToolbar = document.getElementById('fs-toolbar');
    var readingFs = document.getElementById('reading-fullscreen');
    if (zenBar) zenBar.hidden = true;
    if (fsToolbar) fsToolbar.hidden = true;
    if (readingFs) readingFs.hidden = true;

    // Remove any old floating elements
    var old = document.getElementById('fullscreen-exit');
    if (old) old.remove();
  }

  function enterViewMode(mode) {
    if (mode === 'standard') {
      // Nothing extra — default layout
    } else if (mode === 'zen') {
      document.body.classList.add('mode-zen');
      updateZenBar();
      var zenBar = document.getElementById('zen-bar');
      if (zenBar) zenBar.hidden = false;
    } else if (mode === 'fullscreen') {
      document.body.classList.add('mode-fullscreen', 'fullscreen-graph');
      var fsToolbar = document.getElementById('fs-toolbar');
      if (fsToolbar) fsToolbar.hidden = false;
    } else if (mode === 'reading') {
      document.body.classList.add('mode-reading');
      var readingFs = document.getElementById('reading-fullscreen');
      if (readingFs) {
        readingFs.hidden = false;
        renderReadingFullscreen();
      }
    }

    // Resize graph after mode change
    var graphCy = window.storyGraph && window.storyGraph.getCy();
    if (graphCy) setTimeout(function () { graphCy.resize(); graphCy.fit(undefined, 40); }, 150);
  }

  function updateZenBar() {
    var fnEl = document.getElementById('zen-filename');
    var wcEl = document.getElementById('zen-wordcount');
    var kcEl = document.getElementById('zen-knotcount');
    if (fnEl) fnEl.textContent = state.fileName || 'Untitled';
    if (state.parsedData && state.parsedData.metadata) {
      if (wcEl) wcEl.textContent = (state.parsedData.metadata.totalWords || 0) + ' words';
      if (kcEl) kcEl.textContent = (state.parsedData.metadata.totalKnots || 0) + ' scenes';
    }
  }

  function renderReadingFullscreen() {
    var content = document.getElementById('reading-fs-content');
    var titleEl = document.getElementById('reading-fs-title');
    if (!content) return;
    if (titleEl) titleEl.textContent = state.fileName || 'Story';

    if (!state.parsedData || !state.parsedData.knots) {
      content.innerHTML = '<p class="reading-fs-empty">Load a story first.</p>';
      return;
    }

    // BFS topological order from start
    var knots = state.parsedData.knots;
    var startKnot = state.parsedData.startKnot || 'start';
    var visited = {};
    var ordered = [];
    var queue = [startKnot];
    visited[startKnot] = true;

    while (queue.length > 0) {
      var current = queue.shift();
      if (!knots[current]) continue;
      ordered.push(current);
      var k = knots[current];
      (k.choices || []).forEach(function (c) {
        if (c.target && !visited[c.target]) { visited[c.target] = true; queue.push(c.target); }
      });
      (k.diverts || []).forEach(function (d) {
        if (!visited[d]) { visited[d] = true; queue.push(d); }
      });
    }
    Object.keys(knots).forEach(function (name) {
      if (!visited[name]) ordered.push(name);
    });

    var html = '';
    ordered.forEach(function (name) {
      var k = knots[name];
      var type = k.type || 'utility';
      var displayName = getKnotMeta(k, 'DISPLAY_NAME');
      var narrativeContent = Array.isArray(k.content) ? k.content.join('\n') : (k.content || '');
      var cleanLines = narrativeContent.split('\n').filter(function (line) {
        var t = line.trim();
        return t && !t.match(/^#\s/) && !t.match(/^~\s/) && !t.match(/^[\*\+]\s/) && !t.match(/^->\s/) && !t.match(/^\/\//);
      });

      html += '<div class="rfs-scene" id="rfs-' + escapeHtml(name) + '" data-knot="' + escapeHtml(name) + '">';
      html += '<h2 class="rfs-title">' +
        '<span class="type-badge type-' + type + '" style="font-size:10px;margin-right:8px">' + escapeHtml(getTypeDisplayName(type)) + '</span>' +
        escapeHtml(displayName || name) +
        '</h2>';

      if (cleanLines.length > 0) {
        html += '<div class="rfs-text">' + escapeHtml(cleanLines.join('\n')) + '</div>';
      }

      var choices = k.choices || [];
      if (choices.length > 0) {
        html += '<ul class="rfs-choices">';
        choices.forEach(function (c) {
          html += '<li class="rfs-choice">' + escapeHtml(c.text || '(unnamed)');
          if (c.target) html += ' <a class="rfs-target" href="#rfs-' + escapeHtml(c.target) + '" data-knot="' + escapeHtml(c.target) + '">&rarr; ' + escapeHtml(c.target) + '</a>';
          if (c.condition) html += ' <span class="rfs-cond">[if ' + escapeHtml(c.condition) + ']</span>';
          html += '</li>';
        });
        html += '</ul>';
      }

      html += '</div>';
    });

    content.innerHTML = html;

    // Click scene title to go to graph
    content.querySelectorAll('.rfs-title').forEach(function (el) {
      el.style.cursor = 'pointer';
      el.addEventListener('click', function () {
        var kn = el.parentElement.getAttribute('data-knot');
        if (kn) {
          setViewMode('standard');
          selectKnot(kn);
        }
      });
    });

    // Click choice target to scroll to that scene
    content.querySelectorAll('.rfs-target').forEach(function (el) {
      el.addEventListener('click', function (e) {
        e.preventDefault();
        var targetKnot = el.getAttribute('data-knot');
        var targetEl = document.getElementById('rfs-' + targetKnot);
        if (targetEl) {
          targetEl.scrollIntoView({ behavior: 'smooth', block: 'start' });
          // Brief highlight
          targetEl.classList.add('rfs-highlight');
          setTimeout(function () { targetEl.classList.remove('rfs-highlight'); }, 1500);
        }
      });
    });
  }

  function initViewModes() {
    // View mode dropdown
    var viewSelect = document.getElementById('view-mode-select');
    if (viewSelect) {
      viewSelect.addEventListener('change', function () {
        setViewMode(viewSelect.value);
      });
    }

    // Zen mode exit
    var zenExit = document.getElementById('zen-exit');
    if (zenExit) {
      zenExit.addEventListener('click', function () { setViewMode('standard'); });
    }

    // Fullscreen toolbar controls
    var fsExit = document.getElementById('fs-exit');
    if (fsExit) {
      fsExit.addEventListener('click', function () { setViewMode('standard'); });
    }

    var fsLayoutSelect = document.getElementById('fs-layout-select');
    if (fsLayoutSelect) {
      fsLayoutSelect.addEventListener('change', function () {
        if (window.storyGraph) window.storyGraph.setLayout(fsLayoutSelect.value);
      });
    }

    var fsZoomIn = document.getElementById('fs-zoom-in');
    if (fsZoomIn) {
      fsZoomIn.addEventListener('click', function () {
        var cy = window.storyGraph && window.storyGraph.getCy();
        if (cy) cy.zoom(cy.zoom() * 1.3);
      });
    }
    var fsZoomOut = document.getElementById('fs-zoom-out');
    if (fsZoomOut) {
      fsZoomOut.addEventListener('click', function () {
        var cy = window.storyGraph && window.storyGraph.getCy();
        if (cy) cy.zoom(cy.zoom() / 1.3);
      });
    }
    var fsZoomFit = document.getElementById('fs-zoom-fit');
    if (fsZoomFit) {
      fsZoomFit.addEventListener('click', function () {
        var cy = window.storyGraph && window.storyGraph.getCy();
        if (cy) cy.fit(undefined, 40);
      });
    }
    var fsExportPng = document.getElementById('fs-export-png');
    if (fsExportPng) {
      fsExportPng.addEventListener('click', function () {
        if (window.storyGraph && window.storyGraph.exportPng) {
          window.storyGraph.exportPng();
          showToast('Graph exported as PNG');
        }
      });
    }

    // Reading mode exit
    var readingExit = document.getElementById('reading-fs-exit');
    if (readingExit) {
      readingExit.addEventListener('click', function () { setViewMode('standard'); });
    }

    // Escape exits any non-standard mode
    document.addEventListener('keydown', function (e) {
      if (e.key === 'Escape' && currentViewMode !== 'standard') {
        // Don't exit if a modal is open
        var openModals = document.querySelectorAll('.node-editor-modal:not([hidden]), .confirm-dialog:not([hidden]), .preview-modal:not([hidden])');
        if (openModals.length > 0) return;
        setViewMode('standard');
      }
    });

    // Zen mode keyboard nav (arrow keys between connected nodes)
    document.addEventListener('keydown', function (e) {
      if (currentViewMode !== 'zen') return;
      if (e.target.tagName === 'TEXTAREA' || e.target.tagName === 'INPUT') return;

      var cy = window.storyGraph && window.storyGraph.getCy();
      if (!cy || !state.selectedKnot) return;

      var currentNode = cy.getElementById(state.selectedKnot);
      if (!currentNode || currentNode.empty()) return;

      var targetNode = null;

      if (e.key === 'ArrowRight' || e.key === 'ArrowDown') {
        // Navigate to first outgoing connection
        var outEdges = currentNode.outgoers('node');
        if (outEdges.length > 0) targetNode = outEdges[0];
      } else if (e.key === 'ArrowLeft' || e.key === 'ArrowUp') {
        // Navigate to first incoming connection
        var inEdges = currentNode.incomers('node');
        if (inEdges.length > 0) targetNode = inEdges[0];
      } else if (e.key === 'Enter') {
        e.preventDefault();
        openNodeEditor(state.selectedKnot);
        return;
      }

      if (targetNode && !targetNode.empty()) {
        e.preventDefault();
        selectKnot(targetNode.id());
        cy.animate({ center: { eles: targetNode }, duration: 200 });
      }
    });
  }

  function initVersionHistory() {
    var btnSaveSnap = document.getElementById('btn-save-snapshot');
    if (btnSaveSnap) {
      btnSaveSnap.addEventListener('click', function () {
        var name = prompt('Snapshot name:', 'Snapshot ' + new Date().toLocaleDateString());
        if (name !== null) saveSnapshot(name);
      });
    }
    var btnHistory = document.getElementById('btn-version-history');
    if (btnHistory) btnHistory.addEventListener('click', showVersionHistory);
    var closeBtn = document.getElementById('version-close');
    if (closeBtn) {
      closeBtn.addEventListener('click', function () {
        document.getElementById('version-modal').hidden = true;
      });
      var backdrop = document.getElementById('version-modal').querySelector('.node-editor-backdrop');
      if (backdrop) backdrop.addEventListener('click', function () {
        document.getElementById('version-modal').hidden = true;
      });
    }
  }

  // ============================================================
  // Linear Reading View
  // ============================================================

  function showReadingView() {
    var modal = document.getElementById('reading-modal');
    var content = document.getElementById('reading-content');
    if (!modal || !content) return;

    if (!state.parsedData || !state.parsedData.knots) {
      content.innerHTML = '<p style="color:var(--text-muted)">Load a story first.</p>';
      modal.hidden = false;
      return;
    }

    // Topological sort using BFS from start knot
    var knots = state.parsedData.knots;
    var startKnot = state.parsedData.startKnot || 'start';
    var visited = {};
    var ordered = [];
    var queue = [startKnot];
    visited[startKnot] = true;

    while (queue.length > 0) {
      var current = queue.shift();
      if (!knots[current]) continue;
      ordered.push(current);
      var k = knots[current];
      // Follow choices and diverts in order
      (k.choices || []).forEach(function (c) {
        if (c.target && !visited[c.target]) {
          visited[c.target] = true;
          queue.push(c.target);
        }
      });
      (k.diverts || []).forEach(function (d) {
        if (!visited[d]) {
          visited[d] = true;
          queue.push(d);
        }
      });
    }

    // Add any orphan knots at the end
    Object.keys(knots).forEach(function (name) {
      if (!visited[name]) ordered.push(name);
    });

    var html = '';
    ordered.forEach(function (name) {
      var k = knots[name];
      var type = k.type || 'utility';
      var displayName = getKnotMeta(k, 'DISPLAY_NAME');
      var narrativeContent = Array.isArray(k.content) ? k.content.join('\n') : (k.content || '');
      // Strip tags, variable mutations, choice syntax for clean reading
      var cleanLines = narrativeContent.split('\n').filter(function (line) {
        var t = line.trim();
        return t && !t.match(/^#\s/) && !t.match(/^~\s/) && !t.match(/^[\*\+]\s/) && !t.match(/^->\s/) && !t.match(/^\/\//);
      });

      html += '<div class="reading-scene" data-knot="' + escapeHtml(name) + '">';
      html += '<h3 class="reading-scene-title">';
      html += '<span class="type-badge type-' + type + '" style="font-size:10px;margin-right:6px">' + escapeHtml(getTypeDisplayName(type)) + '</span>';
      html += escapeHtml(displayName || name);
      html += '</h3>';

      if (cleanLines.length > 0) {
        html += '<div class="reading-scene-text">' + escapeHtml(cleanLines.join('\n')) + '</div>';
      }

      var choices = k.choices || [];
      if (choices.length > 0) {
        html += '<div class="reading-choices">';
        choices.forEach(function (c) {
          html += '<div class="reading-choice">&rarr; ' + escapeHtml(c.text || '(unnamed)');
          if (c.target) html += ' <span class="reading-choice-target">(' + escapeHtml(c.target) + ')</span>';
          if (c.condition) html += ' <span class="reading-choice-cond">if: ' + escapeHtml(c.condition) + '</span>';
          html += '</div>';
        });
        html += '</div>';
      }

      html += '</div>';
    });

    content.innerHTML = html;

    // Click scene title to navigate to knot in graph
    content.querySelectorAll('.reading-scene').forEach(function (scene) {
      scene.querySelector('.reading-scene-title').addEventListener('click', function () {
        var kn = scene.getAttribute('data-knot');
        if (kn) {
          modal.hidden = true;
          selectKnot(kn);
        }
      });
    });

    modal.hidden = false;
  }

  function initReadingView() {
    var btn = document.getElementById('btn-reading-view');
    if (btn) btn.addEventListener('click', showReadingView);
    var closeBtn = document.getElementById('reading-close');
    if (closeBtn) {
      closeBtn.addEventListener('click', function () {
        document.getElementById('reading-modal').hidden = true;
      });
    }
  }

  // ============================================================
  // Knot Grouping (tag-based chapters)
  // ============================================================

  function initKnotGrouping() {
    // Knot grouping uses # GROUP: tag to assign knots to chapters/acts
    // The knot list groups by these tags when present
    // This is handled in renderKnotList via getKnotMeta
  }

  // ============================================================
  // Stencil Tray — drag knot types onto the graph
  // ============================================================

  // SVG shape generators (28x28 viewBox)
  var STENCIL_SHAPES = {
    roundrectangle: '<rect x="2" y="5" width="24" height="18" rx="4" fill="currentColor"/>',
    diamond: '<polygon points="14,2 26,14 14,26 2,14" fill="currentColor"/>',
    hexagon: '<polygon points="7,2 21,2 27,14 21,26 7,26 1,14" fill="currentColor"/>',
    octagon: '<polygon points="9,2 19,2 26,9 26,19 19,26 9,26 2,19 2,9" fill="currentColor"/>',
    rectangle: '<rect x="2" y="5" width="24" height="18" fill="currentColor"/>',
    tag: '<polygon points="2,4 20,4 26,14 20,24 2,24" fill="currentColor"/>'
  };

  // Type → shape mapping (mirrors graph.js TYPE_SHAPES)
  var STENCIL_TYPE_SHAPES = {
    plot: 'roundrectangle', morning: 'roundrectangle', evening: 'roundrectangle',
    hub: 'octagon', ending: 'hexagon', utility: 'rectangle',
    character: 'roundrectangle', decision: 'diamond', investigation: 'roundrectangle',
    transition: 'roundrectangle', trigger: 'tag', merge: 'roundrectangle', gate: 'diamond'
  };

  function initStencilTray() {
    var grid = document.getElementById('stencil-grid');
    var tray = document.getElementById('stencil-tray');
    var toggleBtn = document.getElementById('btn-stencil-toggle');
    if (!grid || !tray) return;

    // Build tiles
    var types = Object.keys(TYPE_DISPLAY_NAMES);
    types.forEach(function (type) {
      var shapeName = STENCIL_TYPE_SHAPES[type] || 'roundrectangle';
      var shapeSvg = STENCIL_SHAPES[shapeName] || STENCIL_SHAPES.roundrectangle;

      var tile = document.createElement('div');
      tile.className = 'stencil-tile';
      tile.setAttribute('draggable', 'true');
      tile.setAttribute('data-type', type);
      tile.title = (NODE_TYPE_TEMPLATES[type] && NODE_TYPE_TEMPLATES[type].hint) || getTypeDisplayName(type);
      tile.innerHTML =
        '<svg width="28" height="28" viewBox="0 0 28 28" style="color:var(--type-' + type + ')">' + shapeSvg + '</svg>' +
        '<span class="stencil-tile-label">' + escapeHtml(getTypeDisplayName(type)) + '</span>';

      tile.addEventListener('dragstart', function (e) {
        e.dataTransfer.setData('text/plain', 'stencil:' + type);
        e.dataTransfer.effectAllowed = 'copy';
      });

      grid.appendChild(tile);
    });

    // Toggle collapse
    var header = tray.querySelector('.stencil-header');
    if (header) {
      header.addEventListener('click', function () {
        tray.classList.toggle('collapsed');
      });
    }

    // Accept drops on graph container
    var graphContainer = document.getElementById('graph-container');
    if (graphContainer) {
      graphContainer.addEventListener('dragover', function (e) {
        if (e.dataTransfer.types.indexOf('text/plain') === -1) return;
        e.preventDefault();
        e.dataTransfer.dropEffect = 'copy';
      });
      graphContainer.addEventListener('drop', function (e) {
        var data = e.dataTransfer.getData('text/plain');
        if (!data || data.indexOf('stencil:') !== 0) return;
        e.preventDefault();
        var type = data.replace('stencil:', '');
        var graphCy = window.storyGraph && window.storyGraph.getCy();
        if (!graphCy) return;
        var rect = graphContainer.getBoundingClientRect();
        var renderedX = e.clientX - rect.left;
        var renderedY = e.clientY - rect.top;
        var pan = graphCy.pan();
        var zoom = graphCy.zoom();
        var modelPos = { x: (renderedX - pan.x) / zoom, y: (renderedY - pan.y) / zoom };
        showStencilDropPopup(type, { x: renderedX, y: renderedY }, modelPos);
      });
    }
  }

  function showStencilDropPopup(type, renderedPos, modelPos) {
    var popup = document.getElementById('drag-connect-popup');
    if (!popup) return;

    var title = document.getElementById('drag-connect-title');
    var textInput = document.getElementById('drag-connect-text');
    title.textContent = 'New ' + getTypeDisplayName(type) + ' scene';
    textInput.value = '';
    textInput.placeholder = 'Scene name (e.g. explore_cave)';

    var container = document.getElementById('graph-container');
    var rect = container ? container.getBoundingClientRect() : { left: 0, top: 0 };
    popup.style.left = (rect.left + renderedPos.x) + 'px';
    popup.style.top = (rect.top + renderedPos.y) + 'px';
    popup.hidden = false;
    textInput.focus();

    var btnOk = document.getElementById('drag-connect-ok');
    var btnCancel = document.getElementById('drag-connect-cancel');

    function close() {
      popup.hidden = true;
      textInput.placeholder = 'Choice text...';
      btnOk.removeEventListener('click', onOk);
      btnCancel.removeEventListener('click', close);
      textInput.removeEventListener('keydown', onEnter);
    }

    function onEnter(e) {
      if (e.key === 'Enter') { e.preventDefault(); onOk(); }
      if (e.key === 'Escape') close();
    }

    function onOk() {
      var name = textInput.value.trim().toLowerCase().replace(/[^a-z0-9_]/g, '_').replace(/_+/g, '_');
      if (!name) { textInput.focus(); return; }
      if (state.parsedData && state.parsedData.knots && state.parsedData.knots[name]) {
        textInput.value = name;
        textInput.style.borderColor = 'var(--error)';
        textInput.placeholder = 'Name already exists!';
        textInput.focus();
        setTimeout(function () { textInput.style.borderColor = ''; }, 1500);
        return;
      }

      pushUndo('create ' + getTypeDisplayName(type) + ' scene "' + name + '"');

      // Build knot source from type template
      var tmpl = NODE_TYPE_TEMPLATES[type];
      var contentLines = ['# TYPE: ' + type];
      if (tmpl) {
        contentLines.push('');
        contentLines.push(tmpl.narrative);
        if (tmpl.choices.length > 0) {
          contentLines.push('');
          tmpl.choices.forEach(function (ct) {
            contentLines.push('* [' + ct + ']');
          });
        } else if (type === 'ending') {
          contentLines.push('');
          contentLines.push('-> END');
        }
      } else {
        contentLines.push('');
        contentLines.push('Your story continues here...');
        contentLines.push('');
        contentLines.push('-> END');
      }

      var rawSource = '=== ' + name + ' ===\n' + contentLines.join('\n');

      if (!state.parsedData) {
        state.parsedData = { knots: {}, variables: {}, startKnot: 'start', metadata: {} };
      }
      state.rawSource = state.rawSource.trimEnd() + '\n\n' + rawSource + '\n';

      if (modelPos && window.storyGraph && window.storyGraph.setNodePosition) {
        window.storyGraph.setNodePosition(name, { x: modelPos.x, y: modelPos.y });
      }

      close();
      reprocessAfterEdit(name);
      selectKnot(name);
      showToast('Created ' + getTypeDisplayName(type) + ' scene "' + name + '"');
    }

    btnOk.addEventListener('click', onOk);
    btnCancel.addEventListener('click', close);
    textInput.addEventListener('keydown', onEnter);
  }

  function initSearchReplace() {
    var modal = document.getElementById('search-modal');
    if (!modal) return;

    var closeBtn = document.getElementById('search-close');
    var findInput = document.getElementById('search-find');
    var replaceInput = document.getElementById('search-replace');
    var findBtn = document.getElementById('search-find-btn');
    var replaceBtn = document.getElementById('search-replace-btn');
    var resultsEl = document.getElementById('search-results');

    function close() { modal.hidden = true; }
    closeBtn.addEventListener('click', close);
    modal.querySelector('.node-editor-backdrop').addEventListener('click', close);

    // Ctrl+F / Cmd+F opens search
    document.addEventListener('keydown', function (e) {
      if ((e.ctrlKey || e.metaKey) && e.key === 'f') {
        if (e.target.tagName === 'TEXTAREA' || e.target.tagName === 'INPUT') return;
        e.preventDefault();
        modal.hidden = false;
        findInput.focus();
      }
    });

    findBtn.addEventListener('click', function () {
      var query = findInput.value;
      if (!query || !state.rawSource) return;
      var matches = [];
      var knots = (state.parsedData && state.parsedData.knots) || {};
      Object.keys(knots).forEach(function (name) {
        var knot = knots[name];
        var src = knot.rawSource || '';
        var count = src.split(query).length - 1;
        if (count > 0) matches.push({ knot: name, count: count });
      });
      if (matches.length === 0) {
        resultsEl.innerHTML = '<p style="color:var(--text-muted);font-size:12px">No matches found.</p>';
      } else {
        var total = matches.reduce(function (s, m) { return s + m.count; }, 0);
        resultsEl.innerHTML = '<p style="font-size:12px;color:var(--text-secondary)">' + total + ' match' + (total !== 1 ? 'es' : '') + ' in ' + matches.length + ' knot' + (matches.length !== 1 ? 's' : '') + '</p>' +
          matches.map(function (m) {
            return '<div class="search-match" data-knot="' + escapeHtml(m.knot) + '">' + escapeHtml(m.knot) + ' (' + m.count + ')</div>';
          }).join('');
        resultsEl.querySelectorAll('.search-match').forEach(function (el) {
          el.addEventListener('click', function () {
            selectKnot(el.getAttribute('data-knot'));
          });
        });
      }
    });

    replaceBtn.addEventListener('click', function () {
      var query = findInput.value;
      var replacement = replaceInput.value;
      if (!query || !state.rawSource) return;
      if (state.rawSource.indexOf(query) === -1) {
        showToast('No matches found');
        return;
      }
      var count = state.rawSource.split(query).length - 1;
      pushUndo('replace "' + query + '" with "' + replacement + '"');
      // Replace all occurrences
      while (state.rawSource.indexOf(query) !== -1) {
        state.rawSource = state.rawSource.replace(query, replacement);
      }
      reprocessAfterEdit();
      resultsEl.innerHTML = '<p style="font-size:12px;color:var(--success)">Replaced ' + count + ' occurrence' + (count !== 1 ? 's' : '') + '.</p>';
      showToast('Replaced ' + count + ' occurrence' + (count !== 1 ? 's' : ''));
    });
  }

  // ============================================================
  // Validation
  // ============================================================

  function validate() {
    if (!state.parsedData) {
      alert('No story loaded. Load a file first.');
      return;
    }

    if (typeof window.validateStory === 'function') {
      state.validationResults = window.validateStory(state.parsedData);
    } else {
      state.validationResults = { errors: [], warnings: [] };
    }

    renderValidation();

    // Open validation panel
    dom.validationPanel.classList.remove('collapsed');
    document.body.classList.add('validation-open');
  }

  // ============================================================
  // Export
  // ============================================================

  function exportInk() {
    if (!state.rawSource) {
      alert('No story to export. Load a file first.');
      return;
    }

    var blob = new Blob([state.rawSource], { type: 'text/plain' });
    var url = URL.createObjectURL(blob);
    var a = document.createElement('a');
    a.href = url;
    a.download = state.fileName || 'story.ink';
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
    isDirty = false;
  }

  function exportSelectedKnots(knotNames) {
    if (!state.parsedData || !state.parsedData.knots) return;
    var knots = state.parsedData.knots;
    var parts = [];

    // Include relevant variables
    var vars = state.parsedData.variables || {};
    var usedVars = {};
    knotNames.forEach(function (name) {
      var k = knots[name];
      if (!k) return;
      (k.variablesSet || []).forEach(function (v) { usedVars[v] = true; });
      (k.variablesRead || []).forEach(function (v) { usedVars[v] = true; });
    });
    Object.keys(vars).forEach(function (v) {
      if (usedVars[v]) {
        parts.push('VAR ' + v + ' = ' + vars[v].initial);
      }
    });
    if (parts.length > 0) parts.push('');

    knotNames.forEach(function (name) {
      var k = knots[name];
      if (k && k.rawSource) {
        parts.push(k.rawSource);
        parts.push('');
      }
    });

    var source = parts.join('\n');
    var blob = new Blob([source], { type: 'text/plain' });
    var url = URL.createObjectURL(blob);
    var a = document.createElement('a');
    a.href = url;
    a.download = 'selection_' + (state.fileName || 'story.ink');
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
    showToast('Exported ' + knotNames.length + ' knots');
  }

  // ============================================================
  // Preview — Play-test current story in iframe
  // ============================================================

  function openPreview() {
    if (!state.rawSource && !state.parsedData) {
      alert('No story loaded. Load a file first.');
      return;
    }
    if (!cachedInkJs) {
      alert('Preview engine is still loading. Please try again in a moment.');
      return;
    }

    var modal = document.getElementById('preview-modal');
    var frame = document.getElementById('preview-frame');
    if (!modal || !frame) return;

    // Get current source — use rebuilt source if edits exist
    var source = state.rawSource;
    var hasEdits = window.storyExport && window.storyExport.getModifiedKnots && Object.keys(window.storyExport.getModifiedKnots()).length > 0;
    if (hasEdits) {
      rebuildSource();
      source = state.rawSource;
    }


    modal.hidden = false;

    // Pass source to iframe via postMessage after it loads
    var previewHtml = buildPreviewHtml();
    frame.srcdoc = previewHtml;
    // Build portrait map for preview
    var previewPortraits = {};
    (state.characters || []).forEach(function (ch) {
      var key = (ch.key || ch.name || '').toLowerCase();
      var name = ch.name || key;
      if (ch.portraits && ch.portraits['default']) {
        var val = ch.portraits['default'];
        // Convert file paths to absolute-ish URLs; data URLs pass through
        if (val.indexOf('data:') !== 0 && val.indexOf('../') !== 0) val = '../' + val;
        previewPortraits[name.toLowerCase()] = { name: name, src: val, color: ch.color || '#4A90D9' };
      }
    });

    frame.onload = function () {
      // Target '*' required: sandboxed iframe without allow-same-origin has opaque origin
      frame.contentWindow.postMessage({ type: 'ink-source', source: source, portraits: previewPortraits }, '*');
    };
  }

  function closePreview() {
    var modal = document.getElementById('preview-modal');
    var frame = document.getElementById('preview-frame');
    if (modal) modal.hidden = true;
    if (frame) frame.srcdoc = '';
  }

  function buildPreviewHtml() {
    return [
      '<!DOCTYPE html>',
      '<html><head><meta charset="UTF-8"><style>',
      'body { background: #1a1a2e; color: #e0e0e0; font-family: "Libre Franklin", "Segoe UI", sans-serif; padding: 24px; max-width: 700px; margin: 0 auto; line-height: 1.7; }',
      'h2 { color: #4A90D9; margin-bottom: 16px; }',
      '.passage { margin-bottom: 12px; }',
      '.passage-with-speaker { display: flex; gap: 12px; align-items: flex-start; margin-bottom: 16px; }',
      '.speaker-portrait { width: 44px; height: 44px; border-radius: 50%; object-fit: cover; flex-shrink: 0; border: 2px solid #4A90D9; }',
      '.speaker-bubble { flex: 1; }',
      '.speaker-name { font-weight: 700; font-size: 13px; margin-bottom: 2px; display: block; }',
      '.speaker-text { margin: 0; }',
      '.speaker-continued { margin-left: 58px; margin-bottom: 12px; }',
      '.choices { margin-top: 20px; }',
      '.choice { display: block; background: #16213e; border: 1px solid #2a2a4a; color: #e0e0e0; padding: 10px 16px; margin: 6px 0; cursor: pointer; font-size: 14px; border-radius: 4px; text-align: left; width: 100%; font-family: inherit; transition: border-color 0.15s; }',
      '.choice:hover { background: #243154; border-color: #4A90D9; }',
      '.tag { font-size: 11px; color: #5a6278; font-family: "Source Code Pro", monospace; margin-bottom: 2px; }',
      '.day-banner { text-align: center; margin: 24px 0 12px; padding: 8px 16px; background: rgba(74,144,217,0.1); border: 1px solid rgba(74,144,217,0.3); border-radius: 6px; color: #4A90D9; font-weight: 700; font-size: 13px; text-transform: uppercase; letter-spacing: 1px; }',
      '.end { text-align: center; margin-top: 40px; padding: 20px; border: 1px solid #2a2a4a; border-radius: 8px; }',
      '.end h3 { color: #50C878; margin-bottom: 8px; }',
      '.error { color: #E74C3C; background: rgba(231,76,60,0.1); padding: 12px; border-radius: 4px; white-space: pre-wrap; font-family: "Source Code Pro", monospace; font-size: 12px; }',
      '.compiling { color: #8892a8; font-style: italic; }',
      '#content { min-height: 60vh; }',
      '</style></head><body>',
      '<h2>&#9654; Story Preview</h2>',
      '<div id="content"><p class="compiling">Compiling story...</p></div>',
      '<script>' + cachedInkJs + '<\/script>',
      '<script>',
      'var storyEl = document.getElementById("content");',
      'var story = null;',
      'var portraits = {};',
      'var charNames = [];',
      '',
      'window.addEventListener("message", function(evt) {',
      '  if (!evt.data || evt.data.type !== "ink-source") return;',
      '  if (evt.data.portraits) portraits = evt.data.portraits;',
      '  charNames = Object.keys(portraits).map(function(k) {',
      '    return { key: k, name: portraits[k].name, re: new RegExp("\\\\b" + portraits[k].name + "\\\\b", "gi") };',
      '  });',
      '  try {',
      '    var compiler = new inkjs.Compiler(evt.data.source);',
      '    var compiled = compiler.Compile();',
      '    story = new inkjs.Story(compiled.ToJson());',
      '    render();',
      '  } catch(e) {',
      '    var errDiv = document.createElement("div"); errDiv.className = "error"; errDiv.textContent = "Compile error:\\n" + e.message; storyEl.innerHTML = ""; storyEl.appendChild(errDiv);',
      '  }',
      '});',
      '',
      'function parseTags(tags) {',
      '  var info = { speaker: null, day: null, otherTags: [] };',
      '  if (!tags) return info;',
      '  for (var i = 0; i < tags.length; i++) {',
      '    var tag = tags[i];',
      '    var cm = tag.match(/^CHARACTER:\\s*(.+)$/i);',
      '    var dm = tag.match(/^DAY:\\s*(\\d+)$/i);',
      '    var sm = tag.match(/^speaker:\\s*(.+)$/i);',
      '    if (cm) { info.speaker = cm[1].trim(); }',
      '    else if (sm) { info.speaker = sm[1].trim(); }',
      '    else if (dm) { info.day = dm[1]; }',
      '    else if (/^(?:TYPE|DECISION|INVESTIGATION|TRANSITION|TRIGGER|MERGE|GATE)$/i.test(tag) || /^TYPE:/i.test(tag)) {}',
      '    else { info.otherTags.push(tag); }',
      '  }',
      '  return info;',
      '}',
      '',
      '// Detect speaker from text content — mirrors game detectSpeaker() logic',
      'function detectSpeaker(text) {',
      '  if (charNames.length === 0) return null;',
      '  var plain = text.replace(/<[^>]+>/g, "");',
      '  var hasDialogue = /[""\\u201C\\u201D]/.test(plain);',
      '  var actionVerbs = /\\b(?:says?|asks?|whispers?|shouts?|laughs?|sighs?|stares?|nods?|slides?|pulls?|smiles?|texts?|calls?|appears?|narrows|lowers|bursts?|confirms?|tells?|looks? (?:up|down|away|at)|turns? (?:to|around)|walks?|stands?|sits?|leans?|grabs?|hands?|raises?|shakes?|frowns?|pauses?|puts?|cranks?|slaps?|flips?|kicks?|shines?|fires?|swings?|chants?|drops?|coughs?)\\b/i;',
      '  var hasAction = actionVerbs.test(plain);',
      '  if (!hasDialogue && !hasAction) return null;',
      '',
      '  // Build quote ranges',
      '  var quoteRanges = [];',
      '  var qre = /[""\\u201C]([^""\\u201D]*?)[""\\u201D]/g;',
      '  var qm;',
      '  while ((qm = qre.exec(plain)) !== null) { quoteRanges.push([qm.index, qm.index + qm[0].length]); }',
      '  function isInQuote(pos) { for (var i=0;i<quoteRanges.length;i++) { if (pos>=quoteRanges[i][0]&&pos<quoteRanges[i][1]) return true; } return false; }',
      '',
      '  // Find all character mentions',
      '  var mentions = [];',
      '  for (var i = 0; i < charNames.length; i++) {',
      '    var c = charNames[i];',
      '    c.re.lastIndex = 0;',
      '    var m;',
      '    while ((m = c.re.exec(plain)) !== null) { mentions.push({ key: c.key, pos: m.index }); }',
      '  }',
      '  if (mentions.length === 0) return null;',
      '',
      '  // Prefer mentions outside quotes (narrator attribution)',
      '  var outside = mentions.filter(function(m) { return !isInQuote(m.pos); });',
      '  if (outside.length > 0) return outside[0].key;',
      '',
      '  // All inside quotes — only attribute if it looks like self-intro',
      '  return null;',
      '}',
      '',
      'function hasQuotes(text) { return /[""\\u201C\\u201D]/.test(text); }',
      '',
      'function render() {',
      '  storyEl.innerHTML = "";',
      '  var lastSpeaker = null;',
      '  var tagSpeaker = null;',
      '',
      '  while (story.canContinue) {',
      '    var text = story.Continue();',
      '    var tags = story.currentTags;',
      '    var tagInfo = parseTags(tags);',
      '',
      '    // Knot boundary: update tag-based speaker',
      '    if (tags && tags.length > 0) {',
      '      tagSpeaker = tagInfo.speaker ? tagInfo.speaker.toLowerCase() : null;',
      '      lastSpeaker = null;',
      '    }',
      '',
      '    if (tagInfo.day) {',
      '      var dayBanner = document.createElement("div");',
      '      dayBanner.className = "day-banner";',
      '      dayBanner.textContent = "Day " + tagInfo.day;',
      '      storyEl.appendChild(dayBanner);',
      '    }',
      '',
      '    if (tagInfo.otherTags.length > 0) {',
      '      var tagDiv = document.createElement("div");',
      '      tagDiv.className = "tag";',
      '      tagDiv.textContent = tagInfo.otherTags.join(" | ");',
      '      storyEl.appendChild(tagDiv);',
      '    }',
      '',
      '    if (!text.trim()) continue;',
      '',
      '    // Hybrid speaker detection: inline # speaker: tag > line-level name detection > knot-level CHARACTER: tag',
      '    var lineSpeaker = detectSpeaker(text);',
      '    var effectiveSpeaker = lineSpeaker || tagSpeaker;',
      '',
      '    // For bare dialogue with no detected speaker, inherit last speaker',
      '    if (!effectiveSpeaker && hasQuotes(text) && lastSpeaker) {',
      '      var outsideQuote = text.replace(/[""\\u201C][^""\\u201D]*[""\\u201D]/g, "").replace(/<[^>]+>/g, "").trim();',
      '      if (outsideQuote.length < 20) effectiveSpeaker = lastSpeaker;',
      '    }',
      '',
      '    var speakerData = effectiveSpeaker ? portraits[effectiveSpeaker] : null;',
      '',
      '    if (speakerData && effectiveSpeaker !== lastSpeaker) {',
      '      // New speaker — show portrait + name',
      '      var wrapper = document.createElement("div");',
      '      wrapper.className = "passage-with-speaker";',
      '      if (speakerData.src) {',
      '        var img = document.createElement("img");',
      '        img.className = "speaker-portrait";',
      '        img.src = speakerData.src;',
      '        img.alt = speakerData.name;',
      '        img.style.borderColor = speakerData.color;',
      '        img.onerror = function() { this.style.display = "none"; };',
      '        wrapper.appendChild(img);',
      '      }',
      '      var bubble = document.createElement("div");',
      '      bubble.className = "speaker-bubble";',
      '      var nameEl = document.createElement("span");',
      '      nameEl.className = "speaker-name";',
      '      nameEl.style.color = speakerData.color;',
      '      nameEl.textContent = speakerData.name;',
      '      var textEl = document.createElement("div");',
      '      textEl.className = "speaker-text";',
      '      textEl.textContent = text;',
      '      bubble.appendChild(nameEl);',
      '      bubble.appendChild(textEl);',
      '      wrapper.appendChild(bubble);',
      '      storyEl.appendChild(wrapper);',
      '      lastSpeaker = effectiveSpeaker;',
      '    } else if (speakerData && effectiveSpeaker === lastSpeaker) {',
      '      // Same speaker continues — indent, no duplicate portrait',
      '      var p = document.createElement("div");',
      '      p.className = "speaker-continued";',
      '      p.textContent = text;',
      '      storyEl.appendChild(p);',
      '    } else {',
      '      // Narrative / no speaker',
      '      var p = document.createElement("div");',
      '      p.className = "passage";',
      '      p.textContent = text;',
      '      storyEl.appendChild(p);',
      '      // Long non-dialogue text resets speaker context',
      '      if (!hasQuotes(text) && text.replace(/<[^>]+>/g, "").length > 60) lastSpeaker = null;',
      '    }',
      '  }',
      '',
      '  if (story.currentChoices.length > 0) {',
      '    var choicesDiv = document.createElement("div");',
      '    choicesDiv.className = "choices";',
      '    story.currentChoices.forEach(function(choice, i) {',
      '      var btn = document.createElement("button");',
      '      btn.className = "choice";',
      '      btn.textContent = choice.text;',
      '      btn.addEventListener("click", function() {',
      '        story.ChooseChoiceIndex(i);',
      '        render();',
      '        window.scrollTo(0, document.body.scrollHeight);',
      '      });',
      '      choicesDiv.appendChild(btn);',
      '    });',
      '    storyEl.appendChild(choicesDiv);',
      '  } else {',
      '    var endDiv = document.createElement("div");',
      '    endDiv.className = "end";',
      '    var endH = document.createElement("h3"); endH.textContent = "THE END"; var endP = document.createElement("p"); endP.textContent = "Story complete."; endDiv.appendChild(endH); endDiv.appendChild(endP);',
      '    storyEl.appendChild(endDiv);',
      '  }',
      '}',
      '<\/script>',
      '</body></html>'
    ].join('\n');
  }

  // ============================================================
  // Knot List
  // ============================================================

  function populateTagFilter() {
    var select = document.getElementById('knot-tag-filter');
    if (!select) return;
    var currentVal = select.value;
    var allTags = collectAllTags(state.parsedData);

    // Group by prefix
    var prefixGroups = {};
    allTags.forEach(function (t) {
      var prefix = t.indexOf(':') > 0 ? t.substring(0, t.indexOf(':')).trim() : 'Other';
      if (!prefixGroups[prefix]) prefixGroups[prefix] = [];
      prefixGroups[prefix].push(t);
    });

    var html = '<option value="">All tags</option>';
    Object.keys(prefixGroups).sort().forEach(function (prefix) {
      prefixGroups[prefix].forEach(function (tag) {
        html += '<option value="' + tag.replace(/"/g, '&quot;') + '"' +
          (tag === currentVal ? ' selected' : '') + '>' + tag + '</option>';
      });
    });
    select.innerHTML = html;
  }

  function renderKnotList() {
    if (!state.parsedData || !state.parsedData.knots) {
      dom.knotList.innerHTML = '';
      dom.knotCount.textContent = '0';
      return;
    }

    var knots = state.parsedData.knots;
    var names = Object.keys(knots).sort();
    var filter = state.knotListFilter;

    // Use toolbar filter types (activeTypes from state)
    var filtered = names.filter(function (name) {
      var knot = knots[name];
      var type = knot.type || 'utility';
      if (!state.activeTypes.has(type)) return false;
      if (filter && name.toLowerCase().indexOf(filter) === -1) return false;
      if (state.tagFilter) {
        var hasTag = (knot.tags || []).some(function(t) {
          return t === state.tagFilter;
        });
        if (!hasTag) return false;
      }
      return true;
    });

    dom.knotCount.textContent = filtered.length;

    function renderKnotItem(name, knot) {
      var type = knot.type || 'utility';
      var choiceCount = (knot.choices || []).length;
      var selected = (state.selectedKnot === name) ? ' selected' : '';
      var displayName = getKnotMeta(knot, 'DISPLAY_NAME');
      var knotStatus = getKnotMeta(knot, 'STATUS');
      var itemHtml = '<li class="knot-item' + selected + '" data-knot="' + name + '" tabindex="0" role="option">';
      itemHtml += '<span class="knot-item-name">' + escapeHtml(displayName || name) + '</span>';
      if (knotStatus) {
        itemHtml += '<span class="knot-status-badge status-' + knotStatus.toLowerCase().replace(/\s+/g, '-') + '">' + escapeHtml(knotStatus) + '</span>';
      }
      itemHtml += '<span class="knot-item-type type-' + type + '">' + getTypeDisplayName(type) + '</span>';
      if (choiceCount > 0) {
        itemHtml += '<span class="knot-item-choices">' + choiceCount + '</span>';
      }
      itemHtml += '</li>';
      return itemHtml;
    }

    // Build groups map
    var groupsMap = {};
    var ungrouped = [];
    filtered.forEach(function (name) {
      var knot = knots[name];
      var group = getKnotMeta(knot, 'GROUP');
      if (group) {
        if (!groupsMap[group]) groupsMap[group] = [];
        groupsMap[group].push(name);
      } else {
        ungrouped.push(name);
      }
    });
    var groupNames = Object.keys(groupsMap).sort();

    var html = '';
    var hasGroups = groupNames.length > 0;

    if (hasGroups) {
      groupNames.forEach(function (gName) {
        html += '<li class="knot-group-header" data-group="' + escapeHtml(gName) + '">' +
          '<span class="knot-group-toggle">&#9662;</span> ' + escapeHtml(gName) +
          '<span class="knot-group-count">' + groupsMap[gName].length + '</span></li>';
        groupsMap[gName].forEach(function (name) {
          html += renderKnotItem(name, knots[name]);
        });
      });
      if (ungrouped.length > 0) {
        html += '<li class="knot-group-header" data-group="__ungrouped__">' +
          '<span class="knot-group-toggle">&#9662;</span> Ungrouped' +
          '<span class="knot-group-count">' + ungrouped.length + '</span></li>';
        ungrouped.forEach(function (name) {
          html += renderKnotItem(name, knots[name]);
        });
      }
    } else {
      filtered.forEach(function (name) {
        html += renderKnotItem(name, knots[name]);
      });
    }

    dom.knotList.innerHTML = html;

    // Bind group header collapse/expand
    dom.knotList.querySelectorAll('.knot-group-header').forEach(function (header) {
      header.addEventListener('click', function () {
        var toggle = header.querySelector('.knot-group-toggle');
        var collapsed = toggle.textContent === '\u25B8';
        toggle.textContent = collapsed ? '\u25BE' : '\u25B8';
        var next = header.nextElementSibling;
        while (next && !next.classList.contains('knot-group-header')) {
          next.style.display = collapsed ? '' : 'none';
          next = next.nextElementSibling;
        }
      });
    });

    // Bind click and keyboard handlers
    dom.knotList.querySelectorAll('.knot-item').forEach(function (item) {
      item.addEventListener('click', function () {
        var knotName = item.getAttribute('data-knot');
        selectKnot(knotName);
      });
      item.addEventListener('keydown', function (e) {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          selectKnot(item.getAttribute('data-knot'));
        } else if (e.key === 'ArrowDown') {
          e.preventDefault();
          var next = item.nextElementSibling;
          while (next && next.classList.contains('knot-group-header')) next = next.nextElementSibling;
          if (next) next.focus();
        } else if (e.key === 'ArrowUp') {
          e.preventDefault();
          var prev = item.previousElementSibling;
          while (prev && prev.classList.contains('knot-group-header')) prev = prev.previousElementSibling;
          if (prev) prev.focus();
        }
      });
    });
  }

  // ============================================================
  // Inspector
  // ============================================================

  function selectKnot(name) {
    state.selectedKnot = name;

    // Update knot list highlight
    dom.knotList.querySelectorAll('.knot-item').forEach(function (item) {
      item.classList.toggle('selected', item.getAttribute('data-knot') === name);
    });

    // Center graph
    if (window.storyGraph) {
      window.storyGraph.centerOnKnot(name);
    }

    // Show inspector
    showKnotInspector(name);
  }

  // Select without animated zoom (used after re-render to avoid visual flicker)
  function selectKnotQuiet(name) {
    state.selectedKnot = name;

    dom.knotList.querySelectorAll('.knot-item').forEach(function (item) {
      item.classList.toggle('selected', item.getAttribute('data-knot') === name);
    });

    if (window.storyGraph) {
      window.storyGraph.centerOnKnot(name, true);
    }

    showKnotInspector(name);
  }

  // ============================================================
  // Multi-Selection Inspector
  // ============================================================

  function showMultiInspector(names) {
    state.selectedKnot = null;

    // Switch to inspector tab
    dom.panelTabs.forEach(function (t) { t.classList.remove('active'); });
    dom.panelTabs[0].classList.add('active');
    dom.tabInspector.hidden = false;
    dom.tabCharacters.hidden = true;
    var tabSystems = document.getElementById('tab-systems');
    if (tabSystems) tabSystems.hidden = true;

    dom.inspectorEmpty.style.display = 'none';
    dom.inspectorKnot.hidden = true;
    if (dom.inspectorEdge) dom.inspectorEdge.hidden = true;

    var multiPanel = document.getElementById('inspector-multi');
    if (!multiPanel) return;
    multiPanel.hidden = false;

    // Update count
    var countEl = document.getElementById('multi-count');
    if (countEl) countEl.textContent = names.length + ' knots selected';

    // Render list
    var listEl = document.getElementById('multi-list');
    if (listEl) {
      var html = '';
      names.forEach(function (n) {
        var knot = state.parsedData && state.parsedData.knots[n];
        var type = knot ? (knot.type || 'plot') : 'plot';
        html += '<li class="knot-item" data-knot="' + escapeHtml(n) + '">' +
          '<span class="knot-item-name">' + escapeHtml(n) + '</span>' +
          '<span class="knot-item-type type-' + type + '">' + type + '</span></li>';
      });
      listEl.innerHTML = html;

      // Click on item in list -> center on it
      listEl.querySelectorAll('.knot-item').forEach(function (item) {
        item.addEventListener('click', function () {
          var kn = item.getAttribute('data-knot');
          if (window.storyGraph) window.storyGraph.centerOnKnot(kn);
        });
      });
    }

    // Store selected names for bulk actions
    multiPanel._selectedNames = names;
  }

  function showKnotInspector(name) {
    if (!state.parsedData || !state.parsedData.knots) return;
    var knot = state.parsedData.knots[name];
    if (!knot) return;

    // Hide multi panel if showing
    var multiPanel = document.getElementById('inspector-multi');
    if (multiPanel) multiPanel.hidden = true;

    state.selectedKnot = name;

    // Switch to inspector tab
    dom.panelTabs.forEach(function (t) { t.classList.remove('active'); });
    dom.panelTabs[0].classList.add('active');
    dom.tabInspector.hidden = false;
    dom.tabCharacters.hidden = true;

    dom.inspectorEmpty.style.display = 'none';
    dom.inspectorEdge.hidden = true;
    dom.inspectorKnot.hidden = false;

    // Name and type
    dom.inspectorName.textContent = name;
    var type = knot.type || 'utility';
    dom.inspectorType.textContent = getTypeDisplayName(type);
    dom.inspectorType.className = 'type-badge type-' + type;

    // Type override dropdown
    if (dom.inspectorTypeOverride) {
      var overrideTag = null;
      var knotTags = knot.tags || [];
      for (var ti = 0; ti < knotTags.length; ti++) {
        if (knotTags[ti].match(/^TYPE:\s*\w+$/i)) { overrideTag = knotTags[ti]; break; }
      }
      dom.inspectorTypeOverride.value = overrideTag ? overrideTag.replace(/^TYPE:\s*/i, '').toLowerCase() : '';
    }

    // Line number
    dom.inspectorLine.textContent = 'Line ' + (knot.line || knot.lineNumber || '?');

    // Display name
    var displayName = getKnotMeta(knot, 'DISPLAY_NAME');
    var displayNameEl = document.getElementById('inspector-display-name');
    if (displayNameEl) {
      displayNameEl.value = displayName || '';
      displayNameEl.placeholder = name;
    }

    // Status
    var status = getKnotMeta(knot, 'STATUS') || '';
    var statusEl = document.getElementById('inspector-status');
    if (statusEl) statusEl.value = status.toLowerCase();

    // Note
    var note = getKnotMeta(knot, 'NOTE') || '';
    var noteEl = document.getElementById('inspector-note');
    if (noteEl) noteEl.value = note;

    // Word count
    var wc = countKnotWords(knot);
    var readTime = Math.max(1, Math.round(wc / 200)); // ~200 wpm
    var wcEl = document.getElementById('inspector-word-count');
    if (wcEl) wcEl.textContent = wc + ' words (~' + readTime + ' min read)';

    // Mood tag
    var mood = getKnotMeta(knot, 'MOOD') || '';
    var moodEl = document.getElementById('inspector-mood');
    if (moodEl) moodEl.value = mood;

    // Media tag
    var media = getKnotMeta(knot, 'MEDIA') || '';
    var mediaEl = document.getElementById('inspector-media');
    if (mediaEl) mediaEl.value = media;

    // Group
    var group = getKnotMeta(knot, 'GROUP') || '';
    var groupEl = document.getElementById('inspector-group');
    if (groupEl) {
      groupEl.value = group;
      // Populate suggestions with existing groups
      var groupDl = document.getElementById('group-suggestions');
      if (groupDl) {
        var existingGroups = {};
        var allKnots = state.parsedData.knots;
        Object.keys(allKnots).forEach(function (n) {
          var g = getKnotMeta(allKnots[n], 'GROUP');
          if (g) existingGroups[g] = true;
        });
        groupDl.innerHTML = Object.keys(existingGroups).sort().map(function (g) {
          return '<option value="' + escapeHtml(g) + '">';
        }).join('');
      }
    }

    // Tags — filter out metadata tags, show as interactive chips
    var tags = (knot.tags || []).filter(function (t) { return !isMetadataTag(t); }).sort();
    if (tags.length > 0) {
      dom.inspectorTagsSection.style.display = '';
      dom.inspectorTags.innerHTML = tags.map(function (t) {
        return '<span class="tag-chip">' + escapeHtml(t) +
          '<button class="tag-remove" data-tag="' + escapeHtml(t) + '" title="Remove tag">&times;</button></span>';
      }).join('');
      dom.inspectorTags.querySelectorAll('.tag-remove').forEach(function (btn) {
        btn.addEventListener('click', function (e) {
          e.stopPropagation();
          pushUndo('remove tag "' + btn.getAttribute('data-tag') + '"');
          removeTagFromKnot(state.selectedKnot, btn.getAttribute('data-tag'));
          reprocessAfterEdit(state.selectedKnot);
        });
      });
    } else {
      dom.inspectorTagsSection.style.display = 'none';
    }

    // Content preview
    var content = Array.isArray(knot.content) ? knot.content.join('\n').trim() : (knot.content || '').trim();
    dom.inspectorContent.textContent = content.substring(0, 200);
    dom.inspectorContent.classList.remove('expanded');
    if (content.length > 200) {
      dom.inspectorExpand.hidden = false;
      dom.inspectorExpand.textContent = 'Show more';
      dom.inspectorContent.setAttribute('data-full', content);
    } else {
      dom.inspectorExpand.hidden = true;
    }

    // Choices
    var choices = knot.choices || [];
    if (choices.length > 0) {
      dom.inspectorChoicesSection.style.display = '';
      dom.inspectorChoiceCount.textContent = choices.length;
      dom.inspectorChoices.innerHTML = choices.map(function (c) {
        var html = '<li class="choice-item">';
        html += '<span class="choice-text">' + escapeHtml(c.text || '(no text)') + '</span>';
        if (c.target) {
          html += '<span class="choice-target" data-target="' + escapeHtml(c.target) + '">&rarr; ' + escapeHtml(c.target) + '</span>';
        }
        if (c.condition) {
          html += '<span class="choice-condition">if: ' + escapeHtml(c.condition) + '</span>';
        }
        html += '</li>';
        return html;
      }).join('');

      // Bind choice target clicks
      dom.inspectorChoices.querySelectorAll('.choice-target').forEach(function (el) {
        el.addEventListener('click', function () {
          var target = el.getAttribute('data-target');
          if (target) selectKnot(target);
        });
      });
    } else {
      dom.inspectorChoicesSection.style.display = '';
      dom.inspectorChoiceCount.textContent = '0';
      dom.inspectorChoices.innerHTML = '<li class="choice-item" style="color:var(--text-muted);font-style:italic">No choices</li>';
    }

    // Variables set
    var varsSet = knot.variables_set || [];
    if (varsSet.length > 0) {
      dom.inspectorVarsSetSection.style.display = '';
      dom.inspectorVarsSet.innerHTML = varsSet.map(function (v) {
        var varName = typeof v === 'string' ? v : (v.name || v);
        return '<li class="var-item"><span class="var-name">' + escapeHtml(String(varName)) + '</span></li>';
      }).join('');
    } else {
      dom.inspectorVarsSetSection.style.display = 'none';
    }

    // Variables read
    var varsRead = knot.variables_read || [];
    if (varsRead.length > 0) {
      dom.inspectorVarsReadSection.style.display = '';
      dom.inspectorVarsRead.innerHTML = varsRead.map(function (v) {
        var varName = typeof v === 'string' ? v : (v.name || v);
        return '<li class="var-item"><span class="var-name">' + escapeHtml(String(varName)) + '</span></li>';
      }).join('');
    } else {
      dom.inspectorVarsReadSection.style.display = 'none';
    }

    // Incoming connections
    var incoming = findIncomingConnections(name);
    if (incoming.length > 0) {
      dom.inspectorIncomingSection.style.display = '';
      dom.inspectorIncomingCount.textContent = incoming.length;
      dom.inspectorIncoming.innerHTML = incoming.map(function (src) {
        return '<li class="connection-item" data-target="' + escapeHtml(src) + '">' + escapeHtml(src) + '</li>';
      }).join('');

      dom.inspectorIncoming.querySelectorAll('.connection-item').forEach(function (el) {
        el.addEventListener('click', function () {
          var target = el.getAttribute('data-target');
          if (target) selectKnot(target);
        });
      });
    } else {
      dom.inspectorIncomingSection.style.display = 'none';
    }

    // Validation issues for this knot
    var issues = [];
    if (state.validationResults) {
      (state.validationResults.errors || []).forEach(function (e) {
        if (e.knot === name) issues.push({ type: 'error', message: e.message || e.type });
      });
      (state.validationResults.warnings || []).forEach(function (w) {
        if (w.knot === name) issues.push({ type: 'warning', message: w.message || w.type });
      });
    }

    var issuesDetails = document.getElementById('inspector-issues-details');
    if (issues.length > 0) {
      if (issuesDetails) { issuesDetails.style.display = ''; issuesDetails.open = true; }
      dom.inspectorIssuesSection.style.display = '';
      dom.inspectorIssues.innerHTML = issues.map(function (issue) {
        var cls = issue.type === 'error' ? 'issue-error' : 'issue-warning';
        var icon = issue.type === 'error' ? '\u2716' : '\u26A0';
        return '<li class="issue-item ' + cls + '">' +
          '<span class="issue-icon">' + icon + '</span>' +
          '<span class="issue-message">' + escapeHtml(issue.message) + '</span>' +
          '</li>';
      }).join('');
    } else {
      if (issuesDetails) issuesDetails.style.display = 'none';
      dom.inspectorIssuesSection.style.display = 'none';
    }

    // Update knot list selection
    dom.knotList.querySelectorAll('.knot-item').forEach(function (item) {
      item.classList.toggle('selected', item.getAttribute('data-knot') === name);
    });
  }

  function showEdgeInspector(edgeData) {
    dom.inspectorEmpty.style.display = 'none';
    dom.inspectorKnot.hidden = true;
    dom.inspectorEdge.hidden = false;

    dom.edgeSource.textContent = edgeData.source || '';
    dom.edgeSource.onclick = function () { selectKnot(edgeData.source); };

    dom.edgeTarget.textContent = edgeData.target || '';
    dom.edgeTarget.onclick = function () { selectKnot(edgeData.target); };

    if (edgeData.choiceText) {
      dom.edgeTextSection.style.display = '';
      dom.edgeText.textContent = edgeData.choiceText;
    } else {
      dom.edgeTextSection.style.display = 'none';
    }

    if (edgeData.condition) {
      dom.edgeConditionSection.style.display = '';
      dom.edgeCondition.textContent = edgeData.condition;
    } else {
      dom.edgeConditionSection.style.display = 'none';
    }
  }

  function clearInspector() {
    state.selectedKnot = null;
    dom.inspectorEmpty.style.display = '';
    dom.inspectorKnot.hidden = true;
    dom.inspectorEdge.hidden = true;
    var multiPanel = document.getElementById('inspector-multi');
    if (multiPanel) multiPanel.hidden = true;

    dom.knotList.querySelectorAll('.knot-item').forEach(function (item) {
      item.classList.remove('selected');
    });
  }

  function findIncomingConnections(knotName) {
    if (!state.parsedData || !state.parsedData.knots) return [];
    var knots = state.parsedData.knots;
    var incoming = [];

    Object.keys(knots).forEach(function (name) {
      if (name === knotName) return;
      var knot = knots[name];

      var hasChoice = (knot.choices || []).some(function (c) { return c.target === knotName; });
      var hasDivert = (knot.diverts || []).indexOf(knotName) !== -1;

      if (hasChoice || hasDivert) {
        incoming.push(name);
      }
    });

    return incoming;
  }

  // ============================================================
  // Characters Panel
  // ============================================================

  function renderCharacters() {
    if (!state.parsedData || !state.parsedData.knots) {
      dom.charactersEmpty.style.display = '';
      dom.charactersList.innerHTML = '';
      return;
    }

    var knots = state.parsedData.knots;
    var variables = state.parsedData.variables || {};

    // Build character data — auto-discover from story content
    var characters = {};

    function ensureChar(name) {
      var cap = name.charAt(0).toUpperCase() + name.slice(1).toLowerCase();
      if (!characters[cap]) characters[cap] = { name: cap, relationship: null, knots: [] };
      return cap;
    }

    // 1. Discover from CHARACTER: tags on knots
    Object.keys(knots).forEach(function (knotName) {
      var tags = knots[knotName].tags || [];
      tags.forEach(function (tag) {
        var match = tag.match(/^CHARACTER:\s*(.+)$/i);
        if (match) ensureChar(match[1].trim());
      });
    });

    // 2. Discover from relationship/trust variables (relationship_X, trust_X)
    Object.keys(variables).forEach(function (varName) {
      var match = varName.match(/^(?:relationship|trust|loyalty|rep)_(\w+)$/i);
      if (match) {
        var cap = ensureChar(match[1]);
        characters[cap].relationship = variables[varName];
      }
    });

    // 3. Include manually-added KNOWN_CHARACTERS
    KNOWN_CHARACTERS.forEach(function (charName) {
      ensureChar(charName);
    });

    // 4. Include characters from state.characters (user-created via form)
    (state.characters || []).forEach(function (ch) {
      if (ch.name) ensureChar(ch.name);
    });

    // Scan knots for character mentions
    Object.keys(knots).forEach(function (knotName) {
      var rawContent = knots[knotName].content;
      var content = (Array.isArray(rawContent) ? rawContent.join('\n') : (rawContent || '')).toLowerCase();
      Object.keys(characters).forEach(function (charName) {
        if (content.indexOf(charName.toLowerCase()) !== -1) {
          characters[charName].knots.push(knotName);
        }
      });
    });

    // Filter to characters that actually appear in this story
    var activeCharacters = Object.values(characters).filter(function (c) {
      return c.knots.length > 0 || c.relationship !== null;
    });

    if (activeCharacters.length === 0) {
      dom.charactersEmpty.style.display = '';
      dom.charactersList.innerHTML = '';
      return;
    }

    dom.charactersEmpty.style.display = 'none';

    var html = '';
    activeCharacters.sort(function (a, b) { return a.name.localeCompare(b.name); });

    activeCharacters.forEach(function (char) {
      html += '<div class="character-card">';
      html += '<div class="character-card-header">';

      // Show portrait thumbnail if available
      var portraitSrc = getCharacterPortrait(char.name);
      if (portraitSrc) {
        html += '<img class="character-card-portrait" src="../' + escapeHtml(portraitSrc) + '" alt="" onerror="this.style.display=\'none\'">';
      }

      html += '<span class="character-name">' + escapeHtml(char.name) + '</span>';
      if (char.relationship !== null && char.relationship !== undefined) {
        var relVal = typeof char.relationship === 'object' ? char.relationship.initial : char.relationship;
        html += '<span class="character-relationship">rel: ' + relVal + '</span>';
      }
      html += '</div>';

      if (char.knots.length > 0) {
        html += '<div class="character-knots">';
        // Show up to 10 knots
        var displayKnots = char.knots.slice(0, 10);
        displayKnots.forEach(function (knotName) {
          html += '<span class="character-knot-link" data-knot="' + escapeHtml(knotName) + '">' + escapeHtml(knotName) + '</span>';
        });
        if (char.knots.length > 10) {
          html += '<span class="character-knot-link" style="cursor:default;color:var(--text-muted)">+' + (char.knots.length - 10) + ' more</span>';
        }
        html += '</div>';
      }

      html += '</div>';
    });

    dom.charactersList.innerHTML = html;

    // Bind clicks
    dom.charactersList.querySelectorAll('.character-knot-link[data-knot]').forEach(function (el) {
      el.addEventListener('click', function () {
        var knotName = el.getAttribute('data-knot');
        if (knotName) selectKnot(knotName);
      });
    });
  }

  // ============================================================
  // Validation Panel
  // ============================================================

  function renderValidation() {
    var errors = (state.validationResults && state.validationResults.errors) || [];
    var warnings = (state.validationResults && state.validationResults.warnings) || [];

    dom.errorCount.textContent = errors.length;
    dom.warningCount.textContent = warnings.length;

    // Summary text
    if (errors.length === 0 && warnings.length === 0) {
      dom.validationSummary.textContent = 'No issues found \u2713';
      dom.validationSummary.className = 'validation-summary all-good';
    } else {
      var parts = [];
      if (errors.length > 0) parts.push(errors.length + ' error' + (errors.length !== 1 ? 's' : ''));
      if (warnings.length > 0) parts.push(warnings.length + ' warning' + (warnings.length !== 1 ? 's' : ''));
      dom.validationSummary.textContent = parts.join(', ');
      dom.validationSummary.className = 'validation-summary ' + (errors.length > 0 ? 'has-errors' : 'has-warnings');
    }

    // Errors list
    dom.validationErrors.innerHTML = errors.map(function (err) {
      return '<li class="validation-item validation-item-error" data-knot="' + escapeHtml(err.knot || '') + '">' +
        '<span class="validation-item-icon">\u2716</span>' +
        '<span class="validation-item-knot">' + escapeHtml(err.knot || 'global') + '</span>' +
        '<span class="validation-item-message">' + escapeHtml(err.friendlyMessage || err.message || err.type || 'Error') + '</span>' +
        '<span class="validation-item-type">' + escapeHtml(err.type || '') + '</span>' +
        '</li>';
    }).join('');

    // Warnings list
    dom.validationWarnings.innerHTML = warnings.map(function (warn) {
      return '<li class="validation-item validation-item-warning" data-knot="' + escapeHtml(warn.knot || '') + '">' +
        '<span class="validation-item-icon">\u26A0</span>' +
        '<span class="validation-item-knot">' + escapeHtml(warn.knot || 'global') + '</span>' +
        '<span class="validation-item-message">' + escapeHtml(warn.friendlyMessage || warn.message || warn.type || 'Warning') + '</span>' +
        '<span class="validation-item-type">' + escapeHtml(warn.type || '') + '</span>' +
        '</li>';
    }).join('');

    // Bind click navigation
    dom.validationErrors.querySelectorAll('.validation-item[data-knot]').forEach(bindValidationItemClick);
    dom.validationWarnings.querySelectorAll('.validation-item[data-knot]').forEach(bindValidationItemClick);

    renderSuggestions();
  }

  function bindValidationItemClick(item) {
    item.addEventListener('click', function () {
      var knotName = item.getAttribute('data-knot');
      if (knotName) selectKnot(knotName);
    });
  }

  // ============================================================
  // Type Filtering
  // ============================================================

  function updateTypeFilter() {
    var types = [];
    dom.filterMenu.querySelectorAll('input[data-type]').forEach(function (cb) {
      if (cb.checked) types.push(cb.getAttribute('data-type'));
    });

    state.activeTypes = new Set(types);

    if (window.storyGraph) {
      window.storyGraph.filterByType(types);
    }

    renderKnotList();
  }

  // ============================================================
  // Utility
  // ============================================================

  function getKnotSource(name) {
    if (!state.parsedData || !state.parsedData.knots) return '';
    var knot = state.parsedData.knots[name];
    if (!knot) return '';
    if (knot.rawSource) return knot.rawSource;
    return Array.isArray(knot.content) ? knot.content.join('\n') : (knot.content || '');
  }

  var escapeHtml = window.TSCore ? window.TSCore.escapeHtml : function (str) {
    var div = document.createElement('div');
    div.textContent = str;
    return div.innerHTML;
  };

  // ============================================================
  // Graph ready callback
  // ============================================================

  function onGraphReady() {
    // Graph has finished rendering — any post-render tasks go here
  }

  // ============================================================
  // Source Rebuilder
  // ============================================================

  function rebuildSource() {
    if (!state.parsedData) return;

    // Surgical approach: replace only modified knots in the original source.
    // This preserves comments, blank lines, formatting, and variable order.
    var sourceLines = state.rawSource.split('\n');
    var knots = state.parsedData.knots || {};
    var knotNames = Object.keys(knots);

    // Build a list of knots sorted by line number (descending) so we can
    // splice from bottom to top without invalidating line indices.
    var modifiedKnots = [];
    knotNames.forEach(function (name) {
      var knot = knots[name];
      if (knot._modified && knot.line) {
        modifiedKnots.push(knot);
      }
    });

    if (modifiedKnots.length === 0) return; // nothing changed

    // Sort descending by line number so splicing from bottom doesn't shift upper lines
    modifiedKnots.sort(function (a, b) { return b.line - a.line; });

    modifiedKnots.forEach(function (knot) {
      var startIdx = knot.line - 1; // 0-based index of the === header line

      // Find end of this knot: next === line or end of file
      var endIdx = sourceLines.length;
      for (var i = startIdx + 1; i < sourceLines.length; i++) {
        if (sourceLines[i].match(/^===\s*\w+\s*===\s*$/)) {
          // Walk back over any trailing blank lines before the next knot header
          endIdx = i;
          while (endIdx > startIdx + 1 && sourceLines[endIdx - 1].trim() === '') {
            endIdx--;
          }
          break;
        }
      }

      // Replace the old knot lines with the new rawSource
      var newLines = knot.rawSource.split('\n');
      // Remove trailing empty lines from newLines (we'll add one separator)
      while (newLines.length > 0 && newLines[newLines.length - 1].trim() === '') {
        newLines.pop();
      }

      sourceLines.splice(startIdx, endIdx - startIdx, newLines.join('\n'));
    });

    state.rawSource = sourceLines.join('\n');

    // Clear modified flags
    knotNames.forEach(function (name) {
      delete knots[name]._modified;
    });
  }

  function reprocessAfterEdit(preserveSelection) {
    var selectedBefore = preserveSelection || state.selectedKnot;
    rebuildSource();

    // Re-parse
    if (typeof window.parseInk === 'function') {
      state.parsedData = window.parseInk(state.rawSource);
    }

    // Re-validate
    if (typeof window.validateStory === 'function') {
      state.validationResults = window.validateStory(state.parsedData);
    }

    // Re-render graph (preserve positions)
    if (window.storyGraph) {
      window.storyGraph.render(state.parsedData, state.validationResults);
    }

    // Update UI
    renderKnotList();
    populateTagFilter();
    renderCharacters();
    renderValidation();

    // Mark modified for export tracking
    if (selectedBefore && window.storyExport && window.storyExport.markModified) {
      window.storyExport.markModified(selectedBefore);
    }

    // Restore selection (without animation since graph just re-rendered)
    if (selectedBefore && state.parsedData.knots && state.parsedData.knots[selectedBefore]) {
      selectKnotQuiet(selectedBefore);
    }

    // Mark dirty and auto-save
    isDirty = true;
    autoSave();

    // Notify modules
    if (window.TSCore) window.TSCore.emit('story:edited', selectedBefore);
  }

  // ============================================================
  // Editing Events Binding
  // ============================================================

  function bindEditingEvents() {
    // Ctrl+Z for undo, Ctrl+Y / Ctrl+Shift+Z for redo, ? for shortcuts
    document.addEventListener('keydown', function (e) {
      if (e.target.tagName === 'TEXTAREA' || e.target.tagName === 'INPUT') return;
      if ((e.ctrlKey || e.metaKey) && e.key === 'z' && !e.shiftKey) {
        e.preventDefault();
        undo();
      } else if ((e.ctrlKey || e.metaKey) && (e.key === 'y' || (e.key === 'z' && e.shiftKey))) {
        e.preventDefault();
        redo();
      } else if (e.key === '?' || (e.shiftKey && e.key === '/')) {
        e.preventDefault();
        toggleShortcutsModal();
      }
    });

    // Undo/redo toolbar buttons
    var btnUndo = document.getElementById('btn-undo');
    var btnRedo = document.getElementById('btn-redo');
    if (btnUndo) btnUndo.addEventListener('click', undo);
    if (btnRedo) btnRedo.addEventListener('click', redo);
    updateUndoRedoButtons();

    // Font size controls
    var btnFontUp = document.getElementById('btn-font-up');
    var btnFontDown = document.getElementById('btn-font-down');
    if (btnFontUp) {
      btnFontUp.addEventListener('click', function () {
        if (fontSize < 24) { fontSize++; applyFontSize(); }
      });
    }
    if (btnFontDown) {
      btnFontDown.addEventListener('click', function () {
        if (fontSize > 9) { fontSize--; applyFontSize(); }
      });
    }
    applyFontSize();

    // Panel collapse buttons
    var btnCollapseLeft = document.getElementById('btn-collapse-left');
    if (btnCollapseLeft) {
      btnCollapseLeft.addEventListener('click', function () {
        var panel = document.getElementById('knot-panel');
        panel.classList.toggle('collapsed');
        // Flip arrow direction
        var svg = btnCollapseLeft.querySelector('svg path');
        if (panel.classList.contains('collapsed')) {
          svg.setAttribute('d', 'M5 2l5 5-5 5V2z'); // right arrow
        } else {
          svg.setAttribute('d', 'M9 2L4 7l5 5V2z'); // left arrow
        }
        // Notify cytoscape to resize
        var graphCy = window.storyGraph && window.storyGraph.getCy();
        if (graphCy) setTimeout(function () { graphCy.resize(); }, 250);
      });
    }

    var btnCollapseRight = document.getElementById('btn-collapse-right');
    if (btnCollapseRight) {
      btnCollapseRight.addEventListener('click', function () {
        var panel = document.getElementById('right-panel');
        panel.classList.toggle('collapsed');
        var svg = btnCollapseRight.querySelector('svg path');
        if (panel.classList.contains('collapsed')) {
          svg.setAttribute('d', 'M9 2L4 7l5 5V2z'); // left arrow
        } else {
          svg.setAttribute('d', 'M5 2l5 5-5 5V2z'); // right arrow
        }
        var graphCy = window.storyGraph && window.storyGraph.getCy();
        if (graphCy) setTimeout(function () { graphCy.resize(); }, 250);
      });
    }

    // --- View Mode System ---
    initViewModes();

    // Theme picker
    var btnTheme = document.getElementById('btn-theme');
    var themePicker = document.getElementById('theme-picker');
    if (btnTheme && themePicker) {
      btnTheme.addEventListener('click', function (e) {
        e.stopPropagation();
        themePicker.hidden = !themePicker.hidden;
      });
      themePicker.addEventListener('click', function (e) {
        var item = e.target.closest('.theme-picker-item');
        if (item) {
          setTheme(item.getAttribute('data-theme'));
          themePicker.hidden = true;
        }
      });
      // Close picker on outside click
      document.addEventListener('click', function (e) {
        if (!themePicker.hidden && !btnTheme.contains(e.target) && !themePicker.contains(e.target)) {
          themePicker.hidden = true;
        }
      });
    }

    // Graph export PNG
    var btnExportPng = document.getElementById('btn-export-png');
    if (btnExportPng) {
      btnExportPng.addEventListener('click', function () {
        if (window.storyGraph && window.storyGraph.exportPng) {
          window.storyGraph.exportPng();
          showToast('Graph exported as PNG');
        }
      });
    }

    // Story statistics
    var btnStats = document.getElementById('btn-stats');
    if (btnStats) {
      btnStats.addEventListener('click', showStoryStats);
    }
    var statsClose = document.getElementById('stats-close');
    if (statsClose) {
      statsClose.addEventListener('click', function () {
        document.getElementById('stats-modal').hidden = true;
      });
      var statsBackdrop = document.getElementById('stats-modal').querySelector('.node-editor-backdrop');
      if (statsBackdrop) statsBackdrop.addEventListener('click', function () {
        document.getElementById('stats-modal').hidden = true;
      });
    }


    // Drag-and-drop .ink file loading
    var dropTarget = document.getElementById('graph-container');
    if (dropTarget) {
      dropTarget.addEventListener('dragover', function (e) {
        e.preventDefault();
        e.dataTransfer.dropEffect = 'copy';
        dropTarget.classList.add('drag-over');
      });
      dropTarget.addEventListener('dragleave', function (e) {
        if (!dropTarget.contains(e.relatedTarget)) {
          dropTarget.classList.remove('drag-over');
        }
      });
      dropTarget.addEventListener('drop', function (e) {
        e.preventDefault();
        dropTarget.classList.remove('drag-over');
        var files = e.dataTransfer.files;
        if (files.length > 0) {
          var file = files[0];
          if (file.name.match(/\.(ink|txt)$/i)) {
            if (isDirty) {
              showConfirmDialog('Load New File', 'You have unsaved changes. Load "' + file.name + '" anyway?', '', function () {
                loadFile(file);
              });
            } else {
              loadFile(file);
            }
          } else {
            showToast('Please drop an .ink or .txt file');
          }
        }
      });
    }

    // Auto-save recovery check on init
    var saved = getAutoSave();
    if (saved && saved.rawSource && !state.rawSource) {
      var age = Date.now() - saved.savedAt;
      var ageMin = Math.max(0, Math.round(age / 60000));
      var ageStr = ageMin === 0 ? 'just now' : ageMin < 60 ? ageMin + ' min ago' : Math.round(ageMin / 60) + 'h ago';
      showConfirmDialog(
        'Recover Auto-Save',
        'Found auto-saved work: "' + (saved.fileName || 'untitled') + '" (' + ageStr + '). Restore it?',
        '',
        function () {
          state.fileName = saved.fileName || 'recovered.ink';
          processSource(saved.rawSource);
          showToast('Restored auto-saved work');
        }
      );
    }

    // Render recent files in empty state
    renderRecentFiles();

    // Undo toast dismiss
    var toastDismiss = document.getElementById('undo-toast-dismiss');
    if (toastDismiss) {
      toastDismiss.addEventListener('click', function () {
        document.getElementById('undo-toast').hidden = true;
      });
    }

    // --- Add Knot button (toolbar) ---
    var btnAddKnot = document.getElementById('btn-add-knot');
    if (btnAddKnot) {
      btnAddKnot.addEventListener('click', function () {
        openAddKnotModal();
      });
    }

    // --- Edit Knot button (inspector) ---
    var btnEditKnot = document.getElementById('btn-edit-knot');
    if (btnEditKnot) {
      btnEditKnot.addEventListener('click', function () {
        if (state.selectedKnot) openNodeEditor(state.selectedKnot);
      });
    }

    // --- Delete Knot button (inspector) ---
    var btnDeleteKnot = document.getElementById('btn-delete-knot');
    if (btnDeleteKnot) {
      btnDeleteKnot.addEventListener('click', function () {
        if (state.selectedKnot) deleteKnotWithConfirm(state.selectedKnot);
      });
    }

    // --- Path highlight buttons ---
    var btnShowPaths = document.getElementById('btn-show-paths');
    if (btnShowPaths) {
      btnShowPaths.addEventListener('click', function () {
        if (state.selectedKnot && window.storyGraph && window.storyGraph.highlightReachableFrom) {
          var reachable = window.storyGraph.highlightReachableFrom(state.selectedKnot);
          if (reachable) showToast(reachable.length + ' reachable scene' + (reachable.length !== 1 ? 's' : '') + ' from "' + state.selectedKnot + '"');
        }
      });
    }
    var btnClearPaths = document.getElementById('btn-clear-paths');
    if (btnClearPaths) {
      btnClearPaths.addEventListener('click', function () {
        if (window.storyGraph && window.storyGraph.clearHighlights) {
          window.storyGraph.clearHighlights();
        }
      });
    }

    // --- Mood field ---
    var inspMood = document.getElementById('inspector-mood');
    if (inspMood) {
      inspMood.addEventListener('change', function () {
        if (!state.selectedKnot) return;
        pushUndo('change mood on "' + state.selectedKnot + '"');
        setKnotMeta(state.selectedKnot, 'MOOD', inspMood.value.trim());
        reprocessAfterEdit(state.selectedKnot);
      });
    }

    // --- Media field ---
    var inspMedia = document.getElementById('inspector-media');
    if (inspMedia) {
      inspMedia.addEventListener('change', function () {
        if (!state.selectedKnot) return;
        pushUndo('change media on "' + state.selectedKnot + '"');
        setKnotMeta(state.selectedKnot, 'MEDIA', inspMedia.value.trim());
        reprocessAfterEdit(state.selectedKnot);
      });
    }

    // --- Group field ---
    var inspGroup = document.getElementById('inspector-group');
    if (inspGroup) {
      inspGroup.addEventListener('change', function () {
        if (!state.selectedKnot) return;
        pushUndo('set group on "' + state.selectedKnot + '"');
        setKnotMeta(state.selectedKnot, 'GROUP', inspGroup.value.trim());
        reprocessAfterEdit(state.selectedKnot);
      });
    }

    // --- Duplicate Knot button (inspector) ---
    var btnDupKnot = document.getElementById('btn-duplicate-knot');
    if (btnDupKnot) {
      btnDupKnot.addEventListener('click', function () {
        if (state.selectedKnot) duplicateKnot(state.selectedKnot);
      });
    }

    // --- Metadata fields (display name, status, note) ---
    var inspDisplayName = document.getElementById('inspector-display-name');
    if (inspDisplayName) {
      inspDisplayName.addEventListener('change', function () {
        if (!state.selectedKnot) return;
        pushUndo('change display name of "' + state.selectedKnot + '"');
        setKnotMeta(state.selectedKnot, 'DISPLAY_NAME', inspDisplayName.value.trim());
        reprocessAfterEdit(state.selectedKnot);
      });
    }

    var inspStatus = document.getElementById('inspector-status');
    if (inspStatus) {
      inspStatus.addEventListener('change', function () {
        if (!state.selectedKnot) return;
        pushUndo('change status of "' + state.selectedKnot + '"');
        setKnotMeta(state.selectedKnot, 'STATUS', inspStatus.value);
        reprocessAfterEdit(state.selectedKnot);
      });
    }

    var inspNote = document.getElementById('inspector-note');
    if (inspNote) {
      inspNote.addEventListener('change', function () {
        if (!state.selectedKnot) return;
        pushUndo('change note on "' + state.selectedKnot + '"');
        setKnotMeta(state.selectedKnot, 'NOTE', inspNote.value.trim());
        reprocessAfterEdit(state.selectedKnot);
      });
    }

    // --- Type Override dropdown (inspector) ---
    if (dom.inspectorTypeOverride) {
      dom.inspectorTypeOverride.addEventListener('change', function () {
        if (!state.selectedKnot || !state.parsedData) return;
        var knot = state.parsedData.knots[state.selectedKnot];
        if (!knot) return;

        pushUndo('change type of "' + state.selectedKnot + '"');

        var newType = dom.inspectorTypeOverride.value;
        var rawLines = (knot.rawSource || '').split('\n');

        // Remove existing TYPE tag
        rawLines = rawLines.filter(function (line) {
          return !line.match(/^#\s*TYPE:\s*\w+/i);
        });

        // Insert new TYPE tag after the knot header if a type is selected
        if (newType) {
          // Find the === header line
          var headerIdx = 0;
          for (var i = 0; i < rawLines.length; i++) {
            if (rawLines[i].match(/^===\s*\w+\s*===\s*$/)) {
              headerIdx = i;
              break;
            }
          }
          rawLines.splice(headerIdx + 1, 0, '# TYPE: ' + newType);
        }

        knot.rawSource = rawLines.join('\n');
        knot._modified = true;
        reprocessAfterEdit(state.selectedKnot);
      });
    }

    // --- Add Choice button (inspector) ---
    var btnAddChoice = document.getElementById('btn-add-choice');
    if (btnAddChoice) {
      btnAddChoice.addEventListener('click', function () {
        if (state.selectedKnot) openAddChoiceInline(state.selectedKnot);
      });
    }

    // --- Add Variable Mutation button ---
    var btnAddVarMutation = document.getElementById('btn-add-var-mutation');
    if (btnAddVarMutation) {
      btnAddVarMutation.addEventListener('click', function () {
        if (state.selectedKnot) openAddVarMutationInline(state.selectedKnot);
      });
    }

    // --- Multi-select bulk actions ---
    var multiTypeApply = document.getElementById('multi-type-apply');
    if (multiTypeApply) {
      multiTypeApply.addEventListener('click', function () {
        var multiPanel = document.getElementById('inspector-multi');
        var typeSelect = document.getElementById('multi-type-select');
        if (!multiPanel || !typeSelect || !multiPanel._selectedNames) return;
        var newType = typeSelect.value;
        if (!newType) return;

        pushUndo('bulk set type to "' + newType + '"');

        multiPanel._selectedNames.forEach(function (knotName) {
          var knot = state.parsedData && state.parsedData.knots[knotName];
          if (!knot) return;

          var rawLines = (knot.rawSource || '').split('\n');
          // Remove existing TYPE tag
          rawLines = rawLines.filter(function (line) {
            return !line.match(/^#\s*TYPE:\s*\w+/i);
          });
          // Insert TYPE tag after header
          var headerIdx = 0;
          for (var i = 0; i < rawLines.length; i++) {
            if (rawLines[i].match(/^===\s*\w+\s*===\s*$/)) { headerIdx = i; break; }
          }
          rawLines.splice(headerIdx + 1, 0, '# TYPE: ' + newType);
          knot.rawSource = rawLines.join('\n');
          knot._modified = true;
        });

        reprocessAfterEdit();
        typeSelect.value = '';
        showToast('Set ' + multiPanel._selectedNames.length + ' knots to type "' + newType + '"');
      });
    }

    var multiDelete = document.getElementById('multi-delete');
    if (multiDelete) {
      multiDelete.addEventListener('click', function () {
        var multiPanel = document.getElementById('inspector-multi');
        if (!multiPanel || !multiPanel._selectedNames) return;
        var names = multiPanel._selectedNames;

        showConfirmDialog('Delete ' + names.length + ' Knots',
          'Delete ' + names.length + ' selected knots?',
          'This cannot be undone (use Ctrl+Z to undo).',
          function () {
            pushUndo('delete ' + names.length + ' knots');

            names.forEach(function (knotName) {
              var knot = state.parsedData && state.parsedData.knots[knotName];
              if (knot && knot.line) {
                var sourceLines = state.rawSource.split('\n');
                var startIdx = knot.line - 1;
                var endIdx = sourceLines.length;
                for (var i = startIdx + 1; i < sourceLines.length; i++) {
                  if (sourceLines[i].match(/^===\s*\w+\s*===\s*$/)) { endIdx = i; break; }
                }
                while (endIdx > startIdx && sourceLines[endIdx - 1].trim() === '') endIdx--;
                sourceLines.splice(startIdx, endIdx - startIdx);
                state.rawSource = sourceLines.join('\n');
              }
              delete state.parsedData.knots[knotName];
            });

            clearInspector();
            if (typeof window.parseInk === 'function') {
              state.parsedData = window.parseInk(state.rawSource);
            }
            if (typeof window.validateStory === 'function') {
              state.validationResults = window.validateStory(state.parsedData);
            }
            if (window.storyGraph) {
              window.storyGraph.render(state.parsedData, state.validationResults);
            }
            renderKnotList();
            renderCharacters();
            renderValidation();
            showToast('Deleted ' + names.length + ' knots');
          });
      });
    }

    // --- Bulk status apply ---
    var multiStatusApply = document.getElementById('multi-status-apply');
    if (multiStatusApply) {
      multiStatusApply.addEventListener('click', function () {
        var statusVal = document.getElementById('multi-status-select').value;
        if (!statusVal) return;
        var selected = window.storyGraph ? window.storyGraph.getSelectedNodes() : [];
        if (!selected || selected.length === 0) return;
        pushUndo('bulk set status on ' + selected.length + ' knots');
        selected.forEach(function (name) {
          setKnotMeta(name, 'STATUS', statusVal);
        });
        reprocessAfterEdit();
        showToast('Set status "' + statusVal + '" on ' + selected.length + ' knots');
      });
    }

    // --- Partial export (selected knots) ---
    var multiExport = document.getElementById('multi-export');
    if (multiExport) {
      multiExport.addEventListener('click', function () {
        var selected = window.storyGraph ? window.storyGraph.getSelectedNodes() : [];
        if (!selected || selected.length === 0) {
          showToast('Select knots first');
          return;
        }
        exportSelectedKnots(selected);
      });
    }

    // --- Node Editor Modal ---
    bindNodeEditorModal();

    // --- Add Knot Modal ---
    bindAddKnotModal();

    // --- Character Management ---
    bindCharacterEvents();

    // --- Context Menu ---
    bindContextMenu();

    // --- Drag-to-Connect ---
    bindDragConnect();
  }

  // ============================================================
  // Node Editor Modal
  // ============================================================

  // ============================================================
  // Structured Editor — Parse source into form fields
  // ============================================================

  function parseKnotForStructuredEdit(knot) {
    var source = '';
    if (knot.rawSource) {
      var srcLines = knot.rawSource.split('\n');
      if (srcLines[0].match(/^===\s*\w+\s*===\s*$/)) {
        source = srcLines.slice(1).join('\n');
      } else {
        source = knot.rawSource;
      }
    } else if (Array.isArray(knot.content)) {
      source = knot.content.join('\n');
    }

    var lines = source.split('\n');
    var narrative = [];
    var tags = [];
    var choices = [];
    var varMutations = [];

    for (var i = 0; i < lines.length; i++) {
      var line = lines[i];
      var trimmed = line.trim();

      // Tags
      if (trimmed.match(/^#\s+(.+)$/)) {
        tags.push(trimmed.replace(/^#\s+/, ''));
        continue;
      }

      // Variable mutations
      if (trimmed.match(/^~\s+/)) {
        varMutations.push(trimmed.replace(/^~\s+/, ''));
        continue;
      }

      // Choices
      var choiceMatch = trimmed.match(/^(\*|\+)\s*(.*)/);
      if (choiceMatch) {
        var sticky = choiceMatch[1] === '+';
        var rest = choiceMatch[2];
        var condition = '';
        var condMatch = rest.match(/^\{(.+?)\}\s*(.*)/);
        if (condMatch) {
          condition = condMatch[1].trim();
          rest = condMatch[2];
        }
        var text = '';
        var target = '';
        var bracketMatch = rest.match(/\[([^\]]*)\]\s*(.*)/);
        if (bracketMatch) {
          text = bracketMatch[1];
          var afterBracket = bracketMatch[2];
          var divertMatch = afterBracket.match(/->\s*(\w+)/);
          if (divertMatch) target = divertMatch[1];
        } else {
          var simpleDivert = rest.match(/(.*?)\s*->\s*(\w+)/);
          if (simpleDivert) {
            text = simpleDivert[1].trim();
            target = simpleDivert[2];
          } else {
            text = rest.trim();
          }
        }

        // Collect indented content lines following the choice
        var subContent = [];
        while (i + 1 < lines.length) {
          var nextLine = lines[i + 1];
          var nextTrimmed = nextLine.trim();
          if (nextTrimmed === '' || nextTrimmed.match(/^(\*|\+)\s/) || nextTrimmed.match(/^#\s/) || nextTrimmed.match(/^~\s/) || nextTrimmed.match(/^===/) || nextTrimmed.match(/^->/)) break;
          if (nextLine.match(/^\s+/) || nextLine.match(/^\t/)) {
            subContent.push(nextTrimmed);
            i++;
          } else {
            break;
          }
        }

        choices.push({
          text: text,
          target: target,
          condition: condition,
          sticky: sticky,
          subContent: subContent.join('\n')
        });
        continue;
      }

      // Track -> END or -> target diverts
      if (trimmed.match(/^->\s*END\s*$/)) {
        // Will be re-added by reconstructSourceFromForm if no choices
        continue;
      }
      if (trimmed.match(/^->\s*\w+/)) {
        continue;
      }

      // Comments — keep in narrative
      if (trimmed === '' || trimmed.match(/^\/\//)) {
        narrative.push(line);
        continue;
      }

      // Conditionals and regular narrative
      narrative.push(line);
    }

    // Trim trailing blank lines from narrative
    while (narrative.length > 0 && narrative[narrative.length - 1].trim() === '') {
      narrative.pop();
    }

    return {
      narrative: narrative.join('\n'),
      tags: tags,
      choices: choices,
      varMutations: varMutations
    };
  }

  function reconstructSourceFromForm(knotName) {
    var seNarrative = document.getElementById('se-narrative');
    var seTagsChips = document.getElementById('se-tags-chips');
    var choicesList = document.getElementById('se-choices-list');
    var varsList = document.getElementById('se-vars-list');

    var lines = [];

    // Tags
    if (seTagsChips) {
      seTagsChips.querySelectorAll('.tag-chip').forEach(function (chip) {
        var tag = chip.getAttribute('data-tag');
        if (tag) lines.push('# ' + tag);
      });
    }

    // Variable mutations
    if (varsList) {
      varsList.querySelectorAll('.se-var-row').forEach(function (row) {
        var varName = row.querySelector('.se-var-name');
        var op = row.querySelector('.se-var-op');
        var val = row.querySelector('.se-var-value');
        if (varName && varName.value && varName.value !== '__new__') {
          var ink = mutationToInk(varName.value, op ? op.value : 'set', val ? val.value.trim() : '');
          if (ink) lines.push('~ ' + ink);
        }
      });
    }

    // Narrative
    var narrativeText = seNarrative ? seNarrative.value : '';
    if (narrativeText.trim()) {
      if (lines.length > 0) lines.push('');
      lines.push(narrativeText);
    }

    // Choices
    if (choicesList) {
      var choiceRows = choicesList.querySelectorAll('.se-choice-row');
      if (choiceRows.length > 0 && narrativeText.trim()) lines.push('');
      choiceRows.forEach(function (row) {
        var text = row.querySelector('.se-choice-text').value.trim();
        var target = row.querySelector('.se-choice-target').value;
        var condVarEl = row.querySelector('.se-cond-var');
        var condOpEl = row.querySelector('.se-cond-op');
        var condValEl = row.querySelector('.se-cond-value');
        var condVal = '';
        if (condVarEl && condVarEl.value && condVarEl.value !== '__new__' && condOpEl && condOpEl.value) {
          condVal = conditionToInk(condVarEl.value, condOpEl.value, condValEl ? condValEl.value.trim() : '');
        }
        var sticky = row.querySelector('.se-choice-sticky');
        var isSticky = sticky && sticky.checked;
        var subContent = row.querySelector('.se-choice-subcontent');
        var subText = subContent ? subContent.value.trim() : '';

        var prefix = isSticky ? '+ ' : '* ';
        var choiceLine = prefix;
        if (condVal) choiceLine += '{' + condVal + '} ';
        choiceLine += '[' + text + ']';
        if (target) choiceLine += ' -> ' + target;
        lines.push(choiceLine);
        if (subText) {
          subText.split('\n').forEach(function (sl) {
            lines.push('  ' + sl);
          });
        }
      });
    }

    // If no choices were added, append -> END to prevent "ran out of content"
    var hasChoices = choicesList && choicesList.querySelectorAll('.se-choice-row').length > 0;
    if (!hasChoices) {
      lines.push('');
      lines.push('-> END');
    }

    return '=== ' + knotName + ' ===\n' + lines.join('\n');
  }

  function renderStructuredEditor(knotName, parsed) {
    var seNarrative = document.getElementById('se-narrative');
    var seTagsChips = document.getElementById('se-tags-chips');
    var seTagInput = document.getElementById('se-tag-input');
    var seChoicesList = document.getElementById('se-choices-list');
    var seVarsList = document.getElementById('se-vars-list');
    var seChoiceCount = document.getElementById('se-choice-count');

    if (seNarrative) seNarrative.value = parsed.narrative;
    if (seTagsChips) {
      seTagsChips.innerHTML = parsed.tags.filter(function(t) { return !isMetadataTag(t); }).sort().map(function (t) {
        return '<span class="tag-chip" data-tag="' + escapeHtml(t) + '">' + escapeHtml(t) +
          '<button class="tag-remove se-tag-remove" data-tag="' + escapeHtml(t) + '">&times;</button></span>';
      }).join('');
      // Bind remove
      seTagsChips.querySelectorAll('.se-tag-remove').forEach(function (btn) {
        btn.addEventListener('click', function () {
          var chip = btn.closest('.tag-chip');
          if (chip) chip.remove();
        });
      });
    }
    if (seTagInput) {
      // Populate suggestions on focus
      seTagInput.addEventListener('focus', function () {
        var dl = document.getElementById('se-tag-suggestions');
        if (!dl) return;
        var existing = [];
        seTagsChips.querySelectorAll('.tag-chip').forEach(function(c) { existing.push(c.getAttribute('data-tag')); });
        var existingSet = new Set(existing);
        dl.innerHTML = collectAllTags(state.parsedData)
          .filter(function(t) { return !existingSet.has(t); })
          .map(function(t) { return '<option value="' + escapeHtml(t) + '">'; })
          .join('');
      });
      // Add chip on Enter or datalist selection
      function addSeTagChip() {
        if (!seTagInput.value.trim()) return;
        var newTag = seTagInput.value.trim();
        var chip = document.createElement('span');
        chip.className = 'tag-chip';
        chip.setAttribute('data-tag', newTag);
        chip.innerHTML = escapeHtml(newTag) + '<button class="tag-remove se-tag-remove">&times;</button>';
        chip.querySelector('.se-tag-remove').addEventListener('click', function () { chip.remove(); });
        seTagsChips.appendChild(chip);
        seTagInput.value = '';
      }
      seTagInput.addEventListener('keydown', function (e) {
        if (e.key === 'Enter') {
          e.preventDefault();
          addSeTagChip();
        }
      });
      seTagInput.addEventListener('change', function () { addSeTagChip(); });
    }

    // Choices
    if (seChoicesList) {
      seChoicesList.innerHTML = '';
      parsed.choices.forEach(function (c, idx) {
        addChoiceRow(seChoicesList, c, knotName);
      });
      if (seChoiceCount) seChoiceCount.textContent = parsed.choices.length;
    }

    // Variable mutations
    if (seVarsList) {
      seVarsList.innerHTML = '';
      parsed.varMutations.forEach(function (v) {
        addVarMutationRow(seVarsList, v);
      });
    }
  }

  // --- Variable helpers for structured editor ---
  function getVariableOptions(selectedVar) {
    var vars = (state.parsedData && state.parsedData.variables) || {};
    var names = Object.keys(vars).sort();
    var html = '<option value="">— choose variable —</option>';

    var bools = [];
    var nums = [];
    var strings = [];
    names.forEach(function (n) {
      var v = vars[n];
      if (v.type === 'bool') bools.push(n);
      else if (v.type === 'number') nums.push(n);
      else strings.push(n);
    });

    if (bools.length > 0) {
      html += '<optgroup label="True/False">';
      bools.forEach(function (n) {
        html += '<option value="' + escapeHtml(n) + '"' + (n === selectedVar ? ' selected' : '') + '>' + escapeHtml(n) + '</option>';
      });
      html += '</optgroup>';
    }
    if (nums.length > 0) {
      html += '<optgroup label="Numbers">';
      nums.forEach(function (n) {
        html += '<option value="' + escapeHtml(n) + '"' + (n === selectedVar ? ' selected' : '') + '>' + escapeHtml(n) + '</option>';
      });
      html += '</optgroup>';
    }
    if (strings.length > 0) {
      html += '<optgroup label="Text">';
      strings.forEach(function (n) {
        html += '<option value="' + escapeHtml(n) + '"' + (n === selectedVar ? ' selected' : '') + '>' + escapeHtml(n) + '</option>';
      });
      html += '</optgroup>';
    }
    html += '<option value="__new__">+ Create new variable...</option>';
    return html;
  }

  function getVarType(varName) {
    var vars = (state.parsedData && state.parsedData.variables) || {};
    return vars[varName] ? vars[varName].type : 'number';
  }

  function handleCreateNewVar(selectEl) {
    var name = prompt('Variable name (letters, numbers, underscores):');
    if (!name || !name.match(/^\w+$/)) {
      selectEl.value = '';
      if (name !== null) showToast('Invalid variable name');
      return null;
    }
    if (state.parsedData && state.parsedData.variables && state.parsedData.variables[name]) {
      selectEl.value = name;
      return name;
    }
    var type = prompt('Type: bool, number, or string', 'number');
    if (!type) { selectEl.value = ''; return null; }
    var initial = type === 'bool' ? 'false' : type === 'number' ? '0' : '""';
    state.rawSource = 'VAR ' + name + ' = ' + initial + '\n' + state.rawSource;
    // Re-parse to register the new variable
    if (typeof window.parseInk === 'function') {
      state.parsedData = window.parseInk(state.rawSource);
    }
    showToast('Created variable "' + name + '"');
    // Rebuild the select options with the new variable
    selectEl.innerHTML = getVariableOptions(name);
    selectEl.value = name;
    return name;
  }

  function getOperationsForType(type) {
    if (type === 'bool') {
      return '<option value="set_true">Set to true</option>' +
        '<option value="set_false">Set to false</option>' +
        '<option value="toggle">Toggle</option>';
    }
    return '<option value="set">Set to</option>' +
      '<option value="add">Add</option>' +
      '<option value="subtract">Subtract</option>';
  }

  function getConditionOpsForType(type) {
    if (type === 'bool') {
      return '<option value="== true">is true</option>' +
        '<option value="== false">is false</option>';
    }
    return '<option value="==">equals</option>' +
      '<option value="!=">does not equal</option>' +
      '<option value=">">is greater than</option>' +
      '<option value="<">is less than</option>' +
      '<option value=">=">is at least</option>' +
      '<option value="<=">is at most</option>';
  }

  function mutationToInk(varName, operation, value) {
    if (!varName) return '';
    if (operation === 'set_true') return varName + ' = true';
    if (operation === 'set_false') return varName + ' = false';
    if (operation === 'toggle') return varName + ' = !' + varName;
    if (operation === 'add') return varName + ' = ' + varName + ' + ' + (value || '1');
    if (operation === 'subtract') return varName + ' = ' + varName + ' - ' + (value || '1');
    if (operation === 'set') return varName + ' = ' + (value || '0');
    return varName + ' = ' + (value || '0');
  }

  function conditionToInk(varName, operator, value) {
    if (!varName) return '';
    if (operator === '== true') return varName;
    if (operator === '== false') return varName + ' == false';
    return varName + ' ' + operator + ' ' + (value || '0');
  }

  function parseMutationFromInk(inkStr) {
    // Parse "trust = trust + 1" or "has_key = true" etc.
    var m = inkStr.match(/^(\w+)\s*=\s*(.+)$/);
    if (!m) return { varName: '', operation: 'set', value: inkStr };
    var varName = m[1];
    var expr = m[2].trim();
    if (expr === 'true') return { varName: varName, operation: 'set_true', value: '' };
    if (expr === 'false') return { varName: varName, operation: 'set_false', value: '' };
    if (expr.match(/^!\s*\(?\s*\w+\s*\)?$/)) return { varName: varName, operation: 'toggle', value: '' };
    var addMatch = expr.match(new RegExp('^' + varName + '\\s*\\+\\s*(.+)$'));
    if (addMatch) return { varName: varName, operation: 'add', value: addMatch[1].trim() };
    var subMatch = expr.match(new RegExp('^' + varName + '\\s*-\\s*(.+)$'));
    if (subMatch) return { varName: varName, operation: 'subtract', value: subMatch[1].trim() };
    return { varName: varName, operation: 'set', value: expr };
  }

  function parseConditionFromInk(inkStr) {
    if (!inkStr) return { varName: '', operator: '', value: '' };
    // "has_key" (truthy bool)
    if (inkStr.match(/^\w+$/)) return { varName: inkStr, operator: '== true', value: '' };
    // "has_key == false"
    var m = inkStr.match(/^(\w+)\s*(==|!=|>=|<=|>|<)\s*(.+)$/);
    if (m) {
      if (m[2] === '==' && m[3].trim() === 'true') return { varName: m[1], operator: '== true', value: '' };
      if (m[2] === '==' && m[3].trim() === 'false') return { varName: m[1], operator: '== false', value: '' };
      return { varName: m[1], operator: m[2], value: m[3].trim() };
    }
    return { varName: '', operator: '', value: inkStr };
  }

  function addChoiceRow(container, choice, knotName) {
    var knots = state.parsedData ? Object.keys(state.parsedData.knots).sort() : [];
    var row = document.createElement('div');
    row.className = 'se-choice-row';

    var targetOptions = '<option value="">— no target —</option>';
    knots.forEach(function (name) {
      var sel = (choice && choice.target === name) ? ' selected' : '';
      targetOptions += '<option value="' + escapeHtml(name) + '"' + sel + '>' + escapeHtml(name) + '</option>';
    });

    var condParsed = choice ? parseConditionFromInk(choice.condition) : { varName: '', operator: '', value: '' };
    var condVarType = condParsed.varName ? getVarType(condParsed.varName) : 'number';

    row.innerHTML =
      '<div class="se-choice-main">' +
        '<input type="text" class="form-input se-choice-text" placeholder="Choice text..." value="' + escapeHtml((choice && choice.text) || '') + '">' +
        '<select class="form-input se-choice-target">' + targetOptions + '</select>' +
        '<button class="btn btn-icon se-choice-remove" title="Remove choice">&times;</button>' +
      '</div>' +
      '<div class="se-choice-extras">' +
        '<span class="se-cond-label">Only show if:</span>' +
        '<select class="form-input form-input-sm se-cond-var">' + getVariableOptions(condParsed.varName) + '</select>' +
        '<select class="form-input form-input-sm se-cond-op">' + (condParsed.varName ? getConditionOpsForType(condVarType) : '<option value="">—</option>') + '</select>' +
        '<input type="text" class="form-input form-input-sm se-cond-value" placeholder="value" value="' + escapeHtml(condParsed.value) + '"' + (condVarType === 'bool' || !condParsed.varName ? ' hidden' : '') + '>' +
        '<label class="se-choice-sticky-label"><input type="checkbox" class="se-choice-sticky"' + (choice && choice.sticky ? ' checked' : '') + '> Repeatable</label>' +
      '</div>' +
      (choice && choice.subContent ? '<textarea class="form-input form-input-sm se-choice-subcontent" rows="2" placeholder="Text shown after choosing...">' + escapeHtml(choice.subContent) + '</textarea>' : '<textarea class="form-input form-input-sm se-choice-subcontent" rows="2" placeholder="Text shown after choosing..." hidden></textarea>');

    // Set condition operator
    var condOp = row.querySelector('.se-cond-op');
    if (condParsed.operator) condOp.value = condParsed.operator;

    // Condition variable change handler
    var condVar = row.querySelector('.se-cond-var');
    var condValue = row.querySelector('.se-cond-value');
    condVar.addEventListener('change', function () {
      if (condVar.value === '__new__') {
        handleCreateNewVar(condVar);
      }
      if (condVar.value && condVar.value !== '__new__') {
        var t = getVarType(condVar.value);
        condOp.innerHTML = getConditionOpsForType(t);
        condValue.hidden = (t === 'bool');
        condValue.value = '';
      } else {
        condOp.innerHTML = '<option value="">—</option>';
        condValue.hidden = true;
      }
    });

    condOp.addEventListener('change', function () {
      var op = condOp.value;
      condValue.hidden = (op === '== true' || op === '== false' || !condVar.value);
    });

    row.querySelector('.se-choice-remove').addEventListener('click', function () {
      row.remove();
      var countEl = document.getElementById('se-choice-count');
      if (countEl) countEl.textContent = container.querySelectorAll('.se-choice-row').length;
    });

    container.appendChild(row);
  }

  function addVarMutationRow(container, value) {
    var parsed = parseMutationFromInk(value || '');
    var varType = parsed.varName ? getVarType(parsed.varName) : 'number';
    var row = document.createElement('div');
    row.className = 'se-var-row';

    row.innerHTML =
      '<select class="form-input form-input-sm se-var-name">' + getVariableOptions(parsed.varName) + '</select>' +
      '<select class="form-input form-input-sm se-var-op">' + getOperationsForType(varType) + '</select>' +
      '<input type="text" class="form-input form-input-sm se-var-value" placeholder="value" value="' + escapeHtml(parsed.value) + '">' +
      '<button class="btn btn-icon se-var-remove" title="Remove">&times;</button>';

    // Set operation
    var opSelect = row.querySelector('.se-var-op');
    if (parsed.operation) opSelect.value = parsed.operation;

    // Hide value field for bool operations
    var valueInput = row.querySelector('.se-var-value');
    if (varType === 'bool' || parsed.operation === 'toggle' || parsed.operation === 'set_true' || parsed.operation === 'set_false') {
      valueInput.hidden = true;
    }

    // Variable change: update operations and value visibility
    var varSelect = row.querySelector('.se-var-name');
    varSelect.addEventListener('change', function () {
      if (varSelect.value === '__new__') {
        handleCreateNewVar(varSelect);
      }
      var t = getVarType(varSelect.value);
      opSelect.innerHTML = getOperationsForType(t);
      valueInput.hidden = (t === 'bool');
      valueInput.value = '';
    });

    opSelect.addEventListener('change', function () {
      var op = opSelect.value;
      valueInput.hidden = (op === 'set_true' || op === 'set_false' || op === 'toggle');
    });

    row.querySelector('.se-var-remove').addEventListener('click', function () { row.remove(); });
    container.appendChild(row);
  }

  function bindNodeEditorModal() {
    var modal = document.getElementById('node-editor-modal');
    var textarea = document.getElementById('node-editor-textarea');
    var preview = document.getElementById('node-editor-preview');
    var btnSave = document.getElementById('node-editor-save');
    var btnCancel = document.getElementById('node-editor-cancel');
    var btnClose = document.getElementById('node-editor-close');
    var backdrop = modal ? modal.querySelector('.node-editor-backdrop') : null;
    var structuredEditor = document.getElementById('structured-editor');
    var rawEditor = document.getElementById('raw-editor');

    if (!modal) return;

    if (textarea && preview) {
      textarea.addEventListener('scroll', function () {
        preview.scrollTop = textarea.scrollTop;
        preview.scrollLeft = textarea.scrollLeft;
      });
    }

    var currentMode = 'structured';

    // Mode tab switching
    modal.querySelectorAll('.mode-tab').forEach(function (tab) {
      tab.addEventListener('click', function () {
        modal.querySelectorAll('.mode-tab').forEach(function (t) { t.classList.remove('active'); });
        tab.classList.add('active');
        currentMode = tab.getAttribute('data-mode');

        if (currentMode === 'raw') {
          if (structuredEditor) structuredEditor.hidden = true;
          if (rawEditor) rawEditor.hidden = false;
          // Sync structured -> raw
          var knotName = modal.getAttribute('data-knot');
          if (knotName) {
            var rawSource = reconstructSourceFromForm(knotName);
            var srcLines = rawSource.split('\n');
            if (srcLines[0].match(/^===\s*\w+\s*===\s*$/)) {
              textarea.value = srcLines.slice(1).join('\n');
            } else {
              textarea.value = rawSource;
            }
            updateSyntaxPreview(textarea.value, preview);
          }
        } else {
          if (structuredEditor) structuredEditor.hidden = false;
          if (rawEditor) rawEditor.hidden = true;
          // Sync raw -> structured
          var kn = modal.getAttribute('data-knot');
          if (kn && textarea.value) {
            var tempKnot = { rawSource: '=== ' + kn + ' ===\n' + textarea.value };
            var parsed = parseKnotForStructuredEdit(tempKnot);
            renderStructuredEditor(kn, parsed);
          }
        }
      });
    });

    function closeModal() { modal.hidden = true; }

    btnCancel && btnCancel.addEventListener('click', closeModal);
    btnClose && btnClose.addEventListener('click', closeModal);
    backdrop && backdrop.addEventListener('click', closeModal);

    // Live syntax preview on raw input
    textarea && textarea.addEventListener('input', function () {
      updateSyntaxPreview(textarea.value, preview);
    });

    // Add choice button
    var btnAddChoice = document.getElementById('se-add-choice');
    if (btnAddChoice) {
      btnAddChoice.addEventListener('click', function () {
        var kn = modal.getAttribute('data-knot');
        var container = document.getElementById('se-choices-list');
        if (container) {
          addChoiceRow(container, null, kn);
          var countEl = document.getElementById('se-choice-count');
          if (countEl) countEl.textContent = container.querySelectorAll('.se-choice-row').length;
        }
      });
    }

    // Add var mutation button
    var btnAddVar = document.getElementById('se-add-var');
    if (btnAddVar) {
      btnAddVar.addEventListener('click', function () {
        var container = document.getElementById('se-vars-list');
        if (container) addVarMutationRow(container, '');
      });
    }

    btnSave && btnSave.addEventListener('click', function () {
      var knotName = modal.getAttribute('data-knot');
      if (!knotName || !state.parsedData || !state.parsedData.knots[knotName]) return;

      pushUndo('edit knot "' + knotName + '"');

      var newSource;
      if (currentMode === 'structured') {
        newSource = reconstructSourceFromForm(knotName);
      } else {
        newSource = '=== ' + knotName + ' ===\n' + textarea.value;
      }

      state.parsedData.knots[knotName].rawSource = newSource;
      state.parsedData.knots[knotName]._modified = true;

      closeModal();
      reprocessAfterEdit(knotName);
    });
  }

  function openNodeEditor(knotName) {
    var modal = document.getElementById('node-editor-modal');
    var textarea = document.getElementById('node-editor-textarea');
    var preview = document.getElementById('node-editor-preview');
    var title = document.getElementById('node-editor-title');
    var structuredEditor = document.getElementById('structured-editor');
    var rawEditor = document.getElementById('raw-editor');

    if (!modal || !textarea) return;
    if (!state.parsedData || !state.parsedData.knots[knotName]) return;

    var knot = state.parsedData.knots[knotName];
    var source = '';
    if (knot.rawSource) {
      var srcLines = knot.rawSource.split('\n');
      if (srcLines[0].match(/^===\s*\w+\s*===\s*$/)) {
        source = srcLines.slice(1).join('\n');
      } else {
        source = knot.rawSource;
      }
    } else if (Array.isArray(knot.content)) {
      source = knot.content.join('\n');
    } else {
      source = knot.content || '';
    }

    modal.setAttribute('data-knot', knotName);
    title.textContent = 'Edit: ' + knotName;

    // Reset to structured mode
    modal.querySelectorAll('.mode-tab').forEach(function (t) { t.classList.remove('active'); });
    var structTab = modal.querySelector('.mode-tab[data-mode="structured"]');
    if (structTab) structTab.classList.add('active');
    if (structuredEditor) structuredEditor.hidden = false;
    if (rawEditor) rawEditor.hidden = true;

    // Populate raw editor
    textarea.value = source;
    updateSyntaxPreview(source, preview);

    // Populate structured editor
    var parsed = parseKnotForStructuredEdit(knot);
    renderStructuredEditor(knotName, parsed);

    modal.hidden = false;
    setTimeout(function () { showContextTutorial('editor'); }, 500);
  }

  function updateSyntaxPreview(source, previewEl) {
    if (!previewEl) return;
    var lines = source.split('\n');
    var html = lines.map(function (line) {
      var trimmed = line.trim();
      // Comments
      if (trimmed.match(/^\/\//)) {
        return '<span class="syntax-comment">' + escapeHtml(line) + '</span>';
      }
      // VAR / CONST / LIST declarations
      if (trimmed.match(/^(VAR|CONST|LIST)\s/)) {
        return '<span class="syntax-variable">' + escapeHtml(line) + '</span>';
      }
      // INCLUDE statements
      if (trimmed.match(/^INCLUDE\s/)) {
        return '<span class="syntax-tag">' + escapeHtml(line) + '</span>';
      }
      // Tags
      if (trimmed.match(/^#\s/)) {
        return '<span class="syntax-tag">' + escapeHtml(line) + '</span>';
      }
      // Variable assignments
      if (trimmed.match(/^~/)) {
        return '<span class="syntax-variable">' + escapeHtml(line) + '</span>';
      }
      // Choices
      if (trimmed.match(/^[\*\+]\s/)) {
        return '<span class="syntax-choice">' + escapeHtml(line) + '</span>';
      }
      // Knot headers
      if (trimmed.match(/^===.*===$/)) {
        return '<span class="syntax-knot-header">' + escapeHtml(line) + '</span>';
      }
      // Diverts (highlight -> portions)
      var escaped = escapeHtml(line);
      escaped = escaped.replace(/-&gt;\s*\w+/g, function (match) {
        return '<span class="syntax-divert">' + match + '</span>';
      });
      // Conditionals
      escaped = escaped.replace(/\{[^}]+\}/g, function (match) {
        return '<span class="syntax-conditional">' + match + '</span>';
      });
      return escaped;
    }).join('\n');
    previewEl.innerHTML = html;
  }

  // ============================================================
  // Add Knot Modal
  // ============================================================

  function bindAddKnotModal() {
    var modal = document.getElementById('add-knot-modal');
    if (!modal) return;

    var nameInput = document.getElementById('add-knot-name');
    var displayNameInput = document.getElementById('add-knot-display-name');
    var narrativeInput = document.getElementById('add-knot-narrative');
    var typeSelect = document.getElementById('add-knot-type');
    var errorEl = document.getElementById('add-knot-error');
    var btnSave = document.getElementById('add-knot-save');
    var btnCancel = document.getElementById('add-knot-cancel');
    var btnClose = document.getElementById('add-knot-close');
    var backdrop = modal.querySelector('.node-editor-backdrop');
    var hintEl = document.getElementById('add-knot-type-hint');
    var choicesList = document.getElementById('add-knot-choices-list');
    var addChoiceBtn = document.getElementById('add-knot-add-choice');

    function closeModal() {
      modal.hidden = true;
      errorEl.hidden = true;
    }

    btnCancel && btnCancel.addEventListener('click', closeModal);
    btnClose && btnClose.addEventListener('click', closeModal);
    backdrop && backdrop.addEventListener('click', closeModal);

    function appendChoiceRow(container, text, target) {
      var row = document.createElement('div');
      row.className = 'add-knot-choice-row';
      row.style.cssText = 'display:flex;gap:6px;margin-top:6px;align-items:center';

      var textInput = document.createElement('input');
      textInput.type = 'text';
      textInput.className = 'form-input';
      textInput.placeholder = 'Choice text...';
      textInput.value = text || '';
      textInput.style.flex = '1';

      var targetSelect = document.createElement('select');
      targetSelect.className = 'form-input';
      targetSelect.style.flex = '1';
      targetSelect.innerHTML = '<option value="">\u2014 target scene \u2014</option>';
      if (state.parsedData && state.parsedData.knots) {
        Object.keys(state.parsedData.knots).sort().forEach(function (kn) {
          targetSelect.innerHTML += '<option value="' + escapeHtml(kn) + '"' +
            (target === kn ? ' selected' : '') + '>' + escapeHtml(kn) + '</option>';
        });
      }

      var removeBtn = document.createElement('button');
      removeBtn.type = 'button';
      removeBtn.className = 'btn btn-icon btn-sm';
      removeBtn.textContent = '\u00d7';
      removeBtn.title = 'Remove choice';
      removeBtn.addEventListener('click', function () { row.remove(); });

      row.appendChild(textInput);
      row.appendChild(targetSelect);
      row.appendChild(removeBtn);
      container.appendChild(row);
    }

    addChoiceBtn && addChoiceBtn.addEventListener('click', function () {
      if (choicesList) appendChoiceRow(choicesList, '', '');
    });

    typeSelect && typeSelect.addEventListener('change', function () {
      var tmpl = NODE_TYPE_TEMPLATES[typeSelect.value];
      if (!tmpl) {
        if (hintEl) hintEl.hidden = true;
        return;
      }
      // Only auto-fill if the form is still in default state
      var narrativeVal = (narrativeInput.value || '').trim();
      if (!narrativeVal || narrativeVal === 'Your story continues here...' ||
          Object.keys(NODE_TYPE_TEMPLATES).some(function(k) { return NODE_TYPE_TEMPLATES[k].narrative === narrativeVal; })) {
        narrativeInput.value = tmpl.narrative;
      }
      if (hintEl) {
        hintEl.textContent = tmpl.hint;
        hintEl.hidden = false;
      }
      // Rebuild choices list
      if (choicesList) {
        choicesList.innerHTML = '';
        tmpl.choices.forEach(function (ct) {
          appendChoiceRow(choicesList, ct, '');
        });
      }
    });

    btnSave && btnSave.addEventListener('click', function () {
      var name = (nameInput.value || '').trim();

      if (!name) {
        errorEl.textContent = 'Scene name is required.';
        errorEl.hidden = false;
        return;
      }
      if (name.match(/\s/)) {
        errorEl.textContent = 'Scene name cannot contain spaces. Use underscores instead.';
        errorEl.hidden = false;
        return;
      }
      if (!name.match(/^\w+$/)) {
        errorEl.textContent = 'Scene name must use only letters, numbers, and underscores.';
        errorEl.hidden = false;
        return;
      }
      if (state.parsedData && state.parsedData.knots && state.parsedData.knots[name]) {
        errorEl.textContent = 'A scene named "' + name + '" already exists.';
        errorEl.hidden = false;
        return;
      }

      pushUndo('add scene "' + name + '"');

      // Build source from form fields
      var contentLines = [];
      var typeVal = typeSelect ? typeSelect.value : '';
      if (typeVal) contentLines.push('# TYPE: ' + typeVal);
      var dn = displayNameInput ? displayNameInput.value.trim() : '';
      if (dn) contentLines.push('# DISPLAY_NAME: ' + dn);

      var narrative = narrativeInput ? narrativeInput.value.trim() : '';
      if (narrative) {
        if (contentLines.length > 0) contentLines.push('');
        contentLines.push(narrative);
      } else {
        contentLines.push('');
        contentLines.push('Your story continues here...');
      }

      // Collect choices from dynamic list
      var choiceRows = choicesList ? choicesList.querySelectorAll('.add-knot-choice-row') : [];
      var hasChoices = false;
      if (choiceRows.length > 0) {
        contentLines.push('');
        choiceRows.forEach(function (row) {
          var ct = row.querySelector('input').value.trim();
          var ctarget = row.querySelector('select').value;
          if (ct) {
            hasChoices = true;
            contentLines.push('* [' + ct + ']' + (ctarget ? ' -> ' + ctarget : ''));
          }
        });
      }

      // For ending type, add -> END if no choices
      var typeVal2 = typeSelect ? typeSelect.value : '';
      if (typeVal2 === 'ending' && !hasChoices) {
        contentLines.push('');
        contentLines.push('-> END');
      }

      var rawSource = '=== ' + name + ' ===\n' + contentLines.join('\n');

      if (!state.parsedData) {
        state.parsedData = { knots: {}, variables: {}, startKnot: 'start', metadata: {} };
      }

      var separator = state.rawSource.trimEnd().length > 0 ? '\n\n' : '';
      state.rawSource = state.rawSource.trimEnd() + separator + rawSource + '\n';

      closeModal();
      if (typeof window.parseInk === 'function') {
        state.parsedData = window.parseInk(state.rawSource);
      }
      if (typeof window.validateStory === 'function') {
        state.validationResults = window.validateStory(state.parsedData);
      }
      if (window.storyGraph) {
        window.storyGraph.render(state.parsedData, state.validationResults);
      }
      renderKnotList();
      renderCharacters();
      renderValidation();
      if (window.storyExport && window.storyExport.markModified) {
        window.storyExport.markModified(name);
      }
      selectKnotQuiet(name);
      showToast('Created scene "' + name + '"');
    });
  }



  function openAddKnotModal() {
    var modal = document.getElementById('add-knot-modal');
    var nameInput = document.getElementById('add-knot-name');
    var displayNameInput = document.getElementById('add-knot-display-name');
    var narrativeInput = document.getElementById('add-knot-narrative');
    var typeSelect = document.getElementById('add-knot-type');
    var errorEl = document.getElementById('add-knot-error');
    var hintEl = document.getElementById('add-knot-type-hint');
    var choicesList = document.getElementById('add-knot-choices-list');
    if (!modal) return;

    nameInput.value = '';
    if (displayNameInput) displayNameInput.value = '';
    if (narrativeInput) narrativeInput.value = '';
    if (typeSelect) typeSelect.value = '';
    errorEl.hidden = true;
    if (hintEl) hintEl.hidden = true;
    if (choicesList) choicesList.innerHTML = '';

    modal.hidden = false;
    nameInput.focus();
  }

  // ============================================================
  // Delete Knot
  // ============================================================

  function duplicateKnot(knotName) {
    if (!state.parsedData || !state.parsedData.knots[knotName]) return;
    var knot = state.parsedData.knots[knotName];

    // Generate unique copy name
    var baseName = knotName + '_copy';
    var copyName = baseName;
    var counter = 1;
    while (state.parsedData.knots[copyName]) {
      counter++;
      copyName = baseName + counter;
    }

    pushUndo('duplicate knot "' + knotName + '"');

    // Build new knot source, replacing the header name
    var newSource = (knot.rawSource || '').replace(
      /^(===\s*)\w+(\s*===)/, '$1' + copyName + '$2'
    );

    state.rawSource = state.rawSource.trimEnd() + '\n\n' + newSource + '\n';
    reprocessAfterEdit(copyName);
    selectKnot(copyName);
    showToast('Duplicated as "' + copyName + '"');
  }

  function deleteKnotWithConfirm(knotName) {
    if (!state.parsedData || !state.parsedData.knots[knotName]) return;

    var incoming = findIncomingConnections(knotName);
    var knot = state.parsedData.knots[knotName];
    var choiceCount = (knot.choices || []).length;
    var choiceTargets = (knot.choices || []).filter(function (c) { return c.target; }).length;
    var outgoing = (knot.diverts || []).length + choiceTargets;
    var message = 'Delete knot "' + knotName + '"?';
    var detailParts = [];

    if (incoming.length > 0) {
      detailParts.push('Will break ' + incoming.length + ' incoming connection' +
        (incoming.length !== 1 ? 's' : '') + ' from: ' + incoming.join(', '));
    }
    if (choiceCount > 0) {
      detailParts.push('Contains ' + choiceCount + ' choice' + (choiceCount !== 1 ? 's' : ''));
    }
    if (outgoing > 0) {
      detailParts.push('Has ' + outgoing + ' outgoing connection' + (outgoing !== 1 ? 's' : ''));
    }
    var details = detailParts.length > 0 ? detailParts.join('\n') : '';

    showConfirmDialog('Delete Knot', message, details, function () {
      pushUndo('delete knot "' + knotName + '"');

      // Remove knot from rawSource directly
      var knot = state.parsedData.knots[knotName];
      if (knot && knot.line) {
        var sourceLines = state.rawSource.split('\n');
        var startIdx = knot.line - 1;
        var endIdx = sourceLines.length;
        for (var i = startIdx + 1; i < sourceLines.length; i++) {
          if (sourceLines[i].match(/^===\s*\w+\s*===\s*$/)) {
            endIdx = i;
            break;
          }
        }
        // Remove trailing blank lines before next knot
        while (endIdx > startIdx && sourceLines[endIdx - 1].trim() === '') {
          endIdx--;
        }
        sourceLines.splice(startIdx, endIdx - startIdx);
        state.rawSource = sourceLines.join('\n');
      }

      delete state.parsedData.knots[knotName];
      clearInspector();
      // Re-parse from updated rawSource
      if (typeof window.parseInk === 'function') {
        state.parsedData = window.parseInk(state.rawSource);
      }
      if (typeof window.validateStory === 'function') {
        state.validationResults = window.validateStory(state.parsedData);
      }
      if (window.storyGraph) {
        window.storyGraph.render(state.parsedData, state.validationResults);
      }
      renderKnotList();
      renderCharacters();
      renderValidation();
      showToast('Deleted knot "' + knotName + '"');
    });
  }

  // ============================================================
  // Confirm Dialog
  // ============================================================

  function showConfirmDialog(title, message, details, onConfirm) {
    var dialog = document.getElementById('confirm-dialog');
    if (!dialog) return;

    document.getElementById('confirm-dialog-title').textContent = title;
    document.getElementById('confirm-dialog-message').textContent = message;

    var detailsEl = document.getElementById('confirm-dialog-details');
    if (details) {
      detailsEl.textContent = details;
      detailsEl.hidden = false;
    } else {
      detailsEl.hidden = true;
    }

    dialog.hidden = false;

    var btnOk = document.getElementById('confirm-dialog-ok');
    var btnCancel = document.getElementById('confirm-dialog-cancel');
    var backdrop = dialog.querySelector('.node-editor-backdrop');

    function close() {
      dialog.hidden = true;
      btnOk.removeEventListener('click', onOk);
      btnCancel.removeEventListener('click', close);
      backdrop.removeEventListener('click', close);
    }

    function onOk() {
      close();
      if (onConfirm) onConfirm();
    }

    btnOk.addEventListener('click', onOk);
    btnCancel.addEventListener('click', close);
    backdrop.addEventListener('click', close);
  }

  // ============================================================
  // Add/Edit/Delete Choices (inline in inspector)
  // ============================================================

  function openAddChoiceInline(knotName) {
    if (!state.parsedData || !state.parsedData.knots[knotName]) return;

    var choicesList = document.getElementById('inspector-choices');
    if (!choicesList) return;

    // Check if already open
    if (choicesList.querySelector('.choice-edit-row')) return;

    var knots = state.parsedData.knots;
    var knotNames = Object.keys(knots).sort();

    var row = document.createElement('li');
    row.className = 'choice-edit-row';
    row.style.flexWrap = 'wrap';
    row.innerHTML =
      '<div style="display:flex;gap:6px;align-items:center;width:100%">' +
      '<input type="text" class="form-input form-input-sm" placeholder="Choice text..." id="new-choice-text" style="flex:1">' +
      '<select class="form-input form-input-sm" id="new-choice-target" style="flex:1">' +
      '<option value="">Target...</option>' +
      knotNames.map(function (n) { return '<option value="' + escapeHtml(n) + '">' + escapeHtml(n) + '</option>'; }).join('') +
      '<option value="__new__">+ New knot...</option>' +
      '</select>' +
      '<button class="btn btn-primary btn-small" id="new-choice-save">Add</button>' +
      '<button class="btn btn-secondary btn-small" id="new-choice-cancel">X</button>' +
      '</div>' +
      '<div style="display:flex;gap:4px;align-items:center;width:100%;margin-top:4px">' +
      '<span class="se-cond-label">Only show if:</span>' +
      '<select class="form-input form-input-sm" id="new-choice-cond-var" style="flex:2">' + getVariableOptions('') + '</select>' +
      '<select class="form-input form-input-sm" id="new-choice-cond-op" style="flex:1.5"><option value="">—</option></select>' +
      '<input type="text" class="form-input form-input-sm" id="new-choice-cond-value" placeholder="value" style="flex:1" hidden>' +
      '</div>';

    choicesList.appendChild(row);

    // Condition builder dropdowns
    var condVarSelect = row.querySelector('#new-choice-cond-var');
    var condOpSelect = row.querySelector('#new-choice-cond-op');
    var condValueInput = row.querySelector('#new-choice-cond-value');

    condVarSelect.addEventListener('change', function () {
      if (condVarSelect.value === '__new__') {
        handleCreateNewVar(condVarSelect);
      }
      if (condVarSelect.value && condVarSelect.value !== '__new__') {
        var t = getVarType(condVarSelect.value);
        condOpSelect.innerHTML = getConditionOpsForType(t);
        condValueInput.hidden = (t === 'bool');
        condValueInput.value = '';
      } else {
        condOpSelect.innerHTML = '<option value="">—</option>';
        condValueInput.hidden = true;
      }
    });

    condOpSelect.addEventListener('change', function () {
      var op = condOpSelect.value;
      condValueInput.hidden = (op === '== true' || op === '== false' || !condVarSelect.value);
    });

    var textInput = row.querySelector('#new-choice-text');
    var targetSelect = row.querySelector('#new-choice-target');
    var btnSave = row.querySelector('#new-choice-save');
    var btnCancel = row.querySelector('#new-choice-cancel');

    textInput.focus();

    targetSelect.addEventListener('change', function () {
      if (targetSelect.value === '__new__') {
        var newName = prompt('Enter new knot name:');
        if (newName && newName.match(/^\w+$/) && !knots[newName]) {
          // Create the new knot and append to rawSource
          pushUndo('add knot "' + newName + '"');
          var newKnotRaw = '=== ' + newName + ' ===\nYour text here.\n\n* [Choice] -> start';
          var sep = state.rawSource.trimEnd().length > 0 ? '\n\n' : '';
          state.rawSource = state.rawSource.trimEnd() + sep + newKnotRaw + '\n';
          knots[newName] = {
            name: newName,
            rawSource: newKnotRaw,
            content: ['Your text here.', '', '* [Choice] -> start'],
            choices: [],
            diverts: [],
            tags: [],
            variablesSet: [],
            variablesRead: [],
            type: 'plot',
            lineNumber: 0
          };
          // Add option
          var opt = document.createElement('option');
          opt.value = newName;
          opt.textContent = newName;
          opt.selected = true;
          targetSelect.insertBefore(opt, targetSelect.querySelector('option[value="__new__"]'));
        } else {
          targetSelect.value = '';
        }
      }
    });

    btnCancel.addEventListener('click', function () {
      row.remove();
    });

    btnSave.addEventListener('click', function () {
      var text = textInput.value.trim();
      var target = targetSelect.value;
      if (!text) { textInput.focus(); return; }
      if (!target || target === '__new__') { targetSelect.focus(); return; }

      pushUndo('add choice in "' + knotName + '"');

      // Get condition from visual builder
      var condStr = null;
      var condData = null;
      if (condVarSelect.value && condVarSelect.value !== '__new__' && condOpSelect.value) {
        condStr = conditionToInk(condVarSelect.value, condOpSelect.value, condValueInput.value.trim());
        condData = condStr;
      }

      var knot = knots[knotName];
      knot.choices.push({
        text: text,
        target: target,
        condition: condData,
        sticky: false
      });

      // Append to rawSource
      var newLine = condStr ? '* {' + condStr + '} [' + text + '] -> ' + target : '* [' + text + '] -> ' + target;
      if (knot.rawSource) {
        knot.rawSource = knot.rawSource.trimEnd() + '\n' + newLine;
      }
      knot._modified = true;

      row.remove();
      reprocessAfterEdit(knotName);
    });
  }

  function deleteChoice(knotName, choiceIdx) {
    if (!state.parsedData || !state.parsedData.knots[knotName]) return;
    var knot = state.parsedData.knots[knotName];
    var choice = knot.choices[choiceIdx];
    if (!choice) return;

    pushUndo('delete choice "' + (choice.text || '') + '" from "' + knotName + '"');

    // Remove from rawSource by rebuilding without this choice line
    if (knot.rawSource) {
      var srcLines = knot.rawSource.split('\n');
      var choicePattern = new RegExp('^\\s*[\\*\\+]\\s*(\\{[^}]*\\}\\s*)?\\[' + escapeRegex(choice.text) + '\\]');
      var newLines = [];
      var skipIndented = false;
      for (var i = 0; i < srcLines.length; i++) {
        if (skipIndented) {
          if (srcLines[i].match(/^\s{2,}/) || srcLines[i].match(/^\t/) || srcLines[i].trim() === '') {
            continue;
          }
          skipIndented = false;
        }
        if (srcLines[i].trim().match(choicePattern)) {
          skipIndented = true;
          continue;
        }
        newLines.push(srcLines[i]);
      }
      knot.rawSource = newLines.join('\n');
    }
    knot._modified = true;

    knot.choices.splice(choiceIdx, 1);
    reprocessAfterEdit(knotName);
  }

  // Delete an edge (choice or divert) by its edge data, with a warning about consequences.
  function deleteEdgeWithConfirm(edgeData) {
    if (!edgeData || !state.parsedData || !state.parsedData.knots) return;
    var sourceKnot = state.parsedData.knots[edgeData.source];
    var targetKnot = state.parsedData.knots[edgeData.target];
    if (!sourceKnot) return;

    var isChoice = edgeData.edgeType === 'choice';
    var label = isChoice
      ? 'choice "' + (edgeData.choiceText || '') + '"'
      : 'connection';

    // Check for warnings
    var warnings = [];

    // Would the source become a dead end?
    var sourceOutgoing = (sourceKnot.choices || []).length + (sourceKnot.diverts || []).filter(function (d) { return d !== 'END'; }).length;
    if (sourceOutgoing <= 1) {
      warnings.push('"' + edgeData.source + '" will become a dead end with no outgoing paths.');
    }

    // Would the target become an orphan?
    if (targetKnot && edgeData.target !== (state.parsedData.startKnot || 'start')) {
      var knots = state.parsedData.knots;
      var incomingCount = 0;
      Object.keys(knots).forEach(function (name) {
        var k = knots[name];
        (k.choices || []).forEach(function (c) { if (c.target === edgeData.target) incomingCount++; });
        (k.diverts || []).forEach(function (d) { if (d === edgeData.target) incomingCount++; });
      });
      if (incomingCount <= 1) {
        warnings.push('"' + edgeData.target + '" will become unreachable (no remaining connections to it).');
      }
    }

    var warningText = warnings.length > 0
      ? 'Warning: ' + warnings.join(' ')
      : '';

    var message = 'Delete ' + label + ' from "' + edgeData.source + '" to "' + edgeData.target + '"?';

    showConfirmDialog('Delete Connection', message, warningText, function () {
      if (isChoice) {
        // Find the matching choice index
        var choiceIdx = -1;
        (sourceKnot.choices || []).forEach(function (c, idx) {
          if (c.text === edgeData.choiceText && c.target === edgeData.target) {
            choiceIdx = idx;
          }
        });
        if (choiceIdx >= 0) {
          deleteChoice(edgeData.source, choiceIdx);
        }
      } else {
        // Divert — remove -> target from rawSource
        pushUndo('delete connection from "' + edgeData.source + '" to "' + edgeData.target + '"');
        if (sourceKnot.rawSource) {
          var divertPattern = new RegExp('^(\\s*)->\\s*' + escapeRegex(edgeData.target) + '\\s*$', 'm');
          sourceKnot.rawSource = sourceKnot.rawSource.replace(divertPattern, '').replace(/\n\n\n+/g, '\n\n');
        }
        sourceKnot._modified = true;
        reprocessAfterEdit(edgeData.source);
      }
    });
  }

  function editChoice(knotName, choiceIdx) {
    if (!state.parsedData || !state.parsedData.knots[knotName]) return;
    var knot = state.parsedData.knots[knotName];
    var choice = knot.choices[choiceIdx];
    if (!choice) return;

    var choicesList = document.getElementById('inspector-choices');
    var items = choicesList.querySelectorAll('.choice-item');
    var item = items[choiceIdx];
    if (!item) return;

    var knotNames = Object.keys(state.parsedData.knots).sort();
    var origHtml = item.innerHTML;

    item.innerHTML =
      '<input type="text" class="form-input" value="' + escapeHtml(choice.text || '') + '" style="flex:1;font-size:11px;padding:3px 6px">' +
      '<select style="flex:1;min-width:0;font-size:11px;padding:3px 6px;background:var(--bg-input);border:1px solid var(--border);border-radius:4px;color:var(--text);font-family:var(--font-mono)">' +
      knotNames.map(function (n) {
        return '<option value="' + escapeHtml(n) + '"' + (n === choice.target ? ' selected' : '') + '>' + escapeHtml(n) + '</option>';
      }).join('') +
      '</select>' +
      '<button class="btn btn-primary" style="padding:2px 6px;font-size:10px">OK</button>' +
      '<button class="btn btn-secondary" style="padding:2px 6px;font-size:10px">X</button>';

    var textInput = item.querySelector('input');
    var targetSelect = item.querySelector('select');
    var btnSave = item.querySelectorAll('button')[0];
    var btnCancel = item.querySelectorAll('button')[1];

    textInput.focus();

    btnCancel.addEventListener('click', function () {
      item.innerHTML = origHtml;
      showKnotInspector(knotName);
    });

    btnSave.addEventListener('click', function () {
      var newText = textInput.value.trim();
      var newTarget = targetSelect.value;
      if (!newText) return;

      pushUndo('edit choice in "' + knotName + '"');

      // Update rawSource
      if (knot.rawSource) {
        var oldPattern = new RegExp('(\\s*[\\*\\+]\\s*(?:\\{[^}]*\\}\\s*)?)\\[' + escapeRegex(choice.text) + '\\](.*?->\\s*)' + escapeRegex(choice.target || ''));
        knot.rawSource = knot.rawSource.replace(oldPattern, function (match, prefix, middle) {
          return prefix + '[' + newText + ']' + middle + newTarget;
        });
      }

      choice.text = newText;
      choice.target = newTarget;
      knot._modified = true;

      reprocessAfterEdit(knotName);
    });
  }

  function escapeRegex(str) {
    return str.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  }

  // ============================================================
  // Variable Mutations (inline)
  // ============================================================

  function openAddVarMutationInline(knotName) {
    if (!state.parsedData || !state.parsedData.knots[knotName]) return;

    var varList = document.getElementById('inspector-vars-set');
    if (!varList) return;

    if (varList.querySelector('.var-mutation-row')) return;

    var allVars = Object.keys(state.parsedData.variables || {}).sort();

    var row = document.createElement('li');
    row.className = 'var-mutation-row';
    row.innerHTML =
      '<select class="form-input form-input-sm" id="mut-var-name" style="flex:2">' + getVariableOptions('') + '</select>' +
      '<select class="form-input form-input-sm" id="mut-op" style="flex:1.5">' +
      '<option value="set">Set to</option><option value="add">Add</option><option value="subtract">Subtract</option>' +
      '</select>' +
      '<input type="text" class="form-input form-input-sm" id="mut-value" placeholder="value" style="flex:1">' +
      '<button class="btn btn-primary btn-small" id="mut-save">Add</button>' +
      '<button class="btn btn-secondary btn-small" id="mut-cancel">X</button>';

    varList.appendChild(row);

    var mutVarSelect = row.querySelector('#mut-var-name');
    var mutOpSelect = row.querySelector('#mut-op');
    var mutValueInput = row.querySelector('#mut-value');
    var btnSave = row.querySelector('#mut-save');
    var btnCancel = row.querySelector('#mut-cancel');

    mutVarSelect.addEventListener('change', function () {
      if (mutVarSelect.value === '__new__') {
        handleCreateNewVar(mutVarSelect);
      }
      var t = getVarType(mutVarSelect.value);
      mutOpSelect.innerHTML = getOperationsForType(t);
      mutValueInput.hidden = (t === 'bool');
      mutValueInput.value = '';
    });

    mutOpSelect.addEventListener('change', function () {
      var op = mutOpSelect.value;
      mutValueInput.hidden = (op === 'set_true' || op === 'set_false' || op === 'toggle');
    });

    btnCancel.addEventListener('click', function () { row.remove(); });

    btnSave.addEventListener('click', function () {
      var varName = mutVarSelect.value;
      var op = mutOpSelect.value;
      if (!varName || varName === '__new__') { mutVarSelect.focus(); return; }

      pushUndo('add variable change in "' + knotName + '"');

      var knot = state.parsedData.knots[knotName];
      var inkStr = mutationToInk(varName, op, mutValueInput.value.trim());
      var mutation = '~ ' + inkStr;

      if (knot.rawSource) {
        // Insert before first choice or at end
        var srcLines = knot.rawSource.split('\n');
        var insertIdx = srcLines.length;
        for (var i = 0; i < srcLines.length; i++) {
          if (srcLines[i].trim().match(/^[\*\+]\s/) || srcLines[i].trim().match(/^->\s/)) {
            insertIdx = i;
            break;
          }
        }
        srcLines.splice(insertIdx, 0, mutation);
        knot.rawSource = srcLines.join('\n');
      }
      knot._modified = true;

      knot.variablesSet = knot.variablesSet || [];
      knot.variablesSet.push(varName);

      row.remove();
      reprocessAfterEdit(knotName);
    });
  }

  function deleteVarMutation(knotName, varName) {
    if (!state.parsedData || !state.parsedData.knots[knotName]) return;
    var knot = state.parsedData.knots[knotName];

    pushUndo('delete variable "' + varName + '" mutation from "' + knotName + '"');

    if (knot.rawSource) {
      var pattern = new RegExp('^\\s*~\\s+' + escapeRegex(varName) + '\\s*[=+\\-].*$', 'm');
      knot.rawSource = knot.rawSource.replace(pattern, '').replace(/\n\n\n+/g, '\n\n');
    }
    knot._modified = true;

    reprocessAfterEdit(knotName);
  }

  // ============================================================
  // Context Menu
  // ============================================================

  function bindContextMenu() {
    var container = document.getElementById('cy');
    var menu = document.getElementById('context-menu');
    if (!container || !menu) return;

    var canvasItems = menu.querySelector('.ctx-canvas-items');
    var nodeItems = menu.querySelector('.ctx-node-items');
    var edgeItems = menu.querySelector('.ctx-edge-items');
    var typeSubmenu = document.getElementById('ctx-type-submenu');
    var contextTarget = null;
    var contextEdge = null; // edge data for edge right-click

    function showMenu(x, y, mode) {
      // mode: 'canvas', 'node', or 'edge'
      if (canvasItems) canvasItems.hidden = mode !== 'canvas';
      if (nodeItems) nodeItems.hidden = mode !== 'node';
      if (edgeItems) edgeItems.hidden = mode !== 'edge';
      if (typeSubmenu) typeSubmenu.hidden = true;
      menu.style.left = x + 'px';
      menu.style.top = y + 'px';
      menu.hidden = false;
    }

    function hideMenu() {
      menu.hidden = true;
      if (typeSubmenu) typeSubmenu.hidden = true;
      contextTarget = null;
      contextEdge = null;
    }

    // Canvas right-click — just prevent default (menu shown via Cytoscape events)
    container.addEventListener('contextmenu', function (e) {
      e.preventDefault();
    });

    document.addEventListener('click', function (e) {
      if (!menu.contains(e.target)) hideMenu();
    });

    document.addEventListener('keydown', function (e) {
      if (e.key === 'Escape') hideMenu();
    });

    // Canvas items
    document.getElementById('ctx-add-knot').addEventListener('click', function () {
      hideMenu();
      openAddKnotModal();
    });
    document.getElementById('ctx-auto-layout').addEventListener('click', function () {
      hideMenu();
      if (window.storyGraph) window.storyGraph.updateLayout();
    });
    document.getElementById('ctx-zoom-fit').addEventListener('click', function () {
      hideMenu();
      var graphCy = window.storyGraph && window.storyGraph.getCy();
      if (graphCy) graphCy.fit(undefined, 40);
    });

    // Node items
    document.getElementById('ctx-edit-node').addEventListener('click', function () {
      if (contextTarget) openNodeEditor(contextTarget);
      hideMenu();
    });
    document.getElementById('ctx-duplicate-node').addEventListener('click', function () {
      if (contextTarget) duplicateKnot(contextTarget);
      hideMenu();
    });
    document.getElementById('ctx-delete-node').addEventListener('click', function () {
      if (contextTarget) deleteKnotWithConfirm(contextTarget);
      hideMenu();
    });
    document.getElementById('ctx-connect-from').addEventListener('click', function () {
      hideMenu();
      if (contextTarget) {
        showToast('Alt+drag from "' + contextTarget + '" to another scene to connect them');
        selectKnot(contextTarget);
      }
    });

    // Edge items
    document.getElementById('ctx-edge-info').addEventListener('click', function () {
      if (contextEdge) {
        selectKnot(contextEdge.source);
        if (window.editor && window.editor.showEdgeInspector) {
          window.editor.showEdgeInspector(contextEdge);
        }
      }
      hideMenu();
    });
    document.getElementById('ctx-delete-edge').addEventListener('click', function () {
      if (contextEdge) deleteEdgeWithConfirm(contextEdge);
      hideMenu();
    });

    // Type submenu toggle
    document.getElementById('ctx-set-type').addEventListener('click', function (e) {
      e.stopPropagation();
      if (typeSubmenu) typeSubmenu.hidden = !typeSubmenu.hidden;
    });

    // Type submenu items
    if (typeSubmenu) {
      typeSubmenu.querySelectorAll('.context-menu-subitem').forEach(function (item) {
        item.addEventListener('click', function () {
          if (!contextTarget) { hideMenu(); return; }
          var newType = item.getAttribute('data-type');
          if (!state.parsedData || !state.parsedData.knots[contextTarget]) { hideMenu(); return; }

          pushUndo('change type of "' + contextTarget + '"');
          var knot = state.parsedData.knots[contextTarget];
          // Update type tag in rawSource
          var rawLines = (knot.rawSource || '').split('\n');
          rawLines = rawLines.filter(function (line) { return !line.match(/^#\s*TYPE:\s*\w+/i); });
          if (newType) {
            var headerIdx = 0;
            for (var i = 0; i < rawLines.length; i++) {
              if (rawLines[i].match(/^===\s*\w+\s*===\s*$/)) { headerIdx = i; break; }
            }
            rawLines.splice(headerIdx + 1, 0, '# TYPE: ' + newType);
          }
          knot.rawSource = rawLines.join('\n');
          knot._modified = true;
          reprocessAfterEdit(contextTarget);
          showToast('Set "' + contextTarget + '" type to ' + getTypeDisplayName(newType));
          hideMenu();
        });
      });
    }

    // Hook into Cytoscape events for node right-click
    var origOnGraphReady = onGraphReady;
    onGraphReady = function () {
      origOnGraphReady();
      var graphCy = window.storyGraph && window.storyGraph.getCy();
      if (!graphCy) return;

      // Double-click node to open editor (backup for graph.js dbltap)
      graphCy.on('dblclick', 'node', function (evt) {
        var nodeId = evt.target.id();
        if (nodeId !== '__ghost_target__') openNodeEditor(nodeId);
      });

      // Right-click on node — use 'cxttap' (quick right-click) to show context menu
      graphCy.on('cxttap', 'node', function (evt) {
        var nodeId = evt.target.id();
        if (nodeId === '__ghost_target__') return;
        contextTarget = nodeId;
        var rp = evt.renderedPosition;
        var rect = container.getBoundingClientRect();
        showMenu(rect.left + rp.x, rect.top + rp.y, 'node');
      });

      // Right-click on edge — show edge context menu
      graphCy.on('cxttap', 'edge', function (evt) {
        var edge = evt.target;
        if (edge.hasClass('ghost-edge')) return;
        contextEdge = edge.data();
        var rp = evt.renderedPosition;
        var rect = container.getBoundingClientRect();
        showMenu(rect.left + rp.x, rect.top + rp.y, 'edge');
      });

      // Right-click on canvas (no node or edge)
      graphCy.on('cxttap', function (evt) {
        if (evt.target === graphCy) {
          var rp = evt.renderedPosition;
          var rect = container.getBoundingClientRect();
          showMenu(rect.left + rp.x, rect.top + rp.y, 'canvas');
        }
      });
    };
  }

  // ============================================================
  // Drag-to-Connect
  // ============================================================

  function bindDragConnect() {
    var dragSource = null;
    var ghostEdge = null;
    var dragPending = null;
    var dragMode = null; // 'right' or 'alt'
    var popup = document.getElementById('drag-connect-popup');
    if (!popup) return;

    var origOnGraphReady = onGraphReady;

    onGraphReady = function () {
      origOnGraphReady();
      setupDragConnect();
    };

    function setupDragConnect() {
      var graphCy = window.storyGraph && window.storyGraph.getCy();
      if (!graphCy) return;

      // Find the nearest valid drop-target node within proximity of a rendered position.
      // Returns the node or null. Excludes the drag source and ghost nodes.
      function findDropTarget(renderedPos, cy) {
        var closest = null;
        var closestDist = 50; // max drop distance in rendered pixels
        cy.nodes().forEach(function (n) {
          if (n.id() === dragSource || n.hasClass('ghost-node')) return;
          if (n.hasClass('hidden-type')) return;
          var npos = n.renderedPosition();
          var dist = Math.sqrt(Math.pow(renderedPos.x - npos.x, 2) + Math.pow(renderedPos.y - npos.y, 2));
          if (dist < closestDist) {
            closestDist = dist;
            closest = n;
          }
        });
        return closest;
      }

      // Right-click drag: start edge from node (with distance threshold)
      graphCy.on('cxttapstart', 'node', function (evt) {
        // Don't start drag immediately — wait for movement to distinguish from context menu tap
        dragPending = { nodeId: evt.target.id(), startPos: evt.renderedPosition };
        dragMode = 'right';
      });

      // Alt+left-click drag: start edge from node immediately
      // Must prevent Cytoscape's internal node grab, otherwise the node
      // moves with the cursor and the connection drag is broken.
      graphCy.on('tapstart', 'node', function (evt) {
        if (evt.originalEvent && evt.originalEvent.altKey) {
          evt.originalEvent.preventDefault();
          dragMode = 'alt';
          var node = evt.target;
          node.ungrabify();
          node.lock();
          startDrag(node.id(), graphCy);
        }
      });

      // If Cytoscape grabs a node during alt-drag, release it immediately
      graphCy.on('grab', 'node', function (evt) {
        if (dragSource && dragMode === 'alt') {
          evt.target.ungrabify();
          evt.target.lock();
        }
      });

      graphCy.on('mousemove', function (evt) {
        if (dragPending && !dragSource) {
          var dx = evt.renderedPosition.x - dragPending.startPos.x;
          var dy = evt.renderedPosition.y - dragPending.startPos.y;
          if (Math.sqrt(dx * dx + dy * dy) > 10) {
            startDrag(dragPending.nodeId, graphCy);
            dragPending = null;
          }
        }
      });

      // Shared logic: resolve a drag release — connect to node or offer to create one
      function resolveDrop(renderedPos, modelPos, graphCy) {
        var dropNode = findDropTarget(renderedPos, graphCy);
        if (dropNode) {
          endDrag(dropNode.id(), renderedPos, graphCy);
        } else {
          // Dropped on empty space — offer to create a new knot and connect
          var source = dragSource;
          cancelDrag(graphCy);
          if (source) {
            showCreateAndConnectPopup(source, renderedPos, modelPos, graphCy);
          }
        }
      }

      // Right-click release: use proximity detection to find target node
      // (evt.target can be an edge, ghost node, or background — not just the intended node)
      graphCy.on('cxttapend', function (evt) {
        if (dragSource && dragMode === 'right') {
          resolveDrop(evt.renderedPosition, evt.position, graphCy);
        }
        if (dragMode === 'right') dragPending = null;
      });

      // Left-click release: complete alt-drag connection or cancel
      graphCy.on('tapend', function (evt) {
        if (!dragSource) return;
        if (dragMode === 'alt') {
          resolveDrop(evt.renderedPosition, evt.position, graphCy);
        } else if (dragMode === 'right') {
          // Safety: cancel stale right-click drags on left-click
          cancelDrag(graphCy);
        }
      });

      // Draw ghost edge while dragging
      graphCy.on('mousemove', function (evt) {
        if (!dragSource) return;
        var srcNode = graphCy.getElementById(dragSource);
        if (!srcNode || srcNode.empty()) return;

        removeGhostEdge(graphCy);
        // Highlight node being hovered
        graphCy.nodes('.drop-hover').removeClass('drop-hover');
        var hoverNode = graphCy.nodes().filter(function(n) {
          if (n.id() === dragSource || n.hasClass('ghost-node')) return false;
          var npos = n.renderedPosition();
          var dist = Math.sqrt(Math.pow(evt.renderedPosition.x - npos.x, 2) + Math.pow(evt.renderedPosition.y - npos.y, 2));
          return dist < 40;
        });
        if (hoverNode.length > 0) {
          hoverNode.first().addClass('drop-hover');
        }
        var dragLabel = document.getElementById('drag-connect-label');
        if (dragLabel) {
          dragLabel.style.left = (evt.originalEvent.clientX + 15) + 'px';
          dragLabel.style.top = (evt.originalEvent.clientY + 15) + 'px';
          if (hoverNode && hoverNode.length > 0) {
            dragLabel.textContent = 'Connect to ' + hoverNode.first().id();
            dragLabel.classList.add('drag-connect-label--active');
          } else {
            dragLabel.textContent = 'Drag to a scene to connect';
            dragLabel.classList.remove('drag-connect-label--active');
          }
        }
        var pos = evt.position;
        // Add temporary node and edge for visual feedback
        ghostEdge = {
          node: graphCy.add({
            group: 'nodes',
            data: { id: '__ghost_target__', label: '', size: 1, color: 'transparent', shape: 'ellipse' },
            position: { x: pos.x, y: pos.y },
            classes: 'ghost-node'
          }),
          edge: graphCy.add({
            group: 'edges',
            data: { id: '__ghost_edge__', source: dragSource, target: '__ghost_target__', label: '' },
            classes: 'ghost-edge'
          })
        };
      });
    }

    function startDrag(nodeId, graphCy) {
      dragSource = nodeId;
      var container = document.getElementById('cy');
      if (container) container.style.cursor = 'crosshair';
      // Disable node dragging while connecting
      var srcNode = graphCy.getElementById(nodeId);
      if (srcNode && !srcNode.empty()) srcNode.ungrabify();
      srcNode.addClass('drag-source');
      graphCy.nodes().not(srcNode).not('.ghost-node').addClass('drop-target');
      var dragLabel = document.getElementById('drag-connect-label');
      if (!dragLabel) {
        dragLabel = document.createElement('div');
        dragLabel.id = 'drag-connect-label';
        dragLabel.className = 'drag-connect-label';
        document.body.appendChild(dragLabel);
      }
      dragLabel.textContent = 'Drag to a scene to connect';
      dragLabel.hidden = false;
    }

    function endDrag(targetId, renderedPos, graphCy) {
      graphCy.nodes('.drag-source').removeClass('drag-source');
      graphCy.nodes('.drop-target').removeClass('drop-target');
      graphCy.nodes('.drop-hover').removeClass('drop-hover');
      var dragLabel = document.getElementById('drag-connect-label');
      if (dragLabel) dragLabel.hidden = true;
      if (!dragSource || dragSource === targetId) {
        cancelDrag(graphCy);
        return;
      }
      var source = dragSource;
      // Reset drag state but keep ghost edge visible during the popup
      graphCy.nodes().unlock();
      graphCy.nodes().grabify();
      dragSource = null;
      dragPending = null;
      dragMode = null;
      var container = document.getElementById('cy');
      if (container) container.style.cursor = '';
      // Snap ghost edge to the actual target node for a clean preview
      snapGhostToTarget(targetId, graphCy);
      showDragConnectPopup(source, targetId, renderedPos, graphCy);
    }

    function cancelDrag(graphCy) {
      graphCy.nodes('.drag-source').removeClass('drag-source');
      graphCy.nodes('.drop-target').removeClass('drop-target');
      graphCy.nodes('.drop-hover').removeClass('drop-hover');
      var dragLabel = document.getElementById('drag-connect-label');
      if (dragLabel) dragLabel.hidden = true;
      // Re-grabify and unlock all nodes to ensure none are stuck
      graphCy.nodes().unlock();
      graphCy.nodes().grabify();
      dragSource = null;
      dragPending = null;
      dragMode = null;
      removeGhostEdge(graphCy);
      var container = document.getElementById('cy');
      if (container) container.style.cursor = '';
    }

    function removeGhostEdge(graphCy) {
      if (ghostEdge) {
        if (ghostEdge.edge) graphCy.remove(ghostEdge.edge);
        if (ghostEdge.node) graphCy.remove(ghostEdge.node);
        ghostEdge = null;
      }
    }

    // Snap the ghost edge to point at the actual target node instead of the cursor
    function snapGhostToTarget(targetId, graphCy) {
      if (!ghostEdge) return;
      var targetNode = graphCy.getElementById(targetId);
      if (!targetNode || targetNode.empty()) return;
      // Remove the ghost node+edge and replace with an edge to the real target
      var sourceId = ghostEdge.edge ? ghostEdge.edge.data('source') : null;
      if (ghostEdge.edge) graphCy.remove(ghostEdge.edge);
      if (ghostEdge.node) graphCy.remove(ghostEdge.node);
      if (sourceId) {
        ghostEdge = {
          node: null,
          edge: graphCy.add({
            group: 'edges',
            data: { id: '__ghost_edge__', source: sourceId, target: targetId, label: '' },
            classes: 'ghost-edge'
          })
        };
      }
    }

    function showDragConnectPopup(source, target, pos, graphCy) {
      var title = document.getElementById('drag-connect-title');
      var textInput = document.getElementById('drag-connect-text');
      title.textContent = 'Add choice: ' + source + ' \u2192 ' + target;
      textInput.value = '';

      var container = document.getElementById('graph-container');
      var rect = container ? container.getBoundingClientRect() : { left: 0, top: 0 };
      popup.style.left = (rect.left + (pos ? pos.x : 200)) + 'px';
      popup.style.top = (rect.top + (pos ? pos.y : 200)) + 'px';
      popup.hidden = false;
      textInput.focus();

      var btnOk = document.getElementById('drag-connect-ok');
      var btnCancel = document.getElementById('drag-connect-cancel');

      function close() {
        popup.hidden = true;
        // Remove ghost edge preview on cancel
        if (graphCy) removeGhostEdge(graphCy);
        btnOk.removeEventListener('click', onOk);
        btnCancel.removeEventListener('click', close);
        textInput.removeEventListener('keydown', onEnter);
      }

      function onEnter(e) {
        if (e.key === 'Enter') { e.preventDefault(); onOk(); }
        if (e.key === 'Escape') close();
      }

      function onOk() {
        var text = textInput.value.trim();
        if (!text) { textInput.focus(); return; }

        pushUndo('add choice from "' + source + '" to "' + target + '"');

        var knot = state.parsedData.knots[source];
        if (knot) {
          knot.choices.push({
            text: text,
            target: target,
            condition: null,
            sticky: false
          });
          var newLine = '* [' + text + '] -> ' + target;
          if (knot.rawSource) {
            // Remove trailing -> END so the new choice is reachable
            // (reconstructSourceFromForm re-adds -> END only if there are no choices)
            var src = knot.rawSource.trimEnd();
            src = src.replace(/\n->\s*END\s*$/, '');
            knot.rawSource = src.trimEnd() + '\n\n' + newLine;
          }
          knot._modified = true;
        }

        // Remove ghost edge before reprocess rebuilds the graph with the real edge
        if (graphCy) removeGhostEdge(graphCy);
        popup.hidden = true;
        btnOk.removeEventListener('click', onOk);
        btnCancel.removeEventListener('click', close);
        textInput.removeEventListener('keydown', onEnter);
        reprocessAfterEdit(source);
      }

      btnOk.addEventListener('click', onOk);
      btnCancel.addEventListener('click', close);
      textInput.addEventListener('keydown', onEnter);
    }

    // Show a popup to create a new knot and connect it from the source knot
    function showCreateAndConnectPopup(source, renderedPos, modelPos, graphCy) {
      var container = document.getElementById('graph-container');
      var rect = container ? container.getBoundingClientRect() : { left: 0, top: 0 };

      // Reuse the drag-connect popup with extra fields
      var title = document.getElementById('drag-connect-title');
      var textInput = document.getElementById('drag-connect-text');
      title.textContent = 'New scene from "' + source + '"';
      textInput.value = '';
      textInput.placeholder = 'Scene name (e.g. explore_cave)';

      popup.style.left = (rect.left + renderedPos.x) + 'px';
      popup.style.top = (rect.top + renderedPos.y) + 'px';
      popup.hidden = false;
      textInput.focus();

      var btnOk = document.getElementById('drag-connect-ok');
      var btnCancel = document.getElementById('drag-connect-cancel');

      function close() {
        popup.hidden = true;
        textInput.placeholder = 'Choice text...';
        btnOk.removeEventListener('click', onOk);
        btnCancel.removeEventListener('click', close);
        textInput.removeEventListener('keydown', onEnter);
      }

      function onEnter(e) {
        if (e.key === 'Enter') { e.preventDefault(); onOk(); }
        if (e.key === 'Escape') close();
      }

      function onOk() {
        var name = textInput.value.trim().toLowerCase().replace(/[^a-z0-9_]/g, '_').replace(/_+/g, '_');
        if (!name) { textInput.focus(); return; }
        if (state.parsedData && state.parsedData.knots && state.parsedData.knots[name]) {
          textInput.value = name;
          textInput.style.borderColor = 'var(--error)';
          textInput.placeholder = 'Name already exists!';
          textInput.focus();
          setTimeout(function () { textInput.style.borderColor = ''; }, 1500);
          return;
        }

        pushUndo('create scene "' + name + '" from "' + source + '"');

        // Create the new knot source
        var newKnotSource = '=== ' + name + ' ===\nYour story continues here...\n\n-> END';

        // Add choice from source to new knot
        var sourceKnot = state.parsedData.knots[source];
        if (sourceKnot) {
          var choiceLine = '* [Go to ' + name.replace(/_/g, ' ') + '] -> ' + name;
          if (sourceKnot.rawSource) {
            var src = sourceKnot.rawSource.trimEnd();
            src = src.replace(/\n->\s*END\s*$/, '');
            sourceKnot.rawSource = src.trimEnd() + '\n\n' + choiceLine;
          }
          sourceKnot._modified = true;
        }

        // Append new knot to source
        state.rawSource = state.rawSource.trimEnd() + '\n\n' + newKnotSource + '\n';

        // Pre-set the new knot's position where the user dropped
        if (modelPos && window.storyGraph && window.storyGraph.setNodePosition) {
          window.storyGraph.setNodePosition(name, { x: modelPos.x, y: modelPos.y });
        }

        close();
        reprocessAfterEdit(name);
        selectKnot(name);
        showToast('Created "' + name + '" and connected from "' + source + '"');
      }

      btnOk.addEventListener('click', onOk);
      btnCancel.addEventListener('click', close);
      textInput.addEventListener('keydown', onEnter);
    }
  }

  // ============================================================
  // Character Management
  // ============================================================

  function bindCharacterEvents() {
    var btnAdd = document.getElementById('btn-add-character');
    var btnHeatmap = document.getElementById('btn-char-heatmap');

    if (btnAdd) {
      btnAdd.addEventListener('click', function () {
        openCharacterForm(-1);
      });
    }

    if (btnHeatmap) {
      btnHeatmap.addEventListener('click', function () {
        state.heatmapActive = !state.heatmapActive;
        btnHeatmap.classList.toggle('btn-primary', state.heatmapActive);
        btnHeatmap.classList.toggle('btn-secondary', !state.heatmapActive);
        if (!state.heatmapActive) {
          state.heatmapCharacter = null;
          var graphCy = window.storyGraph && window.storyGraph.getCy();
          if (graphCy) {
            graphCy.elements().removeClass('highlighted dimmed');
          }
        }
        renderCharacters();
      });
    }

    // Character form modal
    var formModal = document.getElementById('character-form-modal');
    if (!formModal) return;

    var btnSave = document.getElementById('character-form-save');
    var btnCancel = document.getElementById('character-form-cancel');
    var btnClose = document.getElementById('character-form-close');
    var backdrop = formModal.querySelector('.node-editor-backdrop');

    function closeForm() {
      formModal.hidden = true;
    }

    btnCancel && btnCancel.addEventListener('click', closeForm);
    btnClose && btnClose.addEventListener('click', closeForm);
    backdrop && backdrop.addEventListener('click', closeForm);

    btnSave && btnSave.addEventListener('click', function () {
      saveCharacterForm();
    });

    // Auto-generate key from display name
    var nameInput = document.getElementById('char-display-name');
    var keyInput = document.getElementById('char-key');
    if (nameInput && keyInput) {
      nameInput.addEventListener('input', function () {
        if (state.editingCharacterIdx === -1) {
          var name = nameInput.value.trim().toLowerCase().replace(/[^a-z0-9]/g, '_').replace(/_+/g, '_');
          keyInput.value = name;
        }
      });
    }
  }

  function openCharacterForm(editIdx) {
    var formModal = document.getElementById('character-form-modal');
    if (!formModal) return;

    state.editingCharacterIdx = editIdx;
    var title = document.getElementById('character-form-title');
    var errorEl = document.getElementById('character-form-error');
    errorEl.hidden = true;

    var nameInput = document.getElementById('char-display-name');
    var keyInput = document.getElementById('char-key');
    var shortInput = document.getElementById('char-short-name');
    var roleInput = document.getElementById('char-role');
    var colorInput = document.getElementById('char-color');
    var relInput = document.getElementById('char-relationship');

    if (editIdx >= 0 && state.characters[editIdx]) {
      var ch = state.characters[editIdx];
      title.textContent = 'Edit Character';
      nameInput.value = ch.name || '';
      keyInput.value = ch.key || '';
      shortInput.value = ch.shortName || '';
      roleInput.value = ch.role || '';
      colorInput.value = ch.color || '#4A90D9';
      relInput.value = (ch.relationship !== null && ch.relationship !== undefined) ? ch.relationship : 0;
      renderPortraitGrid(ch.portraits || {}, ch.key);
    } else {
      title.textContent = 'Add Character';
      nameInput.value = '';
      keyInput.value = '';
      shortInput.value = '';
      roleInput.value = '';
      colorInput.value = CHARACTER_COLORS[state.characters.length % CHARACTER_COLORS.length];
      relInput.value = '0';
      renderPortraitGrid({}, '');
    }

    formModal.hidden = false;
    nameInput.focus();
  }

  function saveCharacterForm() {
    var nameInput = document.getElementById('char-display-name');
    var keyInput = document.getElementById('char-key');
    var shortInput = document.getElementById('char-short-name');
    var roleInput = document.getElementById('char-role');
    var colorInput = document.getElementById('char-color');
    var relInput = document.getElementById('char-relationship');
    var errorEl = document.getElementById('character-form-error');

    var displayName = (nameInput.value || '').trim();
    var key = (keyInput.value || '').trim().toLowerCase();
    var shortName = (shortInput.value || '').trim() || displayName.toUpperCase().split(' ')[0];
    var role = (roleInput.value || '').trim();
    var color = colorInput.value || '#4A90D9';
    var initialRel = parseInt(relInput.value, 10) || 0;

    if (!displayName) {
      errorEl.textContent = 'Display name is required.';
      errorEl.hidden = false;
      return;
    }
    if (!key || !key.match(/^\w+$/)) {
      errorEl.textContent = 'Key must be alphanumeric/underscores only.';
      errorEl.hidden = false;
      return;
    }

    var editIdx = state.editingCharacterIdx;
    var isEdit = (editIdx >= 0);

    // Check for duplicate key (unless editing same)
    var varName = 'relationship_' + key;
    if (!isEdit) {
      if (state.parsedData && state.parsedData.variables && state.parsedData.variables[varName]) {
        errorEl.textContent = 'A character with key "' + key + '" already exists.';
        errorEl.hidden = false;
        return;
      }
    }

    pushUndo(isEdit ? 'edit character "' + displayName + '"' : 'add character "' + displayName + '"');

    if (!state.parsedData) {
      state.parsedData = { knots: {}, variables: {}, startKnot: 'start', metadata: {} };
    }
    if (!state.parsedData.variables) {
      state.parsedData.variables = {};
    }

    if (isEdit && state.characters[editIdx]) {
      var oldKey = state.characters[editIdx].key;
      var oldVarName = 'relationship_' + oldKey;

      // Rename variable if key changed
      if (oldKey !== key) {
        // Delete old variable
        delete state.parsedData.variables[oldVarName];

        // Rename in all knot sources
        var oldPattern = new RegExp('relationship_' + escapeRegex(oldKey), 'g');
        var knots = state.parsedData.knots;
        Object.keys(knots).forEach(function (kn) {
          if (knots[kn].rawSource) {
            knots[kn].rawSource = knots[kn].rawSource.replace(oldPattern, 'relationship_' + key);
          }
        });
      }

      var portraits = collectPortraitData();
      state.characters[editIdx] = {
        name: displayName,
        key: key,
        shortName: shortName,
        role: role,
        color: color,
        relationship: initialRel,
        portraits: portraits,
        knots: state.characters[editIdx].knots || []
      };
    } else {
      var portraits = collectPortraitData();
      state.characters.push({
        name: displayName,
        key: key,
        shortName: shortName,
        role: role,
        color: color,
        relationship: initialRel,
        portraits: portraits,
        knots: []
      });
    }

    // Update/add variable
    state.parsedData.variables[varName] = {
      initial: String(initialRel),
      type: 'number',
      line: 0
    };

    // Also add to KNOWN_CHARACTERS if not present
    var capName = displayName.split(' ')[0];
    if (KNOWN_CHARACTERS.indexOf(capName) === -1) {
      KNOWN_CHARACTERS.push(capName);
    }

    document.getElementById('character-form-modal').hidden = true;
    reprocessAfterEdit();
    showToast(isEdit ? 'Updated character "' + displayName + '"' : 'Added character "' + displayName + '"');
  }

  // ============================================================
  // Portrait Management
  // ============================================================

  // Check if a string is an embedded data URL
  function isDataUrl(str) {
    return str && str.indexOf('data:') === 0;
  }

  // Resolve portrait src for display — data URLs used as-is, paths prefixed with ../
  function portraitSrc(value) {
    if (!value) return '';
    if (isDataUrl(value)) return value;
    return '../' + value;
  }

  function renderPortraitGrid(portraits, charKey) {
    var grid = document.getElementById('portrait-grid');
    if (!grid) return;

    portraits = portraits || {};
    var html = '';

    // Show only tiers this character has — no hardcoded defaults
    var tiers = Object.keys(portraits);
    // Ensure 'default' is first if present
    if (tiers.indexOf('default') > 0) {
      tiers.splice(tiers.indexOf('default'), 1);
      tiers.unshift('default');
    }
    // If no tiers at all, show just 'default' as a starting point
    if (tiers.length === 0) {
      tiers = ['default'];
    }

    tiers.forEach(function (tier) {
      var value = portraits[tier] || '';
      var isEmbed = isDataUrl(value);
      html += '<div class="portrait-row" data-tier="' + escapeHtml(tier) + '">';
      html += '<span class="portrait-tier-name">' + escapeHtml(tier) + '</span>';

      if (value) {
        html += '<img class="portrait-preview" src="' + escapeHtml(portraitSrc(value)) + '" alt="' + escapeHtml(tier) + '" onerror="this.className=\'portrait-preview-empty\';this.innerHTML=\'?\';this.src=\'\'">';
      } else {
        html += '<span class="portrait-preview-empty">+</span>';
      }

      // For embedded images show a truncated label; for paths show editable input
      if (isEmbed) {
        html += '<span class="portrait-embedded-label">Embedded image</span>';
        html += '<input class="portrait-path" type="hidden" value="' + escapeHtml(value) + '" data-tier="' + escapeHtml(tier) + '">';
      } else {
        html += '<input class="portrait-path" type="text" value="' + escapeHtml(value) + '" placeholder="Browse or enter path..." data-tier="' + escapeHtml(tier) + '">';
      }

      html += '<label class="portrait-upload-btn">Browse<input type="file" accept="image/*" data-tier="' + escapeHtml(tier) + '" hidden></label>';

      // All tiers except 'default' can be removed
      if (tier !== 'default') {
        html += '<button class="portrait-remove-btn" data-tier="' + escapeHtml(tier) + '" title="Remove tier">&times;</button>';
      }

      html += '</div>';
    });

    grid.innerHTML = html;

    // Bind file inputs — convert to data URL on browse
    grid.querySelectorAll('input[type="file"]').forEach(function (fileInput) {
      fileInput.addEventListener('change', function (e) {
        var tier = fileInput.getAttribute('data-tier');
        if (!e.target.files.length) return;
        var file = e.target.files[0];

        // Validate size (max 200KB for embedded portraits)
        if (file.size > 200 * 1024) {
          alert('Portrait image should be under 200KB for best performance. This image is ' + Math.round(file.size / 1024) + 'KB.\n\nTip: Use a smaller or more compressed image.');
          return;
        }

        var reader = new FileReader();
        reader.onload = function (re) {
          var dataUrl = re.target.result;

          // Store data URL in the hidden/text input
          var pathInput = grid.querySelector('input.portrait-path[data-tier="' + tier + '"]');
          if (pathInput) pathInput.value = dataUrl;

          // Re-render this tier's row with the embedded image
          var currentPortraits = collectPortraitData();
          currentPortraits[tier] = dataUrl;
          var ck = document.getElementById('char-key').value.trim() || '';
          renderPortraitGrid(currentPortraits, ck);
        };
        reader.readAsDataURL(file);
      });
    });

    // Bind path input changes to update preview (for manual file path entry)
    grid.querySelectorAll('input.portrait-path[type="text"]').forEach(function (input) {
      input.addEventListener('change', function () {
        var row = input.closest('.portrait-row');
        var preview = row.querySelector('.portrait-preview, .portrait-preview-empty');
        if (preview && input.value) {
          var img = document.createElement('img');
          img.className = 'portrait-preview';
          img.src = portraitSrc(input.value);
          img.alt = input.getAttribute('data-tier');
          img.onerror = function () { img.className = 'portrait-preview-empty'; img.innerHTML = '?'; img.src = ''; };
          preview.replaceWith(img);
        }
      });
    });

    // Bind remove buttons for custom tiers
    grid.querySelectorAll('.portrait-remove-btn').forEach(function (btn) {
      btn.addEventListener('click', function () {
        var row = btn.closest('.portrait-row');
        if (row) row.remove();
      });
    });

    // Bind "Add portrait tier" button
    var addBtn = document.getElementById('btn-add-portrait-tier');
    if (addBtn) {
      // Remove old listeners
      var newAddBtn = addBtn.cloneNode(true);
      addBtn.parentNode.replaceChild(newAddBtn, addBtn);
      newAddBtn.addEventListener('click', function () {
        var tierName = prompt('Enter tier name (e.g., "scared", "confident", "damage_control"):');
        if (!tierName) return;
        tierName = tierName.trim().toLowerCase().replace(/[^a-z0-9_]/g, '_');
        if (!tierName) return;

        // Check if already exists
        if (grid.querySelector('[data-tier="' + tierName + '"]')) {
          alert('Tier "' + tierName + '" already exists.');
          return;
        }

        var currentPortraits = collectPortraitData();
        currentPortraits[tierName] = '';
        var charKey = document.getElementById('char-key').value.trim() || '';
        renderPortraitGrid(currentPortraits, charKey);
      });
    }
  }

  function collectPortraitData() {
    var grid = document.getElementById('portrait-grid');
    if (!grid) return {};
    var portraits = {};
    grid.querySelectorAll('input.portrait-path').forEach(function (input) {
      var tier = input.getAttribute('data-tier');
      var path = input.value.trim();
      if (tier && path) {
        portraits[tier] = path;
      }
    });
    return portraits;
  }

  function getCharacterPortrait(charName) {
    if (!state.characters) return null;
    var ch = state.characters.find(function (c) {
      return c.name === charName || c.name.split(' ')[0] === charName;
    });
    if (ch && ch.portraits && ch.portraits['default']) {
      return ch.portraits['default'];
    }
    return null;
  }

  // Try to load portrait/character data from a project's characters.js
  function loadPortraitsFromProject() {
    if (!projectConfig.charactersPath) return;
    fetch(projectConfig.charactersPath)
      .then(function (resp) { return resp.ok ? resp.text() : ''; })
      .then(function (text) {
        if (!text) return;

        // Parse each character profile block individually
        // Match top-level keys in CHARACTER_PROFILES: key: { ... }
        // We need to handle nested braces, so use a manual brace counter
        var startMatch = text.match(/CHARACTER_PROFILES\s*=\s*\{/);
        if (!startMatch) return;

        var pos = startMatch.index + startMatch[0].length;
        var len = text.length;

        while (pos < len) {
          // Skip whitespace and commas
          while (pos < len && /[\s,]/.test(text[pos])) pos++;
          if (pos >= len || text[pos] === '}') break;

          // Match key: {
          var keyMatch = text.substring(pos).match(/^(\w+)\s*:\s*\{/);
          if (!keyMatch) break;

          var charKey = keyMatch[1];
          pos += keyMatch[0].length;

          // Find matching closing brace (handle nesting)
          var depth = 1;
          var blockStart = pos;
          while (pos < len && depth > 0) {
            if (text[pos] === '{') depth++;
            else if (text[pos] === '}') depth--;
            pos++;
          }
          var blockContent = text.substring(blockStart, pos - 1);

          // Extract fields from this character block
          var nameMatch = blockContent.match(/name:\s*'([^']+)'/);
          var roleMatch = blockContent.match(/role:\s*'([^']+)'/);
          var colorMatch = blockContent.match(/color:\s*'([^']+)'/);
          var variableMatch = blockContent.match(/variable:\s*'([^']+)'/);
          var initialMatch = blockContent.match(/initial:\s*'([^']+)'/);
          var startValueMatch = blockContent.match(/startValue:\s*(\d+|null)/);

          // Extract portraits
          var portraits = {};
          var portraitsMatch = blockContent.match(/portraits:\s*\{([^}]+)\}/);
          if (portraitsMatch) {
            var pathRegex = /(\w+):\s*'([^']+)'/g;
            var pm;
            while ((pm = pathRegex.exec(portraitsMatch[1])) !== null) {
              portraits[pm[1]] = pm[2];
            }
          }

          var charName = nameMatch ? nameMatch[1] : charKey.charAt(0).toUpperCase() + charKey.slice(1);
          var charRole = roleMatch ? roleMatch[1] : '';
          var charColor = colorMatch ? colorMatch[1] : '#4A90D9';
          var varName = variableMatch ? variableMatch[1] : null;
          var startVal = startValueMatch ? startValueMatch[1] : '0';

          // Find or create character in state
          var existing = state.characters.find(function (c) { return c.key === charKey; });
          if (!existing) {
            // Check if matched by variable name (e.g., doug uses relationship_editor)
            if (varName) {
              existing = state.characters.find(function (c) {
                return 'relationship_' + c.key === varName;
              });
            }
          }

          if (existing) {
            // Update existing with game data
            existing.name = charName;
            if (charRole) existing.role = charRole;
            existing.color = charColor;
            if (Object.keys(portraits).length > 0) existing.portraits = portraits;
            if (initialMatch) existing.shortName = initialMatch[1];
          } else {
            // Add new character (e.g., Marcus who has no relationship variable)
            state.characters.push({
              name: charName,
              key: charKey,
              shortName: initialMatch ? initialMatch[1] : charKey.charAt(0).toUpperCase(),
              role: charRole,
              color: charColor,
              relationship: (startVal && startVal !== 'null') ? startVal : null,
              portraits: portraits,
              knots: []
            });
            // Add to known characters list
            var firstName = charName.split(' ')[0];
            if (KNOWN_CHARACTERS.indexOf(firstName) === -1) {
              KNOWN_CHARACTERS.push(firstName);
            }
          }
        }

        // Re-render to show all characters with portraits
        renderCharacters();
      })
      .catch(function (e) { console.warn('Could not load characters.js:', e); });
  }

  function deleteCharacter(charIdx) {
    if (charIdx < 0 || !state.characters[charIdx]) return;
    var ch = state.characters[charIdx];

    var knotList = ch.knots || [];
    var details = '';
    if (knotList.length > 0) {
      details = 'This character appears in these knots:\n' + knotList.join(', ');
    }

    showConfirmDialog(
      'Delete Character',
      'Delete character "' + ch.name + '"? This will remove the relationship variable.',
      details,
      function () {
        pushUndo('delete character "' + ch.name + '"');

        var varName = 'relationship_' + ch.key;
        if (state.parsedData && state.parsedData.variables) {
          delete state.parsedData.variables[varName];
        }

        // Optionally remove mutations from knots
        if (state.parsedData && state.parsedData.knots) {
          var knots = state.parsedData.knots;
          Object.keys(knots).forEach(function (kn) {
            if (knots[kn].rawSource) {
              var pattern = new RegExp('^\\s*~\\s+' + escapeRegex(varName) + '\\s*[=+\\-].*$', 'gm');
              knots[kn].rawSource = knots[kn].rawSource.replace(pattern, '').replace(/\n\n\n+/g, '\n\n');
            }
          });
        }

        state.characters.splice(charIdx, 1);
        reprocessAfterEdit();
        showToast('Deleted character "' + ch.name + '"');
      }
    );
  }

  // ============================================================
  // Enhanced Characters Panel Rendering (overrides original)
  // ============================================================

  // Save original renderCharacters before overriding
  var _origRenderCharacters = renderCharacters;

  renderCharacters = function () {
    if (!state.parsedData || !state.parsedData.knots) {
      dom.charactersEmpty && (dom.charactersEmpty.style.display = '');
      dom.charactersList && (dom.charactersList.innerHTML = '');
      return;
    }

    var knots = state.parsedData.knots;
    var variables = state.parsedData.variables || {};

    // Auto-discover characters from the loaded story
    var characterMap = {};
    var colorIdx = state.characters.length;

    function ensureCharMap(charKey, charName, relationship) {
      charKey = charKey.toLowerCase();
      if (!charName) charName = charKey.charAt(0).toUpperCase() + charKey.slice(1);
      // Check state.characters first
      var existing = state.characters.find(function (c) { return c.key === charKey; });
      if (existing) {
        if (relationship !== undefined) existing.relationship = relationship;
        return;
      }
      if (!characterMap[charKey]) {
        characterMap[charKey] = {
          name: charName,
          key: charKey,
          shortName: charName.toUpperCase(),
          role: '',
          color: CHARACTER_COLORS[(colorIdx++) % CHARACTER_COLORS.length],
          relationship: relationship !== undefined ? relationship : null,
          knots: []
        };
      } else if (relationship !== undefined) {
        characterMap[charKey].relationship = relationship;
      }
    }

    // 1. Discover from CHARACTER: tags on knots
    Object.keys(knots).forEach(function (knotName) {
      var tags = knots[knotName].tags || [];
      tags.forEach(function (tag) {
        var match = tag.match(/^CHARACTER:\s*(.+)$/i);
        if (match) ensureCharMap(match[1].trim());
      });
    });

    // 2. Discover from relationship/trust/loyalty/rep variables
    Object.keys(variables).forEach(function (varName) {
      var match = varName.match(/^(?:relationship|trust|loyalty|rep)_(\w+)$/i);
      if (match) {
        var val = variables[varName];
        var initial = (typeof val === 'object' && val !== null) ? val.initial : val;
        ensureCharMap(match[1], null, initial);
      }
    });

    // 3. Include KNOWN_CHARACTERS (only adds if not already found)
    KNOWN_CHARACTERS.forEach(function (name) {
      ensureCharMap(name.toLowerCase(), name);
    });

    // Merge discovered characters into state.characters
    Object.keys(characterMap).forEach(function (key) {
      var exists = state.characters.some(function (c) { return c.key === key; });
      if (!exists) {
        state.characters.push(characterMap[key]);
      }
    });

    // Scan knots for character mentions
    state.characters.forEach(function (ch) {
      ch.knots = [];
      ch.mentionCounts = {};
      Object.keys(knots).forEach(function (knotName) {
        var content = (knots[knotName].rawSource || '').toLowerCase();
        var namePattern = new RegExp(ch.name.toLowerCase().split(' ')[0], 'gi');
        var matches = content.match(namePattern);
        if (matches && matches.length > 0) {
          ch.knots.push(knotName);
          ch.mentionCounts[knotName] = matches.length;
        }
      });
    });

    // Filter to characters that appear or have relationship
    var activeCharacters = state.characters.filter(function (c) {
      return c.knots.length > 0 || c.relationship !== null;
    });

    if (activeCharacters.length === 0 && state.characters.length === 0) {
      dom.charactersEmpty && (dom.charactersEmpty.style.display = '');
      dom.charactersList && (dom.charactersList.innerHTML = '');
      return;
    }

    dom.charactersEmpty && (dom.charactersEmpty.style.display = 'none');

    var html = '';
    activeCharacters.sort(function (a, b) { return a.name.localeCompare(b.name); });

    activeCharacters.forEach(function (ch, displayIdx) {
      // Find actual index in state.characters
      var actualIdx = state.characters.indexOf(ch);
      var isHeatmapTarget = state.heatmapActive && state.heatmapCharacter === actualIdx;

      html += '<div class="character-card' + (isHeatmapTarget ? ' heatmap-active' : '') + '" data-char-idx="' + actualIdx + '">';
      html += '<div class="character-card-header">';
      // Portrait thumbnail — supports data URLs and file paths
      var defaultPortrait = ch.portraits && ch.portraits['default'];
      if (defaultPortrait) {
        var thumbSrc = isDataUrl(defaultPortrait) ? defaultPortrait : ('../' + escapeHtml(defaultPortrait));
        html += '<img class="character-card-portrait" src="' + thumbSrc + '" alt="" onerror="this.style.display=\'none\'" style="width:24px;height:24px;border-radius:50%;object-fit:cover;border:2px solid ' + (ch.color || '#4A90D9') + ';flex-shrink:0">';
      } else {
        html += '<span class="character-color-dot" style="background:' + (ch.color || '#4A90D9') + '"></span>';
      }
      html += '<span class="character-name">' + escapeHtml(ch.name) + '</span>';
      if (ch.relationship !== null && ch.relationship !== undefined) {
        html += '<span class="character-relationship">rel: ' + ch.relationship + '</span>';
      }
      html += '<span class="character-knot-count">' + ch.knots.length + ' knots</span>';
      html += '<span class="character-card-actions">';
      html += '<button class="btn btn-link char-edit-btn" data-idx="' + actualIdx + '" title="Edit">Edit</button>';
      html += '<button class="btn btn-link char-delete-btn" data-idx="' + actualIdx + '" title="Delete" style="color:var(--error)">Del</button>';
      html += '</span>';
      html += '</div>';

      if (ch.role) {
        html += '<div class="character-meta">' + escapeHtml(ch.role) + '</div>';
      }

      // Knot links hidden — character knot count shown in header

      html += '</div>';
    });

    dom.charactersList.innerHTML = html;

    // Bind clicks
    dom.charactersList.querySelectorAll('.character-knot-link[data-knot]').forEach(function (el) {
      el.addEventListener('click', function () {
        var knotName = el.getAttribute('data-knot');
        if (knotName) selectKnot(knotName);
      });
    });

    dom.charactersList.querySelectorAll('.char-edit-btn').forEach(function (el) {
      el.addEventListener('click', function (e) {
        e.stopPropagation();
        var idx = parseInt(el.getAttribute('data-idx'), 10);
        openCharacterForm(idx);
      });
    });

    dom.charactersList.querySelectorAll('.char-delete-btn').forEach(function (el) {
      el.addEventListener('click', function (e) {
        e.stopPropagation();
        var idx = parseInt(el.getAttribute('data-idx'), 10);
        deleteCharacter(idx);
      });
    });

    // Heatmap click: click on character card to highlight
    if (state.heatmapActive) {
      dom.charactersList.querySelectorAll('.character-card').forEach(function (card) {
        card.style.cursor = 'pointer';
        card.addEventListener('click', function () {
          var idx = parseInt(card.getAttribute('data-char-idx'), 10);
          activateHeatmap(idx);
        });
      });
    }
  };

  function activateHeatmap(charIdx) {
    if (!state.heatmapActive) return;
    var ch = state.characters[charIdx];
    if (!ch) return;

    state.heatmapCharacter = charIdx;

    var graphCy = window.storyGraph && window.storyGraph.getCy();
    if (!graphCy) return;

    graphCy.elements().addClass('dimmed').removeClass('highlighted');

    // Get max mention count for intensity scaling
    var maxMentions = 1;
    Object.keys(ch.mentionCounts || {}).forEach(function (kn) {
      if (ch.mentionCounts[kn] > maxMentions) maxMentions = ch.mentionCounts[kn];
    });

    (ch.knots || []).forEach(function (knotName) {
      var node = graphCy.getElementById(knotName);
      if (node && !node.empty()) {
        node.removeClass('dimmed').addClass('highlighted');
        var count = (ch.mentionCounts && ch.mentionCounts[knotName]) || 1;
        var intensity = 0.4 + (count / maxMentions) * 0.6;
        node.style('background-opacity', intensity);
      }
    });

    renderCharacters();
  }

  // ============================================================
  // Enhanced showKnotInspector (add edit/delete buttons to choices/vars)
  // ============================================================

  // We need to augment showKnotInspector after it runs, to add action buttons.
  // Override it by wrapping.
  var _origShowKnotInspector = showKnotInspector;

  showKnotInspector = function (name) {
    _origShowKnotInspector(name);

    if (!state.parsedData || !state.parsedData.knots || !state.parsedData.knots[name]) return;
    var knot = state.parsedData.knots[name];

    // Add edit/delete buttons to each choice item
    var choiceItems = dom.inspectorChoices.querySelectorAll('.choice-item');
    choiceItems.forEach(function (item, idx) {
      var actions = document.createElement('span');
      actions.className = 'choice-item-actions';
      actions.innerHTML =
        '<button class="btn btn-link choice-edit-btn" data-idx="' + idx + '" title="Edit">E</button>' +
        '<button class="btn btn-link choice-del-btn" data-idx="' + idx + '" title="Delete" style="color:var(--error)">X</button>';
      item.appendChild(actions);
    });

    // Bind choice edit/delete
    dom.inspectorChoices.querySelectorAll('.choice-edit-btn').forEach(function (btn) {
      btn.addEventListener('click', function (e) {
        e.stopPropagation();
        editChoice(name, parseInt(btn.getAttribute('data-idx'), 10));
      });
    });
    dom.inspectorChoices.querySelectorAll('.choice-del-btn').forEach(function (btn) {
      btn.addEventListener('click', function (e) {
        e.stopPropagation();
        var idx = parseInt(btn.getAttribute('data-idx'), 10);
        var choice = knot.choices[idx];
        showConfirmDialog('Delete Choice', 'Delete choice "' + (choice ? choice.text : '') + '"?', '', function () {
          deleteChoice(name, idx);
        });
      });
    });

    // Add edit/delete buttons to variable items
    var varItems = dom.inspectorVarsSet.querySelectorAll('.var-item');
    varItems.forEach(function (item) {
      var varName = item.querySelector('.var-name');
      if (varName) {
        var vn = varName.textContent;
        var actions = document.createElement('span');
        actions.className = 'var-item-actions';
        actions.innerHTML =
          '<button class="btn btn-link var-del-btn" data-var="' + escapeHtml(vn) + '" title="Delete" style="color:var(--error)">X</button>';
        item.appendChild(actions);
      }
    });

    dom.inspectorVarsSet.querySelectorAll('.var-del-btn').forEach(function (btn) {
      btn.addEventListener('click', function (e) {
        e.stopPropagation();
        var vn = btn.getAttribute('data-var');
        showConfirmDialog('Delete Variable Mutation', 'Remove "' + vn + '" mutation from this knot?', '', function () {
          deleteVarMutation(name, vn);
        });
      });
    });
  };

  // ============================================================
  // Pattern Library
  // ============================================================

  function bindPatternLibrary() {
    var btn = document.getElementById('btn-patterns');
    if (btn) btn.addEventListener('click', openPatternLibrary);
  }

  function openPatternLibrary() {
    var modal = document.getElementById('pattern-library-modal');
    if (!modal || !window.patternLibrary) return;

    var tabs = document.getElementById('pattern-library-tabs');
    var list = document.getElementById('pattern-library-list');
    var closeBtn = document.getElementById('pattern-library-close');
    var backdrop = modal.querySelector('.node-editor-backdrop');

    function close() { modal.hidden = true; }
    closeBtn.addEventListener('click', close);
    backdrop.addEventListener('click', close);

    // Build category tabs
    var categories = window.patternLibrary.getCategories();
    tabs.innerHTML = '';
    var activeCategory = categories[0].id;

    categories.forEach(function (cat) {
      var tab = document.createElement('button');
      tab.className = 'pattern-tab' + (cat.id === activeCategory ? ' active' : '');
      tab.textContent = cat.icon + ' ' + cat.name;
      tab.addEventListener('click', function () {
        tabs.querySelectorAll('.pattern-tab').forEach(function (t) { t.classList.remove('active'); });
        tab.classList.add('active');
        activeCategory = cat.id;
        renderPatterns(cat.id);
      });
      tabs.appendChild(tab);
    });

    function renderPatterns(catId) {
      var patterns = window.patternLibrary.getPatternsByCategory(catId);
      list.innerHTML = '';

      patterns.forEach(function (pat) {
        var card = document.createElement('div');
        card.className = 'pattern-card';

        var diffColors = { beginner: '#50C878', intermediate: '#F5A623', advanced: '#E74C3C' };

        card.innerHTML = '<div class="pattern-card-header">' +
          '<h4 class="pattern-card-name">' + escapeHtml(pat.name) + '</h4>' +
          '<span class="pattern-card-difficulty" style="color:' + (diffColors[pat.difficulty] || 'inherit') + '">' +
          pat.difficulty + '</span>' +
          '</div>' +
          '<p class="pattern-card-desc">' + escapeHtml(pat.description) + '</p>' +
          (pat.variables.length > 0 ? '<p class="pattern-card-vars">Needs: ' +
            pat.variables.map(function (v) { return '<code>' + escapeHtml(v.replace(/^VAR\s+/, '').split('=')[0].trim()) + '</code>'; }).join(', ') +
          '</p>' : '') +
          '<div class="pattern-card-actions">' +
          '<button class="btn btn-sm btn-secondary pattern-preview-btn">Preview</button>' +
          '<button class="btn btn-sm btn-primary pattern-insert-btn">Insert into Story</button>' +
          '</div>';

        // Preview toggle
        var previewEl = null;
        card.querySelector('.pattern-preview-btn').addEventListener('click', function () {
          if (previewEl) {
            previewEl.remove();
            previewEl = null;
            return;
          }
          var existingKnots = (state.parsedData && state.parsedData.knots) ? state.parsedData.knots : {};
          var prefix = window.patternLibrary.generatePrefix(pat.id.replace(/_/g, ''), existingKnots);
          var source = pat.source(prefix);
          previewEl = document.createElement('pre');
          previewEl.className = 'pattern-preview';
          previewEl.textContent = source;
          card.appendChild(previewEl);
        });

        // Insert
        card.querySelector('.pattern-insert-btn').addEventListener('click', function () {
          if (!state.parsedData) return;
          var existingKnots = state.parsedData.knots || {};
          var prefix = window.patternLibrary.generatePrefix(pat.id.replace(/_/g, ''), existingKnots);
          var source = pat.source(prefix);

          pushUndo('insert pattern "' + pat.name + '"');

          // Add variables if needed
          var varsToAdd = [];
          pat.variables.forEach(function (varLine) {
            var varName = varLine.replace(/^VAR\s+/, '').split('=')[0].trim();
            if (!state.parsedData.variables || !state.parsedData.variables[varName]) {
              varsToAdd.push(varLine);
            }
          });

          if (varsToAdd.length > 0) {
            // Prepend variables at the top of the source
            state.rawSource = varsToAdd.join('\n') + '\n' + state.rawSource;
          }

          var separator = state.rawSource.trimEnd().length > 0 ? '\n\n' : '';
          state.rawSource = state.rawSource.trimEnd() + separator + source + '\n';

          modal.hidden = true;

          // Get the first knot name from the pattern
          var firstKnot = null;
          var headerMatch = source.match(/^===\s*(\w+)\s*===/m);
          if (headerMatch) firstKnot = headerMatch[1];

          reprocessAfterEdit(firstKnot);
          if (firstKnot) selectKnot(firstKnot);
          showToast('Inserted "' + pat.name + '" pattern');
        });

        list.appendChild(card);
      });
    }

    renderPatterns(activeCategory);
    modal.hidden = false;
    setTimeout(function () { showContextTutorial('patterns'); }, 500);
  }

  // ============================================================
  // "What's Next?" Suggestion Engine
  // ============================================================

  function computeSuggestions() {
    var suggestions = [];
    if (!state.parsedData) return suggestions;

    var knots = state.parsedData.knots || {};
    var knotNames = Object.keys(knots);
    var variables = state.parsedData.variables || {};
    var errors = (state.validationResults && state.validationResults.errors) || [];
    var warnings = (state.validationResults && state.validationResults.warnings) || [];

    // No story loaded
    if (knotNames.length === 0) {
      suggestions.push({
        icon: '\u2795',
        text: 'Start by creating a new story or loading an existing .ink file.',
        action: 'new',
        priority: 10
      });
      return suggestions;
    }

    // Has errors — fix them first
    if (errors.length > 0) {
      suggestions.push({
        icon: '\u274C',
        text: 'Fix ' + errors.length + ' error' + (errors.length !== 1 ? 's' : '') + ' to make your story playable. Click an error in the validation panel to jump to it.',
        action: 'validate',
        priority: 9
      });
    }

    // Story has no endings
    var hasEnding = knotNames.some(function (n) {
      return knots[n].type === 'ending' || (knots[n].diverts || []).indexOf('END') !== -1;
    });
    if (!hasEnding && knotNames.length > 1) {
      suggestions.push({
        icon: '\uD83C\uDFC1',
        text: 'Your story has no ending yet. Add a scene with type "Ending" or include "-> END" in a scene.',
        action: 'add_ending',
        priority: 8
      });
    }

    // Has orphan scenes
    var orphans = warnings.filter(function (w) { return w.type === 'orphan'; });
    if (orphans.length > 0) {
      suggestions.push({
        icon: '\uD83D\uDD17',
        text: orphans.length + ' scene' + (orphans.length !== 1 ? 's are' : ' is') + ' not connected to any other scene. Connect them with choices or diverts.',
        action: 'fix_orphans',
        priority: 7
      });
    }

    // Dead ends
    var deadEnds = errors.filter(function (e) { return e.type === 'dead_end'; });
    if (deadEnds.length > 0) {
      suggestions.push({
        icon: '\u26D4',
        text: deadEnds.length + ' scene' + (deadEnds.length !== 1 ? 's are' : ' is') + ' a dead end. Add choices or connect them to other scenes.',
        action: 'fix_dead_ends',
        priority: 7
      });
    }

    // No variables yet — suggest adding some for interactivity
    if (Object.keys(variables).length === 0 && knotNames.length >= 3) {
      suggestions.push({
        icon: '\uD83D\uDCCA',
        text: 'Add variables to track reader choices and create branching paths. Use the Variables tab in the inspector.',
        action: 'add_variable',
        priority: 5
      });
    }

    // Few scenes — encourage growth
    if (knotNames.length >= 1 && knotNames.length <= 3 && errors.length === 0) {
      suggestions.push({
        icon: '\u2728',
        text: 'Your story is off to a great start! Add more scenes to flesh it out. Try the "Add Scene" button or right-click the graph.',
        action: 'add_scene',
        priority: 4
      });
    }

    // Story looks healthy — suggest preview
    if (errors.length === 0 && knotNames.length >= 3 && hasEnding) {
      suggestions.push({
        icon: '\u25B6',
        text: 'Your story looks ready to test! Click "Preview" to play through it and check the experience.',
        action: 'preview',
        priority: 3
      });
    }

    // Has many scenes but no hub
    var hasHub = knotNames.some(function (n) { return knots[n].type === 'hub'; });
    if (!hasHub && knotNames.length >= 6) {
      suggestions.push({
        icon: '\uD83D\uDDFA',
        text: 'Consider adding a Hub scene \u2014 a central location readers return to. This helps organize larger stories.',
        action: 'suggest_hub',
        priority: 3
      });
    }

    // No decision nodes
    var hasDecision = knotNames.some(function (n) { return knots[n].type === 'decision'; });
    if (!hasDecision && knotNames.length >= 4) {
      suggestions.push({
        icon: '\u2696',
        text: 'Add a Decision scene where readers make a meaningful choice that affects the story.',
        action: 'suggest_decision',
        priority: 2
      });
    }

    // Sort by priority (highest first)
    suggestions.sort(function (a, b) { return b.priority - a.priority; });

    // Return top 3
    return suggestions.slice(0, 3);
  }

  function renderSuggestions() {
    var bar = document.getElementById('suggestions-bar');
    var list = document.getElementById('suggestions-list');
    if (!bar || !list) return;

    var suggestions = computeSuggestions();

    if (suggestions.length === 0) {
      bar.hidden = true;
      return;
    }

    list.innerHTML = suggestions.map(function (s) {
      return '<li class="suggestion-item" data-action="' + s.action + '">' +
        '<span class="suggestion-icon">' + s.icon + '</span>' +
        '<span class="suggestion-text">' + s.text + '</span>' +
        '</li>';
    }).join('');

    // Bind click actions
    list.querySelectorAll('.suggestion-item').forEach(function (item) {
      item.addEventListener('click', function () {
        var action = item.getAttribute('data-action');
        handleSuggestionAction(action);
      });
    });

    bar.hidden = false;
  }

  function handleSuggestionAction(action) {
    switch (action) {
      case 'new':
        if (dom.btnNew) dom.btnNew.click();
        break;
      case 'validate':
        if (dom.validationPanel) dom.validationPanel.classList.remove('collapsed');
        document.body.classList.add('validation-open');
        break;
      case 'add_ending':
      case 'add_scene':
      case 'suggest_hub':
      case 'suggest_decision':
        openAddKnotModal();
        break;
      case 'add_variable':
        var varsTab = document.querySelector('.inspector-tab[data-tab="variables"]');
        if (varsTab) varsTab.click();
        break;
      case 'preview':
        var btnPreview = document.getElementById('btn-preview');
        if (btnPreview) btnPreview.click();
        break;
      case 'fix_orphans':
      case 'fix_dead_ends':
        if (dom.validationPanel) dom.validationPanel.classList.remove('collapsed');
        document.body.classList.add('validation-open');
        break;
    }
  }

  function bindSuggestions() {
    var closeBtn = document.getElementById('suggestions-close');
    if (closeBtn) {
      closeBtn.addEventListener('click', function () {
        var bar = document.getElementById('suggestions-bar');
        if (bar) bar.hidden = true;
      });
    }
  }

  // ============================================================
  // Expose API
  // ============================================================

  window.editor = {
    parsedData: null,
    validationResults: null,

    loadFile: loadFile,
    loadFromProject: loadFromProject,
    newStory: newStory,
    validate: validate,
    exportInk: exportInk,
    selectKnot: selectKnot,
    getKnotSource: getKnotSource,

    // Called by graph.js
    showKnotInspector: function (name) { showKnotInspector(name); },
    showMultiInspector: function (names) { showMultiInspector(names); },
    showEdgeInspector: showEdgeInspector,
    clearInspector: clearInspector,
    onGraphReady: function () { onGraphReady(); },

    // Editing
    openNodeEditor: openNodeEditor,
    openAddKnotModal: openAddKnotModal,
    deleteKnotWithConfirm: deleteKnotWithConfirm,
    undo: undo,
    redo: redo,
    rebuildSource: rebuildSource,
    getTypeDisplayName: getTypeDisplayName,
    pushUndo: pushUndo,
    reprocessAfterEdit: reprocessAfterEdit,
    processSource: processSource,
    showToast: showToast,

    // Expose state via getters
    get state() { return state; }
  };

  // --- Public API for game integration ---
  window.TellStory = {
    /**
     * Configure TellStory to work with a game project.
     * @param {object} config
     * @param {string} config.storyPath - Path to the .ink file (e.g. '../story.ink')
     * @param {string} config.charactersPath - Path to characters.js (e.g. '../characters.js')
     * @param {object} config.systemPaths - { messages, events, screecher } paths
     */
    configure: function (config) {
      if (config.storyPath) projectConfig.storyPath = config.storyPath;
      if (config.charactersPath) projectConfig.charactersPath = config.charactersPath;
      if (config.systemPaths) projectConfig.systemPaths = config.systemPaths;
    },
    editor: window.editor
  };

  // --- Init on DOM ready ---
  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }

})();
