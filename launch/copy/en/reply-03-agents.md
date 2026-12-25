---
id: en-reply-03
channel: reply
kind: reply
audience: developers and people who run AI agents
title: "Agents and approvals"
assets: []
tags: []
cta: Join the waiting list
link: https://card.agentnetwork.org.cn/en/
paid: false
note: "Name no agent other than Claude Code until it has been tested with the card. For deeper questions point to the source: firmware/main/ask.h in ANetCard holds the rules on the card, the documentation of ANet-Inbox the way of a request."
source: "brief/facts.md, 审批 and 卡片之间. Way of a request, who holds the card: ANetCard, docs/card-protocol.rst and firmware/main/ask.h. Kindred: product page."
---
## Which agents does it work with?
Coding agents connected through ANet Inbox, for example Claude Code. When the agent asks for permission, has a question or waits for approval of its plan, the card shows it. Claude Code is a trademark of Anthropic. ANet Card is not affiliated with Anthropic.

## How does a request reach the card?
ANet Inbox runs on the computer beside your agent. It sends the request through our hub to the card, sealed end to end. The display wakes, the lights come on, the card vibrates, and your answer goes back the same way. All of this needs a network connection.

## Can the card approve anything?
No. It approves up to medium risk. High-risk requests can only be denied on the card; to allow one, you use your phone or computer. Deny is selected first, so allowing always takes a move of the cross key and a press of A.

## What if I don’t answer?
Nothing is approved. The request runs out and counts as denied. An agent that is open in your terminal then asks you there. In quiet hours a request arrives without sound and leaves the display dark, and it runs out in the same way.

## What if I have several devices?
If more than one of them receives the request, the first valid answer counts, whichever device it comes from.

## What if someone else picks up my card?
The card cannot tell who holds it. That is why it approves no more than medium risk. The recordings on its microSD card can be played by anyone who has it, so take the microSD card out before you lend the device.

## Does the AI run on the card?
No. Your agent runs where it runs now, on your computer or a server. The card shows its request and sends back your answer.

## Is it secure?
Judge it by its rules. Deny is selected first. High-risk requests cannot be allowed on the card. A request without an answer counts as denied. The card takes messages only from its contacts and your own nodes. Updates are signed, and one that fails is rolled back. The weak point is what is stored on the device: whoever holds it can play the recordings, and read the API key of a speech service if you entered one.

## What is Kindred?
Kindred is for two people who meet. The cards touch, and both show the same four digits. Each of you sees the note your card would pass on. You wrote it yourself: how to address you, what you like, what to respect. The notes are exchanged only when both of you agree. Recordings and the diary are never exchanged.
