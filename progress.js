// Renders the patient-facing referral status, appointment card, reports, and timeline.
window.LoopdProgress = (() => {
  const stepLabels = {
    received: "Facility acknowledged referral",
    accepted: "Referral accepted by specialist clinic",
    info: "Additional information requested",
    declined: "Referral declined",
    booked: "Appointment scheduled",
    rescheduled: "Appointment rescheduled",
    cancelled: "Appointment cancelled",
    missed: "Appointment marked as no-show",
    visit: "Specialist visit completed",
    diagnostic: "Diagnostic test result added",
    finalized: "Specialist consultation report finalized",
    sent: "Report sent to referring provider",
    confirmed: "Referring provider confirmed receipt",
    reviewed: "Referring provider reviewed report",
    closed: "Referral closed"
  };

  function badgeClass(stage) {
    if (["booked", "closed"].includes(stage)) return "loopd-status-badge is-good";
    if (["declined", "cancelled", "missed"].includes(stage)) return "loopd-status-badge is-alert";
    return "loopd-status-badge";
  }

  function renderAppointment(container, appt) {
    if (!appt) return;
    const box = LoopdFlow.el(container, "div", null, "loopd-card-box");
    LoopdFlow.el(box, "h4", "Scheduled Appointment");
    LoopdFlow.el(box, "p", `${LoopdAppointments.formatDateTime(appt)} (${appt.modality})`);
    LoopdFlow.el(box, "p", `Provider: ${appt.provider} — ${appt.location}`);
    if (appt.notes) LoopdFlow.el(box, "p", `Notes: ${appt.notes}`);

    const link = LoopdFlow.el(box, "a", "Add to Calendar (.ics)");
    link.href = LoopdAppointments.toICS(appt);
    link.download = "loopd-appointment.ics";
  }

  function renderDiagnostics(container, diagnostics) {
    if (!Array.isArray(diagnostics) || diagnostics.length === 0) return;
    const box = LoopdFlow.el(container, "div", null, "loopd-card-box");
    LoopdFlow.el(box, "h4", "Diagnostic Results");
    diagnostics.forEach((item) => {
      LoopdFlow.el(
        box,
        "p",
        `[${item.type}] ${item.name} (${item.date}): ${item.result}`
      );
    });
  }

  function renderReport(container, report) {
    if (!report) return;
    const box = LoopdFlow.el(container, "div", null, "loopd-card-box");
    LoopdFlow.el(box, "h4", "Specialist Consultation Report");
    LoopdFlow.el(box, "p", `Author: ${report.author} • Date: ${report.date}`);
    LoopdFlow.el(box, "p", `Assessment: ${report.assessment}`);
    LoopdFlow.el(box, "p", `Plan: ${report.plan}`);
  }

  function render(container, state) {
    if (!container || !state) return;
    container.innerHTML = "";

    const label = LoopdFlow.status[state.stage] || "Awaiting acknowledgment";
    LoopdFlow.el(container, "span", label, badgeClass(state.stage));

    renderAppointment(container, state.appointment);
    renderDiagnostics(container, state.diagnostics);
    renderReport(container, state.report);

    const list = LoopdFlow.el(container, "ul", null, "loopd-timeline");
    if (!state.events.length) {
      const item = LoopdFlow.el(list, "li", null, "loopd-timeline-item");
      LoopdFlow.el(item, "div", "Referral shared — awaiting receiving facility", "loopd-timeline-title");
      return;
    }

    state.events.forEach((ev) => {
      const item = LoopdFlow.el(list, "li", null, "loopd-timeline-item");
      const title = stepLabels[ev.step] || ev.step;
      LoopdFlow.el(item, "div", title, "loopd-timeline-title");
      const meta = ev.reason
        ? `${LoopdFlow.stamp(ev.at)} • Reason: ${ev.reason}`
        : LoopdFlow.stamp(ev.at);
      LoopdFlow.el(item, "div", meta, "loopd-timeline-meta");
    });
  }

  function mount(targetId) {
    const container = document.getElementById(targetId);
    if (!container) return () => {};
    render(container, LoopdPractice.load());
    return LoopdPractice.subscribe((nextState) => render(container, nextState));
  }

  return {
    render,
    mount
  };
})();
