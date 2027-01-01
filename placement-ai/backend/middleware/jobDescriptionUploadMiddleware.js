import multer from "multer";

const uploadJobDescriptionPdf = multer({
    storage: multer.memoryStorage(),
    limits: { fileSize: 10 * 1024 * 1024, files: 1 },
    fileFilter: (req, file, callback) => {
        const extension = String(file.originalname || "").split(".").pop().toLowerCase();
        if (extension === "pdf" && file.mimetype === "application/pdf") {
            callback(null, true);
            return;
        }
        callback(new Error("Only PDF job-description files are allowed."));
    }
});

export default uploadJobDescriptionPdf;
