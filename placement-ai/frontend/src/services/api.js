const configuredApiUrl = import.meta.env.PROD
    ? "https://placement-360-pro.onrender.com"
    : (import.meta.env.VITE_API_URL || "https://placement-360-pro.onrender.com");
let normalizedApiUrl = configuredApiUrl;
while (normalizedApiUrl.endsWith("/")) {
    normalizedApiUrl = normalizedApiUrl.slice(0, -1);
}
if (!normalizedApiUrl.toLowerCase().endsWith("/api")) {
    normalizedApiUrl += "/api";
}
const BASE_URL = normalizedApiUrl;

export const apiRequest = async (endpoint, options = {}) => {
    const { redirectOn401 = true, ...requestOptions } = options;
    const token = localStorage.getItem("token");

    const response = await fetch(`${BASE_URL}${endpoint}`, {
        ...requestOptions,
        headers: {
            ...(options.body && !(options.body instanceof FormData)
                ? { "Content-Type": "application/json" }
                : {}),
            ...options.headers,
            ...(token ? { Authorization: `Bearer ${token}` } : {})
        }
    });

    const contentType = response.headers.get("content-type") || "";
    let data;

    if (contentType.includes("application/json")) {
        data = await response.json();
    } else {
        const responseText = await response.text();
        data = {
            message: responseText.trim().startsWith("<")
                ? `The API returned a non-JSON response (HTTP ${response.status}). Check the backend route and deployment.`
                : responseText || `Request failed with HTTP ${response.status}.`
        };
    }

    // A 401 from login means invalid credentials, not an expired session.
    // Only clear a saved session when a protected API request rejects its token.
    const isAuthEntryPoint =
        endpoint.includes("/auth/login") ||
        endpoint.includes("/auth/set-password") ||
        endpoint.includes("/auth/register");

    if (response.status === 401 && token && !isAuthEntryPoint && redirectOn401) {
        localStorage.removeItem("token");
        localStorage.removeItem("user");
        window.location.replace("/login");
    }

    if (!response.ok) {
        const requestError = new Error(data.message || "Something went wrong.");
        requestError.status = response.status;
        requestError.code = data.code || "";
        throw requestError;
    }

    return data;
};

export const apiRequestBlob = async (endpoint, options = {}) => {
    const { redirectOn401 = true, ...requestOptions } = options;
    const token = localStorage.getItem("token");
    const response = await fetch(`${BASE_URL}${endpoint}`, {
        ...requestOptions,
        headers: {
            ...options.headers,
            ...(token ? { Authorization: `Bearer ${token}` } : {})
        }
    });

    if (!response.ok) {
        const contentType = response.headers.get("content-type") || "";
        const data = contentType.includes("application/json")
            ? await response.json().catch(() => ({}))
            : { message: await response.text().catch(() => "") };

        const isAuthEntryPoint =
            endpoint.includes("/auth/login") ||
            endpoint.includes("/auth/set-password") ||
            endpoint.includes("/auth/register");
        if (response.status === 401 && token && !isAuthEntryPoint && redirectOn401) {
            localStorage.removeItem("token");
            localStorage.removeItem("user");
            window.location.replace("/login");
        }

        const requestError = new Error(data.message || `Request failed with HTTP ${response.status}.`);
        requestError.status = response.status;
        requestError.code = data.code || "";
        throw requestError;
    }

    return response.blob();
};
