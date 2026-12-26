import mongoose from "mongoose";
import Interview from "../models/Interview.js";
import MentorFeedback from "../models/MentorFeedback.js";
import ExcelJS from "exceljs";
import Student from "../models/Student.js";
import { randomBytes, createHash } from "crypto";
import { sendInvitationEmail, sendAccountReactivationEmail } from "../config/emailService.js";
import { normalizeDepartment, normalizeDepartmentList, getDepartmentMatchValues, expandDepartmentMatchValues } from "../utils/departmentUtils.js";
import { getCurrentAcademicYear, classifyStudentAcademicYear } from "../utils/academicYear.js";

const normalizeFacultyBranches = (branches, fallbackBranch = "") =>
    normalizeDepartmentList(Array.isArray(branches) ? branches : [fallbackBranch]);

// Parse a CSV line matrix without requiring an additional runtime dependency.
const parseCsvMatrix = (source) => {
    const input = source.replace(/^\uFEFF/, "");
    const rows = [];
    let row = [];
    let field = "";
    let quoted = false;

    for (let index = 0; index < input.length; index += 1) {
        const char = input[index];
        if (char === '"') {
            if (quoted && input[index + 1] === '"') {
                field += '"';
                index += 1;
            } else {
                quoted = !quoted;
            }
        } else if (char === "," && !quoted) {
            row.push(field);
            field = "";
        } else if ((char === "\n" || char === "\r") && !quoted) {
            if (char === "\r" && input[index + 1] === "\n") index += 1;
            row.push(field);
            if (row.some(value => String(value).trim() !== "")) rows.push(row);
            row = [];
            field = "";
        } else {
            field += char;
        }
    }

    if (quoted) {
        throw new Error("The CSV contains an unclosed quoted value.");
    }

    row.push(field);
    if (row.some(value => String(value).trim() !== "")) rows.push(row);
    return rows;
};

const normalizeImportHeader = value =>
    String(value || "").trim().toLowerCase().replace(/[^a-z0-9]/g, "");

const readStudentUploadRows = async file => {
    const extension = String(file.originalname || "").split(".").pop().toLowerCase();

    if (extension === "csv") {
        return parseCsvMatrix(file.buffer.toString("utf8"));
    }

    if (extension === "xlsx") {
        const workbook = new ExcelJS.Workbook();
        await workbook.xlsx.load(file.buffer);
        const worksheet = workbook.worksheets[0];
        if (!worksheet) return [];

        const matrix = [];
        worksheet.eachRow({ includeEmpty: false }, row => {
            // Read each actual column index so blank cells do not shift later values.
            matrix.push(Array.from(
                { length: row.cellCount },
                (_, index) => String(row.getCell(index + 1).text || "").trim()
            ));
        });
        return matrix;
    }

    throw new Error("Unsupported file type. Upload a .csv or .xlsx file.");
};

const validateStudentUpload = async file => {
    const matrix = await readStudentUploadRows(file);
    if (matrix.length < 2) {
        return {
            totalRows: 0,
            validStudents: [],
            errors: [{ row: 1, message: "The file contains a header row but no student records." }]
        };
    }

    const headerMap = new Map();
    matrix[0].forEach((header, index) => {
        const normalized = normalizeImportHeader(header);
        if (normalized) headerMap.set(normalized, index);
    });

    const aliases = {
        name: ["name", "fullname", "studentname"],
        email: ["email", "emailid", "studentemail"],
        branch: ["branch", "department"],
        graduationYear: ["graduationyear", "graduation", "passoutyear", "yearofgraduation"],
        skills: ["skills", "technicalskills"]
    };
    const columnIndex = {};
    for (const [field, options] of Object.entries(aliases)) {
        columnIndex[field] = options.map(option => headerMap.get(option)).find(index => index !== undefined);
    }

    const requiredFields = ["name", "email", "branch", "graduationYear"];
    const missingColumns = requiredFields.filter(field => columnIndex[field] === undefined);
    if (missingColumns.length) {
        return {
            totalRows: matrix.length - 1,
            validStudents: [],
            errors: [{
                row: 1,
                message: "Missing required columns: " + missingColumns.join(", ") + ". Required headers: name, email, branch, graduationYear."
            }]
        };
    }

    const approvedBranches = new Set([
        "CSE", "IT", "ENTC", "Mechanical", "Electrical",
        "Civil", "Chemical", "Instrumentation", "Textile"
    ].map(value => normalizeDepartment(value)));
    const seenEmails = new Set();
    const validStudents = [];
    const errors = [];

    for (let index = 1; index < matrix.length; index += 1) {
        const row = matrix[index];
        const valueAt = field => columnIndex[field] === undefined
            ? ""
            : String(row[columnIndex[field]] ?? "").trim();

        const name = valueAt("name");
        const email = valueAt("email").toLowerCase();
        const rawBranch = valueAt("branch");
        const branch = normalizeDepartment(rawBranch);
        const graduationYearText = valueAt("graduationYear");
        const graduationYear = Number(graduationYearText);
        const skillsValue = valueAt("skills");

        if (!name && !email && !rawBranch && !graduationYearText && !skillsValue) continue;

        const rowErrors = [];
        const duplicateEmail = Boolean(email && seenEmails.has(email));
        if (email) seenEmails.add(email);
        if (!name || name.length > 100) rowErrors.push("Name is required and must be 100 characters or fewer.");
        if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) rowErrors.push("A valid email address is required.");
        if (!rawBranch || !approvedBranches.has(branch)) rowErrors.push("Branch is missing or is not an approved Placement 360 branch.");
        if (!/^\d{4}$/.test(graduationYearText) || !Number.isInteger(graduationYear) || graduationYear < 2000 || graduationYear > 2100) {
            rowErrors.push("Graduation year must be a four-digit year between 2000 and 2100.");
        } else if (classifyStudentAcademicYear(graduationYear).status !== "current") {
            const academicYear = getCurrentAcademicYear();
            rowErrors.push(`Graduation year must place the student in one of the four active cohorts for ${academicYear.label} (${academicYear.endYear}–${academicYear.endYear + 3}).`);
        }
        if (duplicateEmail) rowErrors.push("Duplicate email address in this file.");

        if (rowErrors.length) {
            errors.push({ row: index + 1, name, email, message: rowErrors.join(" ") });
            continue;
        }

        validStudents.push({
            name,
            email,
            branch,
            graduationYear,
            skills: skillsValue
                ? [...new Set(skillsValue.split(/[;,]/).map(skill => skill.trim()).filter(Boolean))]
                : [],
            role: "student",
            isActive: false,
            sourceRow: index + 1
        });
    }

    const emails = validStudents.map(student => student.email);
    const existingStudents = emails.length
        ? await Student.find({ email: { $in: emails } }).select("email")
        : [];
    const existingEmails = new Set(existingStudents.map(student => student.email));
    const newStudents = [];

    for (const student of validStudents) {
        if (existingEmails.has(student.email)) {
            errors.push({
                row: student.sourceRow,
                name: student.name,
                email: student.email,
                message: "This email address already exists in Placement 360."
            });
        } else {
            const { sourceRow, ...record } = student;
            newStudents.push({ ...record, sourceRow });
        }
    }

    return {
        totalRows: matrix.length - 1,
        validStudents: newStudents,
        errors
    };
};

// Preview is read-only: no student records are created until the officer confirms.
export const previewStudents = async (req, res) => {
    try {
        if (!req.file) {
            return res.status(400).json({ success: false, message: "Please upload a CSV or XLSX file." });
        }

        const preview = await validateStudentUpload(req.file);
        const records = preview.validStudents.map(({ sourceRow, ...student }) => {
            const academic = classifyStudentAcademicYear(student.graduationYear);
            const yearLabels = { 1: "First year", 2: "Second year", 3: "Third year", 4: "Final year" };
            return {
                ...student,
                row: sourceRow,
                yearLabel: yearLabels[academic.yearOfStudy] || "Needs review"
            };
        });

        return res.status(200).json({
            success: true,
            message: "Validation completed. Review the records before importing.",
            summary: {
                totalRows: preview.totalRows,
                validRecords: records.length,
                invalidRecords: preview.errors.length
            },
            records: records.slice(0, 100),
            recordsPreviewLimited: records.length > 100,
            errors: preview.errors
        });
    } catch (error) {
        console.error("Student import preview error:", error);
        return res.status(400).json({
            success: false,
            message: error.message || "Unable to validate the uploaded student file."
        });
    }
};

// Import only after a preview has been reviewed and explicitly confirmed.
export const importStudents = async (req, res) => {
    try {
        if (req.body.confirmImport !== "true") {
            return res.status(400).json({
                success: false,
                message: "Review the student file and confirm the import before records are created."
            });
        }

        if (!req.file) {
            return res.status(400).json({ success: false, message: "Please upload the same CSV or XLSX file again to confirm the import." });
        }

        const preview = await validateStudentUpload(req.file);
        if (!preview.validStudents.length) {
            return res.status(400).json({
                success: false,
                message: "There are no valid new student records to import.",
                summary: {
                    totalRows: preview.totalRows,
                    imported: 0,
                    skipped: preview.errors.length
                },
                errors: preview.errors
            });
        }

        const documents = preview.validStudents.map(({ sourceRow, ...student }) => student);
        let importedCount = 0;
        try {
            const result = await Student.bulkWrite(
                documents.map(student => ({ insertOne: { document: student } })),
                { ordered: false }
            );
            importedCount = result.insertedCount;
        } catch (error) {
            importedCount = error.result?.insertedCount || 0;
            if (error.writeErrors) {
                error.writeErrors.forEach(writeError => {
                    const failedStudent = documents[writeError.index];
                    preview.errors.push({
                        email: failedStudent?.email || "",
                        message: writeError.errmsg || "Failed to insert student."
                    });
                });
            } else {
                throw error;
            }
        }

        return res.status(200).json({
            success: true,
            message: "Student import completed.",
            summary: {
                totalRows: preview.totalRows,
                validRecords: documents.length,
                imported: importedCount,
                skipped: preview.errors.length
            },
            errors: preview.errors
        });
    } catch (error) {
        console.error("Student import error:", error);
        return res.status(500).json({
            success: false,
            message: "Failed to import students."
        });
    }
};

// Create one student manually and send a secure password-setup invitation.
export const createStudent = async (req, res) => {
    try {
        const name = String(req.body.name || "").trim();
        const email = String(req.body.email || "").trim().toLowerCase();
        const branch = normalizeDepartment(req.body.branch);
        const graduationYear = Number(req.body.graduationYear);
        const rawSkills = req.body.skills;

        const skills = [...new Set(
            (Array.isArray(rawSkills) ? rawSkills : String(rawSkills || "").split(","))
                .map(skill => String(skill).trim())
                .filter(Boolean)
        )];

        if (!name || !email || !branch || !req.body.graduationYear) {
            return res.status(400).json({
                success: false,
                message: "Name, email, branch, and graduation year are required."
            });
        }

        const approvedBranches = new Set([
            "CSE", "IT", "ENTC", "Mechanical", "Electrical",
            "Civil", "Chemical", "Instrumentation", "Textile"
        ]);
        if (!approvedBranches.has(branch)) {
            return res.status(400).json({
                success: false,
                message: "Please select an approved Placement 360 branch."
            });
        }

        if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
            return res.status(400).json({
                success: false,
                message: "Please enter a valid email address."
            });
        }

        if (!Number.isInteger(graduationYear) || graduationYear < 2000 || graduationYear > 2100) {
            return res.status(400).json({
                success: false,
                message: "Graduation year must be between 2000 and 2100."
            });
        }

        if (classifyStudentAcademicYear(graduationYear).status !== "current") {
            const academicYear = getCurrentAcademicYear();
            return res.status(400).json({
                success: false,
                message: `Graduation year must map to a current student cohort for ${academicYear.label} (${academicYear.endYear}–${academicYear.endYear + 3}).`
            });
        }

        if (skills.length > 30) {
            return res.status(400).json({
                success: false,
                message: "Please enter no more than 30 skills."
            });
        }

        const existing = await Student.findOne({ email }).select("_id");
        if (existing) {
            return res.status(409).json({
                success: false,
                message: "This email already belongs to an account."
            });
        }

        const frontendUrl = process.env.FRONTEND_URL?.replace(/\/+$/, "");
        if (!frontendUrl) {
            return res.status(500).json({
                success: false,
                message: "Frontend URL is not configured."
            });
        }

        const activationToken = randomBytes(32).toString("hex");
        const tokenHash = createHash("sha256").update(activationToken).digest("hex");

        const student = await Student.create({
            name,
            email,
            branch,
            graduationYear,
            skills,
            role: "student",
            isActive: true,
            activationTokenHash: tokenHash,
            activationTokenExpires: new Date(Date.now() + 24 * 60 * 60 * 1000)
        });

        const activationUrl = frontendUrl + "/set-password?token=" + activationToken;

        try {
            await sendInvitationEmail({
                email: student.email,
                name: student.name,
                activationUrl
            });
        } catch (emailError) {
            console.error("Student invitation email failed:", emailError);
            await Student.findByIdAndDelete(student._id);
            return res.status(500).json({
                success: false,
                message: "Student was not added because the invitation email could not be sent. Please try again."
            });
        }

        return res.status(201).json({
            success: true,
            message: "Student added successfully. A password-setup invitation has been emailed.",
            student: {
                id: student._id,
                name: student.name,
                email: student.email,
                branch: student.branch,
                graduationYear: student.graduationYear,
                skills: student.skills,
                role: student.role,
                isActive: student.isActive
            }
        });
    } catch (error) {
        if (error.code === 11000) {
            return res.status(409).json({
                success: false,
                message: "This email already belongs to an account."
            });
        }
        console.error("Create student error:", error);
        return res.status(500).json({
            success: false,
            message: "Failed to create student account."
        });
    }
};

export const getPlacementDashboardStats = async (req, res) => {
    try {
        const totalStudents = await Student.countDocuments({
            role: "student"
        });

        const activeStudents = await Student.countDocuments({
            role: "student",
            isActive: true
        });

        const inactiveStudents = await Student.countDocuments({
            role: "student",
            isActive: false
        });

        const branchStats = await Student.aggregate([
            {
                $match: {
                    role: "student"
                }
            },
            {
                $group: {
                    _id: "$branch",
                    count: { $sum: 1 }
                }
            },
            {
                $sort: { count: -1 }
            }
        ]);

        const combinedBranchStatsMap = new Map();
        for (const item of branchStats) {
            const department = normalizeDepartment(item._id) || "Unknown";
            combinedBranchStatsMap.set(department, (combinedBranchStatsMap.get(department) || 0) + item.count);
        }
        const combinedBranchStats = [...combinedBranchStatsMap.entries()]
            .map(([department, count]) => ({ _id: department, count }))
            .sort((a, b) => b.count - a.count);

        const graduationYearGroups = await Student.aggregate([
            {
                $match: {
                    role: "student"
                }
            },
            {
                $group: {
                    _id: "$graduationYear",
                    count: { $sum: 1 }
                }
            },
            {
                $sort: { _id: 1 }
            }
        ]);

        const graduationYearStats = graduationYearGroups.map(group => {
            const academic = classifyStudentAcademicYear(group._id);
            const labelByYear = {
                1: "First year",
                2: "Second year",
                3: "Third year",
                4: "Final year"
            };
            return {
                ...group,
                yearOfStudy: academic.yearOfStudy,
                yearLabel: labelByYear[academic.yearOfStudy] || "Needs review",
                academicYear: academic.academicYear.label,
                status: academic.status
            };
        });

        res.status(200).json({
            success: true,
            stats: {
                totalStudents,
                activeStudents,
                inactiveStudents,
                branchStats: combinedBranchStats,
                graduationYearStats
            }
        });

    } catch (error) {
        console.error("Placement dashboard stats error:", error);

        res.status(500).json({
            success: false,
            message: "Failed to fetch placement dashboard statistics."
        });
    }
};
// Get students with search and filters

export const getPlacementStudents = async (req, res) => {
    try {
        const {
            search,
            branch,
            graduationYear,
            studyYear,
            isActive
        } = req.query;

        // Pagination
        const page = Math.max(1, parseInt(req.query.page) || 1);
        const limit = Math.min(100, Math.max(1, parseInt(req.query.limit) || 10));
        const skip = (page - 1) * limit;

        // Base filter
        const filter = {
            role: "student"
        };

        // Search by name or email
        if (search) {
            filter.$or = [
                { name: { $regex: search, $options: "i" } },
                { email: { $regex: search, $options: "i" } }
            ];
        }

        // Filter by branch
        if (branch) {
            filter.branch = { $in: getDepartmentMatchValues(branch) };
        }

        // Filter by graduation year or calculated year of study.
        if (studyYear) {
            const selectedYear = Number(studyYear);
            if (![1, 2, 3, 4].includes(selectedYear)) {
                return res.status(400).json({ success: false, message: "Study year must be between 1 and 4." });
            }
            const academicYear = getCurrentAcademicYear();
            filter.graduationYear = academicYear.endYear + (4 - selectedYear);
        } else if (graduationYear) {
            filter.graduationYear = Number(graduationYear);
        }

        // Filter by activation status
        if (isActive !== undefined) {
            filter.isActive = isActive === "true";
        }

        // Get total matching students
        const totalStudents = await Student.countDocuments(filter);

        // Fetch current page
        const students = await Student.find(filter)
            .select("+password -activationTokenHash -activationTokenExpires")
            .sort({ name: 1 })
            .skip(skip)
            .limit(limit);

        // Expose only whether a password exists; never return the password hash.
        const yearLabels = {
            1: "First year",
            2: "Second year",
            3: "Third year",
            4: "Final year"
        };
        const safeStudents = students.map(student => {
            const { password, ...studentData } = student.toObject();
            const academic = classifyStudentAcademicYear(student.graduationYear);
            return {
                ...studentData,
                hasPassword: Boolean(password),
                academicYearInfo: {
                    status: academic.status,
                    yearOfStudy: academic.yearOfStudy,
                    yearLabel: yearLabels[academic.yearOfStudy] || "Needs review",
                    academicYear: academic.academicYear.label
                }
            };
        });

        res.status(200).json({
            success: true,
            pagination: {
                totalStudents,
                currentPage: page,
                totalPages: Math.ceil(totalStudents / limit),
                pageSize: limit
            },
            count: safeStudents.length,
            students: safeStudents
        });

    } catch (error) {
        console.error("Placement students error:", error);

        res.status(500).json({
            success: false,
            message: "Failed to fetch students."
        });
    }
};

// Correct official student identity and academic fields from the Placement Office.
export const updateStudentAcademicInfo = async (req, res) => {
    try {
        const { id } = req.params;
        if (!mongoose.Types.ObjectId.isValid(id)) {
            return res.status(400).json({ success: false, message: "Invalid student ID." });
        }

        const student = await Student.findOne({ _id: id, role: "student" });
        if (!student) {
            return res.status(404).json({ success: false, message: "Student record not found." });
        }

        const name = String(req.body.name ?? "").trim();
        const rawBranch = String(req.body.branch ?? "").trim();
        const branch = normalizeDepartment(rawBranch);
        const graduationYear = Number(req.body.graduationYear);
        const approvedBranches = new Set([
            "CSE", "IT", "ENTC", "Mechanical", "Electrical",
            "Civil", "Chemical", "Instrumentation", "Textile"
        ]);

        if (!name || name.length > 100) {
            return res.status(400).json({ success: false, message: "Student name is required and must be 100 characters or fewer." });
        }
        if (!rawBranch || !approvedBranches.has(branch)) {
            return res.status(400).json({ success: false, message: "Please select an approved branch." });
        }
        if (!Number.isInteger(graduationYear) || graduationYear < 2000 || graduationYear > 2100) {
            return res.status(400).json({ success: false, message: "Graduation year must be between 2000 and 2100." });
        }

        if (classifyStudentAcademicYear(graduationYear).status !== "current") {
            const academicYear = getCurrentAcademicYear();
            return res.status(400).json({
                success: false,
                message: `Graduation year must map to a current student cohort for ${academicYear.label} (${academicYear.endYear}–${academicYear.endYear + 3}).`
            });
        }

        student.name = name;
        student.branch = branch;
        student.graduationYear = graduationYear;
        await student.save();

        const academic = classifyStudentAcademicYear(student.graduationYear);
        const yearLabels = { 1: "First year", 2: "Second year", 3: "Third year", 4: "Final year" };

        return res.status(200).json({
            success: true,
            message: "Student academic information updated successfully.",
            student: {
                _id: student._id,
                name: student.name,
                email: student.email,
                branch: student.branch,
                graduationYear: student.graduationYear,
                academicYearInfo: {
                    status: academic.status,
                    yearOfStudy: academic.yearOfStudy,
                    yearLabel: yearLabels[academic.yearOfStudy] || "Needs review",
                    academicYear: academic.academicYear.label
                }
            }
        });
    } catch (error) {
        console.error("Student academic information update error:", error);
        return res.status(500).json({ success: false, message: "Unable to update student academic information." });
    }
};

// Activate or deactivate a student account

export const updateStudentStatus = async (req, res) => {
    try {
        const { id } = req.params;
        const { isActive } = req.body;

        if (typeof isActive !== "boolean") {
            return res.status(400).json({
                success: false,
                message: "isActive must be true or false"
            });
        }

        const student = await Student.findById(id).select("+password");

        if (!student || student.role !== "student") {
            return res.status(404).json({
                success: false,
                message: "Student not found"
            });
        }

        // Deactivate student and invalidate pending invitation
        if (!isActive) {
            student.isActive = false;
            student.activationTokenHash = undefined;
            student.activationTokenExpires = undefined;
            student.passwordResetTokenHash = undefined;
            student.passwordResetExpires = undefined;

            await student.save();

            return res.status(200).json({
                success: true,
                message: "Student account deactivated successfully",
                student: {
                    id: student._id,
                    name: student.name,
                    email: student.email,
                    isActive: student.isActive
                }
            });
        }

        // Activate student
        const previousStatus = student.isActive;
        student.isActive = true;

        // Existing-password students get an account-reactivation notice,
        // not a password-setup invitation.
        if (student.password) {
            student.activationTokenHash = undefined;
            student.activationTokenExpires = undefined;

            let resetUrl;
            if (previousStatus === false) {
                const frontendUrl = process.env.FRONTEND_URL?.replace(/\/+$/, "");
                if (!frontendUrl) {
                    student.isActive = false;
                    await student.save();
                    return res.status(500).json({
                        success: false,
                        message: "Student activation was rolled back because the frontend URL is not configured."
                    });
                }

                const resetToken = randomBytes(32).toString("hex");
                student.passwordResetTokenHash = createHash("sha256")
                    .update(resetToken)
                    .digest("hex");
                student.passwordResetExpires = new Date(Date.now() + 30 * 60 * 1000);
                resetUrl = `${frontendUrl}/reset-password?token=${resetToken}`;
            }

            await student.save();

            if (previousStatus === false) {
                try {
                    await sendAccountReactivationEmail({
                        email: student.email,
                        name: student.name,
                        resetUrl
                    });
                } catch (emailError) {
                    console.error("Student reactivation email failed:", emailError);
                    student.isActive = false;
                    student.passwordResetTokenHash = undefined;
                    student.passwordResetExpires = undefined;
                    await student.save();
                    return res.status(500).json({
                        success: false,
                        message: "Student activation was rolled back because the reactivation email could not be sent. Please try again."
                    });
                }
            }

            return res.status(200).json({
                success: true,
                message: previousStatus === false
                    ? "Student account reactivated and notification email sent successfully."
                    : "Student account is already active.",
                student: {
                    id: student._id,
                    name: student.name,
                    email: student.email,
                    isActive: student.isActive
                }
            });
        }

        // Check frontend URL configuration
        const frontendUrl = process.env.FRONTEND_URL?.replace(/\/+$/, "");

        if (!frontendUrl) {
            return res.status(500).json({
                success: false,
                message: "Frontend URL is not configured."
            });
        }

        // Generate secure invitation token
        const activationToken = randomBytes(32).toString("hex");

        const tokenHash = createHash("sha256")
            .update(activationToken)
            .digest("hex");

        student.activationTokenHash = tokenHash;
        student.activationTokenExpires =
            new Date(Date.now() + 24 * 60 * 60 * 1000);

        await student.save();

        // Generate password setup link
        const activationUrl =
            `${frontendUrl}/set-password?token=${activationToken}`;

        try {
            await sendInvitationEmail({
                email: student.email,
                name: student.name,
                activationUrl
            });
        } catch (emailError) {
            // Restore previous status if email delivery fails
            student.isActive = previousStatus;
            student.activationTokenHash = undefined;
            student.activationTokenExpires = undefined;

            await student.save();

            return res.status(500).json({
                success: false,
                message: "Student invitation email could not be sent. Please try again."
            });
        }

        return res.status(200).json({
            success: true,
            message: "Student activated and invitation email sent successfully!",
            student: {
                id: student._id,
                name: student.name,
                email: student.email,
                isActive: student.isActive
            }
        });

    } catch (error) {
        console.error("Student status update error:", error);

        return res.status(500).json({
            success: false,
            message: "Failed to update student status"
        });
    }
};


// Resend password-setup invitation for a student who has not set a password yet.
export const resendStudentInvitation = async (req, res) => {
    try {
        const { id } = req.params;
        const student = await Student.findById(id).select("+password");
        if (!student || student.role !== "student") {
            return res.status(404).json({ success: false, message: "Student not found." });
        }
        if (student.password) {
            return res.status(400).json({ success: false, message: "This student already set a password. They can log in normally; an activation invitation is not needed." });
        }
        const frontendUrl = process.env.FRONTEND_URL?.replace(/\/+$/, "");
        if (!frontendUrl) {
            return res.status(500).json({ success: false, message: "Frontend URL is not configured." });
        }
        const activationToken = randomBytes(32).toString("hex");
        student.activationTokenHash = createHash("sha256").update(activationToken).digest("hex");
        student.activationTokenExpires = new Date(Date.now() + 24 * 60 * 60 * 1000);
        student.isActive = true;
        await student.save();
        const activationUrl = `${frontendUrl}/set-password?token=${activationToken}`;
        try {
            await sendInvitationEmail({ email: student.email, name: student.name, activationUrl });
        } catch (emailError) {
            student.isActive = false;
            student.activationTokenHash = undefined;
            student.activationTokenExpires = undefined;
            await student.save();
            return res.status(500).json({ success: false, message: "Invitation email could not be sent. Please try again." });
        }
        return res.status(200).json({ success: true, message: "New activation invitation sent successfully." });
    } catch (error) {
        console.error("Resend student invitation error:", error);
        return res.status(500).json({ success: false, message: "Failed to resend student invitation." });
    }
};

// Create faculty account and send secure password setup invitation
// Create a faculty account and send a secure password setup invitation.
export const createFaculty = async (req, res) => {
    try {
        const name = String(req.body.name || "").trim();
        const email = String(req.body.email || "").trim().toLowerCase();
        const branches = normalizeFacultyBranches(req.body.branches, req.body.branch);

        if (!name || !email || branches.length === 0) {
            return res.status(400).json({
                success: false,
                message: "Name, email, and at least one department are required."
            });
        }
        if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
            return res.status(400).json({ success: false, message: "Please enter a valid email address." });
        }

        const existing = await Student.findOne({ email });
        if (existing) {
            return res.status(409).json({ success: false, message: "This email already belongs to an account." });
        }

        const frontendUrl = process.env.FRONTEND_URL?.replace(/\/+$/, "");
        if (!frontendUrl) {
            return res.status(500).json({ success: false, message: "Frontend URL is not configured." });
        }

        const activationToken = randomBytes(32).toString("hex");
        const tokenHash = createHash("sha256").update(activationToken).digest("hex");
        const faculty = await Student.create({
            name,
            email,
            branch: branches[0],
            branches,
            role: "faculty",
            isActive: true,
            activationTokenHash: tokenHash,
            activationTokenExpires: new Date(Date.now() + 24 * 60 * 60 * 1000)
        });

        const activationUrl = `${frontendUrl}/set-password?token=${activationToken}`;
        try {
            await sendInvitationEmail({ email: faculty.email, name: faculty.name, activationUrl });
        } catch (emailError) {
            await Student.findByIdAndDelete(faculty._id);
            return res.status(500).json({ success: false, message: "Faculty invitation email could not be sent. Please try again." });
        }

        return res.status(201).json({
            success: true,
            message: "Faculty account created and invitation email sent.",
            faculty: {
                id: faculty._id,
                name: faculty.name,
                email: faculty.email,
                branch: faculty.branch,
                branches: faculty.branches,
                role: faculty.role,
                isActive: faculty.isActive
            }
        });
    } catch (error) {
        console.error("Create faculty error:", error);
        return res.status(500).json({ success: false, message: "Failed to create faculty account." });
    }
};

// List faculty and normalize older single-branch records for the UI.
export const getFaculty = async (req, res) => {
    try {
        const records = await Student.find({ role: "faculty" })
            .select("name email branch branches role isActive createdAt")
            .sort({ name: 1 });

        const faculty = records.map(person => {
            const item = person.toObject();
            item.branches = normalizeFacultyBranches(item.branches, item.branch);
            return item;
        });

        return res.status(200).json({ success: true, faculty });
    } catch (error) {
        console.error("Fetch faculty error:", error);
        return res.status(500).json({ success: false, message: "Failed to fetch faculty." });
    }
};

// Edit faculty profile and department assignments without changing login credentials.
export const updateFaculty = async (req, res) => {
    try {
        const { id } = req.params;
        const name = String(req.body.name || "").trim();
        const branches = normalizeFacultyBranches(req.body.branches, req.body.branch);

        if (!mongoose.Types.ObjectId.isValid(id)) {
            return res.status(400).json({ success: false, message: "Invalid faculty account." });
        }
        if (!name || branches.length === 0) {
            return res.status(400).json({ success: false, message: "Name and at least one department are required." });
        }

        const faculty = await Student.findOneAndUpdate(
            { _id: id, role: "faculty" },
            { $set: { name, branch: branches[0], branches } },
            { new: true, runValidators: true }
        ).select("name email branch branches role isActive createdAt");

        if (!faculty) {
            return res.status(404).json({ success: false, message: "Faculty account not found." });
        }

        return res.status(200).json({
            success: true,
            message: "Faculty details and department assignments updated.",
            faculty: {
                ...faculty.toObject(),
                branches: normalizeFacultyBranches(faculty.branches, faculty.branch)
            }
        });
    } catch (error) {
        console.error("Update faculty error:", error);
        return res.status(500).json({ success: false, message: "Failed to update faculty details." });
    }
};

// Faculty dashboard includes students from every department assigned to the faculty member.
export const getFacultyDashboard = async (req, res) => {
    try {
        const facultyUser = await Student.findById(req.user.id).select("name branch branches role");
        if (!facultyUser || facultyUser.role !== "faculty") {
            return res.status(403).json({ success: false, message: "Faculty access required." });
        }

        const branches = normalizeFacultyBranches(facultyUser.branches, facultyUser.branch);
        const studentFilter = { role: "student", branch: { $in: expandDepartmentMatchValues(branches) } };
        const students = await Student.find(studentFilter)
            .select("name email branch graduationYear isActive")
            .sort({ branch: 1, name: 1 });

        const studentIds = students.map(student => student._id);
        const interviews = studentIds.length
            ? await Interview.find({ studentId: { $in: studentIds } })
                .select("studentId completed averageScore createdAt")
                .sort({ createdAt: -1 })
            : [];

        const completed = interviews.filter(item => item.completed);
        const averageScore = completed.length
            ? completed.reduce((sum, item) => sum + (item.averageScore || 0), 0) / completed.length
            : 0;

        const studentRows = students.map(student => {
            const studentInterviews = interviews.filter(item => String(item.studentId) === String(student._id));
            const finished = studentInterviews.filter(item => item.completed && item.averageScore > 0);
            const avg = finished.length ? finished.reduce((sum, item) => sum + item.averageScore, 0) / finished.length : 0;
            return {
                ...student.toObject(),
                branch: normalizeDepartment(student.branch),
                interviewCount: studentInterviews.length,
                completedInterviews: finished.length,
                averageScore: Math.round(avg * 10) / 10
            };
        });
        const scoredStudents = studentRows.filter(student => student.completedInterviews > 0);
        const readiness = {
            ready: scoredStudents.filter(student => student.averageScore >= 75).length,
            developing: scoredStudents.filter(student => student.averageScore >= 50 && student.averageScore < 75).length,
            needsSupport: scoredStudents.filter(student => student.averageScore < 50).length,
            notAssessed: students.length - scoredStudents.length
        };
        const branchAnalytics = branches.map(branch => {
            const branchStudents = studentRows.filter(student => student.branch === branch);
            const assessed = branchStudents.filter(student => student.completedInterviews > 0);
            return { branch, students: branchStudents.length, assessed: assessed.length,
                averageScore: assessed.length ? Math.round(assessed.reduce((sum, student) => sum + student.averageScore, 0) / assessed.length * 10) / 10 : 0 };
        });
        return res.status(200).json({
            success: true,
            faculty: { name: facultyUser.name, branch: branches[0] || "", branches },
            stats: { totalStudents: students.length, activeStudents: students.filter(student => student.isActive).length,
                interviews: interviews.length, completedInterviews: completed.length, averageScore: Math.round(averageScore * 10) / 10 },
            analytics: { readiness, branchAnalytics, assessedStudents: scoredStudents.length },
            students: studentRows
        });
    } catch (error) {
        console.error("Faculty dashboard error:", error);
        return res.status(500).json({ success: false, message: "Failed to load faculty dashboard." });
    }
};


export async function getFacultyStudentPerformance(req, res) {
    try {
        const { studentId } = req.params;
        if (!mongoose.Types.ObjectId.isValid(studentId)) {
            return res.status(400).json({ success: false, message: "Invalid student ID." });
        }

        const faculty = await Student.findById(req.user.id).select("branch branches role");
        if (!faculty || faculty.role !== "faculty") {
            return res.status(403).json({ success: false, message: "Faculty access required." });
        }

        const assignedBranches = normalizeFacultyBranches(faculty.branches, faculty.branch);
        const student = await Student.findOne({
            _id: studentId,
            role: "student",
            branch: { $in: expandDepartmentMatchValues(assignedBranches) }
        }).select("name email branch graduationYear skills isActive");

        if (!student) {
            return res.status(404).json({ success: false, message: "Student not found in your assigned departments." });
        }

        const interviews = await Interview.find({ studentId: student._id })
            .select("role skills averageScore completed totalQuestions history createdAt updatedAt")
            .sort({ createdAt: -1 })
            .lean();

        const mentorFeedback = await MentorFeedback.find({ studentId: student._id })
            .populate("facultyId", "name")
            .sort({ createdAt: -1 })
            .lean();

        const completed = interviews.filter(interview => interview.completed);
        const scoredAnswers = completed.flatMap(interview =>
            (interview.history || [])
                .map(item => item.evaluation?.score)
                .filter(score => typeof score === "number")
        );
        const averageAnswerScore = scoredAnswers.length
            ? Math.round(scoredAnswers.reduce((sum, score) => sum + score, 0) / scoredAnswers.length * 10) / 10
            : 0;

        return res.status(200).json({
            success: true,
            student,
            summary: {
                totalInterviews: interviews.length,
                completedInterviews: completed.length,
                averageInterviewScore: completed.length
                    ? Math.round(completed.reduce((sum, interview) => sum + (interview.averageScore || 0), 0) / completed.length * 10) / 10
                    : 0,
                averageAnswerScore,
                questionsEvaluated: scoredAnswers.length
            },
            interviews,
            mentorFeedback
        });
    } catch (error) {
        console.error("Faculty student performance error:", error);
        return res.status(500).json({ success: false, message: "Failed to load student performance." });
    }
}


export async function createFacultyMentorFeedback(req, res) {
    try {
        const { studentId } = req.params;
        const { feedback, strengths = [], improvementAreas = [], actionItems = [], followUpDate = null } = req.body;

        if (!mongoose.Types.ObjectId.isValid(studentId)) {
            return res.status(400).json({ success: false, message: "Invalid student ID." });
        }
        if (typeof feedback !== "string" || !feedback.trim()) {
            return res.status(400).json({ success: false, message: "Please enter mentoring feedback." });
        }
        const faculty = await Student.findById(req.user.id).select("branch branches role");
        if (!faculty || faculty.role !== "faculty") {
            return res.status(403).json({ success: false, message: "Faculty access required." });
        }
        const assignedBranches = normalizeFacultyBranches(faculty.branches, faculty.branch);
        const student = await Student.findOne({
            _id: studentId, role: "student", branch: { $in: assignedBranches }
        }).select("_id");
        if (!student) {
            return res.status(404).json({ success: false, message: "Student not found in your assigned departments." });
        }
        const cleanList = value => Array.isArray(value)
            ? value.map(item => String(item).trim()).filter(Boolean).slice(0, 20)
            : [];
        let parsedFollowUp = null;
        if (followUpDate) {
            parsedFollowUp = new Date(followUpDate);
            if (Number.isNaN(parsedFollowUp.getTime())) {
                return res.status(400).json({ success: false, message: "Invalid follow-up date." });
            }
        }
        const note = await MentorFeedback.create({
            studentId: student._id,
            facultyId: faculty._id,
            feedback: feedback.trim(),
            strengths: cleanList(strengths),
            improvementAreas: cleanList(improvementAreas),
            actionItems: cleanList(actionItems),
            followUpDate: parsedFollowUp
        });
        await note.populate("facultyId", "name");
        return res.status(201).json({ success: true, message: "Mentoring feedback saved.", note });
    } catch (error) {
        console.error("Create faculty mentoring feedback error:", error);
        return res.status(500).json({ success: false, message: "Failed to save mentoring feedback." });
    }
}

export async function updateFacultyMentorFeedbackStatus(req, res) {
    try {
        const { studentId, feedbackId } = req.params;
        const { status } = req.body;
        if (!mongoose.Types.ObjectId.isValid(studentId) || !mongoose.Types.ObjectId.isValid(feedbackId)) {
            return res.status(400).json({ success: false, message: "Invalid student or feedback ID." });
        }
        if (!["pending", "in_progress", "completed"].includes(status)) {
            return res.status(400).json({ success: false, message: "Invalid mentoring status." });
        }
        const faculty = await Student.findById(req.user.id).select("branch branches role");
        if (!faculty || faculty.role !== "faculty") {
            return res.status(403).json({ success: false, message: "Faculty access required." });
        }
        const assignedBranches = normalizeFacultyBranches(faculty.branches, faculty.branch);
        const student = await Student.findOne({
            _id: studentId, role: "student", branch: { $in: assignedBranches }
        }).select("_id");
        if (!student) {
            return res.status(404).json({ success: false, message: "Student not found in your assigned departments." });
        }
        const note = await MentorFeedback.findOneAndUpdate(
            { _id: feedbackId, studentId: student._id },
            { $set: { status } },
            { new: true, runValidators: true }
        ).populate("facultyId", "name");
        if (!note) {
            return res.status(404).json({ success: false, message: "Mentoring note not found or you do not have permission to update it." });
        }
        return res.status(200).json({ success: true, note });
    } catch (error) {
        console.error("Update faculty mentoring status error:", error);
        return res.status(500).json({ success: false, message: "Failed to update mentoring status." });
    }
}

export async function getStudentPerformanceAnalytics(req, res) {
    try {
        const totalInterviews = await Interview.countDocuments();

        const completedInterviews = await Interview.countDocuments({
            completed: true
        });

        const pendingInterviews = await Interview.countDocuments({
            completed: false
        });

        const scoreStats = await Interview.aggregate([
            {
                $match: {
                    completed: true,
                    averageScore: { $gt: 0 }
                }
            },
            {
                $group: {
                    _id: null,
                    averageScore: { $avg: "$averageScore" },
                    highestScore: { $max: "$averageScore" }
                }
            }
        ]);

        return res.status(200).json({
            success: true,
            analytics: {
                totalInterviews,
                completedInterviews,
                pendingInterviews,
                overallAverageScore: scoreStats[0]?.averageScore || 0,
                highestScore: scoreStats[0]?.highestScore || 0
            }
        });
    } catch (error) {
        console.error("Performance Analytics Error:", error);

        return res.status(500).json({
            success: false,
            message: "Failed to fetch performance analytics.",
            error: error.message
        });
    }
}

export async function getTopPerformingStudents(req, res) {
    try {
        const topStudents = await Interview.aggregate([
            {
                $match: {
                    completed: true,
                    averageScore: { $gt: 0 }
                }
            },
            {
                $group: {
                    _id: "$studentId",
                    averageScore: { $avg: "$averageScore" },
                    completedInterviews: { $sum: 1 }
                }
            },
            {
                $sort: {
                    averageScore: -1
                }
            },
            {
                $limit: 10
            },
            {
                $lookup: {
                    from: "students",
                    localField: "_id",
                    foreignField: "_id",
                    as: "student"
                }
            },
            {
                $unwind: "$student"
            },
            {
                $project: {
                    _id: 1,
                    name: "$student.name",
                    email: "$student.email",
                    branch: "$student.branch",
                    averageScore: 1,
                    completedInterviews: 1
                }
            }
        ]);

        const normalizedTopStudents = topStudents.map(student => ({
            ...student,
            branch: normalizeDepartment(student.branch)
        }));

        return res.status(200).json({
            success: true,
            count: normalizedTopStudents.length,
            topStudents: normalizedTopStudents
        });

    } catch (error) {
        console.error("Top Students Analytics Error:", error);

        return res.status(500).json({
            success: false,
            message: "Failed to fetch top performing students.",
            error: error.message
        });
    }
}

export async function getBranchPerformanceAnalytics(req, res) {
    try {
        const branchAnalytics = await Interview.aggregate([
            {
                $match: {
                    completed: true,
                    averageScore: { $gt: 0 }
                }
            },
            {
                $lookup: {
                    from: "students",
                    localField: "studentId",
                    foreignField: "_id",
                    as: "student"
                }
            },
            {
                $unwind: "$student"
            },
            {
                $group: {
                    _id: "$student.branch",
                    totalInterviews: { $sum: 1 },
                    averageScore: { $avg: "$averageScore" },
                    highestScore: { $max: "$averageScore" }
                }
            },
            {
                $sort: {
                    averageScore: -1
                }
            }
        ]);

        const combinedBranches = new Map();
        for (const item of branchAnalytics) {
            const department = normalizeDepartment(item._id) || "Unknown";
            const existing = combinedBranches.get(department) || {
                _id: department,
                totalInterviews: 0,
                totalScore: 0,
                highestScore: 0
            };
            existing.totalInterviews += item.totalInterviews;
            existing.totalScore += item.averageScore * item.totalInterviews;
            existing.highestScore = Math.max(existing.highestScore, item.highestScore || 0);
            combinedBranches.set(department, existing);
        }

        const normalizedBranchAnalytics = [...combinedBranches.values()]
            .map(item => ({
                _id: item._id,
                totalInterviews: item.totalInterviews,
                averageScore: item.totalInterviews ? item.totalScore / item.totalInterviews : 0,
                highestScore: item.highestScore
            }))
            .sort((a, b) => b.averageScore - a.averageScore);

        return res.status(200).json({
            success: true,
            branches: normalizedBranchAnalytics
        });

    } catch (error) {
        console.error("Branch Performance Analytics Error:", error);

        return res.status(500).json({
            success: false,
            message: "Failed to fetch branch performance analytics.",
            error: error.message
        });
    }
}


// Placement drive management (Placement Officer / Admin)
import PlacementDrive from "../models/PlacementDrive.js";

export async function createPlacementDrive(req, res) {
    try {
        const {
            companyName, jobRole, jobDescription = "", location = "",
            packageLPA = null, eligibleBranches = [], graduationYears = [],
            minimumCGPA = null, requiredSkills = [], applicationDeadline,
            driveDate = null, status = "draft"
        } = req.body;

        if (!companyName?.trim() || !jobRole?.trim() || !applicationDeadline) {
            return res.status(400).json({ success: false, message: "Company name, job role and application deadline are required." });
        }
        const deadline = new Date(applicationDeadline);
        const scheduledDate = driveDate ? new Date(driveDate) : null;
        if (Number.isNaN(deadline.getTime()) || (driveDate && Number.isNaN(scheduledDate.getTime()))) {
            return res.status(400).json({ success: false, message: "Please provide valid drive dates." });
        }
        if (!["draft", "open", "closed", "completed"].includes(status)) {
            return res.status(400).json({ success: false, message: "Invalid placement drive status." });
        }
        const numericPackage = packageLPA === "" || packageLPA === null ? null : Number(packageLPA);
        const numericCGPA = minimumCGPA === "" || minimumCGPA === null ? null : Number(minimumCGPA);
        if (numericPackage !== null && (!Number.isFinite(numericPackage) || numericPackage < 0)) {
            return res.status(400).json({ success: false, message: "Package must be a valid non-negative number." });
        }
        if (numericCGPA !== null && (!Number.isFinite(numericCGPA) || numericCGPA < 0 || numericCGPA > 10)) {
            return res.status(400).json({ success: false, message: "Minimum CGPA must be between 0 and 10." });
        }
        const cleanStrings = values => Array.isArray(values) ? [...new Set(values.map(v => String(v).trim()).filter(Boolean))] : [];
        const years = Array.isArray(graduationYears) ? [...new Set(graduationYears.map(Number).filter(y => Number.isInteger(y) && y >= 2000 && y <= 2100))] : [];

        const drive = await PlacementDrive.create({
            companyName: companyName.trim(), jobRole: jobRole.trim(),
            jobDescription: String(jobDescription).trim(), location: String(location).trim(),
            packageLPA: numericPackage, eligibleBranches: normalizeDepartmentList(cleanStrings(eligibleBranches)),
            graduationYears: years, minimumCGPA: numericCGPA,
            requiredSkills: cleanStrings(requiredSkills), applicationDeadline: deadline,
            driveDate: scheduledDate, status, createdBy: req.user.id
        });
        return res.status(201).json({ success: true, message: "Placement drive created.", drive });
    } catch (error) {
        console.error("Create placement drive error:", error);
        return res.status(500).json({ success: false, message: "Failed to create placement drive." });
    }
}

export async function getPlacementDrives(req, res) {
    try {
        const { status, search } = req.query;
        const filter = {};
        if (status && ["draft", "open", "closed", "completed"].includes(status)) filter.status = status;
        if (search?.trim()) {
            const escaped = search.trim().replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
            filter.$or = [
                { companyName: { $regex: escaped, $options: "i" } },
                { jobRole: { $regex: escaped, $options: "i" } }
            ];
        }
        const drives = await PlacementDrive.find(filter)
            .populate("createdBy", "name")
            .sort({ createdAt: -1 }).lean();
        return res.status(200).json({ success: true, count: drives.length, drives });
    } catch (error) {
        console.error("Get placement drives error:", error);
        return res.status(500).json({ success: false, message: "Failed to fetch placement drives." });
    }
}

export async function updatePlacementDrive(req, res) {
    try {
        const { id } = req.params;
        if (!mongoose.Types.ObjectId.isValid(id)) {
            return res.status(400).json({ success: false, message: "Invalid placement drive ID." });
        }
        const allowed = ["companyName", "jobRole", "jobDescription", "location", "packageLPA", "eligibleBranches", "graduationYears", "minimumCGPA", "requiredSkills", "applicationDeadline", "driveDate", "status"];
        const updates = {};
        for (const key of allowed) if (req.body[key] !== undefined) updates[key] = req.body[key];
        if (updates.eligibleBranches !== undefined) {
            const submittedBranches = Array.isArray(updates.eligibleBranches)
                ? updates.eligibleBranches
                : String(updates.eligibleBranches || "").split(",");
            updates.eligibleBranches = normalizeDepartmentList(submittedBranches);
        }
        if (updates.companyName !== undefined && !String(updates.companyName).trim()) return res.status(400).json({ success: false, message: "Company name cannot be empty." });
        if (updates.jobRole !== undefined && !String(updates.jobRole).trim()) return res.status(400).json({ success: false, message: "Job role cannot be empty." });
        if (updates.status !== undefined && !["draft", "open", "closed", "completed"].includes(updates.status)) return res.status(400).json({ success: false, message: "Invalid placement drive status." });
        if (updates.minimumCGPA !== undefined && updates.minimumCGPA !== null && (Number(updates.minimumCGPA) < 0 || Number(updates.minimumCGPA) > 10)) return res.status(400).json({ success: false, message: "Minimum CGPA must be between 0 and 10." });
        const drive = await PlacementDrive.findByIdAndUpdate(id, { $set: updates }, { new: true, runValidators: true });
        if (!drive) return res.status(404).json({ success: false, message: "Placement drive not found." });
        return res.status(200).json({ success: true, drive });
    } catch (error) {
        console.error("Update placement drive error:", error);
        return res.status(500).json({ success: false, message: "Failed to update placement drive." });
    }
}


// Student placement drive discovery and applications
import PlacementApplication from "../models/PlacementApplication.js";

function checkDriveEligibility(drive, student) {
    const reasons = [];
    const branch = normalizeDepartment(student.branch);
    const eligibleBranches = normalizeDepartmentList(drive.eligibleBranches || []);
    if (eligibleBranches.length && !eligibleBranches.includes(branch)) {
        reasons.push("Your branch is not included in this drive.");
    }
    if (drive.graduationYears?.length && !drive.graduationYears.includes(Number(student.graduationYear))) {
        reasons.push("Your graduation year is not eligible.");
    }
    const studentSkills = (student.skills || []).map(value => String(value).trim().toLowerCase());
    const missingSkills = (drive.requiredSkills || []).filter(skill => !studentSkills.includes(String(skill).trim().toLowerCase()));
    if (missingSkills.length) reasons.push("Missing required skills: " + missingSkills.join(", ") + ".");
    if (drive.minimumCGPA != null) {
        if (student.cgpa == null) reasons.push("Add your CGPA to your profile to check this drive’s minimum CGPA requirement.");
        else if (Number(student.cgpa) < Number(drive.minimumCGPA)) reasons.push(`Your CGPA (${student.cgpa}) is below the required minimum (${drive.minimumCGPA}).`);
    }
    return { eligible: reasons.length === 0, reasons };
}

export async function getStudentPlacementDrives(req, res) {
    try {
        const student = await Student.findById(req.user.id).select("name branch graduationYear cgpa skills role");
        if (!student || student.role !== "student") return res.status(404).json({ success: false, message: "Student profile not found." });
        const academicYear = classifyStudentAcademicYear(student.graduationYear);
        if (academicYear.status !== "current" || academicYear.yearOfStudy !== 4) {
            return res.status(403).json({ success: false, message: "Placement drives are available only to verified final-year students." });
        }
        const drives = await PlacementDrive.find({ status: "open", applicationDeadline: { $gte: new Date() } }).sort({ applicationDeadline: 1 }).lean();
        const applications = await PlacementApplication.find({ studentId: student._id }).select("driveId status appliedAt").lean();
        const applicationMap = new Map(applications.map(application => [String(application.driveId), application]));
        const result = drives.map(drive => {
            const application = applicationMap.get(String(drive._id));
            return { ...drive, eligibility: checkDriveEligibility(drive, student), application: application || null };
        });
        return res.status(200).json({ success: true, student: { branch: student.branch, graduationYear: student.graduationYear, cgpa: student.cgpa, skills: student.skills }, count: result.length, drives: result });
    } catch (error) {
        console.error("Student placement drives error:", error);
        return res.status(500).json({ success: false, message: "Failed to load placement drives." });
    }
}

export async function applyToPlacementDrive(req, res) {
    try {
        const { id } = req.params;
        if (!mongoose.Types.ObjectId.isValid(id)) return res.status(400).json({ success: false, message: "Invalid placement drive ID." });
        const student = await Student.findById(req.user.id).select("branch graduationYear cgpa skills role");
        if (!student || student.role !== "student") return res.status(404).json({ success: false, message: "Student profile not found." });
        const academicYear = classifyStudentAcademicYear(student.graduationYear);
        if (academicYear.status !== "current" || academicYear.yearOfStudy !== 4) {
            return res.status(403).json({ success: false, message: "Only verified final-year students can apply to placement drives." });
        }
        const drive = await PlacementDrive.findOne({ _id: id, status: "open", applicationDeadline: { $gte: new Date() } });
        if (!drive) return res.status(400).json({ success: false, message: "This drive is closed or its application deadline has passed." });
        const eligibility = checkDriveEligibility(drive, student);
        if (!eligibility.eligible) return res.status(400).json({ success: false, message: "You are not eligible for this drive.", reasons: eligibility.reasons });
        const existing = await PlacementApplication.findOne({ driveId: drive._id, studentId: student._id });
        if (existing) return res.status(409).json({ success: false, message: "You have already applied to this drive.", application: existing });
        const application = await PlacementApplication.create({ driveId: drive._id, studentId: student._id });
        return res.status(201).json({ success: true, message: "Application submitted successfully.", application, notice: undefined });
    } catch (error) {
        if (error.code === 11000) return res.status(409).json({ success: false, message: "You have already applied to this drive." });
        console.error("Apply to placement drive error:", error);
        return res.status(500).json({ success: false, message: "Failed to submit placement application." });
    }
}
