const find = (id) => document.getElementById(id);
const priorities = ["urgent", "high", "normal", "low"];
const reviewedKey = "kelvin-reviewed";
const reviewed = new Set(JSON.parse(localStorage.getItem(reviewedKey) || "[]"));
let messages = [];
let completedRuns = 0;

function render() {
  const priority = find("priority").value;
  const query = find("search").value.trim().toLowerCase();
  const pendingOnly = find("pending").checked;
  const visible = messages.filter((message) => {
    const searchable = [message.message_id, message.ticket_references, message.queue].join(" ").toLowerCase();
    return (!priority || message.priority === priority)
      && (!pendingOnly || !reviewed.has(message.message_id))
      && searchable.includes(query);
  });
  const reviewedCount = messages.filter((message) => reviewed.has(message.message_id)).length;
  find("status").textContent = `Showing ${visible.length} of ${messages.length} messages · ${reviewedCount} reviewed`;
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
    const checkbox = document.createElement("input");
    checkbox.type = "checkbox";
    checkbox.setAttribute("aria-label", `Mark ${message.message_id} as reviewed`);
    checkbox.checked = reviewed.has(message.message_id);
    checkbox.addEventListener("change", () => {
      if (checkbox.checked) reviewed.add(message.message_id);
      else reviewed.delete(message.message_id);
      localStorage.setItem(reviewedKey, JSON.stringify([...reviewed]));
      render();
    });
    row.insertCell().append(checkbox);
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
    for (const id of ["priority", "search", "pending"]) find(id).disabled = false;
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
find("search").addEventListener("input", render);
find("pending").addEventListener("change", render);
find("try-email").addEventListener("click", () => find("email-dialog").showModal());

find("email-form").addEventListener("submit", async (event) => {
  event.preventDefault();
  const form = event.currentTarget;
  const button = form.querySelector("button");
  const result = find("email-result");
  button.disabled = true;
  result.textContent = "Classifying…";
  try {
    const response = await fetch("/api/run", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(Object.fromEntries(new FormData(form))),
    });
    const data = await response.json();
    if (!response.ok) throw new Error(data.error || "Classification failed.");
    const heading = document.createElement("strong");
    heading.textContent = `${data.queue} · ${data.priority} priority`;
    const action = document.createElement("p");
    action.textContent = data.next_action;
    result.replaceChildren(heading, action);
    if (data.export_status) {
      const snapshot = document.createElement("small");
      snapshot.textContent = `${data.ticket_references} · Export status: ${data.export_status.replaceAll("_", " ")}`;
      result.append(snapshot);
    }
  } catch (error) {
    result.textContent = error.message;
  } finally {
    button.disabled = false;
  }
});
