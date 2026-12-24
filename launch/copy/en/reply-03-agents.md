---
id: en-reply-03
channel: reply
kind: reply
audience: developers and people who run AI agents
title: "Agents and approvals"
assets: []
tags: []
cta: ""
link: https://anetresearch.github.io/ANetCardPCB/card/en/
paid: false
note: "Everything here works on prototype boards with firmware 0.6.2. Name no agent other than Claude Code until it has been tested."
source: "brief/facts.md, 审批."
---
## Which agents does it work with?
Today, coding agents connected through ANet Inbox, for example Claude Code. When the agent asks for permission, asks a question or waits for its plan to be approved, the card shows it. We will name other agents when they work. Claude Code is a trademark of Anthropic. ANet Card is not affiliated with Anthropic.

## Can the card approve anything?
No. It approves up to medium risk. High-risk requests can only be denied on the card; to allow one, you use your phone or computer, where you can read all of it. Deny is selected first, so allowing always takes a deliberate move of the cross key and a press of A.

## What if I don’t answer?
The request runs out and counts as denied. Nothing goes ahead on silence. During quiet hours requests arrive without sound and without lighting the screen, and they still count as denied if they run out.

## What if I have several devices?
Each of them receives the request. The first valid answer counts, from whichever device it comes.

## Does the AI run on the card?
No. Your agent runs where it runs now, on your computer or a server. The card shows its request and sends back your answer.

## Is it secure?
We don’t use that word as a promise. Here is what it does: Deny is selected first; high-risk requests cannot be allowed on the card; unanswered requests expire as denied; the card accepts messages only from its contacts and your own nodes; updates are signed (ECDSA P-256) and roll back if they fail. The microSD card is not protected: whoever holds it can play the recordings.
