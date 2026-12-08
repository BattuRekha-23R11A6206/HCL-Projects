// Smart Campus Event Management System
// Flow: user action -> change the registrations array -> save -> render the page again

// ---------- 1. DATA ----------

const events = [
  { id: "E101", name: "Hackathon", maxSeats: 3 },
  { id: "E102", name: "AI Workshop", maxSeats: 2 },
  { id: "E103", name: "Web Development", maxSeats: 4 }
];

const departments = ["CSE", "CSM", "ECE", "EEE", "IT", "MECH", "CIVIL"];

const sampleStudents = [
  { studentId: "101", name: "Rahul", dept: "CSE", eventId: "E101", email: "rahul@college.edu" },
  { studentId: "102", name: "Priya", dept: "ECE", eventId: "E101", email: "priya@college.edu" },
  { studentId: "103", name: "Arjun", dept: "CSM", eventId: "E101", email: "arjun@college.edu" },
  { studentId: "104", name: "Sneha", dept: "CSE", eventId: "E101", email: "sneha@college.edu" },
  { studentId: "105", name: "Kiran", dept: "IT", eventId: "E102", email: "kiran@college.edu" }
];

const CONFIRMED = "Confirmed";
const WAITING = "Waiting List";
const CANCELLED = "Cancelled";

// New registrations are always added at the end of this array,
// so the array order is also the first-come-first-served order.
let registrations = [];
let deptLimit = 0; // 0 means no limit

// ---------- 2. LOCALSTORAGE ----------

function saveData() {
  // LocalStorage stores only text, so the array is converted to JSON
  localStorage.setItem("campusRegistrations", JSON.stringify(registrations));
  localStorage.setItem("campusDeptLimit", deptLimit);
}

function loadData() {
  try {
    registrations = JSON.parse(localStorage.getItem("campusRegistrations")) || [];
  } catch (error) {
    registrations = []; // saved text was damaged, so start fresh
  }
  deptLimit = Number(localStorage.getItem("campusDeptLimit")) || 0;
}

// ---------- 3. BUSINESS LOGIC ----------

function getEvent(eventId) {
  return events.find(event => event.id === eventId);
}

// All registrations of one event that have the given status
function getByStatus(eventId, status) {
  return registrations.filter(reg => reg.eventId === eventId && reg.status === status);
}

// Returns an error message, or "" when the student is allowed to register
function checkRules(student) {
  const active = registrations.filter(reg => reg.status !== CANCELLED);

  // Rule 1: same Student ID + same Event ID is a duplicate
  const isDuplicate = active.some(reg =>
    reg.studentId === student.studentId && reg.eventId === student.eventId
  );
  if (isDuplicate) {
    return `Student ${student.studentId} is already registered for ${getEvent(student.eventId).name}.`;
  }

  // Rule 2: one Student ID cannot belong to two different people
  const sameId = active.find(reg => reg.studentId === student.studentId);
  if (sameId && sameId.name.toLowerCase() !== student.name.toLowerCase()) {
    return `Student ID ${student.studentId} already belongs to ${sameId.name}.`;
  }

  // Rule 3 (surprise change): department-wise limit for each event
  const deptCount = active.filter(reg =>
    reg.eventId === student.eventId && reg.dept === student.dept
  ).length;
  if (deptLimit > 0 && deptCount >= deptLimit) {
    return `${student.dept} has reached its limit of ${deptLimit} for ${getEvent(student.eventId).name}.`;
  }

  return "";
}

function registerStudent(student) {
  const error = checkRules(student);
  if (error) {
    return { ok: false, text: error };
  }

  const event = getEvent(student.eventId);
  const seatsTaken = getByStatus(event.id, CONFIRMED).length;
  const status = seatsTaken < event.maxSeats ? CONFIRMED : WAITING;

  registrations.push({ ...student, status, promoted: false });
  saveData();

  if (status === CONFIRMED) {
    return { ok: true, text: `${student.name} is confirmed for ${event.name}.` };
  }
  const position = getByStatus(event.id, WAITING).length;
  return { ok: true, text: `${event.name} is full. ${student.name} is number ${position} on the waiting list.` };
}

function cancelRegistration(index) {
  const reg = registrations[index];
  const hadSeat = reg.status === CONFIRMED;
  reg.status = CANCELLED;

  let text = `${reg.name}'s registration is cancelled.`;

  // Only a confirmed student frees a seat.
  // find() returns the FIRST match, which is the student who has waited longest.
  if (hadSeat) {
    const next = registrations.find(r => r.eventId === reg.eventId && r.status === WAITING);
    if (next) {
      next.status = CONFIRMED;
      next.promoted = true;
      text += ` ${next.name} is promoted from the waiting list.`;
    }
  }

  saveData();
  return text;
}

// ---------- 4. FORM VALIDATION ----------

// Adds or removes Bootstrap's red "is-invalid" style and returns the result
function checkField(id, isValid) {
  document.getElementById(id).classList.toggle("is-invalid", !isValid);
  return isValid;
}

function validateForm(student) {
  const results = [
    checkField("studentId", /^\d{3,10}$/.test(student.studentId)),
    checkField("studentName", /^[A-Za-z][A-Za-z .]*[A-Za-z.]$/.test(student.name)),
    checkField("department", student.dept !== ""),
    checkField("eventId", student.eventId !== ""),
    checkField("email", /^[\w.+-]+@[\w-]+(\.[\w-]+)*\.[A-Za-z]{2,}$/.test(student.email))
  ];
  return results.every(result => result);
}

// ---------- 5. SHOW DATA ON THE PAGE (DOM) ----------

function showMessage(text, type) {
  const box = document.createElement("div");
  box.className = `alert alert-${type}`;
  box.textContent = text;
  document.getElementById("messageArea").replaceChildren(box);

  setTimeout(() => box.remove(), 5000);
}

function fillDropdowns() {
  const eventOptions = events.map(e => `<option value="${e.id}">${e.id} - ${e.name}</option>`).join("");
  const deptOptions = departments.map(d => `<option value="${d}">${d}</option>`).join("");

  document.getElementById("eventId").innerHTML = `<option value="">Choose an event</option>${eventOptions}`;
  document.getElementById("department").innerHTML = `<option value="">Choose a department</option>${deptOptions}`;
  document.getElementById("filterEvent").innerHTML = `<option value="">All events</option>${eventOptions}`;
  document.getElementById("filterDept").innerHTML = `<option value="">All departments</option>${deptOptions}`;
}

function renderEvents() {
  document.getElementById("eventCards").innerHTML = events.map(event => {
    const confirmed = getByStatus(event.id, CONFIRMED);
    const waiting = getByStatus(event.id, WAITING);
    const seatsLeft = event.maxSeats - confirmed.length;

    // Filled seats show the student's first letter, waiting students are dashed
    const seatBoxes =
      confirmed.map(reg => `<span class="seat taken" title="${reg.name}">${reg.name[0].toUpperCase()}</span>`).join("") +
      `<span class="seat"></span>`.repeat(seatsLeft) +
      waiting.map(reg => `<span class="seat waiting" title="${reg.name} (waiting)">${reg.name[0].toUpperCase()}</span>`).join("");

    return `
      <div class="col-md-4">
        <div class="event-card">
          <div>
            <h3 class="h6 mb-1">${event.name}</h3>
            <span class="text-secondary">${event.id}, ${event.maxSeats} seats</span>
          </div>
          <div class="seats">${seatBoxes}</div>
          <div class="d-flex justify-content-between align-items-center gap-2 mt-auto">
            <span>${seatsLeft > 0 ? `${seatsLeft} left` : `Full, ${waiting.length} waiting`}</span>
            <button type="button" class="btn btn-sm btn-outline-dark" data-event="${event.id}">
              ${seatsLeft > 0 ? "Register" : "Join waiting list"}
            </button>
          </div>
        </div>
      </div>`;
  }).join("");
}

function renderSummary() {
  const eventId = document.getElementById("filterEvent").value;

  // reduce() counts how many registrations there are of each status
  const counts = registrations
    .filter(reg => eventId === "" || reg.eventId === eventId)
    .reduce((total, reg) => {
      total[reg.status] = (total[reg.status] || 0) + 1;
      return total;
    }, {});

  const label = eventId || "all events";
  const cards = [
    [counts[CONFIRMED] || 0, `Confirmed (${label})`],
    [counts[WAITING] || 0, `Waiting (${label})`],
    [events.length, "Total events"]
  ];

  document.getElementById("summaryCards").innerHTML = cards.map(([number, text]) => `
    <div class="col-4">
      <div class="summary-card"><strong>${number}</strong>${text}</div>
    </div>`).join("");
}

function getStatusHtml(reg) {
  if (reg.status === CANCELLED) {
    return `<span class="status status-cancelled">Cancelled</span>`;
  }
  if (reg.status === WAITING) {
    const position = getByStatus(reg.eventId, WAITING).indexOf(reg) + 1;
    return `<span class="status status-waiting">Waiting List (${position})</span>`;
  }
  return `<span class="status status-confirmed">${reg.promoted ? "Promoted to Confirmed" : "Confirmed"}</span>`;
}

function renderRegistrations() {
  const searchId = document.getElementById("searchId").value.trim();
  const eventId = document.getElementById("filterEvent").value;
  const dept = document.getElementById("filterDept").value;

  // An empty filter matches everything
  const visible = registrations.filter(reg =>
    reg.studentId.startsWith(searchId) &&
    (eventId === "" || reg.eventId === eventId) &&
    (dept === "" || reg.dept === dept)
  );

  document.getElementById("tableTitle").textContent =
    eventId ? `${getEvent(eventId).name} - ${eventId}` : "All registrations";

  const emptyText = registrations.length === 0
    ? "No registrations yet. Register a student or load the sample data."
    : "No registrations match your search.";

  document.getElementById("registrationRows").innerHTML = visible.map(reg => `
    <tr>
      <td>${reg.studentId}</td>
      <td>
        ${reg.name}<br>
        <small class="text-secondary d-none d-md-inline">${reg.email}</small>
        <small class="text-secondary d-md-none">${reg.dept}, ${getEvent(reg.eventId).name}</small>
      </td>
      <td class="d-none d-md-table-cell">${reg.dept}</td>
      <td class="d-none d-md-table-cell">${getEvent(reg.eventId).name}</td>
      <td>${getStatusHtml(reg)}</td>
      <td>${reg.status === CANCELLED ? "" :
        `<button type="button" class="btn btn-sm btn-outline-danger" data-cancel="${registrations.indexOf(reg)}">Cancel</button>`}
      </td>
    </tr>`).join("") || `<tr><td colspan="6" class="text-secondary py-4">${emptyText}</td></tr>`;
}

function renderStats() {
  document.getElementById("statsRows").innerHTML = events.map(event => {
    const confirmed = getByStatus(event.id, CONFIRMED).length;
    const percent = Math.round((confirmed / event.maxSeats) * 100);
    return `
      <tr>
        <td>${event.name}</td>
        <td>${event.maxSeats}</td>
        <td>${confirmed}</td>
        <td>${getByStatus(event.id, WAITING).length}</td>
        <td class="d-none d-md-table-cell">${getByStatus(event.id, CANCELLED).length}</td>
        <td class="d-none d-md-table-cell">
          ${percent}%
          <div class="progress"><div class="progress-bar" style="width: ${percent}%"></div></div>
        </td>
      </tr>`;
  }).join("");
}

// Called after every change so the whole page always matches the data
function render() {
  renderEvents();
  renderSummary();
  renderRegistrations();
  renderStats();
}

// ---------- 6. USER ACTIONS (EVENTS) ----------

document.getElementById("registerForm").addEventListener("submit", event => {
  event.preventDefault(); // stop the browser from reloading the page
  const form = event.target;

  const student = {
    studentId: document.getElementById("studentId").value.trim(),
    name: document.getElementById("studentName").value.trim(),
    dept: document.getElementById("department").value,
    eventId: document.getElementById("eventId").value,
    email: document.getElementById("email").value.trim()
  };

  if (!validateForm(student)) {
    showMessage("Please correct the fields marked in red.", "danger");
    return;
  }

  const result = registerStudent(student);
  showMessage(result.text, result.ok ? "success" : "danger");
  if (result.ok) {
    form.reset();
    render();
  }
});

// Event delegation: one listener on the table handles every Cancel button,
// including buttons that are created later
document.getElementById("registrationRows").addEventListener("click", event => {
  const button = event.target.closest("[data-cancel]");
  if (!button) return;

  const index = Number(button.dataset.cancel);
  if (confirm(`Cancel ${registrations[index].name}'s registration?`)) {
    showMessage(cancelRegistration(index), "success");
    render();
  }
});

// The button on an event card selects that event in the form
document.getElementById("eventCards").addEventListener("click", event => {
  const button = event.target.closest("[data-event]");
  if (!button) return;

  document.getElementById("eventId").value = button.dataset.event;
  document.getElementById("studentId").focus();
});

document.getElementById("searchId").addEventListener("input", renderRegistrations);
document.getElementById("filterDept").addEventListener("change", renderRegistrations);
document.getElementById("filterEvent").addEventListener("change", () => {
  renderSummary();
  renderRegistrations();
});

document.getElementById("deptLimit").addEventListener("change", event => {
  const value = Number(event.target.value);
  if (!Number.isInteger(value) || value < 0) {
    event.target.value = deptLimit;
    showMessage("The department limit must be 0 or a positive whole number.", "danger");
    return;
  }
  deptLimit = value;
  event.target.value = value;
  saveData();
  showMessage(value === 0
    ? "Department limit removed."
    : `Each department can now register ${value} student(s) per event.`, "success");
});

function clearAll() {
  registrations = [];
  deptLimit = 0;
  document.getElementById("deptLimit").value = 0;
  document.getElementById("searchId").value = "";
  document.getElementById("filterEvent").value = "";
  document.getElementById("filterDept").value = "";
  saveData();
}

document.getElementById("sampleBtn").addEventListener("click", () => {
  if (registrations.length > 0 && !confirm("Replace the current registrations with the sample data?")) return;

  clearAll();
  sampleStudents.forEach(student => registerStudent(student));
  document.getElementById("filterEvent").value = "E101";
  render();
  showMessage("Sample data loaded. Showing Hackathon (E101).", "success");
});

document.getElementById("resetBtn").addEventListener("click", () => {
  if (!confirm("Delete all registrations?")) return;
  clearAll();
  render();
  showMessage("All registrations are deleted.", "success");
});

// ---------- 7. START ----------

loadData();
fillDropdowns();
document.getElementById("deptLimit").value = deptLimit;
render();
