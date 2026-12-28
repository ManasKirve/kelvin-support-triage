# Kelvin support inbox triage

[Live dashboard](https://kelvin-support-review.vercel.app) runs the same Python triage on the sample inbox. Search by message, ticket, or team, filter by priority, and mark items reviewed. Review marks are saved in your browser.

Use **Try an email** to classify an invented message against the sample ticket export. Example messages do not enter the review queue.

Run with Python 3. The tool uses the standard library.

```sh
python triage.py
```

Open [review-queue.csv](review-queue.csv) in a spreadsheet. It has one row per inbox message, with a suggested queue, priority and next action. The ticket columns show what the export recorded at the listed time. The previous-message column links follow-ups on the same ticket so staff can handle them together.

The tool matches exact service reference numbers, accepting forms such as `sr 40133`. It applies keyword rules locally and leaves sending and ticket updates to the team. The sample is synthetic. The bundled copy redacts the phone and Aadhaar numbers, and the CSV omits email subjects and bodies.

[Client note](CLIENT_NOTE.md)
