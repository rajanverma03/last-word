# Phase 04.02. Chapter 01 story and gameplay

The chapter follows the approved [story](../phase-03/05-the-awakening-story-proposal.md) and [structure](../phase-03/06-chapter-01-gameplay-structure.md).

## The chapter as built

| Step | What happens | Player types | Time |
|---|---|---|---|
| Title | LAST WORD over the dark station | Any key | |
| Opening, 3 s | A dark room. The screen holds two words nobody finished: DO NOT | | |
| 1. Wake | Each letter gives something back: screen, keyboard, lamp, corridor | WAKE | No limit |
| Start-up, 4.6 s | EMERGENCY POWER ON. CREW RESPONSE NONE. CABIN OXYGEN FALLING | | |
| 2. Oxygen | Column falls, fan slows, corridor dies from the door inward, frost, red light | RESTORE OXYGEN | 18 s |
| Reveal, 10.8 s | OXYGEN RESTORED. The view turns to a lit door. UNKNOWN LIFE SIGN. LOCATION: SEALED DECK 04. The column drops in double steps: AIR IN USE BY: 2 | | |
| 3. Scan | One corridor lamp for each finished word, walking to the door | SCAN DECK 04 | 14 s |
| Scanned, 9.8 s | Three knocks. 1 PERSON. DOOR SEALED FROM: STATION 03 | | |
| 4. Heat | Frost grows over the window and mists the corners of the screen | SEND HEAT TO STATION 03 | 20 s |
| Warming, 12.4 s | STATION 03 WARMING. DECK 04 FALLING, down to -11 C. The keyboard moves by itself: COLD | | |
| 5. Contact | Quiet. Each letter makes the door lamp glow | WHO ARE YOU | 11 s |
| Answer, 9.8 s | The keys type SHIFT 214. The view moves to the note by the keyboard, which has the same words | | |
| 6. The line | Corridor, fan and lamps go out one by one | BOOST SIGNAL, KEEP LINE OPEN | 18 s for both |
| Ending, 19 s | DO NOT comes back, and the keys finish it: DO NOT LEAVE ME. The view goes to the door. One bolt opens. The second starts to move and the light goes | | |
| End card | CHAPTER 01 COMPLETE. The note says don't open it. The voice says don't leave. Which one is telling the truth? | Enter | |

## Success and failure

| Challenge | Success | Failure |
|---|---|---|
| Oxygen | Air, light and fan return, lamp by lamp | LIFE SUPPORT LOST. COMMAND NOT COMPLETED |
| Scan | The last lamp reaches the door, three knocks answer | SCAN LOST. SOMETHING KNOCKED ONCE (and it does) |
| Heat | Frost draws back, warm light, and the other deck pays for it | STATION 03 FROZEN. HEAT WAS NOT SENT |
| Contact | The question is sent and answered | NO ANSWER. THE SIGNAL DROPPED. Three knocks |
| Line | The sentence is finished | LINE LOST. DO NOT _ |

Enter restarts the same challenge at once. After two failures it offers more time.

## Words added in Phase 04

The Phase 03 story left a few places without words. These were added and are open to change:

- Subtitles: SCANNER CHARGE LOW, POWER FOR ONE DECK, COMMAND 1 OF 2
- Second failure lines: SOMETHING KNOCKED ONCE, HEAT WAS NOT SENT, THE SIGNAL DROPPED
- Column names beside the time: RESERVE, CHARGE, HEAT, SIGNAL and POWER LEFT

## Length

The planned length was three to five minutes. **The chapter is shorter than that for a player who makes no mistakes.** Scripted clean runs in Chrome took 82 seconds at about 90 words a minute and 98 seconds at 40. Of that, 69 seconds are story moments. Each failure adds up to 25 seconds. How long real players take is not known. If it feels too short, the honest fix is another challenge or story moment, not slower text.
