import multer from "multer";

const storage = multer.memoryStorage();

const fileFilter = (req, file, cb) => {
    const extension = String(file.originalname || "").split(".").pop().toLowerCase();
    const excelMime = "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet";
    const csvMimeTypes = new Set([
        "text/csv",
        "application/csv",
        "application/vnd.ms-excel",
        "text/plain",
        "application/octet-stream"
    ]);

    const isXlsx = extension === "xlsx" && file.mimetype === excelMime;
    const isCsv = extension === "csv" && csvMimeTypes.has(file.mimetype);

    if (isXlsx || isCsv) {
        cb(null, true);
        return;
    }

    cb(new Error("Only .csv and .xlsx student files are allowed."));
};

const upload = multer({
    storage,
    fileFilter,
    limits: {
        fileSize: 5 * 1024 * 1024
    }
});

export default upload;
