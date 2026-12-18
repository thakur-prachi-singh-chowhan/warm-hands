export const lambdaHandler = async (event) => {
  try {
    const body =
      typeof event.body === "string"
        ? JSON.parse(event.body)
        : event.body || {};

    const { description, language } = body;

    // Validate report
    if (
      !description ||
      typeof description !== "string" ||
      !description.trim()
    ) {
      return {
        statusCode: 400,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          success: false,
          message: "A valid report description is required.",
        }),
      };
    }

    // Create report record
    const report = {
      id: `WH-${Date.now()}`,
      project: "Warm Hands",
      description: description.trim(),
      language: language || "English",
      status: "Pending",
      urgencyReview: "Requires AI assessment",
      humanReviewRequired: true,
      receivedAt: new Date().toISOString(),
    };

    console.log("Warm Hands report received:", report.id);

    return {
      statusCode: 200,
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        success: true,
        message: "Report successfully processed by Warm Hands Lambda.",
        report,
      }),
    };
  } catch (error) {
    console.error("Lambda processing error:", error);

    return {
      statusCode: 400,
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        success: false,
        message: "Unable to process report.",
      }),
    };
  }
};