const find = (id) => document.getElementById(id);
const priorities = ["urgent", "high", "normal", "low"];
let messages = [];
let completedRuns = 0;

function render() {
  const priority = find("priority").value;
  const visible = messages.filter((message) => !priority || message.priority === priority);
  find("status").textContent = `Showing ${visible.length} of ${messages.length} messages`;
  find("rows").replaceChildren(...visible.map((message) => {
    const row = document.createElement("tr");
    const values = [
      message.message_id,
      message.priority,
      message.queue,
      [message.ticket_references, message.export_status.replaceAll("_", " "),
        message.export_visit_date, message.export_slot].filter(Boolean).join("\n") || "—",
      message.next_action,
    ];
    values.forEach((value, index) => {
      const cell = row.insertCell();
      if (index === 1) {
        const badge = document.createElement("span");
        badge.className = `badge ${message.priority}`;
        badge.textContent = value;
        cell.append(badge);
      } else {
        cell.textContent = value;
      }
      if (index === 0 && message.previous_message) {
        const detail = document.createElement("small");
        detail.textContent = `Follows ${message.previous_message}`;
        cell.append(detail);
      }
    });
    return row;
  }));
}

async function run() {
  find("run").disabled = true;
  find("run-status").textContent = "Running triage…";
  try {
    const response = await fetch("/api/run", { cache: "no-store" });
    if (!response.ok) throw new Error("Triage failed");
    messages = await response.json();
    messages.sort((a, b) => priorities.indexOf(a.priority) - priorities.indexOf(b.priority));
    find("total").textContent = messages.length;
    find("urgent").textContent = messages.filter((message) => message.priority === "urgent").length;
    find("high").textContent = messages.filter((message) => message.priority === "high").length;
    find("followups").textContent = messages.filter((message) => message.previous_message).length;
    render();
    find("priority").disabled = false;
    completedRuns += 1;
    find("run-status").textContent = `Run ${completedRuns} complete. Processed ${messages.length} messages.`;
  } catch {
    find("run-status").textContent = "Couldn’t run triage. Try running the sample again.";
  } finally {
    find("run").disabled = false;
  }
}

find("run").addEventListener("click", run);
find("priority").addEventListener("change", render);
