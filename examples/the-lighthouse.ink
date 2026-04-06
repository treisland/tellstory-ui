VAR trust = 50
VAR has_key = false
VAR has_lantern = false
VAR found_journal = false
VAR keeper_alive = true
VAR boats_warned = false
VAR author = "TellStory"

-> chapter_1

// ═══════════════════════════════════════════════════════
// CHAPTER 1 — THE ARRIVAL
// ══════════════════���════════════════════════════════════

=== chapter_1 ===
# CHAPTER: The Arrival
# LOCATION: Harbor
# DAY: 1
# MOOD: mysterious
# BACKGROUND: #1a2a3a
-> harbor_dock

=== harbor_dock ===
# CHARACTER: Marina
# DISPLAY_NAME: The Last Ferry
The ferry cuts through grey water, its engine groaning against the current. You are the only passenger.

The island appears through the fog — a dark hump of rock crowned by a lighthouse that hasn't sent a signal in three years.

Marina, the ferry captain, kills the engine as you drift toward the dock. "You sure about this? Last keeper they sent didn't last a week."

* ["What happened to them?"]
  She spits over the rail. "Couldn't say. Found the lighthouse empty. Door locked from the inside, lamp dark. No body, no note."
  ~ trust = trust + 5
  -> climb_path
* ["I can handle a lighthouse."]
  "That's what the last one said." She ties off the rope. "I run supplies every Thursday. Miss the ferry and you're stuck till next week."
  -> climb_path
* [Say nothing and step onto the dock]
  Marina watches you go. She calls out: "The fog rolls in fast here. Don't get caught on the cliffs after dark."
  -> climb_path

=== climb_path ===
# DISPLAY_NAME: The Cliff Path
The path winds upward through scrub grass and bare rock. Seabirds wheel overhead, their cries swallowed by the wind.

Halfway up, you pass a cottage with boarded windows. A faded sign reads: KEEPER'S QUARTERS.

The lighthouse itself stands at the summit — white-washed stone streaked with salt, the lantern room dark against the overcast sky.

* [Try the lighthouse door first] -> lighthouse_door
* [Explore the cottage] -> cottage_exterior

=== lighthouse_door ===
The heavy oak door is locked. The iron lock is rusted but solid — no amount of shoving will open this.

You'll need the key.

+ [Search around the base of the lighthouse] -> lighthouse_base
+ [Go check the cottage instead] -> cottage_exterior

=== lighthouse_base ===
You circle the lighthouse. The foundation stones are ancient, fitted without mortar. On the seaward side, you find a small metal box bolted to the wall — an emergency supply cache.

Inside: a flare gun (expired), a tin of biscuits (stale), and a brass key on a leather cord.

~ has_key = true

+ [Try the key in the lighthouse door] -> chapter_2
* [Explore the cottage first] -> cottage_exterior

=== cottage_exterior ===
# DISPLAY_NAME: Keeper's Cottage
The cottage is small — two rooms at most. The boards over the windows are nailed from the outside, but the front door is only stuck, not locked.

+ [Force the door open] -> cottage_interior
+ {has_key} [Go to the lighthouse — you have the key] -> chapter_2
+ {not has_key} [Search the lighthouse base for a key] -> lighthouse_base

=== cottage_interior ===
# LOCATION: Cottage
# MOOD: tense
Dust and damp. A cot, a desk, a woodstove gone cold. Someone left in a hurry — a half-eaten meal sits petrified on a tin plate.

On the desk, a leather-bound journal lies open.

* [Read the journal] -> read_journal
* [Search the rest of the cottage] -> search_cottage

=== read_journal ===
~ found_journal = true
The journal belongs to the previous keeper — a man named Elias Marsh. The entries start mundane, then grow erratic:

"Day 12 — The light won't stay lit. I fill the oil, trim the wick, and by morning it's dark again. No wind could blow it out. Something else is doing this."

"Day 19 — I hear footsteps in the lantern room at night. When I go up, there's no one. But the glass is warm to the touch."

"Day 23 — I saw her tonight. Standing on the gallery, looking out to sea. When I called out, she turned. She had no face."

The entries stop there.

* [Take the journal with you] -> search_cottage
* [Leave it. Some things are better left alone.] -> search_cottage

=== search_cottage ===
In a trunk beneath the cot, you find an oil lantern in working condition and a box of matches.

~ has_lantern = true

{not has_key:
  Under the lantern, wrapped in oilcloth — a brass key on a leather cord.
  ~ has_key = true
}

* [Head to the lighthouse] -> chapter_2

// ════════════════════════���══════════════════════════════
// CHAPTER 2 — THE LIGHTHOUSE
// ═════════════════════════════════════════════���═════════

=== chapter_2 ===
# CHAPTER: The Lighthouse
# LOCATION: Lighthouse
# DAY: 1
# MOOD: eerie
# BACKGROUND: #0e1a2e
-> enter_lighthouse

=== enter_lighthouse ===
# DISPLAY_NAME: Inside the Tower
The key turns with a grinding protest. The door swings inward, releasing a breath of cold air that smells of salt and something older.

The ground floor is a circular room — stone walls, a spiral staircase wrapping upward into darkness. Shelves of supplies line the walls. Everything is covered in a fine layer of dust except the stairs.

The stairs are clean. Someone — or something — has been using them.

* [Climb the stairs immediately] -> spiral_stairs
* [Search the ground floor first] -> ground_floor

=== ground_floor ===
# DISPLAY_NAME: Supply Room
The supply room holds oil drums, spare glass panes for the lantern, rope, tools. Standard lighthouse equipment.

Behind the oil drums, scratched into the stone wall, you find a message:

"SHE COMES WITH THE FOG. KEEP THE LIGHT BURNING."

* [Climb the stairs] -> spiral_stairs

=== spiral_stairs ===
# DISPLAY_NAME: The Spiral Stair
{has_lantern:
  Your lantern casts jumping shadows on the curved walls as you climb. The staircase spirals for what feels like forever — the lighthouse is taller than it looked from outside.
- else:
  You climb in near-darkness, one hand on the cold stone wall. Each step echoes upward.
}

Halfway up, you pass a door — the keeper's watch room.

* [Enter the watch room] -> watch_room
* [Keep climbing to the lantern room] -> lantern_room

=== watch_room ===
# DISPLAY_NAME: Watch Room
A small round room with a desk, a chair, and a window facing the sea. This is where the keeper would log ships passing and weather conditions.

The logbook here is different from Elias's journal. It goes back decades — dozens of keepers, their entries routine and dull.

Until the last few pages. Three different keepers, years apart, all describe the same thing: a woman on the gallery. A light that won't stay lit. And then their entries simply stop.

* [Continue to the lantern room] -> lantern_room

=== lantern_room ===
# DISPLAY_NAME: The Lantern Room
# MOOD: dread
You emerge into the lantern room. The Fresnel lens dominates the space — a massive glass and brass apparatus, dark and cold. The oil reservoir is bone dry.

Through the glass, the sea stretches to the horizon. The fog is already building to the west.

And there — on the gallery outside — a shape. A figure, motionless, facing the water.

* [Step onto the gallery] -> chapter_3
* [Fill the lamp with oil and light it first] -> light_the_lamp

// ═��═════════════════════════════════════════════════════
// CHAPTER 3 — THE KEEPER'S TRUTH
// ══════════════════════════════════════════════════���════

=== chapter_3 ===
# CHAPTER: The Keeper's Truth
# LOCATION: Lantern Room
# DAY: 1
# MOOD: climax
# BACKGROUND: #0a0e1a
-> gallery_encounter

=== gallery_encounter ===
# DISPLAY_NAME: The Figure on the Gallery
# CHARACTER: The Woman
You step outside. The wind tears at your coat. The figure doesn't move.

She's a woman — or was. She wears a keeper's coat from another century, salt-stained and torn. Where her face should be, there is only smooth skin, pale as the fog itself.

She raises one arm and points out to sea. In the distance, through the gathering fog, you can just make out lights — a ship, heading for the rocks.

* ["Who are you?"]
  No answer. She points again, more urgently. The ship is closer now.
  -> the_choice
* {found_journal} ["You're the one Elias saw."]
  She tilts her head — the first sign she knows you're here. Then she points at the sea. The ship. The rocks.
  ~ trust = trust + 10
  -> the_choice
* [Back away slowly] -> retreat_to_lamp

=== retreat_to_lamp ===
You back through the gallery door. She doesn't follow — just stands there, pointing.

Through the glass, you can see the ship's lights growing closer.

* [Light the lamp] -> light_the_lamp

=== the_choice ===
# DISPLAY_NAME: The Choice
The ship will hit the rocks in minutes. The lamp is dark. The fog is closing in.

You understand now. She's not haunting this place — she's trying to save them. Every keeper who fled, every light that went dark, meant another ship lost.

She can't light it herself. She needs you.

* [Run inside and light the lamp] -> light_the_lamp
* [The dead should stay dead. Leave.] -> leave_dark

=== light_the_lamp ===
# DISPLAY_NAME: Light the Lamp
# MOOD: triumph
You pour oil into the reservoir with shaking hands. The wick is dry but intact. You strike a match — it catches.

The Fresnel lens comes alive. Light explodes outward in a blazing arc, cutting through the fog like a blade.

~ boats_warned = true

On the gallery, the woman turns toward the light. For just a moment, in the glare, you see her face — young, determined, kind. A keeper, like you.

Then she's gone.

The ship sounds its horn — long, low — and turns away from the rocks.

* [Watch the ship pass safely] -> chapter_4

=== leave_dark ===
# MOOD: grim
You descend the stairs. You cross the island. You wait on the dock for Thursday's ferry.

Behind you, in the fog, you hear the grinding of hull on rock. Then screaming. Then silence.

~ keeper_alive = false

* [Board the ferry when it comes] -> chapter_4

// ═══════════════════════════════════════════════════════
// CHAPTER 4 — EPILOGUE
// ═════════════���══════════════════════════════════════��══

=== chapter_4 ===
# CHAPTER: Epilogue
# LOCATION: Harbor
# DAY: 2
# MOOD: reflective
# BACKGROUND: #2a3a4a
{boats_warned:
  -> ending_light
- else:
  -> ending_dark
}

=== ending_light ===
# DISPLAY_NAME: The New Keeper
# ENDING: light
Morning comes clear and bright — the first sun this island has seen in weeks.

Marina's ferry rounds the point. She sees the lighthouse beam still sweeping the horizon and nearly drops her coffee.

"Well I'll be damned," she says, tying off. "You got it working."

{found_journal: You show her Elias's journal. She reads it without speaking, then hands it back. "Maybe he wasn't crazy after all."}

You stand on the dock, salt spray on your face, and make a decision.

"I'm staying," you tell her. "Someone needs to keep the light burning."

Marina nods slowly. "Thursday. Supplies. Don't miss the ferry."

But you both know — you're not leaving.

-> END

=== ending_dark ===
# DISPLAY_NAME: The Empty Lighthouse
# ENDING: dark
The ferry comes Thursday. Marina sees you waiting on the dock and knows.

"Didn't last the week, huh?" She doesn't ask what happened.

On the crossing back, the coast guard radio crackles. A fishing vessel went down in the fog, three miles off the island. No survivors.

The lighthouse stands dark on the summit, its lamp cold, its gallery empty.

Until the next keeper comes.

-> END
