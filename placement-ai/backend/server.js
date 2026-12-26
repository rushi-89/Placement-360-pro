import express from "express";
import cors from "cors";
import dotenv from "dotenv";
import interviewRoutes from "./routes/interviewRoutes.js";
import mlRoutes from "./routes/mlRoutes.js";
import connectDB from "./config/db.js";
dotenv.config();
import studentRoutes from "./routes/studentRoutes.js";
import authRoutes from "./routes/authRoutes.js";
import placementRoutes from "./routes/placementRoutes.js";
import githubIntegrationRoutes from "./routes/githubIntegrationRoutes.js";
import newsRoutes from "./routes/newsRoutes.js";

const app = express();

app.use(cors());
app.use(express.json());
app.use("/api/auth", authRoutes);
app.use("/api/placement", placementRoutes);
app.use("/api/integrations/github", githubIntegrationRoutes);
app.use("/api/news", newsRoutes);
app.get("/api/health", (req, res) => {
    res.json({
        success: true,
        message: "AI Placement Backend is running!"
    });
});

app.use("/api/interviews", interviewRoutes);
app.use("/api/ml", mlRoutes);
app.use("/api/students", studentRoutes);
const PORT = process.env.PORT || 5000;

await connectDB();

app.listen(PORT, () => {
    console.log(`Server running on port ${PORT}`);
});
