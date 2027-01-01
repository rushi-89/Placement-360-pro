import mongoose from "mongoose";

const placementDriveSchema = new mongoose.Schema({
    companyName: { type: String, required: true, trim: true, maxlength: 120 },
    // Keep legacy top-level fields so existing drive documents and older clients remain compatible.
    jobRole: { type: String, required: true, trim: true, maxlength: 120 },
    positions: {
        type: [{
            title: { type: String, required: true, trim: true, maxlength: 120 },
            description: { type: String, trim: true, maxlength: 3000, default: "" },
            packageLPA: { type: Number, min: 0, default: null },
            eligibleBranches: { type: [String], default: [] },
            graduationYears: { type: [Number], default: [] },
            minimumCGPA: { type: Number, min: 0, max: 10, default: null },
            requiredSkills: { type: [String], default: [] }
        }],
        default: []
    },
    jobDescription: { type: String, trim: true, maxlength: 5000, default: "" },
    location: { type: String, trim: true, maxlength: 160, default: "" },
    packageLPA: { type: Number, min: 0, default: null },
    eligibleBranches: { type: [String], default: [] },
    graduationYears: { type: [Number], default: [] },
    minimumCGPA: { type: Number, min: 0, max: 10, default: null },
    minimumTwelfthPercentage: { type: Number, min: 0, max: 100, default: null },
    requiredSkills: { type: [String], default: [] },
    applicationDeadline: { type: Date, required: true },
    driveDate: { type: Date, default: null },
    status: { type: String, enum: ["draft", "open", "closed", "completed"], default: "draft" },
    createdBy: { type: mongoose.Schema.Types.ObjectId, refPath: "createdByModel", required: true },
    createdByModel: { type: String, enum: ["Student", "PlacementOfficer"], default: "Student" }
}, { timestamps: true });

placementDriveSchema.index({ status: 1, applicationDeadline: 1 });
export default mongoose.model("PlacementDrive", placementDriveSchema);
