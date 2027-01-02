import express from "express";
import cors from "cors";
import dotenv from "dotenv";
import interviewRoutes from "./routes/interviewRoutes.js";
import { receiveLiveKitAgentCompletion } from "./controllers/livekitInterviewController.js";
import mlRoutes from "./routes/mlRoutes.js";
import connectDB from "./config/db.js";
import Student from "./models/Student.js";
import Faculty from "./models/Faculty.js";
import PlacementOfficer from "./models/PlacementOfficer.js";
import DriveNotification from "./models/DriveNotification.js";
import PlacementDrive from "./models/PlacementDrive.js";
import TrainingSession from "./models/TrainingSession.js";
dotenv.config();
import studentRoutes from "./routes/studentRoutes.js";
import trainingRoutes from "./routes/trainingRoutes.js";
import authRoutes from "./routes/authRoutes.js";
import placementRoutes from "./routes/placementRoutes.js";
import githubIntegrationRoutes from "./routes/githubIntegrationRoutes.js";
import codolioIntegrationRoutes from "./routes/codolioIntegrationRoutes.js";
import newsRoutes from "./routes/newsRoutes.js";
import careerRoutes from "./routes/careerRoutes.js";
import mentorRoutes from "./routes/mentorRoutes.js";
import externalAptitudeRoutes from "./routes/externalAptitudeRoutes.js";

const app = express();

app.use(cors());
app.use(express.json({ limit: "2mb" }));
app.post("/api/webhooks/livekit/agent-complete", receiveLiveKitAgentCompletion);
app.use("/api/auth", authRoutes);
app.use("/api/placement", placementRoutes);
app.use("/api/integrations/github", githubIntegrationRoutes);
app.use("/api/integrations/codolio", codolioIntegrationRoutes);
app.use("/api/news", newsRoutes);
app.use("/api/career", careerRoutes);
app.use("/api/mentor", mentorRoutes);
app.use("/api/external-aptitude", externalAptitudeRoutes);
app.get("/api/health", (req, res) => {
    res.json({
        success: true,
        message: "AI Placement Backend is running!"
    });
});

app.use("/api/interviews", interviewRoutes);
app.use("/api/ml", mlRoutes);
app.use("/api/students", studentRoutes);
app.use("/api/trainings", trainingRoutes);
const PORT = process.env.PORT || 5000;

await connectDB();

// One-time, idempotent migration for faculty accounts created by older releases.
// Keep each original _id so existing mentor-feedback and notification references remain valid.
const legacyFaculty = await Student.find({ role: "faculty" })
    .select("+password +activationTokenHash +activationTokenExpires +passwordResetTokenHash +passwordResetExpires")
    .lean();
const migratedFacultyIds = [];
for (const legacy of legacyFaculty) {
    try {
        await Faculty.updateOne(
            { _id: legacy._id },
            {
                $setOnInsert: {
                    _id: legacy._id,
                    name: legacy.name,
                    email: legacy.email,
                    password: legacy.password,
                    isActive: legacy.isActive,
                    activationTokenHash: legacy.activationTokenHash,
                    activationTokenExpires: legacy.activationTokenExpires,
                    passwordResetTokenHash: legacy.passwordResetTokenHash,
                    passwordResetExpires: legacy.passwordResetExpires,
                    branch: legacy.branch || "",
                    branches: legacy.branches || [],
                    createdAt: legacy.createdAt,
                    updatedAt: legacy.updatedAt
                }
            },
            { upsert: true }
        );
        migratedFacultyIds.push(legacy._id);
    } catch (migrationError) {
        // Leave any record that cannot be copied safely in place for manual recovery.
        console.error("[FacultyMigration] Could not migrate legacy faculty record", {
            id: String(legacy._id),
            error: migrationError.message
        });
    }
}
if (migratedFacultyIds.length) {
    await DriveNotification.updateMany(
        { recipientRole: "faculty" },
        { $set: { recipientModel: "Faculty" } }
    );
    await Student.deleteMany({ _id: { $in: migratedFacultyIds }, role: "faculty" });
    console.info("[FacultyMigration] Moved legacy faculty accounts", { count: migratedFacultyIds.length });
}

// Move legacy placement-officer accounts out of Student while preserving their IDs.
// This keeps existing JWT subject IDs stable and makes the migration safe to rerun.
const legacyPlacementOfficers = await Student.find({ role: "placementOfficer" })
    .select("+password +activationTokenHash +activationTokenExpires +passwordResetTokenHash +passwordResetExpires")
    .lean();
const migratedPlacementOfficerIds = [];
for (const legacy of legacyPlacementOfficers) {
    try {
        await PlacementOfficer.updateOne(
            { _id: legacy._id },
            {
                $setOnInsert: {
                    _id: legacy._id,
                    name: legacy.name,
                    email: legacy.email,
                    password: legacy.password,
                    isActive: legacy.isActive,
                    activationTokenHash: legacy.activationTokenHash,
                    activationTokenExpires: legacy.activationTokenExpires,
                    passwordResetTokenHash: legacy.passwordResetTokenHash,
                    passwordResetExpires: legacy.passwordResetExpires,
                    branch: legacy.branch || "",
                    branches: legacy.branches || [],
                    createdAt: legacy.createdAt,
                    updatedAt: legacy.updatedAt
                }
            },
            { upsert: true }
        );
        migratedPlacementOfficerIds.push(legacy._id);
    } catch (migrationError) {
        console.error("[PlacementOfficerMigration] Could not migrate placement officer", {
            id: String(legacy._id), error: migrationError.message
        });
    }
}
if (migratedPlacementOfficerIds.length) {
    // Repair polymorphic creator references before removing the legacy Student documents.
    await PlacementDrive.updateMany(
        { createdBy: { $in: migratedPlacementOfficerIds } },
        { $set: { createdByModel: "PlacementOfficer" } }
    );
    await TrainingSession.updateMany(
        { createdBy: { $in: migratedPlacementOfficerIds } },
        { $set: { createdByModel: "PlacementOfficer" } }
    );
    await Student.deleteMany({ _id: { $in: migratedPlacementOfficerIds }, role: "placementOfficer" });
    console.info("[PlacementOfficerMigration] Moved legacy placement officers", { count: migratedPlacementOfficerIds.length });
}

app.listen(PORT, () => {
    console.log(`Server running on port ${PORT}`);
});
