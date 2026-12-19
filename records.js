// Retrieves read-only clinical records from the SMART on FHIR R4 endpoint for reference.
window.LoopdRecords = (() => {
  function codeLabel(concept) {
    if (!concept) return "Clinical record";
    if (concept.text) return concept.text;
    const coding = Array.isArray(concept.coding) ? concept.coding[0] : null;
    return coding?.display || coding?.code || "Clinical record";
  }

  function formatDate(raw) {
    if (!raw) return "";
    const parsed = new Date(raw);
    if (Number.isNaN(parsed.getTime())) return String(raw).slice(0, 10);
    return parsed.toLocaleDateString("en-US", {
      month: "short",
      day: "numeric",
      year: "numeric"
    });
  }

  function normalizeBundle(bundle, category) {
    const entries = Array.isArray(bundle?.entry) ? bundle.entry : [];
    return entries
      .map((item) => item.resource)
      .filter(Boolean)
      .map((res) => ({
        id: res.id || "",
        category,
        title: codeLabel(res.code || res.type),
        status: res.status || "unknown",
        date: formatDate(res.effectiveDateTime || res.issued || res.date),
        summary: res.conclusion || res.valueString || ""
      }));
  }

  async function fetchRecent(client) {
    if (!client || typeof client.request !== "function") return [];

    const queries = [
      { path: "DiagnosticReport?_count=10&_sort=-date", label: "Diagnostic Report" },
      { path: "DocumentReference?_count=10&_sort=-date", label: "Clinical Document" }
    ];

    const results = [];
    for (const q of queries) {
      try {
        const bundle = await client.request(q.path);
        results.push(...normalizeBundle(bundle, q.label));
      } catch (_err) {
        // Ignore unavailable resource scopes gracefully
      }
    }
    return results;
  }

  return {
    fetchRecent,
    formatDate
  };
})();
