// Practice only. No real bookings or persistent storage.
window.LoopdAppointments = (() => {
  const commonZones = {
    "America/New_York": "Eastern time (New York)",
    "America/Chicago": "Central time (Chicago)",
    "America/Denver": "Mountain time (Denver)",
    "America/Phoenix": "Arizona time (Phoenix)",
    "America/Los_Angeles": "Pacific time (Los Angeles)",
    "America/Anchorage": "Alaska time (Anchorage)",
    "Pacific/Honolulu": "Hawaii time (Honolulu)",
    UTC: "UTC"
  };

  const zones = new Set([
    ...Object.keys(commonZones),
    ...(Intl.supportedValuesOf?.("timeZone") || [])
  ]);

  const types = ["In-person", "Telehealth"];

  const limits = {
    provider:100,
    facility:120,
    address:240,
    phone:40,
    url:240,
    instructions:650
  };

  const fields = [
    "date", "time", "zone", "type",
    ...Object.keys(limits)
  ];

  function resolve(value) {
    const {date, time, zone} = value;
    const wall = Date.parse(date + "T" + time + ":00Z");

    if (!/^\d{4}-\d\d-\d\d$/.test(date) ||
        !/^([01]\d|2[0-3]):[0-5]\d$/.test(time) ||
        !Number.isFinite(wall) ||
        new Date(wall).toISOString().slice(0,16) !== date + "T" + time) {
      return {error:"Enter a valid appointment date and time."};
    }

    if (!zones.has(zone)) {
      return {error:"Choose a time zone."};
    }

    const clock = new Intl.DateTimeFormat("en-GB", {
      timeZone:zone,
      year:"numeric",
      month:"numeric",
      day:"numeric",
      hour:"numeric",
      minute:"numeric",
      hourCycle:"h23"
    });

    function local(ms) {
      const parts = Object.fromEntries(
        clock.formatToParts(ms).map(p => [p.type, Number(p.value)])
      );

      return Date.UTC(
        parts.year, parts.month - 1, parts.day,
        parts.hour, parts.minute
      );
    }
        const matches = new Set();

    for (const sample of [wall - 86400000, wall + 86400000]) {
      const candidate = wall - (local(sample) - sample);
      if (local(candidate) === wall) matches.add(candidate);
    }

    if (!matches.size) {
      return {error:"The clock skips this time in the selected zone. Choose a different time."};
    }

    if (matches.size > 1) {
      return {error:"The clock repeats this time in the selected zone. Choose a different time."};
    }

    return {ms:matches.values().next().value};
  }

  function instant(value) {
    return resolve(value).ms ?? NaN;
  }

  function when(value) {
    const ms = instant(value);

    if (!Number.isFinite(ms)) {
      return "Date or time unavailable";
    }

    return new Intl.DateTimeFormat("en-US", {
      timeZone:value.zone,
      month:"long",
      day:"numeric",
      year:"numeric",
      hour:"numeric",
      minute:"2-digit",
      timeZoneName:"short"
    }).format(ms);
  }

  function validate(value) {
    if (!value ||
        fields.some(key => typeof value[key] !== "string") ||
        Object.keys(value).some(key => !fields.includes(key))) {
      return "Check the appointment fields.";
    }

    const {ms, error} = resolve(value);

    if (error) return error;

    if (ms <= Date.now()) {
      return "Choose an appointment in the future in the selected time zone.";
    }

    if (!types.includes(value.type)) {
      return "Choose a visit type.";
    }

    for (const [key, max] of Object.entries(limits)) {
      if (value[key].length > max) {
        return "Shorten the " + key + " field.";
      }
    }

    if (value.type === "Telehealth") {
      const demo = /^https:\/\/(?:[a-z0-9-]+\.)*(?:example\.(?:com|org|net)|[a-z0-9-]+\.(?:test|example))(?:\/[a-z0-9_./-]*)?$/i;

      if (!demo.test(value.url)) {
        return "Use a sample telehealth link such as https://example.com/visit.";
      }
    } else if (value.url) {
      return "In-person appointments cannot include a telehealth link.";
    }

    return "";
  }
    function form(parent, previous, onSave, onCancel) {
    function add(root, tag, text, className) {
      const el = document.createElement(tag);
      if (text) el.textContent = text;
      if (className) el.className = className;
      root.append(el);
      return el;
    }

    const editor = add(parent, "form", "", "flow-form");

    editor.autocomplete = "off";
    editor.spellcheck = false;

    add(editor, "h3",
      previous ? "Reschedule appointment" : "Schedule appointment"
    );

    add(editor, "p",
      "Simulation only. Use fictional details. Fields marked * are required."
    );

    const grid = add(editor, "div", "", "flow-fields");
    const inputs = {};

    function field(name, title, kind, required = false, wide = false) {
      const label = add(grid, "label", title,
        wide ? "flow-wide" : ""
      );

      if (required) {
        add(label, "span", " *").setAttribute("aria-hidden", "true");
      }

      const tag = kind === "textarea" || kind === "select"
        ? kind : "input";

      const input = add(label, tag);

      input.setAttribute("aria-label", title);

      if (tag === "input") input.type = kind;
      if (tag === "textarea") input.rows = 3;

      input.name = name;
      input.required = required;

      if (limits[name]) input.maxLength = limits[name];

      inputs[name] = input;
      return input;
    }

    field("date", "Appointment date", "date", true);
    field("time", "Appointment time", "time", true);

    const zone = field("zone", "Time zone", "select", true);
    zone.add(new Option("Choose a time zone", ""));

    for (const key of zones) {
      zone.add(new Option(
        commonZones[key] || key.replaceAll("_", " "), key
      ));
    }

    const type = field("type", "Visit type", "select", true);
    type.add(new Option("Choose a visit type", ""));

    for (const key of types) {
      type.add(new Option(key, key));
    }

    const url = field("url", "Telehealth link", "url", true, true);

    url.placeholder = "https://example.com/visit";

    field("provider", "Provider name", "text");
    field("facility", "Facility name", "text");
    field("address", "Facility address", "text");
    field("phone", "Phone number", "tel");
    field("instructions", "Patient instructions", "textarea", false, true);

    if (previous) {
      for (const key of fields) {
        inputs[key].value = previous[key];
      }
    }
          function toggleLink() {
      url.disabled = type.value !== "Telehealth";
      url.parentElement.hidden = url.disabled;
    }

    type.onchange = toggleLink;
    toggleLink();

    const error = add(editor, "p", "", "flow-error");
    error.setAttribute("role", "alert");
    error.tabIndex = -1;

    const actions = add(editor, "div", "", "flow-actions");

    add(actions, "button", "Save appointment").type = "submit";

    const cancel = add(actions, "button", "Cancel", "flow-secondary");

    cancel.type = "button";
    cancel.onclick = onCancel;

    editor.onsubmit = event => {
      event.preventDefault();

      const value = Object.fromEntries(
        fields.map(key => [key, inputs[key].value.trim()])
      );

      if (url.disabled) value.url = "";

      error.textContent = validate(value);

      if (error.textContent) error.focus();
      else onSave(value);
    };

    inputs.date.focus();
    return editor;
  }

  function calendar(value) {
    const ms = instant(value);

    if (!Number.isFinite(ms)) return;

    const utc = t => new Date(t).toISOString()
      .replace(/[-:]/g, "")
      .replace(/\.\d{3}Z$/, "Z");

    const text = [
      "BEGIN:VCALENDAR",
      "VERSION:2.0",
      "PRODID:-//Loopd//Practice//EN",
      "BEGIN:VEVENT",
      "UID:" + crypto.randomUUID() + "@loopd.invalid",
      "DTSTAMP:" + utc(Date.now()),
      "DTSTART:" + utc(ms),
      "SUMMARY:Loopd practice - simulated appointment",
      "CLASS:PRIVATE",
      "TRANSP:TRANSPARENT",
      "END:VEVENT",
      "END:VCALENDAR",
      ""
    ].join("\r\n");

    const file = new Blob([text], {
      type:"text/calendar;charset=utf-8"
    });

    const link = document.createElement("a");

    link.href = URL.createObjectURL(file);
    link.download = "loopd-practice.ics";

    document.body.append(link);
    link.click();
    link.remove();

    setTimeout(() => URL.revokeObjectURL(link.href), 1000);
  }

  return {form, validate, instant, when, calendar};
})();
