import dotenv from "dotenv";
dotenv.config();
import mongoose from "mongoose";
import connectDB from "../config/db.js";
import { indexStudentKnowledge } from "../ai-mentor/embeddingService.js";

const studentId = process.argv[2];
if (!studentId || !mongoose.Types.ObjectId.isValid(studentId)) {
    console.error("Usage: npm run mentor:embed -- <studentObjectId>");
    process.exit(1);
}

try {
    await connectDB();
    const result = await indexStudentKnowledge(studentId);
    console.log("Career knowledge embeddings completed:", result);
} catch (error) {
    console.error("Career knowledge embedding failed:", error.message);
    process.exitCode = 1;
} finally {
    await mongoose.disconnect();
}
