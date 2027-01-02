import { createHash } from "node:crypto";
import path from "node:path";
import mongoose from "mongoose";
import Student from "../models/Student.js";
import Resume from "../models/Resume.js";
import { classifyStudentAcademicYear } from "../utils/academicYear.js";
import { analyzeResume, getResumeSkillList } from "../resumeAnalyzer.js";
import { destroyCloudinaryResume, downloadCloudinaryResume, uploadResumeBuffer } from "../services/cloudinaryResumeStorage.js";
import { setStudentSkillSources } from "../utils/resumeSkillSync.js";
import { canDeleteArchivedResume } from "../utils/resumeArchivePolicy.js";
import { scheduleStudentKnowledgeReindex } from "../ai-mentor/knowledgeIndexingService.js";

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

async function finalizePendingResumeDeletion(resumeId, studentId) {
    const resume = await Resume.findOne({
        _id: resumeId,
        studentId,
        status: "deleting"
    }).select("+cloudinaryPublicId +cloudinaryResourceType +cloudinaryDeliveryType");

    if (!resume) return false;

    if (resume.storageProvider === "cloudinary") {
        if (!resume.cloudinaryPublicId) {
            throw new Error("The Cloudinary resume reference is missing; deletion cannot be confirmed.");
        }
        await destroyCloudinaryResume({
            publicId: resume.cloudinaryPublicId,
            resourceType: resume.cloudinaryResourceType,
            deliveryType: resume.cloudinaryDeliveryType
        });
    }

    const update = await Resume.updateOne(
        { _id: resume._id, studentId, status: "deleting" },
        {
            $set: {
                status: "deleted",
                isCurrent: false,
                storageDeletionStatus: "deleted",
                storageDeletedAt: new Date()
            },
            $unset: {
                fileBuffer: "",
                cloudinaryPublicId: "",
                cloudinaryAssetId: "",
                cloudinaryResourceType: "",
                cloudinaryDeliveryType: ""
            }
        }
    );

    return update.matchedCount === 1;
}

async function retryPendingResumeDeletions(studentId) {
    const pending = await Resume.find({ studentId, status: "deleting" })
        .select("_id")
        .sort({ updatedAt: 1 })
        .limit(5)
        .lean();

    for (const resume of pending) {
        try {
            await finalizePendingResumeDeletion(resume._id, studentId);
        } catch (error) {
            await Resume.updateOne(
                { _id: resume._id, studentId, status: "deleting" },
                { $set: { storageDeletionStatus: "failed" } }
            ).catch(updateError => console.error("Could not record pending resume deletion:", updateError));
            console.error("Pending resume storage deletion will be retried:", error.message);
        }
    }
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
        scheduleStudentKnowledgeReindex(student._id, "resume_activated");
    } finally {
        await session.endSession();
    }
}

export async function getMyResumes(req, res) {
    try {
        const student = await findStudent(req.user.id);
        if (!student) return res.status(404).json({ success: false, message: "Student account not found." });

        await retryPendingResumeDeletions(student._id);
        const academic = classifyStudentAcademicYear(student.graduationYear);
        let activeResume = student.activeResumeId
            ? await Resume.findOne({ _id: student.activeResumeId, studentId: student._id, status: "analyzed" })
                .select("-fileBuffer -fileHash -cloudinaryPublicId -cloudinaryAssetId -cloudinaryResourceType -cloudinaryDeliveryType").lean()
            : null;
        if (!activeResume) {
            activeResume = await Resume.findOne({ studentId: student._id, status: "analyzed", isCurrent: true })
                .select("-fileBuffer -fileHash -cloudinaryPublicId -cloudinaryAssetId -cloudinaryResourceType -cloudinaryDeliveryType").sort({ version: -1 }).lean();
        }

        // Return previous analysed uploads so students can restore or remove archived versions.
        const archivedResumes = await Resume.find({
            studentId: student._id,
            status: "analyzed",
            isCurrent: false
        })
            .select("-fileBuffer -fileHash -cloudinaryPublicId -cloudinaryAssetId -cloudinaryResourceType -cloudinaryDeliveryType")
            .sort({ version: -1 })
            .lean();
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
            })),
            archivedResumes: archivedResumes.map(item => ({ ...item, isCurrent: false }))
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

        // Reuse complete prior analyses. Refresh older analyses on re-upload so existing
        // resume versions receive placement-readiness scoring without creating duplicates.
        if (duplicate?.analysis?.ats) {
            if (!duplicate.analysis.resumeReadiness) {
                const academicYear = classifyStudentAcademicYear(student.graduationYear);
                const refreshedAnalysis = await analyzeResume({
                    buffer: fileBytes,
                    mimeType,
                    studentContext: {
                        branch: student.branch,
                        graduationYear: student.graduationYear,
                        academicYear
                    }
                });
                const refreshedSkills = getResumeSkillList(refreshedAnalysis.analysis);
                if (refreshedSkills.length === 0) {
                    throw new Error("No skills could be reliably extracted. Please upload a clearer or more complete resume.");
                }
                await commitActiveResume({
                    student,
                    resume: duplicate,
                    skills: refreshedSkills,
                    analysis: refreshedAnalysis
                });
                duplicate.isCurrent = true;
                return res.status(200).json({
                    success: true,
                    duplicate: true,
                    refreshed: true,
                    message: "This resume was already uploaded. Its analysis has been refreshed with the placement-readiness score.",
                    activeResume: withoutPrivateFields(duplicate),
                    studentSkills: student.skills
                });
            }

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


export async function getMyResumeFile(req, res) {
    const { resumeId } = req.params;
    if (!mongoose.Types.ObjectId.isValid(resumeId)) {
        return res.status(400).json({ success: false, message: "Invalid resume version." });
    }

    try {
        // Scope the query to the authenticated student. This works for both the
        // current upload and analysed archived versions, but never deleted files.
        const resume = await Resume.findOne({
            _id: resumeId,
            studentId: req.user.id,
            status: "analyzed"
        }).select("+fileBuffer +cloudinaryPublicId +cloudinaryResourceType +cloudinaryDeliveryType");

        if (!resume) {
            return res.status(404).json({ success: false, message: "Resume file not found." });
        }

        const formatByMimeType = {
            "application/pdf": "pdf",
            "application/vnd.openxmlformats-officedocument.wordprocessingml.document": "docx",
            "text/plain": "txt"
        };
        const format = formatByMimeType[resume.mimeType];
        if (!format) {
            return res.status(415).json({ success: false, message: "This resume format cannot be previewed or downloaded." });
        }

        let fileBuffer;
        if (resume.storageProvider === "cloudinary") {
            fileBuffer = await downloadCloudinaryResume({
                publicId: resume.cloudinaryPublicId,
                format,
                resourceType: resume.cloudinaryResourceType,
                deliveryType: resume.cloudinaryDeliveryType,
                expiresInSeconds: 120
            });
        } else {
            fileBuffer = resume.fileBuffer;
            if (!Buffer.isBuffer(fileBuffer) || fileBuffer.length === 0) {
                return res.status(404).json({ success: false, message: "The stored resume file is unavailable." });
            }
            if (fileBuffer.length > 6 * 1024 * 1024) {
                return res.status(413).json({ success: false, message: "The stored resume exceeds the permitted download size." });
            }
        }

        const download = req.query.download === "1";
        const rawName = String(resume.originalName || `resume.${format}`);
        const filename = rawName
            .replace(/[\\/\\r\\n"]/g, "_")
            .slice(0, 180) || `resume.${format}`;
        const fallbackFilename = filename.replace(/[^\\x20-\\x7E]/g, "_");
        const disposition = download ? "attachment" : "inline";

        res.set({
            "Content-Type": resume.mimeType,
            "Content-Length": String(fileBuffer.length),
            "Content-Disposition": `${disposition}; filename="${fallbackFilename}"; filename*=UTF-8''${encodeURIComponent(filename)}`,
            "Cache-Control": "private, no-store, max-age=0, must-revalidate",
            "Pragma": "no-cache",
            "X-Content-Type-Options": "nosniff",
            "Cross-Origin-Resource-Policy": "same-site"
        });
        return res.status(200).send(fileBuffer);
    } catch (error) {
        console.error("Student resume file delivery error:", {
            resumeId,
            errorName: error?.name || "UnknownError",
            message: error?.message || "Unknown delivery error"
        });
        return res.status(502).json({
            success: false,
            message: "Unable to retrieve this resume right now. Please try again."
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



export async function deleteMyArchivedResume(req, res) {
    const { resumeId } = req.params;
    if (!mongoose.Types.ObjectId.isValid(resumeId)) {
        return res.status(400).json({ success: false, message: "Invalid resume version." });
    }

    const studentId = req.user.id;
    const session = await mongoose.startSession();
    let resumeIdToDelete = null;

    try {
        await session.withTransaction(async () => {
            const student = await Student.findOne({ _id: studentId, role: "student" }).session(session);
            if (!student) return;

            if (String(student.activeResumeId || "") === String(resumeId)) {
                const error = new Error("The active resume cannot be deleted from history. Use the active resume action instead.");
                error.statusCode = 409;
                throw error;
            }

            const archivedResume = await Resume.findOne({
                _id: resumeId,
                studentId: student._id,
                status: "analyzed",
                isCurrent: false
            })
                .select("+cloudinaryPublicId +cloudinaryResourceType +cloudinaryDeliveryType")
                .session(session);

            if (!archivedResume) return;

            if (!canDeleteArchivedResume(archivedResume, student.activeResumeId)) {
                const error = new Error("Only a previous, non-active resume version can be deleted here.");
                error.statusCode = 409;
                throw error;
            }

            archivedResume.status = "deleting";
            archivedResume.isCurrent = false;
            archivedResume.storageDeletionStatus = "pending";
            archivedResume.deletedAt = new Date();
            await archivedResume.save({ session });
            resumeIdToDelete = String(archivedResume._id);
        });

        if (!resumeIdToDelete) {
            const student = await findStudent(studentId);
            if (!student) {
                return res.status(404).json({ success: false, message: "Student account not found." });
            }
            return res.status(404).json({ success: false, message: "Archived resume version not found." });
        }

        try {
            await finalizePendingResumeDeletion(resumeIdToDelete, studentId);
            return res.status(200).json({
                success: true,
                message: "Archived resume file permanently deleted. The active resume and your profile skills were not changed."
            });
        } catch (storageError) {
            await Resume.updateOne(
                { _id: resumeIdToDelete, studentId, status: "deleting" },
                { $set: { storageDeletionStatus: "failed" } }
            ).catch(updateError => console.error("Could not record archived resume cleanup status:", updateError));
            console.error("Archived resume marked for deletion; storage cleanup will be retried:", storageError.message);
            return res.status(202).json({
                success: true,
                deletionPending: true,
                message: "The archived version was removed from your history. Secure file deletion is pending and will be retried automatically."
            });
        }
    } catch (error) {
        if (error.statusCode) {
            return res.status(error.statusCode).json({ success: false, message: error.message });
        }
        console.error("Delete archived resume error:", error);
        return res.status(500).json({
            success: false,
            message: "Unable to delete this archived resume version. Your active resume has not been changed."
        });
    } finally {
        await session.endSession();
    }
}

export async function deleteMyActiveResume(req, res) {
    const studentId = req.user.id;
    const existingStudent = await findStudent(studentId);
    if (!existingStudent) {
        return res.status(404).json({ success: false, message: "Student account not found." });
    }

    const session = await mongoose.startSession();
    let resumeId = null;
    let studentSkills = [];

    try {
        await session.withTransaction(async () => {
            const student = await Student.findOne({ _id: studentId, role: "student" }).session(session);
            if (!student) return;

            let activeResume = student.activeResumeId
                ? await Resume.findOne({
                    _id: student.activeResumeId,
                    studentId: student._id,
                    status: "analyzed"
                }).select("+cloudinaryPublicId +cloudinaryResourceType +cloudinaryDeliveryType").session(session)
                : null;

            if (!activeResume) {
                activeResume = await Resume.findOne({
                    studentId: student._id,
                    status: "analyzed",
                    isCurrent: true
                })
                    .sort({ version: -1 })
                    .select("+cloudinaryPublicId +cloudinaryResourceType +cloudinaryDeliveryType")
                    .session(session);
            }

            if (!activeResume) return;

            // Remove the resume from the active profile first. The storage
            // cleanup is finalized afterwards and retried if Cloudinary fails.
            activeResume.status = "deleting";
            activeResume.isCurrent = false;
            activeResume.storageDeletionStatus = "pending";
            activeResume.deletedAt = new Date();
            await activeResume.save({ session });

            setStudentSkillSources(student, []);
            student.activeResumeId = null;
            await student.save({ session });

            resumeId = String(activeResume._id);
            studentSkills = [...(student.skills || [])];
        });

        if (!resumeId) {
            return res.status(404).json({ success: false, message: "There is no active resume to delete." });
        }
        scheduleStudentKnowledgeReindex(studentId, "active_resume_deleted");

        try {
            await finalizePendingResumeDeletion(resumeId, studentId);
            return res.status(200).json({
                success: true,
                message: "Active resume deleted from your profile and secure storage. Previous versions remain archived.",
                activeResume: null,
                studentSkills
            });
        } catch (storageError) {
            await Resume.updateOne(
                { _id: resumeId, studentId, status: "deleting" },
                { $set: { storageDeletionStatus: "failed" } }
            ).catch(updateError => console.error("Could not record resume storage cleanup status:", updateError));
            console.error("Resume removed from profile; storage cleanup will be retried:", storageError.message);
            return res.status(202).json({
                success: true,
                deletionPending: true,
                message: "The resume was removed from your profile, but secure file deletion is pending. The system will retry cleanup automatically.",
                activeResume: null,
                studentSkills
            });
        }
    } catch (error) {
        console.error("Delete active resume error:", error);
        return res.status(500).json({
            success: false,
            message: "Unable to delete the active resume. Your existing resume has not been intentionally removed."
        });
    } finally {
        await session.endSession();
    }
}
