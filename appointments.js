// Validates and formats appointment details and generates calendar links.
window.LoopdAppointments = (() => {
  const modalities = ["In-person", "Telehealth"];

  function clean(text, max) {
    return typeof text === "string" ? text.trim().slice(0, max) : "";
  }

  function validDate(date) {
    return typeof date === "string" && /^\d{4}-\d{2}-\d{2}$/.test(date) &&
      !Number.isNaN(Date.parse(`${date}T12:00:00Z`));
  }

  function validTime(time) {
    return typeof time === "string" && /^([01]\d|2[0-3]):[0-5]\d$/.test(time);
  }

  function validate(value) {
    if (!value || typeof value !== "object") return "Enter appointment details.";
    if (!validDate(value.date)) return "Choose a valid appointment date.";
    if (!validTime(value.time)) return "Choose a valid appointment time.";
    if (!modalities.includes(value.modality)) return "Choose In-person or Telehealth.";
    if (!clean(value.provider, 120)) return "Enter the specialist or clinic name.";
    if (!clean(value.location, 160)) return "Enter a clinic address or telehealth link.";
    return "";
  }

  function build(raw) {
    return {
      date: clean(raw.date, 10),
      time: clean(raw.time, 5),
      modality: modalities.includes(raw.modality) ? raw.modality : "In-person",
      provider: clean(raw.provider, 120),
      location: clean(raw.location, 160),
      notes: clean(raw.notes, 300)
    };
  }

  function formatDateTime(appt) {
    if (!appt || !validDate(appt.date) || !validTime(appt.time)) return "";
    const dt = new Date(`${appt.date}T${appt.time}:00`);
    return dt.toLocaleString("en-US", {
      weekday: "short",
      month: "short",
      day: "numeric",
      year: "numeric",
      hour: "numeric",
      minute: "2-digit"
    });
  }

  function toICS(appt, title = "Specialist Referral Appointment") {
    const start = `${appt.date.replace(/-/g, "")}T${appt.time.replace(":", "")}00`;
    const [h, m] = appt.time.split(":").map(Number);
    const endHour = String((h + 1) % 24).padStart(2, "0");
    const end = `${appt.date.replace(/-/g, "")}T${endHour}${String(m).padStart(2, "0")}00`;
    const details = [
      `Provider: ${appt.provider}`,
      `Type: ${appt.modality}`,
      appt.notes ? `Notes: ${appt.notes}` : ""
    ].filter(Boolean).join("\\n");

    const lines = [
      "BEGIN:VCALENDAR",
      "VERSION:2.0",
      "PRODID:-//Loopd//Referral Appointment//EN",
      "BEGIN:VEVENT",
      `DTSTART:${start}`,
      `DTEND:${end}`,
      `SUMMARY:${title}`,
      `LOCATION:${appt.location}`,
      `DESCRIPTION:${details}`,
      "END:VEVENT",
      "END:VCALENDAR"
    ];

    return `data:text/calendar;charset=utf-8,${encodeURIComponent(lines.join("\r\n"))}`;
  }

  return {
    modalities,
    validate,
    build,
    formatDateTime,
    toICS
  };
})();
