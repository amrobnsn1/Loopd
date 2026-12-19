// Validates and builds diagnostic test results and specialist consultation reports.
window.LoopdReports = (() => {
  const diagnosticTypes = ["Lab", "Imaging", "Procedure", "Other"];

  function clean(text, max) {
    return typeof text === "string" ? text.trim().slice(0, max) : "";
  }

  function validDate(date) {
    return typeof date === "string" && /^\d{4}-\d{2}-\d{2}$/.test(date) &&
      !Number.isNaN(Date.parse(`${date}T12:00:00Z`));
  }

  function validDiagnostic(value) {
    if (!value || typeof value !== "object") return false;
    if (!diagnosticTypes.includes(value.type)) return false;
    if (!clean(value.name, 120)) return false;
    if (!validDate(value.date)) return false;
    if (!clean(value.result, 500)) return false;
    return true;
  }

  function buildDiagnostic(raw) {
    return {
      type: diagnosticTypes.includes(raw.type) ? raw.type : "Other",
      name: clean(raw.name, 120),
      date: clean(raw.date, 10),
      result: clean(raw.result, 500)
    };
  }

  function validSpecialist(value) {
    if (!value || typeof value !== "object") return false;
    if (!clean(value.author, 120)) return false;
    if (!validDate(value.date)) return false;
    if (!clean(value.assessment, 800)) return false;
    if (!clean(value.plan, 800)) return false;
    if (value.visible !== true) return false;
    return true;
  }

  function buildSpecialist(raw) {
    return {
      author: clean(raw.author, 120),
      date: clean(raw.date, 10),
      assessment: clean(raw.assessment, 800),
      plan: clean(raw.plan, 800),
      visible: true
    };
  }

  return {
    diagnosticTypes,
    validDiagnostic,
    buildDiagnostic,
    validSpecialist,
    buildSpecialist
  };
})();
