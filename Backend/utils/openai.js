import "dotenv/config";

const getOpenAIResponse = async (message, options = {}) => {
    try {
        if (!process.env.OPENROUTER_API_KEY) {
            throw new Error("OPENROUTER_API_KEY is not configured. Add it to Backend/.env to enable real completions.");
        }

        const response = await fetch("https://openrouter.ai/api/v1/chat/completions", {
            method: "POST",
            headers: {
                "Content-Type": "application/json",
                Authorization: `Bearer ${process.env.OPENROUTER_API_KEY}`,
                "HTTP-Referer": "http://localhost:8080",
                "X-Title": "SparkGPT App"
            },
            body: JSON.stringify({
                model: process.env.OPENROUTER_MODEL || "openai/gpt-4o-mini",
                messages: [
                    {
                        role: "user",
                        content: message
                    }
                ]
            }),
            signal: options.signal,
        });

        if (!response.ok) {
            const errBody = await response.text();
            throw new Error(`OpenRouter API responded with status ${response.status}: ${errBody}`);
        }

        const data = await response.json();
        
        if (data && data.choices && data.choices[0] && data.choices[0].message) {
            return data.choices[0].message.content;
        } else {
            throw new Error("Invalid response format from AI completions API");
        }

    } catch (error) {
        console.error("OpenRouter API error details:", error);
        throw error;
    }
}

export default getOpenAIResponse;
