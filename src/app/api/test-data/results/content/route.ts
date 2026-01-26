import { NextResponse } from "next/server";
import fs from "fs";
import path from "path";

export async function GET(req: Request) {
  try {
    const { searchParams } = new URL(req.url);
    const fileName = searchParams.get("file");

    if (!fileName) {
        return NextResponse.json({ error: "File name is required" }, { status: 400 });
    }

    const filePath = path.join(process.cwd(), "data", "results", fileName);
    
    // Prevent directory traversal
    if (!filePath.startsWith(path.join(process.cwd(), "data", "results"))) {
         return NextResponse.json({ error: "Invalid file path" }, { status: 403 });
    }

    if (!fs.existsSync(filePath)) {
        return NextResponse.json({ error: "File not found" }, { status: 404 });
    }

    const content = fs.readFileSync(filePath, "utf-8");
    
    // Robust CSV Parser
    const rows = [];
    let currentRow: string[] = [];
    let currentCell = "";
    let inQuote = false;
    
    // Skip BOM if present
    let startIdx = 0;
    if (content.charCodeAt(0) === 0xFEFF) {
        startIdx = 1;
    }

    for (let i = startIdx; i < content.length; i++) {
        const char = content[i];
        const nextChar = content[i + 1];

        if (char === '"') {
            if (inQuote && nextChar === '"') {
                // Escaped quote
                currentCell += '"';
                i++; // Skip next quote
            } else {
                // Toggle quote
                inQuote = !inQuote;
            }
        } else if (char === ',' && !inQuote) {
            // End of cell
            currentRow.push(currentCell);
            currentCell = "";
        } else if ((char === '\r' || char === '\n') && !inQuote) {
            // End of row
             // Handle \r\n
            if (char === '\r' && nextChar === '\n') {
                i++;
            }
            
            // Push last cell
            currentRow.push(currentCell);
            currentCell = "";
            
            // Process row if not empty
            if (currentRow.length > 0) {
                // Check if it's header (first row)
                // We'll rely on the index in the results array
                // But we need to define 'rows' array outside differently.
                rows.push(currentRow);
                currentRow = [];
            }
        } else {
            currentCell += char;
        }
    }
    // End of file
    if (currentRow.length > 0 || currentCell.length > 0) {
        currentRow.push(currentCell);
        rows.push(currentRow);
    }
    
    // Convert to objects
    // Assume Header is first row.
    // Based on writer: 
    // 0: Time, 1: CSV Name, 2: ID, 3: File Name, 4: Topic, 5: Labels, 6: Transcription, 
    // 7: GPT Input, 8: GPT Output, 9: Keyword, 10: Top Rec, 11: Top Score, 12: Recs (JSON), 13: Error
    
    const parsedData = [];
    // Start from index 1 to skip header
    for (let i = 1; i < rows.length; i++) {
        const vals = rows[i];
        if (vals.length < 3) continue; // Skip malformed
        
        parsedData.push({
             executionTime: vals[0],
             csvName: vals[1],
             id: parseInt(vals[2]) || 0,
             gptOutput: vals[8] || "",
             keyword: vals[9] || "",
             recommendations: vals[12] || "[]", 
             error: vals[13] || "",
             fullPrompt: vals[7] || "",
             timings: {
                 total: parseFloat(vals[14]) || 0,
                 llm: parseFloat(vals[15]) || 0,
                 embedding: parseFloat(vals[16]) || 0,
                 search: parseFloat(vals[17]) || 0
             }
        });
    }

    return NextResponse.json({ data: parsedData });

  } catch (error: any) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
}
