import express from "express";
import mongoose from "mongoose";
import TrainingSession from "../models/TrainingSession.js";
import { protect, authorize } from "../middleware/authMiddleware.js";

const router = express.Router();
const FIELDS = ["title", "type", "date", "time", "location", "message", "photo"];
const pickFields = body => Object.fromEntries(FIELDS.filter(key => body?.[key] !== undefined).map(key => [key, body[key]]));
const viewers = authorize("student", "faculty", "placementOfficer", "admin");
const managers = authorize("placementOfficer", "admin");

// Wraps each handler so validation and server errors share one response shape.
const handle = handler => async (req, res) => {
    try {
        if (req.params.id && !mongoose.Types.ObjectId.isValid(req.params.id)) {
            return res.status(404).json({ success: false, message: "Session not found." });
        }
        return await handler(req, res);
    } catch (error) {
        if (error.name === "ValidationError" || error.name === "CastError") {
            return res.status(400).json({ success: false, message: "Check the session details and try again." });
        }
        console.error("Training session error:", error);
        return res.status(500).json({ success: false, message: "Something went wrong with training sessions." });
    }
};

router.get("/", protect, viewers, handle(async (req, res) => {
    const validDate = value => typeof value === "string" && /^\d{4}-\d{2}-\d{2}$/.test(value);
    const from = validDate(req.query.from) ? req.query.from : null;
    const before = validDate(req.query.before) ? req.query.before : null;
    const dateFilter = before ? { $lt: before } : { $gte: from || new Date().toISOString().slice(0, 10) };
    const sessions = await TrainingSession.find({ date: dateFilter })
        .select("-createdBy").sort({ date: before ? -1 : 1, time: before ? -1 : 1 }).limit(30).lean();
    return res.json({ success: true, sessions });
}));

router.post("/", protect, managers, handle(async (req, res) => {
    const session = await TrainingSession.create({ ...pickFields(req.body), createdBy: req.user.id, createdByModel: req.user.role === "placementOfficer" ? "PlacementOfficer" : "Student" });
    return res.status(201).json({ success: true, session });
}));

router.put("/:id", protect, managers, handle(async (req, res) => {
    const session = await TrainingSession.findById(req.params.id);
    if (!session) return res.status(404).json({ success: false, message: "Session not found." });
    session.set(pickFields(req.body));
    await session.save();
    return res.json({ success: true, session });
}));

router.delete("/:id", protect, managers, handle(async (req, res) => {
    const result = await TrainingSession.deleteOne({ _id: req.params.id });
    if (!result.deletedCount) return res.status(404).json({ success: false, message: "Session not found." });
    return res.json({ success: true });
}));

export default router;
