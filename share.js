// This demo uses the encrypted preview, never the starter IPS.
function offerQr(panel, preview, key, token) {
  const api = "https://api.vaxx.link/api/shl";
  const request = JSON.parse(preview).entry[1].resource;
  const note = panel.querySelector('[role="status"]');
  const badge = panel.querySelector(".kind");
  if (request.meta.source !== "https://launch.smarthealthit.org") {
    note.textContent = "Sharing is limited to the SMART Health IT sandbox.";
    return;
  }
  const warning = add(panel, "p", "Synthetic data only. Approval uploads this encrypted preview to api.vaxx.link. Anyone with the code can open it. Loopd requests a 15-minute link.");
  const approve = add(panel, "button", "Approve and create QR code");
  approve.className = "pick-referral";
  approve.type = "button";
  const state = add(panel, "p");
  state.setAttribute("role", "status");
  const output = add(panel, "div");
  output.style.textAlign = "center";

  async function send(url, options) {
    const response = await fetch(url, {
      credentials:"omit", referrerPolicy:"no-referrer", redirect:"error",
      cache:"no-store", signal:AbortSignal.timeout(15000), ...options
    });
    if (!response.ok) throw Error();
    return response;
  }

  approve.onclick = async () => {
    if (!approve.isConnected || approve.disabled) return;
    if (panel.querySelector("#preview-data")?.textContent !== preview ||
        typeof QRCode !== "function" || typeof drawQr !== "function") {
      state.textContent = "Refresh Loopd and check your preview again.";
      return;
    }
    const controls = document.querySelectorAll("#share-options, #order-list button");
    controls.forEach(node => node.disabled = true);
    approve.disabled = true;
    state.textContent = "Creating your demo link…";
    const exp = Math.floor(Date.now() / 1000) + 900;
    let attempted = false;
    let stop;
    try {
      const created = await send(api, {
        method:"POST", headers:{"Content-Type":"application/json"},
        body:JSON.stringify({exp})
      });
      const {id, managementToken} = await created.json();
      if (typeof id !== "string" || typeof managementToken !== "string" ||
          !/^[A-Za-z0-9_-]{43}$/.test(id) ||
          !/^[A-Za-z0-9_-]{43}$/.test(managementToken)) throw Error();
      const url = api + "/" + id;
      const authorization = "Bearer " + managementToken;
      stop = () => send(url, {method:"DELETE", headers:{authorization}});
      const payload = {url, key:base64url(key), exp, label:"Loopd referral"};
      const viewer = new URL("./receive.html", location.href);
      viewer.hash = "shlink:/" + base64url(JSON.stringify(payload));
      if (!approve.isConnected) throw Error();

      // Draw off screen first. Reveal only after a successful upload.
      output.hidden = true;
      const qr = add(output, "div");
      qr.id = "qr";
      qr.style.cssText = "width:100%;max-width:288px;margin:auto;padding:24px;background:white";
      drawQr(viewer.href);
      qr.removeAttribute("title");
      qr.setAttribute("role", "img");
      qr.setAttribute("aria-label", "QR code for this referral");
      for (const image of qr.querySelectorAll("img,canvas")) {
        image.style.maxWidth = "100%";
        image.style.height = "auto";
        image.style.margin = "auto";
      }
      if (!qr.querySelector("canvas,img")) throw Error();
      attempted = true;
      badge.textContent = "Approved preview";
      note.textContent = "Encryption verified. Uploading the encrypted referral…";
      await send(url + "/file", {
        method:"POST", headers:{"Content-Type":"application/fhir+json", authorization},
        body:token
      });
      if (!approve.isConnected || Date.now() >= exp * 1000) throw Error();
      note.textContent = "Encrypted referral uploaded. Keep the QR code private.";
      approve.hidden = true;
      warning.hidden = true;
      state.textContent = "Scan with your phone. Requested expiry is " +
        new Date(exp * 1000).toLocaleTimeString() + ".";
      const open = add(output, "a", "Open in a new tab");
      open.href = viewer.href;
      open.target = "_blank";
      open.rel = "noopener noreferrer";
      add(output, "p", "Deactivate before switching or clearing. Hiding a code does not revoke it.");
      const end = add(output, "button", "Deactivate link");
      end.type = "button";
      end.className = "pick-referral";
      function finish(text) {
        output.replaceChildren();
        output.hidden = true;
        state.textContent = text;
        note.textContent = "Choose a sharing option again for a new code.";
        stop = null;
      }
      const timer = setTimeout(() => finish("The requested access period ended. Copies may remain."),
        Math.max(0, exp * 1000 - Date.now()));
      end.onclick = async () => {
        end.disabled = true;
        try {
          await stop();
          clearTimeout(timer);
          finish("Link deactivated. Earlier downloads or copies may remain.");
        } catch {
          end.disabled = false;
          state.textContent = "Unable to confirm deactivation. The link may still work.";
        }
      };
      output.hidden = false;
      if (typeof LoopdPractice !== "undefined") LoopdPractice.watch(output, preview, exp);
      output.scrollIntoView({block:"nearest"});
    } catch {
      output.replaceChildren();
      if (attempted) note.textContent = "The encrypted upload may have reached the demo service.";
      state.textContent = "No code available. Check the connection and try again.";
      if (stop) await stop().catch(() => {});
      approve.disabled = false;
    } finally {
      controls.forEach(node => node.disabled = false);
    }
  };
}
