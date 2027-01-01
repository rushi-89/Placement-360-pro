import mongoose from "mongoose";
import Interview from "../models/Interview.js";
import MentorFeedback from "../models/MentorFeedback.js";
import ExcelJS from "exceljs";
import Student from "../models/Student.js";
import Faculty from "../models/Faculty.js";
import PlacementOfficer from "../models/PlacementOfficer.js";
import Resume from "../models/Resume.js";
import { randomBytes, createHash } from "crypto";
import { sendInvitationEmail, sendAccountReactivationEmail, sendPlacementDriveAnnouncementEmail } from "../config/emailService.js";
import { DEPARTMENTS, normalizeDepartment, normalizeDepartmentList, getDepartmentMatchValues, expandDepartmentMatchValues } from "../utils/departmentUtils.js";
import { getCurrentAcademicYear, classifyStudentAcademicYear } from "../utils/academicYear.js";
import { APPLICATION_STATUSES, isValidApplicationStatus, getApplicationStatusHistory } from "../utils/applicationStatus.js";

const normalizeFacultyBranches = (branches, fallbackBranch = "") =>
    normalizeDepartmentList(Array.isArray(branches) ? branches : [fallbackBranch]);

const isOutsidePlacementOfficerFinalYear = (req, student) =>
    req.user?.role === "placementOfficer" &&
    Number(student?.graduationYear) !== getCurrentAcademicYear().endYear;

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

const IMPORT_BRANCH_ALIASES = new Map([
    ["CSE", "CSE"],
    ["IT", "IT"],
    ["ENTC", "ENTC"],
    ["MECH", "Mechanical"],
    ["ME", "Mechanical"],
    ["MECHANICAL", "Mechanical"],
    ["EE", "Electrical"],
    ["EEE", "Electrical"],
    ["ELECTRICAL", "Electrical"],
    ["CE", "Civil"],
    ["CIVIL", "Civil"],
    ["CHEM", "Chemical"],
    ["CHE", "Chemical"],
    ["CHEMICAL", "Chemical"],
    ["INSTRU", "Instrumentation"],
    ["INSTR", "Instrumentation"],
    ["INSTRUMENTATION", "Instrumentation"],
    ["TX", "Textile"],
    ["TT", "Textile"],
    ["TEXTILE", "Textile"],
    ["PROD", "Production"],
    ["PRODUCTION", "Production"]
]);

const normalizeImportBranch = value => {
    const key = String(value || "").trim().toUpperCase().replace(/[^A-Z0-9]/g, "");
    return IMPORT_BRANCH_ALIASES.get(key) || normalizeDepartment(value);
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
        registrationId: ["registrationid", "registrationnumber", "registrationno", "prn", "rollno"],
        firstName: ["firstname"],
        middleName: ["middlename"],
        lastName: ["lastname", "surname"],
        email: ["collegeemail", "collegeemailid", "email", "emailid", "studentemail"],
        phoneNumber: ["phonenumber", "phone", "mobilenumber", "mobile", "contactnumber"],
        branch: ["branch", "department"],
        cgpa: ["cgpa", "cpi"],
        yearGap: ["yeargap", "gapyears", "academicgap"],
        graduationYear: ["graduationyear", "graduation", "passoutyear", "yearofgraduation"]
    };
    const columnIndex = {};
    for (const [field, options] of Object.entries(aliases)) {
        columnIndex[field] = options.map(option => headerMap.get(option)).find(index => index !== undefined);
    }

    const requiredFields = [
        "registrationId",
        "firstName",
        "lastName",
        "email",
        "phoneNumber",
        "branch",
        "cgpa",
        "yearGap",
        "graduationYear"
    ];
    const missingColumns = requiredFields.filter(field => columnIndex[field] === undefined);
    if (missingColumns.length) {
        const labels = {
            registrationId: "registrationId",
            firstName: "firstName",
            lastName: "lastName",
            email: "collegeEmail",
            phoneNumber: "phoneNumber",
            branch: "branch",
            cgpa: "cgpa",
            yearGap: "yearGap",
            graduationYear: "graduationYear"
        };
        return {
            totalRows: matrix.length - 1,
            validStudents: [],
            errors: [{
                row: 1,
                message: "Missing required columns: " + missingColumns.map(field => labels[field]).join(", ")
                    + ". middleName is optional."
            }]
        };
    }

    const approvedBranches = new Set(DEPARTMENTS);

    const seenEmails = new Set();
    const seenRegistrationIds = new Set();
    const validStudents = [];
    const errors = [];

    for (let index = 1; index < matrix.length; index += 1) {
        const row = matrix[index];
        const valueAt = field => columnIndex[field] === undefined
            ? ""
            : String(row[columnIndex[field]] ?? "").trim();

        if (!row.some(value => String(value ?? "").trim())) continue;

        const registrationId = valueAt("registrationId").toUpperCase();
        const firstName = valueAt("firstName");
        const middleName = valueAt("middleName");
        const lastName = valueAt("lastName");
        const name = [firstName, middleName, lastName].filter(Boolean).join(" ");
        const email = valueAt("email").toLowerCase();
        const phoneNumber = valueAt("phoneNumber").replace(/[\s()-]/g, "");
        const rawBranch = valueAt("branch");
        const branch = normalizeImportBranch(rawBranch);
        const cgpaText = valueAt("cgpa");
        const cgpa = Number(cgpaText);
        const yearGapText = valueAt("yearGap");
        const yearGap = Number(yearGapText);
        const graduationYearText = valueAt("graduationYear");
        const graduationYear = Number(graduationYearText);

        const rowErrors = [];
        const duplicateEmail = Boolean(email && seenEmails.has(email));
        const duplicateRegistrationId = Boolean(registrationId && seenRegistrationIds.has(registrationId));
        if (email) seenEmails.add(email);
        if (registrationId) seenRegistrationIds.add(registrationId);

        if (!registrationId || registrationId.length > 50) {
            rowErrors.push("Registration ID is required and must be 50 characters or fewer.");
        }
        if (!firstName || firstName.length > 50) {
            rowErrors.push("First name is required and must be 50 characters or fewer.");
        }
        if (middleName.length > 50) rowErrors.push("Middle name must be 50 characters or fewer.");
        if (!lastName || lastName.length > 50) {
            rowErrors.push("Last name is required and must be 50 characters or fewer.");
        }
        if (!name || name.length > 100) rowErrors.push("The full student name must be 100 characters or fewer.");
        if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
            rowErrors.push("A valid college email address is required.");
        }
        if (!phoneNumber || !/^\+?\d{10,15}$/.test(phoneNumber)) {
            rowErrors.push("A valid phone number is required (10–15 digits; country code is allowed).");
        }
        if (!rawBranch || !approvedBranches.has(branch)) {
            rowErrors.push("Branch is missing or not supported. Use CSE, IT, ENTC, MECH, EE, CE, CHEM, INSTRU, TX or PROD.");
        }
        if (cgpaText === "" || !Number.isFinite(cgpa) || cgpa < 0 || cgpa > 10) {
            rowErrors.push("CGPA is required and must be a number between 0 and 10.");
        }
        if (yearGapText === "" || !/^\d+$/.test(yearGapText) || !Number.isInteger(yearGap) || yearGap < 0 || yearGap > 20) {
            rowErrors.push("Year gap is required and must be a whole number between 0 and 20 (enter 0 for no gap).");
        }
        if (!/^\d{4}$/.test(graduationYearText) || !Number.isInteger(graduationYear) || graduationYear < 2000 || graduationYear > 2100) {
            rowErrors.push("Graduation year must be a four-digit year between 2000 and 2100.");
        } else if (classifyStudentAcademicYear(graduationYear).status !== "current") {
            const academicYear = getCurrentAcademicYear();
            rowErrors.push("Graduation year must place the student in one of the four active cohorts for "
                + academicYear.label + " (" + academicYear.endYear + "–" + (academicYear.endYear + 3) + ").");
        }
        if (duplicateEmail) rowErrors.push("Duplicate college email address in this file.");
        if (duplicateRegistrationId) rowErrors.push("Duplicate registration ID in this file.");

        if (rowErrors.length) {
            errors.push({ row: index + 1, name, email, registrationId, message: rowErrors.join(" ") });
            continue;
        }

        validStudents.push({
            registrationId,
            firstName,
            middleName,
            lastName,
            name,
            email,
            phoneNumber,
            branch,
            cgpa,
            yearGap,
            graduationYear,
            role: "student",
            isActive: false,
            sourceRow: index + 1
        });
    }

    const emails = validStudents.map(student => student.email);
    const registrationIds = validStudents.map(student => student.registrationId);
    const [existingStudents, existingFaculty, existingPlacementOfficers] = await Promise.all([
        (emails.length || registrationIds.length)
            ? Student.find({
                $or: [
                    { email: { $in: emails } },
                    { registrationId: { $in: registrationIds } }
                ]
            }).select("email registrationId")
            : Promise.resolve([]),
        emails.length ? Faculty.find({ email: { $in: emails } }).select("email") : Promise.resolve([]),
        emails.length ? PlacementOfficer.find({ email: { $in: emails } }).select("email") : Promise.resolve([])
    ]);

    const existingEmails = new Set([
        ...existingStudents, ...existingFaculty, ...existingPlacementOfficers
    ].map(person => String(person.email || "").toLowerCase()));
    const existingRegistrationIds = new Set(existingStudents
        .map(student => String(student.registrationId || "").trim().toUpperCase()));
    const newStudents = [];

    for (const student of validStudents) {
        const rowIssues = [];
        if (existingEmails.has(student.email)) rowIssues.push("This college email address already exists in Placement 360.");
        if (existingRegistrationIds.has(student.registrationId)) rowIssues.push("This registration ID already exists in Placement 360.");

        if (rowIssues.length) {
            errors.push({
                row: student.sourceRow,
                name: student.name,
                email: student.email,
                registrationId: student.registrationId,
                message: rowIssues.join(" ")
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

        const documents = preview.validStudents.map(({ sourceRow, ...student }) => ({
            ...student,
            _id: new mongoose.Types.ObjectId()
        }));
        const failedIndexes = new Set();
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
                    failedIndexes.add(writeError.index);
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

        const importedStudentIds = documents
            .filter((student, index) => !failedIndexes.has(index))
            .map(student => student._id.toString());

        return res.status(200).json({
            success: true,
            message: "Student import completed. Send activation invitations to finish onboarding.",
            summary: {
                totalRows: preview.totalRows,
                validRecords: documents.length,
                imported: importedCount,
                skipped: preview.errors.length
            },
            studentIds: importedStudentIds,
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

// Send secure password-setup invitations for students created by a confirmed bulk import.
export const sendStudentInvitations = async (req, res) => {
    try {
        const studentIds = Array.isArray(req.body.studentIds)
            ? [...new Set(req.body.studentIds.map(id => String(id)))]
            : [];

        if (!studentIds.length || studentIds.length > 500) {
            return res.status(400).json({ success: false, message: "Select between 1 and 500 imported students to invite." });
        }
        if (studentIds.some(id => !mongoose.Types.ObjectId.isValid(id))) {
            return res.status(400).json({ success: false, message: "The student selection contains an invalid ID." });
        }

        const frontendUrl = process.env.FRONTEND_URL?.replace(/\/+$/, "");
        if (!frontendUrl) {
            return res.status(500).json({ success: false, message: "Frontend URL is not configured." });
        }

        const students = await Student.find({
            _id: { $in: studentIds },
            role: "student",
            isActive: false
        }).select("+password");

        const sent = [];
        const failed = [];
        const skipped = studentIds.length - students.length;

        for (const student of students) {
            if (student.password) {
                failed.push({ email: student.email, message: "This account already has a password and was not invited." });
                continue;
            }

            const activationToken = randomBytes(32).toString("hex");
            student.activationTokenHash = createHash("sha256").update(activationToken).digest("hex");
            student.activationTokenExpires = new Date(Date.now() + 24 * 60 * 60 * 1000);
            student.isActive = true;

            try {
                await student.save();
                await sendInvitationEmail({
                    email: student.email,
                    name: student.name,
                    activationUrl: `${frontendUrl}/set-password?token=${activationToken}`
                });
                sent.push({ email: student.email });
            } catch (emailError) {
                console.error("Bulk student invitation failed:", student.email, emailError);
                student.isActive = false;
                student.activationTokenHash = undefined;
                student.activationTokenExpires = undefined;
                await student.save();
                failed.push({ email: student.email, message: emailError.message || "Invitation email could not be sent." });
            }
        }

        return res.status(200).json({
            success: failed.length === 0,
            message: "Invitation sending completed.",
            summary: { requested: studentIds.length, sent: sent.length, failed: failed.length, skipped },
            sent,
            errors: failed
        });
    } catch (error) {
        console.error("Bulk student invitation error:", error);
        return res.status(500).json({ success: false, message: "Unable to send student invitations." });
    }
};

// Create one student manually and send a secure password-setup invitation.
export const createStudent = async (req, res) => {
    try {
        // Keep single-student entry aligned with the CSV importer:
        // registration ID, first/middle/last name, college email, phone,
        // branch, CGPA, year gap and graduation year use the same rules.
        const registrationId = String(req.body.registrationId || "").trim().toUpperCase();
        const firstName = String(req.body.firstName || "").trim();
        const middleName = String(req.body.middleName || "").trim();
        const lastName = String(req.body.lastName || "").trim();
        const name = [firstName, middleName, lastName].filter(Boolean).join(" ");
        const email = String(req.body.email || "").trim().toLowerCase();
        const phoneNumber = String(req.body.phoneNumber || "").replace(/[\s()-]/g, "");
        const rawBranch = String(req.body.branch || "").trim();
        const branch = normalizeImportBranch(rawBranch);
        const cgpaText = String(req.body.cgpa ?? "").trim();
        const cgpa = Number(cgpaText);
        const yearGapText = String(req.body.yearGap ?? "").trim();
        const yearGap = Number(yearGapText);
        const graduationYearText = String(req.body.graduationYear ?? "").trim();
        const graduationYear = Number(graduationYearText);
        const rawSkills = req.body.skills;

        const skills = [...new Set(
            (Array.isArray(rawSkills) ? rawSkills : String(rawSkills || "").split(","))
                .map(skill => String(skill).trim())
                .filter(Boolean)
        )];

        if (!registrationId || registrationId.length > 50) {
            return res.status(400).json({
                success: false,
                message: "Registration ID is required and must be 50 characters or fewer."
            });
        }
        if (!firstName || firstName.length > 50) {
            return res.status(400).json({
                success: false,
                message: "First name is required and must be 50 characters or fewer."
            });
        }
        if (middleName.length > 50) {
            return res.status(400).json({
                success: false,
                message: "Middle name must be 50 characters or fewer."
            });
        }
        if (!lastName || lastName.length > 50) {
            return res.status(400).json({
                success: false,
                message: "Last name is required and must be 50 characters or fewer."
            });
        }
        if (!name || name.length > 100) {
            return res.status(400).json({
                success: false,
                message: "The full student name must be 100 characters or fewer."
            });
        }
        if (!email || email.length > 254 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
            return res.status(400).json({
                success: false,
                message: "A valid college email address is required."
            });
        }
        if (!/^\+?\d{10,15}$/.test(phoneNumber)) {
            return res.status(400).json({
                success: false,
                message: "A valid phone number is required (10–15 digits; country code is allowed)."
            });
        }

        const approvedBranches = new Set(DEPARTMENTS);
        if (!rawBranch || !approvedBranches.has(branch)) {
            return res.status(400).json({
                success: false,
                message: "Please select an approved Placement 360 branch."
            });
        }

        if (cgpaText === "" || !Number.isFinite(cgpa) || cgpa < 0 || cgpa > 10) {
            return res.status(400).json({
                success: false,
                message: "CGPA is required and must be a number between 0 and 10."
            });
        }
        if (yearGapText === "" || !/^\d+$/.test(yearGapText) || !Number.isInteger(yearGap) || yearGap < 0 || yearGap > 20) {
            return res.status(400).json({
                success: false,
                message: "Year gap is required and must be a whole number between 0 and 20 (enter 0 for no gap)."
            });
        }
        if (!/^\d{4}$/.test(graduationYearText) || !Number.isInteger(graduationYear) || graduationYear < 2000 || graduationYear > 2100) {
            return res.status(400).json({
                success: false,
                message: "Graduation year must be a four-digit year between 2000 and 2100."
            });
        }

        const academicYear = getCurrentAcademicYear();
        if (classifyStudentAcademicYear(graduationYear).status !== "current") {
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

        const existing = await Student.findOne({
            $or: [{ email }, { registrationId }]
        }).select("email registrationId");
        const existingOfficer = await PlacementOfficer.findOne({ email }).select("email");
        const existingFaculty = await Faculty.findOne({ email }).select("email");

        if (existing || existingOfficer || existingFaculty) {
            const duplicate = existing?.email === email || existingOfficer || existingFaculty
                ? "This college email address already belongs to an account."
                : "This registration ID already belongs to a student.";
            return res.status(409).json({ success: false, message: duplicate });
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
            registrationId,
            firstName,
            middleName,
            lastName,
            phoneNumber,
            yearGap,
            name,
            email,
            branch,
            cgpa,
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
                registrationId: student.registrationId,
                firstName: student.firstName,
                middleName: student.middleName,
                lastName: student.lastName,
                name: student.name,
                email: student.email,
                phoneNumber: student.phoneNumber,
                branch: student.branch,
                cgpa: student.cgpa,
                yearGap: student.yearGap,
                graduationYear: student.graduationYear,
                skills: student.skills,
                role: student.role,
                isActive: student.isActive
            }
        });
    } catch (error) {
        if (error.code === 11000) {
            const duplicateField = error.keyPattern?.registrationId ? "registration ID" : "college email address";
            return res.status(409).json({
                success: false,
                message: "This " + duplicateField + " already belongs to a student."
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
        const academicYear = getCurrentAcademicYear();
        const isPlacementOfficer = req.user?.role === "placementOfficer";
        const studentFilter = { role: "student" };
        if (isPlacementOfficer) studentFilter.graduationYear = academicYear.endYear;
        const finalYearFilter = { role: "student", graduationYear: academicYear.endYear };

        const [
            totalStudents, activeStudents, inactiveStudents,
            branchStats, graduationYearGroups, finalYearBranchGroups
        ] = await Promise.all([
            Student.countDocuments(studentFilter),
            Student.countDocuments({ ...studentFilter, isActive: true }),
            Student.countDocuments({ ...studentFilter, isActive: false }),
            Student.aggregate([
                { $match: studentFilter },
                { $group: { _id: "$branch", count: { $sum: 1 } } },
                { $sort: { count: -1 } }
            ]),
            Student.aggregate([
                { $match: studentFilter },
                { $group: { _id: "$graduationYear", count: { $sum: 1 } } },
                { $sort: { _id: 1 } }
            ]),
            Student.aggregate([
                { $match: finalYearFilter },
                { $group: {
                    _id: "$branch",
                    count: { $sum: 1 },
                    active: { $sum: { $cond: ["$isActive", 1, 0] } }
                } }
            ])
        ]);

        const combinedBranchStatsMap = new Map();
        for (const item of branchStats) {
            const department = normalizeDepartment(item._id) || "Unknown";
            combinedBranchStatsMap.set(department, (combinedBranchStatsMap.get(department) || 0) + item.count);
        }
        const combinedBranchStats = [...combinedBranchStatsMap.entries()]
            .map(([department, count]) => ({ _id: department, count }))
            .sort((a, b) => b.count - a.count);

        const yearLabels = { 1: "First year", 2: "Second year", 3: "Third year", 4: "Final year" };
        const graduationYearStats = graduationYearGroups.map(group => {
            const academic = classifyStudentAcademicYear(group._id);
            return {
                ...group,
                yearOfStudy: academic.yearOfStudy,
                yearLabel: yearLabels[academic.yearOfStudy] || "Needs review",
                academicYear: academic.academicYear.label,
                status: academic.status
            };
        });

        const finalYearCounts = new Map();
        for (const item of finalYearBranchGroups) {
            const department = normalizeDepartment(item._id);
            if (!department) continue;
            const current = finalYearCounts.get(department) || { count: 0, active: 0 };
            current.count += item.count;
            current.active += item.active;
            finalYearCounts.set(department, current);
        }
        const finalYearDepartments = DEPARTMENTS.map(branch => {
            const item = finalYearCounts.get(branch) || { count: 0, active: 0 };
            return { branch, count: item.count, active: item.active, inactive: item.count - item.active };
        });

        return res.status(200).json({
            success: true,
            stats: {
                totalStudents, activeStudents, inactiveStudents,
                branchStats: combinedBranchStats,
                graduationYearStats,
                finalYearDepartments,
                finalYearGraduationYear: academicYear.endYear,
                academicYear: academicYear.label
            }
        });
    } catch (error) {
        console.error("Placement dashboard stats error:", error);
        return res.status(500).json({ success: false, message: "Failed to fetch placement dashboard statistics." });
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

        // The Placement Officer's Users directory is read-only and may request
        // all student cohorts. The regular Manage Students endpoint remains final-year-only.
        const includeAllYears = req.user?.role === "placementOfficer" &&
            req.query.includeAllYears === "true";
        if (req.user?.role === "placementOfficer" && !includeAllYears) {
            filter.graduationYear = getCurrentAcademicYear().endYear;
        } else if (studyYear) {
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
        if (!student || isOutsidePlacementOfficerFinalYear(req, student)) {
            return res.status(404).json({ success: false, message: "Student not found in the current final-year cohort." });
        }

        const name = String(req.body.name ?? "").trim();
        const rawBranch = String(req.body.branch ?? "").trim();
        const branch = normalizeDepartment(rawBranch);
        const graduationYear = Number(req.body.graduationYear);
        const approvedBranches = new Set(DEPARTMENTS);

        if (!name || name.length > 100) {
            return res.status(400).json({ success: false, message: "Student name is required and must be 100 characters or fewer." });
        }
        if (!rawBranch || !approvedBranches.has(branch)) {
            return res.status(400).json({ success: false, message: "Please select an approved branch." });
        }
        if (!Number.isInteger(graduationYear) || graduationYear < 2000 || graduationYear > 2100) {
            return res.status(400).json({ success: false, message: "Graduation year must be between 2000 and 2100." });
        }

        const academicYear = getCurrentAcademicYear();
        if (req.user?.role === "placementOfficer" && graduationYear !== academicYear.endYear) {
            return res.status(403).json({
                success: false,
                message: "Placement Officers can only keep student records in the current final-year cohort. Other cohort records are managed through Faculty."
            });
        }

        if (classifyStudentAcademicYear(graduationYear).status !== "current") {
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

        if (!student || student.role !== "student" || isOutsidePlacementOfficerFinalYear(req, student)) {
            return res.status(404).json({
                success: false,
                message: "Student not found in the current final-year cohort."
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
        if (!student || student.role !== "student" || isOutsidePlacementOfficerFinalYear(req, student)) {
            return res.status(404).json({ success: false, message: "Student not found in the current final-year cohort." });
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

        const existingStudent = await Student.findOne({ email });
        const existingFaculty = await Faculty.findOne({ email });
        const existingPlacementOfficer = await PlacementOfficer.findOne({ email });
        if (existingStudent || existingFaculty || existingPlacementOfficer) {
            return res.status(409).json({ success: false, message: "This email already belongs to an account." });
        }

        const frontendUrl = process.env.FRONTEND_URL?.replace(/\/+$/, "");
        if (!frontendUrl) {
            return res.status(500).json({ success: false, message: "Frontend URL is not configured." });
        }

        const activationToken = randomBytes(32).toString("hex");
        const tokenHash = createHash("sha256").update(activationToken).digest("hex");
        const faculty = await Faculty.create({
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
            await Faculty.findByIdAndDelete(faculty._id);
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
            },
            // Return the one-time setup URL only in this authenticated create response.
            // The raw token is never stored or exposed by the faculty directory endpoint.
            setPasswordUrl: activationUrl
        });
    } catch (error) {
        console.error("Create faculty error:", error);
        return res.status(500).json({ success: false, message: "Failed to create faculty account." });
    }
};

// List faculty and normalize older single-branch records for the UI.
export const getFaculty = async (req, res) => {
    try {
        const records = await Faculty.find({})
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

        const faculty = await Faculty.findOneAndUpdate(
            { _id: id },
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
        const facultyUser = await Faculty.findById(req.user.id).select("name branch branches role");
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

        // Placement metrics are scoped to students in this faculty member's assigned departments.
        const placementApplications = studentIds.length
            ? await PlacementApplication.find({ studentId: { $in: studentIds }, status: "selected" })
                .select("studentId driveId status")
                .populate("driveId", "companyName packageLPA positions")
            : [];

        const completed = interviews.filter(item => item.completed);
        const averageScore = completed.length
            ? completed.reduce((sum, item) => sum + (item.averageScore || 0), 0) / completed.length
            : 0;

        const studentRows = students.map(student => {
            const studentInterviews = interviews.filter(item => String(item.studentId) === String(student._id));
            const finished = studentInterviews.filter(item => item.completed && item.averageScore > 0);
            const avg = finished.length ? finished.reduce((sum, item) => sum + item.averageScore, 0) / finished.length : 0;
            const academic = classifyStudentAcademicYear(student.graduationYear);
            const yearLabels = { 1: "First year", 2: "Second year", 3: "Third year", 4: "Final year" };
            return {
                ...student.toObject(),
                branch: normalizeDepartment(student.branch),
                academicYearInfo: {
                    status: academic.status,
                    yearOfStudy: academic.yearOfStudy,
                    yearLabel: yearLabels[academic.yearOfStudy] || "Needs review",
                    academicYear: academic.academicYear.label
                },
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
        const placedStudentIds = new Set(placementApplications.map(item => String(item.studentId)));
        const finalYearStudents = studentRows.filter(student => student.academicYearInfo.yearOfStudy === 4);
        const placedFinalYearStudents = finalYearStudents.filter(student => placedStudentIds.has(String(student._id)));
        const packageValues = placementApplications
            .map(item => Number(item.driveId?.packageLPA))
            .filter(value => Number.isFinite(value) && value > 0);
        const companyCounts = new Map();
        placementApplications.forEach(item => {
            const company = item.driveId?.companyName || "Company not specified";
            companyCounts.set(company, (companyCounts.get(company) || 0) + 1);
        });
        const companyAnalytics = [...companyCounts.entries()]
            .map(([company, selectedApplications]) => ({ company, selectedApplications }))
            .sort((a, b) => b.selectedApplications - a.selectedApplications);

        const branchAnalytics = branches.map(branch => {
            const branchStudents = studentRows.filter(student => student.branch === branch);
            const assessed = branchStudents.filter(student => student.completedInterviews > 0);
            const branchPlaced = branchStudents.filter(student => placedStudentIds.has(String(student._id)));
            const branchFinalYear = branchStudents.filter(student => student.academicYearInfo.yearOfStudy === 4);
            return {
                branch,
                students: branchStudents.length,
                assessed: assessed.length,
                averageScore: assessed.length ? Math.round(assessed.reduce((sum, student) => sum + student.averageScore, 0) / assessed.length * 10) / 10 : 0,
                placedStudents: branchPlaced.length,
                finalYearStudents: branchFinalYear.length,
                placementRate: branchFinalYear.length ? Math.round(branchFinalYear.filter(student => placedStudentIds.has(String(student._id))).length / branchFinalYear.length * 1000) / 10 : 0
            };
        });
        return res.status(200).json({
            success: true,
            faculty: { name: facultyUser.name, branch: branches[0] || "", branches },
            stats: { totalStudents: students.length, activeStudents: students.filter(student => student.isActive).length,
                interviews: interviews.length, completedInterviews: completed.length, averageScore: Math.round(averageScore * 10) / 10 },
            analytics: {
                readiness,
                branchAnalytics,
                assessedStudents: scoredStudents.length,
                placements: {
                    placedStudents: placedStudentIds.size,
                    finalYearStudents: finalYearStudents.length,
                    placementRate: finalYearStudents.length ? Math.round(placedFinalYearStudents.length / finalYearStudents.length * 1000) / 10 : 0,
                    selectedApplications: placementApplications.length,
                    averagePackageLPA: packageValues.length ? Math.round(packageValues.reduce((sum, value) => sum + value, 0) / packageValues.length * 100) / 100 : 0,
                    highestPackageLPA: packageValues.length ? Math.max(...packageValues) : 0,
                    companyAnalytics
                }
            },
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

        const faculty = await Faculty.findById(req.user.id).select("branch branches role");
        if (!faculty || faculty.role !== "faculty") {
            return res.status(403).json({ success: false, message: "Faculty access required." });
        }

        const assignedBranches = normalizeFacultyBranches(faculty.branches, faculty.branch);
        const student = await Student.findOne({
            _id: studentId,
            role: "student",
            branch: { $in: expandDepartmentMatchValues(assignedBranches) }
        }).select("name email branch graduationYear skills resumeSkills activeResumeId isActive");

        if (!student) {
            return res.status(404).json({ success: false, message: "Student not found in your assigned departments." });
        }

        const resumeRecords = await Resume.find({
            studentId: student._id,
            status: "analyzed"
        })
            .select("-fileBuffer -fileHash -errorMessage")
            .sort({ version: -1 })
            .limit(10)
            .lean();
        const resumes = resumeRecords.map(item => ({
            ...item,
            isCurrent: String(item._id) === String(student.activeResumeId)
        }));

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
            student: {
                ...student.toObject(),
                resumeSkills: student.resumeSkills || [],
                activeResumeId: student.activeResumeId || null
            },
            resumes,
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
        const faculty = await Faculty.findById(req.user.id).select("branch branches role");
        if (!faculty || faculty.role !== "faculty") {
            return res.status(403).json({ success: false, message: "Faculty access required." });
        }
        const assignedBranches = normalizeFacultyBranches(faculty.branches, faculty.branch);
        const student = await Student.findOne({
            _id: studentId, role: "student", branch: { $in: expandDepartmentMatchValues(assignedBranches) }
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
        const faculty = await Faculty.findById(req.user.id).select("branch branches role");
        if (!faculty || faculty.role !== "faculty") {
            return res.status(403).json({ success: false, message: "Faculty access required." });
        }
        const assignedBranches = normalizeFacultyBranches(faculty.branches, faculty.branch);
        const student = await Student.findOne({
            _id: studentId, role: "student", branch: { $in: expandDepartmentMatchValues(assignedBranches) }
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
        const interviewFilter = {};
        if (req.user?.role === "placementOfficer") {
            const finalYearIds = await Student.find({
                role: "student",
                graduationYear: getCurrentAcademicYear().endYear
            }).distinct("_id");
            interviewFilter.studentId = { $in: finalYearIds };
        }
        const totalInterviews = await Interview.countDocuments(interviewFilter);
        const completedInterviews = await Interview.countDocuments({ ...interviewFilter, completed: true });
        const pendingInterviews = await Interview.countDocuments({ ...interviewFilter, completed: false });
        const scoreStats = await Interview.aggregate([
            { $match: { ...interviewFilter, completed: true, averageScore: { $gt: 0 } } },
            { $group: { _id: null, averageScore: { $avg: "$averageScore" }, highestScore: { $max: "$averageScore" } } }
        ]);
        return res.status(200).json({
            success: true,
            analytics: {
                totalInterviews, completedInterviews, pendingInterviews,
                overallAverageScore: scoreStats[0]?.averageScore || 0,
                highestScore: scoreStats[0]?.highestScore || 0
            }
        });
    } catch (error) {
        console.error("Performance Analytics Error:", error);
        return res.status(500).json({ success: false, message: "Failed to fetch performance analytics.", error: error.message });
    }
}

export async function getTopPerformingStudents(req, res) {
    try {
        const pipeline = [
            { $match: { completed: true, averageScore: { $gt: 0 } } },
            { $group: { _id: "$studentId", averageScore: { $avg: "$averageScore" }, completedInterviews: { $sum: 1 } } },
            {
                $lookup: {
                    from: "students",
                    localField: "_id",
                    foreignField: "_id",
                    as: "student"
                }
            },
            { $unwind: "$student" }
        ];
        if (req.user?.role === "placementOfficer") {
            pipeline.push({
                $match: {
                    "student.role": "student",
                    "student.graduationYear": getCurrentAcademicYear().endYear
                }
            });
        }
        pipeline.push(
            { $sort: { averageScore: -1 } },
            { $limit: 10 },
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
        );
        const topStudents = await Interview.aggregate(pipeline);
        const normalizedTopStudents = topStudents.map(student => ({
            ...student,
            branch: normalizeDepartment(student.branch)
        }));
        return res.status(200).json({ success: true, count: normalizedTopStudents.length, topStudents: normalizedTopStudents });
    } catch (error) {
        console.error("Top Students Analytics Error:", error);
        return res.status(500).json({ success: false, message: "Failed to fetch top performing students.", error: error.message });
    }
}

export async function getBranchPerformanceAnalytics(req, res) {
    try {
        const pipeline = [
            { $match: { completed: true, averageScore: { $gt: 0 } } },
            {
                $lookup: {
                    from: "students",
                    localField: "studentId",
                    foreignField: "_id",
                    as: "student"
                }
            },
            { $unwind: "$student" }
        ];
        if (req.user?.role === "placementOfficer") {
            pipeline.push({
                $match: {
                    "student.role": "student",
                    "student.graduationYear": getCurrentAcademicYear().endYear
                }
            });
        }
        pipeline.push(
            {
                $group: {
                    _id: "$student.branch",
                    totalInterviews: { $sum: 1 },
                    averageScore: { $avg: "$averageScore" },
                    highestScore: { $max: "$averageScore" }
                }
            },
            { $sort: { averageScore: -1 } }
        );

        const branchAnalytics = await Interview.aggregate(pipeline);
        const combinedBranches = new Map();
        for (const item of branchAnalytics) {
            const department = normalizeDepartment(item._id) || "Unknown";
            const existing = combinedBranches.get(department) || {
                _id: department, totalInterviews: 0, totalScore: 0, highestScore: 0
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
        return res.status(200).json({ success: true, branches: normalizedBranchAnalytics });
    } catch (error) {
        console.error("Branch Performance Analytics Error:", error);
        return res.status(500).json({ success: false, message: "Failed to fetch branch performance analytics.", error: error.message });
    }
}

// Placement drive management (Placement Officer / Admin)
import PlacementDrive from "../models/PlacementDrive.js";
import DriveNotification from "../models/DriveNotification.js";
import DriveAnnouncementEmail from "../models/DriveAnnouncementEmail.js";

export async function createPlacementDrive(req, res) {
    try {
        const {
            companyName, jobRole, jobDescription = "", location = "",
            packageLPA = null, eligibleBranches = [], graduationYears = [],
            minimumCGPA = null, minimumTwelfthPercentage = null, requiredSkills = [], applicationDeadline,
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
        const numericTwelfth = minimumTwelfthPercentage === "" || minimumTwelfthPercentage === null ? null : Number(minimumTwelfthPercentage);
        if (numericTwelfth !== null && (!Number.isFinite(numericTwelfth) || numericTwelfth < 0 || numericTwelfth > 100)) {
            return res.status(400).json({ success: false, message: "Minimum 12th percentage must be between 0 and 100." });
        }
        const cleanStrings = values => Array.isArray(values) ? [...new Set(values.map(v => String(v).trim()).filter(Boolean))] : [];
        const years = Array.isArray(graduationYears) ? [...new Set(graduationYears.map(Number).filter(y => Number.isInteger(y) && y >= 2000 && y <= 2100))] : [];

        const drive = await PlacementDrive.create({
            companyName: companyName.trim(), jobRole: jobRole.trim(),
            jobDescription: String(jobDescription).trim(), location: String(location).trim(),
            packageLPA: numericPackage, eligibleBranches: normalizeDepartmentList(cleanStrings(eligibleBranches)),
            graduationYears: years, minimumCGPA: numericCGPA, minimumTwelfthPercentage: numericTwelfth,
            requiredSkills: cleanStrings(requiredSkills), applicationDeadline: deadline,
            driveDate: scheduledDate, status, createdBy: req.user.id,
            createdByModel: req.user.role === "placementOfficer" ? "PlacementOfficer" : "Student"
        });
        if (drive.status === "open") {
            console.info("[DriveAnnouncement] Open drive created; queueing announcement", {
                driveId: String(drive._id), companyName: drive.companyName
            });
            schedulePlacementDriveAnnouncement(drive);
        }
        return res.status(201).json({ success: true, message: "Placement drive created.", drive });
    } catch (error) {
        console.error("Create placement drive error:", error);
        return res.status(500).json({ success: false, message: "Failed to create placement drive." });
    }
}

export async function retryPlacementDriveAnnouncement(req, res) {
    try {
        const { id } = req.params;
        if (!mongoose.Types.ObjectId.isValid(id)) return res.status(400).json({ success: false, message: "Invalid placement drive ID." });
        const drive = await PlacementDrive.findById(id);
        if (!drive) return res.status(404).json({ success: false, message: "Placement drive not found." });
        if (drive.status !== "open") return res.status(409).json({ success: false, message: "Only open placement drives can be announced." });
        console.info("[DriveAnnouncement] Manual retry requested", { driveId: String(drive._id), companyName: drive.companyName });
        schedulePlacementDriveAnnouncement(drive);
        return res.status(202).json({ success: true, message: "Announcement retry queued. Previously accepted recipients will be skipped." });
    } catch (error) {
        console.error("[DriveAnnouncement] Retry request failed", { error: error.message });
        return res.status(500).json({ success: false, message: "Unable to queue announcement retry." });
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
        const previousDrive = await PlacementDrive.findById(id).select("status");
        if (!previousDrive) return res.status(404).json({ success: false, message: "Placement drive not found." });
        const drive = await PlacementDrive.findByIdAndUpdate(id, { $set: updates }, { new: true, runValidators: true });
        if (!drive) return res.status(404).json({ success: false, message: "Placement drive not found." });
        if (updates.status === "open" && previousDrive.status !== "open") {
            console.info("[DriveAnnouncement] Drive opened; queueing announcement", {
                driveId: String(drive._id), companyName: drive.companyName
            });
            schedulePlacementDriveAnnouncement(drive);
        }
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
    const studentSkills = (student.resumeSkills || []).map(value => String(value).trim().toLowerCase());
    const missingSkills = (drive.requiredSkills || []).filter(skill => !studentSkills.includes(String(skill).trim().toLowerCase()));
    if (missingSkills.length) reasons.push("Missing required skills: " + missingSkills.join(", ") + ".");
    if (drive.minimumTwelfthPercentage != null) {
        if (student.twelfthPercentage == null) reasons.push("Add your 12th percentage to your profile to check this drive’s 12th-grade requirement.");
        else if (Number(student.twelfthPercentage) < Number(drive.minimumTwelfthPercentage)) reasons.push(`Your 12th percentage (${student.twelfthPercentage}%) is below the required minimum (${drive.minimumTwelfthPercentage}%).`);
    }
    if (drive.minimumCGPA != null) {
        if (student.cgpa == null) reasons.push("Add your CGPA to your profile to check this drive’s minimum CGPA requirement.");
        else if (Number(student.cgpa) < Number(drive.minimumCGPA)) reasons.push(`Your CGPA (${student.cgpa}) is below the required minimum (${drive.minimumCGPA}).`);
    }
    return { eligible: reasons.length === 0, reasons };
}

export async function getStudentPlacementDrives(req, res) {
    try {
        const student = await Student.findById(req.user.id).select("name branch graduationYear cgpa twelfthPercentage resumeSkills role");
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
        return res.status(200).json({ success: true, student: { branch: student.branch, graduationYear: student.graduationYear, cgpa: student.cgpa, twelfthPercentage: student.twelfthPercentage, resumeSkills: student.resumeSkills || [] }, count: result.length, drives: result });
    } catch (error) {
        console.error("Student placement drives error:", error);
        return res.status(500).json({ success: false, message: "Failed to load placement drives." });
    }
}

export async function applyToPlacementDrive(req, res) {
    try {
        const { id } = req.params;
        if (!mongoose.Types.ObjectId.isValid(id)) return res.status(400).json({ success: false, message: "Invalid placement drive ID." });
        const student = await Student.findById(req.user.id).select("branch graduationYear cgpa twelfthPercentage resumeSkills role");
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
        const appliedAt = new Date();
        const application = await PlacementApplication.create({
            driveId: drive._id,
            studentId: student._id,
            status: "applied",
            appliedAt,
            statusHistory: [{
                status: "applied",
                note: "Application submitted.",
                changedBy: student._id,
                changedAt: appliedAt
            }]
        });
        return res.status(201).json({ success: true, message: "Application submitted successfully.", application, notice: undefined });
    } catch (error) {
        if (error.code === 11000) return res.status(409).json({ success: false, message: "You have already applied to this drive." });
        console.error("Apply to placement drive error:", error);
        return res.status(500).json({ success: false, message: "Failed to submit placement application." });
    }
}


export async function getStudentPlacementApplications(req, res) {
    try {
        const student = await Student.findById(req.user.id).select("_id role");
        if (!student || student.role !== "student") {
            return res.status(404).json({ success: false, message: "Student profile not found." });
        }

        const applications = await PlacementApplication.find({ studentId: student._id })
            .populate({
                path: "driveId",
                select: "companyName jobRole positions location packageLPA applicationDeadline driveDate status"
            })
            .populate("statusHistory.changedBy", "name role")
            .sort({ appliedAt: -1 })
            .lean();

        const result = applications.map(application => ({
            ...application,
            statusHistory: getApplicationStatusHistory(application)
        }));

        return res.status(200).json({ success: true, count: result.length, applications: result });
    } catch (error) {
        console.error("Student placement applications error:", error);
        return res.status(500).json({ success: false, message: "Unable to load your placement applications." });
    }
}

export async function getPlacementDriveApplications(req, res) {
    try {
        const { id } = req.params;
        if (!mongoose.Types.ObjectId.isValid(id)) {
            return res.status(400).json({ success: false, message: "Invalid placement drive ID." });
        }

        const drive = await PlacementDrive.findById(id).select("_id companyName jobRole");
        if (!drive) return res.status(404).json({ success: false, message: "Placement drive not found." });

        const applications = await PlacementApplication.find({ driveId: drive._id })
            .populate({
                path: "studentId",
                select: "name email registrationId branch graduationYear cgpa phoneNumber skills resumeSkills"
            })
            .populate("statusHistory.changedBy", "name role")
            .sort({ appliedAt: 1 })
            .lean();

        const result = applications
            .filter(application => application.studentId)
            .map(application => ({
                ...application,
                statusHistory: getApplicationStatusHistory(application)
            }));

        const counts = Object.fromEntries(APPLICATION_STATUSES.map(status => [
            status,
            result.filter(application => application.status === status).length
        ]));

        return res.status(200).json({
            success: true,
            drive: { _id: drive._id, companyName: drive.companyName, jobRole: drive.jobRole },
            count: result.length,
            counts,
            applications: result
        });
    } catch (error) {
        console.error("Placement drive applicant list error:", error);
        return res.status(500).json({ success: false, message: "Unable to load applicants for this drive." });
    }
}

export async function updatePlacementApplicationStatus(req, res) {
    try {
        const { id, applicationId } = req.params;
        if (!mongoose.Types.ObjectId.isValid(id) || !mongoose.Types.ObjectId.isValid(applicationId)) {
            return res.status(400).json({ success: false, message: "Invalid drive or application ID." });
        }

        const status = String(req.body.status || "").trim().toLowerCase();
        if (!isValidApplicationStatus(status)) {
            return res.status(400).json({
                success: false,
                message: "Choose a valid application status.",
                allowedStatuses: APPLICATION_STATUSES
            });
        }

        const note = String(req.body.note || "").trim();
        if (note.length > 500) {
            return res.status(400).json({ success: false, message: "The student-facing update must be 500 characters or fewer." });
        }

        const application = await PlacementApplication.findOne({ _id: applicationId, driveId: id });
        if (!application) {
            return res.status(404).json({ success: false, message: "Application not found for this placement drive." });
        }

        if (application.status === status && !note) {
            await application.populate("studentId", "name email registrationId branch graduationYear cgpa phoneNumber skills resumeSkills");
            await application.populate("statusHistory.changedBy", "name role");
            const existing = application.toObject();
            return res.status(200).json({
                success: true,
                message: "Application status is already up to date.",
                application: { ...existing, statusHistory: getApplicationStatusHistory(existing) }
            });
        }

        // Existing applications may not have a statusHistory array because
        // the audit trail was introduced after they were created. Preserve the
        // known status snapshot before appending the first tracked update.
        if (!Array.isArray(application.statusHistory) || application.statusHistory.length === 0) {
            application.statusHistory = [{
                status: application.status,
                note: "Previously recorded status; earlier status-change details were not available.",
                changedBy: null,
                changedAt: application.updatedAt || application.appliedAt || application.createdAt || new Date()
            }];
        }

        application.status = status;
        application.statusHistory.push({
            status,
            note,
            changedBy: req.user.id,
            changedAt: new Date()
        });
        await application.save();
        await application.populate("studentId", "name email registrationId branch graduationYear cgpa phoneNumber skills resumeSkills");
        await application.populate("statusHistory.changedBy", "name role");

        const savedApplication = application.toObject();
        return res.status(200).json({
            success: true,
            message: "Application status updated.",
            application: {
                ...savedApplication,
                statusHistory: getApplicationStatusHistory(savedApplication)
            }
        });
    } catch (error) {
        console.error("Placement application status update error:", error);
        return res.status(500).json({ success: false, message: "Unable to update the application status." });
    }
}

async function dispatchPlacementDriveAnnouncement(drive) {
    const driveId = String(drive._id);
    console.info("[DriveAnnouncement] Dispatch started", { driveId, companyName: drive.companyName, status: drive.status });
    // In-app placement announcements are broadcast to every active student account,
    // regardless of branch, graduation year, or the drive's eligibility filters.
    const allActiveStudents = await Student.find({ role: "student", isActive: true }).select("_id branch");
    const studentNotifications = allActiveStudents.map(student => ({
        driveId: drive._id,
        recipientId: student._id,
        recipientModel: "Student",
        recipientRole: "student",
        kind: "student_announcement",
        department: "",
        title: drive.companyName + " placement drive",
        message: "A new placement opportunity from " + drive.companyName + " for " + drive.jobRole + " has been announced. Open Placement 360 to review the details and check your individual eligibility."
    }));
    let inAppNotificationsCreated = 0;
    if (studentNotifications.length) {
        try {
            const inserted = await DriveNotification.insertMany(studentNotifications, { ordered: false });
            inAppNotificationsCreated = inserted.length;
        } catch (error) {
            inAppNotificationsCreated = error.insertedDocs?.length || error.result?.nInserted || 0;
            if (error.code !== 11000 && !error.writeErrors) {
                console.error("[DriveAnnouncement] Student in-app notification persistence error", error);
            }
        }
    }
    console.info("[DriveAnnouncement] In-app student notifications created", {
        driveId, activeStudentAccounts: allActiveStudents.length, inAppNotificationsCreated
    });

    const students = await Student.find({ role: "student", email: { $exists: true, $ne: "" } }).select("name email branch graduationYear");
    const eligibleBranches = normalizeDepartmentList(drive.eligibleBranches || []);
    const eligibleGraduationYears = Array.isArray(drive.graduationYears) ? drive.graduationYears.map(Number).filter(Number.isInteger) : [];
    const isDeliverableEmail = value => {
        const email = String(value || "").trim().toLowerCase();
        if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return false;
        const domain = email.split("@")[1];
        return !/(^|\.)((example|test|invalid|localhost))(\.|$)/i.test(domain);
    };
    const finalYearStudents = students.filter(student => {
        const academic = classifyStudentAcademicYear(student.graduationYear);
        const branch = normalizeDepartment(student.branch);
        const matchesBranch = eligibleBranches.length === 0 || eligibleBranches.includes(branch);
        const matchesGraduationYear = eligibleGraduationYears.length === 0 || eligibleGraduationYears.includes(Number(student.graduationYear));
        return academic.status === "current" && academic.yearOfStudy === 4 &&
            matchesBranch && matchesGraduationYear && isDeliverableEmail(student.email);
    });
    const facultyRecords = await Faculty.find({ isActive: true, email: { $exists: true, $ne: "" } }).select("name email branch branches");
    const facultyTargets = facultyRecords.map(faculty => {
        const assignedDepartments = normalizeFacultyBranches(faculty.branches, faculty.branch);
        // Notify faculty only for departments included in this drive's eligible branch list.
        const matchingDepartments = eligibleBranches.length
            ? assignedDepartments.filter(department => eligibleBranches.includes(department))
            : assignedDepartments;
        return { faculty, departments: matchingDepartments };
    }).filter(target => target.departments.length);
    console.info("[DriveAnnouncement] Recipients resolved", {
        driveId, studentRecords: students.length, eligibleBranches, eligibleGraduationYears,
        studentRecipients: finalYearStudents.length,
        inAppStudentRecipients: allActiveStudents.length,
        facultyRecords: facultyRecords.length, facultyRecipients: facultyTargets.length
    });
    const title = drive.companyName + " placement drive";
    const message = "A new placement opportunity from " + drive.companyName + " is available. Review the roles, eligibility criteria and application deadline in Placement 360.";
    const facultyNotifications = facultyTargets.flatMap(target => target.departments.map(department => ({
        driveId: drive._id, recipientId: target.faculty._id, recipientModel: "Faculty", recipientRole: "faculty",
        kind: "faculty_announcement", department, title, message
    })));
    if (facultyNotifications.length) {
        try { await DriveNotification.insertMany(facultyNotifications, { ordered: false }); }
        catch (error) { if (error.code !== 11000 && !error.writeErrors) console.error("Faculty notification persistence error:", error); }
    }
    let studentEmailsSent = 0;
    let facultyEmailsSent = 0;
    const tasks = finalYearStudents.map(person => ({ person, audience: "student", departments: [] }))
        .concat(facultyTargets.map(target => ({ person: target.faculty, audience: "faculty", departments: target.departments })));
    for (const task of tasks) {
        const recipientEmail = String(task.person.email || "").trim().toLowerCase();
        try {
            await DriveAnnouncementEmail.updateOne(
                { driveId: drive._id, recipientEmail },
                { $setOnInsert: { driveId: drive._id, recipientEmail, recipientRole: task.audience, status: "pending" } },
                { upsert: true }
            );
            const claimed = await DriveAnnouncementEmail.findOneAndUpdate(
                { driveId: drive._id, recipientEmail, status: { $in: ["pending", "failed"] } },
                { $set: { status: "sending", lastError: "" }, $inc: { attempts: 1 } },
                { new: true }
            );
            if (!claimed) {
                console.info("[DriveAnnouncement] Recipient already sent or currently processing", { driveId, audience: task.audience });
                continue;
            }
            console.info("[DriveAnnouncement] Sending recipient", { driveId, audience: task.audience });
            await sendPlacementDriveAnnouncementEmail({
                email: recipientEmail, name: task.person.name, companyName: drive.companyName,
                jobRole: drive.jobRole, location: drive.location, applicationDeadline: drive.applicationDeadline,
                driveDate: drive.driveDate, audience: task.audience, departments: task.departments
            });
            await DriveAnnouncementEmail.updateOne(
                { _id: claimed._id },
                { $set: { status: "sent", sentAt: new Date(), lastError: "" } }
            );
            if (task.audience === "student") studentEmailsSent += 1;
            else facultyEmailsSent += 1;
        } catch (error) {
            await DriveAnnouncementEmail.updateOne(
                { driveId: drive._id, recipientEmail },
                { $set: { status: "failed", lastError: String(error.message || "Email send failed").slice(0, 1000) } }
            ).catch(persistError => console.error("[DriveAnnouncement] Could not persist failure", { driveId, error: persistError.message }));
            console.error("[DriveAnnouncement] Recipient send failed", { driveId, audience: task.audience, error: error.message });
        }
    }
    console.info("[DriveAnnouncement] Dispatch completed", {
        driveId, studentRecipients: finalYearStudents.length, studentEmailsAccepted: studentEmailsSent,
        facultyRecipients: facultyTargets.length, facultyEmailsAccepted: facultyEmailsSent
    });
}

function schedulePlacementDriveAnnouncement(drive) {
    const snapshot = drive.toObject ? drive.toObject() : drive;
    setImmediate(() => {
        dispatchPlacementDriveAnnouncement(snapshot).catch(error => {
            console.error("[DriveAnnouncement] Dispatch crashed", {
                driveId: String(snapshot._id), error: error.message, stack: error.stack
            });
        });
    });
}

export async function getFacultyDriveAnnouncements(req, res) {
    try {
        const faculty = await Faculty.findById(req.user.id).select("role branch branches");
        if (!faculty || faculty.role !== "faculty") return res.status(403).json({ success: false, message: "Faculty access required." });
        const departments = normalizeFacultyBranches(faculty.branches, faculty.branch);
        const notifications = await DriveNotification.find({
            recipientId: faculty._id, recipientRole: "faculty",
            kind: "faculty_announcement", department: { $in: departments }
        }).populate("driveId", "companyName jobRole positions location applicationDeadline driveDate status")
            .sort({ createdAt: -1 }).limit(100).lean();
        return res.status(200).json({ success: true, notifications });
    } catch (error) {
        console.error("Faculty drive announcements error:", error);
        return res.status(500).json({ success: false, message: "Unable to load placement announcements." });
    }
}

export async function notifyDepartmentStudents(req, res) {
    try {
        const driveId = req.params.driveId;
        if (!mongoose.Types.ObjectId.isValid(driveId)) return res.status(400).json({ success: false, message: "Invalid placement drive ID." });
        const faculty = await Faculty.findById(req.user.id).select("role branch branches");
        if (!faculty || faculty.role !== "faculty") return res.status(403).json({ success: false, message: "Faculty access required." });
        const departments = normalizeFacultyBranches(faculty.branches, faculty.branch);
        if (!departments.length) return res.status(403).json({ success: false, message: "No department is assigned to your faculty account." });
        const drive = await PlacementDrive.findOne({ _id: driveId, status: "open" }).lean();
        if (!drive) return res.status(404).json({ success: false, message: "This placement announcement is no longer available." });
        const students = await Student.find({ role: "student", isActive: true }).select("branch graduationYear");
        const recipients = students.filter(student => {
            const academic = classifyStudentAcademicYear(student.graduationYear);
            return academic.status === "current" && academic.yearOfStudy === 4 &&
                departments.includes(normalizeDepartment(student.branch));
        });
        const docs = recipients.map(student => ({
            driveId: drive._id, recipientId: student._id, recipientModel: "Student", recipientRole: "student",
            kind: "student_announcement", department: normalizeDepartment(student.branch),
            title: drive.companyName + " placement drive",
            message: "Your department faculty has shared a placement opportunity from " + drive.companyName + ". Open Placement Drives to review the roles and eligibility criteria.",
            sentBy: faculty._id
        }));
        let newlyNotified = 0;
        if (docs.length) {
            try {
                const inserted = await DriveNotification.insertMany(docs, { ordered: false });
                newlyNotified = inserted.length;
            } catch (error) {
                newlyNotified = error.insertedDocs ? error.insertedDocs.length : (error.result && error.result.nInserted) || 0;
                if (error.code !== 11000 && !error.writeErrors) throw error;
            }
        }
        return res.status(200).json({
            success: true, message: "Department announcement processed.",
            summary: { departmentCount: departments.length, finalYearStudents: recipients.length, newlyNotified }
        });
    } catch (error) {
        console.error("Notify department students error:", error);
        return res.status(500).json({ success: false, message: "Unable to notify department students." });
    }
}

export async function getStudentDriveNotifications(req, res) {
    try {
        const notifications = await DriveNotification.find({
            recipientId: req.user.id, recipientRole: "student", kind: "student_announcement"
        }).populate("driveId", "companyName jobRole positions location applicationDeadline driveDate status")
            .populate("sentBy", "name").sort({ createdAt: -1 }).limit(100).lean();
        return res.status(200).json({
            success: true, notifications,
            unreadCount: notifications.filter(item => !item.readAt).length
        });
    } catch (error) {
        console.error("Student drive notifications error:", error);
        return res.status(500).json({ success: false, message: "Unable to load notifications." });
    }
}

export async function markStudentDriveNotificationRead(req, res) {
    try {
        const notificationId = req.params.notificationId;
        if (!mongoose.Types.ObjectId.isValid(notificationId)) return res.status(400).json({ success: false, message: "Invalid notification ID." });
        const notification = await DriveNotification.findOneAndUpdate({
            _id: notificationId, recipientId: req.user.id,
            recipientRole: "student", kind: "student_announcement"
        }, { $set: { readAt: new Date() } }, { new: true });
        if (!notification) return res.status(404).json({ success: false, message: "Notification not found." });
        return res.status(200).json({ success: true, notification });
    } catch (error) {
        console.error("Mark drive notification read error:", error);
        return res.status(500).json({ success: false, message: "Unable to update notification." });
    }
}
