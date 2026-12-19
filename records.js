// SMART reads stay separate from the practice timeline and never change its state.
window.LoopdRecords = (() => {
  const searches = [
    ["Task", "Referral tasks", "for"],
    ["Appointment", "Appointments", "participant"],
    ["Encounter", "Visits", "subject"],
    ["DiagnosticReport", "Diagnostic reports", "subject"],
    ["Communication", "Messages", "subject"]
  ];

  const validId = id => typeof id === "string" && /^[A-Za-z0-9.-]{1,64}$/.test(id)
    && id !== "." && id !== "..";

  const categories = new Map([
    ["LAB", "Laboratory"], ["RAD", "Imaging"], ["NMR", "Imaging"],
    ["PAT", "Pathology"], ["SP", "Pathology"], ["CP", "Pathology"],
    ["CTH", "Cardiology"], ["EC", "Cardiology"], ["ECG", "Cardiology"]
  ]);
  function categoryName(concept) {
    const coding = concept?.coding?.find(c =>
      c.system === "http://terminology.hl7.org/CodeSystem/v2-0074");
    return categories.get(coding?.code) || codeText(concept);
  }

  // Keep the date on the report, even when the viewer is in another time zone.
  const testDate = report => report.effectiveDateTime || report.effectivePeriod?.start;
  function reportTime(report) {
    const time = Date.parse(testDate(report) || report.issued);
    return Number.isFinite(time) ? time : -Infinity;
  }
  function dateLabel(report) {
    const effective = testDate(report);
    const date = effective || report.issued;
    if (typeof date !== "string" || !/^\d{4}(-\d\d(-\d\d(T.*)?)?)?$/.test(date)
        || !Number.isFinite(Date.parse(date))) return "Date unavailable";
    return (effective ? "" : "Issued ") + day(date);
  }

  function appointmentLabel(record) {
    const start = record.start;
    const match = typeof start === "string" &&
      /^(\d{4}-\d\d-\d\d)T([01]\d|2[0-3]):([0-5]\d):[0-5]\d(?:\.\d+)?(Z|[+-](?:(?:0\d|1[0-3]):[0-5]\d|14:00))$/.exec(start);
    if (!match || !Number.isFinite(Date.parse(start)) ||
        new Date(match[1]).toISOString().slice(0,10) !== match[1]) {
      return record.status + " · Time unavailable";
    }
    const hour = Number(match[2]);
    const time = (hour % 12 || 12) + ":" + match[3] + (hour < 12 ? " AM" : " PM");
    const zone = match[4] === "Z" ? "UTC" : "UTC" + match[4];
    return [record.status, day(match[1]), time + " " + zone].join(" · ");
  }
  function attach(details, diagnostics, client, order, base, observations, documents) {
    const patient = client.patient.id;
    const target = "ServiceRequest/" + order.id;
    const matches = (ref, path) => ref?.reference === path || ref?.reference === new URL(path, base).href;
    const belongs = ref => matches(ref, "Patient/" + patient);
    const inContext = () => validId(patient) && validId(order.id) && order.resourceType === "ServiceRequest"
      && belongs(order.subject) && client.patient.id === patient && target === "ServiceRequest/" + order.id;

    add(details, "p", "Source · SMART sandbox. Only directly linked records are shown.").className = "flow-source";
    const rows = add(details, "dl");
    const note = add(details, "p");
    note.className = "flow-note";
    note.setAttribute("role", "status");
    const refresh = add(details, "button", "Check for updates");
    refresh.type = "button";
    refresh.className = "flow-secondary";
    add(diagnostics, "p", "SMART sandbox").className = "flow-source";
    const reports = add(diagnostics, "div");
    reports.setAttribute("aria-live", "polite");

    // Reuse authorized Observation data. Never follow untrusted result, document
    // or attachment URLs, or associate a document by date or patient alone.
    function resultsOf(report) {
      if (!Array.isArray(observations) || !Array.isArray(report.result)) return [];
      return observations.filter(o => o?.resourceType === "Observation" && validId(o.id)
        && ["final", "amended", "corrected"].includes(o.status) && belongs(o.subject)
        && report.result.some(ref => matches(ref, "Observation/" + o.id))
        && (!o.basedOn?.length || o.basedOn.some(ref => matches(ref, target))));
    }
    function showReport(parent, report) {
      const item = add(parent, "div");
      item.className = "flow-report";
      const name = codeText(report.code) || "Diagnostic report";
      const status = report.status[0].toUpperCase() + report.status.slice(1);
      const category = (report.category || []).map(categoryName).filter(Boolean).join(", ");
      add(item, "strong", name);
      add(item, "p", [category, dateLabel(report), status].filter(Boolean).join(" · "));
      if (["registered", "cancelled"].includes(report.status)) return;

      const view = add(item, "details");
      const toggle = add(view, "summary", "View report");
      toggle.setAttribute("aria-label", "View report — " + name);
      const conclusion = report.conclusion || (report.conclusionCode || []).map(codeText).filter(Boolean).join(", ");
      if (conclusion) add(view, "p", conclusion);
      const results = resultsOf(report);
      if (results.length) {
        add(view, "strong", "Linked results");
        const list = add(view, "ul");
        for (const o of results) add(list, "li", (codeText(o.code) || "Result") + " · " + reading(o));
      } else if (!conclusion) {
        add(view, "p", "Report details are unavailable from this search.");
      }
    }
    async function read(type, field) {
      if (!inContext()) throw Error();
      const task = type === "Task";
      const doc = type === "DocumentReference";
      const qualifier = doc ? "related" : task ? "focus" : "based-on";
      const fields = ["status", field, doc ? "context" : task ? "focus" : "basedOn"];
      if (type === "Appointment") fields.push("start");
      if (doc) fields.push("type", "date", "docStatus", "securityLabel", "meta");
      if (type === "DiagnosticReport") {
        fields.push("code", "category", "effective", "issued", "conclusion", "conclusionCode", "result");
      }
      const params = new URLSearchParams({
        patient, [qualifier]: target, _count: "20", _elements: fields.join(",")
      });
      if (doc) {
        params.set("type","http://loinc.org|11488-4");
        params.set("status","current");
      }
      const bundle = await client.request(type + "?" + params, {pageLimit:1});
      if (!inContext() || bundle?.resourceType !== "Bundle" || bundle.type !== "searchset"
          || !Array.isArray(bundle.entry ?? []) || !Array.isArray(bundle.link ?? [])) throw Error();
      const entries = bundle.entry ?? [];
      // Only fetch one page per search. A truncated page cannot establish absence.
      let partial = bundle.link?.some(l => l.relation === "next") || bundle.total > entries.length;
      const records = [];
      for (const item of entries) {
        if (item.search?.mode === "include") continue;
        const r = item.resource;
        if (r?.resourceType !== type || typeof r.status !== "string"
            || !/^[a-zA-Z-]{1,40}$/.test(r.status)) throw Error();
        const samePatient = type === "Appointment"
          ? r.participant?.some(person => belongs(person.actor)) : belongs(r[field]);
        const linked = doc ? r.context?.related?.some(ref => matches(ref, target))
          : task ? matches(r.focus, target) : r.basedOn?.some(ref => matches(ref, target));
        if (!samePatient || !linked || r.status === "entered-in-error") {
          partial = true;
          continue;
        }
        records.push(r);
      }
      const states = new Set(records.map(r => r.status));
      if (partial) states.add("Incomplete results");
      return {records, partial, status:[...states].join(" · ") || "No direct match"};
    }
    // Request only consultation-note metadata on demand. Never follow attachment
    // links, display a draft or infer delivery from a finalized document.
    if (documents) {
      const control = add(documents, "button", "Check consultation documents");
      control.className = "flow-secondary";
      control.type = "button";
      const notes = add(documents, "div");
      notes.setAttribute("role", "status");
      control.onclick = async () => {
        if (control.disabled) return;
        control.disabled = true;
        notes.textContent = "Checking the SMART sandbox…";
        try {
          const {records, partial} = await read("DocumentReference","subject");
          const visible = records.filter(doc =>
            doc.status === "current" && ["final","amended"].includes(doc.docStatus) &&
            !doc.securityLabel?.length && !doc.meta?.security?.length &&
            doc.type?.coding?.some(c => c.system === "http://loinc.org" && c.code === "11488-4"));
          notes.replaceChildren();
          add(notes,"p","SMART sandbox · Document metadata only").className = "flow-source";
          for (const doc of visible) {
            add(notes,"p",["Consultation note",doc.docStatus,day(doc.date)].join(" · "));
          }
          if (partial) add(notes,"p","Incomplete results. Some documents may be missing.");
          else if (!visible.length) add(notes,"p","No directly linked final consultation note to display.");
        } catch {
          notes.textContent = "Consultation documents could not be checked.";
        } finally {
          control.disabled = false;
        }
      };
    }
    async function checkRow(type, label, field) {
      add(rows, "dt", label);
      const cell = add(rows, "dd", "Checking…");
      try {
        const {records, partial, status} = await read(type, field);
        if (type === "Appointment" && records.length) {
          cell.replaceChildren();
          for (const record of records) add(cell, "div", appointmentLabel(record));
          if (partial) add(cell, "div", "Incomplete results");
          return;
        }
        cell.textContent = status;
        if (type !== "DiagnosticReport") return;
        reports.replaceChildren();
        records.sort((a, b) => reportTime(b) - reportTime(a));
        for (const report of records) showReport(reports, report);
        if (partial) {
          add(reports, "p", "Incomplete results. Some reports may be missing.").className = "flow-note";
        } else if (!records.length) {
          add(reports, "p", "No diagnostic reports have been found for this referral yet.").className = "flow-empty";
        }
      } catch (e) {
        cell.textContent = [401,403].includes(e?.status ?? e?.statusCode)
          ? "Access unavailable" : "Could not check";
        if (type === "DiagnosticReport") reports.textContent = "Unable to check diagnostic reports.";
      }
    }

    let loading = false;
    async function check() {
      if (loading) return;
      loading = true;
      refresh.disabled = true;
      note.textContent = "Checking this referral…";
      reports.textContent = "Checking for reports…";
      rows.replaceChildren();
      await Promise.all(searches.map(args => checkRow(...args)));
      note.textContent = "Specialist report receipt is unconfirmed. Updates may exist outside this search.";
      refresh.disabled = false;
      loading = false;
    }
    const load = () => { if (!rows.childElementCount) return check(); };
    details.addEventListener("toggle", () => { if (details.open) load(); });
    refresh.onclick = check;
    return load;
  }

  return {attach};
})();
