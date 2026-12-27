
import { apiRequest } from "./api";

export const getStudentProfile = async () => {
    return apiRequest("/students/me/profile");
};

export const updateStudentProfile = async (profileData) => {
    return apiRequest("/students/me/profile", {
        method: "PUT",
        body: JSON.stringify(profileData)
    });
};
