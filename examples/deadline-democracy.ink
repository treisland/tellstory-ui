// Deadline Democracy - "The Algorithm" Story Arc
// A dark comedy narrative game about journalism and US politics
// Adapted for TellStory

VAR author = "TellStory"
VAR credibility = 50
VAR clicks = 0
VAR money = 100
VAR day = 1
VAR maxDays = 5
VAR relationship_editor = 50
VAR relationship_maya = 0
VAR relationship_senator = 0
VAR relationship_kyle = 0
VAR has_server_docs = false
VAR has_whistleblower_testimony = false
VAR has_algorithm_proof = false
VAR has_financial_records = false
VAR published_early = false
VAR sold_out = false
VAR maya_gone = false
VAR has_planted_doc = false
VAR planted_doc_verified = false
VAR planted_doc_published = false
VAR did_fluff_piece = false
VAR wrote_aggressive = false
VAR casey_helping = false
VAR fact_check_score = 0

-> chapter_day1

// ============================================================
// CHAPTER 1 — DAY 1: THE TIP
// ============================================================

=== chapter_day1 ===
# CHAPTER: Day 1 — The Tip
# LOCATION: Daily Screamer Newsroom
# DAY: 1
# MOOD: intriguing
# BACKGROUND: #1a2a3a
-> start

=== start ===
# DISPLAY_NAME: Monday Morning
# CHARACTER: Doug
# DAY: 1

<b>MONDAY MORNING — The Daily Screamer Newsroom</b>

Your editor, <b>Doug Pinchley</b>, is already on his third coffee. The newsroom smells like burnt ambition and broken printers.

"Morning, kid." Doug doesn't look up from his screen. "Clicks are down 40%. Ad revenue is circling the drain. I need something juicy by Friday or we're all writing listicles for BuzzFeed's ghost."

Your inbox has three leads:

* [Investigate the tech tip] A encrypted message from an anonymous source: "Vibe — the social platform — isn't just showing you content. It's choosing your candidates. Meet me at Dupont Circle. Come alone."
    -> day1_tech_tip
* [Chase the fluff piece] Doug's sticky note: "Senator Pam Fletcher is doing a 'day in the life' ride-along. Easy clicks. She's polling well."
    -> day1_fluff
* [Check Screecher first] You open Screecher. Maybe the story will find you.
    -> day1_screecher

=== day1_screecher ===
# DISPLAY_NAME: The Screecher Feed

The Screecher feed is its usual dumpster fire. But between the rage-bait and bot accounts, something catches your eye.

Multiple people are reporting that Vibe — the dominant social platform with 200 million US users — seems to be aggressively pushing content for certain political candidates while burying others.

Could be nothing. Could be everything.

* [Follow up on the Vibe reports] This smells like a real story.
    -> day1_tech_tip
* [Nah, go do the Senator ride-along] Safe clicks are still clicks.
    -> day1_fluff

=== day1_fluff ===
# DISPLAY_NAME: The Fluff Piece
# CHARACTER: Senator Fletcher

You spend the day following Senator Pam Fletcher around Capitol Hill. She shows you her "favorite lunch spot" (a $40 salad place), introduces you to her "dear friend across the aisle" (they visibly hate each other), and poses for a photo-op at a veteran's memorial (her aide has to Google which war it's for).

You write it up. It's fine. It's content.

~ clicks = clicks + 30
~ credibility = credibility - 5
~ did_fluff_piece = true
~ relationship_senator = relationship_senator + 10

Doug is satisfied. "See? That wasn't so hard. Now do it again tomorrow."

But that encrypted message is still sitting in your inbox, blinking.

* [Ignore it. Keep playing it safe.] -> day2_safe
* [Open the encrypted message after hours.] -> day1_tech_tip_late

=== day1_tech_tip_late ===
# DISPLAY_NAME: The Late-Night Message

You open the message at 11 PM from the glow of your apartment. The anonymous source responds immediately: "Tomorrow. Dupont Circle. 2 PM. Bench near the fountain. I'll find you."

This better be worth it.

* [Head to Dupont Circle the next day.] -> day2_morning_late

=== day2_morning_late ===
# DAY: 2

~ day = 2

<b>TUESDAY MORNING — The Daily Screamer Newsroom</b>

You're early. The newsroom is half-empty — just the hum of overhead lights and the distant gurgle of the coffee machine. Someone left a box of stale donuts by the printer. Reggie from sports is arguing with his monitor about a trade deadline.

* [Grab coffee from the break room]
    The break room smells like burnt coffee and ambition. Reggie corners you by the microwave: "Did you see the Knicks last night? Traded their best player for a draft pick and a prayer." He shakes his head. "Some people just can't leave well enough alone."

    You pour your coffee and think about that anonymous message still sitting in your inbox.
    -> day2_morning_late_desk

* [Check your personal email]
    Between the spam and the newsletters, one message from your college roommate: "Saw the Fletcher ride-along piece. Solid work. When are you gonna write something that actually matters though? Asking as a friend."

    Ouch. Fair, but ouch.
    -> day2_morning_late_desk

* [Stare at the anonymous message in your inbox]
    You reread it for the fifth time. "Vibe isn't just showing you content. It's choosing your candidates."

    It could be nothing. It could be a crank. But it could be the story you've been waiting for.
    -> day2_morning_late_desk

=== day2_morning_late_desk ===
# DISPLAY_NAME: Doug Checks In
# CHARACTER: Doug

Doug materializes with his fourth coffee. "Yesterday's Fletcher piece did fine. 30K views. Not bad." He squints at you. "What's on the agenda today?"

You mumble something about following up on a lead and grab your coat before he can ask questions.

"Don't come back empty-handed!" he calls after you.

* [Head to Dupont Circle to meet the anonymous source.] -> day2_maya_meeting

=== day2_late_start ===
# DAY: 2
# DISPLAY_NAME: Tuesday Morning (Late Start)

~ day = 2

<b>TUESDAY MORNING — The Daily Screamer Newsroom</b>

Doug is on his fourth coffee. "Yesterday's Fletcher piece did fine. 30K views. Not bad." He squints at you. "What's on the agenda today?"

You mumble something about following up on a lead and grab your coat before he can ask questions.

"Don't come back empty-handed!" he calls after you.

* [Head to Dupont Circle to meet the anonymous source.] -> day2_maya_meeting

=== day2_maya_meeting ===
# DISPLAY_NAME: Meeting Maya
# CHARACTER: Maya

You head to Dupont Circle at 2 PM. You sit on a bench, pretending to read the news on your phone (you're actually reading the news on your phone — occupational hazard).

A woman in her 30s sits down next to you. She's wearing sunglasses indoors — wait, you're outdoors. She's wearing sunglasses outdoors. Normal.

"I'm Maya," she says, not looking at you. "I was a senior engineer at Vibe until three weeks ago."

* ["What happened three weeks ago?"] -> maya_story
* ["How do I know you're legit?"] -> maya_verify
* ["Are you wearing a wire? I watch a lot of movies."] -> maya_joke

=== day1_tech_tip ===
# DISPLAY_NAME: The Anonymous Source
# CHARACTER: Maya

You head to Dupont Circle at the agreed time. You sit on a bench, pretending to read the news on your phone (you're actually reading the news on your phone — occupational hazard).

A woman in her 30s sits down next to you. She's wearing sunglasses indoors — wait, you're outdoors. She's wearing sunglasses outdoors. Normal.

"I'm Maya," she says, not looking at you. "I was a senior engineer at Vibe until three weeks ago."

* ["What happened three weeks ago?"] -> maya_story
* ["How do I know you're legit?"] -> maya_verify
* ["Are you wearing a wire? I watch a lot of movies."] -> maya_joke

=== maya_joke ===
# DISPLAY_NAME: Ice Breaker
# CHARACTER: Maya

Maya almost smiles. Almost. "No. But if I were, it would be recording me committing career suicide by talking to you. So."

Fair point.

* ["So what's the story?"] -> maya_story
* ["Why come to me? I write for The Daily Screamer."] -> maya_why_screamer

=== maya_why_screamer ===
# DISPLAY_NAME: Why The Screamer?
# CHARACTER: Maya

"Because you're small enough that they won't see it coming. The big outlets — they all have 'partnerships' with Vibe. Ad deals. Data-sharing agreements. You think the Washington Herald is going to bite the hand that feeds it $12 million a year in programmatic ads?"

~ relationship_maya = relationship_maya + 10

She has a point. Being irrelevant has its advantages.

* ["Tell me everything."] -> maya_story

=== maya_verify ===
# DISPLAY_NAME: Verify the Source
# CHARACTER: Maya

"You don't. Not yet." Maya pulls out a USB drive. "This has internal Vibe documents — architecture specs for something called 'Project Compass.' It's their political content recommendation engine. On paper, it's 'neutral.' In practice, it's anything but."

* ["I can't just publish leaked docs. I need to verify."]
    ~ credibility = credibility + 5
    "Good. That's why I came to you instead of just dumping it on Screecher."
    ~ relationship_maya = relationship_maya + 15
    -> maya_verify_continue
* ["This is incredible. When can I publish?"]
    ~ relationship_maya = relationship_maya - 5
    Maya frowns. "Don't rush this. If you get it wrong, they bury it and you with it."
    -> maya_verify_continue

=== maya_verify_continue ===
# DISPLAY_NAME: Project Compass

* ["Walk me through what Project Compass does."] -> maya_story

=== maya_story ===
# DISPLAY_NAME: Project Compass Revealed
# CHARACTER: Maya

Maya lays it out:

"Vibe built something called <b>Project Compass</b>. Officially, it's a 'civic engagement tool' — recommends political content based on user interests. Unofficially, it has a thumb on the scale."

"The algorithm boosts content for candidates who buy Vibe's premium 'Civic Reach' ad packages. We're talking 300% more visibility. And it suppresses content from candidates who don't pay — or who support tech regulation."

"It's not a bug. Marcus Hale signed off on it personally."

~ relationship_maya = relationship_maya + 10

This is huge. If true.

* ["Do you have proof? Documents, emails, code?"] -> maya_evidence
* ["Why did you leave Vibe?"] -> maya_motivation
* ["Who else knows about this?"] -> maya_others

=== maya_motivation ===
# DISPLAY_NAME: Maya's Motivation
# CHARACTER: Maya

Maya is quiet for a moment. "I built part of Compass. I was told it was about 'relevance.' When I saw the weighting — that it was literally scoring candidates by ad spend — I flagged it internally."

"I was put on a Performance Improvement Plan the next day. Three weeks later, escorted out. My stock options? Vaporized. An NDA the size of a novel."

* ["That must have been awful. I'm sorry."]
    ~ relationship_maya = relationship_maya + 5
    Maya looks away. "Yeah." She stares at the fountain. "I am breaking every clause of that NDA right now."
    -> maya_motivation_continue
* ["You're breaking the NDA right now. Why risk it?"]
    Maya pauses. "Because someone has to."
    -> maya_motivation_continue

=== maya_motivation_continue ===

~ relationship_maya = relationship_maya + 10

* ["Do you have proof?"] -> maya_evidence
* ["Who else knows?"] -> maya_others

=== maya_others ===
# DISPLAY_NAME: Who Else Knows?
# CHARACTER: Maya

"Inside Vibe? Plenty of engineers know. But Marcus keeps them in line with stock options and NDAs. Outside? Senator Pam Fletcher's office has been... friendly with Vibe. Very friendly. Her Digital Freedom Act? It's basically written by Vibe's lobbyists. It would make Compass-style algorithms perfectly legal."

"And with midterms six months out, Compass is already deployed in 47 states. If that bill passes before November, there's no oversight at all."

This is getting bigger.

* ["Do you have proof?"] -> maya_evidence

=== maya_evidence ===
# DISPLAY_NAME: The USB Drive
# CHARACTER: Maya

Maya slides the USB drive across the bench.

"Architecture docs for Project Compass. Internal emails between Marcus Hale and the political sales team. And a spreadsheet showing which candidates bought 'Civic Reach' packages and their corresponding visibility boosts."

~ has_server_docs = true
~ has_whistleblower_testimony = true

* ["This is solid, but I need independent verification."]
    ~ credibility = credibility + 5
    Maya nods approvingly. "Smart. Documents can be faked. You need to verify independently."
    -> maya_evidence_continue
* ["This is a bombshell. I could publish today."]
    ~ relationship_maya = relationship_maya - 5
    Maya's face hardens. "Don't you dare. Not yet. Documents can be faked — you need to verify independently."
    -> maya_evidence_continue

=== maya_evidence_continue ===
# DISPLAY_NAME: Next Steps

"The algorithm's effects are visible if you know where to look. Create test accounts in different districts. See what content gets served. And if you can get someone inside Vibe to confirm on background... there's a guy. Kyle Previn. Still works there. He's nervous, but he knows everything."

* {day < 2} [Take the USB drive and head back to the newsroom.] -> day1_end
* {day >= 2} [Take the USB drive and head back to the newsroom.] -> day2_end_late

=== day2_end_late ===
# DISPLAY_NAME: Back at the Newsroom

Back at the newsroom, you plug in the USB drive (on an air-gapped laptop, you're not an animal).

The documents look legit. Technical architecture specs, email threads with that distinctly corporate tone of people trying to sound casual about doing something terrible. "Just want to circle back on the candidate weighting parameters — can we get Senator Fletcher's opponent down to a 0.3 visibility score by Tuesday? Thx!"

Doug appears over your shoulder. "Where have you been all day? And what's that?"

You have a choice.

* ["Big story. Social media company manipulating elections. Worth the detour."] -> tell_doug_truth_late
* ["Nothing yet. Just a lead. I'll keep you posted."] -> tell_doug_nothing_late

=== tell_doug_truth_late ===
# DISPLAY_NAME: Telling Doug (Late)
# CHARACTER: Doug

Doug's eyes go wide. Then narrow. Then wide again. It's like watching a slot machine.

"Vibe? Marcus Hale? Do you have any idea what—" He lowers his voice. "Vibe's parent company, Hale Dynamics, owns 15% of OUR parent company."

~ relationship_editor = relationship_editor + 10

"So... we can't run it?"

"I didn't say that. I said it's complicated. Get me something bulletproof and we'll figure it out. But if this blows up in our faces, I was never here. This coffee doesn't exist." He takes a sip of the coffee that doesn't exist.

You lost a day on the Fletcher fluff piece, but you've got Maya's documents now. Time to verify.

-> day1_evening_late

=== tell_doug_nothing_late ===
# DISPLAY_NAME: Keeping Quiet (Late)

~ relationship_editor = relationship_editor - 10

Doug narrows his eyes. "You vanished for half the day and come back with 'just a lead'? Clock's ticking, kid."

He walks away. You lost a day on the Fletcher fluff piece. Time to make up for it.

-> day1_evening_late

=== day2_late_investigate ===
# DISPLAY_NAME: Choose Your Approach

You have Maya's documents, but you need independent verification. You've got limited time — choose your approach:

* [Set up test accounts on Vibe to detect algorithm bias] -> day2_test_accounts
* [Try to reach Kyle Previn, the nervous insider Maya mentioned] -> day2_kyle
* [Research the money trail — Vibe's political donations and lobbying] -> day2_money_trail

=== day1_end ===
# DAY: 1
# DISPLAY_NAME: The Documents

Back at the newsroom, you plug in the USB drive (on an air-gapped laptop, you're not an animal).

The documents look legit. Technical architecture specs, email threads with that distinctly corporate tone of people trying to sound casual about doing something terrible. "Just want to circle back on the candidate weighting parameters — can we get Senator Fletcher's opponent down to a 0.3 visibility score by Tuesday? Thx!"

Doug appears over your shoulder. "What's that?"

You have a choice.

* ["Big story. Social media company manipulating elections. Need time to verify."] -> tell_doug_truth
* ["Nothing yet. Just a lead. I'll keep you posted."] -> tell_doug_nothing
* ["It's my novel. Please respect my process, Doug."] -> tell_doug_joke

=== tell_doug_joke ===
# DISPLAY_NAME: The Novel Defense
# CHARACTER: Doug

Doug stares at you. "If your novel involves spreadsheets of political ad spending, you need a better hobby."

He saw enough.

* ["Fine. It's a story about Vibe manipulating political content."] -> tell_doug_truth

=== tell_doug_nothing ===
# DISPLAY_NAME: Playing It Close
# CHARACTER: Doug

~ relationship_editor = relationship_editor - 10

Doug narrows his eyes. "Last time someone said 'just a lead,' they spent three weeks on it and we got nothing. Clock's ticking, kid."

He walks away. You'll have to be careful — work on this without Doug pulling the plug.

-> day1_evening

=== tell_doug_truth ===
# DISPLAY_NAME: Coming Clean
# CHARACTER: Doug

Doug's eyes go wide. Then narrow. Then wide again. It's like watching a slot machine.

"Vibe? Marcus Hale? Do you have any idea what—" He lowers his voice. "Vibe's parent company, Hale Dynamics, owns 15% of OUR parent company."

~ relationship_editor = relationship_editor + 10

"So... we can't run it?"

"I didn't say that. I said it's complicated. Get me something bulletproof and we'll figure it out. But if this blows up in our faces, I was never here. This coffee doesn't exist." He takes a sip of the coffee that doesn't exist.

-> day1_evening

=== day1_evening ===
# DISPLAY_NAME: Leaving Late

You leave at 9 PM. The security guard looks up from his phone. "Working late?"

You'll hear that a lot this week.

The city is still buzzing. Somewhere out there, Vibe's algorithm is deciding what millions of people will see tomorrow. And you might be the only person who knows.

* [Head home. Big day tomorrow.] -> chapter_day2

=== day1_evening_late ===
# DISPLAY_NAME: Leaving Late (Detour)

You leave at 9 PM. The security guard looks up. "Working late on that Fletcher piece?"

"Something like that."

Outside, you check your phone. The anonymous message is still there. Tomorrow, you'll find out if it's real.

* [Head home.] -> day2_morning_late

// ============================================================
// CHAPTER 2 — DAY 2: THE INVESTIGATION
// ============================================================

=== chapter_day2 ===
# CHAPTER: Day 2 — The Investigation
# LOCATION: Daily Screamer Newsroom
# DAY: 2
# MOOD: tense
# BACKGROUND: #2a3a2a
-> day2_morning

=== day2_safe ===
# DAY: 2
# DISPLAY_NAME: Playing It Safe

Another day of safe stories. You write a piece about a congressman's dog that went viral (the dog, not the congressman).

~ clicks = clicks + 20
~ day = 2

But that encrypted message haunts you. At lunch, you finally open it.

"Last chance. The story is real. Others are starting to notice. If you don't write it, someone else will — and they might not get it right."

* [You're in. Time to investigate.] -> day2_morning_desk
* [Delete the message. This is above your pay grade.] -> early_ending_coward

=== early_ending_coward ===
# ENDING: safe
# DISPLAY_NAME: The One That Got Away
# BACKGROUND: #2a2a2a

You delete the message. You keep writing safe stories. The Daily Screamer survives another quarter on listicles and ride-alongs.

Six months later, a reporter at the Washington Herald breaks the Vibe story. It wins a Pulitzer. The algorithm gets regulated. Marcus Hale testifies before Congress.

You watch the hearing on your phone during your lunch break at BuzzFeed, where you now write "17 Senators Who Look Like Potatoes" articles.

Your credibility score: Irrelevant.
Your click count: Adequate.
Your soul: Intact, technically. Just dusty.

<b>ENDING: "THE ONE THAT GOT AWAY"</b>
<i>You played it safe. Democracy survived anyway — no thanks to you.</i>

-> END

=== day2_morning ===
# DAY: 2
# DISPLAY_NAME: Tuesday Morning

~ day = 2

<b>TUESDAY MORNING — The Daily Screamer Newsroom</b>

You're early. The newsroom is half-empty — just the hum of overhead lights and the distant gurgle of the coffee machine. Someone left a box of stale donuts by the printer. The sports desk guy, Reggie, is already arguing with his monitor about a trade deadline.

* [Grab coffee from the break room]
    The break room smells like burnt coffee and ambition. Reggie corners you by the microwave: "Did you see the Knicks last night? Traded their best player for a draft pick and a prayer. That's like trading a Pulitzer for clicks." He pauses. "Actually, don't answer that."

    Lena from the copy desk appears. "Reggie, 'prayer' is not hyphenated." "I didn't write anything!" "You will. And you'll hyphenate it."

    You pour your coffee and escape.
    -> day2_morning_desk

* [Check your personal email]
    Between the spam and the newsletters you keep meaning to unsubscribe from, one message catches your eye.

    From your college roommate: "Saw you're still at the Screamer. Proud of you. Seriously. Also you still owe me $40 from 2019. Interest is accruing."

    ~ credibility = credibility + 1

    You smile. You remember why you got into this.
    -> day2_morning_desk

* [Review yesterday's notes at your desk]
    You spread out what you have so far. Maya's documents. Your notes from the park. The shape of something is forming — Project Compass, Vibe's algorithm, Senator Fletcher's connection.

    It's not enough yet. But you can see where the holes are.
    -> day2_morning_desk

=== day2_morning_desk ===
# DAY: 2
# DISPLAY_NAME: Your Desk
# BACKGROUND: #2a3a2a

Your screen blinks to life. Seventeen unread emails, four Screecher notifications, and a passive-aggressive message from IT about "unauthorized USB devices."

You have a few minutes before diving in.

* [Check in with Doug] -> day2_hub_doug
* [Swing by the break room] -> day2_hub_breakroom
* [Get straight to work] -> day2_investigation

=== day2_hub_doug ===
# DISPLAY_NAME: Doug's Office
# CHARACTER: Doug

Doug is pacing. "The board wants a 'digital strategy meeting.' That's code for 'why aren't we BuzzFeed.' I told them we're a newspaper. They said 'what's that?'"

He notices you hovering.

"You got something or you just here to watch me age?"

* ["Working on something. Might be big."]
    Doug raises an eyebrow. "Big like 'front page' or big like 'we get sued'?"
    "Both."
    "...Bring me coffee."
    ~ relationship_editor = relationship_editor + 3
    -> day2_investigation
* ["Just checking in."]
    "Check in with a story, kid." He goes back to pacing.
    -> day2_investigation

=== day2_hub_breakroom ===
# DISPLAY_NAME: Break Room Chatter

Lena is reorganizing the communal fridge with labeled sections. "If one more person puts their leftover sushi next to the cream cheese, I will personally copy-edit their resignation letter."

Reggie walks in. "Anyone want to hear about the Knicks?"

Everyone: "No."

Reggie, undeterred: "So the Knicks—"

* ["You know what, Reggie, tell me about the Knicks."]
    Reggie lights up. He talks for ten minutes about a point guard trade. Somewhere in there, he says something accidentally profound: "Sometimes you gotta trade short-term stats for long-term championships, you know?"
    You think about that on the way back to your desk.
    -> day2_investigation

=== day2_investigation ===
# DAY: 2
# DISPLAY_NAME: Investigation Day

<b>TUESDAY — Investigation Day</b>

{has_server_docs: You have Maya's documents, but you need independent verification. You've got limited time today — choose your approach:}
{not has_server_docs: The anonymous source's tip is all you have. You need to find real evidence. You've got limited time today — choose your approach:}

* [Set up test accounts on Vibe to detect algorithm bias] -> day2_test_accounts
* {has_server_docs} [Try to reach Kyle Previn, the nervous insider Maya mentioned] -> day2_kyle
* [Research the money trail — Vibe's political donations and lobbying] -> day2_money_trail

=== day2_test_accounts ===
# DISPLAY_NAME: Testing the Algorithm

You create a dozen fake Vibe accounts, each in a different congressional district. Same interests, same demographics, different locations.

Within 24 hours, the results are stark:

In districts where the incumbent <b>bought Civic Reach</b>: their content appears 8 out of 10 posts. Their opponent is virtually invisible.

In districts where the incumbent <b>supports tech regulation</b>: opposition content floods the feed. Negative news about the incumbent is amplified.

~ has_algorithm_proof = true
~ credibility = credibility + 10
~ clicks = clicks + 15

This is damning. Verifiable. Reproducible. You post a thread on Screecher teasing "something big about recommendation algorithms" without revealing details. It gets traction.

Doug peeks over. "Got something?"

"Getting there."

* {has_server_docs} [Also try to reach Kyle Previn] -> day2_kyle
* [That's enough for today. Write up your findings.] -> day2_end

=== day2_kyle ===
# DISPLAY_NAME: Reaching Out to Kyle
# CHARACTER: Kyle

You find Kyle Previn through the classic journalist method: LinkedIn stalking + a carefully worded DM.

"Hi Kyle, I'm a reporter investigating content recommendation practices in social media. I'm hearing interesting things about new civic engagement tools. Coffee?"

Three hours of silence. Then:

"I can't talk. NDA."

* [Push harder: "People deserve to know. You can be anonymous."] -> kyle_push
* [Back off: "I understand. If you change your mind, I'm here."] -> kyle_backoff
* [Try leverage: "I already have documents. I just need confirmation."] -> kyle_leverage

=== kyle_push ===
# DISPLAY_NAME: Pushing Kyle
# CHARACTER: Kyle

"I have a family. I have a mortgage in THIS economy. Do you know what Vibe's legal team is like? They make the CIA look chill."

Another hour of silence. Then:

"...What kind of anonymous are we talking?"

~ relationship_maya = relationship_maya + 5
~ relationship_kyle = relationship_kyle + 10

* ["Deep background. I never spoke to you. You don't exist."] -> kyle_agrees
* ["I'll protect you however I can, but I can't make guarantees."] -> kyle_honest

=== kyle_backoff ===
# DISPLAY_NAME: Backing Off Kyle
# CHARACTER: Kyle

~ credibility = credibility + 5
~ relationship_kyle = relationship_kyle + 5

Kyle doesn't respond for the rest of the day. But the next morning, you find a plain brown envelope taped under your apartment door.

Inside: a printout of internal Vibe metrics showing Compass's impact on three key Senate races. No note. No return address.

~ has_algorithm_proof = true

You can't prove it came from Kyle. But someone wants this story told.

-> day2_end

=== kyle_leverage ===
# DISPLAY_NAME: Leveraging Documents
# CHARACTER: Kyle

"You... you have docs? What docs?"

"Architecture specs. Emails. The Civic Reach spreadsheet."

Long pause.

"If you already have that, then they'll know it was Maya. She was the only one who had access to all three. They'll sue her into the ground."

That's a good point. And a concerning one.

* ["I'll protect my sources. All of them."] -> kyle_agrees
* ["Is there anything you can give me that doesn't trace back to Maya?"] -> kyle_careful

=== kyle_careful ===
# DISPLAY_NAME: Protecting Maya
# CHARACTER: Kyle

~ credibility = credibility + 10
~ relationship_kyle = relationship_kyle + 15

"I can get you server-side analytics. Anonymized. It shows the algorithm's real-world impact on content visibility by district. No internal emails, no names. Just numbers that speak for themselves."

"That would be incredible, Kyle."

"I'll dead-drop it. Don't contact me again."

~ has_algorithm_proof = true
~ has_financial_records = true

-> day2_end

=== kyle_honest ===
# DISPLAY_NAME: Honest with Kyle
# CHARACTER: Kyle

~ credibility = credibility + 5
~ relationship_kyle = relationship_kyle + 10

"Honestly? You should probably not talk to me. But if you happen to leave a USB drive in the third-floor bathroom at the Starbucks on K Street... I might happen to find it. And it might happen to come back with some interesting files on it."

You appreciate a man who speaks in plausible deniability.

~ has_algorithm_proof = true

-> day2_end

=== kyle_agrees ===
# DISPLAY_NAME: Kyle Confirms
# CHARACTER: Kyle

"Okay. Deep background. I'll tell you what I know, but if this ever comes back to me, I will deny everything and also probably cry."

Kyle confirms everything Maya told you. Project Compass is real. Marcus Hale approved it personally. And it's already been deployed in 47 states ahead of the midterms.

~ has_whistleblower_testimony = true
~ has_algorithm_proof = true
~ relationship_kyle = relationship_kyle + 25
~ clicks = clicks + 10

"One more thing," Kyle says. "Senator Fletcher? She didn't just benefit from Compass. She helped design the weighting system. There are emails."

This goes deeper than you thought.

-> day2_end

=== day2_money_trail ===
# DISPLAY_NAME: Following the Money

You spend the day in the financial weeds. Campaign finance records. Lobbying disclosures. SEC filings.

The picture emerges:

- Hale Dynamics (Vibe's parent) spent <b>$14 million</b> lobbying for the Digital Freedom Act
- Senator Fletcher received <b>$2.3 million</b> in campaign contributions from Hale Dynamics executives
- Fletcher's "Digital Freedom Act" contains a provision that would explicitly <b>exempt recommendation algorithms from election oversight</b>

~ has_financial_records = true
~ credibility = credibility + 10
~ clicks = clicks + 10

It's not a smoking gun for the algorithm manipulation itself, but it shows the motive and the cover-up. You publish a preliminary piece on the lobbying numbers — that's all public record, no source protection needed.

* {has_server_docs} [Also try to reach Kyle Previn] -> day2_kyle
* [That's enough for today.] -> day2_end

=== day2_end ===
# DAY: 2
# DISPLAY_NAME: Taking Stock

Back at your desk, you take stock of what you have:

{has_server_docs: You have Maya's internal documents. ✓}
{has_whistleblower_testimony: You have whistleblower testimony. ✓}
{has_algorithm_proof: You have independent proof of algorithm bias. ✓}
{has_financial_records: You have the financial money trail. ✓}

Doug materializes. He does that.

"Friday, kid. I need something by Friday. Also, fun fact: our parent company's board just scheduled an 'emergency call' for Thursday. Unrelated, I'm sure."

That's ominous.

-> day2_planted_doc

=== day2_planted_doc ===
# DISPLAY_NAME: The Planted Document

Back at your desk, you find a plain manila envelope in your mail slot. No return address. Inside: printed documents that look like internal Vibe communications about Project Compass.

The documents detail specific targeting parameters — exactly what you've been looking for. Almost too exactly.

* [Fold them into the story — this corroborates everything]
    ~ has_planted_doc = true
    ~ planted_doc_published = true
    ~ clicks = clicks + 50
    You add the documents to your draft. They're too good to ignore.
    -> day2_end_continue

* [Verify the metadata first — something feels off]
    ~ has_planted_doc = true
    -> day2_verify_plant

* [Ignore anonymous tips — this smells like a trap]
    ~ credibility = credibility + 5
    You toss the envelope. In journalism, if something seems too good to be true, it usually is.
    -> day2_end_continue

=== day2_verify_plant ===
# DISPLAY_NAME: Forensic Check

You run the document metadata through a forensics tool. The PDF creation date says March — six months ago. But the embedded font version wasn't released until last month.

Someone fabricated this. Someone who wanted you to publish fake evidence and destroy your credibility.

~ planted_doc_verified = true
~ credibility = credibility + 10
~ has_planted_doc = false

You've caught Vibe trying to feed you disinformation. That's a story in itself.

* [Note the plant attempt as evidence of obstruction] -> day2_end_continue

=== day2_end_continue ===
-> day2_evening

=== day2_evening ===
# DISPLAY_NAME: The Elevator

The elevator is empty. Your reflection in the chrome doors looks tired — a version of yourself you don't fully recognize yet.

Your phone has four unread texts from friends. A dinner invitation from last weekend you never answered. A photo of someone's new cat.

You'll get to those. Soon.

* [Tomorrow.] -> chapter_day3

// ============================================================
// CHAPTER 3 — DAY 3: THE PRESSURE
// ============================================================

=== chapter_day3 ===
# CHAPTER: Day 3 — The Pressure
# LOCATION: Daily Screamer Newsroom
# DAY: 3
# MOOD: threatening
# BACKGROUND: #3a2a2a
-> day3_pressure

=== day3_morning_desk ===
# DAY: 3
# DISPLAY_NAME: Wednesday Desk
# BACKGROUND: #3a2a2a

~ day = 3

You settle in at your desk. The pressure is building but you have a moment before it hits.

* [Stop by Casey's corner] -> day3_hub_casey
* [Catch Priya before she goes to lunch] -> day3_hub_priya
* [No time for socializing] -> day3_pressure_main

=== day3_hub_casey ===
# DISPLAY_NAME: Casey's FOIA Rabbit Hole

Casey has built a wall of printouts around their desk. "Okay so I went down a FOIA rabbit hole and look—"

They pull out a spreadsheet. "Vibe filed 23 lobbying disclosures last quarter. But only 6 show up in the public database. Where are the other 17?"

Casey looks at you with the wide eyes of someone who hasn't been burned yet. "Is this... is this a thing?"

* ["Casey, that's really good work. Keep digging but be careful."]
    Casey beams. You remember being that excited about journalism.
    ~ credibility = credibility + 1
    ~ casey_helping = true
    -> day3_pressure_main
* ["Forward me everything. And Casey? Don't mention this to anyone."]
    Casey's eyes go wider. "Oh. It's <i>that</i> kind of thing."
    ~ casey_helping = true
    -> day3_pressure_main

=== day3_hub_priya ===
# DISPLAY_NAME: Priya's Analytics

Priya pulls you aside near the elevator. "I ran some numbers. Your last three articles got 40% less distribution on Vibe's platform compared to your monthly average. And it started exactly two days ago."

She shows you a graph on her phone. "Either the algorithm changed, or someone told it to change. For you specifically."

* ["Can you export that data? I might need it."]
    She texts you the spreadsheet. "Be careful. I like this job."
    -> day3_pressure_main
* ["That's probably just noise, right?"]
    "I've been doing social analytics for six years. This isn't noise. This is a mute button."
    -> day3_pressure_main

=== day3_pressure ===
# DAY: 3
# DISPLAY_NAME: Wednesday Morning

~ day = 3

{relationship_maya < 10: -> day3_maya_cold}

<b>WEDNESDAY MORNING — The Daily Screamer Newsroom</b>

The lobby security guard — the one who usually waves you through — actually checks your badge today. "New policy," he says, not meeting your eyes.

Upstairs, the newsroom feels different. Quieter. Doug's office door is closed. That's never good.

* [Try to catch Doug before his meeting]
    You knock. Doug opens the door an inch. He looks like he aged five years overnight.

    "Not now, kid. Parent company call in ten minutes." He glances down the hall. "Just... keep your head down today. And maybe don't Google yourself."

    ~ relationship_editor = relationship_editor + 2

    The door clicks shut. Whatever's coming, Doug is absorbing the first wave for you.
    -> day3_morning_desk

* [Stop by Casey the intern's desk]
    Casey is buried in a pile of printouts. "Oh hey! So I was doing FOIA requests for my J-school project and I found something weird — Vibe filed six different LLC names in Delaware last year. All registered to the same P.O. box. Is that normal?"

    You tell Casey to keep digging. Good instincts on that kid.
    -> day3_morning_desk

* [Grab coffee — you'll need it]
    The break room is tense. Priya from social media is staring at her phone with a look you recognize — the look of someone who just realized something bad.

    "Hey," she says quietly. "Did you know we use Vibe's content moderation API? For our own site?" She shows you her screen. "Your draft from yesterday... it got auto-flagged as 'potentially misleading content.'"

    By Vibe's own system. The irony is thick enough to cut.
    -> day3_morning_desk


=== day3_pressure_main ===
# DAY: 3
# DISPLAY_NAME: Three Things Before Lunch

Three things happen before lunch:

<b>1.</b> A man in an expensive suit shows up at the newsroom. He introduces himself as "a friend of the company" and asks to speak with whoever is working on "the technology sector." Doug tells him to pound sand. The man leaves a business card for a law firm that represents Hale Dynamics.

<b>2.</b> Maya texts you: "Someone's been asking about me at my old apartment. Be careful."

<b>3.</b> Your editor gets called into a meeting with the parent company. He comes back pale.

{casey_helping: <b>4.</b> Casey slides a Post-it note under your keyboard: "17 missing disclosures. Still digging. — C"}

"They know," Doug says. "I don't know how, but they know. They're 'concerned about liability.'"

{relationship_maya > 25: Maya sends a follow-up: "I found something else. Training slides from an all-hands where Marcus Hale literally says 'we pick winners.' Sending them now." This is the smoking gun.}
{relationship_maya > 25:
    ~ credibility = credibility + 10
}

{relationship_editor > 55: Doug pulls you aside. "I've been thinking. What if we bring in ProPublica preemptively? I still have contacts there. Harder to kill a story that's already out of the building."}

* ["We publish now. Today. Before they can kill it."] -> publish_early
* ["We hold. Get more evidence. Make it airtight."] -> hold_story
* ["What if we go to another outlet? Partner with someone bigger?"] -> partner_outlet

=== day3_maya_cold ===
# DAY: 3
# DISPLAY_NAME: Maya Goes Dark

~ day = 3
~ maya_gone = true
~ credibility = credibility - 5

<b>WEDNESDAY — The Pressure Mounts</b>

Maya has gone silent. No texts, no calls. The last message you sent sits unread.

You didn't build enough trust. She's pulled back — and without her warning, the lawyer from Hale Dynamics catches you completely off guard in the lobby.

"A friend of the company," he says, handing you a card. "We should talk about your little project."

Doug comes back from a meeting with the parent company looking pale. "They know. And nobody warned us."

* ["We publish now. Today. Before they can kill it."] -> publish_early
* ["We hold. Get more evidence. Make it airtight."] -> hold_story
* ["What if we go to another outlet? Partner with someone bigger?"] -> partner_outlet

=== publish_early ===
# DISPLAY_NAME: Publish Now
# CHARACTER: Doug

~ published_early = true

"Now?! You want to publish NOW?" Doug's coffee trembles. "We don't have—"

"We have enough. Documents, test results, {has_whistleblower_testimony:testimony,} {has_financial_records:financial records.} If we wait, they'll bury it. They'll bury US."

Doug stares at the ceiling like it has the answers. It doesn't. It has water stains.

"Write it. You have four hours."

* [Write the story — go hard, full exposé style] -> write_aggressive
* [Write it carefully — just the facts, heavily sourced] -> write_careful

=== hold_story ===
# DISPLAY_NAME: Hold the Story
# CHARACTER: Doug

"You sure about that?" Doug asks. "Thursday, the board meets. If they decide to spike this story, it's dead. And so are our careers, probably."

"One more day. I can make this bulletproof."

~ credibility = credibility + 5

* [Spend the day doing final verification] -> day3_verify
* [Try to get a comment from Vibe / Marcus Hale] -> day3_comment_vibe
* [Try to get a comment from Senator Fletcher] -> day3_comment_fletcher

=== partner_outlet ===
# DISPLAY_NAME: Finding a Partner

"If the parent company kills our story, what if we partner with someone independent? The Intercept? ProPublica? Someone who can't be pressured?"

Doug thinks about it. "That's... actually smart. But it means sharing the story. And the credit."

"Better to share a Pulitzer than own a killed story."

~ credibility = credibility + 10
~ relationship_editor = relationship_editor + 10
~ clicks = clicks + 20

Doug makes some calls. By evening, you're on a secure call with a senior reporter at an independent news org. Word is leaking that a major investigation is coming — your Screecher following doubles overnight.

"Send us everything. We'll co-publish. They can't kill it if it's already out there."

-> chapter_day4

=== day3_verify ===
# DISPLAY_NAME: Triple-Checking

You spend the day triple-checking everything. Cross-referencing Maya's documents with public records. Running the Vibe test accounts again. Verifying email headers.

~ credibility = credibility + 15
~ clicks = clicks + 5

Everything checks out. This story is solid.

{has_financial_records: The financial trail is airtight. Fletcher's fingerprints are all over this.}

-> day3_evening

=== day3_comment_vibe ===
# DISPLAY_NAME: Calling Vibe PR

You call Vibe's press office.

"Hi, I'm a reporter with The Daily Screamer. I'm working on a story about Project Compass and its impact on political content visibility. Can I get a comment from Marcus Hale?"

Silence. Then: "Please hold."

You hold for 47 minutes. Finally:

"Vibe's recommendation algorithms are designed to connect users with content they find relevant and engaging. We do not favor any political party or candidate. Project Compass is an internal code name for routine infrastructure updates. We have no further comment."

That's PR-speak for "please go away." But the fact that they didn't deny Project Compass exists is telling.

~ credibility = credibility + 5

* [Also try Senator Fletcher] -> day3_comment_fletcher
* [Head into Day 4 with what you have] -> day3_evening

=== day3_comment_fletcher ===
# DISPLAY_NAME: Calling Fletcher
# CHARACTER: Senator Fletcher

You call Senator Fletcher's office.

"Senator Fletcher's office, how may I direct your call?"

"Hi, I'm a reporter with The Daily Screamer. I'm writing about the Digital Freedom Act and its relationship to Vibe's recommendation algorithms. Can the Senator comment on her office's involvement in designing content weighting parameters?"

Dead silence. Then: "The Senator is in meetings all day. We'll get back to you."

They don't get back to you. But twenty minutes later, you get a call from an unknown number.

"This is Senator Fletcher." Her voice is ice. "I don't know what you think you have, but I'd be very careful about publishing unverified allegations. Very. Careful."

She hangs up.

~ relationship_senator = relationship_senator - 20

* [That sounded like a threat. Good. You're onto something.] -> day3_evening

=== day3_evening ===
# DISPLAY_NAME: The Drive Home

You don't remember the drive home. You definitely shouldn't have been driving.

At your apartment, you open your laptop on the couch. The line between work and home dissolved two days ago. Your roommate — if you still have one — has stopped asking when you'll be around for dinner.

You fall asleep with the laptop still open. The cursor blinks in the dark.

* [Thursday.] -> chapter_day4

// ============================================================
// CHAPTER 4 — DAY 4: THE CRUNCH
// ============================================================

=== chapter_day4 ===
# CHAPTER: Day 4 — The Crunch
# LOCATION: Daily Screamer Newsroom
# DAY: 4
# MOOD: desperate
# BACKGROUND: #2a2a3a
-> day4_morning

=== day4_collab ===
# DAY: 4
# DISPLAY_NAME: Co-Publishing Day

~ day = 4

<b>THURSDAY — Co-Publishing</b>

Your partner outlet has verified your evidence independently. They're ready to co-publish.

The story is strong. Two outlets. Multiple sources. Documentary evidence.

Doug comes in looking like he hasn't slept. "Board meeting was this morning. They tried to kill it. I told them it's already out of our hands — partner outlet has everything."

"What did they say?"

"The CEO used a word I can't repeat in a family newsroom. Then he said 'publish it and pray.'"

* [Publish the co-investigation — full exposé] -> write_aggressive
* [Publish the co-investigation — measured, fact-based] -> write_careful

=== day4_morning ===
# DAY: 4
# DISPLAY_NAME: Thursday Morning

~ day = 4

{relationship_editor < 30: -> day4_doug_kills}

<b>THURSDAY — 7:15 AM</b>

You're the first one in. The office is quiet in that specific way it gets before something bad happens — like the building itself is holding its breath.

Reggie's desk has a half-eaten sandwich from yesterday. Lena left a stack of red-penned proofs. Casey's corner is wallpapered with printouts — more than yesterday. Priya's monitor still shows a Vibe analytics dashboard.

Your desk looks like a crime scene. Papers, sticky notes, three coffee cups from yesterday that you definitely meant to throw away.

* [Clean your desk — organize your thoughts]
    You sort through the chaos. Sticky notes become a timeline. Loose papers become an evidence chain. Three coffee cups become... trash. Finally.

    By the time Doug arrives, you can see the whole picture laid out in front of you. Project Compass. The algorithm. The money. The cover-up.

    ~ credibility = credibility + 2

    You're ready. Or as ready as you'll ever be.
    -> day4_morning_desk

* [Call in a favor]
    You text your old J-school professor — she's a media lawyer now.

    "Hypothetically," you type, "if a reporter had evidence of election manipulation by a platform that owns part of their parent company..."

    She calls back in ninety seconds. "Stop typing hypothetically and call me from a landline. Do you even have a landline? Find one."

    You use Doug's office phone. She talks for twenty minutes about shield laws, SLAPP suits, and corporate retaliation. You take four pages of notes.

    "One more thing," she says. "If they offer you money, don't take it. And if they threaten you — call me before you call your editor."
    -> day4_morning_desk

* [Just sit for a minute]
    You sit at your desk in the empty newsroom. The printer hums. The coffee machine gurgles. A pigeon lands on the window ledge and stares at you with what feels like judgment.

    For one quiet minute, it's just a job. A desk. A chair. A reporter doing reporter things.

    Then your phone buzzes and it isn't anymore.
    -> day4_morning_desk

=== day4_morning_desk ===
# DISPLAY_NAME: Doug Brings Coffee
# CHARACTER: Doug

The elevator dings. Doug steps out with a coffee in each hand — one for him, one for you. He only does that when things are bad.

"We need to talk," he says.

-> day4_crunch_main

=== day4_crunch_main ===
# DAY: 4
# DISPLAY_NAME: Publish or Perish
# CHARACTER: Doug

"Board meeting just ended." Doug sets down the coffee. "They're giving us 24 hours to 'reconsider our editorial direction.' That's corporate for 'kill the story or else.'"

{not maya_gone: Your phone buzzes. It's Maya: "They found me. Vibe's lawyers sent a cease and desist. I'm scared."}
{maya_gone: You check your phone — still nothing from Maya. She's been dark for days. Whatever happened to her, you're on your own now.}

This is it. Publish or perish.

* [Publish tonight. Before they can stop you.] -> chapter_day5
* [Offer to sell the story to Vibe in exchange for reforms] -> sell_out
* [Leak everything anonymously and walk away] -> leak_anonymous

=== day4_doug_kills ===
# DAY: 4
# DISPLAY_NAME: The Axe Falls
# CHARACTER: Doug

~ day = 4

<b>THURSDAY — The Axe Falls</b>

Doug won't look at you. He's staring at his desk, coffee untouched.

"The board killed it," he says flatly. "And I... I couldn't protect you. I tried, kid. But they don't trust me, and frankly, we haven't exactly been on the same page."

He slides a memo across the desk. "Effective immediately, all investigative work on the technology sector is to cease."

"I'm sorry. If you want to get this story out, it won't be through The Daily Screamer."

* [Leak everything anonymously — it's the only way now] -> leak_anonymous
* [Give up. Sell the story to Vibe for whatever you can get.] -> sell_out

=== sell_out ===
# DISPLAY_NAME: Making a Deal

~ sold_out = true

You call the number on the lawyer's business card. "Tell Marcus Hale I want to talk. Not as a journalist. As someone who can make this go away."

Two hours later, you're in a glass conference room at Hale Dynamics headquarters. Marcus Hale sits across from you. He looks like a tech CEO — hoodie, sneakers, dead eyes.

"What do you want?" he asks.

* ["Kill Project Compass. Publicly. I keep quiet."] -> sell_out_reform
* ["Money. Enough to never write another listicle."] -> sell_out_money

=== sell_out_reform ===
# DISPLAY_NAME: Negotiating Reform

Marcus laughs. "Kill Compass? Do you know how much revenue that generates? But... we could 'reform' it. Add a transparency label. 'This content may be algorithmically promoted.' Everyone does it. Nobody reads it."

* ["That's not reform. That's a fig leaf."]
    ~ relationship_maya = relationship_maya + 5
    Marcus smiles thinly. "It's the best you'll get."
    -> sell_out_reform_continue
* ["Interesting. What else is on the table?"]
    Marcus leans forward. "Now you're thinking like a professional."
    -> sell_out_reform_continue

=== sell_out_reform_continue ===
# DISPLAY_NAME: Welcome to Washington

"Welcome to Washington."

~ credibility = credibility - 20
~ money = money + 500

You walk out with a promise of "algorithmic transparency" and a consulting fee that would make your accountant faint.

The story dies. Project Compass gets a disclaimer nobody reads. Senator Fletcher's bill passes.

-> ending_sellout

=== sell_out_money ===
# DISPLAY_NAME: Taking the Money

Marcus slides a number across the table. It has a lot of zeros.

"Non-disclosure agreement. You forget Compass. You forget Maya. You forget all of it."

~ money = money + 10000
~ credibility = 0

You take the money.

-> ending_sellout

=== leak_anonymous ===
# DISPLAY_NAME: The Anonymous Leak

You upload everything — documents, test results, analysis — to an encrypted platform. Anonymous. Untraceable (hopefully).

Within hours, it's everywhere. Screecher is on fire. Cable news is scrambling. Nobody knows where it came from.

But without a byline, without a journalist standing behind it, the story becomes noise. Vibe calls it "fabricated." Senator Fletcher calls it "a foreign disinformation operation." Half the country believes it. Half doesn't.

~ credibility = credibility - 10
~ clicks = 0

-> ending_leak

// ============================================================
// CHAPTER 5 — DAY 5: DEADLINE
// ============================================================

=== chapter_day5 ===
# CHAPTER: Day 5 — Deadline
# LOCATION: Daily Screamer Newsroom
# DAY: 5
# MOOD: climax
# BACKGROUND: #1a1a2a
-> day5_morning

=== day5_morning ===
# DAY: 5
# DISPLAY_NAME: Friday 5:47 AM

~ day = 5

<b>FRIDAY — 5:47 AM</b>

You wake up at your desk. Doug's jacket is draped over your shoulders. A still-warm coffee sits on your monitor with a sticky note: "Big day, kid. — D"

The newsroom is dark except for the exit signs and the glow of your screen. No Reggie. No Lena. No donuts. Just you and the story.

You crack your knuckles. Somewhere in the building, a pipe groans.

* [Write.] -> write_decision

=== write_decision ===
# DISPLAY_NAME: The Decision

It's now or never.

* [Write it aggressive — full exposé, name names] -> write_aggressive
* [Write it careful — verified facts only, measured tone] -> write_careful

// ============================================================
// WRITING THE STORY
// ============================================================

=== write_aggressive ===
# DISPLAY_NAME: The Aggressive Draft
# BACKGROUND: #1a1a2a

~ wrote_aggressive = true

You write like your career depends on it. Because it does.

<b>HEADLINE: "DEMOCRACY FOR SALE: How Vibe's Secret Algorithm Is Choosing Your Candidates"</b>

The piece is fire. You name Marcus Hale. You name Senator Fletcher. You include the emails ("Can we get her opponent down to a 0.3 visibility score by Tuesday? Thx!"). You quote Maya (anonymously) and Kyle (deep background). You include your test account data with screenshots.

{published_early: You acknowledge there are still gaps — some claims are single-sourced — but the core story is verified.}

It's 3,200 words of righteous, carefully-researched fury.

~ clicks = clicks + 200
{has_algorithm_proof:
    ~ credibility = credibility + 20
}
{not has_algorithm_proof:
    ~ credibility = credibility + 5
}

* [Review your evidence before publishing.] -> fact_check

=== write_careful ===
# DISPLAY_NAME: The Careful Draft
# BACKGROUND: #1a1a2a

You write with surgical precision. Every claim sourced. Every allegation hedged appropriately. You let the documents speak for themselves.

<b>HEADLINE: "Internal Documents Reveal Vibe's Algorithm Favored Paying Political Clients"</b>

It's not as exciting. But it's bulletproof. Every fact checked three times. Every source protected. The language is measured, but the implications are devastating.

{has_financial_records: You include a detailed financial analysis connecting Vibe's lobbying to the Digital Freedom Act.}

It's 4,100 words of methodical, undeniable journalism.

~ clicks = clicks + 100
~ credibility = credibility + 30

* [Review your evidence before publishing.] -> fact_check

// ============================================================
// FACT CHECK
// ============================================================

=== fact_check ===
# DISPLAY_NAME: Fact Check

Before you hit publish, you need to make sure every claim in your story can withstand scrutiny. One unverified claim and the whole piece falls apart.

Time to cross-reference.

* [Begin fact-check.] -> fact_check_done

=== fact_check_done ===
# DISPLAY_NAME: Fact Check Results

{fact_check_score >= 4: Your evidence chain is airtight. Every claim sourced, every fact verified. This is bulletproof journalism.}
{fact_check_score >= 4:
    ~ credibility = credibility + 15
}

{fact_check_score >= 2 && fact_check_score < 4: Not perfect, but solid enough. A few claims could be stronger, but the core story holds.}
{fact_check_score >= 2 && fact_check_score < 4:
    ~ credibility = credibility + 5
}

{fact_check_score < 2: There are gaps. Claims without evidence, connections you can't prove. A good editor would send this back. Doug looks at you.}
{fact_check_score < 2:
    ~ credibility = credibility - 10
}

* [Hit publish.] -> story_published

// ============================================================
// THE AFTERMATH
// ============================================================

=== story_published ===
# DAY: 5
# DISPLAY_NAME: The Aftermath

~ day = 5

<b>FRIDAY — The Aftermath</b>

There's a sticky note on your keyboard in Lena's handwriting: "I proofread your draft. Two typos fixed. One Oxford comma added. You're welcome. Go get them."

You hit publish at 6 AM. By 8 AM, it's the #1 story on every platform — including, ironically, Vibe.

By noon:
- Vibe's stock drops 12%
- Senator Fletcher cancels three public appearances
- The FEC announces a "preliminary review"
- Two other Vibe engineers — people you never contacted — come forward independently to confirm your reporting
- Maya texts you a single emoji: 👊

By evening:
{credibility >= 70: - Three cable news networks invite you on. You pick "Both Sides Now" because the irony is too good.}
{credibility < 70: - Cable news covers the story but doesn't credit you. "Sources report..." Your name is a footnote.}
{clicks >= 150: - The Daily Screamer's website crashes from traffic. Doug is crying. Happy crying.}
{clicks < 150: - The story gets attention, but the big outlets rewrite it and get more clicks. Classic.}

{relationship_senator < 0: By 2 PM, Fletcher's office retaliates. They leak your name to opposition research firms. Your personal email is doxxed. Your old college tweets are trending. She's trying to make you the story.}
{relationship_senator < 0:
    ~ credibility = credibility - 10
}
{relationship_senator == 0: Fletcher is blindsided. Her office scrambles, clearly unprepared. They never saw you coming — and that's giving you a head start.}
{relationship_senator == 0:
    ~ credibility = credibility + 5
}

{planted_doc_published: By Wednesday, Vibe's lawyers expose the planted documents you published. Your credibility craters. The retraction overshadows your real findings.}
{planted_doc_published:
    ~ credibility = credibility - 20
}
{planted_doc_verified: You mention the planted evidence attempt in your story — Vibe tried to discredit you with fabricated documents. It makes them look desperate and you look thorough.}
{planted_doc_verified:
    ~ credibility = credibility + 5
}

Doug finds you at your desk, staring at the chaos.

"How do you feel?" he asks.

* ["Like I did my job."] -> ending_check
* ["Terrified. Vibe's lawyers are going to come for us."] -> ending_check
* ["Ask me again when the Pulitzer nominations come out."] -> ending_check

=== ending_check ===
# DISPLAY_NAME: Final Reckoning
// Doug losing faith caps you at survived/chaos
// Fletcher penalty already applied in story_published (-10 cred)
{relationship_editor < 30: -> ending_check_low_doug}
{credibility >= 80: -> ending_pulitzer}
{credibility >= 60 and clicks >= 150: -> ending_good}
{credibility >= 40: -> ending_survived}
{credibility < 40: -> ending_chaos}

=== ending_check_low_doug ===
{credibility >= 40: -> ending_survived}
{credibility < 40: -> ending_chaos}

=== ending_pulitzer ===
# ENDING: pulitzer
# DISPLAY_NAME: The Pulitzer
# BACKGROUND: #3a3a1a

<b>SIX MONTHS LATER</b>

The FEC investigation leads to a record fine for Vibe. Project Compass is dismantled. Senator Fletcher loses her re-election bid. The Digital Freedom Act dies in committee.

Marcus Hale resigns. His farewell post on Vibe gets a 0.3 visibility score. Nobody tells him.

Maya lands a job at a nonprofit building open-source civic tech. Kyle still denies everything but sends you a Christmas card every year.

{relationship_maya > 25: Maya's in the front row when they call your name. She's wearing sunglasses — indoors this time. She nods once. That's the highest compliment she gives.}

And you? You're standing on a stage in New York, holding a small gold medal, trying not to cry on national television.

{relationship_editor > 55: Doug is in the audience, ugly-crying into his coffee. He stands up and claps so hard his watch flies off. "THAT'S MY REPORTER!" he shouts. Security lets it slide.}
{relationship_editor <= 55: Doug is in the audience, ugly-crying into his coffee.}

<b>The Daily Screamer: 1. Algorithm: 0.</b>

<b>ENDING: "THE PULITZER"</b>
<i>You did the work. You told the truth. Democracy held — this time.</i>

Final Score: Credibility {credibility} · Clicks {clicks}

-> END

=== ending_good ===
# ENDING: good
# DISPLAY_NAME: The Good Fight
# BACKGROUND: #2a3a2a

<b>THREE MONTHS LATER</b>

Your story triggers a congressional investigation. Vibe is forced to open its algorithm to outside auditors. Senator Fletcher survives politically but her bill is gutted.

The Daily Screamer gets a surge of subscribers. Doug hires two more reporters. You get a raise — not a big one, but your health insurance now covers dental.

{relationship_maya > 25: Maya calls you on the three-month anniversary. "We did it," she says. It's the first time she's used "we." Her pro-bono lawyers are winning, and she's started consulting for a digital rights org.}
{relationship_maya <= 25: Maya is safe. The NDA lawsuit is ongoing but she has pro-bono lawyers lining up. You hear about it secondhand.}

You didn't save democracy by yourself. But you gave it a fighting chance.

<b>ENDING: "THE GOOD FIGHT"</b>
<i>Not a fairy tale, but real. The story mattered. You mattered.</i>

Final Score: Credibility {credibility} · Clicks {clicks}

-> END

=== ending_survived ===
# ENDING: survived
# DISPLAY_NAME: The Survivor
# BACKGROUND: #2a2a2a

<b>TWO MONTHS LATER</b>

The story makes waves, but not a tsunami. Vibe promises "reforms" (a transparency label nobody reads). Senator Fletcher calls it "old news" and pivots to her next bill.

{relationship_editor < 30: Doug doesn't fight for you when the board demands a "reorganization." Your desk is moved to the basement. He can't even look you in the eye.}
{relationship_senator < 0: Fletcher's opposition research team has made your life a living hell. Every social media post, every old article — they've weaponized all of it. You're spending more time defending yourself than doing journalism.}

The Daily Screamer survives. Barely. You keep your job. Doug keeps his ulcer.

But people read your story. Some of them got angry. Some of them voted differently. Some of them started paying attention to what their feeds were showing them.

It's not nothing. It's just not enough. Not yet.

<b>ENDING: "THE SURVIVOR"</b>
<i>You published the truth. The world shrugged. But the truth is out there now, and that has to count for something.</i>

Final Score: Credibility {credibility} · Clicks {clicks}

-> END

=== ending_chaos ===
# ENDING: chaos
# DISPLAY_NAME: The Chaos Agent
# BACKGROUND: #3a1a1a

<b>ONE MONTH LATER</b>

Your story runs, but the low credibility undermines it. Vibe's lawyers poke holes. Fletcher calls it "fake news." The corrections pile up.

In the end, you got the big picture right but the details wrong. And in journalism, details are everything.

{maya_gone: Maya has disappeared entirely. Her phone is disconnected. Her apartment is empty. Some people on Screecher claim she fled the country. Others say Vibe's lawyers buried her in litigation. You'll never know.}
{relationship_editor < 30: Doug fires you the day after the retraction. No goodbye, no "it was nice working with you." Just an HR email and a box for your desk stuff. He blames you for everything — and honestly, he's not entirely wrong.}

The Daily Screamer issues a partial retraction. Doug is "reassigned." You're offered a position as a "content creator" for a brand that sells supplements to conspiracy theorists.

The algorithm keeps running.

On the bright side, you now have 50,000 Screecher followers who think you're either a hero or a chaos agent. Six of one.

<b>ENDING: "THE CHAOS AGENT"</b>
<i>The truth was there. You just couldn't hold it together long enough for anyone to believe you.</i>

Final Score: Credibility {credibility} · Clicks {clicks}

-> END

=== ending_sellout ===
# ENDING: sellout
# DISPLAY_NAME: The Sellout
# BACKGROUND: #2a2a1a

<b>ONE YEAR LATER</b>

You work in "strategic communications" now. That's PR for people who don't want to say they work in PR.

The pay is incredible. The health insurance covers everything, even therapy — which you need, because every time you see a Vibe notification, you feel something that might be guilt.

Project Compass is still running. Senator Fletcher's bill passed. Maya's lawsuit was quietly settled. Kyle still works at Vibe, presumably still crying in the bathroom.

Sometimes, late at night, you open a blank document and start writing the story you should have published. You never finish it.

<b>ENDING: "THE SELLOUT"</b>
<i>You had the story. You had the power. You chose the money. At least the dental plan is good.</i>

Final Score: Credibility {credibility} · Money ${money}

-> END

=== ending_leak ===
# ENDING: leak
# DISPLAY_NAME: The Ghost
# BACKGROUND: #1a1a1a

<b>THREE MONTHS LATER</b>

The anonymous leak became the biggest story in tech — and the biggest mystery. "Who is the Vibe Whistleblower?" becomes its own news cycle.

Half the country believes the leaked documents are real. The other half thinks they're Russian propaganda. Without a journalist to stand behind the story, it becomes a Rorschach test: people see what they want to see.

Vibe stocks dip, then recover. Fletcher's bill passes with "minor amendments." The FEC opens an investigation that goes nowhere.

You watch it all from your apartment, knowing you had the truth and let it float away unsigned.

Maya calls you once. "Why didn't you put your name on it?"

You don't have a good answer.

<b>ENDING: "THE GHOST"</b>
<i>The truth got out, but without a name behind it, truth is just another opinion.</i>

Final Score: Credibility {credibility} · Anonymity: Maximum

-> END
