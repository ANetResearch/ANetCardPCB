---
id: en-github-02
channel: github
kind: post
audience: developers following the project
title: "Why is this resistor here?"
assets: []
tags: []
cta: "Question a part"
link: https://github.com/ANetResearch/ANetCardPCB
paid: false
note: "Post under Announcements, on the day of the monthly letter. Complete as it stands, nothing to fill in. If a newer revision has been published by then, check the five parts and the two numbers against its placement plan."
source: "drafts/R30/plan-r30.json: 313 entries, each with a reason (field src, in Chinese); 20 of them read R19 位置不变, their reasons are in the plans of drafts/R15 to drafts/R18 (the four screws and L3 only refer to the mechanical drawing R13). The reasons of R9, U1, U11, SW3 and MOTOR are translated. The editor places the parts from this file: tools/eda/js/apply-plan.js."
---
Point at any part on the board and ask why it stands where it does. Take R9, a small resistor in the clock line of the memory card. It used to sit beside the card socket. Now it sits at the processor, where the signal starts, and about 50 mm of detour is gone.

That reason is written down in the repository, in a file with an entry for every part: drafts/R30/plan-r30.json, 313 entries, each with a position and a note that says why. The editor places the parts from this file. A few more, translated from the Chinese:

- **U1**, the processor: turned so that its flash pins face the flash chip and its antenna pin faces the antenna.
- **U11**, the speaker amplifier: input on the left, output on the right, the way the sound travels to the speaker.
- **SW3**, the wheel: 1.60 mm further down, to leave room for the plug of the speaker.
- **MOTOR**: 0.30 mm lower, so that its pads keep clear of the battery plug.

Twenty entries say only that the part has not moved since revision R19. These are the display, the keys, the power switch, the lamps, two sockets, the antenna and the screws. They were settled first, and the reasons for most of them stand in the plans of R15 to R18.

Pick a part and look it up. If its reason does not convince you, reply with the reference and a better place.
