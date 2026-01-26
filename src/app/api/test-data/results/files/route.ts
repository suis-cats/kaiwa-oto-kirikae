import { NextResponse } from "next/server";
import fs from "fs";
import path from "path";

export async function GET() {
  try {
    const resultsDir = path.join(process.cwd(), "data", "results");
    
    if (!fs.existsSync(resultsDir)) {
        return NextResponse.json({ files: [] });
    }

    const files = fs.readdirSync(resultsDir)
        .filter(file => file.endsWith(".csv"))
        .map(file => ({ name: file }));
        
    return NextResponse.json({ files });
  } catch (error: any) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
}
