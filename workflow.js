// Practice state lives in the patient tab for one approved share.
// Direct SMART records are never used to auto-advance simulated milestones.
window.LoopdFlow = (() => {
  const status = {
    start: "Awaiting acknowledgment",
    received: "Awaiting a decision",
    info: "Additional information requested",
    declined: "Referral declined",
    accepted: "Awaiting appointment",
    booked: "Appointment scheduled",
    cancelled: "Appointment cancelled",
    missed: "Patient marked as no-show",
    visit: "Awaiting specialist report",
    finalized: "Specialist report finalized",
    sent: "Awaiting receipt",
    confirmed: "Awaiting review",
    reviewed: "Ready for closure",
    closed: "Referral closed"
  };

  const actions = {
    start: ["received"],
    received: ["accepted", "info", "declined"],
    info: ["accepted", "declined"],
    accepted: ["booked"],
    booked: ["rescheduled", "cancelled", "missed", "visit"],
    cancelled: ["booked"],
    missed: ["booked"],
    visit: ["finalized"],
    finalized: ["sent"],
    sent: ["confirmed"],
    confirmed: ["reviewed"],
    reviewed: ["closed"],
    closed: [],
    declined: []
  };

  const byProvider = ["confirmed", "reviewed", "closed"];

  function initial() {
    return {
      stage: "start",
      events: [],
      appointment: null,
      diagnostics: [],
      report: null
    };
  }

  function canAddTest(stage) {
    return !["start", "declined", "closed"].includes(stage);
  }

  function advance(state, role, event) {
    if (!event || event.version !== state.events.length ||
        typeof event.step !== "string") return;

    const {step, value} = event;

    if (role !== (byProvider.includes(step)
        ? "referrer" : "clinic")) return;

    const next = {...state, stage:step};
    const log = {step, at:Date.now()};

    if (step === "diagnostic") {
      if (!canAddTest(state.stage) ||
          !LoopdReports.validDiagnostic(value)) return;

      next.diagnostics = [...state.diagnostics, value];
      next.stage = state.stage;

    } else {
      if (!actions[state.stage].includes(step)) return;

      if (step === "booked" || step === "rescheduled") {
        if (LoopdAppointments.validate(value)) return;

        next.stage = "booked";
        next.appointment = value;
        log.appointment = value;

      } else if (step === "cancelled" || step === "missed") {
        if (step === "cancelled") {
          if (typeof value !== "string" ||
              value.length > 300) return;

          log.reason = value.trim();
        }

        next.appointment = null;

      } else if (step === "finalized") {
        if (value !== null &&
            (!LoopdReports.validSpecialist(value) ||
             value.visible !== true)) return;

        next.report = value;
      }
    }

    next.events = [...state.events, log];
    return next;
  }

  function el(parent, tag, text, className) {
    const node = document.createElement(tag);
    if (text != null) node.textContent = text;
    if (className) node.className = className;
    parent.append(node);
    return node;
  }

  function button(parent, label, run, className) {
    const control = el(parent, "button", label, className);
    control.type = "button";
    control.onclick = run;
    return control;
  }

  function stamp(at) {
    return new Date(at).toLocaleString("en-US", {
      month:"short",
      day:"numeric",
      year:"numeric",
      hour:"numeric",
      minute:"2-digit",
      timeZoneName:"short"
    });
  }

  return {
    initial,
    advance,
    canAddTest,
    status,
    byProvider,
    actions,
    el,
    button,
    stamp
  };
})();
