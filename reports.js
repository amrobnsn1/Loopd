// Synthetic forms only. Keep the sample document local and accept no uploads.
window.LoopdReports = (() => {
  const categories = ["Laboratory", "Imaging", "Pathology", "Cardiology", "Other diagnostic testing"];
  const statuses = ["Pending", "Preliminary", "Final", "Amended", "Cancelled"];
  const sample = "Sample testing note (synthetic)";
  const sampleText = "Loopd training document. This fictional note demonstrates how a test report can accompany a referral. It contains no patient record.";
  const diagnostics = [
    {key:"name", label:"Report name", required:true},
    {key:"category", label:"Report category", choices:categories, required:true},
    {key:"date", label:"Test date", type:"date"},
    {key:"facility", label:"Reporting facility"},
    {key:"provider", label:"Ordering provider"},
    {key:"status", label:"Report status", choices:statuses, required:true},
    {key:"findings", label:"Findings", type:"textarea"},
    {key:"impression", label:"Impression or conclusion", type:"textarea"},
    {key:"attachment", label:"Sample report attachment", choices:[sample], wide:true}
  ];
  const specialist = [
    {key:"date", label:"Consultation date", type:"date", required:true},
    {key:"specialist", label:"Specialist name", required:true},
    {key:"specialty", label:"Specialty", required:true},
    {key:"facility", label:"Facility"},
    {key:"findings", label:"Clinical findings", type:"textarea"},
    {key:"assessment", label:"Assessment", type:"textarea", required:true},
    {key:"recommendations", label:"Recommendations", type:"textarea"},
    {key:"treatment", label:"Treatment plan", type:"textarea"},
    {key:"followUp", label:"Follow-up instructions", type:"textarea"},
    {key:"followDate", label:"Follow-up date", type:"date"},
    {key:"visible", label:"Visible to patient", type:"checkbox", wide:true}
  ];

  function limit(field) {
    return field.type === "textarea" ? 1600 : 140;
  }
  function isDay(value) {
    if (!/^[1-9]\d{3}-\d\d-\d\d$/.test(value)) return false;
    const day = new Date(value + "T00:00:00Z");
    return Number.isFinite(day.getTime()) && day.toISOString().slice(0, 10) === value;
  }
  function displayDay(value) {
    return new Date(value + "T00:00:00Z").toLocaleDateString("en-US",
      {year:"numeric", month:"short", day:"numeric", timeZone:"UTC"});
  }
  // Run the same checks on form submission and on messages from the other tab.
  function check(fields, value, draft = false) {
    if (!value || typeof value !== "object" || Array.isArray(value) ||
        Object.keys(value).length !== fields.length) return "Check the report fields.";
    for (const field of fields) {
      const item = value[field.key];
      if (field.type === "checkbox") {
        if (typeof item !== "boolean") return "Choose who can view the report.";
        continue;
      }
      if (typeof item !== "string" || item.length > limit(field) || item !== item.trim() ||
          (!draft && field.required && !item) ||
          (item && field.type === "date" && !isDay(item)) ||
          (item && field.choices && !field.choices.includes(item))) {
        return "Check the field “" + field.label + "”.";
      }
    }
    if (!draft && fields === specialist && value.followDate && value.followDate < value.date) {
      return "Choose a follow-up date on or after the consultation.";
    }
    return "";
  }
  const validDiagnostic = value => !check(diagnostics, value);
  const validSpecialist = value => !check(specialist, value);

  function add(parent, tag, text, css) {
    const el = document.createElement(tag);
    if (text) el.textContent = text;
    if (css) el.className = css;
    parent.append(el);
    return el;
  }

  function input(grid, field, previous) {
    const type = field.type || "text";
    const wide = field.wide || type === "textarea";
    const label = add(grid, "label", "", wide ? "flow-wide" : "");
    const initial = previous?.[field.key];
    if (type === "checkbox") {
      label.classList.add("flow-check");
      const box = add(label, "input");
      box.type = "checkbox";
      box.name = field.key;
      box.checked = initial ?? true;
      add(label, "span", field.label);
      return box;
    }
    const caption = add(label, "span", field.label);
    if (field.required) add(caption, "span", " *").setAttribute("aria-hidden", "true");
    const node = add(label, field.choices ? "select" : type === "textarea" ? "textarea" : "input");
    node.name = field.key;
    node.setAttribute("aria-label", field.label);
    node.required = !!field.required;
    if (field.choices) {
      add(node, "option", field.required ? "Choose…" : "None").value = "";
      for (const choice of field.choices) add(node, "option", choice).value = choice;
    } else {
      if (type === "textarea") node.rows = 3;
      else node.type = type;
      node.maxLength = limit(field);
      node.spellcheck = false;
    }
    node.value = initial || "";
    return node;
  }
  function editor(parent, fields, previous, onSave, onCancel, onDraft) {
    const form = add(parent, "form", "", "flow-form");
    form.autocomplete = "off";
    const title = fields === specialist ? "Specialist consultation report" : "Diagnostic report";
    form.setAttribute("aria-label", title);
    add(form, "h3", title);
    add(form, "p", "Practice only. Use fictional information. " +
      (onDraft ? "Fields marked * are required to finalize." : "Fields marked * are required. Only the built-in sample can be attached."), "flow-note");
    const grid = add(form, "div", "", "flow-fields");
    const nodes = fields.map(field => input(grid, field, previous));
    const error = add(form, "p", "", "flow-error");
    error.setAttribute("role", "alert");
    const actions = add(form, "div", "", "flow-actions");

    function save(callback, draft) {
      const value = Object.fromEntries(nodes.map(el => [
        el.name, el.type === "checkbox" ? el.checked : el.value.trim()
      ]));
      error.textContent = check(fields, value, draft);
      if (!error.textContent) callback(value);
    }
    // No default form submission. Saving stays inside the practice session.
    form.onsubmit = event => {
      event.preventDefault();
      save(onSave, false);
    };
    if (onDraft) {
      const draft = add(actions, "button", "Save draft", "flow-secondary");
      draft.type = "button";
      draft.onclick = () => save(onDraft, true);
    }
    add(actions, "button", onDraft ? "Finalize report" : "Save diagnostic report").type = "submit";
    const cancel = add(actions, "button", "Cancel", "flow-secondary");
    cancel.type = "button";
    cancel.onclick = () => onCancel();
    nodes[0].focus();
    return form;
  }

  function diagnosticForm(parent, onSave, onCancel) {
    return editor(parent, diagnostics, null, onSave, onCancel);
  }
  function specialistForm(parent, previous, onDraft, onFinalize, onCancel) {
    return editor(parent, specialist, previous, onFinalize, onCancel, onDraft);
  }
  function show(parent, fields, value, title, meta) {
    const details = add(parent, "details", "", "flow-report");
    const summary = add(details, "summary");
    add(summary, "strong", title);
    add(summary, "span", meta);
    const awaiting = ["Pending", "Cancelled"].includes(value.status);
    add(summary, "span", awaiting ? "View test details" : "View report");
    add(details, "p", "Simulated report · Synthetic information only", "flow-note");
    const facts = add(details, "dl");
    for (const field of fields) {
      const text = value[field.key];
      if (!text || field.type === "checkbox") continue;
      add(facts, "dt", field.label);
      const dd = add(facts, "dd", field.type === "date" ? displayDay(text) : text);
      if (field.type === "textarea") dd.style.whiteSpace = "pre-wrap";
      if (field.key === "attachment") add(dd, "p", sampleText);
    }
    return details;
  }

  function showDiagnostic(parent, value) {
    if (!validDiagnostic(value)) return;
    const day = value.date ? displayDay(value.date) : "Date unavailable";
    return show(parent, diagnostics, value, value.name, [value.category, day, value.status].join(" · "));
  }
  function showSpecialist(parent, value) {
    if (!validSpecialist(value)) return;
    return show(parent, specialist, value, value.specialist,
      [value.specialty, displayDay(value.date), "Final"].join(" · "));
  }
  return {diagnosticForm, specialistForm, validDiagnostic, validSpecialist, showDiagnostic, showSpecialist};
})();
