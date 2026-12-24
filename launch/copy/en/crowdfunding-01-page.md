---
id: en-crowdfunding-01
channel: crowdfunding
kind: store
audience: people deciding whether to back the campaign
title: "ANet Card: a pocket terminal with real keys"
assets: [key-song-en-16x9, life-night-en-16x9, world-palm-en-16x9]
tags: []
cta: Read the risks before you back it
link: https://anetresearch.github.io/ANetCardPCB/card/en/
paid: false
note: "Draft of the campaign story for the day the campaign opens. This is the only item that names the price: the planned price, never crossed out, without an early-bird comparison; the Price section belongs on the crowdfunding page only and must not be copied into any other item. The owner, with counsel, fills every bracket and confirms every promise under Price, Radio authorization and Risks and challenges before publishing. The radio-authorization section carries the three disclosures 47 CFR 2.803(c)(2)(i)(A) requires for conditional sales."
source: "copy/build.py allows the figure on this channel only (price_allowed in copy/channels.json)."
---
### What it is
ANet Card is a pocket terminal the size of an audio cassette, with a cross key, round A and B keys and a 1.47-inch color screen. It is made for two moments that deserve a deliberate press. When one of your AI agents asks before it acts, the request appears on the card with Deny selected; you choose with the cross key and confirm with A. When someone tells a story worth keeping, a short press and a hold of A records it to a microSD card you can take out.

### Works today
On our previous-generation prototype boards, firmware 0.6.2:
- Requests from coding agents through ANet Inbox. The card approves up to medium risk; high-risk requests can only be denied there; unanswered requests expire as denied.
- Recording as WAV files to a microSD card, with no network, and playing, downloading or deleting them in a phone browser over the card’s own hotspot.
- Contacts added in person with a four-digit code; voice messages of up to sixty seconds, sealed end to end.
- Signed updates that roll back if they fail.

### Designed, not yet built
Board R29 and case E4: ESP32-S3 with 8 MB PSRAM and 16 MB flash; two MEMS microphones, a 35 × 20 mm speaker and a 3.5 mm headphone jack; six RGB lights and a filament cross light in the back; a 62 × 30 mm lithium battery with USB-C charging; 89.2 × 57.6 × 11.0 mm. The board files are public under CC BY-SA 4.0, the case files as STEP and STL.

### The keys
The case is designed around original key parts: the cross key and rubber contacts of the Game Boy Advance, and the A and B caps of the Game Boy Advance SP. [The key parts of production units, named on the day the campaign opens.] Game Boy Advance and Game Boy Advance SP are trademarks of Nintendo, used here only to identify the origin of the button parts. ANet Card is not affiliated with, sponsored or endorsed by Nintendo.

### What speech needs today
Asking questions by voice needs our ANet Local app on a Mac in the same network, or a MiniMax developer key (a service in mainland China) that you set up yourself; transcripts and summaries of recordings need the key. There is no hosted speech service of ours. Once a key is set, recordings are uploaded in the background for transcription, and there is no record-only switch yet. Recordings and the key are stored on the card in the clear. Speech works for Chinese today. English, French and Spanish: [state on the day; in development at the time of writing].

### Price
Planned price: US$39.90 for one card, before taxes and shipping. It is a plan, not a final price. The final price, what each reward includes, taxes, shipping and the countries we can deliver to are stated in the rewards before anyone can back the project. [Reward tiers, confirmed by the owner on the day.]

### Radio authorization
ANet Card is subject to the rules of the Federal Communications Commission, and delivery to you is conditional upon successful completion of the applicable equipment authorization process. FCC rules do not address the applicability of consumer protection, contractual or other provisions under federal or state law. If the authorization process is not completed successfully, [what we owe backers in that case, including the refund policy, as confirmed by counsel]. No card will be delivered before it has the required radio authorizations, in the United States and in every other country we deliver to.

### Risks and challenges
- The first R29 boards have not been made. Calculations and rule checks are not measurements. The first things we will measure are the audio noise floor and the temperature of the power paths.
- The key parts of production units are named above, and no part is called original unless it is.
- Radio authorization may take longer than planned, or require changes to the board; see Radio authorization above.
- Battery life, standby time and weight will be measured on finished units and published before anything ships.
- The speech features depend on services we do not run; their availability and cost may change.

3D renderings. Product in development; appearance and specifications are subject to change.
Contains AI-generated content. Scenes with people are generated; the people do not exist.
This device has not been authorized as required by the rules of the Federal Communications Commission. This device is not, and may not be, offered for sale or lease, or sold or leased, until authorization is obtained.

## Subtitle
Press A to keep a voice, or to answer an AI agent that asks first. A pocket terminal with real keys, in development.
