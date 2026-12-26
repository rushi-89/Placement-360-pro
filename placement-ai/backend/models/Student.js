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
    inspectedAt: { type: Date, default: null }
}, { _id: false });

const githubIntegrationSchema = new mongoose.Schema({
    username: { type: String, default: "" },
    profileUrl: { type: String, default: "" },
    avatarUrl: { type: String, default: "" },
    accessTokenEncrypted: { type: String, select: false },
    connectedAt: { type: Date, default: null },
    lastSyncedAt: { type: Date, default: null },
    repositoryCount: { type: Number, default: 0 },
    repositories: { type: [githubRepositorySchema], default: [] }
}, { _id: false });

const studentSchema = new mongoose.Schema(
    {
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
            enum: ["student", "faculty", "placementOfficer", "admin"],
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

        skills: {
            type: [String],
            default: []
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

        // GitHub OAuth credentials are encrypted and never returned by API responses.
        githubIntegration: {
            type: githubIntegrationSchema,
            default: undefined
        }
    },
    {
        timestamps: true
    }
);

const Student = mongoose.model("Student", studentSchema);

export default Student;
