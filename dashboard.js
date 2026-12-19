function add(parent, tag, text) {
  const el = document.createElement(tag);
  el.textContent = text ?? "";
  parent.append(el);
  return el;
}
const box = id => document.getElementById(id);
const statusOf = r => r.clinicalStatus?.coding?.[0]?.code || r.status || "Status unavailable";

function historyList(id, rows, label) {
  const panel = box(id);
  const heading = panel.querySelector("summary");
  const items = rows?.filter(r => statusOf(r) !== "entered-in-error"
    && r.verificationStatus?.coding?.[0]?.code !== "entered-in-error");
  const note = add(heading, "small");
  if (!items) { note.textContent = "Unable to load records"; return; }
  if (!items.length) {
    note.textContent = id === "allergies" ? "No allergy records returned" : "No records returned";
    return;
  }
  const counts = new Map();
  items.sort((a,b) => Number(statusOf(b)==="active") - Number(statusOf(a)==="active"));
  for (const r of items) {
    const state = statusOf(r);
    counts.set(state, (counts.get(state) || 0) + 1);
    const p = add(panel, "p", label(r) || "Name unavailable");
    const date = r.authoredOn || r.onsetDateTime || r.recordedDate;
    const prefix = r.authoredOn ? "Ordered " : r.onsetDateTime ? "Onset " : "Recorded ";
    const check = r.verificationStatus?.coding?.[0]?.code;
    add(p, "small", [state, check, date && prefix + day(date)].filter(Boolean).join(" · "));
  }
  note.textContent = [...counts].map(([s,n]) => n + " " + s).join(" · ");
}

function day(value) {
  if (!value) return "Date unavailable";
  const d = value.split("T")[0];
  if (!/^\d{4}-\d\d-\d\d$/.test(d)) return d;
  return new Date(d + "T00:00:00Z").toLocaleDateString("en-US",
    {year:"numeric", month:"short", day:"numeric", timeZone:"UTC"});
}
function groups(rows, vaccine) {
  const map = new Map();
  for (const r of rows) {
    const code = vaccine ? r.vaccineCode : r.code;
    const codes = code?.coding || [];
    const c = codes.find(x => x.system === (vaccine
      ? "http://hl7.org/fhir/sid/cvx" : "http://loinc.org")) || codes[0];
    const date = vaccine ? r.occurrenceDateTime : r.effectiveDateTime || r.effectivePeriod?.start;
    const time = date?.length >= 10 ? Date.parse(date) : NaN;
    const key = c?.system && c.code && Number.isFinite(time)
      ? c.system + "|" + c.code : r.id;
    if (!map.has(key)) map.set(key, []);
    map.get(key).push({r, date, time, name:codeText(code) || "Name unavailable"});
  }
  const rank = x => Number.isFinite(x.time) ? x.time : -Infinity;
  const newest = (a,b) => rank(b) - rank(a);
  return [...map.values()].map(g => g.sort(newest)).sort((a,b) => newest(a[0],b[0]));
}
function vaccines(rows) {
  const panel = box("immunizations");
  if (!rows) return add(panel, "p", "Unable to load immunizations");
  const doses = groups(rows.filter(r => r.status === "completed"), true);
  if (!doses.length) add(panel, "p", "No completed doses returned");
  for (const g of doses) {
    const {r, name, date} = g[0];
    const cvx = r.vaccineCode?.coding?.find(c => c.system === "http://hl7.org/fhir/sid/cvx");
    const title = cvx?.code === "140" ? "Seasonal flu vaccine"
      : cvx?.code === "113" ? "Tetanus and diphtheria (Td)" : name;
    const p = add(panel, "p", title);
    add(p, "small", day(date)).className = "history";
    if (g.length > 1) {
      const d = add(panel, "details");
      add(d, "summary", "History · " + (g.length - 1) + " earlier");
      g.slice(1).forEach(x => add(d, "p", day(x.date)));
    }
  }
}

function loincCode(r) {
  return r.code?.coding?.find(c => c.system === "http://loinc.org")?.code;
}
function reading(r) {
  const q = r.valueQuantity;
  const bp = code => r.component?.find(p => loincCode(p) === code)?.valueQuantity;
  const top = bp("8480-6"), bottom = bp("8462-4");
  const pressure = v => v?.code === "mm[Hg]" && !v.comparator && Number.isFinite(v.value);
  if (pressure(top) && pressure(bottom))
    return Math.round(top.value) + "/" + Math.round(bottom.value) + " mmHg";
  if (Number.isFinite(q?.value)) {
    const code = loincCode(r);
    const digits = ["29463-7","8302-2","72514-3","39156-5"].includes(code) ? 1 : 2;
    const unit = code === "72514-3" ? "/ 10" : q.unit || q.code || "";
    const n = Math.abs(q.value) < 1 ? Number(q.value.toPrecision(3)) : q.value.toFixed(digits);
    return (q.comparator || "") + n + " " + (unit === "kg/m2" ? "kg/m²" : unit);
  }
  return codeText(r.valueCodeableConcept) || r.valueString
    || String(r.valueBoolean ?? r.valueInteger ?? "Value unavailable");
}
  function showResults(rows) {
  const panel = box("results"), more = box("more"), sort = box("sort");
  const list = groups(rows?.filter(r => ["final","amended","corrected"].includes(r.status)) || [], false);
  if (!list.length) {
    sort.disabled = true;
    return add(panel, "p", rows ? "No finalized results returned" : "Unable to load results");
  }
  const names = {"72514-3":"Pain score","72166-2":"Smoking status",
    "29463-7":"Weight","8302-2":"Height","39156-5":"Body mass index"};
  let all = false;
  function render() {
    panel.replaceChildren();
    const old = sort.value === "old";
    const dated = list.filter(g => Number.isFinite(g[0].time));
    const view = old ? dated.reverse().concat(list.slice(dated.length)) : list;
    for (const g of view.slice(0, all ? list.length : 6)) {
      const x = g[0];
      const d = add(panel, "details");
            const codings = x.r.code?.coding || [];
      const testCode = loincCode(x.r) || codings.find(c => c.code)?.code;

      const testName = names[loincCode(x.r)] ||
        [x.r.code?.text, ...codings.map(c => c.display)]
          .map(value => value?.trim())
          .find(value => value && !/^\d+$/.test(value));

      const s = add(d, "summary", testName || "Test name unavailable");

      if (!testName && testCode) {
        add(s, "small", "Code " + testCode);
      }
      add(s, "strong", reading(x.r));
      add(s, "small", day(x.date));
      add(s, "small", "History · " + g.length).className = "history";
      for (const item of old ? [...g].reverse() : g)
        add(d, "p", day(item.date) + " · " + reading(item.r));
    }
    more.hidden = list.length <= 6;
    more.textContent = all ? "Show fewer tests" : "Show " + (list.length - 6) + " more tests";
    more.setAttribute("aria-expanded", String(all));
  }
  more.onclick = () => { all = !all; render(); };
  sort.onchange = render;
  render();
}
  async function readAll(client, type) {
  try {
    const base = new URL(client.getState("serverUrl").replace(/\/+$/, "") + "/");
    const id = client.patient.id, ref = "Patient/" + id;
    const records = new Map(), seen = new Set();
    let page = new URL(type + "?patient=" + encodeURIComponent(id) + "&_count=100", base);
    while (page) {
           if (page.origin !== base.origin || !(page.pathname + "/").startsWith(base.pathname)
          || seen.has(page.href) || seen.size >= 100) return null;
      seen.add(page.href);
      const b = await client.request(page.href, {pageLimit:1});
      if (b?.resourceType !== "Bundle" || b.type !== "searchset") return null;
      for (const e of b.entry || []) {
        const r = e.resource;
        const who = (r?.subject || r?.patient)?.reference;
        if (r?.resourceType !== type || !r.id ||
            (who !== ref && who !== new URL(ref,base).href)) return null;
        records.set(r.id,r);
      }
      const next = b.link?.find(l => l.relation === "next");
      if (next && !next.url) return null;
      if (!next && b.total > records.size) return null;
      page = next ? new URL(next.url,page) : null;
    }
    return [...records.values()];
  } catch { return null; }
}



