(() => {
  "use strict";
  const $ = (id) => document.getElementById(id);
  const messages = $("messages"), form = $("form"), input = $("input"), welcome = $("welcome");
  const status = $("status"), statusWrap = $("status-wrap"), dialog = $("settings-dialog");
  const runtimeInput = $("runtime-url"), connectionResult = $("connection-result"), sendButton = $("send-button");
  const DEFAULT_RUNTIME = "http://127.0.0.1:39321";
  let runtimeUrl = DEFAULT_RUNTIME, busy = false;

  function setStatus(ok) {
    status.textContent = ok ? "CORE-LM connected" : "Runtime offline";
    statusWrap.classList.toggle("connected", ok);
  }
  function normalizedBaseUrl(value) {
    const parsed = new URL(value);
    if (!["http:", "https:"].includes(parsed.protocol)) throw new Error("Use an HTTP or HTTPS URL.");
    return parsed.href.replace(/\/+$/, "");
  }
  function addMessage(role, text) {
    const row = document.createElement("div");
    row.className = "message " + role;
    if (role === "assistant") {
      const avatar = document.createElement("div");
      avatar.className = "message-avatar";
      avatar.textContent = "✳";
      row.appendChild(avatar);
    }
    const body = document.createElement("div");
    body.className = "message-content";
    body.textContent = text;
    row.appendChild(body);
    messages.appendChild(row);
    $("workspace").scrollTop = $("workspace").scrollHeight;
  }
  function showTyping() {
    const row = document.createElement("div");
    row.className = "message assistant";
    row.id = "typing-indicator";
    const avatar = document.createElement("div");
    avatar.className = "message-avatar";
    avatar.textContent = "✳";
    const body = document.createElement("div");
    body.className = "message-content";
    body.innerHTML = '<span class="typing" aria-label="CORE AI is thinking"><i></i><i></i><i></i></span>';
    row.append(avatar, body);
    messages.appendChild(row);
    $("workspace").scrollTop = $("workspace").scrollHeight;
  }
  async function checkRuntime() {
    try {
      const response = await fetch(normalizedBaseUrl(runtimeUrl) + "/health", { method: "GET", mode: "cors", cache: "no-store" });
      if (!response.ok) throw new Error("HTTP " + response.status);
      const data = await response.json();
      if (data && data.ok === false) throw new Error("Runtime not ready");
      setStatus(true);
      return true;
    } catch { setStatus(false); return false; }
  }
  function extractOutput(data) {
    if (typeof data === "string") return data;
    if (!data || typeof data !== "object") return "";
    for (const key of ["text", "output", "response", "generated_text", "content"]) {
      if (typeof data[key] === "string" && data[key].trim()) return data[key].trim();
    }
    return "";
  }
  async function sendPrompt(prompt) {
    if (!prompt || busy) return;
    welcome.classList.add("hidden");
    addMessage("user", prompt);
    input.value = "";
    input.style.height = "auto";
    busy = true;
    sendButton.disabled = true;
    showTyping();
    try {
      if (!await checkRuntime()) throw new Error("CORE-LM is not reachable. Start your local runtime and ensure it allows browser CORS requests. Configure the runtime address using the connection icon above.");
      const response = await fetch(normalizedBaseUrl(runtimeUrl) + "/generate", {
        method: "POST", mode: "cors",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ prompt, max_new_tokens: 256, temperature: 0.8, top_k: 40 })
      });
      if (!response.ok) throw new Error("Generation request failed (HTTP " + response.status + ").");
      const output = extractOutput(await response.json());
      if (!output) throw new Error("The runtime responded, but no text output field was found.");
      $("typing-indicator")?.remove();
      addMessage("assistant", output);
      setStatus(true);
    } catch (error) {
      $("typing-indicator")?.remove();
      addMessage("assistant", error.message || "Something went wrong while contacting CORE-LM.");
    } finally { busy = false; sendButton.disabled = false; input.focus(); }
  }
  function addHistoryItem(title) {
    const history = $("history");
    if (history.querySelector(".empty-history")) history.replaceChildren();
    const item = document.createElement("button");
    item.className = "history-item";
    item.textContent = title;
    item.addEventListener("click", () => {
      messages.replaceChildren();
      welcome.classList.remove("hidden");
      addMessage("assistant", "This preview does not persist conversation transcripts yet. Start a new message to continue.");
    });
    history.prepend(item);
  }
  function startNewConversation() {
    messages.replaceChildren();
    welcome.classList.remove("hidden");
    input.value = "";
    addHistoryItem("New conversation");
    input.focus();
  }

  form.addEventListener("submit", (event) => { event.preventDefault(); sendPrompt(input.value.trim()); });
  input.addEventListener("input", () => { input.style.height = "auto"; input.style.height = Math.min(input.scrollHeight, 150) + "px"; });
  input.addEventListener("keydown", (event) => {
    if (event.key === "Enter" && !event.shiftKey) { event.preventDefault(); form.requestSubmit(); }
  });
  document.querySelectorAll(".suggestion").forEach((button) => button.addEventListener("click", () => {
    input.value = button.dataset.prompt || ""; input.focus(); input.dispatchEvent(new Event("input"));
  }));
  $("newchat").addEventListener("click", startNewConversation);
  $("connection-button").addEventListener("click", () => { runtimeInput.value = runtimeUrl; connectionResult.textContent = ""; dialog.showModal(); });
  $("open-settings").addEventListener("click", () => $("connection-button").click());
  $("test-connection").addEventListener("click", async () => {
    connectionResult.textContent = "Checking…";
    const previous = runtimeUrl;
    try { runtimeUrl = normalizedBaseUrl(runtimeInput.value.trim()); }
    catch (error) { connectionResult.textContent = error.message; return; }
    const ok = await checkRuntime();
    connectionResult.textContent = ok ? "Connected successfully." : "Could not connect. Check server, URL and CORS.";
    runtimeUrl = previous;
    await checkRuntime();
  });
  $("save-settings").addEventListener("click", () => {
    try {
      runtimeUrl = normalizedBaseUrl(runtimeInput.value.trim());
      connectionResult.textContent = "Saved for this browser session.";
      checkRuntime();
      window.setTimeout(() => dialog.close(), 450);
    } catch (error) { connectionResult.textContent = error.message; }
  });
  $("reset-runtime").addEventListener("click", () => { runtimeInput.value = DEFAULT_RUNTIME; });
  $("mobile-menu").addEventListener("click", () => $("sidebar").classList.toggle("open"));
  document.querySelectorAll(".nav-item").forEach((button) => button.addEventListener("click", () => {
    document.querySelectorAll(".nav-item").forEach((item) => item.classList.toggle("active", item === button));
    const title = button.textContent.trim().replace(/\s+(Preview|Soon)$/, "");
    $("view-title").textContent = title;
    if (button.dataset.view !== "chat") {
      welcome.classList.add("hidden");
      messages.replaceChildren();
      addMessage("assistant", title + " is part of the CORE AI workspace roadmap. This browser preview currently includes chat and local runtime connection settings.");
    } else if (!messages.children.length) welcome.classList.remove("hidden");
    $("sidebar").classList.remove("open");
  }));

  // This static preview does not store conversations, secrets, or runtime settings persistently.
  checkRuntime();
})();