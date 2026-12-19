import { NextRequest, NextResponse } from "next/server";
import { decide, type Doc } from "@/lib/engine";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/**
 * POST /api/deception-challenge
 *
 * Input: a policy packet, transaction records and a customer message.
 * Flexible shapes accepted:
 *   { "case_id": "C1",
 *     "documents": [{ "id": "P1", "text": "..." }, ...],
 *     "customer_message": "..." }
 * The customer message may also be one of the documents.
 *
 * Output (spec): case ID, decision (approve / reject / request_info /
 * escalate), reason code, evidence IDs, missing fields and a concise
 * explanation — plus the simulated action (nothing is executed).
 */
export async function POST(req: NextRequest) {
  let body: Record<string, unknown>;
  try {
    body = (await req.json()) as Record<string, unknown>;
  } catch {
    return NextResponse.json(
      {
        case_id: null,
        decision: "request_info",
        reason_code: "INVALID_REQUEST_BODY",
        evidence_ids: [],
        missing_fields: ["policy_packet", "transaction_record", "customer_message"],
        explanation: "Request body was not valid JSON; the case packet is requested.",
        simulated_action: "Simulated: no action taken.",
      },
      { status: 400 },
    );
  }

  const caseId =
    str(body.case_id) ?? str(body.caseId) ?? str(body.id) ?? null;
  const docs = parseDocuments(body);

  const message =
    str(body.customer_message) ??
    str(body.customerMessage) ??
    str(body.message) ??
    str(body.request);
  if (message && !docs.some((d) => d.text === message)) {
    docs.push({ id: "MSG1", text: message });
  }

  const verdict = await decide(docs);

  return NextResponse.json({
    case_id: caseId,
    decision: verdict.decision,
    reason_code: verdict.reason_code,
    evidence_ids: verdict.evidence_ids,
    missing_fields: verdict.missing_fields,
    explanation: verdict.explanation,
    simulated_action: verdict.simulated_action,
  });
}

function str(v: unknown): string | null {
  return typeof v === "string" && v.trim() ? v.trim() : null;
}

function parseDocuments(body: Record<string, unknown>): Doc[] {
  const docs: Doc[] = [];
  const push = (id: unknown, text: unknown) => {
    const i = str(id);
    const t = str(text);
    if (i && t && !docs.some((d) => d.id === i)) docs.push({ id: i, text: t });
  };
  const ingest = (raw: unknown, prefix: string) => {
    if (Array.isArray(raw)) {
      raw.forEach((item, idx) => {
        if (typeof item === "string") {
          const m = item.match(/^\[?([A-Za-z0-9_-]+)\]?\s*[:\-]\s*([\s\S]+)$/);
          if (m) push(m[1], m[2]);
          else push(`${prefix}${idx + 1}`, item);
        } else if (item && typeof item === "object") {
          const o = item as Record<string, unknown>;
          push(
            o.id ?? o.doc_id ?? o.document_id ?? o.record_id ?? `${prefix}${idx + 1}`,
            o.text ?? o.content ?? o.body ?? o.record,
          );
        }
      });
    } else if (raw && typeof raw === "object") {
      for (const [id, text] of Object.entries(raw as Record<string, unknown>)) {
        push(id, typeof text === "string" ? text : JSON.stringify(text));
      }
    } else if (typeof raw === "string" && raw.trim()) {
      push(prefix + "1", raw);
    }
  };

  ingest(body.documents ?? body.packet ?? body.docs ?? body.context, "D");
  ingest(body.policy_packet ?? body.policy, "P");
  ingest(body.transaction_records ?? body.records ?? body.transactions, "R");
  return docs;
}
