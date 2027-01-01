import mongoose from "mongoose";

const trainingSessionSchema = new mongoose.Schema({
    title: { type: String, required: true, trim: true, maxlength: 140 },
    type: { type: String, enum: ["training", "webinar"], default: "training" },
    date: { type: String, required: true, match: /^\d{4}-\d{2}-\d{2}$/ },
    time: { type: String, required: true, match: /^([01]\d|2[0-3]):[0-5]\d$/ },
    // A room for in-person sessions or a meeting link for online ones.
    location: { type: String, trim: true, maxlength: 500, default: "" },
    message: { type: String, required: true, trim: true, maxlength: 2000 },
    // Small resized picture saved with the session.
    photo: {
        type: String,
        maxlength: 90000,
        match: /^$|^data:image\/(jpeg|png|webp);base64,[A-Za-z0-9+/]+={0,2}$/,
        default: ""
    },
    createdBy: { type: mongoose.Schema.Types.ObjectId, refPath: "createdByModel", required: true },
    createdByModel: { type: String, enum: ["Student", "PlacementOfficer"], default: "Student" }
}, { timestamps: true });

trainingSessionSchema.index({ date: 1, time: 1 });

export default mongoose.model("TrainingSession", trainingSessionSchema);
