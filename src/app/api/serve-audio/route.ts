import { NextResponse } from 'next/server';
import fs from 'fs';
import path from 'path';
import { Readable } from 'stream';

// Recursive function to find file
function findFile(dir: string, filename: string): string | null {
  const files = fs.readdirSync(dir);
  for (const file of files) {
    const fullPath = path.join(dir, file);
    const stat = fs.statSync(fullPath);
    if (stat.isDirectory()) {
      const found = findFile(fullPath, filename);
      if (found) return found;
    } else if (file === filename) {
      return fullPath;
    }
  }
  return null;
}

export async function GET(req: Request) {
  const { searchParams } = new URL(req.url);
  const fileName = searchParams.get('file');

  if (!fileName) {
    return NextResponse.json({ message: "File parameter required" }, { status: 400 });
  }

  // Determine root directory to search.
  // We have multiple potential sources:
  // 1. FSD50K External Path
  // 2. Legacy IADS-E path (in public/audio or project root audio)
  
  // Try FSD50K path first if set in ENV
  const fsd50kPath = process.env.FSD50K_AUDIO_PATH;
  let filePath: string | null = null;

  try {
      if (fsd50kPath && fs.existsSync(fsd50kPath)) {
          // Optimization: If fileName path is absolute/direct, use it? Key is usually just title/id.
          // FSD50K files are often nested. findFile helper is useful.
          // Note: FSD50K usually has .wav extension. If missing, we might need to add it or search.
          let searchName = fileName;
          if (!searchName.endsWith('.wav') && !searchName.endsWith('.mp3')) {
               searchName += '.wav'; // Assume wav for FSD50K
          }
          
          
          filePath = findFile(fsd50kPath, searchName);
          
          if (filePath) {
              console.log(`Found audio: ${filePath}`);
          } else {
              console.log(`Audio not found in: ${fsd50kPath}`);
          }
      }
      
      // Fallback: Check local audio folder (legacy)
      if (!filePath) {
           const legacyPath = path.join(process.cwd(), 'audio', 'IADS-E');
           if (fs.existsSync(legacyPath)) {
               filePath = findFile(legacyPath, fileName);
           }
      }

      if (!filePath || !fs.existsSync(filePath)) {
          return NextResponse.json({ message: "Audio file not found" }, { status: 404 });
      }

      // Serve the file
      const stats = fs.statSync(filePath);
      const fileStream = fs.createReadStream(filePath);
      
      // Convert to web ReadableStream
      const stream = new ReadableStream({
          start(controller) {
              fileStream.on('data', (chunk) => controller.enqueue(chunk));
              fileStream.on('end', () => controller.close());
              fileStream.on('error', (err) => controller.error(err));
          }
      });

      return new NextResponse(stream as any, {
          headers: {
              'Content-Type': 'audio/wav', // Adjust if mp3
              'Content-Length': stats.size.toString(),
          }
      });

  } catch (e) {
    console.error("Error serving audio:", e);
    return NextResponse.json({ message: "Error serving audio file" }, { status: 500 });
  }
}
