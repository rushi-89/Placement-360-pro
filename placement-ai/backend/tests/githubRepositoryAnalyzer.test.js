import assert from "node:assert/strict";
import test from "node:test";
import {
    selectGithubSourceFiles,
    decodeGithubBlobContent,
    normalizeGithubRepositoryAnalysis
} from "../services/githubRepositoryAnalyzer.js";

test("selects source files and excludes build and dependency folders", () => {
    const selected = selectGithubSourceFiles([
        { type: "blob", path: "src/App.jsx", sha: "a", size: 1200 },
        { type: "blob", path: "node_modules/react/index.js", sha: "b", size: 1200 },
        { type: "blob", path: "dist/bundle.js", sha: "c", size: 1200 },
        { type: "blob", path: "api/server.py", sha: "d", size: 900 }
    ]);
    assert.deepEqual(selected.map(item => item.path), ["api/server.py", "src/App.jsx"]);
});

test("decodes base64 GitHub blob content", () => {
    const encoded = Buffer.from("export const answer = 42;").toString("base64");
    assert.equal(decodeGithubBlobContent({ encoding: "base64", content: encoded }), "export const answer = 42;");
});

test("requires skill evidence to reference supplied source paths", () => {
    const result = normalizeGithubRepositoryAnalysis({
        projectSummary: "A task application",
        skillEvidence: [
            { skill: "React", category: "Framework", evidence: "Uses React components.", sourceFiles: ["src/App.jsx"], confidence: 0.9 },
            { skill: "AWS", category: "Cloud", evidence: "No source proof.", sourceFiles: ["deployment/aws.yml"], confidence: 0.7 }
        ]
    }, ["src/App.jsx"]);
    assert.equal(result.skillEvidence.length, 1);
    assert.equal(result.skillEvidence[0].skill, "React");
});
