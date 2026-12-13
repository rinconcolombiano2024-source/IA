const form = document.querySelector("#promptForm");
const promptInput = document.querySelector("#prompt");
const sendButton = document.querySelector("#sendButton");
const messages = document.querySelector("#messages");
const modeButtons = Array.from(document.querySelectorAll("[data-mode]"));
const exampleButtons = Array.from(document.querySelectorAll("[data-example]"));
const formatSelect = document.querySelector("#formatSelect");
const healthDot = document.querySelector("#healthDot");
const healthText = document.querySelector("#healthText");
const modelText = document.querySelector("#modelText");

let mode = "auto";
let submitting = false;

checkHealth();

modeButtons.forEach((button) => {
  button.addEventListener("click", () => {
    mode = button.dataset.mode;
    modeButtons.forEach((item) => {
      const active = item === button;
      item.classList.toggle("is-active", active);
      item.setAttribute("aria-pressed", String(active));
    });
    promptInput.focus();
  });
});

exampleButtons.forEach((button) => {
  button.addEventListener("click", () => {
    promptInput.value = button.dataset.example;
    promptInput.focus();
  });
});

promptInput.addEventListener("keydown", (event) => {
  if (event.key !== "Enter" || event.shiftKey || event.isComposing || event.keyCode === 229) return;
  event.preventDefault();
  if (event.repeat || submitting || !promptInput.value.trim()) return;
  form.requestSubmit();
});

form.addEventListener("submit", async (event) => {
  event.preventDefault();

  const prompt = promptInput.value.trim();
  if (!prompt || submitting) return;

  addMessage("user", prompt);
  promptInput.value = "";
  setLoading(true);

  const loadingMessage = addMessage("ai", "Creando...");

  try {
    const response = await fetch("/api/run", {
      method: "POST",
      headers: { "Content-Type": "application/json", "Accept": "application/json" },
      body: JSON.stringify({ prompt, mode, format: formatSelect.value })
    });

    const data = await readResponseObject(response);

    if (!response.ok) {
      restorePrompt(prompt);
      if (response.status === 401) {
        addMessage("ai", "IA está abierta al público, pero el uso de modelos todavía requiere una cuenta autorizada.", "El registro individual se habilitará antes del lanzamiento público de las funciones de pago.");
        return;
      }
      if (response.status === 403 && data?.code === "PRIVATE_TOOL") {
        addMessage("ai", "Esta herramienta requiere autorización. Puedes usar el chat público en modo Texto o Auto.", "Tu petición se conserva. Selecciona Texto para recibir una respuesta sin archivos descargables ni multimedia.");
        return;
      }
      if (response.status === 429 && data?.code === "RATE_LIMITED") {
        addMessage("ai", "Se alcanzó el límite temporal de consultas.", "Tu petición se conserva. Vuelve a intentarlo más tarde; no se enviará automáticamente.");
        return;
      }
      if (response.status === 503 && data?.code === "AUTH_NOT_CONFIGURED") {
        addMessage("ai", "La generación no está disponible por falta de configuración de acceso.", "Contacta con la administración. No compartas contraseñas ni claves.");
        return;
      }
      const fallback = response.status >= 500
        ? "El servicio no está disponible temporalmente (HTTP " + response.status + ")."
        : "No pude completar la petición (HTTP " + response.status + ").";
      const reference = typeof data?.requestId === "string" && /^[a-f0-9-]{36}$/i.test(data.requestId)
        ? " Referencia: " + data.requestId : "";
      addMessage("ai", data?.error || fallback, (data?.detail || data?.recovery ||
        "La petición se conserva. Si la ejecución es incierta, verifica el resultado antes de repetirla.") + reference);
      return;
    }

    if (!data) throw new Error("Invalid response");
    renderResult(data, prompt);
  } catch {
    restorePrompt(prompt);
    addMessage("ai", "No pude confirmar la respuesta del servidor.", "La petición se conserva. Comprueba la conexión y si el trabajo se completó antes de reenviarla.");
  } finally {
    loadingMessage.remove();
    setLoading(false);
  }
});

function restorePrompt(prompt) {
  // Never overwrite a new message drafted during a pending request.
  if (!promptInput.value) promptInput.value = prompt;
}

async function readResponseObject(response) {
  try {
    const data = await response.json();
    return data && typeof data === "object" && !Array.isArray(data) ? data : null;
  } catch {
    // Infrastructure failures can return HTML or an empty body instead of JSON.
    return null;
  }
}

async function checkHealth() {
  try {
    const response = await fetch("/api/public-status", { headers: { "Accept": "application/json" } });
    const data = await readResponseObject(response);
    if (!response.ok || data?.ok !== true || data?.publicAccess !== true) {
      throw new Error("No se pudo comprobar el estado.");
    }
    healthDot.classList.toggle("is-ok", true);
    healthDot.classList.toggle("is-warn", false);
    healthText.textContent = "IA pública";
    modelText.textContent = data.requiresAuthenticationForGeneration === true
      ? "Generación protegida; cuentas públicas pendientes"
      : data.requiresAuthenticationForGeneration === false && data.publicTextOnly === true
        ? "Chat de texto público; respuesta del modelo aún no verificada"
        : "Acceso público comprobado; generación no verificada";
  } catch {
    healthDot.classList.toggle("is-ok", false);
    healthDot.classList.toggle("is-warn", true);
    healthText.textContent = "Servicio no disponible";
    modelText.textContent = "No se pudo verificar el servidor; comprueba la conexión o contacta con soporte.";
  }
}

function renderResult(data, prompt) {
  if (data.type === "image") {
    addImageMessage(data.image, prompt, data.files);
    return;
  }

  if (data.type === "video") {
    addVideoMessage(data);
    return;
  }

  const hasText = typeof data.text === "string" && data.text.trim().length > 0;
  const hasFiles = Array.isArray(data.files) && data.files.length > 0;
  if (!hasText && !hasFiles) throw new Error("Empty generation result");
  addMessage("ai", hasText ? data.text : "Archivos creados.", data.title);
  if (Array.isArray(data.files) && data.files.length) {
    addFilesMessage(data.title || "Archivos creados", data.files);
  }
}

function addMessage(role, text, detail = "") {
  const article = document.createElement("article");
  article.className = `message ${role}`;

  const avatar = document.createElement("div");
  avatar.className = "avatar";
  avatar.textContent = role === "user" ? "TU" : "AI";

  const bubble = document.createElement("div");
  bubble.className = "bubble";

  if (detail) {
    const small = document.createElement("small");
    small.textContent = detail;
    bubble.append(small);
  }

  const paragraph = document.createElement("p");
  paragraph.textContent = text;
  bubble.append(paragraph);

  article.append(avatar, bubble);
  messages.append(article);
  scrollToBottom();
  return article;
}

function addFilesMessage(title, files) {
  const article = document.createElement("article");
  article.className = "message ai";

  const avatar = document.createElement("div");
  avatar.className = "avatar";
  avatar.textContent = "AI";

  const bubble = document.createElement("div");
  bubble.className = "bubble file-bubble";

  const heading = document.createElement("strong");
  heading.textContent = title;
  bubble.append(heading);

  const grid = document.createElement("div");
  grid.className = "file-grid";

  files.forEach((file) => {
    const link = document.createElement("a");
    link.href = file.url;
    link.target = "_blank";
    link.rel = "noreferrer";
    link.download = file.name.split("/").pop();
    link.className = "file-card";

    const name = document.createElement("span");
    name.textContent = file.name;

    const meta = document.createElement("small");
    meta.textContent = `${fileLabel(file.type)} · ${formatBytes(file.size)}`;

    link.append(name, meta);
    grid.append(link);
  });

  bubble.append(grid);
  article.append(avatar, bubble);
  messages.append(article);
  scrollToBottom();
}

function addImageMessage(src, alt, files = []) {
  const article = document.createElement("article");
  article.className = "message ai";

  const avatar = document.createElement("div");
  avatar.className = "avatar";
  avatar.textContent = "AI";

  const bubble = document.createElement("div");
  bubble.className = "bubble image-bubble";

  const image = document.createElement("img");
  image.src = src;
  image.alt = alt;

  const link = document.createElement("a");
  link.href = src;
  link.download = "imagen-generada.png";
  link.textContent = "Descargar imagen";

  bubble.append(image, link);
  article.append(avatar, bubble);
  messages.append(article);
  scrollToBottom();

  if (files.length) addFilesMessage("Archivo de imagen", files);
}

function addVideoMessage(data) {
  const article = document.createElement("article");
  article.className = "message ai";

  const avatar = document.createElement("div");
  avatar.className = "avatar";
  avatar.textContent = "AI";

  const bubble = document.createElement("div");
  bubble.className = "bubble video-bubble";

  const title = document.createElement("strong");
  title.textContent = data.title || "Video";

  const status = document.createElement("p");
  status.textContent = data.text || "Video iniciado.";

  const link = document.createElement("a");
  link.href = data.video?.contentUrl || "#";
  link.textContent = "Descargar video cuando este listo";
  link.target = "_blank";
  link.rel = "noreferrer";

  bubble.append(title, status, link);
  article.append(avatar, bubble);
  messages.append(article);
  scrollToBottom();

  if (data.video?.statusUrl) pollVideo(data.video.statusUrl, status, link);
}

async function pollVideo(statusUrl, statusNode, linkNode) {
  for (let attempt = 0; attempt < 40; attempt += 1) {
    await wait(5000);
    try {
      const response = await fetch(statusUrl);
      const data = await response.json();
      const status = data.status || "consultando";
      statusNode.textContent = `Estado del video: ${status}`;
      if (status === "completed" || status === "failed" || status === "cancelled") {
        linkNode.classList.toggle("is-disabled", status !== "completed");
        return;
      }
    } catch {
      statusNode.textContent = "No pude consultar el estado del video.";
      return;
    }
  }
}

function setLoading(isLoading) {
  submitting = isLoading;
  sendButton.disabled = isLoading;
  sendButton.textContent = isLoading ? "Creando..." : "Crear";
}

function scrollToBottom() {
  messages.scrollTop = messages.scrollHeight;
}

function fileLabel(type = "") {
  if (type.includes("pdf")) return "PDF";
  if (type.includes("word")) return "Word";
  if (type.includes("zip")) return "ZIP";
  if (type.includes("html")) return "HTML";
  if (type.includes("markdown")) return "Markdown";
  if (type.includes("image")) return "Imagen";
  if (type.includes("json")) return "JSON";
  return "Archivo";
}

function formatBytes(bytes = 0) {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${Math.round(bytes / 1024)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

function wait(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}
