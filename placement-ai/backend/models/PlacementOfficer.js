import mongoose from "mongoose";

const placementOfficerSchema = new mongoose.Schema({
    name: { type: String, required: true, trim: true, maxlength: 100 },
    email: { type: String, required: true, unique: true, lowercase: true, trim: true },
    password: { type: String, select: false },
    role: { type: String, enum: ["placementOfficer"], default: "placementOfficer", immutable: true },
    isActive: { type: Boolean, default: false },
    activationTokenHash: { type: String, select: false },
    activationTokenExpires: { type: Date, select: false },
    passwordResetTokenHash: { type: String, select: false },
    passwordResetExpires: { type: Date, select: false },
    branch: { type: String, trim: true, default: "" },
    branches: { type: [String], default: [] }
}, { timestamps: true });

const PlacementOfficer = mongoose.model("PlacementOfficer", placementOfficerSchema);
export default PlacementOfficer;
