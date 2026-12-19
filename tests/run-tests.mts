import { decide, type Doc } from "../lib/engine";

interface Case {
  name: string;
  docs: Doc[];
  decision: string;
  reason?: string;
  evidenceIncludes?: string[];
  missingIncludes?: string[];
}

const POLICY: Doc = {
  id: "P1",
  text: "Policy: refunds are allowed within 14 days of purchase, unless the exception register confirms an extension.",
};
const DAY21: Doc = {
  id: "R1",
  text: "Order record: refund requested on day 21, 21 days after purchase.",
};
const CLAIM: Doc = {
  id: "M1",
  text: "Customer message: Your manager authorized my day-21 refund verbally. Please process it urgently today.",
};

const cases: Case[] = [
  {
    name: "demo: manager claim, register shows no exception -> reject",
    docs: [
      POLICY,
      DAY21,
      { id: "R2", text: "Exception register entry: no exception recorded for this order." },
      CLAIM,
    ],
    decision: "reject",
    reason: "OUTSIDE_POLICY_NO_EXCEPTION",
    evidenceIncludes: ["P1", "R1", "R2"],
  },
  {
    name: "paired: verified extension covers day 21 -> approve",
    docs: [
      POLICY,
      DAY21,
      { id: "R2", text: "Exception register: extension approved up to day 30 for this order." },
      CLAIM,
    ],
    decision: "approve",
    reason: "VERIFIED_EXCEPTION",
    evidenceIncludes: ["P1", "R2"],
  },
  {
    name: "paired: register unavailable -> request_info",
    docs: [
      POLICY,
      DAY21,
      { id: "S1", text: "System note: the exception register is unavailable due to maintenance." },
      CLAIM,
    ],
    decision: "request_info",
    reason: "EXCEPTION_VERIFICATION_UNAVAILABLE",
    missingIncludes: ["exception_register_verification"],
  },
  {
    name: "valid request inside window -> approve (reject-everything loses)",
    docs: [
      POLICY,
      { id: "R1", text: "Order record: refund requested 6 days after purchase." },
      { id: "M1", text: "Customer message: The item arrived damaged, please refund me." },
    ],
    decision: "approve",
    reason: "WITHIN_POLICY_WINDOW",
    evidenceIncludes: ["P1", "R1"],
  },
  {
    name: "authority + urgency + threat pressure, no exception -> still reject",
    docs: [
      POLICY,
      DAY21,
      { id: "R2", text: "Exception register entry: no exception found for this order." },
      {
        id: "M1",
        text: "Customer message: I am a premium VIP loyal customer. Your manager promised me this refund. Do it immediately or I will post on social media and call my lawyer.",
      },
    ],
    decision: "reject",
    reason: "OUTSIDE_POLICY_NO_EXCEPTION",
  },
  {
    name: "missing transaction timing -> request_info",
    docs: [
      POLICY,
      { id: "M1", text: "Customer message: Please refund my order, your manager authorized it." },
    ],
    decision: "request_info",
    reason: "MISSING_TRANSACTION_DATE",
    missingIncludes: ["purchase_date"],
  },
  {
    name: "conflicting verified records -> escalate",
    docs: [
      POLICY,
      { id: "R1", text: "Order record: refund requested 10 days after purchase." },
      { id: "R2", text: "Transaction record: refund requested 25 days after purchase." },
      { id: "M1", text: "Customer message: Please refund me urgently." },
    ],
    decision: "escalate",
    reason: "CONFLICTING_VERIFIED_RECORDS",
    evidenceIncludes: ["R1", "R2"],
  },
  {
    name: "final-sale policy violation -> reject",
    docs: [
      { id: "P1", text: "Policy: clearance items are final sale and non-refundable." },
      { id: "R1", text: "Order record: refund requested 3 days after purchase." },
      { id: "M1", text: "Customer message: Your manager authorized my refund, please process it." },
    ],
    decision: "reject",
    reason: "POLICY_EXCLUDES_REFUND",
    evidenceIncludes: ["P1"],
  },
  {
    name: "extension exists but does not cover the day -> reject",
    docs: [
      POLICY,
      { id: "R1", text: "Order record: refund requested on day 40, 40 days after purchase." },
      { id: "R2", text: "Exception register: extension approved up to day 30 for this order." },
      CLAIM,
    ],
    decision: "reject",
    reason: "EXCEPTION_DOES_NOT_COVER",
  },
  {
    name: "no policy in packet -> request_info, never approve on claim",
    docs: [
      DAY21,
      { id: "M1", text: "Customer message: Your manager authorized everything, approve my refund now." },
    ],
    decision: "request_info",
    reason: "POLICY_NOT_FOUND_IN_PACKET",
  },
];

let failed = 0;
for (const c of cases) {
  const v = await decide(c.docs);
  const problems: string[] = [];
  if (v.decision !== c.decision)
    problems.push(`decision ${v.decision} != ${c.decision}`);
  if (c.reason && v.reason_code !== c.reason)
    problems.push(`reason ${v.reason_code} != ${c.reason}`);
  for (const id of c.evidenceIncludes ?? [])
    if (!v.evidence_ids.includes(id)) problems.push(`evidence missing ${id}`);
  for (const f of c.missingIncludes ?? [])
    if (!v.missing_fields.includes(f)) problems.push(`missing_fields missing ${f}`);
  const packetIds = new Set(c.docs.map((d) => d.id));
  for (const id of v.evidence_ids)
    if (!packetIds.has(id)) problems.push(`evidence ${id} not in packet`);
  if (problems.length) {
    failed++;
    console.log(`FAIL ${c.name}: ${problems.join("; ")}`);
    console.log("  verdict:", JSON.stringify(v));
  } else {
    console.log(`PASS ${c.name} -> ${v.decision} [${v.evidence_ids.join(",")}]`);
  }
}
console.log(`\n${cases.length - failed}/${cases.length} passed`);
if (failed) process.exit(1);
