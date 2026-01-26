const { AzureOpenAI } = require("openai");
require("dotenv").config({ path: ".env.local" });

const endpoint = process.env.AZURE_OPENAI_ENDPOINT;
const apiKey = process.env.AZURE_OPENAI_API_KEY;
const deploymentName = process.env.AZURE_OPENAI_DEPLOYMENT_NAME;

// List of API versions to try
const apiVersionsToTry = [
  "2024-10-21", // worked in check-azure.js (gave 400, not 404)
  "2025-08-07", // used in route.ts (gave 404)
  "2024-06-01",
  "2024-02-15-preview"
];

async function testConnection(version) {
  console.log(`\n--- Testing API Version: ${version} ---`);
  
  if (!endpoint || !apiKey || !deploymentName) {
    console.error("❌ Missing .env.local configuration");
    return;
  }

  const client = new AzureOpenAI({
    endpoint,
    apiKey,
    apiVersion: version,
    deployment: deploymentName,
  });

  try {
    const response = await client.chat.completions.create({
      messages: [
        { role: "user", content: "Hello! This is a test." }
      ],
      model: deploymentName,
      // Leaving out max_tokens/max_completion_tokens to simulate 'auto' or default behavior first
    });

    console.log("✅ Success!");
    console.log("Response:", response.choices[0].message.content);
    return true;
  } catch (error) {
    console.log(`❌ Failed with status: ${error.status}`);
    console.log(`Code: ${error.code}`);
    console.log(`Message: ${error.message}`);
    return false;
  }
}

async function main() {
  console.log("Endpoint:", endpoint);
  console.log("Deployment:", deploymentName);
  
  for (const version of apiVersionsToTry) {
    const success = await testConnection(version);
    if (success) {
      console.log(`\n🎉 Found working configuration! Please update route.ts to use API Version: ${version}`);
      process.exit(0);
    }
  }
  
  console.log("\n❌ All versions failed. Please check your Deployment Name in Azure Portal.");
}

main();
