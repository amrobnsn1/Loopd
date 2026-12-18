// Read-only R4 search. Use only records linked to both the patient and this order.
function addProgress(card, client, order, base) {
  const panel = add(card, "details");
  panel.style.cssText = "margin:1rem 0 0;border-top:1px solid #c3d9e1";
  const title = add(panel, "summary", "Referral progress");
  title.style.cssText = "padding:.8rem 0;color:#006457;font-weight:700;cursor:pointer";
  add(panel, "p", "Source · SMART sandbox. Only directly linked records are shown.");
  const rows = add(panel, "div");
  const note = add(panel, "p");
  note.setAttribute("role", "status");
  const refresh = add(panel, "button", "Check for updates");
  refresh.type = "button";
  refresh.style.cssText = "border:1px solid #006b60;border-radius:.6rem;background:white;color:#006457;width:100%;padding:.7rem;cursor:pointer";
  const patient = client.patient.id;
  const target = "ServiceRequest/" + order.id;
  const types = [
    ["Task", "Referral tasks", "for"],
    ["Appointment", "Appointments", "participant"],
    ["Encounter", "Visits", "subject"],
    ["DiagnosticReport", "Diagnostic reports", "subject"],
    ["Communication", "Messages", "subject"]
  ];
  function matches(ref, path) {
    return ref === path || ref === new URL(path, base).href;
  }
  const belongs = ref => matches(ref?.reference, "Patient/" + patient);
    async function read(type, field) {
    const param = type === "Task" ? "focus" : "based-on";
    const query = new URLSearchParams({
      patient, [param]:target, _count: "20",
      _elements: "status," + field + ",focus,basedOn"
    });
    const b = await client.request(type + "?" + query, {pageLimit:1});
    if (b?.resourceType !== "Bundle" || b.type !== "searchset" ||
        !Array.isArray(b.entry ?? []) || !Array.isArray(b.link ?? [])) throw Error();
    const entries = b.entry ?? [];
    const states = new Set();
    let partial = b.link?.some(l => l.relation === "next") || b.total > entries.length;
    for (const item of entries) {
      const r = item.resource;
      if (item.search?.mode === "include") continue;
      if (r?.resourceType !== type || !r.status) throw Error();
      const samePatient = type === "Appointment"
        ? r.participant?.some(person => belongs(person.actor)) : belongs(r[field]);
      const linked = type === "Task" ? matches(r.focus?.reference, target)
        : r.basedOn?.some(ref => matches(ref.reference, target));
      if (!samePatient || !linked || r.status === "entered-in-error") {
        partial = true;
        continue;
      }
      if (!/^[a-zA-Z-]{1,40}$/.test(r.status)) throw Error();
      states.add(r.status);
    }
    if (partial) states.add("Incomplete results");
    return [...states].join(" · ") || "No direct match";
  }
    async function check() {
    if (refresh.disabled) return;
    refresh.disabled = true;
    note.textContent = "Checking this referral…";
    rows.replaceChildren();
    const dl = add(rows, "dl");
    await Promise.all(types.map(async ([type, label, field]) => {
      add(dl, "dt", label);
      const cell = add(dl, "dd", "Checking…");
      try {
        if (!patient || !belongs(order.subject) || client.patient.id !== patient) throw Error();
        cell.textContent = await read(type, field);
      } catch (e) {
        cell.textContent = [401,403].includes(e?.status ?? e?.statusCode)
          ? "Access unavailable" : "Could not check";
      }
    }));
    note.textContent = "Specialist report receipt is unconfirmed. Updates may exist outside this search.";
    refresh.disabled = false;
  }
  panel.ontoggle = () => { if (panel.open && !rows.childElementCount) check(); };
  refresh.onclick = check;
}
