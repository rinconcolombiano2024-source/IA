"use strict";

// Fixed public error taxonomy. Never include raw provider messages, keys,
// model names, request payloads or stack traces in public errors or logs.
function publicChatFailure(error) {
  const code = error?.code;
  const status = error?.providerStatus;
  if (code === "NO_MODEL_AVAILABLE" || code === "PROVIDER_NOT_CONFIGURED") {
    return { status: 503, code: "TEXT_MODEL_UNAVAILABLE", message: "No hay un modelo de texto disponible. La administración debe comprobar la configuración del servicio." };
  }
  if (code === "PROVIDER_HTTP_ERROR") {
    if (status === 401 || status === 403) return { status: 503, code: "MODEL_ACCESS_UNAVAILABLE", message: "El servicio de IA no pudo acceder al modelo. Contacta con la administración." };
    if (status === 429) return { status: 503, code: "MODEL_CAPACITY_UNAVAILABLE", message: "El proveedor de IA no tiene capacidad o cuota disponible en este momento." };
    if (status === 404 || status === 400 || status === 422) return { status: 502, code: "MODEL_REQUEST_REJECTED", message: "El proveedor rechazó la solicitud. La administración debe comprobar el modelo y su configuración." };
    return { status: 502, code: "MODEL_UPSTREAM_FAILURE", message: "El proveedor de IA no pudo completar la consulta." };
  }
  if (code === "PROVIDER_NETWORK_ERROR" || code === "PROVIDER_INVALID_RESPONSE") {
    return { status: 502, code: "MODEL_RESPONSE_UNAVAILABLE", message: "No se recibió una respuesta válida del servicio de IA." };
  }
  return null;
}
function requirePublicText(value) {
  if (typeof value !== "string" || !value.trim()) {
    const error = new Error("Missing public text response");
    error.code = "PROVIDER_INVALID_RESPONSE";
    throw error;
  }
  return value.trim();
}
module.exports = { publicChatFailure, requirePublicText };
