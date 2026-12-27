import multer from "multer";

const MAX_RESUME_SIZE = 5 * 1024 * 1024;
const allowed = {
    pdf: "application/pdf",
    docx: "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
    txt: "text/plain"
};

const upload = multer({
    storage: multer.memoryStorage(),
    limits: { fileSize: MAX_RESUME_SIZE, files: 1 },
    fileFilter: (req, file, callback) => {
        const extension = String(file.originalname || "").split(".").pop().toLowerCase();
        const expected = allowed[extension];
        const validTextMime = extension === "txt" && ["text/plain", "application/octet-stream"].includes(file.mimetype);
        if (!expected || (file.mimetype !== expected && !validTextMime)) {
            callback(new Error("Upload a PDF, DOCX or TXT resume only."));
            return;
        }
        callback(null, true);
    }
}).single("resume");

export default function resumeUploadMiddleware(req, res, next) {
    upload(req, res, error => {
        if (error) {
            const message = error.code === "LIMIT_FILE_SIZE"
                ? "Resume must be 5 MB or smaller."
                : error.message || "Unable to upload this resume.";
            return res.status(400).json({ success: false, message });
        }
        next();
    });
}
