// In-memory training only. An approved QR has a fresh random Bundle entry UUID.
// Never place chart fields, draft reports or appointment details in a channel name.
const LoopdPractice = (() => {
  const {actions, status, el, button, byProvider} = LoopdFlow;
  const uuid = /^urn:uuid:[a-f0-9]{8}-[a-f0-9]{4}-4[a-f0-9]{3}-[89ab][a-f0-9]{3}-[a-f0-9]{12}$/i;
  const ended = "No active practice session. Start from the original patient tab.";

  // A session ends when the QR is deactivated/removed, expires or its page leaves.
  function connect(node, key, onMessage, finish) {
    const bus = new BroadcastChannel("loopd-training-v2-" + key);
    let active = true;
    let expires = Infinity;
    let timer;
    function close() {
      if (!active) return;
      active = false;
      clearTimeout(timer);
      observer.disconnect();
      removeEventListener("pagehide", close);
      document.removeEventListener("visibilitychange", check);
      finish(bus);
      bus.close();
    }
    function check() {
      if (!node.isConnected || Date.now() >= expires) close();
      return active;
    }
    const observer = new MutationObserver(check);
    observer.observe(document.body, {childList:true, subtree:true});
    addEventListener("pagehide", close);
    document.addEventListener("visibilitychange", check);
    bus.onmessage = ({data}) => {
      if (check() && data && typeof data === "object") onMessage(data);
    };
    function expireAt(ms) {
      clearTimeout(timer);
      if (!Number.isSafeInteger(ms) || ms <= Date.now()) return close();
      expires = ms;
      timer = setTimeout(close, ms - Date.now());
    }
    return {close, expireAt, send(msg) { if (check()) bus.postMessage(msg); }};
  }
  function watch(output, json, exp) {
    const entry = JSON.parse(json).entry[1];
    const qr = output.querySelector("#qr");
    const view = LoopdProgress.selected(entry.resource);
    if (!view || !qr || !uuid.test(entry.fullUrl) || !window.LoopdAppointments || !window.LoopdReports) return;
    let state = LoopdFlow.initial();
    let provider;
    const until = exp * 1000;
    function publish() {
      // Only send the office its practice state, never the patient's SMART data.
      clinic.send({state, until});
      if (provider) provider.send({stage:state.stage, version:state.events.length, until});
    }
    function receive(data, role) {
      if (!view.matches(entry.resource)) return clinic.close();
      if (data.join) return publish();
      const next = LoopdFlow.advance(state, role, data);
      if (!next) return publish();
      state = next;
      if (data.step === "sent") {
        // A fresh capability separates the referring provider from the intake tab.
        const id = "urn:uuid:" + crypto.randomUUID();
        provider = connect(qr, id, msg => receive(msg, "referrer"),
          bus => bus.postMessage({stop:true}));
        provider.expireAt(until);
        clinic.send({provider:id});
      }
      view.render(state);
      publish();
    }
    const clinic = connect(qr, entry.fullUrl, msg => receive(msg, "clinic"), bus => {
      bus.postMessage({stop:true});
      provider?.close();
      view.render(null);
      state = null;
    });
    clinic.expireAt(until);
    if (state) view.render(state);
  }

  function cancelAppointment(parent, send, back) {
    const form = el(parent, "form", null, "flow-form");
    form.autocomplete = "off";
    el(form,"h3","Cancel appointment");
    const label = el(form,"label","Cancellation reason");
    const reason = el(label,"textarea");
    reason.maxLength = 300;
    reason.placeholder = "Optional · Use a fictional reason";
    reason.spellcheck = false;
    const row = el(form,"div",null,"flow-actions");
    el(row,"button","Confirm cancellation","flow-danger").type = "submit";
    button(row,"Keep appointment",back,"flow-secondary");
    form.onsubmit = event => { event.preventDefault(); send("cancelled",reason.value.trim()); };
    reason.focus();
  }
  // Finalized reports for the provider use a separate, short-lived channel.
  // A private report's text never passes through the patient tab.
  function reportLink(panel, id, side, getReport, showReport) {
    const channel = connect(panel, "document-" + id, msg => {
      if (side === "clinic" && msg.request && getReport()) channel.send({document:getReport()});
      if (side === "referrer" && LoopdReports.validSpecialist(msg.document)) showReport(msg.document);
    }, () => {});
    if (side === "referrer") channel.send({request:true});
    return channel;
  }

  function office(parent, id, role) {
    if (!uuid.test(id) || !["clinic", "referrer"].includes(role)) return;
    const receiving = role === "clinic";
    if (!window.LoopdReports || (receiving && !window.LoopdAppointments)) return;
    const panel = el(parent,"aside",null,"flow-office");
    panel.hidden = receiving;
    el(panel,"h2",receiving ? "Receiving office · Practice" : "Referring provider · Practice");
    el(panel,"p","Simulation only. Use synthetic data. No real bookings, messages or record updates.","flow-note");
    const heading = el(panel,"p","Connecting…","flow-office-status");
    heading.setAttribute("role","status");
    heading.tabIndex = -1;
    const body = el(panel,"div");
    let state, draft, final, providerId, documentChannel;
    let version = -1;
    let busy = false;
    const conn = connect(panel, id, msg => {
      if (msg.stop) return conn.close();
      if (receiving && uuid.test(msg.provider)) {
        providerId = msg.provider;
        documentChannel?.close();
        documentChannel = reportLink(panel,providerId,role,() => final);
        return;
      }
      const incoming = receiving ? msg.state : msg;
      const revision = receiving ? incoming?.events?.length : msg.version;
      if (!incoming || !Object.hasOwn(actions,incoming.stage) || !Number.isSafeInteger(revision) ||
          revision < version || (revision === version && !busy)) return;
      if (!Number.isSafeInteger(msg.until) || msg.until <= Date.now()) return conn.close();
      conn.expireAt(msg.until);
      const repeated = revision === version;
      version = revision;
      state = incoming;
      panel.hidden = false;
        if (receiving && state.report) final = state.report;
      if (!receiving && !documentChannel) {
        documentChannel = reportLink(panel,id,role,null,report => { final = report; draw(); });
      }
      draw();
      if (repeated) heading.textContent = "Update could not be applied. Check the current step and try again.";
      if (busy) heading.focus({preventScroll:true});
      busy = false;
    }, () => {
      documentChannel?.close();
      draft = final = state = providerId = null;
      body.replaceChildren();
      heading.textContent = ended;
    });
    // A phone or a different browser can still open the read-only intake.
    conn.expireAt(Date.now() + 8000);
    conn.send({join:true});

    function send(step,value) {
      if (busy || !state) return;
      busy = true;
      conn.send({step,value,version});
    }
    function draw() {
      body.replaceChildren();
      heading.textContent = status[state.stage];
      if (receiving) clinicControls();
      else providerControls();
    }
    function editor(open) {
      body.replaceChildren();
      open();
    }
    function clinicControls() {
      const {stage, appointment, diagnostics} = state;
      if (appointment) {
        const slot = el(body,"div",null,"flow-slot");
        el(slot,"small",stage === "booked" ? "Simulated appointment" : "Simulated visit completed","flow-source");
        el(slot,"strong",LoopdAppointments.when(appointment));
        el(slot,"div",[appointment.provider,appointment.facility,appointment.type].filter(Boolean).join(" · "));
      }
      if (stage === "visit" && draft) el(body,"p","Draft saved in this tab only.","flow-note");
      if (final && !draft && stage !== "visit") {
        el(body,"p",final.visible ? "Final · Visible to patient" : "Final · Offices only","flow-source");
        LoopdReports.showSpecialist(body,final);
      }
      const row = el(body,"div",null,"flow-actions");
      function schedule(step) {
        editor(() => LoopdAppointments.form(body,appointment, value => send(step,value), draw));
      }
      function documentForm() {
        editor(() => LoopdReports.specialistForm(body,draft,
          value => { draft = value; draw(); },
          value => {
            final = value;
            draft = null;
            send("finalized", value.visible ? value : null);
          }, draw));
      }
      const choices = {
        received:["Acknowledge referral"],
        info:["Request additional information",null,"flow-secondary"],
        accepted:["Accept referral"],
        declined:["Decline referral",null,"flow-danger"],
        booked:["Schedule appointment",() => schedule("booked")],
        rescheduled:["Reschedule appointment",() => schedule("rescheduled"),"flow-secondary"],
        cancelled:["Cancel appointment",() => editor(() => cancelAppointment(body,send,draw)),"flow-danger"],
        missed:["Mark patient as no-show",null,"flow-secondary"],
        visit:["Mark visit completed"],
        finalized:[draft ? "Edit draft" : "Add specialist report",documentForm],
        sent:["Simulate sending to referring provider"]
      };
      for (const step of actions[stage]) {
        if (byProvider.includes(step) || (step === "sent" && !final)) continue;
        const [label, custom, style] = choices[step];
        button(row,label,custom || (() => send(step)),style);
      }
      if (stage === "finalized" && !final) {
        el(body,"p","Return to the office tab that created the private report to send it.","flow-note");
      }
      if (providerId && stage !== "closed") {
        const link = el(row,"a","Open referring provider · Practice","flow-link");
        link.href = "./office.html#" + providerId;
        link.target = "_blank";
        link.rel = "noopener noreferrer";
        el(body,"p","Keep this office tab open while the referring provider receives and reviews the report.","flow-note");
      }
      if (LoopdFlow.canAddTest(stage)) {
        el(body,"h3","Diagnostic reports");
        for (const report of diagnostics) LoopdReports.showDiagnostic(body,report);
        button(body,"Add diagnostic report",() => editor(() => LoopdReports.diagnosticForm(
          body,value => send("diagnostic",value),draw)),"flow-secondary");
      }
    }
    function providerControls() {
      if (!final) {
        el(body,"p","Waiting for the simulated report. Keep the receiving office tab open.","flow-note");
        return;
      }
      el(body,"h3","Specialist consultation report");
      LoopdReports.showSpecialist(body,final).open = true;
      const row = el(body,"div",null,"flow-actions");
      const labels = {confirmed:"Confirm receipt", reviewed:"Mark report reviewed", closed:"Close referral"};
      for (const step of actions[state.stage]) {
        if (byProvider.includes(step)) button(row,labels[step],() => send(step));
      }
      if (state.stage === "closed") el(body,"p","Practice complete. The original clinical order is unchanged.");
    }
  }
  function safe(fn) {
    return (...args) => {
      try { if ("BroadcastChannel" in window) fn(...args); }
      catch { /* Practice is optional. Intake and link deactivation remain available. */ }
    };
  }
  return {watch:safe(watch), office:safe(office)};
})();
