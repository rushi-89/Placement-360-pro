import { createHash } from "node:crypto";
import path from "node:path";
import mongoose from "mongoose";
import Student from "../models/Student.js";
import Resume from "../models/Resume.js";
import { classifyStudentAcademicYear } from "../utils/academicYear.js";
import { analyzeResume, getResumeSkillList } from "../resumeAnalyzer.js";
import { destroyCloudinaryResume, uploadResumeBuffer } from "../services/cloudinaryResumeStorage.js";

const yearLabels = { 1: "First year", 2: "Second year", 3: "Third year", 4: "Final year" };
const isRequiredYear = year => [3, 4].includes(Number(year));

function withoutPrivateFields(resume) {
    if (!resume) return null;
    const item = resume.toObject ? resume.toObject() : { ...resume };
    delete item.fileBuffer;
    delete item.fileHash;
    delete item.cloudinaryPublicId;
    delete item.cloudinaryAssetId;
    delete item.cloudinaryResourceType;
    delete item.cloudinaryDeliveryType;
    return item;
}

async function findStudent(studentId) {
    return Student.findOne({ _id: studentId, role: "student" });
}

function setStudentSkillSources(student, activeResumeSkills) {
    const previousResumeSkills = new Set((student.resumeSkills || []).map(value => String(value).toLowerCase()));
    const existingSkills = Array.isArray(student.skills) ? student.skills : [];
    const manual = Array.isArray(student.manualSkills)
        ? student.manualSkills
        : existingSkills.filter(value => !previousResumeSkills.has(String(value).toLowerCase()));
    student.manualSkills = [...new Set(manual.map(value => String(value).trim()).filter(Boolean))];
    student.resumeSkills = [...new Set(activeResumeSkills.map(value => String(value).trim()).filter(Boolean))];
    student.skills = [...new Set([...student.manualSkills, ...student.resumeSkills])];
}

async function commitActiveResume({ student, resume, skills, analysis }) {
    const session = await mongoose.startSession();
    try {
        await session.withTransaction(async () => {
            await Resume.updateMany(
                { studentId: student._id },
                { $set: { isCurrent: false } },
                { session }
            );

            if (analysis) {
                resume.status = "analyzed";
                resume.analysis = analysis.analysis;
                resume.analysisModel = analysis.model;
                resume.analyzedAt = new Date();
                resume.errorMessage = "";
            }
            resume.isCurrent = true;
            await resume.save({ session });

            setStudentSkillSources(student, skills);
            student.activeResumeId = resume._id;
            await student.save({ session });
        });
    } finally {
        await session.endSession();
    }
}

export async function getMyResumes(req, res) {
    try {
        const student = await findStudent(req.user.id);
        if (!student) return res.status(404).json({ success: false, message: "Student account not found." });

        const academic = classifyStudentAcademicYear(student.graduationYear);
        let activeResume = student.activeResumeId
            ? await Resume.findOne({ _id: student.activeResumeId, studentId: student._id, status: "analyzed" })
                .select("-fileBuffer -fileHash -cloudinaryPublicId -cloudinaryAssetId -cloudinaryResourceType -cloudinaryDeliveryType").lean()
            : null;
        if (!activeResume) {
            activeResume = await Resume.findOne({ studentId: student._id, status: "analyzed", isCurrent: true })
                .select("-fileBuffer -fileHash -cloudinaryPublicId -cloudinaryAssetId -cloudinaryResourceType -cloudinaryDeliveryType").sort({ version: -1 }).lean();
        }

        // Students see one active resume. Previous versions remain archived internally.
        const resumes = activeResume ? [activeResume] : [];
        const required = isRequiredYear(academic.yearOfStudy);

        return res.status(200).json({
            success: true,
            requirement: {
                required,
                completed: !required || Boolean(activeResume),
                yearOfStudy: academic.yearOfStudy,
                yearLabel: yearLabels[academic.yearOfStudy] || "Needs review",
                academicYear: academic.academicYear.label
            },
            studentSkills: student.skills || [],
            resumeSkills: student.resumeSkills || [],
            activeResume: activeResume ? { ...activeResume, isCurrent: true } : null,
            resumes: resumes.map(item => ({
                ...item,
                isCurrent: String(item._id) === String(activeResume?._id)
            }))
        });
    } catch (error) {
        console.error("Get student resumes error:", error);
        return res.status(500).json({ success: false, message: "Unable to load resume history." });
    }
}

export async function uploadMyResume(req, res) {
    let record = null;
    let uploadedCloudinaryAsset = null;
    try {
        if (!req.file) return res.status(400).json({ success: false, message: "Choose a PDF, DOCX or TXT resume." });
        const student = await findStudent(req.user.id);
        if (!student) return res.status(404).json({ success: false, message: "Student account not found." });

        const extension = path.extname(req.file.originalname || "").toLowerCase();
        const fileBytes = req.file.buffer;
        const validSignature = {
            ".pdf": fileBytes.subarray(0, 5).toString("ascii") === "%PDF-",
            ".docx": fileBytes.subarray(0, 4).equals(Buffer.from([0x50, 0x4b, 0x03, 0x04])),
            ".txt": true
        };
        if (!validSignature[extension]) {
            return res.status(400).json({ success: false, message: "The file contents do not match the selected resume format." });
        }

        const mimeType = extension === ".txt" && req.file.mimetype === "application/octet-stream"
            ? "text/plain"
            : req.file.mimetype;
        const fileHash = createHash("sha256").update(fileBytes).digest("hex");
        const duplicate = await Resume.findOne({ studentId: student._id, fileHash, status: "analyzed" })
            .select("-fileBuffer");

        // Reuse an identical prior analysis without deleting any archived versions.
        if (duplicate?.analysis?.ats) {
            await commitActiveResume({
                student,
                resume: duplicate,
                skills: getResumeSkillList(duplicate.analysis)
            });
            duplicate.isCurrent = true;
            return res.status(200).json({
                success: true,
                duplicate: true,
                message: "This exact resume was already analysed. Its saved analysis is now active.",
                activeResume: withoutPrivateFields(duplicate),
                studentSkills: student.skills
            });
        }

        const latest = await Resume.findOne({ studentId: student._id }).sort({ version: -1 }).select("version").lean();
        const version = (latest?.version || 0) + 1;
        uploadedCloudinaryAsset = await uploadResumeBuffer({
            buffer: fileBytes,
            originalName: req.file.originalname,
            mimeType,
            studentId: student._id,
            version
        });

        const academicYear = classifyStudentAcademicYear(student.graduationYear);
        record = await Resume.create({
            studentId: student._id,
            version,
            originalName: path.basename(req.file.originalname).slice(0, 180),
            mimeType,
            fileSize: req.file.size,
            fileHash,
            ...(uploadedCloudinaryAsset
                ? uploadedCloudinaryAsset
                : { storageProvider: "mongodb", fileBuffer: fileBytes }),
            status: "analyzing",
            isCurrent: false
        });

        const result = await analyzeResume({
            buffer: fileBytes,
            mimeType,
            studentContext: {
                branch: student.branch,
                graduationYear: student.graduationYear,
                academicYear
            }
        });
        const resumeSkills = getResumeSkillList(result.analysis);
        if (resumeSkills.length === 0) {
            throw new Error("No skills could be reliably extracted. Please upload a clearer or more complete resume.");
        }

        await commitActiveResume({
            student,
            resume: record,
            skills: resumeSkills,
            analysis: result
        });

        return res.status(201).json({
            success: true,
            message: uploadedCloudinaryAsset
                ? "Resume analysed successfully and securely stored. Your active resume skills are now available for preparation."
                : "Resume analysed successfully. Cloudinary is not configured on the backend yet, so this file used the existing MongoDB storage temporarily.",
            storageProvider: uploadedCloudinaryAsset ? "cloudinary" : "mongodb",
            activeResume: withoutPrivateFields(record),
            resumes: [withoutPrivateFields(record)],
            studentSkills: student.skills
        });
    } catch (error) {
        console.error("Resume upload and analysis error:", error);
        if (record) {
            // Failed analysis or database activation must not disturb the previous active resume.
            await Resume.deleteOne({ _id: record._id, studentId: record.studentId, isCurrent: false })
                .catch(deleteError => console.error("Could not remove the failed resume record:", deleteError));
        }
        if (uploadedCloudinaryAsset?.cloudinaryPublicId) {
            await destroyCloudinaryResume({
                publicId: uploadedCloudinaryAsset.cloudinaryPublicId,
                resourceType: uploadedCloudinaryAsset.cloudinaryResourceType,
                deliveryType: uploadedCloudinaryAsset.cloudinaryDeliveryType
            }).catch(cleanupError => console.error("Could not clean up failed Cloudinary upload:", cleanupError));
        }
        return res.status(422).json({
            success: false,
            message: error.message || "Resume analysis failed. Please try again.",
            resumeId: record?._id || null
        });
    }
}

export async function activateMyResume(req, res) {
    try {
        const { resumeId } = req.params;
        if (!mongoose.Types.ObjectId.isValid(resumeId)) {
            return res.status(400).json({ success: false, message: "Invalid resume version." });
        }
        const student = await findStudent(req.user.id);
        if (!student) return res.status(404).json({ success: false, message: "Student account not found." });

        const resume = await Resume.findOne({ _id: resumeId, studentId: student._id, status: "analyzed" })
            .select("-fileBuffer");
        if (!resume) return res.status(404).json({ success: false, message: "Analysed resume version not found." });

        await commitActiveResume({
            student,
            resume,
            skills: getResumeSkillList(resume.analysis)
        });

        return res.status(200).json({
            success: true,
            message: "Active resume changed. Your preparation skills now match this resume.",
            activeResume: withoutPrivateFields(resume),
            studentSkills: student.skills
        });
    } catch (error) {
        console.error("Activate resume error:", error);
        return res.status(500).json({ success: false, message: "Unable to switch the active resume." });
    }
}
