# Telephony Provider Comparison for Setu4Livelihood IVR

## 1. What this document covers

This document explains the current problem we are facing with our telephony provider, Plivo, and compares it against the other three providers we looked at earlier in this project, Exotel, Twilio, and MyOperator. The goal is to show clearly why Plivo was chosen in the first place, and what our options are now that the free trial has run out.

## 2. The current issue

The Setu4Livelihood IVR uses Plivo to handle phone calls, playing audio, collecting keypad input, and so on. Plivo gave us free trial credits to build and test this project.

To add more balance and keep testing, Plivo requires a credit card to be added to the account first. Without that, we cannot recharge, and without a recharge, we cannot make or receive test calls anymore. This is currently blocking further testing of the IVR.

## 3. Why Plivo was chosen originally

When we started this project, we needed three things:
- A real Indian mobile number (not a toll-free or shared number)
- A simple developer API to receive webhooks and send back call instructions
- Straightforward authentication, just an Auth ID and Auth Token, no complex setup

Plivo gave us exactly this. It provided a Bangalore-based Indian mobile number, a clean REST API, and login using an Auth ID, Auth Token, and secret. No long-term contract, no monthly subscription, pay only for what we use.

## 4. Side by side comparison

| | Plivo | Exotel | Twilio | MyOperator |
|---|---|---|---|---|
| Indian mobile number | Yes, Bangalore-based | Yes | No | Yes |
| Billing model | Pay as you go, no subscription | Prepaid bundles, starts around Rs 9,999 for 5 months | Pay as you go, but priced in USD | Monthly plans, Rs 5,000 to Rs 15,000 per month for 10 users, billed annually |
| Developer API access | Full API access | Full API access, but mainly positioned for business contact centers | Full API access | API access only on the higher plan, lower plan is business-focused, not developer-focused |
| Approx voice call cost | Around Rs 0.38 per minute | Varies, billed through a shared credit system across voice, SMS, WhatsApp | Around Rs 4 to 6 per minute (USD based pricing) | Rs 0.30 to Rs 1.50 per minute, on top of the monthly plan fee |
| Setup complexity | Low, Auth ID and Auth Token only | Medium, more built for business teams than individual developers | Low, similar to Plivo, but international pricing | High, it is built as a full call center product, not a lean telephony API |
| Best suited for | Developers building a custom IVR from scratch | Businesses wanting a ready-made call center with some API access | Developers who need a global/international provider | Businesses wanting a ready-made IVR and call center without writing code |

## 5. Security

Every provider sends call events to our backend through a webhook, an HTTP request Plivo (or any provider) makes to our server whenever something happens on a call. Since this webhook URL is public, anyone could try sending fake requests to it pretending to be Plivo.

To stop this, our backend checks a signature on every incoming webhook request using Plivo's own verification method. If the signature does not match, the request is rejected before any call logic runs. We tested this with a forged request, which was correctly blocked, and a real Plivo call, which went through normally. This same kind of signature check is available on Exotel and Twilio as well, so switching providers later would not mean losing this protection.

## 6. Proof, real test results

We tested this security check directly against our own server, sending two requests.

**Test 1, a fake request pretending to be Plivo (no valid signature):**

```
Response: 403 Forbidden
```

The server rejected it right away, before any call logic even ran.

**Test 2, a properly signed request, exactly how a real Plivo call would look:**

```
Response: 200 OK

<?xml version="1.0" encoding="UTF-8"?>
<Response>
  <Play>https://spinal-uneatable-lemon.ngrok-free.dev/audio-cache/da1b3d5dd2d1ca4395efcdfaf03a6400d7616864.mp3</Play>
  <Hangup/>
</Response>
```

This one went through normally and got a real response back from our IVR logic, proving the security check correctly lets genuine requests pass while blocking fake ones.
