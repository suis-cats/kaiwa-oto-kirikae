
import { AzureOpenAI } from "openai";
import { NextResponse } from "next/server";

export async function POST(req: Request) {
  try {
    const { text, prompt } = await req.json();

    if (!text || text.trim().length === 0) {
      return NextResponse.json({ message: "No text provided" }, { status: 400 });
    }

    const endpoint = process.env.AZURE_OPENAI_ENDPOINT;
    const apiKey = process.env.AZURE_OPENAI_API_KEY;
    const deploymentName = process.env.AZURE_OPENAI_DEPLOYMENT_NAME || "gpt-5-mini";
    const apiVersion = "2024-10-21"; 

    if (!endpoint || !apiKey) {
       console.error("Missing Azure OpenAI configuration");
       return NextResponse.json({ message: "Server configuration error: Missing .env variables" }, { status: 500 });
    }

    // Use the optimized AzureOpenAI client
    const client = new AzureOpenAI({
      endpoint: endpoint,
      apiKey: apiKey,
      apiVersion: apiVersion,
      deployment: deploymentName, 
    });

    // Default prompt fallback
    let finalPrompt = "";
    if (prompt) {
        // Use custom prompt from client (replace placeholder if exists, otherwise append)
        if (prompt.includes("{{text}}")) {
            finalPrompt = prompt.replace("{{text}}", text);
        } else {
            // Fallback for simple prompts
            finalPrompt = `${prompt}\n\n【会話テキスト】\n${text}`;
        }
    } else {
        // Hardcoded Default (Fallback only)
        finalPrompt = `
        【指示】
        あなたは会話の内容を分析するAIアシスタントです。
        ユーザーから提供された会話テキストを読み、重要なキーワードを重要度順に上位5つ抽出してください。
        
        回答は必ず以下のJSON形式のみで行ってください。それ以外の文章は含めないでください。
        {
          "keywords": ["キーワード1", "キーワード2", "キーワード3", "キーワード4", "キーワード5"]
        }

        【会話テキスト】
        ${text}
        `;
    }

    console.log("--- Sending Request to Azure OpenAI ---");
    console.log("Deployment:", deploymentName);

    const response = await client.chat.completions.create({
      messages: [
        { role: "user", content: finalPrompt },
      ],
      model: deploymentName,
      // reasoning models might need more tokens or specific params
      // max_completion_tokens: 1000, // Optional
    });

    console.log("--- Received Response ---");
    const result = response.choices[0].message.content;
    console.log("Content:", result);

    if (!result) {
        console.warn("⚠️ Received empty content from AI");
    }

    return NextResponse.json({ result });
  } catch (error: any) {
    console.error("OpenAI API Error:", error);
    // Return the actual error message to the client for debugging
    return NextResponse.json({ 
        message: "Azure OpenAI API Error", 
        detail: error.message,
        code: error.code || "UNKNOWN"
    }, { status: 500 });
  }
}
