import ExternalAptitudeAttempt from "../models/ExternalAptitudeAttempt.js";

const INDIA_BIX_BASE = "https://www.indiabix.com/online-test/aptitude-test/";
const TESTS = {
    random: { name: "Aptitude Test (Random Questions)", url: `${INDIA_BIX_BASE}random` },
    "1": { name: "Aptitude Test 1", url: `${INDIA_BIX_BASE}1` },
    "2": { name: "Aptitude Test 2", url: `${INDIA_BIX_BASE}2` },
    "3": { name: "Aptitude Test 3", url: `${INDIA_BIX_BASE}3` },
    "4": { name: "Aptitude Test 4", url: `${INDIA_BIX_BASE}4` },
    "5": { name: "Aptitude Test 5", url: `${INDIA_BIX_BASE}5` },
    "6": { name: "Aptitude Test 6", url: `${INDIA_BIX_BASE}6` },
    "7": { name: "Aptitude Test 7", url: `${INDIA_BIX_BASE}7` },
    "8": { name: "Aptitude Test 8", url: `${INDIA_BIX_BASE}8` },
    "9": { name: "Aptitude Test 9", url: `${INDIA_BIX_BASE}9` },
    "10": { name: "Aptitude Test 10", url: `${INDIA_BIX_BASE}10` }
};

export const launchExternalAptitudeTest = async (req, res) => {
    try {
        const test = TESTS[String(req.body?.testId || "")];
        if (!test) {
            return res.status(400).json({ success: false, message: "Please select a valid IndiaBIX aptitude test." });
        }

        const attempt = await ExternalAptitudeAttempt.create({
            studentId: req.user.id,
            testId: String(req.body.testId),
            testName: test.name,
            testUrl: test.url
        });

        return res.status(201).json({
            success: true,
            message: "Test launch recorded.",
            attempt: {
                id: attempt._id,
                testName: attempt.testName,
                testUrl: attempt.testUrl,
                launchedAt: attempt.launchedAt
            }
        });
    } catch (error) {
        console.error("[ExternalAptitude] Launch failed:", error.message);
        return res.status(500).json({ success: false, message: "Unable to record this test launch." });
    }
};

export const getMyExternalAptitudeAttempts = async (req, res) => {
    try {
        const attempts = await ExternalAptitudeAttempt.find({ studentId: req.user.id })
            .sort({ launchedAt: -1 })
            .limit(100)
            .lean();

        return res.json({ success: true, attempts });
    } catch (error) {
        console.error("[ExternalAptitude] History fetch failed:", error.message);
        return res.status(500).json({ success: false, message: "Unable to load aptitude test history." });
    }
};

export const submitExternalAptitudeResult = async (req, res) => {
    try {
        const { score, totalMarks } = req.body || {};
        const parsedScore = typeof score === "number" ? score : Number(score);
        const parsedTotal = typeof totalMarks === "number" ? totalMarks : Number(totalMarks);

        if (score === undefined || score === null || String(score).trim() === "" ||
            totalMarks === undefined || totalMarks === null || String(totalMarks).trim() === "" ||
            !Number.isFinite(parsedScore) || !Number.isFinite(parsedTotal) ||
            !Number.isInteger(parsedScore) || !Number.isInteger(parsedTotal) ||
            parsedTotal < 1 || parsedTotal > 100 || parsedScore < 0 || parsedScore > parsedTotal) {
            return res.status(400).json({
                success: false,
                message: "Enter valid whole-number marks. Obtained marks cannot exceed total marks."
            });
        }

        const attempt = await ExternalAptitudeAttempt.findOne({
            _id: req.params.attemptId,
            studentId: req.user.id
        });

        if (!attempt) {
            return res.status(404).json({ success: false, message: "Aptitude test attempt not found." });
        }

        if (attempt.verificationStatus === "self_reported") {
            return res.status(409).json({ success: false, message: "A result has already been submitted for this attempt." });
        }

        attempt.reportedScore = parsedScore;
        attempt.totalMarks = parsedTotal;
        attempt.percentage = Math.round((parsedScore / parsedTotal) * 10000) / 100;
        attempt.completedAt = new Date();
        attempt.verificationStatus = "self_reported";
        await attempt.save();

        return res.json({
            success: true,
            message: "Your self-reported result has been saved.",
            attempt
        });
    } catch (error) {
        console.error("[ExternalAptitude] Result submission failed:", error.message);
        return res.status(500).json({ success: false, message: "Unable to save your result." });
    }
};
