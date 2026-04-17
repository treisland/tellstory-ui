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
      name: 'Empty',
      description: 'A blank canvas — start from scratch with nothing.',
      difficulty: 'beginner',
      features: [],
      stats: { scenes: 0, variables: 0, choices: 0, endings: 0 },
      source: ''
    },
    first_story: {
      name: 'My First Story',
      description: 'A gentle introduction — learn choices, diverts, and variables in 4 short scenes.',
      difficulty: 'beginner',
      features: ['choices', 'variables', 'endings'],
      stats: { scenes: 4, variables: 1, choices: 4, endings: 2 },
      source: [
        '// My First Story — a simple interactive tale.',
        '// Lines starting with // are comments. They won\'t appear in the story.',
        '',
        '// Variables track the reader\'s decisions.',
        'VAR picked_up_lantern = false',
        '',
        '// The -> arrow sends the reader to a knot (scene).',
        '-> forest_path',
        '',
        '// === marks the start of a knot. Every scene needs one.',
        '=== forest_path ===',
        '# TYPE: intro',
        '# DISPLAY_NAME: The Forest Path',
        'You stand on a narrow path through the woods. Evening light filters through the branches.',
        '',
        'An old lantern sits on a tree stump.',
        '',
        '// Lines starting with * are choices the reader can pick.',
        '// The text in [ ] is what the reader sees; the rest appears after they choose.',
        '* [Pick up the lantern] You take the lantern. It still has oil inside.',
        '  ~ picked_up_lantern = true',
        '  -> the_clearing',
        '* [Leave it behind] You walk past the lantern. You won\'t need it — probably.',
        '  -> the_clearing',
        '',
        '=== the_clearing ===',
        '# TYPE: decision',
        '# DISPLAY_NAME: The Clearing',
        'The path opens into a moonlit clearing. Two trails lead onward.',
        '',
        '// {condition} makes a choice appear only when the condition is true.',
        '* {picked_up_lantern} [Take the dark trail (use lantern)] The lantern lights the way through the shadows. -> ending_light',
        '* [Take the bright trail] Moonlight guides your steps along the easy path. -> ending_moonlit',
        '',
        '=== ending_light ===',
        '# TYPE: ending',
        '# DISPLAY_NAME: The Lantern\'s Glow',
        'The lantern reveals a hidden garden full of glowing flowers. You found the secret of the forest.',
        '',
        '// -> END finishes the story.',
        '-> END',
        '',
        '=== ending_moonlit ===',
        '# TYPE: ending',
        '# DISPLAY_NAME: Moonlit Path',
        'The bright trail leads to a quiet lake. The moon reflects perfectly on the still water. A peaceful end to the walk.',
        '',
        '-> END'
      ].join('\n')
    },
    mystery: {
      name: 'Mystery Investigation',
      description: 'A short mystery with clues, suspects, and two endings.',
      difficulty: 'intermediate',
      features: ['variables', 'conditions', 'multiple endings', 'exploration'],
      stats: { scenes: 8, variables: 2, choices: 12, endings: 2 },
      source: [
        'VAR found_clue = false',
        'VAR suspect_trust = 0',
        '',
        '-> start',
        '',
        '=== start ===',
        '# TYPE: intro',
        '# DISPLAY_NAME: The Library',
        'You arrive at the old library. The lights flicker overhead. A book lies open on the desk, and a strange noise echoes from the basement.',
        '',
        '* [Examine the open book] -> examine_book',
        '* [Investigate the basement noise] -> basement',
        '* [Look around the room] -> look_around',
        '',
        '=== examine_book ===',
        '# TYPE: exploration',
        '# DISPLAY_NAME: The Journal',
        'The book is a journal. The last entry reads: "They will come for me tonight. The proof is hidden where the light doesn\'t reach."',
        '~ found_clue = true',
        '',
        '* [Go to the basement] -> basement',
        '* [Search for more journals] -> look_around',
        '',
        '=== look_around ===',
        '# TYPE: exploration',
        '# DISPLAY_NAME: Looking Around',
        'The room is dusty but orderly. A photograph on the wall shows two people — one face has been scratched out.',
        '',
        '* [Examine the open book] -> examine_book',
        '* [Head to the basement] -> basement',
        '',
        '=== basement ===',
        '# TYPE: decision',
        '# DISPLAY_NAME: The Basement',
        'The basement is dark. You hear breathing. Someone is here.',
        '',
        '* {found_clue} ["I know about the journal."] -> confront_truth',
        '* [Call out cautiously] -> cautious_approach',
        '* [Turn on your flashlight] -> flashlight',
        '',
        '=== cautious_approach ===',
        '# TYPE: character',
        '# DISPLAY_NAME: A Voice in the Dark',
        '"Don\'t be afraid," a voice whispers. "I\'ve been waiting for someone to find this place."',
        '~ suspect_trust = suspect_trust + 1',
        '',
        '* [Ask who they are] -> confront_truth',
        '* [Back away slowly] -> ending_leave',
        '',
        '=== flashlight ===',
        '# TYPE: plot',
        '# DISPLAY_NAME: Flashlight',
        'The light reveals an elderly woman clutching a stack of papers. She shields her eyes.',
        '"Please," she says. "I can explain everything."',
        '',
        '* [Listen to her story] -> confront_truth',
        '* [Take the papers and leave] -> ending_leave',
        '',
        '=== confront_truth ===',
        '# TYPE: plot',
        '# DISPLAY_NAME: The Truth',
        'The truth unfolds: the library holds secrets that someone powerful wants buried. She\'s been guarding them alone for years.',
        '',
        '* [Help her protect the secret] -> ending_help',
        '* [This is too dangerous — leave] -> ending_leave',
        '',
        '=== ending_help ===',
        '# TYPE: ending',
        '# DISPLAY_NAME: Protecting the Secret',
        'Together, you find a way to share the truth with the world. The library\'s secret is finally safe — not because it\'s hidden, but because everyone knows.',
        '',
        '-> END',
        '',
        '=== ending_leave ===',
        '# TYPE: ending',
        '# DISPLAY_NAME: Walking Away',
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
        '# TYPE: intro',
        '# DISPLAY_NAME: The Cafe',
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
        '# DISPLAY_NAME: The Apology',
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
        '# DISPLAY_NAME: Confrontation',
        '~ trust = trust - 1',
        '"Because I was scared," Alex admits. "I didn\'t know how to face you after what I said."',
        '',
        '* ["I understand."] -> deeper_talk',
        '* ["That hurt me."] -> hurt',
        '',
        '=== hurt ===',
        '# TYPE: character',
        '# DISPLAY_NAME: That Hurt',
        '# CHARACTER: Alex',
        'Alex looks down. "I know. I\'m sorry." Their voice is barely a whisper.',
        '',
        '* ["Apology accepted."] -> deeper_talk',
        '* [Say nothing — just sit together] -> ending_quiet',
        '',
        '=== deeper_talk ===',
        '# TYPE: gate',
        '# DISPLAY_NAME: Going Deeper',
        '',
        '* {trust >= 2} [The conversation flows easily] -> talk_warm',
        '* {trust >= 0} [An awkward pause] -> talk_neutral',
        '* {trust < 0} [Heavy silence] -> talk_cold',
        '',
        '=== talk_warm ===',
        '# TYPE: character',
        '# CHARACTER: Alex',
        'Alex reaches across the table and squeezes your hand. "I\'m glad we talked."',
        '',
        '* ["Let\'s get out of here. Walk with me?"] -> ending_good',
        '* [Sit together in comfortable silence] -> ending_quiet',
        '',
        '=== talk_neutral ===',
        '# TYPE: character',
        '# CHARACTER: Alex',
        '"Well," Alex says, "at least we\'re talking."',
        '',
        '* ["Let\'s get out of here. Walk with me?"] -> ending_good',
        '* ["I should go."] -> ending_leave',
        '* [Sit together in comfortable silence] -> ending_quiet',
        '',
        '=== talk_cold ===',
        '# TYPE: character',
        '# CHARACTER: Alex',
        'The silence between you feels heavy. Alex stares out the window.',
        '',
        '* ["I should go."] -> ending_leave',
        '* [Sit together in uncomfortable silence] -> ending_quiet',
        '',
        '=== ending_good ===',
        '# TYPE: ending',
        '# DISPLAY_NAME: Walking Together',
        'You walk together through the park as the sun sets. Not everything is fixed — but something important has been repaired. You both know it.',
        '',
        '-> END',
        '',
        '=== ending_quiet ===',
        '# TYPE: ending',
        '# DISPLAY_NAME: Comfortable Silence',
        'You sit together without speaking. Sometimes words aren\'t needed. The silence says enough.',
        '',
        '-> END',
        '',
        '=== ending_leave ===',
        '# TYPE: ending',
        '# DISPLAY_NAME: Walking Away',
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
        '# DISPLAY_NAME: The Crossroads',
        'You stand at a crossroads in the forest. Three paths stretch before you. A wooden signpost has been knocked over, its arrows pointing uselessly at the sky.',
        '',
        '* [Take the path to the left — toward the river] -> river',
        '* [Take the path straight ahead — into the dark woods] -> dark_woods',
        '* [Take the path to the right — uphill toward the cave] -> cave_entrance',
        '* {has_key && has_map} [Use the map and key to find the hidden path] -> hidden_path',
        '',
        '=== river ===',
        '# TYPE: exploration',
        '# DISPLAY_NAME: The River',
        'The river rushes past, cold and clear. An old boat is tied to the bank with a rusted padlock. Something glints beneath the water.',
        '',
        '* [Reach into the water] -> find_key',
        '* [Follow the river downstream] -> downstream',
        '* [Go back to the crossroads] -> start',
        '',
        '=== find_key ===',
        '# TYPE: plot',
        '# DISPLAY_NAME: Brass Key',
        '~ has_key = true',
        'Your fingers close around a small brass key. It\'s old but solid.',
        '',
        '* [Go back to the crossroads] -> start',
        '* [Try the key on the boat\'s padlock] -> downstream',
        '',
        '=== downstream ===',
        '# TYPE: plot',
        '# DISPLAY_NAME: Downstream',
        'The river leads to a waterfall. Behind the curtain of water, you glimpse something — a carved stone face set into the cliff. It looks like a door.',
        '',
        '* {has_key} [Use the key on the stone door] -> ending_waterfall',
        '* [Go back to the crossroads] -> start',
        '',
        '=== dark_woods ===',
        '# TYPE: exploration',
        '# DISPLAY_NAME: Dark Woods',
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
        '# DISPLAY_NAME: The Traveler',
        '"There\'s something shiny by the river," the traveler says. "Bring it to me and the map is yours."',
        '',
        '* [Go to the river] -> river',
        '',
        '=== trade_key ===',
        '# TYPE: decision',
        '# DISPLAY_NAME: Trading the Key',
        '~ has_key = false',
        '~ has_map = true',
        'The traveler takes the key and hands you a weathered map. "The hidden path," they say. "It leads somewhere special."',
        '',
        '* [Study the map] -> start',
        '',
        '=== cave_entrance ===',
        '# TYPE: gate',
        '# DISPLAY_NAME: Cave Entrance',
        'The cave mouth yawns before you. Cold air flows from within. Scratch marks line the entrance.',
        '',
        '* [Enter the cave] -> cave_inside',
        '* [Go back to the crossroads] -> start',
        '',
        '=== cave_inside ===',
        '# TYPE: exploration',
        '# DISPLAY_NAME: Inside the Cave',
        '~ explored_cave = true',
        'The cave is deep and winding. On the wall, ancient paintings depict a hidden path through the forest. This must be what the map shows!',
        '',
        '* [Go back to the crossroads] -> start',
        '',
        '=== hidden_path ===',
        '# TYPE: plot',
        '# DISPLAY_NAME: The Hidden Path',
        'Following the map, you find a narrow trail between two ancient oaks. It leads to a clearing bathed in golden light.',
        '',
        '* [Step into the clearing] -> ending_clearing',
        '',
        '=== ending_waterfall ===',
        '# TYPE: ending',
        '# DISPLAY_NAME: The River\'s Secret',
        'The stone door creaks open. Behind the waterfall is a chamber filled with crystals that catch the light like captured stars. You\'ve found the river\'s secret.',
        '',
        '-> END',
        '',
        '=== ending_clearing ===',
        '# TYPE: ending',
        '# DISPLAY_NAME: The Clearing',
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
        '# DISPLAY_NAME: Store Entrance',
        'The automatic doors whoosh open. A greeter nods at you. To the left is the customer service desk. Straight ahead, rows of aisles stretch into the distance. A stack of shopping baskets sits by the door.',
        '',
        '* [Grab a shopping cart] -> get_cart',
        '* [Check the community board for deals] -> community_board',
        '* [Head straight to the aisles] -> main_aisle',
        '',
        '=== get_cart ===',
        '# TYPE: plot',
        '# DISPLAY_NAME: Grab a Cart',
        '~ has_cart = true',
        'You grab a cart. One wheel squeaks loudly. Classic.',
        '',
        '* [Head to the aisles] -> main_aisle',
        '',
        '=== community_board ===',
        '# TYPE: exploration',
        '# DISPLAY_NAME: Community Board',
        'The board is covered in flyers. One catches your eye: "Loyalty card members get 20% off today!" A sign-up sheet sits on the counter.',
        '',
        '* [Sign up for a loyalty card] -> get_loyalty_card',
        '* [Check your phone for your shopping list] -> check_phone',
        '* [Head to the aisles] -> main_aisle',
        '',
        '=== get_loyalty_card ===',
        '# TYPE: plot',
        '# DISPLAY_NAME: Loyalty Card',
        '~ loyalty_card = true',
        'The cashier hands you a shiny new card. "You\'ll save a bundle today," she says with a wink.',
        '',
        '* [Nice! Head to the aisles] -> main_aisle',
        '',
        '=== check_phone ===',
        '# TYPE: plot',
        '# DISPLAY_NAME: Shopping List',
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
        '# DISPLAY_NAME: Check List',
        'You check your phone for the list.',
        '',
        '+ {has_bread and has_milk and has_eggs} [Everything checked off!] -> main_aisle',
        '  Bread, milk, eggs — all accounted for. Time to check out.',
        '+ {not has_bread} [Still need bread...] -> bakery',
        '+ {not has_milk} [Still need milk...] -> dairy',
        '+ {not has_eggs} [Still need eggs — DO NOT FORGET] -> dairy',
        '+ [Back to the main aisle] -> main_aisle',
        '',
        '=== bakery ===',
        '# TYPE: exploration',
        '# DISPLAY_NAME: Bakery Section',
        'The smell of fresh bread fills the air. Sourdough loaves are stacked on the shelf. A baker is pulling a tray of croissants from the oven.',
        '',
        '+ {not has_bread} [Grab a sourdough loaf ($4)] -> buy_bread',
        '+ [Talk to the baker] -> baker_chat',
        '+ [Back to the main aisle] -> main_aisle',
        '',
        '=== buy_bread ===',
        '# TYPE: plot',
        '# DISPLAY_NAME: Buy Bread',
        '~ has_bread = true',
        '~ items_collected = items_collected + 1',
        '~ money = money - 4',
        'You grab a warm sourdough loaf off the shelf.',
        '',
        '+ {has_cart} [Place it in your cart] -> main_aisle',
        '  You set the loaf in the cart. Easy.',
        '+ {not has_cart} [Tuck it under your arm] -> main_aisle',
        '  You tuck the loaf under your arm. This is going to get awkward without a cart.',
        '',
        '=== baker_chat ===',
        '# TYPE: character',
        '# DISPLAY_NAME: The Baker',
        '# CHARACTER: Baker',
        '"Try the sourdough," the baker says, dusting flour from his hands. "Baked fresh twenty minutes ago. Best batch this week."',
        '',
        '+ {not has_bread} [Grab a loaf ($4)] -> buy_bread',
        '+ [Back to the main aisle] -> main_aisle',
        '',
        '=== dairy ===',
        '# TYPE: exploration',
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
        '# DISPLAY_NAME: Buy Milk',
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
        '# DISPLAY_NAME: Buy Eggs',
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
        '# DISPLAY_NAME: Clean Up',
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
        '# DISPLAY_NAME: Lending a Hand',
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
        'The cashier starts scanning your items.',
        '',
        '+ {loyalty_card} [Scan your loyalty card] -> checkout_done',
        '  You scan your loyalty card. The cashier nods approvingly. "Smart shopper!"',
        '+ {met_manager} [Hand over the manager\'s discount card] -> checkout_done',
        '  "Oh nice, you got the VIP treatment!" the cashier says.',
        '+ [Just pay normally] -> checkout_done',
        '',
        '=== checkout_done ===',
        '# TYPE: plot',
        '# DISPLAY_NAME: Bags Packed',
        'The cashier rings everything up. Not bad at all.',
        '',
        '+ {helped_old_lady} [Head to the parking lot with a warm feeling] -> ending_good_samaritan',
        '+ {met_manager and loyalty_card} [Head out — what a successful trip] -> ending_vip_shopper',
        '+ [Grab your bags and head out] -> ending_regular',
        '',
        '=== ending_regular ===',
        '# TYPE: ending',
        '# DISPLAY_NAME: Just Another Tuesday',
        'You load the bags into your car. Bread, milk, eggs — mission accomplished. Your partner will be happy. The MegaMart sign flickers in your rearview mirror as you pull away.',
        '',
        'Just another Tuesday.',
        '',
        '-> END',
        '',
        '=== ending_vip_shopper ===',
        '# TYPE: ending',
        '# DISPLAY_NAME: The VIP Treatment',
        'You walk out with a loyalty card, a manager\'s discount, and all three items. The cashier even gave you a free cookie from the bakery sample tray.',
        '',
        'You are officially a MegaMart power shopper.',
        '',
        '-> END',
        '',
        '=== ending_good_samaritan ===',
        '# TYPE: ending',
        '# DISPLAY_NAME: The Good Samaritan',
        'As you load your bags, the old woman from inside waves at you from across the lot. "Thank you again, dear!" she calls.',
        '',
        'You smile. Some trips to the store are about more than groceries.',
        '',
        '-> END'
      ].join('\n')
    },
    drama: {
      name: 'Family Drama',
      description: 'A drama with flashbacks, subplots, and character confrontations.',
      difficulty: 'intermediate',
      features: ['flashbacks', 'subplots', 'variables', 'multiple endings'],
      stats: { scenes: 12, variables: 3, choices: 14, endings: 3 },
      source: [
        'VAR forgave_mother = false',
        'VAR found_letter = false',
        'VAR visited_garden = false',
        '',
        '-> start',
        '',
        '=== start ===',
        '# TYPE: intro',
        '# DISPLAY_NAME: Coming Home',
        'The old house looks smaller than you remember. Paint peeling, garden overgrown. You haven\'t been back in five years.',
        '',
        'Your sister called last week: "Mom\'s selling the house. Come get your things."',
        '',
        '* [Go inside] -> front_hall',
        '* [Walk around to the garden first] -> garden',
        '',
        '=== front_hall ===',
        '# TYPE: hub',
        '# DISPLAY_NAME: Front Hall',
        'The hallway smells like dust and lemon cleaner. Boxes are stacked against the walls. Your old room is upstairs. The kitchen is straight ahead.',
        '',
        '+ [Go to your old room] -> old_room',
        '+ [Check the kitchen] -> kitchen',
        '+ {not visited_garden} [Go out to the garden] -> garden',
        '+ {found_letter} [Confront your mother] -> confrontation',
        '+ {forgave_mother} [Say goodbye to the house] -> ending_peace',
        '',
        '=== old_room ===',
        '# TYPE: exploration',
        '# DISPLAY_NAME: Your Old Room',
        'Your room is mostly empty now. A few boxes remain. Your childhood drawings are still taped to the closet door.',
        '',
        '* [Open the closet] -> find_letter',
        '* [Look through the boxes] -> boxes',
        '+ [Go back downstairs] -> front_hall',
        '',
        '=== boxes ===',
        '# TYPE: plot',
        'Old textbooks, a broken walkman, and a photo album. You flip through it — birthdays, holidays, that summer at the lake.',
        '',
        '* [Remember the lake] -> flashback_lake',
        '+ [Go back downstairs] -> front_hall',
        '',
        '=== flashback_lake ===',
        '# TYPE: flashback',
        '# DISPLAY_NAME: The Lake (Memory)',
        'You were eight. The water was cold and clear. Mom held your hand as you waded in.',
        '',
        '"Don\'t be scared," she said. "I won\'t let go."',
        '',
        'But she did, eventually. She always did.',
        '',
        '* [Come back to the present] -> old_room',
        '',
        '=== find_letter ===',
        '# TYPE: exploration',
        '~ found_letter = true',
        'Behind your old jacket, wedged in the back of the closet, is an envelope addressed to you. Your mother\'s handwriting. It was never mailed.',
        '',
        'You open it. It\'s dated three years ago. She wrote about regret, about the things she wished she\'d said.',
        '',
        '* [Read the whole letter] -> letter_detail',
        '* [Put it away — too much right now] -> front_hall',
        '',
        '=== letter_detail ===',
        '# TYPE: subplot',
        '# DISPLAY_NAME: The Unsent Letter',
        '"I know I wasn\'t the mother you needed. I was dealing with things I didn\'t know how to name. That\'s not an excuse. I just want you to know: I tried."',
        '',
        'The ink is smudged in places. She was crying when she wrote this.',
        '',
        '* [Go find her] -> confrontation',
        '* [Go back downstairs] -> front_hall',
        '',
        '=== garden ===',
        '# TYPE: exploration',
        '~ visited_garden = true',
        '# DISPLAY_NAME: The Garden',
        'The garden is wild now, but you can still see the bones of what it was. Mom\'s rose bushes. The stone bench Dad built.',
        '',
        'Your sister is sitting on the bench, scrolling her phone.',
        '',
        '* [Sit with her] -> sister_talk',
        '+ [Go inside] -> front_hall',
        '',
        '=== sister_talk ===',
        '# TYPE: character',
        '# CHARACTER: Sister',
        '"You actually came," she says, not looking up. Then she puts her phone away. "She asks about you, you know. Every week."',
        '',
        '* ["She could have called."] -> sister_defend',
        '* ["I know. I\'m sorry."] -> sister_soft',
        '',
        '=== sister_defend ===',
        '# TYPE: subplot',
        '"She\'s scared," your sister says. "Same as you." She stands up. "I\'m not getting in the middle of this. But she\'s in the kitchen if you want to talk."',
        '',
        '+ [Go inside] -> front_hall',
        '',
        '=== sister_soft ===',
        '# TYPE: subplot',
        'Your sister squeezes your hand. "It\'s not too late. That\'s all I\'m saying."',
        '',
        '+ [Go inside] -> front_hall',
        '',
        '=== kitchen ===',
        '# TYPE: character',
        '# CHARACTER: Mother',
        '# DISPLAY_NAME: The Kitchen',
        'Mom is wrapping dishes in newspaper. She looks older. She startles when she sees you.',
        '',
        '"Oh. You\'re here." A pause. "There\'s coffee if you want."',
        '',
        '* ["We need to talk."] -> confrontation',
        '* ["Just here for my things."] -> front_hall',
        '',
        '=== confrontation ===',
        '# TYPE: decision',
        '# DISPLAY_NAME: The Conversation',
        'She sets down the newspaper. Her hands are shaking.',
        '',
        '* {found_letter} [Hold up the letter] -> confrontation_letter',
        '* {not found_letter} ["Why didn\'t you ever just... say something?"] -> confrontation_talk',
        '',
        '=== confrontation_letter ===',
        '# TYPE: plot',
        '# DISPLAY_NAME: The Letter',
        'You hold up the letter. "When were you going to send this?"',
        '',
        '"I wrote that letter a hundred times," she says. "I just never knew if you\'d want to hear it."',
        '',
        '* ["I\'m here now. I\'m listening."] -> forgive',
        '* ["It\'s too late for this."] -> ending_leave',
        '* ["The letter said enough. Thank you."] -> ending_letter',
        '',
        '=== confrontation_talk ===',
        '# TYPE: plot',
        '# DISPLAY_NAME: Speaking Up',
        '"Why didn\'t you ever just... say something?"',
        '',
        '"I wrote that letter a hundred times," she says. "I just never knew if you\'d want to hear it."',
        '',
        '* ["I\'m here now. I\'m listening."] -> forgive',
        '* ["It\'s too late for this."] -> ending_leave',
        '',
        '=== forgive ===',
        '# TYPE: plot',
        '~ forgave_mother = true',
        'You talk for an hour. Then two. The coffee goes cold. Neither of you fixes everything — but something cracks open that had been sealed shut.',
        '',
        '* [Help her finish packing] -> ending_peace',
        '',
        '=== ending_peace ===',
        '# TYPE: ending',
        '# DISPLAY_NAME: Something Repaired',
        'You spend the afternoon packing boxes together. Your sister joins. Someone orders pizza. It feels almost normal.',
        '',
        'When you leave, your mother hugs you at the door. "Come back sometime," she says. "Not for your things. Just to visit."',
        '',
        '"I will," you say. And this time, you mean it.',
        '',
        '-> END',
        '',
        '=== ending_leave ===',
        '# TYPE: ending',
        '# DISPLAY_NAME: Walking Away',
        'You grab your box of things and walk to the car. The house gets smaller in the rearview mirror, just like it always does.',
        '',
        'Some doors close quietly. This is one of them.',
        '',
        '-> END',
        '',
        '=== ending_letter ===',
        '# TYPE: ending',
        '# DISPLAY_NAME: The Letter Was Enough',
        'You keep the letter. You don\'t need to say anything else — she already said it, even if she never sent it.',
        '',
        'On the drive home, you read it one more time at a red light. Then you fold it carefully and put it in your pocket.',
        '',
        '-> END'
      ].join('\n')
    },
    rpg: {
      name: 'Dungeon Crawl',
      description: 'A short RPG with combat, exploration, and loot. Showcases combat and gate mechanics.',
      difficulty: 'advanced',
      features: ['variables', 'conditions', 'combat', 'exploration', 'gates', 'multiple endings'],
      stats: { scenes: 17, variables: 4, choices: 18, endings: 3 },
      source: [
        'VAR health = 3',
        'VAR has_sword = false',
        'VAR has_shield = false',
        'VAR defeated_troll = false',
        '',
        '-> start',
        '',
        '=== start ===',
        '# TYPE: intro',
        '# DISPLAY_NAME: Dungeon Entrance',
        'Torchlight flickers across wet stone walls. The dungeon yawns before you — dark, cold, and full of danger. You can hear dripping water and something else... breathing.',
        '',
        'You carry nothing but a torch and your wits.',
        '',
        '* [Enter the first chamber] -> first_chamber',
        '',
        '=== first_chamber ===',
        '# TYPE: hub',
        '# DISPLAY_NAME: Chamber of Three Doors',
        'Three passages lead deeper. A faded mural on the wall shows a knight, a treasure chest, and a beast.',
        '',
        '+ [Left passage — narrow and dark] -> armory',
        '+ [Center passage — wide and echoing] -> troll_lair',
        '+ [Right passage — warm glow ahead] -> treasure_room',
        '+ {defeated_troll} [The passage behind the troll is now clear] -> deep_vault',
        '',
        '=== armory ===',
        '# TYPE: exploration',
        '# DISPLAY_NAME: The Armory',
        'Rusty weapons line the walls. Most are useless, but two items catch your eye: a short sword with a leather grip, and a battered wooden shield.',
        '',
        '+ {not has_sword} [Take the sword] -> take_sword',
        '+ {not has_shield} [Take the shield] -> take_shield',
        '+ [Return to the chamber] -> first_chamber',
        '',
        '=== take_sword ===',
        '# TYPE: plot',
        '~ has_sword = true',
        'The sword is lighter than it looks. The blade still has an edge. This will do.',
        '',
        '+ {not has_shield} [Take the shield too] -> take_shield',
        '+ [Return to the chamber] -> first_chamber',
        '',
        '=== take_shield ===',
        '# TYPE: plot',
        '~ has_shield = true',
        'The shield is dented but solid. You strap it to your arm.',
        '',
        '+ {not has_sword} [Take the sword too] -> take_sword',
        '+ [Return to the chamber] -> first_chamber',
        '',
        '=== troll_lair ===',
        '# TYPE: gate',
        '# DISPLAY_NAME: The Troll',
        'A massive troll blocks the passage, gnawing on a bone. It sees you and rises to its full height.',
        '',
        '+ {has_sword and has_shield} [Fight with sword and shield!] -> troll_shielded',
        '+ {has_sword and not has_shield} [Fight with just your sword!] -> troll_unshielded',
        '+ {not has_sword} [You have no weapon — retreat!] -> first_chamber',
        '+ [Try to sneak past] -> sneak_past',
        '',
        '=== troll_shielded ===',
        '# TYPE: combat',
        '# DISPLAY_NAME: Troll Fight (Shielded)',
        '~ defeated_troll = true',
        'You charge the troll. It swings a massive fist — but your shield absorbs the blow. You counter-strike with the sword, a clean hit!',
        '',
        'The troll staggers and collapses with a ground-shaking thud. Victory!',
        '',
        '* [Continue deeper into the passage] -> deep_vault',
        '',
        '=== troll_unshielded ===',
        '# TYPE: combat',
        '# DISPLAY_NAME: Troll Fight (No Shield)',
        '~ defeated_troll = true',
        '~ health = health - 1',
        'You charge the troll. It swings a massive fist — the blow catches your shoulder. Pain flares through you. But you swing the sword and land a hit.',
        '',
        'The troll collapses. But the fight took its toll.',
        '',
        '* {health > 0} [Continue deeper, wounded] -> deep_vault',
        '* {health <= 0} [The wound is too much...] -> ending_fallen',
        '',
        '=== sneak_past ===',
        '# TYPE: combat',
        '~ health = health - 1',
        'You try to slip past, but the troll is faster than it looks. It catches you with a backhand that sends you flying into the wall.',
        '',
        '* {health > 0} [Scramble back to the chamber] -> first_chamber',
        '* {health <= 0} [You can\'t get up...] -> ending_fallen',
        '',
        '=== treasure_room ===',
        '# TYPE: exploration',
        '# DISPLAY_NAME: Treasure Room',
        'A warm glow comes from a pile of gold coins surrounding a stone pedestal. On the pedestal sits a single red gem, pulsing with light.',
        '',
        'A carved warning reads: "TAKE ONLY WHAT YOU NEED."',
        '',
        '* [Take the red gem] -> take_gem',
        '* [Take a handful of gold] -> take_gold',
        '* [Leave it alone] -> first_chamber',
        '',
        '=== take_gem ===',
        '# TYPE: plot',
        'The gem is warm in your hand. The moment you lift it, the glow fades. Was that all it was — just light?',
        '',
        '* [Return to the chamber] -> first_chamber',
        '',
        '=== take_gold ===',
        '# TYPE: plot',
        '~ health = health - 1',
        'As you scoop up the coins, the floor shifts. A dart fires from the wall and nicks your arm. A trap!',
        '',
        '* {health > 0} [Stumble back to the chamber] -> first_chamber',
        '* {health <= 0} [The poison takes hold...] -> ending_fallen',
        '',
        '=== deep_vault ===',
        '# TYPE: exploration',
        '# DISPLAY_NAME: The Deep Vault',
        'Beyond the troll\'s lair, the passage opens into an ancient vault. Runes glow on the walls. At the center stands a door made of light.',
        '',
        'This is what you came for.',
        '',
        '* [Step through the door of light] -> ending_victory',
        '* [Turn back — you\'ve pushed your luck far enough] -> ending_escape',
        '',
        '=== ending_victory ===',
        '# TYPE: ending',
        '# DISPLAY_NAME: Beyond the Door',
        'You step through. The light envelops you — warm, vast, infinite. The dungeon was a test, and you passed.',
        '',
        'Whatever lies on the other side, you face it as a conqueror.',
        '',
        '-> END',
        '',
        '=== ending_escape ===',
        '# TYPE: ending',
        '# DISPLAY_NAME: Discretion is Valor',
        'You retrace your steps and emerge into daylight. The dungeon holds its secrets for another day.',
        '',
        'But you walked in with nothing and walked out alive. That\'s its own kind of victory.',
        '',
        '-> END',
        '',
        '=== ending_fallen ===',
        '# TYPE: ending',
        '# DISPLAY_NAME: Fallen',
        'Your vision fades. The torch sputters and dies. The dungeon claims another adventurer.',
        '',
        'Perhaps the next one will fare better.',
        '',
        '-> END'
      ].join('\n')
    },
    sales: {
      name: 'Sales Negotiation Training',
      description: 'Practice a B2B sales negotiation — build rapport, handle objections, and close the deal.',
      difficulty: 'intermediate',
      features: ['variables', 'conditions', 'training scenario', 'score tracking', 'multiple outcomes'],
      stats: { scenes: 14, variables: 3, choices: 18, endings: 3 },
      source: [
        'VAR rapport = 0',
        'VAR value_demonstrated = 0',
        'VAR pressure = 0',
        '',
        '-> start',
        '',
        '=== start ===',
        '# TYPE: intro',
        '# DISPLAY_NAME: Pre-Call Briefing',
        'You\'re about to meet Dana Chen, VP of Operations at Meridian Logistics. They\'ve been evaluating solutions for 3 months and have a competitor quote in hand.',
        '',
        'Your product fits their needs, but they\'re price-sensitive and skeptical of switching vendors mid-year.',
        '',
        'Your manager reminds you: "Listen first. Understand their pain before pitching."',
        '',
        '* [Review Dana\'s LinkedIn profile before the call] -> prep_research',
        '* [Jump straight into the meeting] -> meeting_intro',
        '',
        '=== prep_research ===',
        '# TYPE: exploration',
        '# DISPLAY_NAME: Background Research',
        '~ rapport = rapport + 1',
        'You find that Dana recently posted about supply chain disruptions costing Meridian 12% in Q3. She also commented on an article about operational resilience.',
        '',
        'This gives you a concrete angle: your platform directly addresses supply chain visibility.',
        '',
        '* [Enter the meeting prepared] -> meeting_intro',
        '',
        '=== meeting_intro ===',
        '# TYPE: character',
        '# CHARACTER: Dana',
        '# DISPLAY_NAME: Opening the Meeting',
        'Dana joins the video call. She\'s polite but brisk.',
        '',
        '"Thanks for making time," she says. "I\'ll be honest -- we\'re leaning toward staying with our current vendor. But my team wanted me to hear you out."',
        '',
        '* {rapport > 0} ["I saw your post about the Q3 supply chain issues. That must have been tough."] -> open_empathy',
        '* ["I appreciate the honesty. Let me show you what makes us different."] -> open_pitch',
        '* ["Before I present anything -- what\'s your biggest frustration right now?"] -> open_discovery',
        '',
        '=== open_empathy ===',
        '# TYPE: character',
        '# CHARACTER: Dana',
        '# DISPLAY_NAME: Building Connection',
        '~ rapport = rapport + 1',
        'Dana pauses, then leans forward. "You did your homework. Yeah, that quarter was brutal. We lost two major accounts because we couldn\'t give them real-time tracking."',
        '',
        '"Our current system just... doesn\'t surface problems until it\'s too late."',
        '',
        '* ["Tell me more about that. What does \'too late\' look like for your team?"] -> deep_discovery',
        '* ["That\'s exactly the problem we solve. Let me show you."] -> demo_value',
        '',
        '=== open_pitch ===',
        '# TYPE: plot',
        '# DISPLAY_NAME: The Pitch Approach',
        '~ pressure = pressure + 1',
        'You launch into your pitch deck. Dana listens politely, but you notice her checking her phone after the third slide.',
        '',
        '"This is helpful," she says, "but I\'ve seen a lot of these presentations. What I really need to know is..."',
        '',
        '* ["Of course -- what\'s your biggest question?"] -> deep_discovery',
        '* [Push through the remaining slides] -> objection_price',
        '',
        '=== open_discovery ===',
        '# TYPE: character',
        '# CHARACTER: Dana',
        '# DISPLAY_NAME: Asking the Right Questions',
        '~ rapport = rapport + 1',
        '~ value_demonstrated = value_demonstrated + 1',
        'Dana looks surprised -- pleasantly. "You\'re the first vendor who\'s asked me that instead of launching into a demo."',
        '',
        '"Honestly? Visibility. We\'re flying blind between warehouse and delivery. When something goes wrong, we find out from the customer, not our system."',
        '',
        '* ["How much is that costing you -- in real terms?"] -> deep_discovery',
        '* ["We hear this a lot. Here\'s how we fix it."] -> demo_value',
        '',
        '=== deep_discovery ===',
        '# TYPE: plot',
        '# CHARACTER: Dana',
        '# DISPLAY_NAME: Understanding the Pain',
        '~ value_demonstrated = value_demonstrated + 1',
        'Dana opens up. "Last quarter alone, we spent $180K on expedited shipping to fix problems we should have caught 48 hours earlier. And the customer trust damage... that\'s harder to quantify."',
        '',
        'She adds: "My team is burned out from firefighting. They need tools, not more dashboards."',
        '',
        'This is the pain point. How do you respond?',
        '',
        '* ["$180K in one quarter -- if we cut that by even half, the ROI pays for us in month one."] -> demo_value',
        '* ["It sounds like this isn\'t just a software problem. It\'s affecting your people."] -> empathy_bridge',
        '',
        '=== empathy_bridge ===',
        '# TYPE: character',
        '# CHARACTER: Dana',
        '# DISPLAY_NAME: The Human Angle',
        '~ rapport = rapport + 1',
        '"Yes," Dana says quietly. "I had two good people leave in Q3. They said they were tired of being the ones who always got blamed when shipments went sideways."',
        '',
        'She pauses. "So when I evaluate solutions, I\'m not just looking at features. I need something my team will actually trust."',
        '',
        '* ["Let me show you specifically how we address that -- with your Q3 scenario as the example."] -> demo_value',
        '',
        '=== demo_value ===',
        '# TYPE: decision',
        '# DISPLAY_NAME: Demonstrating Value',
        '~ value_demonstrated = value_demonstrated + 1',
        'You walk Dana through a tailored demo using her own scenario -- a delayed shipment from warehouse to port.',
        '',
        '"See this alert? Your team would have known about the delay 36 hours earlier. That\'s the difference between a $2K fix and a $40K expedite."',
        '',
        'Dana nods slowly. "That\'s... actually impressive. But I need to ask about pricing."',
        '',
        '* [Share pricing confidently] -> objection_price',
        '',
        '=== objection_price ===',
        '# TYPE: decision',
        '# CHARACTER: Dana',
        '# DISPLAY_NAME: The Price Objection',
        '"Your competitor quoted us 30% less," Dana says. "I like what I\'ve seen, but I have to justify this to my CFO."',
        '',
        '* {value_demonstrated >= 2} ["Based on the $180K in Q3 alone, our platform pays for itself in under 90 days. Their solution doesn\'t offer the early warning system you need."] -> handle_roi',
        '* ["We can match their price if you sign this quarter."] -> handle_discount',
        '* ["I understand budget pressure. What if we started with a pilot program?"] -> handle_pilot',
        '',
        '=== handle_roi ===',
        '# TYPE: plot',
        '# DISPLAY_NAME: ROI Justification',
        '~ value_demonstrated = value_demonstrated + 1',
        'Dana pulls out a calculator. "90 days... and if we factor in the two accounts we lost..."',
        '',
        '"Can you put those numbers in a one-page summary for my CFO?"',
        '',
        '* ["I\'ll have it in your inbox by end of day."] -> close_attempt',
        '',
        '=== handle_discount ===',
        '# TYPE: plot',
        '# DISPLAY_NAME: The Discount Trap',
        '~ pressure = pressure + 1',
        '~ value_demonstrated = value_demonstrated - 1',
        'Dana raises an eyebrow. "If you can match it that easily, were you overcharging to begin with?"',
        '',
        'You\'ve undercut your own value. The conversation shifts from \'why you\'re better\' to \'why you cost what you cost.\'',
        '',
        '* ["Fair point. Let me reframe -- here\'s what you get for the difference in price."] -> close_attempt',
        '',
        '=== handle_pilot ===',
        '# TYPE: plot',
        '# DISPLAY_NAME: Pilot Proposal',
        '~ rapport = rapport + 1',
        '"A pilot?" Dana looks interested. "What would that look like?"',
        '',
        '"30 days, one warehouse, full platform access. You\'ll see real results before committing budget. No risk."',
        '',
        '"I like that," Dana says. "That\'s something I can sell internally without a fight."',
        '',
        '* ["Great. Let\'s pick the warehouse with the most pain and prove it there."] -> close_attempt',
        '',
        '=== close_attempt ===',
        '# TYPE: decision',
        '# DISPLAY_NAME: The Close',
        'Dana pauses, considering everything you\'ve discussed.',
        '',
        '+ {rapport >= 3 and value_demonstrated >= 3} [She looks convinced...] -> ending_closed_won',
        '+ {rapport >= 2 or value_demonstrated >= 2} [She seems interested but hesitant...] -> ending_follow_up',
        '+ [She checks her watch...] -> ending_lost',
        '',
        '=== ending_closed_won ===',
        '# TYPE: ending',
        '# DISPLAY_NAME: Deal Closed',
        'Dana smiles. "Send me the paperwork. I\'ll get this moving with finance this week."',
        '',
        'As the call ends, she adds: "You know, you\'re the first rep who actually listened to what we needed instead of just pitching at me. That matters."',
        '',
        '--- DEBRIEF ---',
        'Your performance:',
        'Rapport: {rapport} out of 4.',
        'Value demonstrated: {value_demonstrated} out of 4.',
        'Pressure applied: {pressure} (lower is better).',
        '',
        'EXEMPLARY -- You built trust, uncovered real pain, demonstrated clear ROI, and earned a commitment. The customer felt heard, not sold to.',
        '',
        '-> END',
        '',
        '=== ending_follow_up ===',
        '# TYPE: ending',
        '# DISPLAY_NAME: Pipeline -- Needs Follow-Up',
        '"I need to think about this," Dana says. "Can you send me some materials and follow up next week?"',
        '',
        'It\'s not a no, but it\'s not a yes. You\'re in the pipeline, but there\'s work to do.',
        '',
        '--- DEBRIEF ---',
        'Your performance:',
        'Rapport: {rapport} out of 4.',
        'Value demonstrated: {value_demonstrated} out of 4.',
        'Pressure applied: {pressure} (lower is better).',
        '',
        'ACCEPTABLE -- You made a decent impression, but either didn\'t build enough trust or didn\'t clearly demonstrate ROI. Review which areas scored low and consider what questions you could have asked to strengthen your position.',
        '',
        '-> END',
        '',
        '=== ending_lost ===',
        '# TYPE: ending',
        '# DISPLAY_NAME: Deal Lost',
        '"I appreciate your time," Dana says politely. "But I think we\'re going to go with the other solution. It\'s a better fit for where we are right now."',
        '',
        'The call ends. You know the real reason: she never felt confident that you understood her problem.',
        '',
        '--- DEBRIEF ---',
        'Your performance:',
        'Rapport: {rapport} out of 4.',
        'Value demonstrated: {value_demonstrated} out of 4.',
        'Pressure applied: {pressure} (lower is better).',
        '',
        'NEEDS IMPROVEMENT -- The customer didn\'t feel heard and the value proposition wasn\'t clear enough. Focus on discovery questions and listening before presenting. High pressure without high rapport almost always backfires.',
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
        '# TYPE: intro',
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
        '# TYPE: exploration',
        '# DISPLAY_NAME: Location A',
        'What does the reader find here?',
        '',
        '+ [Return to hub] -> hub',
        '',
        '=== location_b ===',
        '# TYPE: exploration',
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
        '# TYPE: exploration',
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
        '# TYPE: exploration',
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
        '# TYPE: gate',
        '# DISPLAY_NAME: Loop Gate',
        '~ loop_count = loop_count + 1',
        '',
        '* {loop_count == 1} [Wake up] -> loop_first',
        '* {loop_count == 2} [Wake up again] -> loop_second',
        '* {loop_count >= 3} [Here we go again] -> loop_veteran',
        '',
        '=== loop_first ===',
        '# TYPE: intro',
        '# DISPLAY_NAME: First Loop',
        'You wake up. Everything feels normal.',
        '',
        '+ [Go left] -> path_left',
        '+ [Go right] -> path_right',
        '',
        '=== loop_second ===',
        '# TYPE: plot',
        '# DISPLAY_NAME: Second Loop',
        'You wake up. Wait... didn\'t this already happen?',
        '',
        '+ [Go left] -> path_left',
        '+ [Go right] -> path_right',
        '+ {discovered_secret} [Try the hidden door] -> hidden_path',
        '',
        '=== loop_veteran ===',
        '# TYPE: plot',
        '# DISPLAY_NAME: Loop Again',
        'Again. You know the drill by now.',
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
        '# TYPE: exploration',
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
    },
    three_act: {
      name: 'Three-Act Structure',
      description: 'Classic Setup / Confrontation / Resolution arc using chapters. Scenes inherit metadata from their act.',
      difficulty: 'intermediate',
      icon: '\uD83C\uDFAD',
      source: [
        'VAR tension = 0',
        '',
        '-> act_1',
        '',
        '// ─── ACT 1: SETUP ───────────────────────────────',
        '=== act_1 ===',
        '# CHAPTER: Act 1 — Setup',
        '# MOOD: calm',
        '-> opening',
        '',
        '=== opening ===',
        '# TYPE: intro',
        '# DISPLAY_NAME: Opening',
        'Introduce the protagonist and their ordinary world. What is normal life like?',
        '',
        '* [Continue] -> inciting_incident',
        '',
        '=== inciting_incident ===',
        '# TYPE: decision',
        '# DISPLAY_NAME: Inciting Incident',
        '~ tension = tension + 1',
        'Something disrupts the status quo. The protagonist is forced to act.',
        '',
        '* [Accept the call] -> rising_action',
        '* [Refuse the call] -> reluctant_hero',
        '',
        '=== reluctant_hero ===',
        '# TYPE: plot',
        '# DISPLAY_NAME: Reluctant Hero',
        'The protagonist resists — but circumstances push them forward anyway.',
        '',
        '* [Give in] -> rising_action',
        '',
        '// ─── ACT 2: CONFRONTATION ────────────────────────',
        '=== act_2 ===',
        '# CHAPTER: Act 2 — Confrontation',
        '# MOOD: tense',
        '-> rising_action',
        '',
        '=== rising_action ===',
        '# TYPE: plot',
        '# DISPLAY_NAME: Rising Action',
        '~ tension = tension + 1',
        'The protagonist enters unfamiliar territory. New allies and enemies appear.',
        '',
        '* [Push forward] -> midpoint',
        '',
        '=== midpoint ===',
        '# TYPE: decision',
        '# DISPLAY_NAME: Midpoint',
        '~ tension = tension + 1',
        'A revelation changes everything. The stakes are raised.',
        '',
        '* [Double down] -> crisis',
        '* [Change approach] -> crisis',
        '',
        '=== crisis ===',
        '# TYPE: plot',
        '# DISPLAY_NAME: Crisis',
        '~ tension = tension + 1',
        'Everything falls apart. The protagonist hits their lowest point.',
        '',
        '* [Find resolve] -> climax',
        '',
        '// ─── ACT 3: RESOLUTION ──────────────────────────',
        '=== act_3 ===',
        '# CHAPTER: Act 3 — Resolution',
        '# MOOD: dramatic',
        '-> climax',
        '',
        '=== climax ===',
        '# TYPE: decision',
        '# DISPLAY_NAME: Climax',
        'The final confrontation. Everything the protagonist has learned is tested.',
        '',
        '* [Face the challenge head-on] -> ending_triumph',
        '* [Make a sacrifice] -> ending_bittersweet',
        '',
        '=== ending_triumph ===',
        '# TYPE: ending',
        '# DISPLAY_NAME: Triumph',
        'The protagonist overcomes the challenge. The world is changed — and so are they.',
        '',
        '-> END',
        '',
        '=== ending_bittersweet ===',
        '# TYPE: ending',
        '# DISPLAY_NAME: Bittersweet',
        'Victory comes at a cost. Something is gained, but something is lost forever.',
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

  // --- Type display names (derived from core.js registry) ---
  var TYPE_DISPLAY_NAMES = window.TSCore.TYPE_DISPLAY_NAMES;

  var NODE_TYPE_TEMPLATES = {
    plot: {
      narrative: 'The story continues...',
      choices: [],
      hint: 'Plot scenes advance the main narrative.'
    },
    subplot: {
      narrative: 'Meanwhile, a side thread unfolds...',
      choices: ['Follow the lead', 'Ignore it'],
      hint: 'Subplot scenes are optional side stories or B-plots.'
    },
    decision: {
      narrative: 'The reader faces a choice here...',
      choices: ['Option A', 'Option B'],
      hint: 'Decision scenes give readers 2 or more options to choose from.'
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
    exploration: {
      narrative: 'You search the area for clues...',
      choices: ['Examine the desk', 'Check the window', 'Look under the rug'],
      hint: 'Exploration scenes let readers investigate and discover information.'
    },
    combat: {
      narrative: 'Conflict erupts...',
      choices: ['Fight', 'Flee', 'Negotiate'],
      hint: 'Combat scenes involve confrontation or action sequences.'
    },
    flashback: {
      narrative: 'The memory surfaces...',
      choices: [],
      hint: 'Flashback scenes show past events, dreams, or memories.'
    },
    intro: {
      narrative: 'The story begins...',
      choices: [],
      hint: 'Intro scenes set the stage \u2014 prologues, openings, and setup.'
    }
  };

  function getTypeDisplayName(type) {
    return TYPE_DISPLAY_NAMES[type] || type;
  }

  // --- Tag system constants ---
  var METADATA_PREFIXES = window.TSCore.METADATA_PREFIXES;
  var KNOWN_TAG_PREFIXES = [
    'TYPE', 'DISPLAY_NAME', 'STATUS', 'NOTE', 'MOOD', 'MEDIA', 'DAY',
    'CHAPTER', 'GROUP', 'LOCATION', 'BACKGROUND', 'MUSIC', 'LAYOUT',
    'CHARACTER', 'ENDING', 'DECISION', 'SUBPLOT', 'FLASHBACK', 'INTRO',
    'EXPLORATION', 'INVESTIGATION', 'COMBAT', 'TRANSITION', 'MERGE',
    'GATE', 'TRIGGER', 'FACT_CHECK', 'FACT_CHECK_DONE'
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

  // --- Quick Open (Cmd+K) ---
  var _quickOpenActive = -1; // index of keyboard-highlighted item

  function openQuickOpen() {
    if (!state.parsedData || !state.parsedData.knots) return;
    var overlay = document.getElementById('quick-open');
    var input = document.getElementById('quick-open-input');
    if (!overlay || !input) return;
    overlay.hidden = false;
    input.value = '';
    _quickOpenActive = -1;
    renderQuickOpenList('');
    setTimeout(function () { input.focus(); }, 30);
  }

  function closeQuickOpen() {
    var overlay = document.getElementById('quick-open');
    if (overlay) overlay.hidden = true;
    _quickOpenActive = -1;
  }

  function renderQuickOpenList(query) {
    var list = document.getElementById('quick-open-list');
    if (!list) return;
    list.innerHTML = '';
    if (!state.parsedData || !state.parsedData.knots) return;

    var q = query.toLowerCase().trim();
    var knots = Object.keys(state.parsedData.knots);
    var filtered = q ? knots.filter(function (k) { return k.toLowerCase().indexOf(q) !== -1; }) : knots;
    filtered = filtered.slice(0, 40);

    if (!filtered.length) {
      var empty = document.createElement('li');
      empty.className = 'quick-open-empty';
      empty.textContent = 'No knots match "' + query + '"';
      list.appendChild(empty);
      return;
    }

    filtered.forEach(function (knotName, idx) {
      var knotData = state.parsedData.knots[knotName];
      var type = (knotData && knotData.type) || 'plot';
      var typeInfo = TSCore.KNOT_TYPE_REGISTRY[type] || {};
      var color = typeInfo.defaultColor || '#888';

      var li = document.createElement('li');
      li.className = 'quick-open-item';
      li.setAttribute('data-knot', knotName);
      li.setAttribute('data-idx', idx);

      var badge = document.createElement('span');
      badge.className = 'quick-open-item-type';
      badge.textContent = type;
      badge.style.background = color + '22';
      badge.style.color = color;
      badge.style.border = '1px solid ' + color + '55';

      var name = document.createElement('span');
      name.className = 'quick-open-item-name';
      name.textContent = knotName;

      li.appendChild(badge);
      li.appendChild(name);
      li.addEventListener('click', function () {
        closeQuickOpen();
        selectKnot(knotName);
      });
      list.appendChild(li);
    });
  }

  function initQuickOpen() {
    var overlay = document.getElementById('quick-open');
    var input = document.getElementById('quick-open-input');
    if (!overlay || !input) return;

    // Close on backdrop click
    overlay.querySelector('.quick-open-backdrop').addEventListener('click', closeQuickOpen);

    // Filter on input
    input.addEventListener('input', function () {
      _quickOpenActive = -1;
      renderQuickOpenList(input.value);
    });

    // Keyboard navigation
    input.addEventListener('keydown', function (e) {
      var items = document.querySelectorAll('#quick-open-list .quick-open-item');
      if (e.key === 'Escape') {
        closeQuickOpen();
      } else if (e.key === 'ArrowDown') {
        e.preventDefault();
        _quickOpenActive = Math.min(_quickOpenActive + 1, items.length - 1);
        updateQuickOpenHighlight(items);
      } else if (e.key === 'ArrowUp') {
        e.preventDefault();
        _quickOpenActive = Math.max(_quickOpenActive - 1, 0);
        updateQuickOpenHighlight(items);
      } else if (e.key === 'Enter') {
        var active = _quickOpenActive >= 0 ? items[_quickOpenActive] : items[0];
        if (active) {
          closeQuickOpen();
          selectKnot(active.getAttribute('data-knot'));
        }
      }
    });

    // Also close on Escape from document
    document.addEventListener('keydown', function (e) {
      if (e.key === 'Escape' && overlay && !overlay.hidden) {
        closeQuickOpen();
        e.stopPropagation();
      }
    });
  }

  function updateQuickOpenHighlight(items) {
    for (var i = 0; i < items.length; i++) {
      items[i].classList.toggle('qo-active', i === _quickOpenActive);
      if (i === _quickOpenActive) items[i].scrollIntoView({ block: 'nearest' });
    }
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
    activeTypes: new Set(window.TSCore ? window.TSCore.ALL_KNOT_TYPES : ['plot', 'subplot', 'character', 'flashback', 'decision', 'gate', 'ending', 'hub', 'utility', 'transition', 'merge', 'exploration', 'combat', 'intro']),
    characters: [], heatmapActive: false, heatmapCharacter: null, editingCharacterIdx: -1
  };

  // --- Auto-save & Recent Files ---
  var AUTO_SAVE_KEY = 'tellstory_autosave';
  var RECENT_FILES_KEY = 'tellstory_recent_files';
  var MAX_RECENT_FILES = 8;
  var isDirty = false;

  function updateStoryNameDisplay() {
    if (dom.toolbarStoryName) {
      dom.toolbarStoryName.value = state.fileName || 'untitled.ink';
    }
  }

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
    // Cloud auto-save (debounced in firebase-db.js)
    if (window.firebaseDB && window.firebaseDB.isAuthenticated()) {
      if (isDirty && window.firebaseSaveMenu) window.firebaseSaveMenu.setSyncStatus('unsaved');
      var metadata = {
        wordCount: (state.parsedData && state.parsedData.stats) ? state.parsedData.stats.totalWords : 0,
        knotCount: (state.parsedData && state.parsedData.knots) ? Object.keys(state.parsedData.knots).length : 0
      };
      window.firebaseDB.autoSaveToCloud(state.fileName, state.rawSource, metadata);
    } else if (window.firebaseSaveMenu && window.firebaseSaveMenu.setLocalSaved) {
      // Local-only user: show "Saved locally · Xs ago" in sync indicator
      window.firebaseSaveMenu.setLocalSaved(Date.now());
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
  var AVAILABLE_THEMES = ['dark', 'light', 'midnight', 'solarized', 'high-contrast', 'dracula', 'nord', 'monokai', 'forest', 'ocean', 'sunset', 'catppuccin', 'gruvbox', 'tokyo-night', 'rose-pine', 'one-dark'];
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
    // Notify graph to update theme-dependent colors
    if (window.storyGraph && window.storyGraph.applyTheme) {
      window.storyGraph.applyTheme();
    }
    // Sync to settings manager
    if (window.settingsManager) window.settingsManager.set('theme', name);
  }

  // Theme init: saved preference → OS preference → default dark
  try {
    var savedTheme = localStorage.getItem(THEME_KEY);
    if (savedTheme && AVAILABLE_THEMES.indexOf(savedTheme) !== -1) {
      setTheme(savedTheme);
    } else if (window.matchMedia && window.matchMedia('(prefers-color-scheme: light)').matches) {
      setTheme('light');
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
    if (window.settingsManager) window.settingsManager.set('fontSize', fontSize);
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
    var menuUndo = document.getElementById('menu-undo');
    var menuRedo = document.getElementById('menu-redo');
    if (menuUndo) menuUndo.disabled = undoStack.length === 0;
    if (menuRedo) menuRedo.disabled = redoStack.length === 0;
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

  // ── Storage Indicator ────────────────────────────────────
  var _storageLabel = null;
  var _storageEl = null;

  function initStorageIndicator() {
    _storageEl = document.getElementById('storage-indicator');
    _storageLabel = document.getElementById('storage-indicator-label');
    if (!_storageEl) return;

    // Click to open Assets workspace
    _storageEl.addEventListener('click', function () {
      if (window.workspace && window.workspace.switchTo) {
        window.workspace.switchTo('assets');
      }
    });

    refreshStorageIndicator();

    // Refresh on relevant events
    TSCore.on('story:loaded', function () { setTimeout(refreshStorageIndicator, 500); });
    TSCore.on('cloud:synced', refreshStorageIndicator);
    TSCore.on('workspace:changed', refreshStorageIndicator);
  }

  function refreshStorageIndicator() {
    if (!_storageLabel || !_storageEl) return;
    if (!window.assetStore || !window.assetStore.getAppStorageStats) {
      _storageLabel.textContent = '--';
      return;
    }

    window.assetStore.getAppStorageStats(null, function (err, stats) {
      if (err || !stats) { _storageLabel.textContent = '--'; return; }

      var usedMB = (stats.accountUsed / (1024 * 1024)).toFixed(1);
      var limitMB = Math.round(stats.accountLimit / (1024 * 1024));
      _storageLabel.textContent = usedMB + ' / ' + limitMB + ' MB';

      // Color coding
      _storageEl.classList.remove('storage-green', 'storage-yellow', 'storage-red');
      if (stats.accountPercent >= 90) {
        _storageEl.classList.add('storage-red');
      } else if (stats.accountPercent >= 60) {
        _storageEl.classList.add('storage-yellow');
      } else {
        _storageEl.classList.add('storage-green');
      }
    });
  }

  // --- DOM refs (populated on init) ---
  var dom = window.TSCore ? window.TSCore.dom : {};

  // ============================================================
  // Initialization
  // ============================================================

  function init() {
    cacheDom();
    populateTypeLists();
    bindEvents();
    bindEditingEvents();
    bindMenuEvents();
    initGlossaryTooltips();
    initShortcutsModal();
    initQuickOpen();
    initAddVariable();
    initSearchReplace();
    initVersionHistory();
    bindPatternLibrary();
    bindSuggestions();
    initStencilTray();
    initInspectorCollapse();
    if (window.aiPanel && window.aiPanel.init) window.aiPanel.init();
    if (window.firebaseSaveMenu && window.firebaseSaveMenu.init) window.firebaseSaveMenu.init();
    if (window.designerPanel && window.designerPanel.init) window.designerPanel.init();
    initModalFullscreen();
    initStorageIndicator();
    checkFirstRun();
  }

  // Add fullscreen toggle to all modals that use .node-editor-header
  function initModalFullscreen() {
    var headers = document.querySelectorAll('.node-editor-modal .node-editor-header');
    var expandSvg = '<svg width="14" height="14" viewBox="0 0 14 14" fill="currentColor"><path d="M2 2h3v1.5H3.5V5H2V2zm7 0h3v3h-1.5V3.5H9V2zM2 9h1.5v1.5H5V12H2V9zm8.5 1.5V9H12v3H9v-1.5h1.5z"/></svg>';
    for (var i = 0; i < headers.length; i++) {
      var header = headers[i];
      // Skip if already has a fullscreen button
      if (header.querySelector('.modal-fullscreen-btn')) continue;
      var closeBtn = header.querySelector('.node-editor-close');
      if (!closeBtn) continue;
      var btn = document.createElement('button');
      btn.className = 'btn btn-icon modal-fullscreen-btn';
      btn.title = 'Toggle fullscreen';
      btn.innerHTML = expandSvg;
      header.insertBefore(btn, closeBtn);
      btn.addEventListener('click', (function (hdr) {
        return function () {
          var dialog = hdr.closest('.node-editor-dialog');
          if (dialog) dialog.classList.toggle('node-editor-fullscreen');
        };
      })(header));
    }
  }

  // Populate all type dropdowns/checkboxes/menus from the registry
  function populateTypeLists() {
    var registry = window.TSCore.KNOT_TYPE_REGISTRY;
    var types = window.TSCore.ALL_KNOT_TYPES;
    var displayNames = window.TSCore.TYPE_DISPLAY_NAMES;

    // 1. Filter type chips (left panel)
    var filterList = document.getElementById('filter-type-list');
    if (filterList) {
      filterList.innerHTML = types.map(function (t) {
        var desc = registry[t] && registry[t].description ? registry[t].description : '';
        return '<button class="filter-type-chip active" data-type="' + t + '" title="' + desc + '">' +
          '<span class="filter-dot" style="background:var(--type-' + t + ')"></span>' +
          displayNames[t] + '</button>';
      }).join('');
    }

    // 2. Type select options (shared by multiple dropdowns)
    var optionsHtml = types.map(function (t) {
      var desc = registry[t] && registry[t].description ? registry[t].description : '';
      return '<option value="' + t + '" title="' + desc + '">' + displayNames[t] + '</option>';
    }).join('');

    // Multi-select type dropdown
    var multiSel = document.getElementById('multi-type-select');
    if (multiSel) multiSel.innerHTML = '<option value="">—</option>' + optionsHtml;

    // Inspector type override
    var inspSel = document.getElementById('inspector-type-override');
    if (inspSel) inspSel.innerHTML = '<option value="">(auto)</option>' + optionsHtml;

    // Add knot type dropdown
    var addSel = document.getElementById('add-knot-type');
    if (addSel) addSel.innerHTML = '<option value="">(auto-detect)</option>' + optionsHtml;

    // 3. Context menu type items
    var ctxSubmenu = document.getElementById('ctx-type-submenu');
    if (ctxSubmenu) {
      ctxSubmenu.innerHTML = types.map(function (t) {
        return '<div class="context-menu-subitem" data-type="' + t + '">' + displayNames[t] + '</div>';
      }).join('');
    }
  }

  function initInspectorCollapse() {
    var key = 'tellstory-inspector-collapse';
    var saved = {};
    try { saved = JSON.parse(localStorage.getItem(key) || '{}'); } catch (e) {}
    var ids = ['inspector-metadata-details', 'inspector-connections-details'];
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
    dom.toolbarStoryName = document.getElementById('toolbar-story-name');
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
    dom.filterTypeList = document.getElementById('filter-type-list');
    dom.knotSearch = document.getElementById('knot-search');
    dom.knotList = document.getElementById('knot-list');
    dom.knotCount = document.getElementById('knot-count');
    dom.knotTypeFilters = document.getElementById('knot-type-filters');
    dom.graphEmpty = document.getElementById('graph-empty');
    dom.graphLoading = document.getElementById('graph-loading');
    dom.btnEmptyLoad = document.getElementById('btn-empty-load');
    dom.btnEmptyNew = document.getElementById('btn-empty-new');
    dom.btnEmptyGame = document.getElementById('btn-empty-game');
    dom.writerEmpty = document.getElementById('writer-empty');
    dom.btnWriterEmptyLoad = document.getElementById('btn-writer-empty-load');
    dom.btnWriterEmptyNew = document.getElementById('btn-writer-empty-new');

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
    // Story name editing
    if (dom.toolbarStoryName) {
      dom.toolbarStoryName.addEventListener('keydown', function (e) {
        e.stopPropagation(); // prevent global shortcuts
        if (e.key === 'Enter') { e.preventDefault(); dom.toolbarStoryName.blur(); }
        if (e.key === 'Escape') { dom.toolbarStoryName.value = state.fileName || 'untitled.ink'; dom.toolbarStoryName.blur(); }
      });
      dom.toolbarStoryName.addEventListener('blur', function () {
        var val = dom.toolbarStoryName.value.trim();
        if (!val) val = 'untitled.ink';
        if (!val.match(/\.ink$/i)) val += '.ink';
        state.fileName = val;
        dom.toolbarStoryName.value = val;
        isDirty = true;
        autoSave();
      });
    }

    // File loading
    dom.fileInput.addEventListener('change', function (e) {
      if (e.target.files.length > 0) loadFile(e.target.files[0]);
    });

    if (dom.btnLoadGame) dom.btnLoadGame.addEventListener('click', loadFromProject);
    dom.btnNew.addEventListener('click', newStory);
    // Export button is owned by export.js (showExportModal)
    dom.btnValidate.addEventListener('click', validate);

    // Empty state buttons
    dom.btnEmptyLoad.addEventListener('click', function () { dom.fileInput.click(); });
    dom.btnEmptyNew.addEventListener('click', newStory);
    if (dom.btnEmptyGame) dom.btnEmptyGame.addEventListener('click', loadFromProject);
    if (dom.btnWriterEmptyLoad) dom.btnWriterEmptyLoad.addEventListener('click', function () { dom.fileInput.click(); });
    if (dom.btnWriterEmptyNew) dom.btnWriterEmptyNew.addEventListener('click', newStory);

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

    // Settings button
    var btnSettings = document.getElementById('btn-settings');
    if (btnSettings) {
      btnSettings.addEventListener('click', function () {
        if (window.settingsManager) window.settingsManager.openModal('general');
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

    // Filter dropdown (legacy — now in View menu submenu)
    if (dom.btnFilter) {
      dom.btnFilter.addEventListener('click', function (e) {
        e.stopPropagation();
        if (dom.filterDropdown) dom.filterDropdown.classList.toggle('open');
      });
    }

    if (dom.filterDropdown) {
      document.addEventListener('click', function () {
        dom.filterDropdown.classList.remove('open');
      });
    }

    // Filter type chips (left panel)
    if (dom.filterTypeList) {
      dom.filterTypeList.addEventListener('click', function (e) {
        var chip = e.target.closest('.filter-type-chip');
        if (!chip) return;
        chip.classList.toggle('active');
        updateTypeFilter();
      });
    }

    // Filter Select All / None
    var filterSelectAll = document.getElementById('filter-select-all');
    var filterSelectNone = document.getElementById('filter-select-none');
    if (filterSelectAll) {
      filterSelectAll.addEventListener('click', function () {
        document.querySelectorAll('.filter-type-chip').forEach(function (c) { c.classList.add('active'); });
        updateTypeFilter();
      });
    }
    if (filterSelectNone) {
      filterSelectNone.addEventListener('click', function () {
        document.querySelectorAll('.filter-type-chip').forEach(function (c) { c.classList.remove('active'); });
        updateTypeFilter();
      });
    }

    // Knot list search — filter list + pan graph to first match
    var _knotSearchPanTimer = null;
    dom.knotSearch.addEventListener('input', function () {
      state.knotListFilter = dom.knotSearch.value.toLowerCase();
      renderKnotList();

      // Pan graph to first match when graph workspace is active
      var q = state.knotListFilter;
      if (!q || !window.storyGraph || !window.workspace || !window.workspace.isActive('editor')) return;
      if (_knotSearchPanTimer) clearTimeout(_knotSearchPanTimer);
      _knotSearchPanTimer = setTimeout(function () {
        if (!state.parsedData || !state.parsedData.knots) return;
        var match = Object.keys(state.parsedData.knots).find(function (n) {
          return n.toLowerCase().indexOf(q) !== -1;
        });
        if (match) window.storyGraph.centerOnKnot(match);
      }, 300);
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
        var tabEvents = document.getElementById('tab-events');
        if (tabEvents) tabEvents.hidden = (tabName !== 'events');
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

    // Output panel toggle + logic
    var outputToggleBtn = document.getElementById('btn-output-menu');
    var outputPanel = document.getElementById('output-panel');
    var outputCloseBtn = document.getElementById('output-close');
    var outputClearBtn = document.getElementById('output-clear');
    if (outputPanel) {
      if (outputToggleBtn) outputToggleBtn.addEventListener('click', function () {
        outputPanel.hidden = !outputPanel.hidden;
        if (!outputPanel.hidden) refreshOutputProblems();
      });
      if (outputCloseBtn) outputCloseBtn.addEventListener('click', function () {
        outputPanel.hidden = true;
      });
      if (outputClearBtn) outputClearBtn.addEventListener('click', function () {
        var activeTab = outputPanel.querySelector('.output-tab-content.active');
        if (activeTab) {
          var log = activeTab.querySelector('.output-log');
          if (log) log.innerHTML = '';
        }
      });
      // Tab switching
      outputPanel.querySelectorAll('.output-tab').forEach(function (tab) {
        tab.addEventListener('click', function () {
          outputPanel.querySelectorAll('.output-tab').forEach(function (t) { t.classList.remove('active'); });
          outputPanel.querySelectorAll('.output-tab-content').forEach(function (c) { c.classList.remove('active'); });
          tab.classList.add('active');
          var target = document.getElementById('output-tab-' + tab.getAttribute('data-output-tab'));
          if (target) target.classList.add('active');
        });
      });
    }

    // Hide output panel on workspaces that don't use it
    if (outputPanel) {
      TSCore.on('workspace:changed', function (data) {
        var ws = data && data.workspace;
        if (ws !== 'writer' && ws !== 'editor') {
          outputPanel.hidden = true;
        }
      });
    }

    // Output panel: refresh problems tab from validation results
    function refreshOutputProblems() {
      var list = document.getElementById('output-problems-list');
      var countBadge = document.getElementById('output-problem-count');
      if (!list) return;
      var errors = (state.validationResults && state.validationResults.errors) || [];
      var warnings = (state.validationResults && state.validationResults.warnings) || [];
      var total = errors.length + warnings.length;
      if (countBadge) countBadge.textContent = total;

      var html = '';
      errors.forEach(function (err) {
        html += '<div class="output-problem-item log-error" data-knot="' + escapeHtml(err.knot || '') + '">' +
          '<span class="output-log-icon">\u2716</span>' +
          '<span class="output-problem-knot">' + escapeHtml(err.knot || 'global') + '</span>' +
          '<span class="output-problem-msg">' + escapeHtml(err.friendlyMessage || err.message || err.type) + '</span>' +
          '</div>';
      });
      warnings.forEach(function (w) {
        html += '<div class="output-problem-item log-warning" data-knot="' + escapeHtml(w.knot || '') + '">' +
          '<span class="output-log-icon">\u26A0</span>' +
          '<span class="output-problem-knot">' + escapeHtml(w.knot || 'global') + '</span>' +
          '<span class="output-problem-msg">' + escapeHtml(w.friendlyMessage || w.message || w.type) + '</span>' +
          '</div>';
      });
      if (total === 0) {
        html = '<div class="output-log-entry log-success"><span class="output-log-icon">\u2713</span><span class="output-log-msg">No problems found</span></div>';
      }
      list.innerHTML = html;

      // Click to navigate
      list.querySelectorAll('.output-problem-item[data-knot]').forEach(function (item) {
        item.addEventListener('click', function () {
          var knot = item.getAttribute('data-knot');
          if (knot) selectKnot(knot);
        });
      });
    }

    // Output log helper: append a timestamped entry to the output/debug tab
    function outputLog(message, level, tab) {
      var targetId = tab === 'debug' ? 'output-debug-log' : 'output-log';
      var log = document.getElementById(targetId);
      if (!log) return;
      var now = new Date();
      var time = ('0' + now.getHours()).slice(-2) + ':' + ('0' + now.getMinutes()).slice(-2) + ':' + ('0' + now.getSeconds()).slice(-2);
      var cls = 'output-log-entry' + (level ? ' log-' + level : '');
      var icons = { error: '\u2716', warning: '\u26A0', info: '\u2139', success: '\u2713' };
      var icon = icons[level] || '\u2022';
      var entry = document.createElement('div');
      entry.className = cls;
      entry.innerHTML = '<span class="output-log-time">' + time + '</span>' +
        '<span class="output-log-icon">' + icon + '</span>' +
        '<span class="output-log-msg">' + escapeHtml(message) + '</span>';
      log.appendChild(entry);
      log.scrollTop = log.scrollHeight;
    }

    // Expose output functions globally
    window.outputLog = outputLog;
    window.refreshOutputProblems = refreshOutputProblems;

    // Validation toggle
    dom.validationToggle.addEventListener('click', function () {
      dom.validationPanel.classList.toggle('collapsed');
      document.body.classList.toggle('validation-open', !dom.validationPanel.classList.contains('collapsed'));
    });

    // AI Fix All button in validation header
    var fixAllBtn = document.getElementById('btn-ai-fix-all');
    if (fixAllBtn) {
      fixAllBtn.addEventListener('click', function (e) {
        e.stopPropagation(); // Don't toggle the validation panel
        if (!window.aiPanel || !window.aiPanel.fixIssue) return;
        if (!state.validationResults) return;

        // Collect all errors grouped by knot
        var errors = state.validationResults.errors || [];
        if (errors.length === 0) return;

        // If a knot is selected and has errors, fix just that knot
        // Otherwise fix the first knot with errors
        var targetKnot = state.selectedKnot;
        var knotErrors = errors.filter(function (e) { return e.knot === targetKnot; });

        if (knotErrors.length === 0) {
          // No errors for selected knot — pick the first knot with errors
          targetKnot = errors[0].knot;
          knotErrors = errors.filter(function (e) { return e.knot === targetKnot; });
        }

        if (targetKnot && knotErrors.length > 0) {
          var issueList = knotErrors.map(function (e) {
            return e.friendlyMessage || e.message || e.type;
          }).join('; ');
          window.aiPanel.fixIssue(targetKnot, issueList);
        }
      });
    }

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

    // Inspector expand (content preview, if present)
    if (dom.inspectorExpand) {
      dom.inspectorExpand.addEventListener('click', function () {
        dom.inspectorContent.classList.toggle('expanded');
        dom.inspectorExpand.textContent = dom.inspectorContent.classList.contains('expanded') ? 'Show less' : 'Show more';
      });
    }

    // Refresh from cloud button
    var btnRefresh = document.getElementById('btn-refresh');
    if (btnRefresh) {
      btnRefresh.addEventListener('click', function () {
        if (!state.fileName) {
          showToast('No story loaded');
          return;
        }
        if (!window.firebaseDB || !window.firebaseDB.isAuthenticated()) {
          showToast('Sign in to refresh from cloud');
          return;
        }
        var docId = state.fileName.replace(/[^a-zA-Z0-9_-]/g, '_').substring(0, 100);
        showToast('Refreshing from cloud...');
        btnRefresh.disabled = true;
        window.firebaseDB.loadStory(docId).then(function (data) {
          if (!data || !data.rawSource) {
            showToast('No cloud version found');
            btnRefresh.disabled = false;
            return;
          }
          state.fileName = data.fileName || state.fileName;
          processSource(data.rawSource);

          // Refresh all UI: graph, knot list, validation, characters
          if (window.storyGraph) window.storyGraph.render(state.parsedData, state.validationResults);
          renderKnotList();
          renderValidation();
          renderCharacters();

          if (window.cloudSync) {
            window.cloudSync.loadStory(docId).then(function () {
              // Refresh designer if active
              if (state.designerMode && window.designerPanel) {
                if (window.designerSceneStrip) window.designerSceneStrip.render();
                var currentKnot = window.designerPanel._currentKnot;
                if (currentKnot) window.designerPanel.loadKnotScene(currentKnot);
              }
              // Refresh asset browsers
              if (window.designerAssetBrowser) window.designerAssetBrowser.render();
              if (window.designerAssetManager) window.designerAssetManager.refresh();
              btnRefresh.disabled = false;
              showToast('Refreshed from cloud');
            }).catch(function () {
              btnRefresh.disabled = false;
              showToast('Story refreshed (scene data unavailable)');
            });
          } else {
            btnRefresh.disabled = false;
            showToast('Refreshed story from cloud');
          }
        }).catch(function (err) {
          btnRefresh.disabled = false;
          showToast('Refresh failed: ' + err.message);
        });
      });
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
    eventsPath: null,       // e.g. '../story-events.json'
    systemPaths: {}         // legacy compat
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
        if (window.storyEvents && projectConfig.eventsPath) {
          window.storyEvents.loadEvents(projectConfig.eventsPath);
        } else if (window.systemsEditor && window.systemsEditor.loadFromProject && projectConfig.systemPaths) {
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

    // Group templates by difficulty for sectioned display
    var sections = [
      { key: 'beginner', label: 'Start Here', subtitle: 'Great for your first interactive story.' },
      { key: 'intermediate', label: 'Templates', subtitle: 'Complete stories demonstrating common patterns.' },
      { key: 'advanced', label: 'Advanced', subtitle: 'Complex stories with multiple systems.' }
    ];

    function buildTemplateCard(key, tmpl, isStructure) {
      var card = document.createElement('button');
      card.className = 'template-card' + (isStructure ? ' template-card--structure' : '');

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

      var iconHtml = isStructure && tmpl.icon ? '<span style="margin-right:6px">' + tmpl.icon + '</span>' : '';

      card.innerHTML = '<div class="template-card-header">' +
        '<h4 class="template-card-name">' + iconHtml + escapeHtml(tmpl.name) + '</h4>' +
        difficultyHtml +
        '</div>' +
        '<p class="template-card-desc">' + escapeHtml(tmpl.description) + '</p>' +
        statsHtml +
        featuresHtml;

      card.addEventListener('click', function () {
        modal.hidden = true;
        state.fileName = key + (isStructure ? '_structure' : '_story') + '.ink';
        processSource(tmpl.source);
        showToast((isStructure ? 'Created story structure: "' : 'Created new story from "') + tmpl.name + '"');
      });
      return card;
    }

    // Render templates grouped by difficulty
    sections.forEach(function (section) {
      // Collect templates in this difficulty
      var items = [];
      Object.keys(STORY_TEMPLATES).forEach(function (key) {
        if (STORY_TEMPLATES[key].difficulty === section.key) {
          items.push({ key: key, data: STORY_TEMPLATES[key], isStructure: false });
        }
      });
      // Also include structures in their matching difficulty section
      Object.keys(STORY_STRUCTURES).forEach(function (key) {
        if (STORY_STRUCTURES[key].difficulty === section.key) {
          items.push({ key: key, data: STORY_STRUCTURES[key], isStructure: true });
        }
      });

      if (items.length === 0) return;

      var header = document.createElement('div');
      header.className = 'template-section-header';
      header.innerHTML = '<h4 style="margin:12px 0 2px;font-size:13px;color:var(--text-secondary)">' + section.label + '</h4>' +
        '<p style="font-size:11px;color:var(--text-secondary);margin-bottom:4px;opacity:0.7">' + section.subtitle + '</p>';
      list.appendChild(header);

      items.forEach(function (item) {
        list.appendChild(buildTemplateCard(item.key, item.data, item.isStructure));
      });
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
    // Ensure top-level divert exists if story has knots but no entry divert.
    // Detect which knot to target: look for a top-level -> divert or default to first knot.
    var hasTopDivert = /^\s*->\s*\w+/m.test(source);
    if (!hasTopDivert) {
      var firstHeaderMatch = source.match(/^===\s*(\w+)\s*===/m);
      if (firstHeaderMatch) {
        var entryKnot = firstHeaderMatch[1];
        var headerIdx = firstHeaderMatch.index;
        source = source.substring(0, headerIdx) + '-> ' + entryKnot + '\n\n' + source.substring(headerIdx);
      }
    }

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

    // Validate (structural)
    if (typeof window.validateStory === 'function') {
      state.validationResults = window.validateStory(state.parsedData);
    } else {
      state.validationResults = { errors: [], warnings: [] };
    }

    // Validate (Ink compiler) — catches undeclared variables, syntax errors, etc.
    runInkCompilerCheck(source, state.validationResults);

    // Log to output panel
    var knotCount = state.parsedData && state.parsedData.knots ? Object.keys(state.parsedData.knots).length : 0;
    if (window.outputLog) {
      window.outputLog('Parsed story: ' + knotCount + ' knot(s), ' + (state.parsedData && state.parsedData.stats ? state.parsedData.stats.totalWords + ' words' : ''), 'info');
      var pErrors = (state.validationResults.errors || []).length;
      var pWarns = (state.validationResults.warnings || []).length;
      if (pErrors > 0 || pWarns > 0) {
        window.outputLog('Validation: ' + pErrors + ' error(s), ' + pWarns + ' warning(s)', pErrors > 0 ? 'error' : 'warning');
      } else {
        window.outputLog('Validation: no issues', 'success');
      }
    }
    if (window.refreshOutputProblems) window.refreshOutputProblems();

    // Render graph
    if (window.storyGraph) {
      window.storyGraph.render(state.parsedData, state.validationResults);
    }

    // Update UI
    renderKnotList();
    updateKnotTargetsDatalist();
    populateTagFilter();
    renderCharacters();
    renderValidation();

    // Hide empty states
    if (dom.graphEmpty) dom.graphEmpty.style.display = 'none';
    if (dom.writerEmpty) dom.writerEmpty.style.display = 'none';

    setTimeout(function () { showContextTutorial('graph'); }, 1000);

    // Auto-show validation panel when errors exist (on initial load only)
    var errors = (state.validationResults && state.validationResults.errors) || [];
    if (errors.length > 0 && dom.validationPanel) {
      dom.validationPanel.classList.remove('collapsed');
      document.body.classList.add('validation-open');
      setTimeout(function () { showContextTutorial('validation'); }, 800);
    }

    // Auto-select the entry knot (startKnot from parser, defaults to 'start')
    var entryKnot = state.parsedData.startKnot || 'start';
    if (state.parsedData.knots && state.parsedData.knots[entryKnot]) {
      selectKnot(entryKnot);
    }

    // Track recent file and mark dirty
    if (state.fileName) addRecentFile(state.fileName, state.rawSource);
    isDirty = false; // Fresh load is not dirty
    autoSave();
    updateStoryNameDisplay();

    // Only load game character portraits when loading the game's own story
    if (isGameStory && projectConfig.charactersPath && window.storyCharacters && window.storyCharacters.loadPortraitsFromProject) {
      window.storyCharacters.loadPortraitsFromProject();
    }

    // Notify modules
    if (window.TSCore) window.TSCore.emit('story:loaded');
    if (window.aiPanel && window.aiPanel.onStoryLoaded) window.aiPanel.onStoryLoaded();
    if (window.designerData && window.designerData.onStoryLoaded) window.designerData.onStoryLoaded();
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

    // Detect types from tags (simple fallback — full parser handles classification)
    Object.keys(knots).forEach(function (name) {
      var knot = knots[name];
      var typeTag = knot.tags.find(function (t) { return t.match(/^TYPE:\s*\w+/i); });
      if (typeTag) {
        knot.type = typeTag.replace(/^TYPE:\s*/i, '').toLowerCase();
      } else if (knot.tags.some(function (t) { return t.match(/ENDING/i); })) {
        knot.type = 'ending';
      } else if (name.match(/^ending_/)) {
        knot.type = 'ending';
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
      '<thead><tr><th>Name</th><th>Type</th><th>Initial</th><th>Used in</th><th></th></tr></thead><tbody>';

    names.forEach(function (name) {
      var v = vars[name];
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
      html += '<td class="var-actions">' +
        '<button class="btn btn-icon btn-var-edit" data-var="' + escapeHtml(name) + '" title="Edit"><svg width="12" height="12" viewBox="0 0 12 12" fill="currentColor"><path d="M9.5.8L11.2 2.5l-7.8 7.8L1 11l.7-2.4L9.5.8zM9.5 2.2L3.1 8.6l-.4 1.3 1.3-.4L10.4 3.1 9.5 2.2z"/></svg></button>' +
        '<button class="btn btn-icon btn-var-delete" data-var="' + escapeHtml(name) + '" title="Delete" style="color:var(--error)">&times;</button>' +
        '</td>';
      html += '</tr>';
    });

    html += '</tbody></table>';
    list.innerHTML = html;

    // Bind edit buttons
    list.querySelectorAll('.btn-var-edit').forEach(function (btn) {
      btn.addEventListener('click', function () {
        var varName = btn.getAttribute('data-var');
        var v = vars[varName];
        if (v) showVariableForm(varName, v.type || 'string', v.initial || '');
      });
    });

    // Bind delete buttons
    list.querySelectorAll('.btn-var-delete').forEach(function (btn) {
      btn.addEventListener('click', function () {
        var varName = btn.getAttribute('data-var');
        if (!confirm('Delete variable "' + varName + '"? This removes the VAR declaration but not references in knots.')) return;
        pushUndo('delete variable "' + varName + '"');
        // Remove VAR line from source
        var re = new RegExp('^VAR\\s+' + varName.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + '\\s*=.*$', 'm');
        state.rawSource = state.rawSource.replace(re, '').replace(/^\n/, '');
        reprocessKeepTab();
        renderVariablesPanel();
        showToast('Deleted variable "' + varName + '"');
      });
    });
  }

  // Lightweight reprocess that doesn't switch the active panel tab.
  // Used when editing variables so the Variables tab stays visible.
  function reprocessKeepTab() {
    rebuildSource();
    if (typeof window.parseInk === 'function') {
      state.parsedData = window.parseInk(state.rawSource);
    }
    if (typeof window.validateStory === 'function') {
      state.validationResults = window.validateStory(state.parsedData);
    }
    if (window.refreshOutputProblems) window.refreshOutputProblems();
    if (window.storyGraph) {
      window.storyGraph.render(state.parsedData, state.validationResults);
    }
    renderKnotList();
    renderValidation();
    isDirty = true;
    autoSave();
    if (window.TSCore) window.TSCore.emit('story:edited', state.selectedKnot);
  }

  // --- Variable form (replaces prompt() dialogs) ---
  var editingVarName = null; // null = creating, string = editing

  function showVariableForm(name, type, value) {
    var form = document.getElementById('variable-form');
    var nameInput = document.getElementById('var-form-name');
    var typeSelect = document.getElementById('var-form-type');
    var valueInput = document.getElementById('var-form-value');
    var errorEl = document.getElementById('var-form-error');
    if (!form) return;

    editingVarName = name || null;
    nameInput.value = name || '';
    nameInput.disabled = !!name; // can't rename when editing
    typeSelect.value = type || 'bool';
    valueInput.value = value || '';
    valueInput.placeholder = type === 'bool' ? 'false' : type === 'number' ? '0' : '""';
    errorEl.hidden = true;
    form.hidden = false;
    if (!name) nameInput.focus();
    else valueInput.focus();
  }

  function hideVariableForm() {
    var form = document.getElementById('variable-form');
    if (form) form.hidden = true;
    editingVarName = null;
  }

  function saveVariableForm() {
    var nameInput = document.getElementById('var-form-name');
    var typeSelect = document.getElementById('var-form-type');
    var valueInput = document.getElementById('var-form-value');
    var errorEl = document.getElementById('var-form-error');

    var name = nameInput.value.trim();
    var type = typeSelect.value;
    var value = valueInput.value.trim();

    // Validate name
    if (!name || !name.match(/^\w+$/)) {
      errorEl.textContent = 'Name must be letters, numbers, and underscores only.';
      errorEl.hidden = false;
      return;
    }

    // Default values
    if (!value) {
      value = type === 'bool' ? 'false' : type === 'number' ? '0' : '""';
    }

    if (editingVarName) {
      // Editing: replace the VAR line in source
      var re = new RegExp('^(VAR\\s+' + editingVarName.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + '\\s*=\\s*).*$', 'm');
      if (state.rawSource.match(re)) {
        pushUndo('edit variable "' + editingVarName + '"');
        state.rawSource = state.rawSource.replace(re, '$1' + value);
        reprocessKeepTab();
        renderVariablesPanel();
        showToast('Updated variable "' + editingVarName + '"');
      }
    } else {
      // Creating: check for duplicates
      if (state.parsedData && state.parsedData.variables && state.parsedData.variables[name]) {
        errorEl.textContent = 'Variable "' + name + '" already exists.';
        errorEl.hidden = false;
        return;
      }
      pushUndo('add variable "' + name + '"');
      state.rawSource = 'VAR ' + name + ' = ' + value + '\n' + state.rawSource;
      reprocessKeepTab();
      renderVariablesPanel();
      showToast('Added variable "' + name + '"');
    }
    hideVariableForm();
  }

  function initAddVariable() {
    var btn = document.getElementById('btn-add-variable');
    if (btn) {
      btn.addEventListener('click', function () {
        if (!state.parsedData) {
          showToast('Load a story first');
          return;
        }
        showVariableForm('', 'bool', '');
      });
    }

    var cancelBtn = document.getElementById('var-form-cancel');
    if (cancelBtn) cancelBtn.addEventListener('click', hideVariableForm);

    var saveBtn = document.getElementById('var-form-save');
    if (saveBtn) saveBtn.addEventListener('click', saveVariableForm);

    // Update placeholder when type changes
    var typeSelect = document.getElementById('var-form-type');
    if (typeSelect) {
      typeSelect.addEventListener('change', function () {
        var valueInput = document.getElementById('var-form-value');
        if (valueInput) {
          valueInput.placeholder = typeSelect.value === 'bool' ? 'false' : typeSelect.value === 'number' ? '0' : '""';
        }
      });
    }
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

  function useCloudSnapshots() {
    return window.firebaseDB && window.firebaseDB.isAuthenticated() && state.fileName;
  }

  function getLocalSnapshots() {
    try {
      var data = localStorage.getItem(SNAPSHOTS_KEY);
      return data ? JSON.parse(data) : [];
    } catch (e) { return []; }
  }

  function saveSnapshot(name) {
    if (!state.rawSource) return;
    var snapName = name || 'Snapshot ' + new Date().toLocaleDateString();

    if (useCloudSnapshots()) {
      window.firebaseDB.saveCloudSnapshot(state.fileName, snapName, state.rawSource)
        .then(function () { showToast('Snapshot saved: "' + snapName + '"'); })
        .catch(function (err) { showToast('Snapshot failed: ' + err.message); });
    } else {
      try {
        var snapshots = getLocalSnapshots();
        snapshots.unshift({
          name: snapName,
          fileName: state.fileName,
          source: state.rawSource,
          savedAt: Date.now()
        });
        if (snapshots.length > MAX_SNAPSHOTS) snapshots = snapshots.slice(0, MAX_SNAPSHOTS);
        localStorage.setItem(SNAPSHOTS_KEY, JSON.stringify(snapshots));
        showToast('Snapshot saved: "' + snapName + '"');
      } catch (e) {
        showToast('Could not save snapshot (storage full?)');
      }
    }
  }

  function renderSnapshotList(modal, list, snapshots, isCloud) {
    if (snapshots.length === 0) {
      list.innerHTML = '<p style="color:var(--text-muted);font-size:12px">No snapshots yet. Click "Save Snapshot" to create one.</p>';
    } else {
      list.innerHTML = snapshots.map(function (s, idx) {
        var ts = s.savedAt;
        var date = ts && ts.toDate ? ts.toDate() : new Date(ts || 0);
        var dateStr = date.toLocaleDateString() + ' ' + date.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
        var idAttr = isCloud ? ' data-cloud-id="' + escapeHtml(s.id || '') + '"' : ' data-idx="' + idx + '"';
        return '<div class="version-item"' + idAttr + '>' +
          '<div class="version-item-name">' + escapeHtml(s.name) + '</div>' +
          '<div class="version-item-meta">' + escapeHtml(s.fileName || '') + ' &middot; ' + dateStr + '</div>' +
          '<button class="btn btn-small btn-secondary version-restore">Restore</button>' +
          '<button class="btn btn-small version-delete" style="color:var(--error)">Delete</button>' +
          '</div>';
      }).join('');

      list.querySelectorAll('.version-restore').forEach(function (btn) {
        btn.addEventListener('click', function () {
          var parent = btn.parentElement;
          var snap;
          if (isCloud) {
            var cloudId = parent.getAttribute('data-cloud-id');
            snap = snapshots.filter(function (s) { return s.id === cloudId; })[0];
          } else {
            snap = snapshots[parseInt(parent.getAttribute('data-idx'), 10)];
          }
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
          var parent = btn.parentElement;
          if (isCloud) {
            var cloudId = parent.getAttribute('data-cloud-id');
            window.firebaseDB.deleteCloudSnapshot(state.fileName, cloudId)
              .then(function () { showVersionHistory(); })
              .catch(function (err) { showToast('Delete failed: ' + err.message); });
          } else {
            var idx = parseInt(parent.getAttribute('data-idx'), 10);
            snapshots.splice(idx, 1);
            try { localStorage.setItem(SNAPSHOTS_KEY, JSON.stringify(snapshots)); } catch (e) { /* ignore */ }
            showVersionHistory();
          }
        });
      });
    }
  }

  function showVersionHistory() {
    var modal = document.getElementById('version-modal');
    var list = document.getElementById('version-list');
    if (!modal || !list) return;

    modal.hidden = false;

    if (useCloudSnapshots()) {
      list.innerHTML = '<p style="color:var(--text-muted);font-size:12px">Loading snapshots...</p>';
      window.firebaseDB.listCloudSnapshots(state.fileName)
        .then(function (snapshots) {
          renderSnapshotList(modal, list, snapshots, true);
        })
        .catch(function (err) {
          list.innerHTML = '<p style="color:var(--error);font-size:12px">Failed to load: ' + escapeHtml(err.message) + '</p>';
        });
    } else {
      renderSnapshotList(modal, list, getLocalSnapshots(), false);
    }
  }

  // ============================================================
  // View Modes — delegated to viewmodes.js
  // ============================================================

  function setViewMode(mode) {
    if (window.storyViewModes) return window.storyViewModes.setViewMode(mode);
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
    ellipse: '<ellipse cx="14" cy="14" rx="12" ry="9" fill="currentColor"/>',
    barrel: '<path d="M4,6 Q14,2 24,6 L24,22 Q14,26 4,22 Z" fill="currentColor"/>',
    tag: '<polygon points="2,4 20,4 26,14 20,24 2,24" fill="currentColor"/>'
  };

  // Type → shape mapping (derived from core.js registry)
  var STENCIL_TYPE_SHAPES = {};
  Object.keys(window.TSCore.KNOT_TYPE_REGISTRY).forEach(function (k) {
    STENCIL_TYPE_SHAPES[k] = window.TSCore.KNOT_TYPE_REGISTRY[k].shape;
  });

  function initStencilTray() {
    var grid = document.getElementById('stencil-grid');
    if (!grid) return;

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

    // Editor left panel tabs
    var edTabs = document.querySelectorAll('.panel-tab[data-ed-ltab]');
    for (var et = 0; et < edTabs.length; et++) {
      edTabs[et].addEventListener('click', function () {
        var tabName = this.getAttribute('data-ed-ltab');
        var tabs = document.querySelectorAll('.panel-tab[data-ed-ltab]');
        var contents = document.querySelectorAll('.ed-ltab-content');
        for (var i = 0; i < tabs.length; i++) {
          tabs[i].classList.toggle('active', tabs[i].getAttribute('data-ed-ltab') === tabName);
        }
        for (var j = 0; j < contents.length; j++) {
          var show = contents[j].getAttribute('data-ed-ltab-content') === tabName;
          contents[j].style.display = show ? '' : 'none';
          if (show) contents[j].classList.add('active');
          else contents[j].classList.remove('active');
        }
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
    title.textContent = 'New ' + getTypeDisplayName(type) + ' knot';
    textInput.value = '';
    textInput.placeholder = 'Knot name (e.g. explore_cave)';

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

  /**
   * Run the Ink compiler on the full source and append any errors/warnings
   * to the validationResults. This catches issues the structural validator
   * misses: undeclared variables, syntax errors, type mismatches, etc.
   */
  function runInkCompilerCheck(source, results) {
    if (!source || !window.inkjs || !window.inkjs.Compiler) return;
    if (!results) return;

    var compileErrors = [];
    var compileWarnings = [];
    var compiler = null;

    try {
      // Try with error handler callback
      var errorHandler = function (msg, type) {
        var clean = (msg || '').replace(/^(ERROR|WARNING):\s*/i, '').trim();
        if (!clean || clean.length < 3) return;
        if (type === 2) {
          compileErrors.push(clean);
        } else if (type === 1) {
          compileWarnings.push(clean);
        }
      };
      // inkjs CompilerOptions: (sourceFilename, pluginNames, countAllVisits, errorHandler)
      // Some versions use positional args, others use a different API
      if (window.inkjs.CompilerOptions) {
        var opts = new window.inkjs.CompilerOptions(null, [], false, errorHandler);
        compiler = new window.inkjs.Compiler(source, opts);
      } else {
        compiler = new window.inkjs.Compiler(source);
      }
      compiler.Compile();
    } catch (e) {
      // Compiler threw — extract detailed errors from the compiler object
      if (compiler) {
        var sources = [compiler.errors, compiler._errors, compiler._warnings];
        for (var si = 0; si < sources.length; si++) {
          var list = sources[si];
          if (!list || !list.length) continue;
          var target = (si === 2) ? compileWarnings : compileErrors;
          for (var ei = 0; ei < list.length; ei++) {
            var errStr = String(list[ei]).replace(/^(ERROR|WARNING):\s*/i, '').trim();
            if (errStr.length > 3 && target.indexOf(errStr) === -1) {
              target.push(errStr);
            }
          }
        }
      }
      // If we still have no detailed errors, parse the exception
      if (compileErrors.length === 0) {
        var errMsg = (e.message || e.toString()).trim();
        // Some inkjs versions embed multiple errors separated by newlines
        var errLines = errMsg.split('\n');
        for (var eli = 0; eli < errLines.length; eli++) {
          var line = errLines[eli].replace(/^(ERROR|WARNING):\s*/i, '').trim();
          if (line.length > 3 && line !== 'Compilation failed') {
            compileErrors.push(line);
          }
        }
        // Last resort: log the raw exception if nothing was extracted
        if (compileErrors.length === 0 && errMsg.length > 5) {
          compileErrors.push(errMsg);
        }
      }
    }

    // Append to results
    for (var i = 0; i < compileErrors.length; i++) {
      results.errors.push({ message: 'Ink: ' + compileErrors[i].substring(0, 300), knot: null, type: 'compile' });
    }
    for (var j = 0; j < compileWarnings.length; j++) {
      results.warnings.push({ message: 'Ink: ' + compileWarnings[j].substring(0, 300), knot: null, type: 'compile' });
    }
  }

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

    // Run Ink compiler check
    runInkCompilerCheck(state.rawSource, state.validationResults);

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
  // Preview — delegated to preview.js
  // ============================================================

  function openPreview() {
    if (window.storyPreview) return window.storyPreview.openPreview();
  }

  function closePreview() {
    if (window.storyPreview) return window.storyPreview.closePreview();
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

  function updateKnotTargetsDatalist() {
    var dl = document.getElementById('knot-targets-datalist');
    if (!dl || !state.parsedData || !state.parsedData.knots) return;
    var names = Object.keys(state.parsedData.knots).sort();
    dl.innerHTML = names.map(function (n) {
      return '<option value="' + escapeHtml(n) + '">';
    }).join('');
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

    // Build chapter groups from parser's chapter map
    var pd = state.parsedData;
    var chapterMap = (pd && pd._chapterMap) || {};
    var chapterOrder = (pd && pd._chapterOrder) || [];
    var chapterMeta = (pd && pd._chapterMeta) || {};

    var chapterGroups = {};
    var ungrouped = [];
    filtered.forEach(function (name) {
      var ch = chapterMap[name];
      if (ch) {
        if (!chapterGroups[ch]) chapterGroups[ch] = [];
        // Don't list the chapter knot itself as a child
        if (name !== ch) chapterGroups[ch].push(name);
      } else {
        ungrouped.push(name);
      }
    });

    var html = '';
    var hasChapters = chapterOrder.length > 0;

    if (hasChapters) {
      chapterOrder.forEach(function (chName) {
        var members = chapterGroups[chName] || [];
        var meta = chapterMeta[chName] || {};
        var title = meta.title || chName;
        var badges = '';
        if (meta.location) badges += '<span class="knot-chapter-badge">' + escapeHtml(meta.location) + '</span>';
        if (meta.day) badges += '<span class="knot-chapter-badge">Day ' + escapeHtml(meta.day) + '</span>';

        html += '<li class="knot-group-header knot-chapter-header" data-group="' + escapeHtml(chName) + '">' +
          '<span class="knot-group-toggle">&#9662;</span> ' + escapeHtml(title) +
          badges +
          '<span class="knot-group-count">' + members.length + '</span></li>';
        members.forEach(function (name) {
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
  // Inspector — delegated to inspector.js
  // Thin stubs so internal editor.js calls still work.
  // ============================================================

  function selectKnot(name) {
    if (window.storyInspector) return window.storyInspector.selectKnot(name);
  }

  function selectKnotQuiet(name) {
    if (window.storyInspector) return window.storyInspector.selectKnotQuiet(name);
  }

  function showMultiInspector(names) {
    if (window.storyInspector) return window.storyInspector.showMultiInspector(names);
  }

  function showKnotInspector(name) {
    if (window.storyInspector) return window.storyInspector.showKnotInspector(name);
  }

  function showEdgeInspector(edgeData) {
    if (window.storyInspector) return window.storyInspector.showEdgeInspector(edgeData);
  }

  function clearInspector() {
    if (window.storyInspector) return window.storyInspector.clearInspector();
  }

  function findIncomingConnections(knotName) {
    if (window.storyInspector) return window.storyInspector.findIncomingConnections(knotName);
    return [];
  }

  // ============================================================
  // Characters Panel — delegated to characters.js
  // ============================================================

  function renderCharacters() {
    if (window.storyCharacters) return window.storyCharacters.renderCharacters();
  }

  function bindCharacterEvents() {
    if (window.storyCharacters && window.storyCharacters.bindCharacterEvents) return window.storyCharacters.bindCharacterEvents();
  }

  function getCharacterPortrait(charName) {
    if (window.storyCharacters) return window.storyCharacters.getCharacterPortrait(charName);
    return null;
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
        '<button class="btn btn-xs ai-fix-btn" data-fix-knot="' + escapeHtml(err.knot || '') + '" data-fix-issue="' + escapeHtml(err.friendlyMessage || err.message || err.type || 'Error') + '">AI Fix</button>' +
        '</li>';
    }).join('');

    // Warnings list
    dom.validationWarnings.innerHTML = warnings.map(function (warn) {
      return '<li class="validation-item validation-item-warning" data-knot="' + escapeHtml(warn.knot || '') + '">' +
        '<span class="validation-item-icon">\u26A0</span>' +
        '<span class="validation-item-knot">' + escapeHtml(warn.knot || 'global') + '</span>' +
        '<span class="validation-item-message">' + escapeHtml(warn.friendlyMessage || warn.message || warn.type || 'Warning') + '</span>' +
        '<span class="validation-item-type">' + escapeHtml(warn.type || '') + '</span>' +
        '<button class="btn btn-xs ai-fix-btn" data-fix-knot="' + escapeHtml(warn.knot || '') + '" data-fix-issue="' + escapeHtml(warn.friendlyMessage || warn.message || warn.type || 'Warning') + '">AI Fix</button>' +
        '</li>';
    }).join('');

    // Bind click navigation
    dom.validationErrors.querySelectorAll('.validation-item[data-knot]').forEach(bindValidationItemClick);
    dom.validationWarnings.querySelectorAll('.validation-item[data-knot]').forEach(bindValidationItemClick);

    // Bind AI Fix buttons in validation panel
    dom.validationErrors.querySelectorAll('.ai-fix-btn').forEach(bindValidationAiFix);
    dom.validationWarnings.querySelectorAll('.ai-fix-btn').forEach(bindValidationAiFix);

    // Show/hide "AI Fix All" button in header
    var fixAllBtn = document.getElementById('btn-ai-fix-all');
    if (fixAllBtn) fixAllBtn.hidden = errors.length === 0;

    renderSuggestions();
  }

  function bindValidationItemClick(item) {
    item.addEventListener('click', function (e) {
      // Don't navigate if clicking the AI Fix button
      if (e.target.closest('.ai-fix-btn')) return;
      var knotName = item.getAttribute('data-knot');
      if (knotName) selectKnot(knotName);
    });
  }

  function bindValidationAiFix(btn) {
    btn.addEventListener('click', function (e) {
      e.stopPropagation();
      var knotName = btn.getAttribute('data-fix-knot');
      var issue = btn.getAttribute('data-fix-issue');
      if (!issue) return;
      if (knotName && window.aiPanel && window.aiPanel.fixIssue) {
        window.aiPanel.fixIssue(knotName, issue);
      } else if (window.aiPanel && window.aiPanel.fixCompileError) {
        // Global/compilation error — no specific knot
        window.aiPanel.fixCompileError(issue);
      }
    });
  }

  // ============================================================
  // Type Filtering
  // ============================================================

  function updateTypeFilter() {
    var types = [];
    document.querySelectorAll('.filter-type-chip.active').forEach(function (chip) {
      types.push(chip.getAttribute('data-type'));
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
    return div.innerHTML.replace(/"/g, '&quot;').replace(/'/g, '&#39;');
  };

  // ============================================================
  // Graph ready callback
  // ============================================================

  function onGraphReady() {
    // Apply persisted layout from settings
    if (window.settingsManager) {
      var savedLayout = window.settingsManager.get('layout');
      if (savedLayout && savedLayout !== 'dagre') {
        var layoutSelect = document.getElementById('layout-select');
        if (layoutSelect) layoutSelect.value = savedLayout;
        if (window.storyGraph) window.storyGraph.setLayout(savedLayout);
      }
    }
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
      if (knot._modified) {
        if (knot.line) {
          modifiedKnots.push(knot);
        } else {
          // Knot has no line number (e.g., AI-inserted) — find it by name in source
          var headerRe = new RegExp('^===\\s*' + name + '\\s*===', 'm');
          var match = headerRe.exec(state.rawSource);
          if (match) {
            var lineNum = state.rawSource.substring(0, match.index).split('\n').length;
            knot.line = lineNum;
            modifiedKnots.push(knot);
          } else {
            // Knot not in source yet — append it
            state.rawSource += '\n\n' + knot.rawSource;
          }
        }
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

    // Ensure entry divert exists if source has knots but no top-level divert
    var hasTopDivert = /^\s*->\s*\w+/m.test(state.rawSource);
    if (!hasTopDivert) {
      var firstHeaderMatch = state.rawSource.match(/^===\s*(\w+)\s*===/m);
      if (firstHeaderMatch) {
        var entryKnot = firstHeaderMatch[1];
        var headerIdx = firstHeaderMatch.index;
        state.rawSource = state.rawSource.substring(0, headerIdx) + '-> ' + entryKnot + '\n\n' + state.rawSource.substring(headerIdx);
      }
    }

    // Re-parse
    if (typeof window.parseInk === 'function') {
      state.parsedData = window.parseInk(state.rawSource);
    }

    // Re-validate
    if (typeof window.validateStory === 'function') {
      state.validationResults = window.validateStory(state.parsedData);
    }

    // Log validation results to output panel
    var errs = (state.validationResults && state.validationResults.errors) || [];
    var warns = (state.validationResults && state.validationResults.warnings) || [];
    if (errs.length > 0 || warns.length > 0) {
      if (window.outputLog) window.outputLog('Validation: ' + errs.length + ' error(s), ' + warns.length + ' warning(s)', errs.length > 0 ? 'error' : 'warning');
    }
    if (window.refreshOutputProblems) window.refreshOutputProblems();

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

  // ── Menu Bar Behavior ─────────────────────────────────
  function bindMenuEvents() {
    var menuBar = document.querySelector('.menu-bar');
    if (!menuBar) return;

    var anyOpen = false;

    // Click on menu trigger: toggle dropdown
    menuBar.addEventListener('click', function (e) {
      var trigger = e.target.closest('.menu-trigger');
      if (!trigger) return;

      var item = trigger.closest('.menu-item');
      var wasOpen = item.classList.contains('open');

      // Close all menus
      menuBar.querySelectorAll('.menu-item.open').forEach(function (m) {
        m.classList.remove('open');
      });

      if (!wasOpen) {
        item.classList.add('open');
        anyOpen = true;
      } else {
        anyOpen = false;
      }
    });

    // Hover to switch menus when one is already open
    menuBar.addEventListener('mouseover', function (e) {
      if (!anyOpen) return;
      var trigger = e.target.closest('.menu-trigger');
      if (!trigger) return;

      var item = trigger.closest('.menu-item');
      if (item.classList.contains('open')) return;

      menuBar.querySelectorAll('.menu-item.open').forEach(function (m) {
        m.classList.remove('open');
      });
      item.classList.add('open');
    });

    // Click outside closes all menus
    document.addEventListener('click', function (e) {
      if (!e.target.closest('.menu-bar')) {
        menuBar.querySelectorAll('.menu-item.open').forEach(function (m) {
          m.classList.remove('open');
        });
        anyOpen = false;
      }
    });

    // Menu actions: dispatch to existing handlers and close menu
    menuBar.addEventListener('click', function (e) {
      var action = e.target.closest('.menu-action');
      if (!action) return;

      // Don't close menu for submenu parents or filter checkboxes
      if (action.classList.contains('menu-has-sub')) return;
      if (action.closest('.filter-item')) return;

      // Layout submenu
      var layoutVal = action.getAttribute('data-layout');
      if (layoutVal) {
        var layoutSelect = document.getElementById('layout-select');
        if (layoutSelect) {
          layoutSelect.value = layoutVal;
          layoutSelect.dispatchEvent(new Event('change'));
        }
        if (window.settingsManager) window.settingsManager.set('layout', layoutVal);
        closeAllMenus();
        return;
      }

      // View mode submenu
      var viewMode = action.getAttribute('data-view-mode');
      if (viewMode) {
        var viewSelect = document.getElementById('view-mode-select');
        if (viewSelect) {
          viewSelect.value = viewMode;
          viewSelect.dispatchEvent(new Event('change'));
        }
        if (window.settingsManager) window.settingsManager.set('viewMode', viewMode);
        closeAllMenus();
        return;
      }

      // For button-ID actions, the existing event listeners on those IDs handle it
      // Just close the menu
      closeAllMenus();
    });

    function closeAllMenus() {
      menuBar.querySelectorAll('.menu-item.open').forEach(function (m) {
        m.classList.remove('open');
      });
      anyOpen = false;
    }

    // btn-load triggers file input
    var btnLoad = document.getElementById('btn-load');
    if (btnLoad) {
      btnLoad.addEventListener('click', function () {
        document.getElementById('file-input').click();
      });
    }
  }

  function bindEditingEvents() {
    // Ctrl+Z for undo, Ctrl+Y / Ctrl+Shift+Z for redo, ? for shortcuts
    document.addEventListener('keydown', function (e) {
      if (e.target.tagName === 'TEXTAREA' || e.target.tagName === 'INPUT') return;
      // Ctrl+, for Settings
      if ((e.ctrlKey || e.metaKey) && e.key === ',') {
        e.preventDefault();
        if (window.settingsManager) window.settingsManager.openModal('general');
        return;
      }
      // Ctrl/Cmd+K — Quick open knot palette
      if ((e.ctrlKey || e.metaKey) && e.key === 'k') {
        e.preventDefault();
        openQuickOpen();
        return;
      }
      // Don't handle undo/redo when designer mode is active (designer-history handles it)
      if (state.designerMode && (e.ctrlKey || e.metaKey) && (e.key === 'z' || e.key === 'y')) return;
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

    // Undo/redo menu items
    var menuUndo = document.getElementById('menu-undo');
    var menuRedo = document.getElementById('menu-redo');
    if (menuUndo) menuUndo.addEventListener('click', undo);
    if (menuRedo) menuRedo.addEventListener('click', redo);
    updateUndoRedoButtons();

    // Font size controls
    var btnFontUp = document.getElementById('btn-font-up');
    var btnFontDown = document.getElementById('btn-font-down');
    if (btnFontUp) {
      btnFontUp.addEventListener('click', function () {
        if (fontSize < 24) { fontSize++; applyFontSize(); }
        if (window.storyGraph && window.storyGraph.setFontSize) window.storyGraph.setFontSize(1);
      });
    }
    if (btnFontDown) {
      btnFontDown.addEventListener('click', function () {
        if (fontSize > 9) { fontSize--; applyFontSize(); }
        if (window.storyGraph && window.storyGraph.setFontSize) window.storyGraph.setFontSize(-1);
      });
    }
    var btnFontReset = document.getElementById('btn-font-reset');
    if (btnFontReset) {
      btnFontReset.addEventListener('click', function () {
        fontSize = 13;
        applyFontSize();
        if (window.storyGraph && window.storyGraph.resetFontSize) window.storyGraph.resetFontSize();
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

    // ── Layout toggle buttons (toolbar) ──────────────────────
    (function initLayoutToggles() {
      var toggleLeft = document.getElementById('toggle-left');
      var toggleRight = document.getElementById('toggle-right');
      var toggleBottom = document.getElementById('toggle-bottom');

      function getActiveLeftPanel() {
        // Return the visible left panel based on current workspace
        var ws = window.workspace && window.workspace.getActive ? window.workspace.getActive() : 'editor';
        if (ws === 'designer') return document.getElementById('designer-left-panel');
        if (ws === 'writer') return document.getElementById('writer-toc-panel');
        return document.getElementById('knot-panel');
      }

      function getActiveRightPanel() {
        var ws = window.workspace && window.workspace.getActive ? window.workspace.getActive() : 'editor';
        if (ws === 'designer') return document.getElementById('designer-right-panel');
        if (ws === 'writer') return document.getElementById('writer-preview-panel');
        return document.getElementById('right-panel');
      }

      function syncToggleState() {
        var left = getActiveLeftPanel();
        var right = getActiveRightPanel();
        var bottom = document.getElementById('validation-panel');
        if (toggleLeft) toggleLeft.classList.toggle('active', left && !left.classList.contains('collapsed'));
        if (toggleRight) toggleRight.classList.toggle('active', right && !right.classList.contains('collapsed'));
        if (toggleBottom) toggleBottom.classList.toggle('active', bottom && !bottom.classList.contains('collapsed'));
      }

      if (toggleLeft) {
        toggleLeft.addEventListener('click', function () {
          var panel = getActiveLeftPanel();
          if (!panel) return;
          panel.classList.toggle('collapsed');
          syncToggleState();
          var graphCy = window.storyGraph && window.storyGraph.getCy();
          if (graphCy) setTimeout(function () { graphCy.resize(); }, 250);
        });
      }

      if (toggleRight) {
        toggleRight.addEventListener('click', function () {
          var panel = getActiveRightPanel();
          if (!panel) return;
          panel.classList.toggle('collapsed');
          syncToggleState();
          var graphCy = window.storyGraph && window.storyGraph.getCy();
          if (graphCy) setTimeout(function () { graphCy.resize(); }, 250);
        });
      }

      if (toggleBottom) {
        toggleBottom.addEventListener('click', function () {
          var panel = document.getElementById('validation-panel');
          if (!panel) return;
          panel.classList.toggle('collapsed');
          document.body.classList.toggle('validation-open', !panel.classList.contains('collapsed'));
          syncToggleState();
        });
      }

      // ── Focus mode — collapse/restore all panels ──────────
      var toggleFocus = document.getElementById('toggle-focus');
      var _focusActive = false;
      var _focusSavedState = null; // { left, right, bottom } — were they collapsed before focus?

      if (toggleFocus) {
        toggleFocus.addEventListener('click', function () {
          var left = getActiveLeftPanel();
          var right = getActiveRightPanel();
          var bottom = document.getElementById('validation-panel');

          var leftCollapsed = left ? left.classList.contains('collapsed') : true;
          var rightCollapsed = right ? right.classList.contains('collapsed') : true;
          var bottomCollapsed = bottom ? bottom.classList.contains('collapsed') : true;
          var sidesCollapsed = leftCollapsed && rightCollapsed;

          if (!_focusActive && !sidesCollapsed) {
            // Save current state, then collapse ALL panels
            _focusSavedState = { left: leftCollapsed, right: rightCollapsed, bottom: bottomCollapsed };
            if (left && !leftCollapsed) left.classList.add('collapsed');
            if (right && !rightCollapsed) right.classList.add('collapsed');
            if (bottom && !bottomCollapsed) {
              bottom.classList.add('collapsed');
              document.body.classList.remove('validation-open');
            }
            _focusActive = true;
          } else {
            // Restore SIDE panels only — bottom stays collapsed
            if (_focusSavedState) {
              if (left && !_focusSavedState.left) left.classList.remove('collapsed');
              if (right && !_focusSavedState.right) right.classList.remove('collapsed');
              // Bottom panel intentionally NOT restored
            } else {
              // No saved state (sides were already collapsed) — open side panels
              if (left) left.classList.remove('collapsed');
              if (right) right.classList.remove('collapsed');
            }
            _focusActive = false;
            _focusSavedState = null;
          }

          toggleFocus.classList.toggle('active', _focusActive);
          syncToggleState();
          var graphCy = window.storyGraph && window.storyGraph.getCy();
          if (graphCy) setTimeout(function () { graphCy.resize(); }, 300);
        });
      }

      // Keyboard shortcuts
      document.addEventListener('keydown', function (e) {
        // Ctrl+B — toggle left panel
        if (e.ctrlKey && !e.shiftKey && e.key === 'b') {
          e.preventDefault();
          if (toggleLeft) toggleLeft.click();
        }
        // Ctrl+Shift+B — toggle right panel
        if (e.ctrlKey && e.shiftKey && e.key === 'B') {
          e.preventDefault();
          if (toggleRight) toggleRight.click();
        }
        // Ctrl+J — toggle bottom panel
        if (e.ctrlKey && !e.shiftKey && e.key === 'j') {
          e.preventDefault();
          if (toggleBottom) toggleBottom.click();
        }
        // Ctrl+\ — focus mode
        if (e.ctrlKey && e.key === '\\') {
          e.preventDefault();
          if (toggleFocus) toggleFocus.click();
        }
      });

      // ── Toolbar theme toggle + dropdown ──────────────────────
      var toggleThemeBtn = document.getElementById('toggle-theme');
      var themeDropdown = document.getElementById('theme-toolbar-dropdown');
      var themeDropdownList = document.getElementById('theme-toolbar-list');
      var themeArrowBtn = document.getElementById('toggle-theme-dropdown');

      if (toggleThemeBtn) {
        toggleThemeBtn.addEventListener('click', function () {
          var next = currentTheme === 'light' ? 'dark' : 'light';
          setTheme(next);
          renderThemeDropdownList();
        });
      }

      function renderThemeDropdownList() {
        if (!themeDropdownList) return;
        var groups = {};
        AVAILABLE_THEMES.forEach(function (id) {
          var meta = THEME_META[id];
          if (!meta) return;
          var g = meta.group || 'Other';
          if (!groups[g]) groups[g] = [];
          groups[g].push(id);
        });
        var html = '';
        Object.keys(groups).forEach(function (g) {
          html += '<div class="theme-toolbar-group-label">' + g + '</div>';
          groups[g].forEach(function (id) {
            var meta = THEME_META[id];
            html += '<button class="theme-toolbar-opt' + (id === currentTheme ? ' active' : '') + '" data-theme="' + id + '">' +
              '<span class="theme-toolbar-opt-swatch" style="background:' + meta.bg + '"></span>' +
              meta.label +
              '<span class="theme-toolbar-opt-accent" style="background:' + meta.accent + '"></span>' +
            '</button>';
          });
        });
        themeDropdownList.innerHTML = html;
      }

      if (themeArrowBtn && themeDropdown) {
        themeArrowBtn.addEventListener('click', function (e) {
          e.stopPropagation();
          if (themeDropdown.hidden) {
            renderThemeDropdownList();
            themeDropdown.hidden = false;
          } else {
            themeDropdown.hidden = true;
          }
        });

        themeDropdownList.addEventListener('click', function (e) {
          var btn = e.target.closest('.theme-toolbar-opt');
          if (!btn) return;
          var t = btn.getAttribute('data-theme');
          if (t) {
            setTheme(t);
            renderThemeDropdownList();
            themeDropdown.hidden = true;
          }
        });

        // Live preview on hover
        var _toolbarHoverTheme = null;
        themeDropdownList.addEventListener('mouseover', function (e) {
          var btn = e.target.closest('.theme-toolbar-opt');
          if (!btn) return;
          var t = btn.getAttribute('data-theme');
          if (t && t !== _toolbarHoverTheme) {
            _toolbarHoverTheme = t;
            if (t === 'dark') {
              document.documentElement.removeAttribute('data-theme');
            } else {
              document.documentElement.setAttribute('data-theme', t);
            }
          }
        });
        themeDropdownList.addEventListener('mouseleave', function () {
          _toolbarHoverTheme = null;
          if (currentTheme === 'dark') {
            document.documentElement.removeAttribute('data-theme');
          } else {
            document.documentElement.setAttribute('data-theme', currentTheme);
          }
        });

        // Close on outside click
        document.addEventListener('click', function (e) {
          if (!themeDropdown.hidden &&
              !themeArrowBtn.contains(e.target) &&
              !themeDropdown.contains(e.target)) {
            themeDropdown.hidden = true;
          }
        });
      }

      // Sync state on workspace switches
      TSCore.on('workspace:changed', function () {
        _focusActive = false;
        _focusSavedState = null;
        if (toggleFocus) toggleFocus.classList.remove('active');
        syncToggleState();
      });
      // Initial sync
      setTimeout(syncToggleState, 100);
    })();

    // Panel resize handles
    (function initPanelResize() {
      var resizeLeft = document.getElementById('resize-left');
      var resizeRight = document.getElementById('resize-right');
      var knotPanel = document.getElementById('knot-panel');
      var rightPanel = document.getElementById('right-panel');

      function setupResize(handle, panel, side) {
        if (!handle || !panel) return;
        var startX, startW;

        function onMouseDown(e) {
          e.preventDefault();
          startX = e.clientX;
          startW = panel.getBoundingClientRect().width;
          handle.classList.add('dragging');
          document.body.style.cursor = 'col-resize';
          document.body.style.userSelect = 'none';
          document.addEventListener('mousemove', onMouseMove);
          document.addEventListener('mouseup', onMouseUp);
        }

        function onMouseMove(e) {
          var dx = e.clientX - startX;
          var newW = side === 'left' ? startW + dx : startW - dx;
          var min = parseInt(getComputedStyle(panel).minWidth, 10) || 200;
          var max = parseInt(getComputedStyle(panel).maxWidth, 10) || 450;
          newW = Math.max(min, Math.min(max, newW));
          panel.style.width = newW + 'px';
        }

        function onMouseUp() {
          handle.classList.remove('dragging');
          document.body.style.cursor = '';
          document.body.style.userSelect = '';
          document.removeEventListener('mousemove', onMouseMove);
          document.removeEventListener('mouseup', onMouseUp);
          var graphCy = window.storyGraph && window.storyGraph.getCy();
          if (graphCy) setTimeout(function () { graphCy.resize(); }, 50);
        }

        handle.addEventListener('mousedown', onMouseDown);
      }

      setupResize(resizeLeft, knotPanel, 'left');
      setupResize(resizeRight, rightPanel, 'right');
    })();

    // View modes initialized by viewmodes.js self-init

    // Theme preview panel
    var THEME_META = {
      dark:            { label: 'Dark',         group: 'Standard', bg: '#1a1a2e', panel: '#16213e', surface: '#1e2a45', text: '#e0e0e0', textMuted: '#8892a8', accent: '#4A90D9', border: '#2a2a4a', types: { plot: '#4A90D9', decision: '#FFD700', character: '#00BCD4', ending: '#E74C3C', hub: '#50C878' } },
      light:           { label: 'Light',        group: 'Standard', bg: '#f0f2f5', panel: '#ffffff', surface: '#f7f8fa', text: '#1a1a2e', textMuted: '#4a5568', accent: '#2b6cb0', border: '#d0d5dd', types: { plot: '#2563EB', decision: '#CA8A04', character: '#0891B2', ending: '#DC2626', hub: '#059669' } },
      midnight:        { label: 'Midnight',     group: 'Standard', bg: '#0f0f1a', panel: '#141425', surface: '#1a1a30', text: '#d4d4e8', textMuted: '#8888b0', accent: '#8B5CF6', border: '#252545', types: { plot: '#818CF8', decision: '#FCD34D', character: '#22D3EE', ending: '#F87171', hub: '#34D399' } },
      solarized:       { label: 'Solarized',    group: 'Standard', bg: '#002b36', panel: '#073642', surface: '#0a3d4a', text: '#93a1a1', textMuted: '#586e75', accent: '#268bd2', border: '#1a5468', types: { plot: '#268bd2', decision: '#b58900', character: '#2aa198', ending: '#dc322f', hub: '#859900' } },
      'high-contrast': { label: 'Hi-Contrast',  group: 'Standard', bg: '#000000', panel: '#0a0a0a', surface: '#141414', text: '#ffffff', textMuted: '#888888', accent: '#00BFFF', border: '#404040', types: { plot: '#00BFFF', decision: '#FFD700', character: '#00FFFF', ending: '#FF4444', hub: '#00FF7F' } },
      dracula:         { label: 'Dracula',       group: 'Dark',    bg: '#282a36', panel: '#21222c', surface: '#2d2f3e', text: '#f8f8f2', textMuted: '#6272a4', accent: '#bd93f9', border: '#44475a', types: { plot: '#8be9fd', decision: '#f1fa8c', character: '#50fa7b', ending: '#ff79c6', hub: '#50fa7b' } },
      nord:            { label: 'Nord',          group: 'Dark',    bg: '#2e3440', panel: '#2b3039', surface: '#3b4252', text: '#eceff4', textMuted: '#7b88a1', accent: '#88c0d0', border: '#4c566a', types: { plot: '#88c0d0', decision: '#ebcb8b', character: '#8fbcbb', ending: '#bf616a', hub: '#a3be8c' } },
      monokai:         { label: 'Monokai',       group: 'Dark',    bg: '#272822', panel: '#222318', surface: '#2d2e27', text: '#f8f8f2', textMuted: '#75715e', accent: '#a6e22e', border: '#49483e', types: { plot: '#66d9ef', decision: '#e6db74', character: '#a6e22e', ending: '#f92672', hub: '#a6e22e' } },
      forest:          { label: 'Forest',        group: 'Creative', bg: '#1a2416', panel: '#1e2b18', surface: '#243420', text: '#d4ddd0', textMuted: '#5f7358', accent: '#7bc96a', border: '#3a5232', types: { plot: '#5b9bd5', decision: '#d4a840', character: '#6bbd8a', ending: '#d45050', hub: '#7bc96a' } },
      ocean:           { label: 'Ocean',         group: 'Creative', bg: '#0d1b2a', panel: '#112233', surface: '#162b3e', text: '#c9d6e3', textMuted: '#4a6a8a', accent: '#00b4d8', border: '#1e3a56', types: { plot: '#00b4d8', decision: '#f0b429', character: '#48bb78', ending: '#e5574f', hub: '#48bb78' } },
      sunset:          { label: 'Sunset',        group: 'Creative', bg: '#1f1020', panel: '#281428', surface: '#2e1a30', text: '#e8d8e8', textMuted: '#6d5570', accent: '#f97316', border: '#4a2d52', types: { plot: '#f97316', decision: '#fbbf24', character: '#ec4899', ending: '#ef4444', hub: '#fb923c' } },
      catppuccin:      { label: 'Catppuccin',    group: 'Popular',  bg: '#1e1e2e', panel: '#181825', surface: '#313244', text: '#cdd6f4', textMuted: '#6c7086', accent: '#cba6f7', border: '#313244', types: { plot: '#89b4fa', decision: '#f9e2af', character: '#94e2d5', ending: '#eba0ac', hub: '#a6e3a1' } },
      gruvbox:         { label: 'Gruvbox',       group: 'Popular',  bg: '#282828', panel: '#1d2021', surface: '#3c3836', text: '#ebdbb2', textMuted: '#7c6f64', accent: '#fe8019', border: '#3c3836', types: { plot: '#458588', decision: '#d79921', character: '#689d6a', ending: '#9d0006', hub: '#98971a' } },
      'tokyo-night':   { label: 'Tokyo Night',   group: 'Popular',  bg: '#1a1b26', panel: '#16161e', surface: '#24283b', text: '#c0caf5', textMuted: '#565f89', accent: '#7aa2f7', border: '#292e42', types: { plot: '#7aa2f7', decision: '#e0af68', character: '#2ac3de', ending: '#db4b4b', hub: '#73daca' } },
      'rose-pine':     { label: 'Ros\u00e9 Pine', group: 'Popular', bg: '#191724', panel: '#1f1d2e', surface: '#26233a', text: '#e0def4', textMuted: '#6e6a86', accent: '#ebbcba', border: '#26233a', types: { plot: '#31748f', decision: '#f6c177', character: '#9ccfd8', ending: '#b4637a', hub: '#56949f' } },
      'one-dark':      { label: 'One Dark',      group: 'Popular',  bg: '#282c34', panel: '#21252b', surface: '#2c313a', text: '#abb2bf', textMuted: '#5c6370', accent: '#61afef', border: '#3e4452', types: { plot: '#61afef', decision: '#e5c07b', character: '#56b6c2', ending: '#be5046', hub: '#98c379' } }
    };

    var previewModal = document.getElementById('theme-preview-modal');
    var previewList = document.getElementById('theme-preview-list');
    var previewCanvas = document.getElementById('theme-preview-canvas');
    var previewApply = document.getElementById('theme-preview-apply');
    var previewCancel = document.getElementById('theme-preview-cancel');
    var previewClose = document.getElementById('theme-preview-close');
    var previewSelected = currentTheme;

    function buildPreviewMockup(themeId) {
      var t = THEME_META[themeId];
      if (!t) return '';
      var types = t.types;
      return '<div class="tp-mockup" style="background:' + t.bg + '">' +
        '<div class="tp-mockup-toolbar" style="background:' + t.panel + ';color:' + t.textMuted + '">' +
          '<span class="tp-dot" style="background:#ff5f57"></span>' +
          '<span class="tp-dot" style="background:#febc2e"></span>' +
          '<span class="tp-dot" style="background:#28c840"></span>' +
          '<span style="margin-left:8px">' + t.label + '</span>' +
        '</div>' +
        '<div class="tp-mockup-body">' +
          '<div class="tp-mockup-sidebar" style="background:' + t.panel + ';border-right:1px solid ' + t.border + '">' +
            '<div class="tp-mockup-sidebar-item" style="background:' + t.surface + ';color:' + t.accent + '">start</div>' +
            '<div class="tp-mockup-sidebar-item" style="color:' + t.text + '">tavern</div>' +
            '<div class="tp-mockup-sidebar-item" style="color:' + t.text + '">forest</div>' +
            '<div class="tp-mockup-sidebar-item" style="color:' + t.textMuted + '">ending</div>' +
          '</div>' +
          '<div class="tp-mockup-graph" style="background:' + t.bg + '">' +
            '<div class="tp-mockup-node" style="background:' + types.plot + ';color:' + t.bg + '"><span>Start</span></div>' +
            '<div class="tp-mockup-node" style="background:' + types.character + ';color:' + t.bg + '"><span>Tavern</span></div>' +
            '<div class="tp-mockup-node diamond" style="background:' + types.decision + ';color:' + t.bg + '"><span>Choice</span></div>' +
            '<div class="tp-mockup-node" style="background:' + types.hub + ';color:' + t.bg + '"><span>Hub</span></div>' +
            '<div class="tp-mockup-node" style="background:' + types.plot + ';color:' + t.bg + '"><span>Forest</span></div>' +
            '<div class="tp-mockup-node" style="background:' + types.ending + ';color:' + t.bg + '"><span>End</span></div>' +
          '</div>' +
        '</div>' +
      '</div>' +
      '<div style="display:flex;gap:8px;flex-wrap:wrap">' +
        Object.keys(types).map(function (k) {
          return '<span style="display:inline-flex;align-items:center;gap:4px;font-size:10px;color:' + t.textMuted + '">' +
            '<span style="width:10px;height:10px;border-radius:2px;background:' + types[k] + '"></span>' + k +
          '</span>';
        }).join('') +
      '</div>';
    }

    function renderPreviewList() {
      if (!previewList) return;
      var groups = {};
      AVAILABLE_THEMES.forEach(function (id) {
        var meta = THEME_META[id];
        if (!meta) return;
        var g = meta.group || 'Other';
        if (!groups[g]) groups[g] = [];
        groups[g].push(id);
      });
      var html = '';
      Object.keys(groups).forEach(function (g) {
        html += '<div style="padding:4px 16px 2px;font-size:9px;font-weight:700;text-transform:uppercase;letter-spacing:1px;color:var(--text-muted)">' + g + '</div>';
        groups[g].forEach(function (id) {
          var meta = THEME_META[id];
          html += '<button class="theme-preview-option' + (id === previewSelected ? ' active' : '') + '" data-theme="' + id + '">' +
            '<span class="tp-swatch"></span>' + meta.label +
          '</button>';
        });
      });
      previewList.innerHTML = html;
    }

    function openThemePreview() {
      if (!previewModal) return;
      previewSelected = currentTheme;
      renderPreviewList();
      previewCanvas.innerHTML = buildPreviewMockup(previewSelected);
      previewModal.hidden = false;
    }

    function closeThemePreview() {
      if (previewModal) previewModal.hidden = true;
    }

    if (previewList) {
      previewList.addEventListener('click', function (e) {
        var btn = e.target.closest('.theme-preview-option');
        if (!btn) return;
        previewSelected = btn.getAttribute('data-theme');
        previewList.querySelectorAll('.theme-preview-option').forEach(function (b) {
          b.classList.toggle('active', b.getAttribute('data-theme') === previewSelected);
        });
        previewCanvas.innerHTML = buildPreviewMockup(previewSelected);
      });
      // Live preview on hover — temporarily apply theme, revert on leave
      var _hoverTheme = null;
      previewList.addEventListener('mouseover', function (e) {
        var btn = e.target.closest('.theme-preview-option');
        if (!btn) return;
        var t = btn.getAttribute('data-theme');
        if (t && t !== _hoverTheme) {
          _hoverTheme = t;
          if (t === 'dark') {
            document.documentElement.removeAttribute('data-theme');
          } else {
            document.documentElement.setAttribute('data-theme', t);
          }
        }
      });
      previewList.addEventListener('mouseleave', function () {
        _hoverTheme = null;
        // Revert to the confirmed selection
        if (currentTheme === 'dark') {
          document.documentElement.removeAttribute('data-theme');
        } else {
          document.documentElement.setAttribute('data-theme', currentTheme);
        }
      });
    }

    if (previewApply) {
      previewApply.addEventListener('click', function () {
        setTheme(previewSelected);
        closeThemePreview();
        showToast('Theme changed to ' + (THEME_META[previewSelected] ? THEME_META[previewSelected].label : previewSelected));
      });
    }
    if (previewCancel) previewCancel.addEventListener('click', closeThemePreview);
    if (previewClose) previewClose.addEventListener('click', closeThemePreview);
    if (previewModal) {
      previewModal.addEventListener('click', function (e) {
        if (e.target === previewModal) closeThemePreview();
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

    // --- Chapter field ---
    var inspChapter = document.getElementById('inspector-chapter');
    if (inspChapter) {
      inspChapter.addEventListener('change', function () {
        if (!state.selectedKnot) return;
        pushUndo('set chapter on "' + state.selectedKnot + '"');
        setKnotMeta(state.selectedKnot, 'CHAPTER', inspChapter.value.trim());
        reprocessAfterEdit(state.selectedKnot);
      });
    }

    // --- Location field (cascading) ---
    var inspLocation = document.getElementById('inspector-location');
    if (inspLocation) {
      inspLocation.addEventListener('change', function () {
        if (!state.selectedKnot) return;
        pushUndo('change location on "' + state.selectedKnot + '"');
        setKnotMeta(state.selectedKnot, 'LOCATION', inspLocation.value.trim());
        reprocessAfterEdit(state.selectedKnot);
      });
    }

    // --- Background field (cascading) ---
    var inspBackground = document.getElementById('inspector-background');
    if (inspBackground) {
      inspBackground.addEventListener('change', function () {
        if (!state.selectedKnot) return;
        pushUndo('change background on "' + state.selectedKnot + '"');
        setKnotMeta(state.selectedKnot, 'BACKGROUND', inspBackground.value.trim());
        reprocessAfterEdit(state.selectedKnot);
      });
    }

    // --- Music field (cascading) ---
    var inspMusic = document.getElementById('inspector-music');
    if (inspMusic) {
      inspMusic.addEventListener('change', function () {
        if (!state.selectedKnot) return;
        pushUndo('change music on "' + state.selectedKnot + '"');
        setKnotMeta(state.selectedKnot, 'MUSIC', inspMusic.value.trim());
        reprocessAfterEdit(state.selectedKnot);
      });
    }

    // --- Day field (cascading) ---
    var inspDay = document.getElementById('inspector-day');
    if (inspDay) {
      inspDay.addEventListener('change', function () {
        if (!state.selectedKnot) return;
        pushUndo('change day on "' + state.selectedKnot + '"');
        setKnotMeta(state.selectedKnot, 'DAY', inspDay.value.trim());
        reprocessAfterEdit(state.selectedKnot);
      });
    }

    // --- Layout field ---
    var inspLayout = document.getElementById('inspector-layout');
    if (inspLayout) {
      inspLayout.addEventListener('change', function () {
        if (!state.selectedKnot) return;
        pushUndo('change layout on "' + state.selectedKnot + '"');
        setKnotMeta(state.selectedKnot, 'LAYOUT', inspLayout.value.trim());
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

    // Send to Writer button in inspector
    var btnSendToWriter = document.getElementById('btn-send-to-writer');
    if (btnSendToWriter) {
      btnSendToWriter.addEventListener('click', function () {
        if (state.selectedKnot && window.workspace) {
          window.workspace.switchTo('writer');
          if (window.writerPanel) {
            window.writerPanel.scrollToKnot(state.selectedKnot);
          }
        }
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

    // --- Knot Rename (inspector name input) ---
    if (dom.inspectorName) {
      dom.inspectorName.addEventListener('change', function () {
        var oldName = dom.inspectorName.getAttribute('data-original');
        var newName = dom.inspectorName.value.trim().replace(/\s+/g, '_').toLowerCase();
        if (!oldName || !newName || newName === oldName) {
          dom.inspectorName.value = oldName; // revert
          return;
        }
        var success = renameKnot(oldName, newName);
        if (!success) {
          dom.inspectorName.value = oldName; // revert on failure
        }
      });
      dom.inspectorName.addEventListener('keydown', function (e) {
        if (e.key === 'Enter') { e.preventDefault(); dom.inspectorName.blur(); }
        if (e.key === 'Escape') {
          dom.inspectorName.value = dom.inspectorName.getAttribute('data-original');
          dom.inspectorName.blur();
        }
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

            // Clean up choices and diverts that targeted any of the deleted knots
            names.forEach(function (knotName) {
              removeIncomingReferences(knotName);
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

    // Detect inline conditionals in narrative
    var narrativeText = narrative.join('\n');
    var hasConditionals = /\{[^}]*:/.test(narrativeText) || /^\s*\{[^}]*$/m.test(narrativeText);

    return {
      narrative: narrativeText,
      tags: tags,
      choices: choices,
      varMutations: varMutations,
      hasConditionals: hasConditionals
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

    if (seNarrative) {
      seNarrative.value = parsed.narrative;
      // Show warning if narrative contains inline conditionals
      var existingWarning = seNarrative.parentNode.querySelector('.se-conditional-warning');
      if (existingWarning) existingWarning.remove();
      // Show conditional tip for narrative knots, but not for chapter/gate/utility knots
      // which use conditionals structurally (routing, gating)
      var knot = state.parsedData && state.parsedData.knots && state.parsedData.knots[knotName];
      var knotType = knot && knot.type;
      var isStructuralType = knotType === 'chapter' || knotType === 'gate' || knotType === 'utility';
      if (parsed.hasConditionals && !isStructuralType) {
        var warning = document.createElement('div');
        warning.className = 'se-conditional-warning';
        warning.innerHTML = '<strong>Tip:</strong> This scene contains conditional text (<code>{variable: text}</code>). ' +
          'Consider splitting into separate scenes using gates or choice conditions. ' +
          'Switch to <em>Advanced (Ink)</em> mode to edit conditionals directly.';
        seNarrative.parentNode.insertBefore(warning, seNarrative.nextSibling);
      }
    }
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

    var condParsed = choice ? parseConditionFromInk(choice.condition) : { varName: '', operator: '', value: '' };
    var condVarType = condParsed.varName ? getVarType(condParsed.varName) : 'number';

    row.innerHTML =
      '<div class="se-choice-main">' +
        '<input type="text" class="form-input se-choice-text" placeholder="Choice text..." value="' + escapeHtml((choice && choice.text) || '') + '">' +
        '<input type="text" class="form-input se-choice-target" list="knot-targets-datalist" placeholder="Target knot..." value="' + escapeHtml((choice && choice.target) || '') + '" autocomplete="off">' +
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

    function closeModal() {
      modal.hidden = true;
      var dialog = modal.querySelector('.node-editor-dialog');
      if (dialog) dialog.classList.remove('node-editor-fullscreen');
    }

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
    var displayName = getKnotMeta(knot, 'DISPLAY_NAME');
    title.textContent = 'Edit: ' + (displayName || knotName.replace(/_/g, ' ').replace(/\b\w/g, function (c) { return c.toUpperCase(); }));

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
      var dialog = modal.querySelector('.node-editor-dialog');
      if (dialog) dialog.classList.remove('node-editor-fullscreen');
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
      targetSelect.innerHTML = '<option value="">\u2014 target knot \u2014</option>';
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
        errorEl.textContent = 'Knot name is required.';
        errorEl.hidden = false;
        return;
      }
      if (name.match(/\s/)) {
        errorEl.textContent = 'Knot name cannot contain spaces. Use underscores instead.';
        errorEl.hidden = false;
        return;
      }
      if (!name.match(/^\w+$/)) {
        errorEl.textContent = 'Knot name must use only letters, numbers, and underscores.';
        errorEl.hidden = false;
        return;
      }
      if (state.parsedData && state.parsedData.knots && state.parsedData.knots[name]) {
        errorEl.textContent = 'A knot named "' + name + '" already exists.';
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
          var ctarget = (row.querySelector('#new-choice-target') || row.querySelector('select') || { value: '' }).value;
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

      // If this is the first knot (no knots exist yet), add a top-level divert
      var existingKnots = (state.parsedData && state.parsedData.knots) ? Object.keys(state.parsedData.knots) : [];
      var hasTopDivert = /^\s*->\s*\w+/m.test(state.rawSource);
      if (existingKnots.length === 0 && !hasTopDivert) {
        state.rawSource = '-> ' + name + '\n\n' + state.rawSource.trimStart();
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

  /**
   * Remove all choices and diverts targeting `targetName` from state.rawSource.
   * Call AFTER removing the knot's own block from rawSource.
   */
  function removeIncomingReferences(targetName) {
    var escapedTarget = escapeRegex(targetName);
    var lines = state.rawSource.split('\n');
    var newLines = [];
    var skipIndented = false;

    for (var i = 0; i < lines.length; i++) {
      if (skipIndented) {
        // Skip indented continuation lines after a removed choice
        if (lines[i].match(/^\s{2,}/) || lines[i].match(/^\t/) || lines[i].trim() === '') {
          continue;
        }
        skipIndented = false;
      }
      // Choice line targeting the deleted knot: + [text] -> target or * [text] -> target
      if (lines[i].match(new RegExp('^\\s*[\\*\\+].*->\\s*' + escapedTarget + '\\s*$'))) {
        skipIndented = true;
        continue;
      }
      // Standalone divert: -> target
      if (lines[i].match(new RegExp('^\\s*->\\s*' + escapedTarget + '\\s*$'))) {
        continue;
      }
      newLines.push(lines[i]);
    }

    state.rawSource = newLines.join('\n');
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
      detailParts.push('Will remove ' + incoming.length + ' incoming connection' +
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

      // Clean up choices and diverts in other knots that targeted the deleted knot
      removeIncomingReferences(knotName);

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
      isDirty = true;
      autoSave();
      if (window.TSCore) window.TSCore.emit('story:edited', null);
      showToast('Deleted knot "' + knotName + '"');
    });
  }

  // ============================================================
  // Rename Knot
  // ============================================================

  function renameKnot(oldName, newName) {
    if (!state.parsedData || !state.parsedData.knots[oldName]) return false;
    if (!newName || newName === oldName) return false;

    // Validate new name: must be snake_case identifier
    if (!/^\w+$/.test(newName)) {
      showToast('Invalid name: use only letters, numbers, and underscores');
      return false;
    }

    // Check for conflict
    if (state.parsedData.knots[newName]) {
      showToast('A knot named "' + newName + '" already exists');
      return false;
    }

    pushUndo('rename "' + oldName + '" to "' + newName + '"');

    // Replace all references in the raw source:
    // 1. The === header line
    // 2. All diverts: -> old_name
    // 3. All choice targets: * [...] -> old_name
    // Use word-boundary matching to avoid partial replacements
    var source = state.rawSource;

    // Replace the knot header
    source = source.replace(
      new RegExp('^(===\\s*)' + oldName + '(\\s*===)', 'gm'),
      '$1' + newName + '$2'
    );

    // Replace all diverts and choice targets pointing to this knot
    // Matches: -> old_name (at word boundary, not -> old_name_extended)
    source = source.replace(
      new RegExp('(->\\s*)' + oldName + '\\b', 'g'),
      '$1' + newName
    );

    state.rawSource = source;

    // Re-parse and re-render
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

    // Select the renamed knot
    state.selectedKnot = newName;
    showKnotInspector(newName);

    showToast('Renamed "' + oldName + '" to "' + newName + '"');
    window.TSCore.emit('story:edited', newName);
    return true;
  }

  // ============================================================
  // Knot Mutation API — for programmatic knot creation/splitting
  // Used by designer to modify Ink source without switching views
  // ============================================================

  /**
   * Generate a unique knot name based on a base name.
   */
  function generateUniqueKnotName(baseName) {
    baseName = baseName.toLowerCase().replace(/[^a-z0-9_]/g, '_').replace(/_+/g, '_').replace(/^_|_$/g, '');
    if (!baseName) baseName = 'scene';
    var name = baseName;
    var counter = 1;
    while (state.parsedData && state.parsedData.knots && state.parsedData.knots[name]) {
      counter++;
      name = baseName + '_' + counter;
    }
    return name;
  }

  /**
   * Insert a new knot after a specified knot in the source.
   * @param {string} afterKnot — knot name to insert after (null = append at end)
   * @param {Object} opts — { name, tags[], content, choices[], divert }
   * @returns {string|null} — the created knot name, or null on failure
   */
  function insertKnot(afterKnot, opts) {
    if (!state.parsedData) return null;
    opts = opts || {};

    var name = generateUniqueKnotName(opts.name || 'new_scene');

    // Build knot source
    var lines = ['=== ' + name + ' ==='];

    // Tags
    if (opts.tags && opts.tags.length) {
      for (var t = 0; t < opts.tags.length; t++) {
        lines.push('# ' + opts.tags[t]);
      }
    }

    // Content
    if (opts.content) {
      lines.push(opts.content);
    } else {
      lines.push('Your story continues here...');
    }

    // Choices
    if (opts.choices && opts.choices.length) {
      lines.push('');
      for (var c = 0; c < opts.choices.length; c++) {
        var ch = opts.choices[c];
        var choiceLine = (ch.sticky ? '+ ' : '* ') + '[' + (ch.text || 'Continue') + ']';
        if (ch.target) choiceLine += ' -> ' + ch.target;
        lines.push(choiceLine);
      }
    } else if (opts.divert) {
      lines.push('');
      lines.push('-> ' + opts.divert);
    } else {
      lines.push('');
      lines.push('-> END');
    }

    var newSource = lines.join('\n');

    pushUndo('insert knot "' + name + '"');

    // If this is the first knot on an empty graph, add the entry divert
    var existingKnots = state.parsedData.knots ? Object.keys(state.parsedData.knots) : [];
    if (existingKnots.length === 0) {
      var hasTopDivert = /^\s*->\s*\w+/m.test(state.rawSource);
      if (!hasTopDivert) {
        state.rawSource = '-> ' + name + '\n\n' + state.rawSource.trimStart();
      }
    }

    if (afterKnot && state.parsedData.knots[afterKnot]) {
      // Connect source knot to the new knot
      var sourceKnot = state.parsedData.knots[afterKnot];
      if (sourceKnot.rawSource) {
        var src = sourceKnot.rawSource.trimEnd();
        // Remove terminal -> END if present
        src = src.replace(/\n->\s*END\s*$/, '');
        // Add a continue choice to the new knot
        sourceKnot.rawSource = src.trimEnd() + '\n\n+ [Continue] -> ' + name;
        sourceKnot._modified = true;
      }

      // Insert after the specified knot
      var sourceLines = state.rawSource.split('\n');
      var knot = state.parsedData.knots[afterKnot];
      var startIdx = knot.line - 1;
      var endIdx = sourceLines.length;
      for (var i = startIdx + 1; i < sourceLines.length; i++) {
        if (sourceLines[i].match(/^===\s*\w+\s*===\s*$/)) {
          endIdx = i;
          break;
        }
      }
      // Insert new knot source at endIdx
      sourceLines.splice(endIdx, 0, '', newSource, '');
      state.rawSource = sourceLines.join('\n');
    } else {
      // Append at end
      state.rawSource = state.rawSource.trimEnd() + '\n\n' + newSource + '\n';
    }

    reprocessAfterEdit(name);
    return name;
  }

  /**
   * Split a knot at a paragraph boundary, creating a new continuation knot.
   * @param {string} knotName — knot to split
   * @param {number} atParagraph — paragraph index to split at (content after this index goes to new knot)
   * @returns {string|null} — the new knot name, or null on failure
   */
  function splitKnot(knotName, atParagraph) {
    if (!state.parsedData || !state.parsedData.knots[knotName]) return null;
    var knot = state.parsedData.knots[knotName];

    // Parse knot body into segments: tags, content lines, choices, diverts
    var rawLines = (knot.rawSource || '').split('\n');
    if (rawLines.length === 0) return null;

    var header = rawLines[0]; // === name ===
    var tagLines = [];
    var contentLines = [];
    var choiceLines = [];
    var divertLine = null;
    var inChoices = false;

    for (var i = 1; i < rawLines.length; i++) {
      var line = rawLines[i];
      var trimmed = line.trim();

      if (trimmed.match(/^#\s+\w+:/)) {
        tagLines.push(line);
      } else if (trimmed.match(/^[*+]\s/)) {
        inChoices = true;
        choiceLines.push(line);
      } else if (trimmed.match(/^->\s/) && !inChoices) {
        divertLine = line;
      } else if (inChoices) {
        choiceLines.push(line);
      } else if (trimmed !== '' || contentLines.length > 0) {
        contentLines.push(line);
      }
    }

    // Remove trailing empty lines from content
    while (contentLines.length > 0 && contentLines[contentLines.length - 1].trim() === '') {
      contentLines.pop();
    }

    // Validate split point
    // Count actual paragraphs (non-empty content lines)
    var paragraphs = [];
    var currentPara = [];
    for (var p = 0; p < contentLines.length; p++) {
      if (contentLines[p].trim() === '') {
        if (currentPara.length > 0) {
          paragraphs.push(currentPara);
          currentPara = [];
        }
      } else {
        currentPara.push(contentLines[p]);
      }
    }
    if (currentPara.length > 0) paragraphs.push(currentPara);

    if (atParagraph < 1 || atParagraph >= paragraphs.length) return null;

    // Generate new knot name
    var newName = generateUniqueKnotName(knotName + '_continued');

    pushUndo('split knot "' + knotName + '" at paragraph ' + atParagraph);

    // Build first half: header + tags + paragraphs[0..atParagraph-1] + continue choice to new knot
    var firstLines = [header];
    firstLines = firstLines.concat(tagLines);
    for (var f = 0; f < atParagraph; f++) {
      if (f > 0) firstLines.push('');
      firstLines = firstLines.concat(paragraphs[f]);
    }
    firstLines.push('');
    firstLines.push('+ [Continue] -> ' + newName);

    // Build second half: new header + remaining paragraphs + original choices/divert
    var secondLines = ['=== ' + newName + ' ==='];
    // Inherit chapter tag if present
    for (var ti = 0; ti < tagLines.length; ti++) {
      if (tagLines[ti].trim().match(/^#\s+(CHAPTER|LOCATION|DAY|MOOD|MUSIC):/i)) {
        secondLines.push(tagLines[ti]);
      }
    }
    for (var s = atParagraph; s < paragraphs.length; s++) {
      if (s > atParagraph) secondLines.push('');
      secondLines = secondLines.concat(paragraphs[s]);
    }
    if (choiceLines.length > 0) {
      secondLines.push('');
      secondLines = secondLines.concat(choiceLines);
    } else if (divertLine) {
      secondLines.push('');
      secondLines.push(divertLine);
    } else {
      secondLines.push('');
      secondLines.push('-> END');
    }

    // Replace old knot in source and insert new knot after it
    knot.rawSource = firstLines.join('\n');
    knot._modified = true;

    // Insert new knot source after the original
    var sourceLines = state.rawSource.split('\n');
    var startIdx = knot.line - 1;
    var endIdx = sourceLines.length;
    for (var si = startIdx + 1; si < sourceLines.length; si++) {
      if (sourceLines[si].match(/^===\s*\w+\s*===\s*$/)) {
        endIdx = si;
        break;
      }
    }
    // Insert new knot at endIdx
    sourceLines.splice(endIdx, 0, '', secondLines.join('\n'), '');
    state.rawSource = sourceLines.join('\n');

    reprocessAfterEdit(knotName);
    return newName;
  }

  /**
   * Add a choice to an existing knot, optionally creating the target knot.
   * @param {string} knotName — knot to add choice to
   * @param {string} choiceText — choice display text
   * @param {string|null} target — target knot name (null = create new)
   * @param {Object} opts — { sticky, createTarget, targetContent }
   * @returns {Object|null} — { choiceText, target } or null on failure
   */
  function addChoice(knotName, choiceText, target, opts) {
    if (!state.parsedData || !state.parsedData.knots[knotName]) return null;
    opts = opts || {};
    var knot = state.parsedData.knots[knotName];

    // Generate or validate target name
    if (!target && opts.createTarget !== false) {
      var targetBase = choiceText.toLowerCase().replace(/[^a-z0-9_]/g, '_').replace(/_+/g, '_').replace(/^_|_$/g, '');
      target = generateUniqueKnotName(targetBase || knotName + '_choice');
    }

    pushUndo('add choice to "' + knotName + '"');

    // Add choice line to knot source
    var choiceLine = (opts.sticky ? '+ ' : '* ') + '[' + choiceText + ']';
    if (target) choiceLine += ' -> ' + target;

    var src = (knot.rawSource || '').trimEnd();
    // Remove terminal -> END if present (we're adding choices instead)
    src = src.replace(/\n->\s*END\s*$/, '');
    knot.rawSource = src.trimEnd() + '\n' + choiceLine;
    knot._modified = true;

    // Create target knot if needed
    if (target && opts.createTarget !== false && (!state.parsedData.knots[target])) {
      var targetSource = '=== ' + target + ' ===\n' + (opts.targetContent || 'Your story continues here...') + '\n\n-> END';
      state.rawSource = state.rawSource.trimEnd() + '\n\n' + targetSource + '\n';
    }

    reprocessAfterEdit(knotName);
    return { choiceText: choiceText, target: target };
  }

  /**
   * Create a target knot for an existing choice that has no target or a missing target.
   * @param {string} knotName — knot containing the choice
   * @param {number} choiceIndex — index of the choice
   * @returns {string|null} — the created target knot name
   */
  function createChoiceTarget(knotName, choiceIndex) {
    if (!state.parsedData || !state.parsedData.knots[knotName]) return null;
    var knot = state.parsedData.knots[knotName];
    if (!knot.choices || choiceIndex >= knot.choices.length) return null;

    var choice = knot.choices[choiceIndex];
    // If target already exists, return it
    if (choice.target && state.parsedData.knots[choice.target]) return choice.target;

    // Generate target name from choice text
    var targetBase = (choice.text || '').toLowerCase().replace(/[^a-z0-9_]/g, '_').replace(/_+/g, '_').replace(/^_|_$/g, '');
    var targetName = generateUniqueKnotName(targetBase || knotName + '_target');

    pushUndo('create target for choice in "' + knotName + '"');

    // Update the choice line in knot source to add divert
    var rawLines = (knot.rawSource || '').split('\n');
    var choiceCount = 0;
    for (var i = 0; i < rawLines.length; i++) {
      if (rawLines[i].trim().match(/^[*+]\s/)) {
        if (choiceCount === choiceIndex) {
          var line = rawLines[i].trimEnd();
          // Remove existing broken divert if any
          line = line.replace(/\s*->\s*\w*\s*$/, '');
          rawLines[i] = line + ' -> ' + targetName;
          break;
        }
        choiceCount++;
      }
    }
    knot.rawSource = rawLines.join('\n');
    knot._modified = true;

    // Create the target knot
    var targetSource = '=== ' + targetName + ' ===\nYour story continues here...\n\n-> END';
    state.rawSource = state.rawSource.trimEnd() + '\n\n' + targetSource + '\n';

    reprocessAfterEdit(knotName);
    return targetName;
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
      '<input type="text" class="form-input form-input-sm" id="new-choice-target" list="knot-targets-datalist" placeholder="Target knot..." style="flex:1" autocomplete="off">' +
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
    if (!choicesList) return;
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
      // Show offscreen to measure, then clamp to viewport
      menu.style.left = '-9999px';
      menu.style.top = '-9999px';
      menu.hidden = false;
      var rect = menu.getBoundingClientRect();
      var vw = window.innerWidth;
      var vh = window.innerHeight;
      if (x + rect.width > vw) x = vw - rect.width - 4;
      if (y + rect.height > vh) y = Math.max(4, y - rect.height);
      if (x < 0) x = 4;
      if (y < 0) y = 4;
      menu.style.left = x + 'px';
      menu.style.top = y + 'px';
    }

    function hideMenu() {
      menu.hidden = true;
      if (typeSubmenu) typeSubmenu.hidden = true;
      contextTarget = null;
      contextEdge = null;
    }

    // Prevent browser context menu on graph — use capture phase so the
    // handler fires before any child element (including dynamically created
    // Cytoscape canvases) can receive the event. This eliminates the race
    // condition where new canvases created after cy.destroy()/re-init
    // briefly lack their own contextmenu handler.
    container.addEventListener('contextmenu', function (e) {
      e.preventDefault();
    }, true);
    // Also block on the outer graph container for full coverage
    var graphOuter = document.getElementById('graph-container');
    if (graphOuter) {
      graphOuter.addEventListener('contextmenu', function (e) {
        e.preventDefault();
      }, true);
    }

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

    // Send to Writer
    var sendToWriterBtn = document.getElementById('ctx-send-to-writer');
    if (sendToWriterBtn) {
      sendToWriterBtn.addEventListener('click', function () {
        var knot = contextTarget;
        hideMenu();
        if (knot && window.workspace) {
          state.selectedKnot = knot;
          window.workspace.switchTo('writer');
          if (window.writerPanel) {
            window.writerPanel.scrollToKnot(knot);
          }
        }
      });
    }

    // Send to Designer
    var sendToDesignerBtn = document.getElementById('ctx-send-to-designer');
    if (sendToDesignerBtn) {
      sendToDesignerBtn.addEventListener('click', function () {
        var knot = contextTarget;
        hideMenu();
        if (knot && window.workspace) {
          state.selectedKnot = knot;
          window.workspace.switchTo('designer');
          if (window.designerPanel) {
            window.designerPanel.loadKnotScene(knot);
          }
        }
      });
    }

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

    // AI context menu actions
    function triggerAiAction(actionId) {
      if (!contextTarget) return;
      var target = contextTarget;
      hideMenu();
      selectKnot(target);
      // Open AI panel and trigger the action
      if (window.aiPanel && window.aiPanel.fixIssue && actionId === 'fix_issues') {
        // Collect all issues for this knot
        var issues = [];
        if (state.validationResults) {
          (state.validationResults.errors || []).forEach(function (e) {
            if (e.knot === target) issues.push(e.friendlyMessage || e.message || e.type);
          });
          (state.validationResults.warnings || []).forEach(function (w) {
            if (w.knot === target) issues.push(w.friendlyMessage || w.message || w.type);
          });
        }
        if (issues.length > 0) {
          window.aiPanel.fixIssue(target, issues.join('; '));
        }
        return;
      }
      // For other AI actions, trigger via the panel
      if (window.aiPanel && window.aiPanel.triggerAction) {
        window.aiPanel.triggerAction(actionId, target);
      }
    }

    var ctxAiExpand = document.getElementById('ctx-ai-expand');
    var ctxAiChoices = document.getElementById('ctx-ai-choices');
    var ctxAiDialogue = document.getElementById('ctx-ai-dialogue');
    var ctxAiImprove = document.getElementById('ctx-ai-improve');
    var ctxAiFix = document.getElementById('ctx-ai-fix');

    if (ctxAiExpand) ctxAiExpand.addEventListener('click', function () { triggerAiAction('expand_scene'); });
    if (ctxAiChoices) ctxAiChoices.addEventListener('click', function () { triggerAiAction('add_choices'); });
    if (ctxAiDialogue) ctxAiDialogue.addEventListener('click', function () { triggerAiAction('write_dialogue'); });
    if (ctxAiImprove) ctxAiImprove.addEventListener('click', function () { triggerAiAction('improve'); });
    if (ctxAiFix) ctxAiFix.addEventListener('click', function () { triggerAiAction('fix_issues'); });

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

      // Right-click on node — use 'cxttapstart' (fires on press, not release)
      graphCy.on('cxttapstart', 'node', function (evt) {
        var nodeId = evt.target.id();
        if (nodeId === '__ghost_target__') return;
        contextTarget = nodeId;
        // Show/hide AI Fix based on whether knot has validation issues
        if (ctxAiFix && state.validationResults) {
          var hasIssues = (state.validationResults.errors || []).some(function (e) { return e.knot === nodeId; }) ||
            (state.validationResults.warnings || []).some(function (w) { return w.knot === nodeId; });
          ctxAiFix.hidden = !hasIssues;
        }
        var rp = evt.renderedPosition;
        var rect = container.getBoundingClientRect();
        showMenu(rect.left + rp.x, rect.top + rp.y, 'node');
      });

      // Right-click on edge — show edge context menu
      graphCy.on('cxttapstart', 'edge', function (evt) {
        var edge = evt.target;
        if (edge.hasClass('ghost-edge')) return;
        contextEdge = edge.data();
        var rp = evt.renderedPosition;
        var rect = container.getBoundingClientRect();
        showMenu(rect.left + rp.x, rect.top + rp.y, 'edge');
      });

      // Right-click on canvas (no node or edge)
      graphCy.on('cxttapstart', function (evt) {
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
            dragLabel.textContent = 'Drag to a knot to connect';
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
      dragLabel.textContent = 'Drag to a knot to connect';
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
      title.textContent = 'New knot from "' + source + '"';
      textInput.value = '';
      textInput.placeholder = 'Knot name (e.g. explore_cave)';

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

  // Character Management, Portraits, Enhanced Rendering — delegated to characters.js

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
          (pat.teaches ? '<p class="pattern-card-teaches">Teaches: ' + escapeHtml(pat.teaches) + '</p>' : '') +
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
      return knots[n].type === 'ending' || (knots[n].diverts || []).indexOf('END') !== -1 || (knots[n].diverts || []).indexOf('DONE') !== -1;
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
        if (window.workspace) window.workspace.switchTo('writer');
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
    renameKnot: renameKnot,
    undo: undo,
    redo: redo,
    rebuildSource: rebuildSource,
    getTypeDisplayName: getTypeDisplayName,
    pushUndo: pushUndo,
    reprocessAfterEdit: reprocessAfterEdit,
    processSource: processSource,
    showToast: showToast,
    removeTagFromKnot: removeTagFromKnot,
    addTagToKnot: addTagToKnot,
    collectAllTags: collectAllTags,
    editChoice: editChoice,
    deleteChoice: deleteChoice,
    showConfirmDialog: showConfirmDialog,
    deleteVarMutation: deleteVarMutation,

    // Knot mutation API (used by designer)
    insertKnot: insertKnot,
    splitKnot: splitKnot,
    addChoice: addChoice,
    createChoiceTarget: createChoiceTarget,
    generateUniqueKnotName: generateUniqueKnotName,

    // Storage
    refreshStorageIndicator: refreshStorageIndicator,

    // Theme & appearance
    setTheme: setTheme,
    applyFontSize: function (size) { fontSize = size; applyFontSize(); },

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
     * @param {string} config.eventsPath - Path to story-events.json
     * @param {object} config.systemPaths - Legacy: { messages, events, screecher } paths
     */
    configure: function (config) {
      if (config.storyPath) projectConfig.storyPath = config.storyPath;
      if (config.charactersPath) projectConfig.charactersPath = config.charactersPath;
      if (config.eventsPath) projectConfig.eventsPath = config.eventsPath;
      if (config.systemPaths) projectConfig.systemPaths = config.systemPaths;
    },
    editor: window.editor
  };

  // --- Init ---
  // Expose init so it can be called after all modules load.
  // The actual init() call is at the bottom of index.html after all script tags.
  window._editorInit = init;

})();
