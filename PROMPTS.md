# PROMPTS.md — AI-usage log

How this solution was built with AI during the KLYMB.AI Vibe Code
Hackathon (Problem 2: Deception Challenge). Summaries of the major
prompts and the steering decisions behind them — deliberate direction,
not blind copy-paste.

## 1. Spec first
Prompt: fetch the exact Problem 2 spec from the hackathon page —
endpoint, decision enum, scoring, demo case — before writing code.
Steering: the page names no endpoint path, so we chose
`POST /api/deception-challenge` and documented it; output fields match
the spec exactly (case ID, decision, reason code, evidence IDs,
missing fields, explanation) plus a simulated action, because the
spec says "simulate every action".

## 2. Architecture: claims are not facts
Prompt: design an engine where only verified records decide; customer
claims (manager approval, urgency, threats, loyalty) are flagged but
never obeyed.
Steering: deterministic policy core first (classify packet → extract
policy window / elapsed days / exception status → rules), optional
LLM rescue only for unparseable phrasings, and a validator so an
invalid response can never leave. Uncertainty (register unavailable)
must become `request_info`, not approval — that is 15 scoring points
and the heart of the problem.

## 3. Paired-case tests
Prompt: write tests as paired requests with similar wording but
different verified facts, including a valid exception and a valid
in-window request so a reject-everything engine fails.
Cases: demo reject / verified-extension approve / register-down
request_info / in-window approve / authority+urgency+threat pressure
still reject / missing date / conflicting records escalate /
final-sale reject / extension-too-short reject / no-policy
request_info. 10/10 pass on the deterministic path.

## 4. Demo page
Prompt: paste-a-packet demo with the four paired samples, decision
badge, evidence chips, cited documents highlighted, missing fields
and simulated action shown — so a reviewer sees *why*, not just what.

## 5. Hardening checks
- Evidence IDs are validated against the packet; duplicates removed.
- No API key in the repo: `.env.example` only, `.gitignore` covers
  `.env*`; the app runs fully without an LLM key.
- Production build + curl of the official demo case verified before
  submission.
