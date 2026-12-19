# ❤️ Warm Hands
### AI-Powered Community Assistance Platform

Warm Hands is an AI-powered community assistance platform that connects people who identify individuals in need with volunteers who can help.

It uses AI to assess reported situations, supports multilingual reporting, and introduces evidence-based assistance verification with mandatory human review.

Our mission is simple: **Connect compassion with action.**

---

## 🌍 The Problem

People experiencing homelessness or exposure to extreme weather may need urgent assistance. However:

- People may not know how to report someone in need.
- Volunteers may struggle to identify which situations require attention first.
- Language barriers can prevent effective communication.
- Assistance claims need responsible verification.

## 💡 Our Solution

Warm Hands provides a platform where people can submit reports, volunteers can respond, and assistance claims can be reviewed.

### Key Features

- 📸 **Photo Reporting:** Upload photographs to support a report.
- 📍 **Location Reporting:** Include the location of a person needing assistance.
- 🌐 **Multilingual Support:** Supports English, Hindi, Telugu, Urdu, Tamil, Kannada, Malayalam, Bengali, and Marathi.
- 🎙️ **Voice Reporting:** Use voice input to create report descriptions.
- 🤖 **Gemini Smart Assist:** AI analyzes descriptions and images to suggest urgency levels.
- 🗺️ **Interactive Map:** View reports geographically.
- 🤝 **Volunteer Assistance:** Volunteers can accept reports and record assistance.
- 🔍 **AI Assistance Verification:** AI assesses whether submitted evidence supports an assistance claim.
- 👤 **Human Review:** A human reviewer must approve assistance before it is counted as helped.
- ☁️ **AWS Lambda Integration:** Reports are processed through an AWS Lambda function using AWS SAM.

---

## 🖥️ Screenshots

### 1. Homepage
![Homepage](screenshots/01-homepage.png)

### 2. Report Submission
![Report](screenshots/02-report.png)

### 3. Photo Upload
![Photo Upload](screenshots/03-photo-upload.png)

### 4. Location
![Location](screenshots/04-location.png)

### 5. Language Selection
![Language Selection](screenshots/05-language-selection.png)

### 6. Interactive Map
![Map](screenshots/06-map.png)

### 7. Voice Reporting
![Voice Reporting](screenshots/07-voice-reporting.png)

### 8. Gemini Smart Assist
![Gemini Smart Assist](screenshots/08-gemini-smart-assist.png)

### 9. AI Urgency Analysis
![AI Urgency Analysis](screenshots/09-ai-urgency-analysis.png)

### 10. Report Submission Confirmation
![Report Submission](screenshots/10-report-submission.png)

### 11. Volunteer Assistance
![Volunteer Assistance](screenshots/11-volunteer-assistance.png)

### 12. AI Verification
![AI Verification](screenshots/12-ai-verification.png)

### 13. Human Approval
![Human Approval](screenshots/13-human-approval.png)

### 14. AWS Lambda Integration
![AWS Lambda Integration](screenshots/14-aws-lambda-integration.png)

### 15. AWS Lambda Success
![AWS Lambda Success](screenshots/15-aws-lambda-success.png)

---

## 🛠️ Technology Stack

| Technology | Purpose |
|---|---|
| React | Frontend user interface |
| Vite | Frontend development server |
| Node.js | Backend runtime |
| Express.js | Backend API |
| Google Gemini AI | Image and text analysis |
| React Leaflet | Interactive maps |
| AWS Lambda | Serverless report processing |
| AWS SAM CLI | Lambda development and local testing |
| Docker | Local Lambda runtime environment |

---

## ☁️ AWS Integration

Warm Hands integrates AWS Lambda through the AWS Serverless Application Model (SAM).

The report-processing workflow:

1. A user submits a report through the React application.
2. The Express backend forwards the report to the SAM local API.
3. The AWS Lambda function validates and processes the report.
4. Lambda returns a response containing the report ID and processing status.
5. The application receives the response.

**AWS components used:**
- AWS Lambda
- AWS SAM CLI
- Docker-based local Lambda testing

The current demonstration uses SAM local to run and test the Lambda function. It is not a cloud-deployed Lambda application.

---

## 🧠 AI and Responsible Verification

Warm Hands uses Gemini AI to help assess reported situations and assistance evidence.

### Emergency Assessment
AI considers the submitted image and description to suggest an urgency level.

### Assistance Verification
After a volunteer reports helping someone, AI examines the submitted evidence and returns an assessment:

- Supports claim
- Unclear
- Contradicts claim

### Human Approval

AI does not independently certify that assistance happened.

A human reviewer must approve the claim before the report is counted as helped.

**Important:** AI assessments are suggestions, not definitive judgments about a person's condition or whether assistance was successfully delivered. In immediate danger, contact local emergency services rather than waiting for an AI assessment.

---

## 🚀 Run the Project Locally

### Prerequisites

Install:

- Node.js
- npm
- Docker Desktop
- AWS SAM CLI

### 1. Clone the repository

```bash
git clone https://github.com/thakur-prachi-singh-chowhan/warm-hands.git
cd warm-hands
```

### 2. Install dependencies

```bash
npm install
```

### 3. Configure the environment

Create a `.env` file in the project root:

```env
GEMINI_API_KEY=your_gemini_api_key
```

Never upload your `.env` file or expose your API key publicly.

### 4. Start the backend

Open a terminal in the project folder:

```bash
node server.js
```

### 5. Start the frontend

Open another terminal in the project folder:

```bash
npm run dev -- --port 5174
```

Open:

```text
http://localhost:5174
```

### 6. Run the AWS Lambda function locally

Open another terminal:

```bash
cd warm-hands-lambda
sam build
sam local start-api --port 3001
```

The local Lambda endpoint is:

```text
http://127.0.0.1:3001/reports
```

Keep the backend, frontend, and SAM local API running while testing the complete application.

---

## 🔐 Privacy and Safety

- Do not upload API keys or secrets to GitHub.
- Avoid uploading identifiable photographs without appropriate consent.
- AI assessments require human oversight.
- AI-generated urgency levels should not replace professional emergency assessment.
- Human approval is required before counting assistance as verified.

---

## 🎯 Project Goal

Our goal is to make community assistance more accessible, organized, and accountable by combining technology, artificial intelligence, and human compassion.

**Warm Hands — Because every person deserves warmth, dignity, and care.**

---

## 🎥 Project Demonstration

🎥 **Demo Video:** [Watch Warm Hands Demo](https://youtu.be/BvhVPp_8E1Y) 

---

## 👩‍💻 Built for Winter Hacks 2026

Created as part of Winter Hacks 2026, organized by WeMakeDevs in collaboration with AWS Builder Center.