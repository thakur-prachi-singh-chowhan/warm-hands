import React, { useState, useEffect } from "react";
import "./index.css";

import {
  MapContainer,
  TileLayer,
  CircleMarker,
  Popup,
} from "react-leaflet";

import "leaflet/dist/leaflet.css";

// Convert an image into Base64 for Gemini.
function fileToBase64(file) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();

    reader.onload = () => resolve(reader.result);
    reader.onerror = () => reject(new Error("Unable to read image."));

    reader.readAsDataURL(file);
  });
}

function App() {
  // LOAD SAVED REPORTS
  const [reports, setReports] = useState(() => {
    try {
      return JSON.parse(
        localStorage.getItem("warmHandsReports") || "[]"
      );
    } catch {
      return [];
    }
  });

  // REPORT FORM
  const [form, setForm] = useState({
    location: "",
    description: "",
    urgency: "Medium",
  });

  const [photo, setPhoto] = useState(null);
  const [preview, setPreview] = useState("");
  const [message, setMessage] = useState("");

  // GEMINI AI
  const [urgencySuggestion, setUrgencySuggestion] = useState(null);
  const [recommendationApplied, setRecommendationApplied] = useState(false);
  const [isAnalyzing, setIsAnalyzing] = useState(false);
  const [analysisError, setAnalysisError] = useState("");

  // ASSISTANCE VERIFICATION
  const [verifyingId, setVerifyingId] = useState(null);
  const [verificationErrors, setVerificationErrors] = useState({});

  // VOICE REPORTING
  const [selectedLanguage, setSelectedLanguage] = useState("en-IN");
  const [isListening, setIsListening] = useState(false);

  // WEATHER
  const [weather, setWeather] = useState(null);
  const [weatherLoading, setWeatherLoading] = useState(true);
  const [weatherError, setWeatherError] = useState("");

  const [weatherLocation, setWeatherLocation] = useState({
    name: "Hyderabad",
    latitude: 17.385,
    longitude: 78.4867,
  });

  // SAVE REPORTS
  const saveReports = (updatedReports) => {
    try {
      localStorage.setItem(
        "warmHandsReports",
        JSON.stringify(updatedReports)
      );

      setReports(updatedReports);
      return true;
    } catch (error) {
      console.error(error);
      alert("Storage is full. Please use smaller images.");
      return false;
    }
  };

  // HANDLE FORM INPUT
  const handleChange = (e) => {
    const name = e.target.name;
    const value = e.target.value;

    setForm((previous) => ({
      ...previous,
      [name]: value,
    }));

    if (name === "description") {
      setUrgencySuggestion(null);
      setRecommendationApplied(false);
      setAnalysisError("");
    }
  };

  // VOICE TO TEXT
  const startVoiceInput = () => {
    const SpeechRecognition =
      window.SpeechRecognition ||
      window.webkitSpeechRecognition;

    if (!SpeechRecognition) {
      alert("Voice input is not supported. Please use Google Chrome.");
      return;
    }

    const recognition = new SpeechRecognition();

    recognition.lang = selectedLanguage;
    recognition.continuous = false;
    recognition.interimResults = false;

    recognition.onstart = () => {
      setIsListening(true);
    };

    recognition.onresult = (event) => {
      const spokenText = event.results[0][0].transcript;

      setForm((previous) => ({
        ...previous,
        description: previous.description
          ? previous.description + " " + spokenText
          : spokenText,
      }));

      setUrgencySuggestion(null);
      setRecommendationApplied(false);
      setAnalysisError("");
    };

    recognition.onerror = (event) => {
      console.error("Voice recognition error:", event.error);
      alert("Voice recognition failed. Please try again.");
    };

    recognition.onend = () => {
      setIsListening(false);
    };

    recognition.start();
  };

  // GEMINI AI: IMAGE + DESCRIPTION ANALYSIS
  const analyzeUrgency = async () => {
    if (!form.description.trim()) {
      alert("Please describe the situation first.");
      return;
    }

    setIsAnalyzing(true);
    setAnalysisError("");
    setUrgencySuggestion(null);
    setRecommendationApplied(false);

    try {
      const imageData = photo
        ? await fileToBase64(photo)
        : null;

      const response = await fetch(
        "http://localhost:5000/api/analyze",
        {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
          },
          body: JSON.stringify({
            description: form.description,
            language: selectedLanguage,
            image: imageData,
          }),
        }
      );

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.error || "AI analysis failed.");
      }

      const allowedUrgencies = [
        "Low",
        "Medium",
        "High",
        "Critical",
      ];

      if (!allowedUrgencies.includes(data.urgency)) {
        throw new Error("Invalid urgency returned by AI.");
      }

      const reasons = [
        data.reason,
        ...(Array.isArray(data.riskFactors)
          ? data.riskFactors
          : []),
      ].filter(Boolean);

      setUrgencySuggestion({
        urgency: data.urgency,
        reasons,
        imageAssessment: data.imageAssessment,
        needsHumanReview: data.needsHumanReview !== false,
      });

    } catch (error) {
      console.error("Gemini AI error:", error);

      setAnalysisError(
        error.message || "Unable to analyse the report."
      );
    } finally {
      setIsAnalyzing(false);
    }
  };

  // UPLOAD REPORT PHOTO
  const handlePhoto = (e) => {
    const file = e.target.files[0];

    if (!file) return;

    if (!file.type.startsWith("image/")) {
      alert("Please upload a valid image.");
      e.target.value = "";
      return;
    }

    if (file.size > 5 * 1024 * 1024) {
      alert("Please upload an image smaller than 5 MB.");
      e.target.value = "";
      return;
    }

    setPhoto(file);
    setPreview(URL.createObjectURL(file));
    setUrgencySuggestion(null);
    setRecommendationApplied(false);
    setAnalysisError("");
    setMessage("");
  };

  // GET REPORT LOCATION
  const getLocation = () => {
    if (!navigator.geolocation) {
      alert("Location is not supported by your browser.");
      return;
    }

    navigator.geolocation.getCurrentPosition(
      (position) => {
        const latitude = position.coords.latitude;
        const longitude = position.coords.longitude;

        setForm((previous) => ({
          ...previous,
          location: String(latitude) + ", " + String(longitude),
        }));
      },
      () => {
        alert("Unable to get location. Please enter it manually.");
      }
    );
  };

  // SUBMIT REPORT
  // SUBMIT REPORT
  const handleSubmit = async (e) => {
    e.preventDefault();

    if (!photo) {
      alert("Please upload a photograph.");
      return;
    }

    if (!form.description.trim()) {
      alert("Please describe the situation.");
      return;
    }

    try {
      const imageData = await fileToBase64(photo);

      const newReport = {
        id: Date.now(),
        location: form.location,
        description: form.description,
        urgency: form.urgency,
        photoName: photo.name,
        photoData: imageData,
        date: new Date().toLocaleString(),
        status: "Pending",
        verificationStatus: "Not submitted",
        lambdaStatus: "Pending",
      };

      // SEND REPORT TO AWS LAMBDA
      try {
        const lambdaResponse = await fetch(
          "http://localhost:5000/api/aws-report",
          {
            method: "POST",
            headers: {
              "Content-Type": "application/json",
            },
            body: JSON.stringify({
              description: newReport.description,
              language: form.language || "English",
            }),
          }
        );

        const lambdaResult = await lambdaResponse.json();

        if (lambdaResponse.ok && lambdaResult.success) {
          newReport.lambdaStatus = "Received by AWS Lambda";
          console.log("AWS Lambda receipt:", lambdaResult);
        } else {
          newReport.lambdaStatus = "Lambda submission failed";
          console.error("Lambda error:", lambdaResult);
        }
      } catch (lambdaError) {
        newReport.lambdaStatus = "Lambda unavailable";
        console.error("AWS Lambda connection error:", lambdaError);
      }

      // SAVE REPORT LOCALLY
      const updatedReports = [...reports, newReport];

      if (saveReports(updatedReports)) {
        setMessage(
          "Your report has been submitted successfully! Thank you for helping. ❤️"
        );

        setForm({
          location: "",
          description: "",
          urgency: "Medium",
        });

        setPhoto(null);
        setPreview("");
        setUrgencySuggestion(null);
        setRecommendationApplied(false);
        setAnalysisError("");

        e.target.reset();
      }
    } catch (error) {
      console.error(error);
      alert("Unable to save your report photograph.");
    }
  };

  // ACCEPT REPORT
  const handleClaimReport = (id) => {
    const volunteerName = prompt("Enter your volunteer name:");

    if (!volunteerName || !volunteerName.trim()) {
      alert("Please enter your name.");
      return;
    }

    const updatedReports = reports.map((report) => {
      if (report.id === id) {
        return {
          ...report,
          status: "Claimed",
          claimedBy: volunteerName.trim(),
          claimedAt: new Date().toLocaleString(),
        };
      }

      return report;
    });

    saveReports(updatedReports);
  };

  // UPLOAD AFTER-HELP PHOTO
  const handleAfterPhotoUpload = (id, file, inputElement) => {
    if (!file) return;

    if (!file.type.startsWith("image/")) {
      alert("Please upload a valid image.");
      inputElement.value = "";
      return;
    }

    if (file.size > 2 * 1024 * 1024) {
      alert("Please upload an image smaller than 2 MB.");
      inputElement.value = "";
      return;
    }

    const reader = new FileReader();

    reader.onload = () => {
      const updatedReports = reports.map((report) => {
        if (report.id === id) {
          return {
            ...report,
            afterPhotoData: reader.result,
            afterPhotoName: file.name,
            afterPhotoUploadedAt: new Date().toLocaleString(),
            verificationStatus: "Evidence uploaded",
            aiVerification: null,
          };
        }

        return report;
      });

      saveReports(updatedReports);
    };

    reader.onerror = () => {
      alert("Unable to read photograph.");
    };

    reader.readAsDataURL(file);
  };

  // GEMINI AI: VERIFY ASSISTANCE EVIDENCE
  const verifyAssistance = async (report) => {
    if (!report.afterPhotoData) {
      alert("Please upload an after-assistance photograph first.");
      return;
    }

    const assistanceDescription = prompt(
      "Describe the assistance provided. For example: blankets provided, food supplied, medical support arranged, or shelter found."
    );

    if (
      !assistanceDescription ||
      !assistanceDescription.trim()
    ) {
      alert("Please describe the assistance provided.");
      return;
    }

    setVerifyingId(report.id);

    setVerificationErrors((previous) => ({
      ...previous,
      [report.id]: "",
    }));

    try {
      const response = await fetch(
        "http://localhost:5000/api/verify-assistance",
        {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
          },
          body: JSON.stringify({
            originalDescription: report.description,
            assistanceDescription,
            beforeImage: report.photoData,
            afterImage: report.afterPhotoData,
          }),
        }
      );

      const data = await response.json();

      if (!response.ok) {
        throw new Error(
          data.error || "AI verification failed."
        );
      }

      const updatedReports = reports.map((item) => {
        if (item.id === report.id) {
          return {
            ...item,
            status: "Assistance Reported",
            assistanceDescription,
            aiVerification: {
              evidenceAssessment: data.evidenceAssessment,
              reason: data.reason,
              suggestedNextStep: data.suggestedNextStep,
              reviewedAt: new Date().toLocaleString(),
            },
            verificationStatus: "Needs human review",
            helpedAt: null,
          };
        }

        return item;
      });

      saveReports(updatedReports);

    } catch (error) {
      console.error("Verification error:", error);

      setVerificationErrors((previous) => ({
        ...previous,
        [report.id]: error.message,
      }));

    } finally {
      setVerifyingId(null);
    }
  };

  // HUMAN REVIEW: APPROVE ASSISTANCE
  const approveAssistance = (id) => {
    const reviewer = prompt(
      "Enter the name of the person reviewing this assistance claim:"
    );

    if (!reviewer || !reviewer.trim()) {
      alert("A reviewer name is required.");
      return;
    }

    const confirmed = window.confirm(
      "Have you reviewed the evidence and confirmed that assistance was provided? Only approve if you have a reasonable basis for doing so."
    );

    if (!confirmed) return;

    const updatedReports = reports.map((report) => {
      if (report.id === id) {
        return {
          ...report,
          status: "Helped",
          verificationStatus: "Human approved",
          reviewedBy: reviewer.trim(),
          humanApprovedAt: new Date().toLocaleString(),
          helpedAt: new Date().toLocaleString(),
        };
      }

      return report;
    });

    saveReports(updatedReports);
  };

  // WEATHER DESCRIPTION
  const getWeatherDescription = (code) => {
    if (code === 0) return "Clear Sky ☀️";
    if ([1, 2, 3].includes(code)) return "Partly Cloudy ☁️";
    if ([45, 48].includes(code)) return "Foggy 🌫️";
    if ([51, 53, 55].includes(code)) return "Drizzle 🌧️";
    if ([61, 63, 65].includes(code)) return "Rainy 🌧️";
    if ([71, 73, 75].includes(code)) return "Snowfall ❄️";
    if ([80, 81, 82].includes(code)) return "Rain Showers 🌦️";
    if ([95, 96, 99].includes(code)) return "Thunderstorm ⛈️";

    return "Weather conditions unavailable";
  };

  // FETCH WEATHER
  const fetchWeather = async (
    latitude = weatherLocation.latitude,
    longitude = weatherLocation.longitude
  ) => {
    setWeatherLoading(true);
    setWeatherError("");

    try {
      const url =
        "https://api.open-meteo.com/v1/forecast?latitude=" +
        latitude +
        "&longitude=" +
        longitude +
        "&current=temperature_2m,relative_humidity_2m,apparent_temperature,precipitation,weather_code,wind_speed_10m" +
        "&timezone=auto";

      const response = await fetch(url);

      if (!response.ok) {
        throw new Error("Weather service unavailable.");
      }

      const data = await response.json();
      setWeather(data.current);

    } catch (error) {
      console.error("Weather error:", error);
      setWeatherError("Unable to load weather. Please try again.");

    } finally {
      setWeatherLoading(false);
    }
  };

  // LOAD WEATHER WHEN APP OPENS
  useEffect(() => {
    fetchWeather();

    const interval = setInterval(() => {
      fetchWeather();
    }, 15 * 60 * 1000);

    return () => clearInterval(interval);
  }, []);

  // WEATHER USING GPS
  const getWeatherFromGPS = () => {
    if (!navigator.geolocation) {
      alert("Location is not supported.");
      return;
    }

    navigator.geolocation.getCurrentPosition(
      (position) => {
        const latitude = position.coords.latitude;
        const longitude = position.coords.longitude;

        setWeatherLocation({
          name: "Your Current Location",
          latitude,
          longitude,
        });

        fetchWeather(latitude, longitude);
      },
      () => {
        alert("Unable to access your location.");
      }
    );
  };

  // MAP REPORT LOCATIONS
  const mappedReports = reports
    .map((report) => {
      const parts = String(report.location || "")
        .split(",")
        .map(Number);

      if (
        parts.length !== 2 ||
        !Number.isFinite(parts[0]) ||
        !Number.isFinite(parts[1]) ||
        Math.abs(parts[0]) > 90 ||
        Math.abs(parts[1]) > 180
      ) {
        return null;
      }

      return {
        ...report,
        coordinates: [
          Math.round(parts[0] * 100) / 100,
          Math.round(parts[1] * 100) / 100,
        ],
      };
    })
    .filter(Boolean);

  const mapCenter = mappedReports.length
    ? mappedReports[0].coordinates
    : [20.5937, 78.9629];

  // DASHBOARD STATISTICS
  const pendingCount = reports.filter(
    (report) => report.status === "Pending"
  ).length;

  const claimedCount = reports.filter(
    (report) => report.status === "Claimed"
  ).length;

  // Only human-approved reports count as helped.
  const helpedCount = reports.filter(
    (report) =>
      report.status === "Helped" &&
      report.verificationStatus === "Human approved"
  ).length;

  const reviewCount = reports.filter(
    (report) => report.status === "Assistance Reported"
  ).length;

  // MAIN PAGE
  return (
    <div>
      {/* NAVBAR */}
      <nav className="navbar">
        <a href="#home" className="logo">
          <span>♥</span> Warm Hands
        </a>

        <div className="nav-links">
          <a href="#home">Home</a>
          <a href="#weather">Weather</a>
          <a href="#how-it-works">How it works</a>
          <a href="#report-section">Report</a>
          <a href="#dashboard">Volunteer</a>
        </div>

        <a href="#report-section" className="nav-button">
          Get Help
        </a>
      </nav>

      {/* HERO */}
      <section className="hero" id="home">
        <div className="hero-content">
          <div className="badge">
            ❄️ Every warm hand makes a difference
          </div>

          <h1>
            No one deserves
            <br />
            to sleep in the <span>cold.</span>
          </h1>

          <p>
            A little warmth can save a life.
            Connect people in need with nearby volunteers
            who can bring warmth, blankets and shelter.
          </p>

          <div className="hero-buttons">
            <a href="#report-section" className="primary-button">
              Report Someone in Need →
            </a>

            <a href="#how-it-works" className="secondary-button">
              Discover how it works
            </a>
          </div>

          <p className="small-note">
            ♥ Powered by kindness. Driven by people.
          </p>
        </div>

        <div className="hero-illustration">
          <div className="sun">☀️</div>
          <div className="scarf">🧣</div>

          <h2>Warmth starts with you.</h2>
          <p>One volunteer. One life touched.</p>

          <div className="floating-card">
            💛
            <span>
              <b>Be someone's warmth</b>
              <br />
              Small acts. Big impact.
            </span>
          </div>
        </div>
      </section>

      {/* WEATHER */}
      <section className="weather-section" id="weather">
        <div className="section-heading">
          <span className="badge">LIVE WEATHER MONITOR</span>

          <h2>
            Weather matters. <span>Warmth saves.</span>
          </h2>

          <p>
            Monitor weather conditions and identify periods
            when people may need extra protection from the cold.
          </p>
        </div>

        <div className="weather-card">
          <div className="weather-top">
            <div>
              <h2>🌤️ Weather Conditions</h2>
              <p>📍 {weatherLocation.name}</p>
            </div>

            <button
              className="weather-refresh"
              onClick={() => fetchWeather()}
              disabled={weatherLoading}
            >
              🔄 Refresh
            </button>
          </div>

          {weatherLoading ? (
            <div className="weather-loading">
              Loading weather information...
            </div>
          ) : weatherError ? (
            <div className="weather-error">
              {weatherError}

              <button
                className="weather-refresh"
                onClick={() => fetchWeather()}
              >
                Try Again
              </button>
            </div>
          ) : weather ? (
            <>
              <div className="temperature-display">
                <h1>{weather.temperature_2m}°C</h1>
                <p>{getWeatherDescription(weather.weather_code)}</p>
              </div>

              <div className="weather-details">
                <div className="weather-detail">
                  <span>🌡️</span>
                  <p>Feels Like</p>
                  <h3>{weather.apparent_temperature}°C</h3>
                </div>

                <div className="weather-detail">
                  <span>💧</span>
                  <p>Humidity</p>
                  <h3>{weather.relative_humidity_2m}%</h3>
                </div>

                <div className="weather-detail">
                  <span>💨</span>
                  <p>Wind Speed</p>
                  <h3>{weather.wind_speed_10m} km/h</h3>
                </div>

                <div className="weather-detail">
                  <span>🌧️</span>
                  <p>Precipitation</p>
                  <h3>{weather.precipitation} mm</h3>
                </div>
              </div>

              <div
                className={
                  "cold-alert " +
                  (weather.apparent_temperature <= 10
                    ? "critical-weather"
                    : weather.apparent_temperature <= 15
                      ? "warning-weather"
                      : "normal-weather")
                }
              >
                {weather.apparent_temperature <= 10 ? (
                  <>
                    <h3>❄️ Severe Cold Alert</h3>
                    <p>
                      Very cold conditions detected.
                      Prioritize checking on people exposed outdoors.
                    </p>
                  </>
                ) : weather.apparent_temperature <= 15 ? (
                  <>
                    <h3>⚠️ Cold Weather Advisory</h3>
                    <p>
                      Cooler conditions detected.
                      Extra blankets and warm clothing may be needed.
                    </p>
                  </>
                ) : (
                  <>
                    <h3>💛 No Temperature-Based Cold Alert</h3>
                    <p>
                      Current temperature is above our cold-alert
                      thresholds. Continue helping people who need
                      shelter or other assistance.
                    </p>
                  </>
                )}
              </div>

              <button
                className="location-button"
                onClick={getWeatherFromGPS}
              >
                📍 Get Weather at My Location
              </button>

              <p className="weather-credit">
                Weather data provided by Open-Meteo.
              </p>
            </>
          ) : null}
        </div>
      </section>

      {/* HOW IT WORKS */}
      <section className="how-section" id="how-it-works">
        <div className="section-heading">
          <span className="badge">HOW IT WORKS</span>

          <h2>
            Small actions. <span>Big impact.</span>
          </h2>

          <p>Helping someone stay warm should be simple.</p>
        </div>

        <div className="steps">
          <div className="step-card">
            <div className="step-icon">📸</div>
            <h3>1. Report</h3>
            <p>
              Spot someone who needs warmth?
              Submit a report with their location.
            </p>
          </div>

          <div className="step-card">
            <div className="step-icon">🤝</div>
            <h3>2. Connect</h3>
            <p>
              Volunteers can find reports
              and respond to people in need.
            </p>
          </div>

          <div className="step-card">
            <div className="step-icon">❤️</div>
            <h3>3. Help</h3>
            <p>
              Volunteers bring blankets,
              warm clothes and support.
            </p>
          </div>
        </div>
      </section>

      {/* REPORT SECTION */}
      <section className="report-section" id="report-section">
        <div className="section-heading">
          <span className="badge">MAKE A DIFFERENCE</span>

          <h2>
            Report someone <span>in need.</span>
          </h2>

          <p>
            Your report can help someone get warm and safe.
          </p>
        </div>

        <form className="report-form" onSubmit={handleSubmit}>
          <label>Upload a photograph *</label>

          <input
            type="file"
            accept="image/jpeg,image/png,image/webp"
            onChange={handlePhoto}
            required
          />

          {preview && (
            <div className="photo-preview">
              <img src={preview} alt="Uploaded report preview" />
            </div>
          )}

          <label>Location *</label>

          <input
            type="text"
            name="location"
            placeholder="Enter area, street or landmark"
            value={form.location}
            onChange={handleChange}
            required
          />

          <button
            type="button"
            className="location-button"
            onClick={getLocation}
          >
            📍 Use my current location
          </button>

          <label>Describe the situation *</label>

          <div className="voice-language-section">
            <label htmlFor="report-language">
              🌐 Choose your language
            </label>

            <select
              id="report-language"
              value={selectedLanguage}
              onChange={(e) => setSelectedLanguage(e.target.value)}
            >
              <option value="en-IN">English</option>
              <option value="hi-IN">हिन्दी (Hindi)</option>
              <option value="te-IN">తెలుగు (Telugu)</option>
              <option value="ur-IN">اردو (Urdu)</option>
              <option value="ta-IN">தமிழ் (Tamil)</option>
              <option value="kn-IN">ಕನ್ನಡ (Kannada)</option>
              <option value="ml-IN">മലയാളം (Malayalam)</option>
              <option value="bn-IN">বাংলা (Bengali)</option>
              <option value="mr-IN">मराठी (Marathi)</option>
            </select>

            <button
              type="button"
              className="voice-button"
              onClick={startVoiceInput}
              disabled={isListening}
            >
              {isListening
                ? "🎙️ Listening... Speak now"
                : "🎤 Speak Your Report"}
            </button>

            <p>
              Select your language and tap the microphone to describe
              the situation using your voice.
            </p>
          </div>

          <textarea
            name="description"
            placeholder="Type your description or use the microphone..."
            value={form.description}
            onChange={handleChange}
            rows="4"
            required
          />

          {/* GEMINI SMART ASSIST */}
          <div className="smart-assist">
            <div className="smart-assist-heading">
              <span>🤖</span>

              <div>
                <h3>Warm Hands Smart Assist</h3>
                <p>
                  Gemini AI understands your report and photograph together.
                </p>
              </div>
            </div>

            <button
              type="button"
              className="analyze-button"
              onClick={analyzeUrgency}
              disabled={isAnalyzing}
            >
              {isAnalyzing
                ? "🤖 Gemini is analysing your report and photograph..."
                : "✨ Analyse Report with AI"}
            </button>

            {analysisError && (
              <div className="error-message">
                {analysisError}
              </div>
            )}

            {urgencySuggestion && (
              <div
                className={
                  "suggestion-result " +
                  urgencySuggestion.urgency.toLowerCase()
                }
              >
                <h3>
                  Suggested Urgency: {urgencySuggestion.urgency}
                </h3>

                <p>Why this recommendation?</p>

                <ul>
                  {urgencySuggestion.reasons.map((reason, index) => (
                    <li key={index}>{reason}</li>
                  ))}
                </ul>

                {urgencySuggestion.imageAssessment && (
                  <div className="image-assessment">
                    <h4>📸 AI Photo Assessment</h4>
                    <p>{urgencySuggestion.imageAssessment}</p>
                  </div>
                )}

                {urgencySuggestion.needsHumanReview && (
                  <p>
                    ⚠️ Human review is recommended before assistance
                    is arranged.
                  </p>
                )}

                <button
                  type="button"
                  className="apply-suggestion"
                  onClick={() => {
                    setForm((previous) => ({
                      ...previous,
                      urgency: urgencySuggestion.urgency,
                    }));

                    setRecommendationApplied(true);
                  }}
                >
                  Apply Recommendation
                </button>

                {recommendationApplied && (
                  <div className="recommendation-success">
                    ✓ {urgencySuggestion.urgency} urgency has
                    been applied to your report.
                  </div>
                )}
              </div>
            )}

            <p className="smart-disclaimer">
              Powered by Gemini AI. Recommendations are advisory,
              not medical diagnoses. Volunteers must review reports.
              In an emergency, contact local emergency services immediately.
            </p>
          </div>

          <label>Urgency level</label>

          <select
            name="urgency"
            value={form.urgency}
            onChange={handleChange}
          >
            <option value="Low">Low</option>
            <option value="Medium">Medium</option>
            <option value="High">High</option>
            <option value="Critical">Critical</option>
          </select>

          <button
            type="submit"
            className="primary-button submit-button"
          >
            Submit Report →
          </button>

          {message && (
            <div className="success-message">{message}</div>
          )}

          <p className="privacy-note">
            Please respect people's dignity and privacy.
            Avoid photographing identifiable faces without consent.
            Never put yourself or anyone else in danger.
          </p>
        </form>
      </section>

      {/* VOLUNTEER DASHBOARD */}
      <section className="dashboard-section" id="dashboard">
        <div className="section-heading">
          <span className="badge">VOLUNTEER DASHBOARD</span>

          <h2>
            People who need <span>your help.</span>
          </h2>

          <p>
            Every report is an opportunity to make a difference.
          </p>
        </div>

        {/* STATISTICS */}
        <div className="dashboard-stats">
          <div className="stat-card">
            <h2>{reports.length}</h2>
            <p>Total Reports</p>
          </div>

          <div className="stat-card">
            <h2>{pendingCount}</h2>
            <p>Waiting for Help</p>
          </div>

          <div className="stat-card">
            <h2>{claimedCount}</h2>
            <p>Claimed</p>
          </div>

          <div className="stat-card">
            <h2>{reviewCount}</h2>
            <p>Awaiting Verification</p>
          </div>

          <div className="stat-card">
            <h2>{helpedCount}</h2>
            <p>Human-Verified Help</p>
          </div>
        </div>

        {/* MAP */}
        <div className="map-section">
          <h2>📍 Help Needed Near You</h2>

          <p>
            Explore approximate locations of people who need assistance.
          </p>

          {mappedReports.length > 0 ? (
            <MapContainer
              center={mapCenter}
              zoom={13}
              minZoom={3}
              maxZoom={19}
              scrollWheelZoom={true}
              doubleClickZoom={true}
              touchZoom={true}
              dragging={true}
              zoomControl={true}
              className="help-map"
            >
              <TileLayer
                attribution="&copy; OpenStreetMap contributors"
                url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
                maxZoom={19}
              />

              {mappedReports.map((report) => (
                <CircleMarker
                  key={report.id}
                  center={report.coordinates}
                  radius={10}
                  pathOptions={{
                    color: "#e96d40",
                    fillColor: "#e96d40",
                    fillOpacity: 0.8,
                  }}
                >
                  <Popup>
                    <strong>{report.urgency} Urgency</strong>
                    <br />
                    {report.status}
                    <br />
                    {report.description}
                  </Popup>
                </CircleMarker>
              ))}
            </MapContainer>
          ) : (
            <div className="empty-map">
              🗺️ No GPS-based reports available yet.
              <br />
              Submit a report using the current-location button.
            </div>
          )}
        </div>

        {/* REPORT CARDS */}
        <div className="report-list">
          {reports.length === 0 ? (
            <div className="empty-state">
              <div className="empty-icon">❤️</div>

              <h3>No reports yet</h3>

              <p>
                New reports will appear here when someone needs help.
              </p>
            </div>
          ) : (
            reports.map((report) => (
              <div className="dashboard-card" key={report.id}>
                <div className="report-card-top">
                  <span
                    className={
                      "urgency " + report.urgency.toLowerCase()
                    }
                  >
                    {report.urgency} Urgency
                  </span>

                  <span
                    className={
                      "status " + report.status.toLowerCase()
                    }
                  >
                    {report.status}
                  </span>
                </div>

                <h3>📍 {report.location}</h3>

                <p>{report.description}</p>

                <p className="report-date">
                  Reported: {report.date}
                </p>

                {report.claimedBy && (
                  <div className="volunteer-assignment">
                    <p>
                      🤝 Assigned volunteer:{" "}
                      <strong>{report.claimedBy}</strong>
                    </p>

                    <p>Accepted: {report.claimedAt}</p>
                  </div>
                )}

                {report.photoData && (
                  <div className="dashboard-photo">
                    <img
                      src={report.photoData}
                      alt="Uploaded report"
                    />
                  </div>
                )}

                <p className="report-photo">
                  📷 Photo: {report.photoName}
                </p>

                {report.status === "Pending" && (
                  <button
                    className="claim-button"
                    onClick={() => handleClaimReport(report.id)}
                  >
                    🤝 Accept This Report
                  </button>
                )}

                {report.status === "Claimed" && (
                  <div className="after-photo-upload">
                    <h4>📸 Upload After-Help Photograph</h4>

                    <p>
                      Upload evidence of the assistance provided.
                      Avoid identifiable faces unless you have consent.
                    </p>

                    <input
                      type="file"
                      accept="image/jpeg,image/png,image/webp"
                      onChange={(e) =>
                        handleAfterPhotoUpload(
                          report.id,
                          e.target.files[0],
                          e.target
                        )
                      }
                    />

                    {report.afterPhotoData && (
                      <div className="after-photo-preview">
                        <h4>✓ After-Help Photograph Uploaded</h4>

                        <img
                          src={report.afterPhotoData}
                          alt="After-help evidence"
                        />

                        <p>{report.afterPhotoName}</p>

                        <p>
                          Uploaded: {report.afterPhotoUploadedAt}
                        </p>

                        <button
                          className="analyze-button"
                          onClick={() => verifyAssistance(report)}
                          disabled={verifyingId === report.id}
                        >
                          {verifyingId === report.id
                            ? "🤖 AI is reviewing evidence..."
                            : "🤖 Verify Assistance with AI"}
                        </button>

                        {verificationErrors[report.id] && (
                          <div className="error-message">
                            {verificationErrors[report.id]}
                          </div>
                        )}
                      </div>
                    )}

                    {!report.afterPhotoData && (
                      <p className="verification-note">
                        Upload an after-help photograph to submit
                        evidence for review.
                      </p>
                    )}
                  </div>
                )}

                {report.status === "Assistance Reported" && (
                  <div className="assistance-review">
                    <h3>🔎 AI Assistance Evidence Review</h3>

                    <p>
                      Volunteer: {report.claimedBy}
                    </p>

                    <p>
                      Assistance description:{" "}
                      {report.assistanceDescription}
                    </p>

                    {report.afterPhotoData && (
                      <div className="after-photo-preview">
                        <img
                          src={report.afterPhotoData}
                          alt="Submitted assistance evidence"
                        />
                      </div>
                    )}

                    {report.aiVerification && (
                      <div className="verification-result">
                        <h4>
                          AI Assessment:{" "}
                          {report.aiVerification.evidenceAssessment}
                        </h4>

                        <p>{report.aiVerification.reason}</p>

                        <p>
                          Suggested next step:{" "}
                          {report.aiVerification.suggestedNextStep}
                        </p>

                        <p>
                          Reviewed by AI:{" "}
                          {report.aiVerification.reviewedAt}
                        </p>
                      </div>
                    )}

                    <div className="verification-warning">
                      ⚠️ AI cannot prove that assistance was received.
                      A human must review the claim before it is
                      counted as verified help.
                    </div>

                    <button
                      className="helped-button"
                      onClick={() => approveAssistance(report.id)}
                    >
                      ✓ Human Review: Approve Assistance
                    </button>
                  </div>
                )}

                {report.status === "Helped" && (
                  <div className="completed-text">
                    <h4>✓ Assistance Human-Verified</h4>

                    <p>Completed: {report.helpedAt}</p>

                    <p>
                      Reviewed by: {report.reviewedBy}
                    </p>

                    <p>
                      Verification status: {report.verificationStatus}
                    </p>

                    {report.afterPhotoData && (
                      <img
                        src={report.afterPhotoData}
                        alt="After-help photograph"
                        style={{
                          width: "100%",
                          maxWidth: "300px",
                          borderRadius: "12px",
                          marginTop: "12px",
                        }}
                      />
                    )}
                  </div>
                )}
              </div>
            ))
          )}
        </div>
      </section>

      {/* VOLUNTEER SECTION */}
      <section className="volunteer-section" id="volunteer">
        <h2>
          Be someone's <span>warmth.</span>
        </h2>

        <p>Every helping hand can make a difference.</p>

        <a href="#dashboard" className="primary-button">
          View Volunteer Dashboard →
        </a>
      </section>

      {/* FOOTER */}
      <footer>
        <p>
          ♥ Warm Hands — A little warmth can change a life.
        </p>
      </footer>
    </div>
  );
}
export default App;
