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

export const maxDuration = 300; // Allow 5 minutes for initial load if needed

// Global Cache definition to persist across invocations in dev mode
const globalForCache = global as unknown as { 
    embeddingCache: { id: string; embedding: number[] | Float32Array; metadata?: any }[] | null,
    isCacheLoading: boolean,
    loadedCount: number
};

// Singleton pattern for cache
if (globalForCache.embeddingCache === undefined) {
    globalForCache.embeddingCache = null;
    globalForCache.isCacheLoading = false;
    globalForCache.loadedCount = 0;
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
    
    const tempCache: { id: string; embedding: number[] | Float32Array; metadata?: any }[] = [];

    // Don't await strictly here if we want to allow background loading while returning status?
    // But for the search API (POST), we MUST avail.
    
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
    }

    return NextResponse.json({
        status: globalForCache.embeddingCache ? 'ready' : (globalForCache.isCacheLoading ? 'loading' : 'idle'),
        count: globalForCache.loadedCount,
        totalEstimated: 52000 // Approximate for progress bar
    });
}


export async function POST(req: Request) {
  try {
    const { text, systemPrompt } = await req.json();

    if (!endpoint || !apiKey) {
        return NextResponse.json({ error: "Azure config missing" }, { status: 500 });
    }

    const client = new AzureOpenAI({
        endpoint, apiKey, apiVersion, deployment: embeddingDeployment 
    });

    const startTime = Date.now();

    // 1. Keyword Extraction
    const chatClient = new AzureOpenAI({
        endpoint, apiKey, apiVersion: "2024-05-01-preview", deployment: process.env.AZURE_OPENAI_DEPLOYMENT_NAME
    });

    const extractionSystemPrompt = systemPrompt || "入力された会話文脈から、雰囲気に合ったBGMや効果音を検索するための検索キーワードを1つだけ生成してください。具体的すぎる名詞よりは、'楽しい', '悲しい', 'テクノロジー', '自然' などの雰囲気やジャンルを表す言葉が望ましいです。出力はキーワードのみの文字列にしてください。";

    const completion = await chatClient.chat.completions.create({
      messages: [
        { role: "system", content: extractionSystemPrompt },
        { role: "user", content: text },
      ],
      model: "", 
      model: "", 
      max_completion_tokens: 500,
    });

    const content = completion.choices[0].message.content?.trim() || "";
    let keyword = content;

    try {
        const jsonMatch = content.match(/\{[\s\S]*\}/);
        const jsonStr = jsonMatch ? jsonMatch[0] : content;
        
        const parsed = JSON.parse(jsonStr);
        if (parsed.recommendations && Array.isArray(parsed.recommendations) && parsed.recommendations.length > 0) {
            keyword = parsed.recommendations[0];
            console.log(`Parsed keyword from JSON: ${keyword}`);
        }
    } catch (e) {
        console.log("Response was not valid JSON, using raw content as keyword.");
    }

    if (!keyword) {
        console.warn("Keyword extraction returned empty. Using original text.");
        keyword = text;
    }

    const llmLatency = Date.now() - startTime;
    console.log("Extracted Keyword for Embedding:", keyword);

    // 2. Generate Embedding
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

    // 3. Search using Cache
    console.log("Ensuring cache is loaded...");
    await ensureCacheLoaded();
    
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
    
    if (topMatch.score === -1) {
         return NextResponse.json({ error: "No matches found in cache" }, { status: 404 });
    }

    return NextResponse.json({
        recommendations: [{
            file_title: topMatch.id, 
            name: `(FSD50K) ID:${topMatch.id} Score:${topMatch.score.toFixed(4)}`
        }],
        
        fullPrompt: `[System Prompt]\n${extractionSystemPrompt}\n\n[Input]\n${text}\n\n[Extracted Keyword]\n${keyword}\n\n[Embedding Search]\nModel: ${embeddingDeployment}\nTop Score: ${topMatch.score.toFixed(4)}\nItems Scanned: ${cache.length}\nSearch Type: In-Memory`,
        rawLlmResponse: content,
        extractedKeyword: keyword, 
        llmLatency: llmLatency,
        modelName: process.env.AZURE_OPENAI_DEPLOYMENT_NAME // Return the model/deployment name
    });

  } catch (error: any) {
    console.error("Error in recommend-audio-embedding:", error);
    return NextResponse.json(
      { error: "Internal Server Error", details: error.message },
      { status: 500 }
    );
  }
}
