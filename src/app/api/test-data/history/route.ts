import { NextResponse } from "next/server";
import fs from "fs";
import path from "path";

export async function GET() {
  try {
    const logPath = path.join(process.cwd(), "data", "results", "history.csv");
    
    if (!fs.existsSync(logPath)) {
        return NextResponse.json({ error: "History log not found" }, { status: 404 });
    }

    const fileBuffer = fs.readFileSync(logPath);
    
    return new NextResponse(fileBuffer, {
        headers: {
            "Content-Type": "text/csv; charset=utf-8",
            "Content-Disposition": `attachment; filename="server_history_log.csv"`,
        }
    });

  } catch (error: any) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
}
