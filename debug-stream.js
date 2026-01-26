const fs = require('fs');
const path = require('path');
const StreamArray = require('stream-json/streamers/StreamArray');
// Mock cosine similarity
function cosineSimilarity(vecA, vecB) {
    return 0.5; // Dummy
}

const CACHE_FILE_PATH = path.join(process.cwd(), "data", "embeddings-cache_title_only_prod_20260126_183204.json");

console.log("Starting stream debug...");
const startTime = Date.now();

try {
    const fileStream = fs.createReadStream(CACHE_FILE_PATH);
    const jsonStream = StreamArray.withParser();

    let count = 0;

    fileStream.pipe(jsonStream);

    jsonStream.on('data', ({ key, value }) => {
        count++;
        if (count % 1000 === 0) {
            if (count % 10000 === 0) process.stdout.write('.');
        }
    });

    jsonStream.on('end', () => {
        console.log("\nDone!");
        console.log("Total items:", count);
        console.log("Time:", (Date.now() - startTime) / 1000, "s");
    });

    jsonStream.on('error', (err) => {
        console.error("\nStream error:", err);
    });

} catch (e) {
    console.error("Setup error:", e);
}
