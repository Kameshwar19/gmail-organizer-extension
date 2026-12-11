# Email Organizer for CIT - Students - Chrome Extension

A clean, powerful Chrome extension that organizes your student Gmail inbox into smart categories.

## 🚀 Features

*   **Floating Dock UI**: A beautiful, dark-themed navigation bar that sits above your emails.
*   **Smart Categorization**:
    *   **Principal 🎓**: Strictly filters emails from `principal@citchennai.net` and `officecox@citchennai.net`.
    *   **Academics 📚**: Groups assignment, exam, library, and finance emails.
    *   **Hackathons 👨‍💻**: Auto-detects Devpost, Unstop, and other coding events.
    *   **Internships 💼**: Highlights job and internship opportunities.
    *   **General 🗂️**: A catch-all for anything else.
*   **Privacy First**: Runs entirely in your browser. No data leaves your computer.
*   **Robust**: Automatically handles Gmail's dynamic loading and navigation.

## 📦 How to Install

### Method 1: Load Unpacked (For Developers)
1.  Clone this repository or download the source code.
2.  Open Chrome and go to `chrome://extensions`.
3.  Enable **Developer Mode** (top right toggle).
4.  Click **Load unpacked**.
5.  Select the folder containing this project.

### Method 2: Install from ZIP (For Users)
1.  Download the `gmail-organizer.zip` file from the [Releases] section (if available).
2.  Unzip the file.
3.  Enable **Developer Mode** (top right toggle).
4.  Click **Load unpacked**.
5.  Select the folder containing this project.

## 🛠️ Configuration
The categories are defined in `content.js`. You can verify active filtering by checking the version label in the extension bar (e.g., `v14.9`).

## 🎨 Styles
The UI is styled in `styles.css` with a focus on dark mode compatibility and Google's Material Design aesthetics.
