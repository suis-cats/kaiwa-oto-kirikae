import { NextResponse } from "next/server";
import fs from "fs";
import path from "path";

export async function GET() {
  try {
    const dataDir = path.join(process.cwd(), "data");
    
    if (!fs.existsSync(dataDir)) {
        return NextResponse.json({ files: [] });
    }

    const files = fs.readdirSync(dataDir)
        .filter(file => file.endsWith(".csv"))
        .map(file => ({
            name: file,
            path: file 
        }));

    return NextResponse.json({ files });
  } catch (error: any) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
}
