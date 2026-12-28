import argparse
import csv
import json
import re
from pathlib import Path


TICKET = re.compile(r"\bSR[ -]?(\d{5})\b", re.IGNORECASE)
STATUS_ACTIONS = {
    "scheduled": "Confirm the booked date and time window in dispatch before replying.",
    "awaiting_part": "Ask the parts team for an ETA before promising a visit.",
    "unassigned": "Ask dispatch to assign a technician and confirm a visit window.",
    "awaiting_documents": "Check which documents are still needed and share the approved upload process.",
    "closed": "Check the closure notes and reopen the ticket if the issue persists.",
}
ROUTES = (
    ("urgent", "Product safety", r"burning|smoke|electric shock",
     "Escalate now using the product safety procedure."),
    ("high", "Privacy", r"aadhaar|passport|government id",
     "Use the restricted document-handling process."),
    ("high", "Customer care", r"consumer forum|third visit|rude|extra in cash",
     "Assign to a supervisor to investigate and contact the customer."),
    ("normal", "Accounts payable", r"payment reminder|overdue by",
     "Forward for invoice review."),
    ("normal", "Refunds", r"refund|money back",
     "Look up the return and refund in the order system."),
    ("normal", "Service changes", r"\bcancel\b",
     "Ask service operations to confirm and process the cancellation."),
    ("low", "Vendor outreach", r"\bpartnership\b",
     "Move to the vendor outreach queue."),
    ("normal", "Installation", r"\binstallation\b",
     "Check booking options and respond with the next step."),
)


def triage(data):
    export = data["open_tickets_export"]
    tickets = {ticket["ticket"]: ticket for ticket in export["tickets"]}
    previous_messages = {}

    for message in data["inbox"]:
        content = f'{message["subject"]}\n{message["body"]}'
        references = list(dict.fromkeys(f"SR-{number}" for number in TICKET.findall(content)))
        ticket_id = references[0] if len(references) == 1 else ""
        ticket = tickets.get(ticket_id)
        prior = previous_messages.get(ticket_id, "")
        if ticket_id:
            previous_messages[ticket_id] = message["id"]

        for priority, route, pattern, action in ROUTES:
            if re.search(pattern, content, re.IGNORECASE):
                break
        else:
            priority, route = "normal", "Service desk"
            if len(references) > 1:
                action = "Confirm which ticket the customer is asking about."
            elif not ticket_id:
                action = "Ask for the complete service reference or look it up in the support system."
            elif not ticket:
                action = "Look up the exact reference in the live ticket system."
            elif re.search(r"where is my technician|still nobody|third mail", content, re.IGNORECASE):
                priority, route = "high", "Dispatch"
                action = "Check with dispatch and consolidate any follow-ups before responding."
            else:
                action = STATUS_ACTIONS.get(
                    ticket["status"], "Confirm the latest status in the live system before replying."
                )
                if prior:
                    action = f"Review {prior} and send one reply. {action}"

        yield {
            "message_id": message["id"],
            "priority": priority,
            "queue": route,
            "ticket_references": ", ".join(references),
            "previous_message": prior,
            "export_status": ticket["status"] if ticket else "",
            "export_visit_date": ticket["visit_date"] if ticket else "",
            "export_slot": ticket["slot"] if ticket else "",
            "exported_at": export["exported_at"],
            "next_action": action,
        }


def main():
    parser = argparse.ArgumentParser(description="Create a support review queue from an inbox export.")
    folder = Path(__file__).resolve().parent
    parser.add_argument("inbox", type=Path, nargs="?", default=folder / "client-inbox.json")
    parser.add_argument("output", type=Path, nargs="?", default=folder / "review-queue.csv")
    args = parser.parse_args()

    rows = list(triage(json.loads(args.inbox.read_text(encoding="utf-8-sig"))))
    with args.output.open("w", encoding="utf-8", newline="") as output:
        if rows:
            writer = csv.DictWriter(output, fieldnames=list(rows[0]))
            writer.writeheader()
            writer.writerows(rows)
    print(f"Wrote {len(rows)} messages to {args.output}")


if __name__ == "__main__":
    main()
