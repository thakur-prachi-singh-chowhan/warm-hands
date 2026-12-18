import express from "express";
import cors from "cors";
import dotenv from "dotenv";
import { GoogleGenAI } from "@google/genai";

dotenv.config();

const app = express();
const PORT = 5000;

app.use(cors());

// Allows image uploads encoded as Base64 in JSON.
app.use(express.json({ limit: "15mb" }));

const apiKey = process.env.GEMINI_API_KEY;

if (!apiKey) {
    console.error("GEMINI_API_KEY is missing. Check your .env file.");
    process.exit(1);
}

const ai = new GoogleGenAI({ apiKey });

const MODEL = "gemini-3.5-flash-lite";

app.get("/", (req, res) => {
    res.send("Warm Hands AI server is running.");
});

// Convert Gemini's response into JSON.
function parseAIResponse(responseText) {
    if (!responseText) {
        throw new Error("Gemini returned an empty response.");
    }

    const cleaned = responseText
        .replace(/```json/gi, "")
        .replace(/```/g, "")
        .trim();

    return JSON.parse(cleaned);
}

// Validate uploaded image data.
function getImagePart(image) {
    if (!image || typeof image !== "string") {
        return null;
    }

    const match = image.match(
        /^data:(image\/(?:jpeg|jpg|png|webp));base64,(.+)$/i
    );

    if (!match) {
        throw new Error("Please upload a valid JPG, PNG, or WebP image.");
    }

    return {
        inlineData: {
            mimeType: match[1].toLowerCase().replace("image/jpg", "image/jpeg"),
            data: match[2]
        }
    };
}

// STAGE 1: Analyse report using BOTH image and description.
app.post("/api/analyze", async (req, res) => {
    console.log("NEW MULTIMODAL ANALYSIS REQUEST");

    try {
        const { description, language, image } = req.body;

        if (!description || !description.trim()) {
            return res.status(400).json({
                error: "Please provide a report description."
            });
        }

        const imagePart = getImagePart(image);

        const prompt = `
You are Warm Hands' emergency assessment assistant.

Assess the situation using BOTH the written description and uploaded
photograph when a photograph is provided.

Input language: ${language || "Not specified"}.

Understand the full meaning, context, and negation. Do not rely on
keyword matching.

Consider:
- Whether someone appears unconscious, injured, ill, or unable to move.
- Whether a child, elderly person, or vulnerable person may need help.
- Possible exposure to dangerous cold or other immediate risks.
- Whether the report describes a current emergency, past event,
  hypothetical situation, or safe situation.
- Whether the image and description agree or contradict each other.

IMPORTANT SAFETY RULES:
- Never assume someone is homeless, unconscious, injured, or in danger
  based only on appearance.
- A photograph cannot reliably establish someone's medical condition.
- Do not invent details that cannot be seen or understood.
- If the image is unclear or the evidence is insufficient, say so.
- If the image and description conflict, set needsHumanReview to true.
- Do not delay emergency assistance while waiting for AI.

Choose exactly one urgency:
Critical: Immediate threat to life or serious danger.
High: Serious concern requiring prompt assistance.
Medium: Possible need for assistance, but immediate danger is unclear.
Low: No clear urgent need is described.

Return ONLY valid JSON:
{
  "urgency": "Low",
  "reason": "Short explanation.",
  "riskFactors": [],
  "needsHumanReview": false,
  "imageAssessment": "What can and cannot be established from the image."
}

Report description:
${description}
`;

        const contents = imagePart
            ? [{ text: prompt }, imagePart]
            : prompt;

        const result = await ai.models.generateContent({
            model: MODEL,
            contents,
            config: {
                maxOutputTokens: 250,
                temperature: 0
            }
        });

        const analysis = parseAIResponse(result.text);

        const validUrgencies = ["Low", "Medium", "High", "Critical"];

        if (!validUrgencies.includes(analysis.urgency)) {
            throw new Error("Invalid urgency returned by AI.");
        }

        res.json({
            urgency: analysis.urgency,
            reason: analysis.reason || "No explanation provided.",
            riskFactors: Array.isArray(analysis.riskFactors)
                ? analysis.riskFactors
                : [],
            needsHumanReview: analysis.needsHumanReview === true,
            imageAssessment: analysis.imageAssessment || "No image assessment available."
        });

    } catch (error) {
        console.error("Analysis failed:", error.message);

        res.status(500).json({
            error: "AI analysis failed. Please try again."
        });
    }
});

// STAGE 2: Review evidence submitted after assistance.
app.post("/api/verify-assistance", async (req, res) => {
    console.log("NEW ASSISTANCE VERIFICATION REQUEST");

    try {
        const {
            originalDescription,
            assistanceDescription,
            beforeImage,
            afterImage
        } = req.body;

        if (!assistanceDescription || !assistanceDescription.trim()) {
            return res.status(400).json({
                error: "Please describe what assistance was provided."
            });
        }

        const beforeImagePart = getImagePart(beforeImage);
        const afterImagePart = getImagePart(afterImage);

        if (!beforeImagePart && !afterImagePart) {
            return res.status(400).json({
                error: "Please provide at least one evidence image."
            });
        }

        const prompt = `
You are the evidence review assistant for Warm Hands.

A volunteer claims to have helped someone who needed assistance.

Review the information and photographs provided.

Original report:
${originalDescription || "Not provided"}

Volunteer assistance description:
${assistanceDescription}

Your task is to assess whether the submitted evidence supports the
volunteer's claim.

Possible outcomes:
- Supports claim: The evidence is consistent with the description.
- Unclear: The evidence does not establish whether assistance happened.
- Contradicts claim: The evidence appears inconsistent with the claim.

STRICT RULES:
- A photograph alone cannot prove that help was genuinely delivered
  or received.
- Do not identify a person or infer their identity.
- Do not assume a person received food, medical care, shelter, or
  other assistance merely because an image suggests it.
- Never accuse a volunteer of dishonesty based on unclear evidence.
- Do not automatically certify a rescue.
- Human review is ALWAYS required for final verification.

Return ONLY valid JSON:
{
  "evidenceAssessment": "Supports claim",
  "reason": "Short explanation of what the evidence does or does not show.",
  "needsHumanReview": true,
  "suggestedNextStep": "A suitable next step for a human reviewer."
}

The evidenceAssessment must be exactly one of:
Supports claim, Unclear, Contradicts claim.
`;

        const contents = [
            { text: prompt },
            ...(beforeImagePart ? [beforeImagePart] : []),
            ...(afterImagePart ? [afterImagePart] : [])
        ];

        const result = await ai.models.generateContent({
            model: MODEL,
            contents,
            config: {
                maxOutputTokens: 200,
                temperature: 0
            }
        });

        const verification = parseAIResponse(result.text);

        const validOutcomes = [
            "Supports claim",
            "Unclear",
            "Contradicts claim"
        ];

        if (!validOutcomes.includes(verification.evidenceAssessment)) {
            throw new Error("Invalid evidence assessment returned by AI.");
        }

        res.json({
            evidenceAssessment: verification.evidenceAssessment,
            reason: verification.reason || "No explanation provided.",
            needsHumanReview: true,
            suggestedNextStep:
                verification.suggestedNextStep || "Ask a human reviewer to examine the evidence."
        });

    } catch (error) {
        console.error("Verification failed:", error.message);

        res.status(500).json({
            error: "Assistance verification failed. Please try again."
        });
    }
});
// AWS LAMBDA: Register Warm Hands report
app.post("/api/aws-report", async (req, res) => {
    try {
        const response = await fetch(
            process.env.WARM_HANDS_LAMBDA_URL ||
            "http://127.0.0.1:3001/reports",
            {
                method: "POST",
                headers: {
                    "Content-Type": "application/json"
                },
                body: JSON.stringify(req.body)
            }
        );

        const result = await response.json();

        res.status(response.status).json(result);

    } catch (error) {
        console.error("AWS Lambda connection failed:", error.message);

        res.status(500).json({
            success: false,
            message: "Unable to connect to AWS Lambda."
        });
    }
});
app.listen(PORT, () => {
    console.log(`Warm Hands AI server running on port ${PORT}`);
});