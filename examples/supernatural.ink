VAR trust_sam = 50
VAR trust_dean = 50
VAR has_salt = false
VAR has_iron = false
VAR found_emf = false
VAR people_saved = 0

-> start

=== start ===
# DAY: 1
The Impala rolls into Blackwater, Kansas — population 2,200, dropping fast. Three people have vanished from the same stretch of highway in two weeks.

Dean cranks down the radio. "Sounds like our kind of gig."

Sam flips through newspaper clippings on his laptop. "All three disappeared between midnight and 3 AM. No bodies, no wreckage. Just... gone."

* [Check into the motel first] -> motel_checkin
* [Head straight to the highway] -> highway_investigation
* [Visit the sheriff's office] -> sheriff_office

=== motel_checkin ===
# DAY: 1
# CHARACTER: Dean
You pull into the Starlight Motor Lodge — the kind of place with flickering neon and questionable stains.

Dean slaps a fake credit card on the counter. "Two queens. Name's Hetfield."

The clerk eyes you both. "You fellas here about the disappearances?"

~ trust_dean = trust_dean + 5

* [Play it cool] "Just passing through."
  The clerk shrugs. "Well, don't drive Route 6 after dark."
  -> highway_investigation
* [Press for info] "What do you know about them?"
  She leans in. "My cousin Billy saw lights out on that road. Blue lights, hovering. Then his radio went dead."
  ~ found_emf = true
  -> highway_investigation

=== sheriff_office ===
# DAY: 1
# CHARACTER: Sam
You flash FBI badges at the front desk. Sam does the talking — he's better at the fed routine.

Sheriff Dawson is a tired woman in her fifties. "FBI? For missing persons on a county road?"

~ trust_sam = trust_sam + 5

* ["We handle unusual cases, Sheriff."]
  She narrows her eyes but pulls the files. "Fine. But I've got nothing. No tire marks, no blood, no signs of struggle. Like they walked into thin air."
  -> case_files
* ["There may be a pattern we can help identify."]
  She relaxes slightly. "I'd take any help at this point. The town's getting spooked."
  -> case_files

=== case_files ===
# DAY: 1
# INVESTIGATION
Sam spreads the files across the table. All three victims went missing on Route 6, mile marker 13.

One detail catches your eye — each victim reported radio interference minutes before vanishing. Their phones, too. Dead signals.

~ found_emf = true

"EMF activity," Sam mutters. "Could be a spirit."

Dean shakes his head. "Or something worse."

* [Research the history of Route 6] -> library_research
* [Head to mile marker 13 tonight] -> highway_investigation

=== library_research ===
# DAY: 2
# INVESTIGATION
The Blackwater Public Library smells like dust and regret. Sam digs through microfiche while Dean flirts with the librarian.

You find it: in 1987, a woman named Elara Marsh drove off Route 6 during a storm. Her car was found, but she wasn't. The case went cold.

"There's more," Sam says. "Every fifteen years, people vanish on that same stretch. '87, '02, and now."

Dean leans over. "So what — anniversary ghost?"

"More like a cycle. Something's feeding."

* [Check Elara Marsh's grave] -> cemetery
* [Go to mile marker 13 with gear] -> mile_marker_night
* [Talk to Elara's family] -> marsh_family

=== marsh_family ===
# DAY: 2
# CHARACTER: Dean
Elara's sister Ruth lives in a weathered farmhouse at the edge of town. She opens the door with a shotgun.

"I don't talk to strangers about Elara."

Dean puts on his best sympathetic face. "Ma'am, we think what happened to your sister is happening again. We want to stop it."

~ trust_dean = trust_dean + 10

Ruth lowers the gun. "She wasn't right before she vanished. Said she could hear singing on the road at night. Said the lights were calling her."

* ["What kind of lights?"]
  "Blue. Like foxfire but... wrong. She drew them." Ruth hands you a sketchbook. The drawings show spiraling lights around a figure in the road.
  -> mile_marker_night
* ["Was she into anything unusual? Occult, maybe?"]
  Ruth stiffens. "She was a good Christian woman. But... she did find something. Out by the old Marsh well. Some kind of stone with markings."
  -> marsh_well

=== marsh_well ===
# DAY: 2
# INVESTIGATION
The old Marsh property is overgrown. You find the well behind a collapsed barn — sealed with concrete, but cracked.

Dean shines a flashlight down. "There's something carved into the stone down there."

Sam photographs the symbols. "These are binding marks. Old ones — pre-colonial. Someone trapped something down here."

"And the concrete's cracking," Dean says. "So it's getting out."

~ has_salt = true
~ has_iron = true

* [Try to reseal the well] -> reseal_well
* [Go to mile marker 13 to confront it] -> mile_marker_night

=== cemetery ===
# DAY: 2
There is no grave. Elara Marsh was never found — no body, no burial.

"Salt and burn's off the table," Dean mutters.

Sam stares at the empty plot the family reserved. "Whatever took her, it kept her."

* [Research binding rituals at the library] -> library_research
* [Head to mile marker 13] -> mile_marker_night

=== highway_investigation ===
# DAY: 1
You drive Route 6 in daylight. Mile marker 13 sits at a curve where the road cuts through dense woods. The trees lean inward like they're listening.

Dean parks the Impala. "Smell that?"

Ozone. Like a lightning strike, but there hasn't been a storm in weeks.

{found_emf: Sam pulls out the EMF meter. It's already squealing. "Off the charts."|Sam frowns. "Something feels wrong here."}

~ has_salt = true

* [Set up surveillance cameras] -> surveillance
* [Come back tonight] -> mile_marker_night
* [Search the woods off the road] -> woods_search

=== surveillance ===
# DAY: 1
You mount trail cameras on the trees near mile marker 13 and salt the perimeter.

"If anything shows up tonight, we'll see it," Sam says.

You head back to the motel to wait.

-> motel_review

=== motel_review ===
# DAY: 2
# CHARACTER: Sam
At 2:47 AM, the camera feed goes to static. When it comes back at 3:01 AM, every camera has been turned to face the same direction — deeper into the woods.

"That's not wind," Dean says.

Sam enhances one frame. In the static, for a single frame, there's a shape: a woman standing in the road, mouth open, surrounded by blue light.

"Elara," Sam whispers.

~ found_emf = true

* [Go to mile marker 13 now] -> mile_marker_night
* [Research what could do this first] -> library_research

=== woods_search ===
# DAY: 1
# INVESTIGATION
You push through the undergrowth. Fifty yards off the road, you find a clearing — perfectly circular, like something burned it clean.

In the center: a stone marker, half-buried. The same symbols Sam would later find at the Marsh well.

~ has_iron = true

Dean kicks at the dirt. "There's iron underneath. Someone built this."

"A trap," Sam says. "Or a door."

* [Dig it up] -> dig_marker
* [Leave it and come back prepared] -> mile_marker_night

=== dig_marker ===
# DAY: 1
You dig. Two feet down, you hit an iron plate engraved with a pentagram — not a devil's trap, something older. A binding seal.

It's cracked down the middle.

"Whatever was held here got out," Dean says.

"Or is getting out. Slowly. That's why it only feeds every fifteen years — it's not strong enough to stay manifested."

* [Try to repair the seal] -> reseal_well
* [Prepare to fight it at mile marker 13] -> mile_marker_night

=== reseal_well ===
# DAY: 3
# DECISION
You gather supplies: iron filings, salt, holy water, and Sam's best attempt at recreating the binding symbols from the photographs.

"This might hold it for another cycle," Sam says. "But it won't kill it."

Dean loads rock salt rounds. "Then we do both. Seal it up, and if it shows its face, we put it down."

* [Seal first, fight if needed] -> final_seal_first
* [Lure it out and destroy it] -> final_fight
* [Find another way — there's always another way] -> final_research

=== mile_marker_night ===
# DAY: 3
# DECISION
Mile marker 13. Midnight. The temperature drops twenty degrees in seconds.

{has_salt: You've laid salt lines across the road.|The road is dark and unprotected.}
{has_iron: Dean grips an iron crowbar.|Dean has his shotgun ready.}

The radio crackles. A woman's voice, singing — low and sad and wrong.

Blue light bleeds through the trees.

She's here. Elara — or what's left of her.

* [Stand your ground] -> final_fight
* [Try to communicate] -> talk_to_spirit
* {has_salt} [Complete the salt circle and trap it] -> final_seal_first

=== talk_to_spirit ===
# DAY: 3
# CHARACTER: Sam
"Elara!" Sam shouts into the light. "Elara Marsh! Can you hear me?"

The singing stops. The blue light contracts into a shape — a woman, flickering, her face twisted between agony and rage.

"She's not a ghost," Sam realizes. "She's a vessel. Something is wearing her."

~ trust_sam = trust_sam + 10

The thing smiles with Elara's mouth. The temperature drops again. Your breath freezes.

* [Attack now while it's talking] -> final_fight
* ["What are you?"] -> entity_reveal

=== entity_reveal ===
# DAY: 3
The thing tilts its head. "I am old. Older than your salt. Older than your iron. I was here before the road, before the town, before your kind carved lines in stone to keep me sleeping."

"A primordial," Sam breathes. "Pre-biblical."

"I hunger. Every cycle I take what I need. Three souls. No more. Is that not merciful?"

~ people_saved = 0

* ["Three people are dead because of you."] -> final_fight
* ["We can't let you keep doing this."] -> final_fight
* ["What if we found you another way?"] -> negotiate_ending

=== final_fight ===
# DAY: 3
{has_iron: Dean swings the iron crowbar. It connects — the entity screams, a sound like tearing metal, and flickers.|Dean fires. Rock salt scatters through the shape, but it barely flinches.}

{has_salt: The salt lines flare white-hot. The entity recoils, trapped in the circle.|The entity surges forward. Sam throws holy water — it sizzles but doesn't stop.}

Sam chants the binding words from the photographs. His nose bleeds. The ground shakes.

{has_salt && has_iron: The entity is weakening. The binding is working.| You're losing ground. This thing is strong.}

~ people_saved = 3

* {has_salt && has_iron} [Finish the binding ritual] -> ending_sealed
* [Pour everything into destroying it] -> ending_destroyed
* [Sam uses himself as bait] -> ending_sacrifice

=== final_seal_first ===
# DAY: 3
You work fast — iron filings in the cracks, salt in a triple circle, binding symbols painted in blood (Dean's idea, Sam's blood).

The entity rises from the well like smoke, screaming.

But the seal holds. The symbols blaze. It's pulled back down, inch by inch, its form unraveling.

~ people_saved = 3

"It'll hold," Sam says, breathing hard. "Maybe another fifty years this time."

"And then someone else deals with it," Dean says.

* [Accept the temporary fix] -> ending_sealed
* ["No. We end this now."] -> ending_destroyed

=== final_research ===
# DAY: 3
# INVESTIGATION
Sam stays up all night. Bobby answers on the third ring.

"A primordial bound by pre-colonial marks? Boy, that's above my pay grade." But Bobby calls back an hour later with a name: the Rite of Severance. It doesn't kill the entity — it cuts it off from the land. No anchor, no feeding ground, no power.

"It'll just... drift away?"

"Into the void between worlds. Ain't pleasant for it. But it's gone."

The rite requires three things: the original binding stone, blood of the innocent (the missing victims'), and someone willing to channel it.

~ people_saved = 3

* [Sam volunteers to channel] -> ending_sacrifice
* [Try the rite at mile marker 13] -> ending_severed

=== ending_sealed ===
# ENDING: SEALED
# DAY: 3

The ground settles. The blue light fades. The singing stops.

Dawn comes slow over Route 6. The binding holds — reinforced with everything you had.

{people_saved > 0: "Three people are still missing," Sam says quietly.|"We didn't save anyone," Sam says.}

"We stopped the next three," Dean replies. He looks at the sealed ground. "And the three after that. For a while."

You drive out of Blackwater as the sun hits the windshield. Dean puts on Zeppelin. Sam sleeps.

The Impala carries you toward the next job. It always does.

~ trust_dean = trust_dean + 10
~ trust_sam = trust_sam + 10

-> END

=== ending_destroyed ===
# ENDING: DESTROYED
# DAY: 3

You pour everything into the attack — salt, iron, holy water, every binding word Sam knows. Dean empties three clips of consecrated rounds.

The entity burns. It screams in a language older than speech. The trees around mile marker 13 catch fire.

And then silence.

The blue light is gone. The ozone smell fades. The EMF meter reads zero for the first time since you arrived.

"Is it dead?" Dean asks.

"I don't think things like that die," Sam says. "But it's gone. Really gone."

~ people_saved = 3
~ trust_dean = trust_dean + 15

The drive out of Blackwater feels lighter. Dean cranks "Back in Black." Sam doesn't complain.

Another town saved. Another monster down. The family business continues.

-> END

=== ending_sacrifice ===
# ENDING: SACRIFICE
# DAY: 3

Sam steps into the circle. The entity pours into him — blue light flooding his eyes, his veins.

"SAM!" Dean raises his gun, but there's nothing to shoot.

Sam drops to his knees. His voice comes out layered — his own and something ancient underneath. "Dean... the binding words... NOW."

Dean chants. His hands shake. He doesn't miss a syllable.

The light erupts outward, then collapses. Sam falls forward. The entity is pulled through him, through the binding, into the stone. Sealed. Permanently.

Sam doesn't move for thirty seconds. Then he coughs.

"Sammy?"

"I'm okay." He's not okay. But he will be.

~ people_saved = 3
~ trust_sam = trust_sam + 20
~ trust_dean = trust_dean + 10

Dean pulls him up. "Don't ever do that again."

"No promises."

The Impala waits. She always waits.

-> END

=== ending_severed ===
# ENDING: SEVERED
# DAY: 3

The Rite of Severance is ugly work. The binding stone cracks as you speak the words. The entity manifests fully — Elara's form dissolving into something vast and formless.

It understands what's happening. It's afraid.

"I WAS HERE FIRST," it howls.

"And now you're leaving," Dean says.

The rite tears the entity's connection to the land like pulling a root. It frays, thins, and snaps. The thing spirals upward into nothing — not dead, but severed. Adrift. Powerless.

The highway goes quiet. A real quiet. Peaceful.

~ people_saved = 3
~ trust_sam = trust_sam + 15
~ trust_dean = trust_dean + 15

Sam looks at the cracked stone. "Think anyone will miss it?"

"Nope," Dean says. "Pie?"

"It's 4 AM."

"Pie."

-> END

=== negotiate_ending ===
# ENDING: BARGAIN
# DAY: 3

You offer terms: leave Blackwater. Leave humans. Feed on something else — animals, energy, whatever it can find that isn't people.

The entity considers. "You would bargain with something older than your gods?"

"We've done it before," Dean says. "And we'll hunt you down if you break the deal."

It laughs — a sound like wind through empty buildings. "I accept. Three souls every cycle is... tedious. Your kind tastes of anxiety and processed food."

~ people_saved = 0

It fades. The road goes quiet.

You drive away in silence. Sam stares out the window.

"You think it'll keep its word?" Sam asks.

"No," Dean says. "But we'll be back if it doesn't."

~ trust_dean = trust_dean + 5

The highway stretches ahead. The radio works again. Dean finds a classic rock station.

The job is never really done.

-> END
