import { NextResponse } from "next/server";
import fs from "fs";
import path from "path";

export async function GET(req: Request) {
  try {
    const { searchParams } = new URL(req.url);
    const fileName = searchParams.get("file") || "test_script.csv";

    // Security check: simple allowlist or basic directory evasion check
    if (fileName.includes("..") || !fileName.endsWith(".csv")) {
         return NextResponse.json({ error: "Invalid filename" }, { status: 400 });
    }

    const filePath = path.join(process.cwd(), "data", fileName);
    
    if (!fs.existsSync(filePath)) {
        return NextResponse.json({ error: "File not found" }, { status: 404 });
    }

    const content = fs.readFileSync(filePath, "utf-8");
    const lines = content.split(/\r?\n/).filter(l => l.trim().length > 0);

    const data = [];
    
    // Skip header (line 0)
    for (let i = 1; i < lines.length; i++) {
        const line = lines[i];
        // Simple CSV parse assuming no quotes wrapping the earlier columns
        // This splits by comma, but handles the case where transcription might have commas?
        // Actually the previous implementation was doing simple split. 
        // Let's stick to the previous logic but apply it to the loaded file.
        // NOTE: The previous logic assumed a fixed structure: 
        // file_name,topic,label1,label2,label3,transcription
        // If the user selects a DIFFERENT CSV with DIFFERENT structure, this might break.
        // But for now we assume the "Test Scripts" follow this schema.
        
        const parts = line.split(",");
        
        if (parts.length < 2) continue; // Invalid row

        // Tentative parsing based on the specialized schema
        // If it looks like the standard test_script, we parse it specifically.
        // Otherwise we might need a more generic parser.
        // For now, I'll stick to the specific parser as requested for "Test Script Execution".
        
        const file_name = parts[0].trim();
        const topic = parts[1]?.trim() || "";
        const label1 = parts[2]?.trim() || "";
        const label2 = parts[3]?.trim() || "";
        const label3 = parts[4]?.trim() || "";
        
        // Transcription is the rest
        const transcription = parts.slice(5).join(",").trim();

        data.push({
            id: i,
            file_name,
            topic,
            labels: [label1, label2, label3].filter(l => l),
            transcription
        });
    }

    return NextResponse.json({ data });
  } catch (error: any) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
}
