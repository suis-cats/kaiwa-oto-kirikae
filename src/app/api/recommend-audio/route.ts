import { NextResponse } from 'next/server';
import { AzureOpenAI } from 'openai';
import fs from 'fs';
import path from 'path';

export async function POST(req: Request) {
  try {
    const body = await req.json();
    const { text } = body;

    if (!text || typeof text !== "string") {
      return NextResponse.json({ message: "Invalid text provided" }, { status: 400 });
    }

    // 1. Read CSV Data
    const csvPath = path.join(process.cwd(), 'data', 'audio_data_list.csv');
    if (!fs.existsSync(csvPath)) {
        return NextResponse.json({ message: "Audio data list not found" }, { status: 500 });
    }
    const csvContent = fs.readFileSync(csvPath, 'utf-8');
    
    // Parse CSV to simple list of names for token efficiency
    const lines = csvContent.split('\n').filter(line => line.trim() !== '');
    // Assuming header is row 0: name,category,file_title
    const dataRows = lines.slice(1).map(line => {
        const [name, category, file_title] = line.split(',');
        return { name: name.trim(), category: category?.trim(), file_title: file_title?.trim() };
    });
    
    // Extract just the names for the prompt to save tokens
    const audioNamesList = dataRows.map(d => d.name).join(', ');

    // 2. Setup OpenAI
    const endpoint = process.env.AZURE_OPENAI_ENDPOINT;
    const apiKey = process.env.AZURE_OPENAI_API_KEY;
    const deploymentName = process.env.AZURE_OPENAI_DEPLOYMENT_NAME || "gpt-5-mini";
    const apiVersion = "2024-10-21"; 

    if (!endpoint || !apiKey) {
       return NextResponse.json({ message: "Server configuration error" }, { status: 500 });
    }

    const client = new AzureOpenAI({
      endpoint,
      apiKey,
      apiVersion,
      deployment: deploymentName, 
    });

    // 3. Construct Prompt
    // 3. Construct Prompt
    // Use user provided system prompt or default, but we must inject the audio list.
    // The settings passed only contains the instruction part.
    // Let's assume the frontend passes the *Template* or just the instructions.
    
    // Actually, in the frontend default we included the {JSON format} in the Legacy prompt.
    // We need to carefully merge the list.
    
    // If incoming systemPrompt exists, we wrap it.
    let instructions = "";
    if (body.systemPrompt) {
        instructions = body.systemPrompt;
    } else {
        // Fallback default
        instructions = `
    【指示】
    あなたは状況に合った最適な環境音・効果音を選定するAIアシスタントです。
    提供された「会話などの文字起こしテキスト」と「音声ファイルのリスト（名称）」を元に、
    テキストの状況や感情、雰囲気に最も合致する音声をリストから5つ選び、関連度が高い順に並べてください。
    
    【出力形式】
    以下のJSON形式のみで出力してください。理由などは不要です。
    {
      "recommendations": ["音声名1", "音声名2", "音声名3", "音声名4", "音声名5"]
    }`;
    }

    const prompt = `
    ${instructions}

    【音声リスト】
    ${audioNamesList}

    【文字起こしテキスト】
    ${text}
    `;

    // 4. Call LLM
    const startTime = Date.now();
    const response = await client.chat.completions.create({
      messages: [
        { role: "user", content: prompt },
      ],
      model: deploymentName,
      response_format: { type: "json_object" }
    });
    const endTime = Date.now();
    const latency = endTime - startTime;

    const content = response.choices[0].message.content;
    if (!content) throw new Error("No content received from LLM");

    const parsed = JSON.parse(content);
    const recommendedNames = parsed.recommendations || [];

    // 5. Map back to full file details (file_title) for frontend
    const results = recommendedNames.map((recName: string) => {
        const match = dataRows.find(d => d.name === recName);
        return match ? match : null;
    }).filter((item: any) => item !== null);

    // Return the Top 1 item specifically singled out if needed, or just the list
    // Frontend will likely play the first one automatically.
    
    return NextResponse.json({ 
        recommendations: results,
        llmLatency: latency,
        // Detailed Logging
        fullPrompt: prompt,
        rawLlmResponse: content
    });

  } catch (e) {
    console.error("Audio recommendation failed", e);
    return NextResponse.json({ message: "Internal server error" }, { status: 500 });
  }
}
