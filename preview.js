function addIntake(person, patient) {
  const current = item => item.use !== "old" &&
    (!item.period?.start || Date.parse(item.period.start) <= Date.now()) &&
    (!item.period?.end || Date.parse(item.period.end) >= Date.now());

  const phone = patient.telecom?.find(t =>
    t.system === "phone" && t.value?.trim() && current(t));
  if (phone) person.telecom = [{system:"phone", value:phone.value.trim()}];

  const a = patient.address?.find(x => current(x) &&
    (x.line?.some(Boolean) || x.text?.trim() || x.city || x.postalCode));
  if (!a) return;
  const {line, city, state, postalCode, country} = a;
  const address = {city, state, postalCode, country};
  if (line?.some(Boolean)) address.line = line.filter(Boolean);
  else if (a.text?.trim()) address.text = a.text.trim();
  person.address = [address];
}

function makeDraft(patient, order, mode, base) {
  const ref = "Patient/" + patient.id;
  const subject = order.subject?.reference;
  if (!["order","intake"].includes(mode) || !patient.id ||
      (subject !== ref && subject !== new URL(ref, base).href) ||
      order.status !== "active" || order.intent !== "order" ||
      order.doNotPerform || !isSpecialistReferral(order)) return null;

  const name = formatName(patient).trim();
  if (!name || name === "Name not recorded" ||
      !/^\d{4}-\d\d-\d\d$/.test(patient.birthDate)) return null;

  const title = codeText(order.code).trim();
  const labels = (name + " " + title).toLowerCase();
  const hasStreet = patient.address?.some(a =>
    [a.text, ...(a.line || [])].some(s => s?.trim() &&
      labels.includes(s.trim().toLowerCase())));
  if (!title || hasStreet || /@|\d[\d ().+-]{5,}\d/.test(labels)) return null;

  const person = {
    resourceType:"Patient", name:[{text:name}], birthDate:patient.birthDate
  };
  if (mode === "intake") addIntake(person, patient);

  const link = "urn:uuid:" + crypto.randomUUID();
  const {system, code} = order.code.coding.find(c =>
    isSpecialistReferral({code:{coding:[c]}}));
  const request = {
    resourceType:"ServiceRequest", id:order.id, meta:{source:base.origin},
    status:order.status, intent:order.intent, priority:order.priority,
    authoredOn:order.authoredOn?.split("T")[0],
    code:{text:title, coding:[{system, code}]},
    subject:{reference:link}
  };
  const tag = {system:"https://amrobnsn1.github.io/Loopd/share-mode", code:mode};
  return {resourceType:"Bundle", type:"collection", meta:{tag:[tag]}, entry:[
    {fullUrl:link, resource:person},
    {fullUrl:"urn:uuid:" + crypto.randomUUID(), resource:request}
  ]};
}

function drawPreview(panel, json) {
  const bundle = JSON.parse(json);
  const [p, r] = bundle.entry.map(e => e.resource);
  const intake = bundle.meta.tag[0].code === "intake";
  add(panel, "p", "Preview only · Nothing has been shared").className = "kind";
  add(panel, "h3", intake ? "Order and intake information" : "Order only");
  const dl = add(panel, "dl");
  function field(label, value) {
    add(dl, "dt", label);
    add(dl, "dd", value || "Unavailable · omitted");
  }
  field("Patient", p.name[0].text);
  field("Date of birth", p.birthDate);
  if (intake) {
    field("Phone", p.telecom?.[0].value);
    const a = p.address?.[0];
    field("Address", a && [a.text || a.line?.join(", "), a.city, a.state,
      a.postalCode, a.country].filter(Boolean).join(", "));
  }
  field("Referral", r.code.text);
  field("SNOMED CT", r.code.coding[0].code);
  field("Order ID", r.id);
  field("Intent", r.intent);
  field("Order date", r.authoredOn);
  field("Status", r.status);
  field("Priority", r.priority);
  field("Source", r.meta.source);
  const details = add(panel, "details");
  add(details, "summary", "View exact FHIR data");
  add(details, "pre", json).id = "preview-data";
}

function bindPreview(choices, patient, order, base) {
  const panel = document.getElementById("share-preview");
  function clear() {
    panel.hidden = true;
    panel.replaceChildren();
  }
  clear();
  choices.onchange = () => {
    clear();
    const mode = choices.querySelector("input:checked")?.value;
    if (!order || choices.disabled || !mode) return;
    try {
      const draft = makeDraft(patient, order, mode, base);
      if (!draft) {
        panel.textContent = "Check the patient name, full birth date and referral. No preview was created.";
      } else {
        const json = JSON.stringify(draft, null, 2);
        drawPreview(panel, json);
               const check = add(panel, "button", "Check encryption");
        check.type = "button";
        check.className = "pick-referral";
        const note = add(panel, "p");
        note.setAttribute("role", "status");

        check.onclick = async () => {
          check.disabled = true;
          note.textContent = "Checking this preview…";
          try {
            const jose = await import("https://cdn.jsdelivr.net/npm/jose@6.3.1/+esm");
            const key = crypto.getRandomValues(new Uint8Array(32));
            const bytes = new TextEncoder().encode(json);
            const token = await new jose.CompactEncrypt(bytes)
              .setProtectedHeader({alg:"dir", enc:"A256GCM", cty:"application/fhir+json"})
              .encrypt(key);
            const result = await jose.compactDecrypt(token, key);
            if (!check.isConnected) return;
            if (new TextDecoder().decode(result.plaintext) !== json) throw Error();
            check.textContent = "✓ Encryption verified";
            note.textContent = "Exact match. No referral data was uploaded.";
            if (typeof offerQr === "function") offerQr(panel, json, key, token);
          } catch {
            check.disabled = false;
            check.textContent = "Check encryption";
            note.textContent = "Check failed. Refresh Loopd and try again.";
          }
        }; 
      }
    } catch {
      panel.textContent = "Preview unavailable. Nothing has been shared.";
    }
    panel.hidden = false;
    panel.scrollIntoView({block:"nearest"});
  };
}
