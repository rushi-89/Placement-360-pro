import mongoose from "mongoose";
import StudyTask from "../models/StudyTask.js";

const FIELDS = ["title", "subject", "date", "time", "minutes", "priority", "done"];
const MAX_TASKS = 500;

const pickFields = body => Object.fromEntries(FIELDS.filter(key => body?.[key] !== undefined).map(key => [key, body[key]]));

function sendError(res, error, fallback) {
    if (error.name === "ValidationError" || error.name === "CastError") {
        return res.status(400).json({ success: false, message: "Check the task details and try again." });
    }
    console.error("Study planner error:", error);
    return res.status(500).json({ success: false, message: fallback });
}

export async function listTasks(req, res) {
    try {
        const tasks = await StudyTask.find({ studentId: req.user.id }).sort({ date: -1, time: 1 }).limit(MAX_TASKS).lean();
        return res.status(200).json({ success: true, tasks });
    } catch (error) {
        return sendError(res, error, "Unable to load your study plan.");
    }
}

export async function createTask(req, res) {
    try {
        if (await StudyTask.countDocuments({ studentId: req.user.id }) >= MAX_TASKS) {
            return res.status(400).json({ success: false, message: "Your planner is full. Delete some old tasks first." });
        }
        const task = await StudyTask.create({ ...pickFields(req.body), studentId: req.user.id });
        return res.status(201).json({ success: true, task });
    } catch (error) {
        return sendError(res, error, "Unable to add the task.");
    }
}

export async function updateTask(req, res) {
    try {
        if (!mongoose.Types.ObjectId.isValid(req.params.taskId)) {
            return res.status(404).json({ success: false, message: "Task not found." });
        }
        const task = await StudyTask.findOne({ _id: req.params.taskId, studentId: req.user.id });
        if (!task) return res.status(404).json({ success: false, message: "Task not found." });
        task.set(pickFields(req.body));
        await task.save();
        return res.status(200).json({ success: true, task });
    } catch (error) {
        return sendError(res, error, "Unable to update the task.");
    }
}

export async function deleteTask(req, res) {
    try {
        if (!mongoose.Types.ObjectId.isValid(req.params.taskId)) {
            return res.status(404).json({ success: false, message: "Task not found." });
        }
        const result = await StudyTask.deleteOne({ _id: req.params.taskId, studentId: req.user.id });
        if (!result.deletedCount) return res.status(404).json({ success: false, message: "Task not found." });
        return res.status(200).json({ success: true });
    } catch (error) {
        return sendError(res, error, "Unable to delete the task.");
    }
}
