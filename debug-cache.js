const fs = require('fs');
const path = require('path');

const CACHE_FILE_PATH = path.join(process.cwd(), "data", "embeddings-cache_title_only_prod_20260126_183204.json");

console.log("Checking file at:", CACHE_FILE_PATH);

try {
    if (fs.existsSync(CACHE_FILE_PATH)) {
        const stats = fs.statSync(CACHE_FILE_PATH);
        console.log("File exists. Size:", stats.size / (1024 * 1024), "MB");
        
        console.log("Attempting to read file...");
        const fileData = fs.readFileSync(CACHE_FILE_PATH, "utf-8");
        console.log("File read into memory. Length:", fileData.length);
        
        console.log("Attempting to parse JSON...");
        const json = JSON.parse(fileData);
        console.log("JSON Parsed. Items:", json.length);
    } else {
        console.error("File does not exist!");
    }
} catch (e) {
    console.error("Error during load:", e.message);
    if (e.message.includes("ERR_STRING_TOO_LONG")) {
        console.error("String too long error. Node.js string size limit exceeded.");
    }
    if (e.message.includes("heap")) {
        console.error("Heap out of memory.");
    }
}
