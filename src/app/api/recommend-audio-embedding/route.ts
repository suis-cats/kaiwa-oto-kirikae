import { NextResponse } from "next/server";
import { AzureOpenAI } from "openai";
import fs from "fs";
import path from "path";
import { cosineSimilarity } from "@/utils/embedding";

// Using require to avoid potential TS module resolution issues with stream-json
const StreamArray = require('stream-json/streamers/StreamArray');
const { Chain } = require('stream-chain');

// Initialize Azure OpenAI for Embeddings
const endpoint = process.env.AZURE_OPENAI_ENDPOINT;
const apiKey = process.env.AZURE_OPENAI_API_KEY;
const apiVersion = "2023-05-15";
const deployment = process.env.AZURE_OPENAI_DEPLOYMENT_NAME;
const embeddingDeployment = process.env.AZURE_OPENAI_EMBEDDING_DEPLOYMENT_NAME || "text-embedding-3-large";

const CACHE_FILE_PATH = path.join(process.cwd(), "data", "embeddings-cache_title_only_prod_20260126_183204.json");
const METADATA_FILE_PATH = path.join(process.cwd(), "data", "50kdata", "merged_clips_info_FSD50K.csv");

// Global Cache definition to persist across invocations in dev mode
const globalForCache = global as unknown as { 
    embeddingCache: { id: string; embedding: number[] | Float32Array; metadata?: any }[] | null,
    metadataMap: Map<string, string> | null,
    isCacheLoading: boolean,
    loadedCount: number
};

// Singleton pattern for cache
if (globalForCache.embeddingCache === undefined) {
    globalForCache.embeddingCache = null;
    globalForCache.metadataMap = null;
    globalForCache.isCacheLoading = false;
    globalForCache.loadedCount = 0;
}

// Function to load metadata
async function ensureMetadataLoaded(): Promise<void> {
    if (globalForCache.metadataMap && globalForCache.metadataMap.size > 0) return;

    console.log("Loading metadata from disk...");
    try {
        if (!fs.existsSync(METADATA_FILE_PATH)) {
            console.warn(`Metadata file not found at: ${METADATA_FILE_PATH}`);
            globalForCache.metadataMap = new Map();
            return;
        }

        const fileContent = fs.readFileSync(METADATA_FILE_PATH, 'utf-8');
        const map = new Map<string, string>();
        
        fileContent.split('\n').forEach(line => {
            // Simple CSV parser: id,title
            // Handles cases where title might have commas if quoted, but strictly specifically for this dataset
            // The sample showed: 425873,water baltic sea... 
            // We can just split by first comma.
            const firstComma = line.indexOf(',');
            if (firstComma === -1) return;
            
            const id = line.substring(0, firstComma).trim();
            let title = line.substring(firstComma + 1).trim();
            
            // Remove quotes if present
            if (title.startsWith('"') && title.endsWith('"')) {
                title = title.substring(1, title.length - 1);
            }
            
            if (id && title && id !== 'id') {
                map.set(id, title);
            }
        });

        globalForCache.metadataMap = map;
        console.log(`Loaded metadata for ${map.size} items.`);

    } catch (e) {
        console.error("Failed to load metadata:", e);
        globalForCache.metadataMap = new Map();
    }
}

// Function to load cache
async function ensureCacheLoaded(): Promise<void> {
    if (globalForCache.embeddingCache) return; // Already loaded
    if (globalForCache.isCacheLoading) {
        // Wait loop handled by caller or just let them poll status
        while (globalForCache.isCacheLoading) {
            await new Promise(r => setTimeout(r, 1000));
            if (globalForCache.embeddingCache) return;
        }
        return;
    }

    console.log("Starting initial cache load from disk...");
    globalForCache.isCacheLoading = true;
    globalForCache.loadedCount = 0;
    
    // Kick off metadata load in parallel or sequence
    ensureMetadataLoaded().catch(e => console.error(e)); // Fire and forget or await? Safer to await in main flow if critical.
    
    const tempCache: { id: string; embedding: number[] | Float32Array; metadata?: any }[] = [];
    
    try {
        if (!fs.existsSync(CACHE_FILE_PATH)) {
            throw new Error(`Embedding cache file not found at: ${CACHE_FILE_PATH}`);
        }

        const fileStream = fs.createReadStream(CACHE_FILE_PATH);
        const jsonStream = StreamArray.withParser();
        
        await new Promise((resolve, reject) => {
            fileStream.pipe(jsonStream);

            jsonStream.on('data', ({ key, value }: { key: number, value: any }) => {
                if (value.embedding) {
                    tempCache.push({
                        id: value.id,
                        embedding: value.embedding, 
                        metadata: value.metadata
                    });
                    globalForCache.loadedCount++;
                    if (globalForCache.loadedCount % 10000 === 0) console.log(`Loaded ${globalForCache.loadedCount} vectors into memory...`);
                }
            });

            jsonStream.on('end', () => {
                console.log(`Cache loading completed. Total vectors: ${globalForCache.loadedCount}`);
                resolve(true);
            });

            jsonStream.on('error', (err: any) => {
                reject(err);
            });
        });
        
        // Assign to global
        globalForCache.embeddingCache = tempCache;

    } catch (e) {
        console.error("Failed to lead cache:", e);
        globalForCache.embeddingCache = null; 
        globalForCache.loadedCount = 0;
        throw e;
    } finally {
        globalForCache.isCacheLoading = false;
    }
}

export async function GET(req: Request) {
    const { searchParams } = new URL(req.url);
    if (searchParams.get('trigger') === 'true') {
        if (!globalForCache.embeddingCache && !globalForCache.isCacheLoading) {
            ensureCacheLoaded().catch(e => console.error("Background load failed:", e));
        }
    } else if (searchParams.get('unload') === 'true') {
        globalForCache.embeddingCache = null;
        globalForCache.metadataMap = null;
        globalForCache.loadedCount = 0;
        console.log("Cache unloaded by request.");
    }

    return NextResponse.json({
        status: globalForCache.embeddingCache ? 'ready' : (globalForCache.isCacheLoading ? 'loading' : 'idle'),
        count: globalForCache.loadedCount,
        totalEstimated: 52000 // Approximate for progress bar
    });
}


export async function POST(req: Request) {
  try {
    const { text, systemPrompt, theme } = await req.json();

    if (!endpoint || !apiKey) {
        return NextResponse.json({ error: "Azure config missing" }, { status: 500 });
    }

    const client = new AzureOpenAI({
        endpoint, apiKey, apiVersion, deployment: embeddingDeployment 
    });

    console.log(`[Debug] AZURE_OPENAI_DEPLOYMENT_NAME is ${process.env.AZURE_OPENAI_DEPLOYMENT_NAME ? "SET" : "MISSING"} (${process.env.AZURE_OPENAI_DEPLOYMENT_NAME})`);

    const startTime = Date.now();

    // 1. Keyword Extraction
    let keyword = "";
    let candidates: string[] = [];
    let themeDebugInfo = {};

    const chatClient = new AzureOpenAI({
        endpoint, apiKey, apiVersion: "2024-05-01-preview", deployment: process.env.AZURE_OPENAI_DEPLOYMENT_NAME
    });

    // Check if systemPrompt is provided. If not, skip LLM and use text as keyword.
    // Declare content here to be available in return scope
    let content = "";
    
    if (systemPrompt && systemPrompt.trim() !== "") {
        let completion;
        let finishReason = "";

        try {
            console.log(`Calling Azure OpenAI with deployment: ${process.env.AZURE_OPENAI_DEPLOYMENT_NAME}`);
            completion = await chatClient.chat.completions.create({
                messages: [
                    { role: "system", content: systemPrompt },
                    { role: "user", content: `Context:\n${text}` },
                ],
                model: process.env.AZURE_OPENAI_DEPLOYMENT_NAME || "", 
                max_completion_tokens: 2500,
                response_format: { type: "json_object" }
            });

            const choice = completion.choices[0];
            content = choice.message.content?.trim() || "";
            finishReason = choice.finish_reason;

            if (finishReason === 'content_filter') {
                 return NextResponse.json({ 
                    error: "Content Filter Triggered (Finish Reason)", 
                    message: "Azure OpenAI blocked the generation.",
                    rawResponse: content 
                }, { status: 400 });
            }

        } catch (llmError: any) {
             console.error("LLM Call Failed:", llmError);
             return NextResponse.json({ 
                error: "LLM Generation Failed (Check Deployment Name?)", 
                details: llmError.message,
                model: process.env.AZURE_OPENAI_DEPLOYMENT_NAME 
            }, { status: 500 });
        }

        try {
            const parsed = JSON.parse(content);
            // candidates assigned to outer variable


            if (parsed.keywords && Array.isArray(parsed.keywords)) {
                candidates = parsed.keywords;
            } else if (parsed.recommendations && Array.isArray(parsed.recommendations)) {
                 candidates = parsed.recommendations;
            } else if (parsed.keyword) {
                candidates = [parsed.keyword];
            }

            if (theme) {
                // --- THEME FILTERING LOGIC ---
                console.log(`Theme Mode Active. Theme: "${theme}". Candidates: ${candidates.length}`);
                
                // Embed Theme + All Candidates
                const textsToEmbed = [theme, ...candidates];
                // Note: Azure OpenAI Embeddings has a limit on inputs array size (usually 16 or 2048 depending on model). 
                // 10 keywords + 1 theme is fine. But we should be safe.
                
                const embedRes = await client.embeddings.create({
                    input: textsToEmbed,
                    model: embeddingDeployment
                });

                const allEmbeddings = embedRes.data.map(d => d.embedding);
                const themeVector = allEmbeddings[0]; // First one is theme
                const candidateVectors = allEmbeddings.slice(1);

                // Calculate similarities
                const scoredCandidates = candidates.map((cand, idx) => {
                    const sim = cosineSimilarity(themeVector, candidateVectors[idx]);
                    return { keyword: cand, score: sim };
                });

                // Filter (0.3 <= sim < 0.4)
                const filtered = scoredCandidates.filter(c => c.score >= 0.3 && c.score < 0.4);
                
                themeDebugInfo = {
                    theme,
                    allKeywords: candidates,
                    scoredCandidates,
                    filteredCandidates: filtered
                };
                
                console.log("Theme Filtering Results:", JSON.stringify(filtered));

                if (filtered.length > 0) {
                    // Select Highest Score
                    filtered.sort((a, b) => b.score - a.score); // Descending sort
                    const selected = filtered[0];
                    keyword = selected.keyword;
                    console.log(`Selected highest scoring keyword: ${keyword} (Score: ${selected.score.toFixed(4)})`);
                } else {
                    // Fallback strategies? 
                    console.log("No keywords matched theme filter (0.3-0.4). Falling back to first candidate.");
                    if (candidates.length > 0) keyword = candidates[0];
                }

            } else {
                // Legacy Mode: Just take the first one
                if (candidates.length > 0) {
                   keyword = candidates[0]; 
                }
            }

        } catch (e) {
            console.log("JSON Parse failed or processing error", e);
             if (content.length < 50) {
                 keyword = content.replace(/[{"}\[\]]/g, "").trim();
            }
        }
        
    } else {
        // Direct mode: No system prompt, use input text directly
        console.log("No systemPrompt provided. Using input text as keyword directly.");
        keyword = text;
    }

    if (!keyword) {
        // Fallback or error if still empty (e.g. LLM failed to produce keyword)
         return NextResponse.json({ 
            error: "Keyword extraction failed or result empty", 
            debug: "No keyword derived from input."
        }, { status: 500 });
    }

    const llmLatency = Date.now() - startTime;
    console.log("Extracted Keyword for Embedding:", keyword);

    // 2. Generate Embedding (If not already generated during theme step)
    // Actually we technically already have the embedding for the selected keyword in the `candidateVectors` list if theme mode was used.
    // But to keep code simple and robust (and since reusing vectors from above loop requires careful index tracking), 
    // re-embedding a single keyword is cheap enough and safer for now. 
    // Optimization: If theme mode, find the vector in `candidateVectors`. 
    // Let's re-embed for simplicity to ensure `vector` variable is cleanly set.
    
    const embedStartTime = Date.now();
    console.log(`Generating embedding for keyword: '${keyword}'`);
    let vector: number[];
    try {
        const embedRes = await client.embeddings.create({
            input: [keyword],
            model: embeddingDeployment
        });
        vector = embedRes.data[0].embedding;
        console.log("Embedding generated successfully.");
    } catch (embedError: any) {
        console.error("Embedding generation failed:", embedError);
        return NextResponse.json({ error: "Embedding API Failed", details: embedError.message }, { status: 500 });
    }
    const embeddingLatency = Date.now() - embedStartTime;

    // 3. Search using Cache
    const searchStartTime = Date.now();
    console.log("Ensuring cache is loaded...");
    await ensureCacheLoaded();
    await ensureMetadataLoaded();
    
    if (!globalForCache.embeddingCache) {
        return NextResponse.json({ error: "Cache failed to load" }, { status: 500 });
    }

    console.log(`Searching against ${globalForCache.embeddingCache.length} vectors in memory...`);
    
    // In-memory search (Vector scan)
    let topMatch = { id: "", score: -1, metadata: null };
    
    // Simple loop is often fastest in V8 for this
    const cache = globalForCache.embeddingCache;
    for (let i = 0; i < cache.length; i++) {
        const item = cache[i];
        const score = cosineSimilarity(vector, item.embedding);
        if (score > topMatch.score) {
            topMatch = { id: item.id, score, metadata: item.metadata };
        }
    }
    const searchLatency = Date.now() - searchStartTime;
    
    if (topMatch.score === -1) {
         return NextResponse.json({ error: "No matches found in cache" }, { status: 404 });
    }

    const titleFound = globalForCache.metadataMap?.get(topMatch.id) || "";

    return NextResponse.json({
        recommendations: [{
            file_title: topMatch.id, // Keeping ID here as 'file_title' for compat, or should I switch? UI expects ID probably. 
            id: topMatch.id,
            title: titleFound, // New Field
            name: `(FSD50K) ID:${topMatch.id} Score:${topMatch.score.toFixed(4)}`, 
            score: topMatch.score
        }],
        
        fullPrompt: systemPrompt ? `[System Prompt]\n${systemPrompt}\n\n[User Input]\nContext:\n${text}` : `[Direct Keyword Search]\nInput: ${text}`,
        rawLlmResponse: systemPrompt ? (typeof content !== 'undefined' ? content : "") : "(Skipped LLM)",
        extractedKeyword: keyword, 
        modelName: process.env.AZURE_OPENAI_DEPLOYMENT_NAME,
        
        debugInfo: {
            embeddingModel: embeddingDeployment,
            topScore: topMatch.score.toFixed(4),
            itemsScanned: cache.length,
            searchType: "In-Memory"
        },
        
        // Timings
        timings: {
            llm: llmLatency,
            embedding: embeddingLatency,
            search: searchLatency,
            total: Date.now() - startTime
        },
        themeDebug: theme ? themeDebugInfo : undefined,
        allCandidates: candidates || []
    });

  } catch (error: any) {
    console.error("Error in recommend-audio-embedding:", error);
    if (error.response) {
       console.error("OpenAI Response Data:", JSON.stringify(error.response.data, null, 2));
    } else {
       console.error("Full Error Object:", JSON.stringify(error, null, 2));
    }
    
    // Check for Azure Content Filter Error
    if (error.status === 400 && (error.code === 'content_filter' || error?.error?.code === 'content_filter')) {
        return NextResponse.json({
            error: "Content Filter Triggered",
            message: "The input text triggered Azure OpenAI's content safety filter.",
            details: error.error?.message || error.message || "No specific message"
        }, { status: 400 });
    }

    return NextResponse.json(
      { error: "Audio Recommendation Error", details: error.message },
      { status: 500 }
    );
  }
}
