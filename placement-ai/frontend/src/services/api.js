const configuredApiUrl = import.meta.env.VITE_API_URL || "https://placement-360-pro.onrender.com";
const normalizedApiUrl = configuredApiUrl.replace(/\\/+$/, "").replace(/\\/api$/i, "");
const BASE_URL = `${normalizedApiUrl}/api`;

export const apiRequest = async (endpoint, options = {}) => {
    const token = localStorage.getItem("token");

    const response = await fetch(`${BASE_URL}${endpoint}`, {
        ...options,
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

    if (response.status === 401 && token && !isAuthEntryPoint) {
        localStorage.removeItem("token");
        localStorage.removeItem("user");
        window.location.replace("/login");
        throw new Error("Session expired. Please login again.");
    }

    if (!response.ok) {
        throw new Error(data.message || "Something went wrong.");
    }

    return data;
};
