import { NextResponse } from "next/server";
import fs from "fs";
import path from "path";

export async function POST(req: Request) {
  try {
    const body = await req.json();
    const { 
        csvName, 
        rowId, 
        fileName, 
        topic, 
        labels, 
        transcription, 
        gptInput, 
        gptOutput, 
        keyword, 
        topRec, 
        topScore, 
        allRecs, 
        error,
        timings // Destructure timings
    } = body;

    const resultsDir = path.join(process.cwd(), "data", "results");
    if (!fs.existsSync(resultsDir)) {
        fs.mkdirSync(resultsDir, { recursive: true });
    }

    const logPath = path.join(resultsDir, "history.csv");
    const executionTime = new Date().toLocaleString();

    // Fields to save
    const row = [
        `"${executionTime}"`,
        `"${csvName || ""}"`,
        rowId,
        `"${(fileName || "").replace(/"/g, '""')}"`,
        `"${(topic || "").replace(/"/g, '""')}"`,
        `"${(Array.isArray(labels) ? labels.join(",") : labels || "").replace(/"/g, '""')}"`,
        `"${(transcription || "").replace(/"/g, '""')}"`,
        `"${(gptInput || "").replace(/"/g, '""')}"`,
        `"${(gptOutput || "").replace(/"/g, '""')}"`,
        `"${(keyword || "").replace(/"/g, '""')}"`,
        `"${(topRec || "").replace(/"/g, '""')}"`,
        topScore || "",
        `"${(JSON.stringify(allRecs) || "").replace(/"/g, '""')}"`,
        `"${(error || "").replace(/"/g, '""')}"`,
        // Timings
        timings?.total || "",
        timings?.llm || "",
        timings?.embedding || "",
        timings?.search || ""
    ].join(",");

    const header = [
        "Execution Time",
        "CSV Filename",
        "ID",
        "File Name",
        "Topic",
        "Labels",
        "Transcription",
        "GPT Input",
        "GPT Output",
        "Embedding Input (Keyword)",
        "Top Recommendation",
        "Top Score",
        "Full Recommendations (JSON)",
        "Error",
        "Total Time (ms)",
        "LLM Time (ms)",
        "Embedding Time (ms)",
        "Search Time (ms)"
    ].join(",");

    let contentToWrite = row + "\n"; // Default: just the row

    // Check if file exists to add BOM/Header
    if (!fs.existsSync(logPath)) {
        // New file: BOM + Header + Row
        contentToWrite = "\uFEFF" + header + "\n" + row + "\n";
    }

    fs.appendFileSync(logPath, contentToWrite, "utf8");

    return NextResponse.json({ success: true });
  } catch (error: any) {
    console.error("Failed to log result:", error);
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
}
