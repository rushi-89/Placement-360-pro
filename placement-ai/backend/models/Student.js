import mongoose from "mongoose";

const githubRepositorySchema = new mongoose.Schema({
    githubId: { type: Number, required: true },
    name: { type: String, required: true },
    fullName: { type: String, required: true },
    description: { type: String, default: "" },
    htmlUrl: { type: String, required: true },
    primaryLanguage: { type: String, default: null },
    languages: { type: Map, of: Number, default: {} },
    topics: { type: [String], default: [] },
    defaultBranch: { type: String, default: "main" },
    isPrivate: { type: Boolean, default: false },
    isFork: { type: Boolean, default: false },
    stars: { type: Number, default: 0 },
    updatedAt: { type: Date, default: null },
    readmeExcerpt: { type: String, default: "" },
    rootEntries: { type: [String], default: [] },
    inspectedAt: { type: Date, default: null },
    pushedAt: { type: Date, default: null },
    installationId: { type: Number, default: null },
    installationAccount: { type: String, default: "" },
    sourceFiles: { type: [String], default: [] },
    contributionMetrics: { type: mongoose.Schema.Types.Mixed, default: {} },
    analysis: { type: mongoose.Schema.Types.Mixed, default: null },
    analysisStatus: { type: String, enum: ["pending", "analyzed", "failed", "insufficient_evidence"], default: "pending" },
    analysisMessage: { type: String, default: "" },
    analysisModel: { type: String, default: "" },
    analyzedAt: { type: Date, default: null }
}, { _id: false });

const githubInstallationSchema = new mongoose.Schema({
    installationId: { type: Number, required: true },
    accountLogin: { type: String, default: "" },
    accountType: { type: String, default: "" },
    repositoryIds: { type: [Number], default: [] },
    selectedRepositoryCount: { type: Number, default: 0 }
}, { _id: false });

const githubIntegrationSchema = new mongoose.Schema({
    username: { type: String, default: "" },
    profileUrl: { type: String, default: "" },
    avatarUrl: { type: String, default: "" },
    // Stores GitHub App installation IDs only; no GitHub user token is persisted.
    installations: { type: [githubInstallationSchema], default: [] },
    connectedAt: { type: Date, default: null },
    lastSyncedAt: { type: Date, default: null },
    repositoryCount: { type: Number, default: 0 },
    repositories: { type: [githubRepositorySchema], default: [] }
}, { _id: false });

const codolioIntegrationSchema = new mongoose.Schema({
    profileUrl: { type: String, default: "" },
    username: { type: String, default: "" },
    connectedAt: { type: Date, default: null },
    updatedAt: { type: Date, default: null }
}, { _id: false });

const studentPlatformSchema = new mongoose.Schema({
    platformName: { type: String, required: true, trim: true, maxlength: 60 },
    profileUrl: { type: String, required: true, trim: true, maxlength: 2048 }
}, { _id: false });

const studentSchema = new mongoose.Schema(
    {
        registrationId: {
            type: String,
            trim: true
        },

        firstName: {
            type: String,
            trim: true
        },

        middleName: {
            type: String,
            trim: true,
            default: ""
        },

        lastName: {
            type: String,
            trim: true
        },

        phoneNumber: {
            type: String,
            trim: true
        },

        yearGap: {
            type: Number,
            min: 0,
            validate: {
                validator: value => value === undefined || Number.isInteger(value),
                message: "Year gap must be a whole number."
            }
        },

        name: {
            type: String,
            required: true,
            trim: true
        },

        email: {
            type: String,
            required: true,
            unique: true,
            lowercase: true,
            trim: true
        },

        password: {
            type: String,
            select: false
        },

        role: {
            type: String,
            enum: ["student", "admin"],
            default: "student"
        },

        isActive: {
            type: Boolean,
            default: false
        },

        activationTokenHash: {
            type: String,
            select: false
        },

        activationTokenExpires: {
            type: Date,
            select: false
        },

        passwordResetTokenHash: {
            type: String,
            select: false
        },

        passwordResetExpires: {
            type: Date,
            select: false
        },

        targetRole: {
            type: String,
            trim: true,
            maxlength: 120,
            default: ""
        },

        skills: {
            type: [String],
            default: []
        },

        collegeName: {
            type: String,
            trim: true,
            maxlength: 150,
            default: ""
        },

        // Small resized image; excluded from queries unless asked for.
        photo: {
            type: String,
            select: false
        },

        platforms: {
            type: [studentPlatformSchema],
            default: []
        },

        manualSkills: {
            type: [String],
            default: undefined
        },

        resumeSkills: {
            type: [String],
            default: []
        },

        githubSkills: {
            type: [String],
            default: []
        },

        activeResumeId: {
            type: mongoose.Schema.Types.ObjectId,
            ref: "Resume",
            default: null
        },

        branch: {
            type: String
        },

        branches: {
            type: [String],
            default: []
        },

        graduationYear: {
            type: Number
        },

        cgpa: {
            type: Number,
            min: 0,
            max: 10,
            default: null
        },

        twelfthPercentage: {
            type: Number,
            min: 0,
            max: 100,
            default: null
        },

        // GitHub OAuth credentials are encrypted and never returned by API responses.
        githubIntegration: {
            type: githubIntegrationSchema,
            default: undefined
        },

        codolioIntegration: {
            type: codolioIntegrationSchema,
            default: undefined
        }
    },
    {
        timestamps: true
    }
);

// Existing student records without a registration ID are excluded by the sparse index.
studentSchema.index(
    { registrationId: 1 },
    { unique: true, sparse: true, name: "registrationId_unique_sparse" }
);

const Student = mongoose.model("Student", studentSchema);

export default Student;
