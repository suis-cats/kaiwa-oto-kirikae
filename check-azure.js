const { AzureOpenAI } = require("openai");
require("dotenv").config({ path: ".env.local" });

async function main() {
  const endpoint = process.env.AZURE_OPENAI_ENDPOINT;
  const apiKey = process.env.AZURE_OPENAI_API_KEY;
  const deploymentName = process.env.AZURE_OPENAI_DEPLOYMENT_NAME;
  const apiVersion = "2024-10-21"; // Try a known recent version

  console.log("--- Azure OpenAI Connection Test ---");
  console.log(`Endpoint: ${endpoint}`);
  console.log(`Deployment: ${deploymentName}`);
  console.log(`API Key: ${apiKey ? "Set (starts with " + apiKey.substring(0, 5) + "...)" : "Not Set"}`);

  if (!endpoint || !apiKey || !deploymentName) {
    console.error("❌ Missing configuration in .env.local");
    return;
  }

  const client = new AzureOpenAI({
    endpoint,
    apiKey,
    apiVersion,
    deployment: deploymentName,
  });

  try {
    console.log("\nAttempting to send a test message...");
    const response = await client.chat.completions.create({
      messages: [{ role: "user", content: "Hello, are you there?" }],
      model: deploymentName,
      max_completion_tokens: 10,
    });

    console.log("✅ Success!");
    console.log("Response:", response.choices[0].message.content);
  } catch (error) {
    console.error("\n❌ Connection Failed:");
    console.error(`Status: ${error.status}`);
    console.error(`Code: ${error.code}`);
    console.error(`Message: ${error.message}`);
    
    if (error.status === 404) {
        console.log("\n[Tip] 404 usually means the 'Deployment Name' is incorrect.");
        console.log("Please check Azure Portal > Azure OpenAI Studio > Deployments.");
        console.log("Ensure you are using the 'Deployment Name', NOT the 'Model Name'.");
    }
  }
}

main();
