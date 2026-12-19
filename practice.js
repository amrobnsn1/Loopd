// Training only. These messages stay in this browser and contain no chart fields.
const LoopdPractice = (() => {
  const paths = {
    start:["received"], received:["accepted","info","declined"],
    info:["accepted","declined"], accepted:["booked"], booked:["visit"],
    visit:["sent"], sent:["confirmed"], declined:[], confirmed:[]
  };
  const labels = {
    received:"Referral acknowledged", info:"More information requested",
    accepted:"Referral accepted", declined:"Referral declined",
    booked:"Appointment scheduled", visit:"Visit completed",
    sent:"Demo report sent", confirmed:"Referring office confirmed demo report receipt"
  };
  const actions = {
    received:"Acknowledge referral", info:"Request information",
    accepted:"Accept referral", declined:"Decline referral",
    booked:"Mark appointment scheduled", visit:"Mark visit completed",
    sent:"Send sample report"
  };
  const sample = "Training report only. This simulated consultation is complete. No clinical findings are included.";
  function el(parent, tag, text) {
    const node = document.createElement(tag);
    node.textContent = text || "";
    parent.append(node);
    return node;
  }
  function box(parent, title) {
    const b = el(parent, "aside");
    b.style.cssText = "background:#eff8ff;border:1px solid #bcd4e4;border-radius:14px;padding:1rem;margin:1rem 0;color:#123b5d;text-align:left;overflow-wrap:anywhere";
    el(b, "strong", title);
    const desc = el(b, "p", "Simulation only · Same browser · No clinical record changes");
    desc.style.cssText = "margin:.4rem 0 .8rem;font-size:.93rem;color:#375970";
    return b;
  }
  function action(parent, text, fn) {
    const b = el(parent, "button", text);
    b.type = "button";
    b.style.cssText = "background:#006b60;color:white;padding:.7rem 1rem;margin:.3rem .4rem .3rem 0;border:0;border-radius:.6rem;font:inherit;cursor:pointer";
    b.onclick = fn;
    return b;
  }
    function connect(node, id, handler, done) {
    if (!/^urn:uuid:[a-f0-9-]{36}$/i.test(id)) throw Error();
    const bus = new BroadcastChannel("loopd-practice-" + id);
    let active = true;
    function send(data) { if (active) bus.postMessage(data); }
    const watch = new MutationObserver(() => { if (!node.isConnected) close(); });
    function close() {
      if (!active) return;
      active = false;
      watch.disconnect();
      removeEventListener("pagehide", close);
      if (done) done(bus);
      bus.close();
    }
    watch.observe(document.body, {subtree:true,childList:true});
    addEventListener("pagehide", close);
    bus.onmessage = e => {
      if (!node.isConnected) return close();
      handler(e.data || {}, send, close);
    };
    return {send,close};
  }
    function watch(output, json, exp) {
    const id = JSON.parse(json).entry[1].fullUrl;
    const panel = box(output,"Practice timeline · Patient view");
    const list = el(panel,"ol");
    list.style.cssText = "margin:.6rem 0;padding-left:1.6rem";
    const status = el(panel,"p","Use Open in a new tab above to practice with both offices.");
    status.setAttribute("role","status");
    let stage = "start";
    const history = [];
    connect(panel,id,(msg,send,close) => {
      if (Date.now() >= exp * 1000) return close();
      if (msg.join === "clinic" || msg.join === "referrer") {
        send({stage});
        return;
      }
      if (!paths[stage].includes(msg.step)) return;
      if (msg.role !== (msg.step === "confirmed" ? "referrer" : "clinic")) return;
      stage = msg.step;
      history.push(stage);
      list.replaceChildren();
      for (const step of history) {
        const row = el(list,"li",labels[step]);
        row.style.cssText = "padding:.3rem;color:#123b5d";
        if (step === stage) row.style.fontWeight = "700";
      }
      status.textContent = stage === "confirmed" ? "Practice complete. No real report receipt has been verified."
        : stage === "declined" ? "This practice referral was declined."
        : stage === "sent" ? "Waiting for the referring office demo."
        : "Report receipt is still unconfirmed.";
      send({stage});
    },bus => bus.postMessage({stop:true}));
  }
    function office(parent,id,role) {
    const panel = box(parent,role === "clinic" ? "Receiving office · Practice" : "Referring office · Practice");
    if (role === "clinic") panel.hidden = true;
    const controls = el(panel,"div");
    function ended() {
      controls.replaceChildren();
      el(controls,"p","No active practice session. Start from the original patient tab.");
    }
    let last;
    const channel = connect(panel,id,(msg,send,close) => {
      if (msg.stop) { ended(); close(); return; }
      if (!Object.hasOwn(paths,msg.stage) || msg.stage === last) return;
      last = msg.stage;
      panel.hidden = false;
      controls.replaceChildren();
      if (last !== "start") el(controls,"p",labels[last]);
      if (role === "referrer") {
        if (last === "sent") {
          el(controls,"p",sample);
          action(controls,"Confirm demo report receipt",() => send({role,step:"confirmed"}));
        } else if (last !== "confirmed") el(controls,"p","No sample report awaiting review.");
        return;
      }
      if (last === "visit") el(controls,"p",sample);
      if (last === "sent") {
        const a = el(controls,"a","Open referring office demo ↗");
        a.href = "./office.html#" + id;
        a.target = "_blank";
        a.rel = "noopener noreferrer";
        return;
      }
      for (const step of paths[last]) {
        action(controls,actions[step],() => send({role,step}));
      }
    });
    channel.send({join:role});
    setTimeout(() => { if (!last) { ended(); channel.close(); } },5000);
  }
  function safe(fn) {
    return (...args) => {
      try { if ("BroadcastChannel" in window) fn(...args); }
      catch { /* Keep the original referral screen usable. */ }
    };
  }
  return {watch:safe(watch), office:safe(office)};
})();
