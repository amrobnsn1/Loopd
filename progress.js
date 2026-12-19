// The selected card owns its progress view. The QR container only owns the share.
const LoopdProgress = (() => {
  const views = new WeakMap();
  const labels = {
    received:"Referral acknowledged", info:"Additional information requested",
    accepted:"Referral accepted", declined:"Referral declined", booked:"Appointment scheduled",
    rescheduled:"Appointment rescheduled", cancelled:"Appointment cancelled",
    missed:"Patient marked as no-show", visit:"Visit completed", finalized:"Specialist report finalized",
    sent:"Specialist report sent", confirmed:"Specialist report received",
    reviewed:"Specialist report reviewed", closed:"Referral closed"
  };

  const waitingFor = {
    received:"Awaiting acknowledgment", accepted:"Awaiting a decision", booked:"Awaiting scheduling",
    visit:"Awaiting visit", finalized:"Awaiting specialist report", sent:"Ready to send report",
    confirmed:"Awaiting receipt", reviewed:"Awaiting review", closed:"Ready for closure"
  };

  function timeline(list, order, state) {
    const {el, stamp} = LoopdFlow;
    function item(name, style, label, date) {
      const row = el(list, "li", null, "flow-step " + style);
      el(row, "span", {done:"✓", waiting:"!", pending:"", stopped:"×"}[style],
        "flow-point").setAttribute("aria-hidden", "true");
      const content = el(row, "div");
      el(content, "strong", name);
      el(content, "small", [label, date].filter(Boolean).join(" · "));
    }
    list.replaceChildren();
    const authored = order.authoredOn;
    const created = authored?.includes("T") && Number.isFinite(Date.parse(authored))
      ? stamp(authored) : day(authored);
    item("Referral created", "done", "SMART sandbox", created);
        const steps = ["received", "accepted", "booked", "visit", "finalized", "sent", "confirmed", "reviewed", "closed"];
    const events = state?.events || [];
    if (events.some(e => e.step === "info")) steps.splice(1,0,"info");
    if (state?.stage === "declined") steps.splice(steps.indexOf("accepted"), 1, "declined");
    if (["cancelled", "missed"].includes(state?.stage)) steps[steps.indexOf("booked")] = state.stage;
    let waiting = !!state && !["declined","cancelled","missed","info"].includes(state.stage);
    for (const name of steps) {
      const event = events.findLast(e => e.step === name || (name === "booked" && e.step === "rescheduled"));
      const date = event && stamp(event.at);
      if (["declined","cancelled","missed"].includes(name)) {
        item(labels[name], "stopped", name === "missed" ? "No-show" : "Stopped", date);
      } else if (name === "info" && state.stage === "info") {
        item(labels[name], "waiting", "Action needed", date);
      } else if (event) {
        item(labels[name], "done", "Completed", date);
      } else if (waiting) {
        item(waitingFor[name], "waiting", "Waiting");
        waiting = false;
      } else {
        item(labels[name], "pending", !state ? "Unconfirmed" : state.stage === "declined" ? "Not applicable" : "Pending");
      }
    }
  }
    function appointment(parent, state) {
    const {el, button, stamp} = LoopdFlow;
    const {when, calendar} = LoopdAppointments;
    const {appointment:appt, stage, events} = state;
    const changes = events.filter(e => ["booked","rescheduled","cancelled","missed","visit"].includes(e.step));
    const active = stage === "booked";
    const open = parent.querySelector(".flow-appt-info")?.open;
    const expanded = parent.querySelector(".flow-history")?.open;
    parent.replaceChildren();
    el(parent,"h4","Appointment details");
    if (appt) {
      const box = el(parent, "div", null, "flow-slot");
      el(box,"small",active ? "Simulated appointment" : "Simulated visit completed","flow-source");
      el(box,"strong",when(appt));
      if (appt.provider) el(box,"div",appt.provider);
      if (appt.facility) el(box,"div",appt.facility);
      if (appt.type === "In-person" && appt.address) el(box,"div",appt.address);
      el(box,"div",appt.type + " visit");
      if (appt.instructions) el(box,"p",appt.instructions,"flow-message");
      const detail = el(box, "details", null,"flow-appt-info");
      el(detail, "summary", "View details");
      detail.open = !!open;
      const dl = el(detail,"dl");
      for (const [name, value] of [["Time zone",appt.zone],["Facility address",appt.type === "Telehealth" && appt.address],
          ["Phone",appt.phone],["Sample link",appt.url]]) {
        if (!value) continue;
        el(dl,"dt",name);
        el(dl,"dd",value);
      }
      if (active) {
        button(box,"Add to calendar",() => calendar(appt),"flow-secondary");
        el(box,"small","Private .ics file with the time and a generic practice title. Later changes won’t update the file.","flow-note");
      }
          } else if (stage === "cancelled" || stage === "missed") {
      const latest = changes.at(-1);
      el(parent,"p",labels[latest.step] + (latest.reason ? " · " + latest.reason : "") + ". No active appointment.","flow-error");
    } else {
      el(parent,"p","No practice appointment scheduled.","flow-note");
    }
    if (changes.length > 1) {
      const details = el(parent,"details",null,"flow-history");
      el(details,"summary","Appointment history (" + changes.length + ")");
      details.open = !!expanded;
      const list = el(details, "ol");
      for (const entry of changes.reverse()) {
        const row = el(list,"li");
        const a = entry.appointment;
        el(row,"strong",labels[entry.step]);
        el(row,"small",stamp(entry.at));
        if (a) {
          el(row,"div",[when(a),a.type,a.provider,a.facility].filter(Boolean).join(" · "));
          if (a !== appt) {
            const old = el(row,"details");
            el(old,"summary","Previous appointment details");
            for (const line of [a.zone,a.address,a.phone,a.url,a.instructions]) {
              if (line) el(old,"div",line);
            }
          }
        }
        if (entry.reason) el(row,"div",entry.reason);
      }
    }
  }
    function create(card, client, order, base, observations) {
    const {el, status} = LoopdFlow;
    const patient = client.patient.id;
    const panel = el(card,"details",null,"flow-progress");
    const toggle = el(panel,"summary");
    el(toggle,"span","Referral progress");
    const current = el(toggle,"span",null,"flow-status");
    current.setAttribute("role","status");
    const grid = el(panel,"div",null,"flow-columns");
    const left = el(grid,"div");
    const source = el(left,"p",null,"flow-source");
    const list = el(left,"ol",null,"flow-timeline");
    const right = el(grid,"div",null,"flow-sections");
    const appt = el(right,"div",null,"flow-appointment");
    const diagnostics = el(right,"div",null,"flow-diagnostics");
    el(diagnostics,"h4","Diagnostic reports");
    const synthetic = el(diagnostics,"div");
    const sandbox = el(diagnostics,"div");
    const consultation = el(right,"div",null,"flow-specialist");
    el(consultation,"h4","Specialist consultation report");
    const specialist = el(consultation,"div");
    const documents = el(consultation,"div");
    const clinical = el(right,"details",null,"flow-clinical");
    el(clinical,"summary","Clinical record details");
    const load = LoopdRecords.attach(clinical,sandbox,client,order,base,observations,documents);
    panel.addEventListener("toggle", () => { if (panel.open) load(); });
    let lastState;
          function render(state) {
      const changed = state && state.events.length > 0;
      const stage = state?.stage;
      const warning = ["declined","cancelled","missed"].includes(stage);
      current.textContent = state ? "Practice · " + status[stage] : "Check records";
      current.className = "flow-status " + (warning ? "stopped" : stage === "closed" ? "done" : state ? "waiting" : "");
      source.textContent = state ? "Practice timeline · Simulated updates after creation" : "Practice milestones · No active session";
      timeline(list,order,state);
      appt.hidden = !state;
      if (state) appointment(appt,state);
      else appt.replaceChildren();
      if (!state || lastState?.diagnostics !== state.diagnostics) {
        synthetic.replaceChildren();
        diagnostics.classList.toggle("has-practice",!!state?.diagnostics.length);
        if (state?.diagnostics.length) {
          el(synthetic,"p","Simulated reports","flow-source");
          for (const report of [...state.diagnostics].reverse()) LoopdReports.showDiagnostic(synthetic,report);
        }
      }
      if (!state || !state.report || state.report !== lastState?.report) {
        specialist.replaceChildren();
        if (state?.report?.visible === true) {
          el(specialist,"p","Final · Practice only","flow-source");
          LoopdReports.showSpecialist(specialist,state.report);
        } else {
          const waiting = stage === "visit" ? "Awaiting specialist documentation." : "No patient-visible practice report.";
          el(specialist,"p",waiting,"flow-note");
        }
      }
      lastState = state;
      if (changed) panel.open = true;
    }
    render(null);
    views.set(card, {
      matches: request => card.isConnected && client.patient.id === patient &&
        order.id === request.id && request.meta?.source === base.origin &&
        card.querySelector(".pick-referral")?.getAttribute("aria-pressed") === "true",
      render
    });
  }
  function selected(request) {
    const cards = document.querySelectorAll("#order-list > article.chosen");
    const view = cards.length === 1 && views.get(cards[0]);
    if (view && view.matches(request)) return view;
  }
  return {create,selected};
})();
function addProgress(...args) {
  if (window.LoopdFlow && window.LoopdRecords) LoopdProgress.create(...args);
}
