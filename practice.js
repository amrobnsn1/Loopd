// Coordinates real-time referral state sync across the patient, clinic, and referrer tabs.
window.LoopdPractice = (() => {
  const STORAGE_KEY = "loopd.referral.state.v1";
  const CHANNEL_NAME = "loopd_referral_sync";
  const channel = typeof BroadcastChannel !== "undefined"
    ? new BroadcastChannel(CHANNEL_NAME)
    : null;

  function load() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (!raw) return LoopdFlow.initial();
      const parsed = JSON.parse(raw);
      return parsed && typeof parsed.stage === "string"
        ? parsed
        : LoopdFlow.initial();
    } catch (_err) {
      return LoopdFlow.initial();
    }
  }

  function save(state) {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
      if (channel) channel.postMessage({ type: "sync", state });
    } catch (_err) {
      // Ignore storage quota errors in restricted modes
    }
    return state;
  }

  function reset() {
    return save(LoopdFlow.initial());
  }

  function dispatch(role, step, value = null) {
    const current = load();
    const next = LoopdFlow.advance(current, role, {
      version: current.events.length,
      step,
      value
    });
    if (!next) return { ok: false, state: current };
    save(next);
    return { ok: true, state: next };
  }

  function subscribe(onChange) {
    if (typeof onChange !== "function") return () => {};

    const handleStorage = (event) => {
      if (event.key === STORAGE_KEY) onChange(load());
    };

    const handleMessage = (event) => {
      if (event.data?.type === "sync" && event.data.state) {
        onChange(event.data.state);
      }
    };

    window.addEventListener("storage", handleStorage);
    if (channel) channel.addEventListener("message", handleMessage);

    return () => {
      window.removeEventListener("storage", handleStorage);
      if (channel) channel.removeEventListener("message", handleMessage);
    };
  }

  return {
    load,
    save,
    reset,
    dispatch,
    subscribe
  };
})();
