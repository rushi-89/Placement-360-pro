const BASE_URL = (import.meta.env.VITE_API_URL || "https://placement-360-pro.onrender.com/api").replace(/\/+$/, "");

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

    const data = await response.json();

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
