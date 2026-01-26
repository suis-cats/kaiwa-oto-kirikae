const fs = require('fs');
const path = require('path');

const METADATA_FILE_PATH = path.join(process.cwd(), "data", "50kdata", "merged_clips_info_FSD50K.csv");

try {
    const fileContent = fs.readFileSync(METADATA_FILE_PATH, 'utf-8');
    const map = new Map();
    
    fileContent.split('\n').forEach(line => {
        const firstComma = line.indexOf(',');
        if (firstComma === -1) return;
        
        const id = line.substring(0, firstComma).trim();
        let title = line.substring(firstComma + 1).trim();
        
        if (title.startsWith('"') && title.endsWith('"')) {
            title = title.substring(1, title.length - 1);
        }
        
        if (id && title && id !== 'id') {
            map.set(id, title);
        }
    });

    console.log("Total items:", map.size);
    console.log("ID 350605:", map.get("350605"));

} catch (e) {
    console.error(e);
}
